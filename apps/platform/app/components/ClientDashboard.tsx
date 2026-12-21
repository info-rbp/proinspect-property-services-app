import { RETIRED_WORKSPACES } from '../../../../packages/domain/residential-policy';
import { Link } from 'react-router';
import type { WorkspaceData } from '../lib/workspace';
import { PageHeading, Metric, Badge } from '../../../../packages/ui/components';
import { displayDate } from '../../../../packages/domain/index';
export function ClientDashboard({ data }: { data: WorkspaceData }) {
  const w = data.workspace,
    base = w.href;
  if (RETIRED_WORKSPACES.has(w.kind))
    return (
      <section className="panel stack">
        <h1>Historical account records</h1>
        <p>
          New services for this account type are retired. Your existing permissions continue to
          control access to retained records.
        </p>
        <Link to={base + '/documents'}>Documents</Link>
        <Link to={base + '/billing'}>Billing history</Link>
      </section>
    );
  const manager = w.kind === 'property-manager';
  const canAdd = !manager && ['owner', 'admin'].includes(w.role);
  const canBook = w.role !== 'viewer';
  const open = data.requests.filter(
    (r) => !['closed', 'completed', 'cancelled'].includes(r.status),
  );
  const now = Date.now();
  const upcoming = data.bookings
    .filter((b) => b.status === 'confirmed' && Date.parse(b.starts_at) > now)
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  const pending = data.approvals.filter(
    (a) =>
      a.status === 'pending' &&
      a.decision_scope !== 'council' &&
      (a.decision_scope === 'named_user'
        ? a.target_user_id === data.user.id
        : ['owner', 'admin'].includes(w.role) && a.client_id === w.scopeId),
  );
  const activity = [
    ...data.requests.map((r) => ({
      key: 'request' + r.id,
      title: r.title,
      date: r.updated_at || r.created_at,
      status: r.status,
      path: 'requests/' + encodeURIComponent(r.id),
    })),
    ...data.workOrders.map((o) => ({
      key: 'work' + o.id,
      title: o.title,
      date: o.updated_at || o.created_at,
      status: o.status,
      path: 'work-orders/' + encodeURIComponent(o.id),
    })),
    ...data.documents.map((doc) => ({
      key: 'document' + doc.id,
      title: doc.title,
      date: doc.issued_at,
      status: doc.status,
      path: doc.property_id ? 'documents?propertyId=' + encodeURIComponent(doc.property_id) : 'documents',
    })),
  ]
    .filter((item) => item.title && Number.isFinite(Date.parse(item.date)))
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    .slice(0, 5);
  const first = data.user.display_name?.trim().split(/\s+/)[0];
  return (
    <div className="stack client-home">
      <PageHeading
        eyebrow={first ? 'Welcome, ' + first : 'Welcome'}
        title={manager ? 'Your managed portfolio' : 'Your property overview'}
        description={
          w.name +
          ' · ' +
          data.properties.length +
          ' ' +
          (data.properties.length === 1 ? 'property' : 'properties')
        }
      >
        {canBook && (
          <Link className="button" to={base + '/book'}>
            Book a Service
          </Link>
        )}
        {canAdd && (
          <Link className="button secondary" to={base + '/properties#add-property'}>
            Add Property
          </Link>
        )}
      </PageHeading>
      <div className="client-stats">
        <Link to={base + '/properties'}>
          <Metric label="Properties" value={data.properties.length} detail="View portfolio" />
        </Link>
        <Link to={base + '/bookings'}>
          <Metric label="Upcoming bookings" value={upcoming.length} detail="View appointments" />
        </Link>
        <Link to={base + '/requests'}>
          <Metric label="Active requests" value={open.length} detail="Track requests" />
        </Link>
        <Link to={base + '/finance'}>
          <Metric label="Outstanding actions" value={pending.length} detail="Review approvals" />
        </Link>
      </div>
      <div className="client-columns">
        <section className="panel stack">
          <div className="panel-header">
            <h2>My properties</h2>
            <Link to={base + '/properties'}>Manage properties</Link>
          </div>
          {data.properties.slice(0, 5).map((p) => (
            <div className="client-row" key={p.id}>
              <div>
                <h3>
                  <Link to={base + '/properties/' + encodeURIComponent(p.id)}>{p.address}</Link>
                </h3>
                <p>
                  {p.suburb} {p.state} {p.postcode}
                </p>
              </div>
              {canBook && p.sector === 'residential' && (
                <Link
                  className="button secondary small"
                  to={base + '/book?property=' + encodeURIComponent(p.id)}
                >
                  Book a service
                </Link>
              )}
            </div>
          ))}
          {!data.properties.length && (
            <div className="client-setup">
              <h3>{canAdd ? 'Add your first property' : 'No properties to display'}</h3>
              <p>
                {canAdd
                  ? 'Start with the address and property details. Adding a property is free and does not start a subscription.'
                  : manager
                    ? 'Properties appear here once your management authority is verified.'
                    : 'Ask your account administrator for property access.'}
              </p>
              {canAdd && <Link to={base + '/properties#add-property'}>Start property setup →</Link>}
            </div>
          )}
        </section>
        <section className="panel stack">
          <h2>Needs your attention</h2>
          {pending.map((a) => (
            <Link key={a.id} to={base + '/finance'}>
              {a.summary || 'Review pending approval'}
            </Link>
          ))}
          {!pending.length && <p>No approvals are waiting for you.</p>}
        </section>
        <section className="panel stack">
          <h2>Upcoming appointments</h2>
          {upcoming.slice(0, 5).map((b) => (
            <div key={b.id}>
              <strong>{b.service_name}</strong>
              <p>
                {b.address} · {displayDate(b.starts_at)}
              </p>
              {canBook && (
                <Link to={base + '/booking-changes?booking=' + encodeURIComponent(b.id)}>
                  Change or cancel visit
                </Link>
              )}
            </div>
          ))}
          {!upcoming.length && <p>No upcoming confirmed appointments.</p>}
          <Link to={base + '/bookings'}>View all bookings</Link>
        </section>
        <section className="panel stack">
          <h2>Recent activity</h2>
          {activity.map((item) => (
            <div key={item.key}>
              <Link to={base + '/' + item.path}>{item.title}</Link>
              <p>
                {displayDate(item.date)} · <Badge status={item.status} />
              </p>
            </div>
          ))}
          {!activity.length && (
            <p>Updates to documents, requests and work orders will appear here.</p>
          )}
          {!open.length && <p>No active requests.</p>}
          <Link to={base + '/requests'}>View requests</Link>
        </section>
      </div>
    </div>
  );
}
