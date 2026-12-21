import { Link, redirect, useSearchParams, type LoaderFunctionArgs } from 'react-router';
import { principal } from '../../../../packages/auth/server';
import { platformEnv } from '../../../../packages/database/context';

import './client-entry.css';

export const meta = () => [
  { title: 'Client or Tenant Sign In | ProInspect' },
  { name: 'robots', content: 'noindex,nofollow' },
];

export async function loader({ request, context }: LoaderFunctionArgs) {
  const user = await principal(request, platformEnv(context));
  if (user) throw redirect('/start');
  return null;
}

/**
 * Two clear entry choices, one existing verified-email authentication system.
 * These destinations guide the user after sign-in; neither grants membership.
 */
const signInOptions = [
  {
    title: 'Client Sign In',
    description: 'Sign in to your Client account with ProInspect here.',
    returnTo: '/workspaces',
  },
  {
    title: 'Tenant Sign In',
    description: 'Sign in to your Tenant account with ProInspect here.',
    returnTo: '/start?flow=ONB-INV-CORE',
  },
] as const;

export default function ClientEntry() {
  const [search] = useSearchParams();
  const preview = search.get('preview') === 'design';
  return (
    <main id="main" className="auth-page pi-entry-page">
      <Link className="button secondary pi-entry-return" to="/">Return To Website</Link>
      <div className="pi-entry-wrap">
        <div className="pi-entry-intro">
          <p className="eyebrow">ProInspect Portal</p>
          <h1>Sign in to ProInspect</h1>
          <p>Use the links below to sign up to an account with ProInspect or log-in to your account. From there you can submit requests, book services or see reports completed.</p>
        </div>
        <div className="pi-entry-options">
          <article className="panel pi-entry-card">
            <h2>Client Sign Up</h2>
            <p>Sign Up for an account with ProInspect here.</p>
            <div className="pi-entry-card-actions">
              <Link className="button" to={preview ? '/signup?preview=design' : '/signup'}>Create a free client account</Link>
            </div>
          </article>
          {signInOptions.map((option) => (
            <article key={option.title} className="panel pi-entry-card">
              <h2>{option.title}</h2>
              <p>{option.description}</p>
              <div className="pi-entry-card-actions">
                <Link className="button" to={'/signin?returnTo=' + encodeURIComponent(option.returnTo) + (preview ? '&preview=design' : '')}>
                  {option.title}
                </Link>
              </div>
            </article>
          ))}
        </div>
        <div className="pi-entry-footer">
          <Link to="/help-centre">Help Centre</Link>
          <Link to="/w/staff/operations">Admin Portal</Link>
        </div>
      </div>
    </main>
  );
}
