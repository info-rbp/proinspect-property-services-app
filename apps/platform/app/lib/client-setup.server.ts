import { redirect, data, type LoaderFunctionArgs, type ActionFunctionArgs } from 'react-router';
import { z } from 'zod';
import { boundedText } from '../../../../packages/http-bodies';
import { platformEnv } from '../../../../packages/database/context';
import { statement, uid, now, type Env } from '../../../../packages/database/types';
import { seal, unseal } from '../../../../packages/auth/crypto';
import {
  principal,
  requireOrigin,
  requireUser,
  createVerifiedSession,
} from '../../../../packages/auth/server';
import { firebaseIdentity } from '../../../../packages/auth/firebase.server';
import { mailEvent } from '../../../../packages/notifications/server';
import {
  details,
  property,
  key,
  parseCsv,
  plans,
  catalogue,
  services,
  type Draft,
} from '../../../../packages/onboarding/client';
import { audit, changedExactlyOne, clearMutationGuard } from '../../worker/services.server';
import { initialPropertySetupStatements } from '../../worker/features/residential-property-setup.server';
import { legalStatements } from '../../worker/features/legal-acceptance.server';
type Session = {
  id: string;
  current_stage: number;
  revision: number;
  selected_flow: string | null;
  draft_envelope: string | null;
  completed_at: string | null;
  completed_stages_json: string;
  client_id: string | null;
  properties_deferred: number;
};
const read = (env: Env, id: string) =>
  statement(
    env.DB,
    'SELECT * FROM client_onboarding_sessions WHERE user_id=?',
    id,
  ).first<Session>();
