import { Link, redirect, type LoaderFunctionArgs } from 'react-router';
import { principal } from '../../../../packages/auth/server';
import { platformEnv } from '../../../../packages/database/context';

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
    canRegister: true,
  },
  {
    title: 'Tenant Sign In',
    description: 'For tenants and co-living residents invited to a property or tenancy. Sign in using your invited email address to access your verified tenancy records.',
    returnTo: '/start?flow=ONB-INV-CORE',
    canRegister: false,
  },
] as const;

export default function ClientEntry() {
  return (
    <main id="main" className="auth-page pi-entry-page">
      <div className="pi-entry-wrap">
        <div className="pi-entry-intro">
          <p className="eyebrow">ProInspect Portal</p>
          <h1>Sign in to ProInspect</h1>
          <p>Choose client or tenant access. Both use the same secure email sign-in; your verified relationships determine which records and workspaces you can access.</p>
          <p>Creating a client account is free and does not start a subscription or payment.</p>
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
                {option.canRegister && (
                  <Link className="button secondary" to="/signup">
                    Create a free client account
                  </Link>
                )}
              </div>
            </article>
          ))}
        </div>
        <div className="pi-entry-footer">
          <Link to="/">Return to website</Link>
          <Link to="/help-centre">Help Centre</Link>
        </div>
      </div>
    </main>
  );
}
