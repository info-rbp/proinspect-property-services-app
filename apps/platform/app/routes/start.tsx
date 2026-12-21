import { progress } from '../lib/client-setup.server';
import { Link, redirect, useLoaderData, type LoaderFunctionArgs } from 'react-router';
import { loadApi } from '../lib/api.server';
import type { Workspace } from '../../../../packages/domain/index';
import { bookingIntent } from '../../../../packages/domain/booking-intent';
import { entryFlow, resolvePortalEntry } from '../../../../packages/onboarding/entry';

export const meta = () => [
  { title: 'Get started | ProInspect' },
  { name: 'robots', content: 'noindex,nofollow' },
];
export async function loader({ request, context }: LoaderFunctionArgs) {
  const session = await loadApi(request, context, '/api/session');
  const query = new URL(request.url).searchParams;
  const flow = entryFlow(query.get('flow'));
  const service = bookingIntent(query.get('service'));
  const saved = await progress(request, context);
  if (saved && !saved.completed_at && flow !== 'ONB-INV-CORE')
    throw redirect('/signup?stage=' + saved.current_stage);
  const target = resolvePortalEntry(session.workspaces as Workspace[], flow, service);
  if (target) throw redirect(target);
  return { flow, service, intent: service, email: session.user.email };
}
export default function Start() {
  const { flow, service, intent, email } = useLoaderData<typeof loader>();
  const invited = flow === 'ONB-INV-CORE';
  return (
    <main id="main" className="auth-page form-width">
      <Link className="brand" to="/">
        ProInspect<span>PROPERTY SERVICES</span>
      </Link>
      <section className="panel stack">
        <p className="eyebrow">Your ProInspect account</p>
        <h1>{invited ? 'Connect to your invitation' : 'How will you use ProInspect?'}</h1>
        <p>
          Signed in as {email}.{' '}
          {invited
            ? 'Use the invitation sent to this email address by your authorised property owner or manager.'
            : 'Create a free client account or open the invitation sent to you.'}
        </p>
        {!invited && intent === 'one_off_inspection' && (
          <div className="notice">
            <p>
              <strong>One-off inspection selected.</strong> Choose Residential owner to register your property and arrange an inspection without starting a subscription.
            </p>
          </div>
        )}
        {invited ? (
          <>
            <p>
              Open your original invitation link to accept access. If you have not received one, ask
              your representative to invite this email address. ProInspect can help you resolve a
              missing or expired invitation.
            </p>
            <p className="small">
              Invitations connect you only to the relevant tenancy, premises, building or scheme. A
              sign-up choice does not create a property relationship or management authority.
            </p>
            <div className="actions">
              <Link className="button" to="/workspaces">
                Check my existing access
              </Link>
              <Link className="button secondary" to="/contact">
                Get help with access
              </Link>
            </div>
            <p>
              Looking for a rental?{' '}
              <Link to="/properties-for-lease">Browse properties and apply</Link>. Applying for a
              property is separate from Resident Portal access.
            </p>
            <Link to="/start">Choose a different account type</Link>
          </>
        ) : (
          <>
            <Link className="button" to="/signup">
              Create Client Account
            </Link>
            <Link to="/start?flow=ONB-INV-CORE">Tenant invitation help</Link>
          </>
        )}
        <div className="form-footer">
          <Link to="/workspaces">My ProInspect</Link>
          <Link to="/account">Account &amp; sign-in security</Link>
        </div>
      </section>
    </main>
  );
}
