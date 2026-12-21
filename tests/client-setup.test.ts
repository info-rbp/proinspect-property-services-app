import { generateKeyPair, exportJWK, SignJWT } from 'jose';
import { createRequire } from 'node:module';
import { digest } from '../packages/auth/crypto.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { buildSync } from 'esbuild';
import { ENTRY_CHOICES, entryFlow } from '../packages/onboarding/entry.ts';
import { parseCsv, exportCsv } from '../packages/onboarding/client.ts';

// Bundle the server module just as Vite does, resolving extensionless imports.
const output = buildSync({
  stdin: {
    contents: `export {handleApi} from './apps/platform/worker/api';export * from './apps/platform/app/lib/client-setup.server';export {signOut,createVerifiedSession} from './packages/auth/server'`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: 'node',
  format: 'cjs',
  write: false,
});
const pair = await generateKeyPair('RS256');
const publicKey = await exportJWK(pair.publicKey);
const bundle = { exports: {} as Record<string, Function> };
new Function('module', 'require', 'fetch', output.outputFiles[0].text)(
  bundle,
  createRequire(import.meta.url),
  async (url: string) => {
    assert.match(
      String(url),
      /^https:\/\/www.googleapis.com\/service_accounts\/v1\/jwk\/securetoken/,
    );
    return Response.json({ keys: [{ ...publicKey, kid: 'test' }] });
  },
);
const api = bundle.exports;
test('public signup excludes tenants while invitation preview and acceptance stay routed', () => {
  assert.deepEqual(
    ENTRY_CHOICES.map((x) => x.id),
    ['ONB-RES-OWNER', 'ONB-RES-AGENCY'],
  );
  assert.equal(entryFlow('ONB-INV-CORE'), 'ONB-INV-CORE');
  assert.match(
    readFileSync('apps/platform/app/routes.ts', 'utf8'),
    /invitations\/accept.*invitation.tsx/,
  );
  const route = readFileSync('apps/platform/app/routes/invitation.tsx', 'utf8');
  for (const action of ['preview', 'accept'])
    assert.ok(route.includes('/api/invitations/' + action));
});
const csv =
  '\uFEFFstreet address,city,postal_code\r\n"1 ""West"", Road",Como,6152\r\n2 Main St,Perth,6000\n2 Main Street,Perth,6000\nBad,Como,20';
test('CSV handles quoted commas, escaped quotes, BOM and aliases', () => {
  const rows = parseCsv(csv);
  assert.equal(rows[0].result.data?.street, '1 "West", Road');
  assert.deepEqual(parseCsv(exportCsv([rows[0].result.data!]))[0].result, rows[0].result);
  assert.equal(rows[3].result.success, false);
});
for (const agency of [false, true])
  for (const defer of [false, true])
    test('Free registration, resume and review ' + JSON.stringify({ agency, defer }), async () => {
      const db = new DatabaseSync(':memory:');
      for (const path of readdirSync('database/migrations')
        .filter((f) => f.endsWith('.sql'))
        .sort())
        db.exec(readFileSync('database/migrations/' + path, 'utf8'));
      const DB = {
        prepare: (q: string) => ({
          bind: (...args: string[]) => ({
            all: () => ({ results: db.prepare(q).all(...args) }),
            first: () => db.prepare(q).get(...args),
            run: () => db.prepare(q).run(...args),
          }),
        }),
        batch: (writes: { run: () => unknown }[]) => {
          db.exec('BEGIN');
          try {
            for (const w of writes) w.run();
            db.exec('COMMIT');
          } catch (e) {
            db.exec('ROLLBACK');
            throw e;
          }
        },
      };
      const origin = 'http://localhost',
        email = 'client@example.test';
      const env = {
        DB,
        APP_ENV: 'local',
        FIREBASE_PROJECT_ID: 'test-project',
        FIREBASE_API_KEY: 'fixture',
        APP_ORIGIN: origin,
        DATA_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString('base64'),
        OPERATIONS_EMAIL: 'ops@example.test',
        LEGAL_ACCEPTANCE_ENABLED: 'true',
      };
      const context = { get: () => ({ env }) };
      let cookie = '';
      const session = () => db.prepare('SELECT * FROM client_onboarding_sessions').get();
      const request = () => new Request(origin + '/signup', { headers: { origin, cookie } });
      async function post(stage: number, fields: Record<string, string | File>) {
        const body = new FormData();
        body.set('stage', String(stage));
        body.set('revision', String(session()?.revision ?? 0));
        for (const [k, v] of Object.entries(fields)) body.set(k, v);
        return api.setupAction({
          context,
          request: new Request(request(), { method: 'POST', body }),
        });
      }
      db.exec(
        "INSERT INTO users(id,email,created_at) VALUES('author','author@example.test','2020'),('reviewer','review@example.test','2020')",
      );
      const documents = ['privacy', 'platform-terms'].map((id) => {
        const sha256 = 'a'.repeat(64);
        db.prepare(
          "INSERT INTO legal_document_versions(id,document_key,version_label,title,body_json,content_sha256,status,created_by,created_at,approved_by,approved_at,effective_at,approval_reference) VALUES(?,?,'1','Title','[]',?,'approved','author','2020','reviewer','2021','2021','reference')",
        ).run(id, id, sha256);
        return { id, sha256 };
      });
      const invalid = await post(1, { token: 'invalid' });
      assert.equal(invalid.init.status, 422);
      assert.equal(session(), undefined);
      const tokenFor = (verified: boolean, audience = 'test-project') =>
        new SignJWT({
          email,
          email_verified: verified,
          auth_time: Math.floor(Date.now() / 1000),
          firebase: { sign_in_provider: 'password' },
        })
          .setProtectedHeader({ alg: 'RS256', kid: 'test' })
          .setSubject('test-uid')
          .setAudience(audience)
          .setIssuer('https://securetoken.google.com/test-project')
          .setIssuedAt()
          .setExpirationTime('5m')
          .sign(pair.privateKey);
      for (const token of [await tokenFor(false), await tokenFor(true, 'another-project')]) {
        assert.equal((await post(1, { token })).init.status, 422);
        assert.equal(session(), undefined);
      }
      const registration = await post(1, { token: await tokenFor(true) });
      assert.equal(registration.status, 302);
      cookie = registration.headers.get('set-cookie');
      assert.equal(session()?.firebase_uid, 'test-uid');
      const bypass = await api.handleApi(
        new Request(origin + '/api/onboarding', {
          method: 'POST',
          headers: { origin, cookie, 'Content-Type': 'application/json' },
          body: '{}',
        }),
        env,
      );
      assert.equal(bypass.status, 409);
      await post(2, { flow: agency ? 'ONB-RES-AGENCY' : 'ONB-RES-OWNER' });
      assert.equal(session()?.current_stage, 3);
      await api.signOut(request(), env);
      await assert.rejects(post(3, {}));
      cookie = await api.createVerifiedSession(new Request(origin), env, email);
      assert.equal((await api.setupLoader({ request: request(), context })).stage, 3);
      const contact = {
        firstName: 'Sam',
        lastName: 'Test',
        email,
        phone: '0488123456',
        billingAddress: 'Perth',
        legalConsent: JSON.stringify({ acknowledged: true, documents }),
      };
      if (agency) {
        await post(3, contact);
        assert.equal(session()?.current_stage, 3);
      }
      await post(
        3,
        agency
          ? {
              ...contact,
              businessName: 'Management',
              abn: '12345678901',
              acn: '',
              entityType: 'Trust',
              registeredAddress: 'Como',
              same: 'on',
              accountsEmail: email,
            }
          : contact,
      );
      assert.equal(session()?.current_stage, 4);
      assert.ok(!String(session()?.draft_envelope).includes(email));
      if (!defer) {
        const result = await post(4, { op: 'import', csv: new File([csv], 'test.csv') });
        assert.match(result.message, /2 added, 2 skipped.*duplicate.*Row 5/);
        await post(4, { op: 'save', street: '3 Main St', suburb: 'Perth', postcode: '6000' });
        const duplicate = await post(4, {
          op: 'save',
          street: '3 Main Street',
          suburb: 'Perth',
          postcode: '6000',
        });
        assert.match(duplicate.data.message, /duplicate/);
        await post(4, {
          op: 'save',
          index: '2',
          street: '4 Main St',
          suburb: 'Perth',
          postcode: '6000',
        });
        await post(4, { remove: '2' });
        await post(4, { op: 'save', street: '5 Main St', suburb: 'Perth', postcode: '6000' });
        const template = readFileSync(
          'apps/platform/public/proinspect-properties-template.csv',
          'utf8',
        );
        const sample = await post(4, { op: 'import', csv: new File([template], 'template.csv') });
        assert.match(sample.message, /2 added, 0 skipped/);
        await post(4, { authority: 'on' });
      } else await post(4, { op: 'later' });
      assert.equal(session()?.properties_deferred, Number(defer));
      await post(5, { plan: 'callback_requested', interests: 'open-home' });
      assert.equal(session()?.subscription_intent, 'callback_requested');
      assert.ok(
        db
          .prepare("SELECT id FROM outbox_events WHERE kind='subscription.callback_requested'")
          .get(),
      );
      await post(6, { review_confirmed: 'false' });
      assert.equal(session()?.completed_at, null);
      await post(6, { review_confirmed: 'true' });
      assert.ok(session()?.completed_at);
      assert.equal(session()?.approval_status, 'not_required');
      for (const t of [
        'properties',
        'client_property_links',
        'property_management_relationships',
        'residential_property_profiles',
        'residential_property_tenancy_snapshots',
      ])
        assert.equal(db.prepare('SELECT count(*) n FROM ' + t).get()?.n, defer ? 0 : 5);
      for (const t of ['subscriptions', 'payments', 'billing_accounts', 'cash_invoice_batches'])
        assert.equal(db.prepare('SELECT count(*) n FROM ' + t).get()?.n, 0);
      assert.equal(
        db.prepare('SELECT service_area FROM client_service_interests').get()?.service_area,
        'leasing',
      );
      if (!agency && !defer) {
        const token = 'b'.repeat(64);
        db.exec(
          "INSERT INTO staff_profiles(user_id,role) VALUES('author','administrator'); INSERT INTO tenancies(id,property_id,status,starts_at) SELECT 'lease',id,'active','2020' FROM properties LIMIT 1",
        );
        db.prepare(
          "INSERT INTO invitations(token_hash,email,tenancy_id,role,expires_at,created_by,created_at) VALUES(?,?,'lease','tenant','2099','author','2020')",
        ).run(await digest(token), 'tenant@example.test');
        const preview = () =>
          api.handleApi(
            new Request(origin + '/api/invitations/preview?token=' + token, {
              headers: { cookie },
            }),
            env,
          );
        assert.equal((await preview()).status, 404);
        cookie = await api.createVerifiedSession(new Request(origin), env, 'tenant@example.test');
        assert.equal((await preview()).status, 200);
        const accept = () =>
          api.handleApi(
            new Request(origin + '/api/invitations/accept', {
              method: 'POST',
              headers: { cookie, origin, 'Content-Type': 'application/json' },
              body: JSON.stringify({ token }),
            }),
            env,
          );
        assert.equal((await accept()).status, 200);
        assert.equal((await accept()).ok, false);
        assert.equal(
          db.prepare('SELECT tenancy_id FROM tenancy_memberships').get()?.tenancy_id,
          'lease',
        );
      }
      db.close();
    });
