import { RETIRED_WORKSPACES } from '../../../../packages/domain/residential-policy';
import { Link } from 'react-router';
import type { WorkspaceData } from '../lib/workspace';
import { Badge } from '../../../../packages/ui/components';
import { displayDate } from '../../../../packages/domain/index';
import { DashboardCard, DashboardIcon, DashboardLink, DashboardSummary, type DashboardMetric } from './portal-dashboard-ui';

function PropertyDrawing() {
  return <svg className="cd-drawing" viewBox="0 0 430 256" fill="none" aria-hidden="true">
    <g stroke="currentColor" strokeWidth=".65" opacity=".48">
      <path d="M22 36h363M22 220h363M64 15v230M365 15v230M23 198l340 28M41 232l340-42M22 76h363M22 171h363" strokeDasharray="3 6"/>
      <circle cx="216" cy="129" r="103"/><circle cx="216" cy="129" r="119" strokeDasharray="2 7"/>
      <path d="M44 131h344M216 10v236M48 54l329 144M48 204 376 58" strokeDasharray="3 8"/>
    </g>
    <g stroke="currentColor" strokeWidth="1.15" strokeLinejoin="round">
      <path d="m69 174 150 56 153-71-151-57L69 174Z" fill="#133d39"/>
      <path d="m95 171 115 44 137-63-116-44-136 63Z" fill="#1b4943"/>
      <path d="m119 148 89 35 107-51v29l-107 51-89-36v-28Z" fill="#163a36"/>
      <path d="M208 183v29m-89-64 48-60 92-44 56 88-107 51-89-35Z" fill="#24524a"/>
      <path d="m167 88 52 75 96-45-56-74-92 44Zm-48 60 48-60 52 75-11 20-89-35Z" fill="#326456"/>
      <path d="m176 100 90-44m-80 57 89-43m-79 56 88-42m-79 55 88-42m-77 55 86-42" opacity=".65"/>
      <path d="m228 181 24-12v14l-24 12v-14Zm37-18 31-15v14l-31 15v-14ZM137 160l22 9v12l-22-9v-12Zm33 13 19 8v20l-19-8v-20Z" fill="#bea77a" fillOpacity=".27"/>
      <path d="M89 188v11m-5-6 10 4m257-28v11m-5-3 10-5M52 146v12m-6-8 12 5m292-68v11m-5-3 10-5"/>
    </g>
    <g fill="currentColor"><circle cx="64" cy="76" r="2"/><circle cx="365" cy="171" r="2"/><circle cx="216" cy="220" r="2"/></g>
  </svg>;
}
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
  const metrics: DashboardMetric[] = [
    {label: 'Properties', value: data.properties.length, to: '/properties', icon: 'property'},
    {label: 'Upcoming bookings', value: upcoming.length, to: '/bookings', icon: 'calendar'},
    {label: 'Active requests', value: open.length, to: '/requests', icon: 'activity'},
    {label: 'Outstanding actions', value: pending.length, to: '/finance', icon: 'check'},
  ];
  return (
    <div className="client-home cd">
      <header className="cd-shell cd-hero">
        <div className="cd-hero-core">
          <div className="cd-hero-copy">
            <span className="cd-kicker"><span aria-hidden="true"/> {first ? 'Welcome, ' + first : 'Client Portal'}</span>
            <h1>{manager ? 'Your managed portfolio' : 'Your property overview'}</h1>
            <p>{w.name} <span aria-hidden="true">·</span> {data.properties.length} {data.properties.length === 1 ? 'property' : 'properties'}</p>
            {(canBook || canAdd) && <div className="cd-actions">
              {canBook && <DashboardLink primary to={base + '/book'}>Book a service</DashboardLink>}
              {canAdd && <DashboardLink icon="plus" to={base + '/properties#add-property'}>Add property</DashboardLink>}
            </div>}
          </div>
          <PropertyDrawing/>
        </div>
      </header>
      <DashboardSummary base={base} metrics={metrics}/>
      <div className="cd-grid">
        <DashboardCard id="properties" title="My properties" icon="property" footer={<DashboardLink to={base + '/properties'}>Manage properties</DashboardLink>}>
          {data.properties.slice(0, 5).map((p) => (
            <div className="cd-row cd-row-property" key={p.id}>
              <div className="cd-property-mark"><DashboardIcon name="property"/></div>
              <div className="cd-row-copy">
                <h3><Link to={base + '/properties/' + encodeURIComponent(p.id)}>{p.address}</Link></h3>
                <p>{p.suburb} {p.state} {p.postcode}</p>
              </div>
              {canBook && p.sector === 'residential' && (
                <DashboardLink to={base + '/book?property=' + encodeURIComponent(p.id)}>Book a service</DashboardLink>
              )}
            </div>
          ))}
          {!data.properties.length && (
            <div className="cd-empty">
              <h3>{canAdd ? 'Add your first property' : 'No properties to display'}</h3>
              <p>
                {canAdd
                  ? 'Start with the address and property details. Adding a property is free and does not start a subscription.'
                  : manager
                    ? 'Properties appear here once your management authority is verified.'
                    : 'Ask your account administrator for property access.'}
              </p>
              {canAdd && <DashboardLink to={base + '/properties#add-property'}>Start property setup</DashboardLink>}
            </div>
          )}
        </DashboardCard>
        <DashboardCard id="attention" title="Needs your attention" icon="check">
          {pending.map((a) => (
            <div className="cd-row" key={a.id}><DashboardLink to={base + '/finance'}>{a.summary || 'Review pending approval'}</DashboardLink></div>
          ))}
          {!pending.length && <div className="cd-empty cd-empty-clear"><span className="cd-status-dot" aria-hidden="true"/><div><h3>No approvals pending</h3><p>There’s nothing waiting for your approval.</p></div></div>}
        </DashboardCard>
        <DashboardCard id="appointments" title="Upcoming appointments" icon="calendar" footer={<DashboardLink to={base + '/bookings'}>View all bookings</DashboardLink>}>
          {upcoming.slice(0, 5).map((b) => (
            <div className="cd-row cd-row-appointment" key={b.id}>
              <div className="cd-row-copy"><h3>{b.service_name}</h3><p>{b.address}</p><time dateTime={b.starts_at}>{displayDate(b.starts_at)}</time></div>
              {canBook && (
                <DashboardLink to={base + '/booking-changes?booking=' + encodeURIComponent(b.id)}>Change or cancel visit</DashboardLink>
              )}
            </div>
          ))}
          {!upcoming.length && <div className="cd-empty"><h3>No upcoming appointments</h3><p>Confirmed visits will appear here.</p></div>}
        </DashboardCard>
        <DashboardCard id="activity" title="Recent activity" icon="activity" footer={<DashboardLink to={base + '/requests'}>View requests</DashboardLink>}>
          {activity.map((item) => (
            <div className="cd-row cd-row-activity" key={item.key}>
              <div className="cd-row-copy"><h3><Link to={base + '/' + item.path}>{item.title}</Link></h3><time dateTime={item.date}>{displayDate(item.date)}</time></div>
              <Badge status={item.status} />
            </div>
          ))}
          {!activity.length && (
            <div className="cd-empty"><h3>No recent activity</h3><p>Updates to documents, requests and work orders will appear here.</p></div>
          )}
        </DashboardCard>
      </div>
    </div>
  );
}
