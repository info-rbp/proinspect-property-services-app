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

export default function ClientEntry() {
  return (
    <main id="main" className="auth-page pi-entry-page">
      <div className="pi-entry-wrap">
        <p className="eyebrow">ProInspect Portal</p>
        <h1>Welcome to ProInspect</h1>
        <div className="pi-entry-options">
          <article className="panel pi-entry-card">
            <h2>Create Client Account</h2>
            <p>
              For property owners and property managers. Registration is free and nothing starts
              today.
            </p>
            <Link className="button" to="/signup">
              Create Client Account
            </Link>
          </article>
          <article className="panel pi-entry-card">
            <h2>Sign In</h2>
            <p>Continue setting up your account or open your workspace.</p>
            <Link className="button" to="/signin">
              Sign In
            </Link>
          </article>
        </div>
        <section className="panel">
          <h2>Tenant access · invitation only</h2>
          <p>Use the invitation sent to your email address to get started.</p>
          <Link to="/signin?returnTo=%2Fstart%3Fflow%3DONB-INV-CORE">Tenant Sign In</Link>
        </section>
      </div>
    </main>
  );
}
