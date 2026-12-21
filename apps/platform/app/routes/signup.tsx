import { useRef, useState, type FormEvent } from 'react';
import {
  Form,
  Link,
  useSubmit,
  useActionData,
  useLoaderData,
  useNavigation,
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
} from 'react-router';
import { setupAction, setupLoader } from '../lib/client-setup.server';
import { LegalAcceptance } from '../components/LegalAcceptance';
import { RoomCounters } from '../components/ResidentialPropertyWizard';
import {
  choices,
  entities,
  exportCsv,
  plans,
  catalogue,
  services,
  type Property,
} from '../../../../packages/onboarding/client';
import './signup.css';
export const meta = () => [
  { title: 'Create Client Account | ProInspect' },
  { name: 'robots', content: 'noindex,nofollow' },
];
export function loader(args: LoaderFunctionArgs) {
  return setupLoader(args);
}
export function action(args: ActionFunctionArgs) {
  return setupAction(args);
}
const steps = ['Account', 'Type', 'Details', 'Properties', 'Services', 'Review'];
function Account({ apiKey }: { apiKey?: string }) {
  const submit = useSubmit();
  const password = useRef<HTMLInputElement>(null),
    confirm = useRef<HTMLInputElement>(null);
  const [show, toggle] = useState(false),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState('');
  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    if (!password.current || password.current.value !== confirm.current?.value)
      return setNotice('Passwords must match.');
    const credentials = {
      email: f.get('email'),
      password: password.current.value,
      returnSecureToken: true,
    };
    async function firebase(op: string, body: unknown) {
      const res = await fetch(
        'https://identitytoolkit.googleapis.com/v1/accounts:' +
          op +
          '?key=' +
          encodeURIComponent(apiKey!),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
      );
      const result = (await res.json()) as {
        idToken: string;
        users: { emailVerified: boolean }[];
        error?: { message: string };
      };
      if (!res.ok && result.error?.message !== 'EMAIL_EXISTS') throw Error();
      return result;
    }
    setBusy(true);
    try {
      const created = await firebase('signUp', credentials);
      const { idToken } = created.idToken
        ? created
        : await firebase('signInWithPassword', credentials);
      const { users } = await firebase('lookup', { idToken });
      if (!users[0].emailVerified) {
        await firebase('sendOobCode', { requestType: 'VERIFY_EMAIL', idToken });
        setNotice('Open the verification link in your email, then return here and press Continue.');
      } else await submit({ stage: '1', token: idToken }, { method: 'post' });
    } catch {
      setNotice('Could not create or verify your account. Check your details or use Sign In.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <form className="stack" method="post" onSubmit={register}>
        <label>
          Email address
          <input required type="email" name="email" autoComplete="email" />
        </label>
        {['password', 'confirm'].map((name, i) => (
          <label key={name}>
            {i ? 'Confirm password' : 'Password · at least 8 characters'}
            <input
              required
              ref={i ? confirm : password}
              autoComplete="new-password"
              type={show ? 'text' : 'password'}
              minLength={8}
            />
          </label>
        ))}
        <label>
          <input type="checkbox" onChange={(e) => toggle(e.target.checked)} />{' '}
          {show ? 'Hide' : 'Show'} passwords
        </label>
        <p role="status">
          {apiKey ? notice : 'Firebase registration is not configured. Contact ProInspect.'}
        </p>
        <button disabled={!apiKey || busy}>{busy ? 'Checking…' : 'Continue'}</button>
      </form>
      <p>
        Already registered? <Link to="/signin">Sign In</Link>
      </p>
      <p>Tenant or resident? Open your invitation email.</p>
    </>
  );
}
function Editor({ row, index, cancel }: { row?: Property; index: number; cancel: () => void }) {
  const [counts, set] = useState({
    bedrooms: row?.bedrooms ?? 0,
    bathrooms: row?.bathrooms ?? 0,
    ensuites: row?.ensuites ?? 0,
    separateToilets: row?.separate_toilets ?? 0,
    carSpaces: row?.car_spaces ?? 0,
  });
  return (
    <>
      <input type="hidden" name="index" value={index} />
      <div className="setup-fields">
        <label>
          Street address
          <input name="street" required defaultValue={row?.street} />
        </label>
        <label>
          Suburb
          <input required name="suburb" defaultValue={row?.suburb} />
        </label>
        <label>
          Postcode · WA
          <input
            name="postcode"
            required
            inputMode="numeric"
            pattern="[0-9]{4}"
            defaultValue={row?.postcode}
          />
        </label>
        {(['type', 'occupancy', 'furnishing'] as const).map((k) => (
          <label key={k}>
            {k === 'type' ? 'Property type' : k === 'occupancy' ? 'Occupancy' : 'Furnishing'}
            <select name={k} defaultValue={row?.[k]}>
              {choices[k].map((v) => (
                <option key={v} value={v}>
                  {v.replaceAll('_', ' ')}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <RoomCounters
        features={counts}
        updateCount={(k, delta) => {
          const next = { ...counts, [k]: counts[k] + delta };
          next.ensuites = Math.min(next.ensuites, next.bathrooms);
          set(next);
        }}
      />
      {Object.entries(counts).map(([k, v]) => (
        <input
          key={k}
          type="hidden"
          name={k.replace('carSpaces', 'car_spaces').replace('separateToilets', 'separate_toilets')}
          value={v}
        />
      ))}
      <div className="actions">
        <button name="op" value="save">
          Save property
        </button>
        <button className="secondary" type="button" onClick={cancel}>
          Cancel
        </button>
      </div>
    </>
  );
}
function address(p: Property) {
  return p.street + ', ' + p.suburb + ' WA ' + p.postcode;
}
function Properties({ rows, agency }: { rows: Property[]; agency: boolean }) {
  const [editing, edit] = useState<number | null>(null);
  return (
    <>
      <p>
        {agency ? 'Add the properties you manage.' : 'Add the properties you own and manage.'} Leave
        access codes and tenant details out.
      </p>
      {editing !== null ? (
        <Editor index={editing} row={rows[editing]} cancel={() => edit(null)} />
      ) : (
        <>
          {rows.map((row, i) => (
            <div className="setup-tile" key={i}>
              <strong>{address(row)}</strong>
              <button type="button" className="secondary" onClick={() => edit(i)}>
                Edit
              </button>
              <button name="remove" value={i} className="secondary" formNoValidate>
                Remove
              </button>
            </div>
          ))}
          <button type="button" onClick={() => edit(-1)}>
            Add property
          </button>
          <section className="setup-option stack">
            <h3>Import properties</h3>
            <div className="actions">
              <a download href="/proinspect-properties-template.csv">
                Download CSV template
              </a>
              {!!rows.length && (
                <a
                  download="properties.csv"
                  href={'data:text/csv;charset=utf-8,' + encodeURIComponent(exportCsv(rows))}
                >
                  Export CSV
                </a>
              )}
            </div>
            <input aria-label="Choose CSV" name="csv" type="file" accept=".csv" />
            <button name="op" value="import" formNoValidate>
              Import CSV
            </button>
          </section>
          {rows.length ? (
            <>
              <label>
                <input type="checkbox" name="authority" required /> I’m authorised to add these
                properties.
              </label>
              <button>Continue</button>
            </>
          ) : (
            <button name="op" value="later">
              Add properties later
            </button>
          )}
        </>
      )}
    </>
  );
}
export default function Signup() {
  const state = useLoaderData<typeof loader>();
  return <Wizard key={state.stage + '-' + state.revision} {...state} />;
}
function Wizard({
  stage,
  email,
  agency,
  draft,
  revision,
  apiKey,
  legal,
}: Awaited<ReturnType<typeof loader>>) {
  const result = useActionData<typeof action>(),
    busy = useNavigation().state !== 'idle';
  const c = draft.contact,
    b = c?.company,
    rows = draft.properties;
  const [business, setBusiness] = useState(!!b),
    [same, setSame] = useState(!b || b.registeredAddress === b.billingAddress);
  const labels = {
    individual: agency ? 'Book per property' : 'Pay as you go',
    callback_requested: agency ? 'Portfolio subscription' : 'All Inclusive subscription',
    later: 'Decide later',
  };
  const field = (name: string, label: string, value = '', type = 'text') => (
    <label>
      {label}
      <input name={name} type={type} defaultValue={value} required={name !== 'acn'} />
    </label>
  );
  const tile = (title: string, to: number, body: React.ReactNode) => (
    <section className="setup-tile">
      <div>
        <h3>{title}</h3>
        {body}
      </div>
      <Link aria-label={'Edit ' + title} to={'/signup?stage=' + to}>
        Edit
      </Link>
    </section>
  );
  return (
    <main className="client-setup" id="main">
      <header>
        <Link to="/">ProInspect</Link>
        <span>Step {stage} of 6</span>
        {email && (
          <Form method="post" action="/signout">
            <button className="secondary">Sign out</button>
          </Form>
        )}
      </header>
      <ol>
        {steps.map((s, i) => (
          <li
            key={s}
            aria-current={stage === i + 1 ? 'step' : undefined}
            className={stage >= i + 1 ? 'reached' : ''}
          >
            {s}
          </li>
        ))}
      </ol>
      <section className="panel stack">
        <h1>
          {
            [
              'Create Client Account',
              'Account type',
              'Your details',
              'Properties',
              'Services',
              'Review & finalise',
            ][stage - 1]
          }
        </h1>
        {result?.message && <p role="status">{result.message}</p>}
        {stage === 1 ? (
          <Account apiKey={apiKey} />
        ) : (
          <Form method="post" encType="multipart/form-data" className="stack">
            <input type="hidden" name="stage" value={stage} />
            <input type="hidden" name="revision" value={revision} />
            <fieldset disabled={busy} className="stack">
              {stage === 2 && (
                <>
                  <p>Both accounts are free. You can book one-off inspections with either.</p>
                  {['Property Owner', 'Property Management'].map((label, i) => (
                    <label className="setup-option" key={label}>
                      <input
                        type="radio"
                        name="flow"
                        required
                        defaultChecked={agency === !!i}
                        value={i ? 'ONB-RES-AGENCY' : 'ONB-RES-OWNER'}
                      />{' '}
                      <strong>{label}</strong>
                      <p>
                        {i
                          ? 'I manage properties for other owners.'
                          : 'I look after my own properties.'}
                      </p>
                    </label>
                  ))}
                </>
              )}
              {stage === 3 && (
                <>
                  <h2>Contact person</h2>
                  <div className="setup-fields">
                    {field('firstName', 'First name', c?.firstName)}
                    {field('lastName', 'Last name', c?.lastName)}
                    {field('phone', 'Phone number', c?.phone, 'tel')}
                    {field('email', 'Email address', c?.email ?? email, 'email')}
                    {field('billingAddress', 'Billing address', c?.billingAddress)}
                  </div>
                  {!agency && (
                    <label>
                      <input
                        type="checkbox"
                        name="business"
                        checked={business}
                        onChange={(e) => setBusiness(e.target.checked)}
                      />{' '}
                      Add company details
                    </label>
                  )}
                  {(agency || business) && (
                    <>
                      <h2>Company details</h2>
                      <div className="setup-fields">
                        {field('businessName', 'Business / entity name', b?.businessName)}
                        <label>
                          Entity type
                          <select name="entityType" defaultValue={b?.entityType}>
                            {entities.map((e) => (
                              <option key={e}>{e}</option>
                            ))}
                          </select>
                        </label>
                        {field('abn', 'ABN', b?.abn)}
                        {field('acn', 'ACN (optional)', b?.acn)}
                        {field('registeredAddress', 'Registered address', b?.registeredAddress)}
                        {field('accountsEmail', 'Accounts email', b?.accountsEmail, 'email')}
                      </div>
                      <label>
                        <input
                          type="checkbox"
                          name="same"
                          checked={same}
                          onChange={(e) => setSame(e.target.checked)}
                        />{' '}
                        Same as registered address
                      </label>
                      {!same &&
                        field('companyBilling', 'Company billing address', b?.billingAddress)}
                    </>
                  )}
                  {legal ? (
                    <LegalAcceptance purpose="onboarding" />
                  ) : (
                    <p role="alert">
                      Privacy Notice and Terms of Service unavailable. Please contact ProInspect.
                    </p>
                  )}
                </>
              )}
              {stage === 4 && <Properties rows={rows} agency={agency} />}
              {stage === 5 && (
                <>
                  <h2>How would you like to book?</h2>
                  {plans.map((p) => (
                    <label key={p} className="setup-option">
                      <input
                        required
                        type="radio"
                        name="plan"
                        value={p}
                        defaultChecked={draft.plan === p}
                      />{' '}
                      {labels[p]}
                      {p === 'callback_requested' && (
                        <p>
                          Someone from ProInspect will contact you to discuss pricing and setup.
                          Nothing starts today.
                        </p>
                      )}
                    </label>
                  ))}
                  <h2>Services you’re interested in (optional)</h2>
                  {services.map((s) => (
                    <label key={s}>
                      <input
                        type="checkbox"
                        name="interests"
                        value={s}
                        defaultChecked={draft.interests.includes(s)}
                      />{' '}
                      {catalogue[s].label} · {catalogue[s].duration}
                    </label>
                  ))}
                </>
              )}
              {stage === 6 && (
                <>
                  {tile(
                    'Account',
                    2,
                    <p>
                      {email} · {agency ? 'Property Management' : 'Property Owner'}
                    </p>,
                  )}
                  {tile(
                    'Contact person',
                    3,
                    <p>
                      {c?.firstName} {c?.lastName} · {c?.phone} · {c?.email}
                      <br />
                      {c?.billingAddress}
                    </p>,
                  )}
                  {tile(
                    'Company details',
                    3,
                    b ? (
                      <p>
                        {b.businessName} · {b.entityType} · ABN {b.abn} {b.acn && '· ACN ' + b.acn}
                        <br />
                        Registered at {b.registeredAddress}
                        <br />
                        Billing — {b.billingAddress} · {b.accountsEmail}
                      </p>
                    ) : (
                      'None'
                    ),
                  )}
                  {tile(
                    'Properties',
                    4,
                    rows.length
                      ? rows.map((p, i) => (
                          <p key={i}>
                            {address(p)} · {p.type} · {agency ? 'Managing agent' : 'Self-managed'} ·{' '}
                            {p.occupancy} · {p.furnishing.replaceAll('_', ' ')}
                            <br />
                            {p.bedrooms} bed · {p.bathrooms} bath · {p.ensuites} en-suite ·{' '}
                            {p.separate_toilets} separate toilets · {p.car_spaces} parking
                          </p>
                        ))
                      : 'Add later',
                  )}
                  {tile(
                    'Services',
                    5,
                    <p>
                      {labels[draft.plan!]} {draft.interests.length > 0 && ' · '}
                      {draft.interests.map((id) => catalogue[id].label).join(', ')}
                    </p>,
                  )}
                  <label>
                    <input type="checkbox" required name="review_confirmed" value="true" /> I
                    confirm the details above are correct.
                  </label>
                </>
              )}
              {stage !== 4 && (
                <button disabled={stage === 3 && !legal}>
                  {stage === 6 ? 'Enter my portal' : 'Continue'}
                </button>
              )}
            </fieldset>
            {stage > 2 && <Link to={'/signup?stage=' + (stage - 1)}>Back</Link>}
          </Form>
        )}
      </section>
    </main>
  );
}
