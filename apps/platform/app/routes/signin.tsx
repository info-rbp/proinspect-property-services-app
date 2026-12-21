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
import { beginSignIn, isLocal, requireOrigin } from '../../../../packages/auth/server';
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
    returnTo: returnTo === '/start' ? withService(returnTo, serviceId) : returnTo,
    siteKey: env.TURNSTILE_SITE_KEY,
    local: isLocal(request, env),
  };
}
export async function action({ request, context }: ActionFunctionArgs) {
  try {
    const form = await request.formData();
    const returnTo = authDestination(form.get('returnTo'));
    const env = platformEnv(context);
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
export default function SignIn() {
  const settings = useLoaderData<typeof loader>();
  const result = useActionData<any>();
  const pending = useNavigation().state !== 'idle';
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
            {settings.staging
              ? 'Use an approved staging email.'
              : 'Enter your email to receive a secure sign-in link.'}
          </p>
          <Form method="post" className="form" reloadDocument={settings.staging}>
            <input type="hidden" name="returnTo" value={settings.returnTo} />
            {!settings.staging && (
              <>
                <Field label="Email address" name="email">
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    placeholder="you@example.com"
                  />
                </Field>
                <Turnstile siteKey={settings.siteKey} />
              </>
            )}
            <Feedback value={result} />
            <button className="primary" disabled={pending}>
              {settings.staging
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
