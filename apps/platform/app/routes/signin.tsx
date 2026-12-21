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
import { authDestination, withService } from '../../../../packages/onboarding/entry';
import { apiError } from '../../worker/api';
import { Feedback, Field } from '../../../../packages/ui/components';
import { Turnstile } from '../components/Turnstile';
export const meta = () => [
  { title: 'Sign In | ProInspect' },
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
    staging: stagingAccess(request, env),
    preview: url.searchParams.get('preview') === 'design',
    signup: url.searchParams.get('signup') === '1',
    flow: url.searchParams.get('flow'),
    returnTo: returnTo === '/start' ? withService(returnTo, serviceId) : returnTo,
    siteKey: env.TURNSTILE_SITE_KEY,
    local: isLocal(request, env),
    demo: localDemoEnabled(request, env),
  };
}
export async function action({ request, context }: ActionFunctionArgs) {
  try {
    if (new URL(request.url).searchParams.get('preview') === 'design')
      return data({ error: 'Design preview cannot submit credentials.' }, { status: 403 });
    const form = await request.formData();
    const returnTo = authDestination(form.get('returnTo'));
    const env = platformEnv(context);
    if (form.get('access') === 'email') form.delete('password');
    form.delete('access');
    if (form.get('password')) {
      const cookie = await localDemoSignIn(request, env, form.get('email'), form.get('password'));
      return redirectDocument(returnTo, { status: 303, headers: { 'Set-Cookie': cookie } });
    }
    if (stagingAccess(request, env)) {
      requireOrigin(request, env);
      return redirectDocument('/auth/staging?' + new URLSearchParams({ returnTo }), 303);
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
    <main id="main" className="auth-page">
      <Link className="brand" to="/">
        ProInspect<span>PROPERTY OPERATIONS</span>
      </Link>
      <div className="auth-grid">
        <section className="auth-copy">
          <p className="eyebrow">Your ProInspect account</p>
          <h1>Welcome back to ProInspect.</h1>
          <p>One email gives you access to your authorised workspaces.</p>
        </section>
        <section className="panel auth-panel">
          <h2>Sign In</h2>
          <p>
            {settings.demo
              ? 'Use a synthetic local account. No email or live provider is used.'
              : settings.staging
                ? 'Use an approved staging email.'
                : 'Enter your email to receive a secure sign-in link.'}
          </p>
          <Form method="post" className="form" reloadDocument={settings.staging}>
            <input type="hidden" name="returnTo" value={settings.returnTo} />
            {settings.demo ? (
              <>
                <Field label="Demo email address" name="email">
                  <input id="email" name="email" type="email" autoComplete="username" required defaultValue="client@proinspect.test" />
                </Field>
                <Field label="Demo password" name="password">
                  <input id="password" name="password" type="password" autoComplete="current-password" required />
                </Field>
              </>
            ) : !settings.staging ? (
              <>
                <Field label="Email address" name="email">
                  <input id="email" name="email" type="email" autoComplete="email" required placeholder="you@example.com" />
                </Field>
                <Turnstile siteKey={settings.siteKey} />
              </>
            ) : null}
            <Feedback value={result} />
            <button className="primary" disabled={pending}>
              {settings.demo
                ? 'Sign in to demo'
                : settings.staging
                  ? 'Continue with staging email'
                  : pending
                    ? 'Sending link…'
                    : 'Email sign-in link'}
            </button>
            {settings.local && result?.localSignInUrl && (
              <div className="notice warning">
                <p>Local development only. This link is never returned in a hosted environment.</p>
                <Link to={result.localSignInUrl}>Continue with local sign-in</Link>
              </div>
            )}
          </Form>
          <p className="auth-foot">
            New to ProInspect? <Link to="/signup">Create Client Account</Link>
          </p>
          <p className="auth-foot">Registration is free. Tenant access is invitation-only.</p>
          <p className="auth-foot">
            Have an invitation? Open the original link and use the email it was sent to. Looking for
            a rental? <Link to="/properties-for-lease">View properties and apply</Link>.
          </p>
          <p className="auth-foot">
            <Link to="/privacy">Privacy information</Link> ·{' '}
            <Link to="/contact">Get help signing in</Link>
          </p>
        </section>
      </div>
    </main>
  );
}