export async function progress(request: Request, context: LoaderFunctionArgs['context']) {
  const env = platformEnv(context),
    user = await principal(request, env);
  if (!user) return null;
  const s = await read(env, user.id);
  return (
    s && {
      current_stage: s.current_stage,
      completed_at: s.completed_at,
      clientId: s.client_id,
      deferred: !!s.properties_deferred,
    }
  );
}
async function draft(env: Env, s: Session | null): Promise<Draft> {
  return s?.draft_envelope
    ? unseal(env.DATA_ENCRYPTION_KEY, s.id, s.draft_envelope)
    : { properties: [], interests: [] };
}
export async function setupLoader({ request, context }: LoaderFunctionArgs) {
  const env = platformEnv(context),
    user = await principal(request, env);
  const s = user && (await read(env, user.id));
  if (s?.completed_at) throw redirect('/workspaces');
  const latest = user ? (s?.current_stage ?? 2) : 1;
  const requested = Number(new URL(request.url).searchParams.get('stage'));
  const stage =
    Number.isInteger(requested) && requested >= 2 && requested <= latest ? requested : latest;
  return {
    stage,
    revision: s?.revision ?? 0,
    email: user?.email,
    agency: s?.selected_flow === 'ONB-RES-AGENCY',
    draft: await draft(env, s),
    apiKey: env.FIREBASE_PROJECT_ID ? env.FIREBASE_API_KEY : undefined,
    legal: env.LEGAL_ACCEPTANCE_ENABLED === 'true',
  };
}
const fail = (message: string) => data({ message }, { status: 422 });
export async function setupAction({ request, context }: ActionFunctionArgs) {
  const env = platformEnv(context);
  requireOrigin(request, env);
  let form: FormData;
  try {
    // The only file accepted here is a UTF-8 CSV. Bound the entire multipart body before parsing it.
    const body = await boundedText(request, 550000);
    form = await new Response(body, {
      headers: { 'Content-Type': request.headers.get('Content-Type') ?? '' },
    }).formData();
  } catch {
    return fail('Use a UTF-8 CSV under 500 KB.');
  }
  const stage = Number(form.get('stage'));
  const sql = (q: string, ...args: (string | number | null)[]) => statement(env.DB, q, ...args);
  if (stage === 1) {
    try {
      const identity = await firebaseIdentity(env, String(form.get('token')));
      const cookie = await createVerifiedSession(request, env, identity.email);
      const s = await sql(
        `INSERT INTO client_onboarding_sessions(id,user_id,firebase_uid,updated_at)
 SELECT ?,id,?,? FROM users WHERE email=? ON CONFLICT(user_id) DO UPDATE SET firebase_uid=excluded.firebase_uid WHERE client_onboarding_sessions.firebase_uid IS NULL OR client_onboarding_sessions.firebase_uid=excluded.firebase_uid RETURNING id`,
        uid('setup'),
        identity.uid,
        now(),
        identity.email,
      ).first();
      if (!s) return fail('Use your existing sign-in link.');
      return redirect('/start', { headers: { 'Set-Cookie': cookie } });
    } catch {
      return fail('We could not verify your account. Check your email or use Sign In.');
    }
  }
  const user = await requireUser(request, env);
  if (stage === 2)
    await sql(
      'INSERT INTO client_onboarding_sessions(id,user_id,updated_at) VALUES(?,?,?) ON CONFLICT(user_id) DO NOTHING',
      uid('setup'),
      user.id,
      now(),
    ).run();
  const s = await read(env, user.id);
  if (
    !s ||
    s.completed_at ||
    s.revision !== Number(form.get('revision')) ||
    !Number.isInteger(stage) ||
    stage < 2 ||
    stage > s.current_stage
  )
    return fail('Reload to continue from your saved step.');
  const d = await draft(env, s),
    time = now(),
    values = Object.fromEntries(form);
  const writes: D1PreparedStatement[] = [];
  let flow = s.selected_flow,
    next = Math.min(stage + 1, 6),
    defer = s.properties_deferred,
    clientId = null as string | null,
    message = '';
  const agency = flow === 'ONB-RES-AGENCY';
  try {
    if (stage === 2) {
      flow = z.enum(['ONB-RES-OWNER', 'ONB-RES-AGENCY']).parse(values.flow);
      if (flow !== s.selected_flow)
        d.properties.forEach(
          (p) =>
            (p.relationship = flow === 'ONB-RES-AGENCY' ? 'managing_agent' : 'owner_self_managed'),
        );
    } else if (stage === 3) {
      d.contact = details(agency).parse({
        ...values,
        company:
          agency || values.business
            ? {
                ...values,
                billingAddress: values.same ? values.registeredAddress : values.companyBilling,
              }
            : undefined,
      });
      if (env.LEGAL_ACCEPTANCE_ENABLED !== 'true')
        return fail('Terms are unavailable. Please contact ProInspect.');
      writes.push(
        ...(await legalStatements(
          env,
          { kind: 'user', id: user.id },
          'onboarding',
          s.id + '_' + s.revision,
          d.contact,
          values.legalConsent,
        )),
      );
    } else if (stage === 4) {
      const rows = d.properties;
      const index = Number(values.remove ?? values.index);
      if (values.remove !== undefined) {
        if (!Number.isInteger(index) || !rows[index]) return fail('Select a property.');
        rows.splice(index, 1);
        next = 4;
      } else if (values.op === 'import' || values.op === 'save') {
        const importing = values.op === 'import';
        const file = values.csv;
        if (importing && (!(file instanceof File) || file.size > 500000))
          return fail('Choose a CSV under 500 KB.');
        const batch = importing
          ? parseCsv(await (file as File).text())
          : [{ line: 1, result: property.safeParse(values) }];
        if (batch.length > 500) return fail('Import up to 500 rows at a time.');
        const editing = !importing && Number.isInteger(index) && !!rows[index];
        const seen = new Set(rows.filter((_, i) => !editing || i !== index).map(key));
        // Only check for collisions. Never link an existing record by a submitted address.
        const keys = batch.flatMap(({ result }) => (result.success ? [key(result.data)] : []));
        for (let i = 0; i < keys.length; i += 80) {
          const page = keys.slice(i, i + 80);
          const existing = await sql(
            'SELECT address_key FROM properties WHERE address_key IN (' +
              page.map(() => '?').join(',') +
              ')',
            ...page,
          ).all<{ address_key: string }>();
          existing.results.forEach((row) => seen.add(row.address_key));
        }
        const skipped: string[] = [];
        for (const { line, result } of batch) {
          if (!result.success) {
            skipped.push('Row ' + line + ' — check the address, postcode and property details');
            continue;
          }
          const p = result.data,
            k = key(p);
          if (seen.has(k)) {
            skipped.push('Row ' + line + ' — duplicate address');
            continue;
          }
          seen.add(k);
          p.relationship = agency ? 'managing_agent' : 'owner_self_managed';
          if (editing) rows[index] = p;
          else rows.push(p);
        }
        if (!importing && skipped.length) return fail(skipped[0]);
        if (rows.length > 500) return fail('Save up to 500 properties here.');
        message = importing
          ? [
              String(batch.length - skipped.length) + ' added, ' + skipped.length + ' skipped',
              ...skipped,
            ].join('. ')
          : 'Property saved.';
        next = 4;
      } else if (rows.length ? !values.authority : values.op !== 'later')
        return fail('Confirm your authority or choose Add properties later.');
      defer = Number(!rows.length && next === 5);
    } else if (stage === 5) {
      d.plan = z.enum(plans).parse(values.plan);
      d.interests = [...new Set(z.array(z.enum(services)).parse(form.getAll('interests')))];
      if (d.plan === 'callback_requested') {
        if (!env.OPERATIONS_EMAIL) return fail('Please contact ProInspect to arrange a call.');
        writes.push(
          await mailEvent(
            env,
            'subscription.callback_requested',
            {
              to: env.OPERATIONS_EMAIL,
              heading: 'Subscription enquiry',
              subject: 'Client callback requested',
              body:
                user.email +
                ' requested a call about subscription options. Phone ' +
                d.contact!.phone,
            },
            'callback_' + s.id,
          ),
        );
      }
    } else {
      if (
        values.review_confirmed !== 'true' ||
        s.completed_stages_json !== '[1,2,3,4,5]' ||
        !flow ||
        !d.plan ||
        (!defer && !d.properties.length)
      )
        return fail('Complete each step and confirm your details.');
      const c = details(agency).parse(d.contact),
        name = c.firstName + ' ' + c.lastName;
      clientId = uid('cli');
      writes.push(
        sql(
          'INSERT INTO clients(id,name,client_type,billing_email,created_at) VALUES(?,?,?,?,?)',
          clientId,
          c.company?.businessName ?? name,
          agency ? 'agency' : 'landlord',
          c.company?.accountsEmail ?? c.email,
          time,
        ),
        sql(
          "INSERT INTO client_memberships(id,client_id,user_id,role,created_at) VALUES(?,?,?,'owner',?)",
          uid('mem'),
          clientId,
          user.id,
          time,
        ),
        sql(
          'INSERT INTO client_entitlements(client_id,workspace_kind,created_at) VALUES(?,?,?)',
          clientId,
          agency ? 'property-manager' : 'landlord',
          time,
        ),
        sql(
          "INSERT INTO account_subscription_preferences(client_id,account_state,subscription_intent,updated_at) VALUES(?,'verified','none',?)",
          clientId,
          time,
        ),
        sql('UPDATE users SET display_name=? WHERE id=?', name, user.id),
        audit(env, user, 'client.onboarded', 'client', clientId),
      );
      for (const area of new Set(d.interests.map((id) => catalogue[id].area)))
        writes.push(
          sql(
            'INSERT INTO client_service_interests(client_id,service_area,requested_by,requested_at,updated_at) VALUES(?,?,?,?,?)',
            clientId,
            area,
            user.id,
            time,
            time,
          ),
        );
      for (const p of d.properties) {
        const id = uid('prop');
        writes.push(
          sql(
            "INSERT INTO properties(id,address,suburb,postcode,address_key,sector,property_type,created_at) VALUES(?,?,?,?,?,'residential',?,?)",
            id,
            p.street,
            p.suburb,
            p.postcode,
            key(p),
            p.type,
            time,
          ),
          sql(
            'INSERT INTO client_property_links(id,client_id,property_id,role,starts_at) VALUES(?,?,?,?,?)',
            uid('link'),
            clientId,
            id,
            agency ? 'managing_agent' : 'owner',
            time,
          ),
          sql(
            'INSERT INTO property_management_relationships(id,property_id,manager_client_id,mode,starts_at) VALUES(?,?,?,?,?)',
            uid('pm'),
            id,
            clientId,
            agency ? 'agency_managed' : 'self_managed',
            time,
          ),
          ...(await initialPropertySetupStatements(env, user, id, {
            profile: { ...p, separateToilets: p.separate_toilets, carSpaces: p.car_spaces },
            notes: '',
            tenancy: {
              occupancyStatus: p.occupancy,
              leaseType: ['tenanted', 'upcoming'].includes(p.occupancy) ? 'unknown' : null,
              startsOn: null,
              endsOn: null,
              tenants: [],
            },
          })),
        );
      }
    }
    // The revision guard rolls back all dependent writes on concurrent edits or double submission.
    const done = clientId ? time : null;
    writes.push(
      sql(
        `UPDATE client_onboarding_sessions SET selected_flow=?,current_stage=?,completed_stages_json=?,draft_envelope=?,properties_deferred=?,subscription_intent=?,client_id=?,review_confirmed_at=?,completed_at=?,updated_at=?,revision=revision+1 WHERE user_id=? AND revision=? AND completed_at IS NULL`,
        flow,
        next,
        JSON.stringify(Array.from({ length: done ? 6 : next - 1 }, (_, i) => i + 1)),
        await seal(env.DATA_ENCRYPTION_KEY, s.id, d),
        defer,
        d.plan === 'callback_requested' ? 'callback_requested' : 'none',
        clientId,
        done,
        done,
        time,
        user.id,
        s.revision,
      ),
      changedExactlyOne(env),
      clearMutationGuard(env),
    );
    await env.DB.batch(writes);
    return message
      ? { message }
      : redirect(
          clientId
            ? '/w/' + (agency ? 'property-manager' : 'landlord') + '/' + clientId
            : '/signup?stage=' + next,
        );
  } catch (error) {
    return fail(
      error instanceof z.ZodError
        ? 'Check the required fields and confirm your choices.'
        : stage === 4
          ? 'Check your CSV headers and values.'
          : 'Could not save. Reload and check the details before trying again.',
    );
  }
}
