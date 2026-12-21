import { Link, redirect, type LoaderFunctionArgs } from 'react-router';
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
    description: 'For property owners, property managers, and existing commercial or strata clients. Access the property and organisation workspaces you are authorised to use.',
    returnTo: '/workspaces',
  },
  {
    title: 'Tenant Sign In',
    description: 'For tenants and co-living residents invited to a property or tenancy. Sign in using your invited email address to access your verified tenancy records.',
    returnTo: '/start?flow=ONB-INV-CORE',
  },
] as const;

export default function ClientEntry() {
  return (
    <main id="main" className="auth-page pi-entry-page">
      <div className="pi-entry-wrap">
        <div className="pi-entry-intro">
          <p className="eyebrow">ProInspect Portal</p>
          <h1>Sign in to ProInspect</h1>
          <p>Sign In to the ProInspect system as a client or tenant or sign up today</p>
        </div>
        <div className="pi-entry-options">
          {signInOptions.map((option) => (
            <article key={option.title} className="panel pi-entry-card">
              <h2>{option.title}</h2>
              <p>{option.description}</p>
              <div className="pi-entry-card-actions">
                <Link className="button" to={'/signin?returnTo=' + encodeURIComponent(option.returnTo)}>
                  {option.title}
                </Link>
              </div>
            </article>
          ))}
          <article className="panel pi-entry-card">
            <h2>Client Sign Up</h2>
            <p>New to ProInspect? Create a free client account to request inspections, manage your properties and view reports.</p>
            <div className="pi-entry-card-actions">
              <Link className="button" to="/signup">Create a free client account</Link>
            </div>
          </article>
        </div>
        <div className="pi-entry-footer">
          <Link to="/">Return to website</Link>
          <Link to="/help-centre">Help Centre</Link>
        </div>
      </div>
    </main>
  );
}
