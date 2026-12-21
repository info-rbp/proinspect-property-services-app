import { useEffect, useState } from 'react';
import { DesignDashboard, designAccount, restoredDemo, rememberDemo, type DesignAccount } from '../components/DesignDashboard';
import './account-access.css';
import {
  Form,
  Link,
  useLoaderData,
  useActionData,
  useNavigation,
  type LoaderFunctionArgs,
  type ActionFunctionArgs,
  data,
  redirectDocument,
} from 'react-router';
import { platformEnv } from '../../../../packages/database/context';
import { beginSignIn, isLocal, localDemoEnabled, localDemoSignIn, requireOrigin } from '../../../../packages/auth/server';
import { stagingAccess } from '../../../../packages/auth/staging-access';
import { bookingIntent } from '../../../../packages/domain/booking-intent';
import {
  authDestination,
  entryFlow,
  entryPath,
  onboardingIntent,
  withService,
} from '../../../../packages/onboarding/entry';
import { apiError } from '../../worker/api';
import { Feedback, Field } from '../../../../packages/ui/components';
import { Turnstile } from '../components/Turnstile';
export const meta = ({ data: settings }: { data?: { signup: boolean } }) => [
  { title: settings?.signup ? 'Create your free account | ProInspect' : 'Sign in | ProInspect' },
  { name: 'robots', content: 'noindex,nofollow' },
];
export function loader({ request, context }: LoaderFunctionArgs) {
  const env = platformEnv(context);
  const url = new URL(request.url);
  const returnTo = authDestination(url.searchParams.get('returnTo'));
  const destination = new URL(returnTo, url.origin);
  const serviceId =
    bookingIntent(destination.searchParams.get('service')) ??
    bookingIntent(url.searchParams.get('service'));
  return {
    preview: url.searchParams.get('preview') === 'design',
    signup: false,
    demo: localDemoEnabled(request, env),
    staging: stagingAccess(request, env),
    returnTo: returnTo === '/start' ? withService(returnTo, serviceId) : returnTo,
    chooseRole: destination.pathname === '/start',
    flow:
      entryFlow(destination.searchParams.get('flow')) ?? entryFlow(url.searchParams.get('flow')),
    intent:
      onboardingIntent(destination.searchParams.get('intent')) ??
      onboardingIntent(url.searchParams.get('intent')),
    siteKey: env.TURNSTILE_SITE_KEY,
    local: isLocal(request, env),
  };
}
export async function action({ request, context }: ActionFunctionArgs) {
  try {
    if (new URL(request.url).searchParams.get('preview') === 'design')
      return data({ error: 'Design preview cannot submit credentials.' }, { status: 403 });
    const form = await request.formData();
    let returnTo = authDestination(form.get('returnTo'));
    const destination = new URL(returnTo, request.url);
    if (form.get('mode') === 'signup' && destination.pathname === '/start') {
      const rawChoice = String(form.get('flow') ?? '');
      const isOneOff = rawChoice === 'ONB-RES-OWNER:one_off_inspection';
      const normalizedFlow = isOneOff ? 'ONB-RES-OWNER' : rawChoice;
      const flow = entryFlow(normalizedFlow);
      if (!flow)
        return data(
          { error: 'Choose the role that best describes you to continue.' },
          { status: 422 },
        );
      returnTo = entryPath(flow, destination.searchParams.get('service'));
      if (isOneOff) {
        returnTo += (returnTo.includes('?') ? '&' : '?') + 'intent=one_off_inspection';
      }
    }
    const env = platformEnv(context);
    if (form.get('access') === 'email') form.delete('password');
    form.delete('access');
    if (form.get('password')) {
      const cookie = await localDemoSignIn(request, env, form.get('email'), form.get('password'));
      return redirectDocument('/start', { status: 303, headers: { 'Set-Cookie': cookie } });
    }
    if (stagingAccess(request, env)) {
      requireOrigin(request, env);
      return redirectDocument('/auth/staging?' + new URLSearchParams({returnTo}), 303);
    }
    return await beginSignIn(request, env, {
      ...Object.fromEntries(form),
      returnTo,
    });
  } catch (error) {
    const response = apiError(error);
    const result = (await response.json()) as any;
    return data({ error: result.message, fields: result.fields }, { status: response.status });
  }
}
function AccessIcon({name}: {name: 'back' | 'arrow' | 'mail' | 'lock'}) {
  const paths = {
    back: 'M19 12H5m6-6-6 6 6 6',
    arrow: 'M5 12h14m-6-6 6 6-6 6',
    mail: 'M3 6h18v12H3V6Zm0 1 9 6 9-6',
    lock: 'M6 10h12v10H6V10Zm2 0V7a4 4 0 0 1 8 0v3m-4 4v2',
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>;
}

function AccessArtwork() {
  return <svg aria-hidden="true" className="pi-access-art" viewBox="0 0 390 256" fill="none">
    <g stroke="currentColor" strokeWidth=".65" opacity=".42">
      <circle cx="195" cy="128" r="103"/><circle cx="195" cy="128" r="118" strokeDasharray="2 6"/>
      <path d="M25 52h340M25 204h340M67 20v216m256-216v216M30 128h330M195 8v240" strokeDasharray="3 7"/>
    </g>
    <g stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round">
      <path d="M106 205V109a89 89 0 0 1 178 0v96z" fill="#224943"/>
      <path d="M118 205v-96a77 77 0 0 1 154 0v96m-142 0v-96a65 65 0 0 1 130 0v96"/>
      <path d="M142 205v-96a53 53 0 0 1 106 0v96z" fill="#315b4e"/>
      <path d="M152 118h86m-86 5h86m-43-65v60m-39-40 39 40 39-40M152 196h86m-86-62h86v53h-86z"/>
      <path d="M91 205h208m-219 8h230m-243 8h256"/>
      <circle cx="195" cy="160" r="12" fill="#123a34"/>
      <path d="M195 156v8m-3 0h6M63 90v12m-6-6h12m255 43v12m-6-6h12"/>
    </g>
  </svg>;
}

export default function SignIn() {
  const settings = useLoaderData<typeof loader>();
  const { preview, signup, staging } = settings;
  const tenant = settings.flow === 'ONB-INV-CORE';
  const admin = settings.returnTo.startsWith('/w/staff/');
  const title = signup ? 'Create your free account' : tenant ? 'Tenant Sign In' : admin ? 'Admin Sign In' : 'Client Sign In';
  const password = !signup && !staging;
  const portalSignIn = !signup && !admin;
  const demo = password && settings.demo && !preview;
  const browserDemo = password && !demo;
  const [account, setAccount] = useState<DesignAccount | null>(null);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  useEffect(() => {
    if (browserDemo) setAccount(restoredDemo());
  }, [browserDemo]);
  const result = useActionData<any>();
  const pending = useNavigation().state !== 'idle';
  if (account && browserDemo) return <DesignDashboard email={account} exit={() => { rememberDemo(null); setAccount(null); setShowPassword(false); }} />;
  const suffix = preview ? '&preview=design' : '';
  return (
    <main id="main" className={'auth-page pi-access' + (signup ? ' auth-page-signup' : '') + (portalSignIn ? ' pi-portal-signin' : '')}>
      <header>
        <Link className="brand" to="/">ProInspect<span>PROPERTY SERVICES</span></Link>
        <Link className="button secondary" to="/">{portalSignIn && <AccessIcon name="back"/>}Return To Website</Link>
      </header>
      <div className="pi-access-body">
        <Link className="pi-access-back" to={preview ? '/client?preview=design' : '/client'}>{portalSignIn ? <AccessIcon name="back"/> : '← '}Back to portal options</Link>
        <div className={portalSignIn ? 'pi-signin-layout' : undefined}>
        {portalSignIn && <aside className="pi-signin-aside" aria-label={tenant ? 'Tenant portal information' : 'Client portal information'}>
          <div className="pi-signin-aside-core">
            <p className="pi-signin-badge"><AccessIcon name="lock"/>{tenant ? 'Tenant portal' : 'Client portal'}</p>
            <p className="pi-signin-aside-title">Welcome back.</p>
            <p className="pi-signin-aside-copy">{tenant ? 'Find the requests, inspection details and documents shared with your tenancy.' : 'Find your property records, service bookings and reports in one place.'}</p>
            <AccessArtwork/>
          </div>
        </aside>}
        <div className={portalSignIn ? 'pi-signin-shell' : undefined}>
        <section className="panel auth-panel" aria-labelledby="account-access-heading">
          <p className="eyebrow">ProInspect Portal</p>
          <h1 id="account-access-heading">{title}</h1>
          <p>{signup ? 'Choose how you’ll use ProInspect.' : tenant ? 'Use the email address from your tenancy invitation.' : admin ? 'Access your authorised staff workspace.' : 'Use the email address linked to your client account.'}</p>
          {preview && !browserDemo && <p role="status">Design preview · Sign-in and registration are disabled.</p>}
          {staging && !preview && <p>Continue with your approved staging email.</p>}
          <Form method="post" className="form" reloadDocument={staging} onSubmit={async event => {
            const submitter = (event.nativeEvent as SubmitEvent).submitter;
            if (!browserDemo || submitter?.getAttribute('value') === 'email') return;
            event.preventDefault();
            const form = event.currentTarget;
            setError('');
            try {
              const selected = await designAccount(form.querySelector<HTMLInputElement>('#email')!.value,
                form.querySelector<HTMLInputElement>('#password')!.value);
              if (selected) { rememberDemo(selected); setAccount(selected); }
              else setError('Check your demo email address and password.');
            } catch {
              setError('Open the demo over HTTPS or localhost to continue.');
            }
          }}>
            <fieldset className="pi-access-fields" disabled={preview && !browserDemo}>
            <input type="hidden" name="returnTo" value={settings.returnTo} />
            <input type="hidden" name="mode" value={settings.signup ? 'signup' : 'signin'} />
            {settings.signup && settings.chooseRole && (
              <fieldset className="signup-choice-fieldset">
                <legend>What brings you to ProInspect?</legend>
                <p id="signup-choice-help" className="small">
                  Choose what you need to do. This guides setup; it does not grant property access.
                </p>
                <div className="signup-choice-grid" aria-describedby="signup-choice-help">
                  <label className="signup-choice">
                    <input type="radio" name="flow" value="ONB-RES-OWNER"
                      defaultChecked={settings.flow === 'ONB-RES-OWNER' && settings.intent !== 'one_off_inspection'} required />
                    <span className="signup-choice-copy">
                      <strong>I own a residential property</strong>
                      <span>Inspections, reports and support for property I own and self-manage.</span>
                    </span>
                  </label>
                  <label className="signup-choice">
                    <input type="radio" name="flow" value="ONB-RES-AGENCY"
                      defaultChecked={settings.flow === 'ONB-RES-AGENCY'} />
                    <span className="signup-choice-copy">
                      <strong>I manage properties for owners</strong>
                      <span>Apply for a reviewed property management organisation account.</span>
                    </span>
                  </label>
                  <label className="signup-choice">
                    <input type="radio" name="flow" value="ONB-RES-OWNER:one_off_inspection"
                      defaultChecked={settings.intent === 'one_off_inspection'} />
                    <span className="signup-choice-copy">
                      <strong>I need a one-off inspection</strong>
                      <span>For property I own and self-manage. No subscription required to register.</span>
                    </span>
                  </label>
                  <label className="signup-choice">
                    <input type="radio" name="flow" value="ONB-INV-CORE"
                      defaultChecked={settings.flow === 'ONB-INV-CORE'} />
                    <span className="signup-choice-copy">
                      <strong>I am a tenant or resident</strong>
                      <span>Use your invitation to access tenancy information.</span>
                    </span>
                  </label>
                </div>
              </fieldset>
            )}
            {!settings.staging && <><Field label="Email address" name="email">
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                placeholder="you@example.com"
              />
            </Field>
            {password && portalSignIn && (
              <div className="pi-signin-password">
                <Field label="Password" name="password">
                  <input id="password" name={demo ? "password" : undefined} type={showPassword ? 'text' : 'password'} autoComplete="current-password" maxLength={128} aria-describedby="portal-password-note" required />
                </Field>
                <button type="button" className="pi-signin-reveal" aria-controls="password" aria-pressed={showPassword} aria-label="Show password" onClick={() => setShowPassword(value => !value)}>{showPassword ? 'Hide' : 'Show'}</button>
              </div>
            )}
            {password && !portalSignIn && (
              <Field label="Password" name="password">
                <input id="password" name={demo ? "password" : undefined} type="password" placeholder="Enter your password" autoComplete="current-password" maxLength={128}
                  required />
              </Field>
            )}
            {password && portalSignIn && <p className="pi-signin-note" id="portal-password-note">{demo
              ? 'Use the local demo password, or request an email link.'
              : 'The password is for the sample dashboard only. Never enter your personal password here.'}</p>}
            {!preview && <Turnstile siteKey={settings.siteKey} />}</>}
            {error && <p role="alert">{error}</p>}
            <Feedback value={result} />
            {password && <button type="submit" className="primary" disabled={pending}>
              {pending && demo ? 'Signing in…' : 'Sign in'}
              {portalSignIn && <span className="pi-signin-button-icon"><AccessIcon name="arrow"/></span>}
            </button>}
            {password && !portalSignIn && <p className="small">{demo
              ? 'For other accounts, leave the password blank and request an email link.'
              : 'Passwords open a sample dashboard only. Use demo credentials, never your personal password.'}</p>}
            {signup && <p className="small">Verify your email to continue. No payment details are required.</p>}
            {password && portalSignIn && !preview && <p className="pi-signin-divider">Or sign in without a password</p>}
            {(!preview || signup) && <button type="submit" className={password ? 'button secondary' : 'primary'}
              disabled={pending} formNoValidate={password} name="access" value="email">
              {staging ? 'Continue with staging email' : pending ? 'Sending link…' : 'Email sign-in link'}
              {portalSignIn && <span className="pi-signin-button-icon"><AccessIcon name="mail"/></span>}
            </button>}
            </fieldset>
            {settings.local && result?.localSignInUrl && (
              <div className="notice warning">
                <p>Local development only. This link is never returned in a hosted environment.</p>
                <Link to={result.localSignInUrl}>Continue with local sign-in</Link>
              </div>
            )}
          </Form>
          <p className="auth-foot">
            {settings.signup ? (
              <>
                Already registered?{' '}
                <Link reloadDocument to={'/signin?returnTo=' + encodeURIComponent(settings.returnTo) + suffix}>
                  Sign in with your existing email
                </Link>
                .
              </>
            ) : (
              <>
                New to ProInspect?{' '}
                <Link reloadDocument to={'/signup?returnTo=' + encodeURIComponent(settings.returnTo) + suffix}>
                  Create a free account
                </Link>
                .
              </>
            )}
          </p>
          {signup && <p className="auth-foot">
            Registration is free and never starts a subscription. Property management access requires
            approval. Tenant and resident access is invitation-only and requires a verified invitation.
          </p>}
          <details className="auth-foot"><summary>Invitation and rental help</summary>
            Have an invitation? Open the original link and use the email it was sent to. Looking for
            a rental? <Link to="/properties-for-lease">View properties and apply</Link>.
          </details>
          <p className="auth-foot">
            <Link to="/privacy">Privacy information</Link> ·{' '}
            <Link to="/contact">Get help signing in</Link>
          </p>
        </section>
        </div>
        </div>
      </div>
    </main>
  );
}
