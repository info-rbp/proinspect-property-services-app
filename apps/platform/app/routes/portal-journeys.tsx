import { Link } from 'react-router';
import { useWorkspace } from '../lib/workspace';
import { PageHeading, EmptyState } from '../../../../packages/ui/components';
import { portalJourneys } from '../../../../packages/operations/portal-integration';

/**
 * Master-data-backed entry points. The parent workspace loader has already
 * authenticated this scope; every destination repeats its own API checks.
 */
export default function PortalJourneys() {
  const d = useWorkspace();
  const w = d.workspace;
  const journeys = portalJourneys({
    workspace: w, staffRole: d.user.staffRole,
    properties: d.properties, tenancies: d.tenancies,
    bookings: d.bookings, workOrders: d.workOrders,
  });
  return <>
    <PageHeading eyebrow="My ProInspect / Connected workflows" title="Your connected property journeys"
      description="Residential applications, onboarding, bookings and work delivery share the ProInspect account and authorised property records. Open a journey to continue in the existing portal."/>
    {journeys.length ? <div className="stack">
      <section className="panel">
        <p>These links are based on your current verified workspace. A workflow may require
          further information, a separate approval or an available service before it can proceed.
          An application decision does not create an active tenancy or a confirmed booking.</p>
      </section>
      <div className="client-dashboard-grid">
        {journeys.map(journey => <section className="panel stack" key={journey.id}>
          <h2>{journey.title}</h2>
          <p>{journey.description}</p>
          <p className="small">{journey.detail}</p>
          <div className="actions">
            {journey.actions.map(action => <Link className="button secondary small"
              to={action.href} key={action.href}>{action.label}</Link>)}
          </div>
        </section>)}
      </div>
      <p className="small">All application details, tenancy documents and financial records remain
        in their original restricted workflows. You cannot gain access by following a link.</p>
    </div> : <EmptyState title="No connected journeys available"
      description="This membership has no current portal entry flows. Existing authorised historical records remain available from the workspace navigation.">
      <Link to={w.href}>Return to workspace</Link>
    </EmptyState>}
  </>;
}
