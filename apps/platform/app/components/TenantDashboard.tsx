import { Link } from 'react-router';
import { displayDate } from '../../../../packages/domain/index';
import { Badge } from '../../../../packages/ui/components';
import type { WorkspaceData } from '../lib/workspace';
import { DashboardCard, DashboardIcon, DashboardLink, DashboardSummary, type DashboardMetric } from './portal-dashboard-ui';

function TenancyDrawing() {
  return <svg className="cd-drawing" viewBox="0 0 430 256" fill="none" aria-hidden="true">
    <g stroke="currentColor" strokeWidth=".65" opacity=".5">
      <circle cx="215" cy="128" r="105"/><circle cx="215" cy="128" r="117" strokeDasharray="2 7"/>
      <path d="M40 50h350M40 211h350M76 26v205M354 26v205M42 127h346M215 12v231" strokeDasharray="3 7"/>
      <path d="m64 200 151-32 151 32m-272 14 121-34 121 34"/>
    </g>
    <g stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round">
      <path d="M111 202V86l104-44 104 44v116H111Z" fill="#214c44"/>
      <path d="M100 90l115-50 115 50M115 91h200m-185 15h42v54h-42zm142 0h42v54h-42z" fill="#315b4e"/>
      <path d="M187 202v-68a28 28 0 0 1 56 0v68z" fill="#123632"/>
      <path d="M194 202v-68a21 21 0 0 1 42 0v68z" fill="#3d6656"/>
      <path d="M200 136a15 15 0 0 1 30 0v22h-30zm0 33h30v24h-30zm-49-63v54m-21-27h42m121-27v54m-21-27h42"/>
      <path d="M99 202h232m-153 8h74m-86 8h98M126 174h48m94 0h48"/><circle cx="228" cy="163" r="2" fill="#daceaa"/>
      <path d="M348 78v10m-5-5h10M81 155v10m-5-5h10" />
    </g>
  </svg>;
}

export function TenantDashboard({data}: {data: WorkspaceData}) {
  const base = data.workspace.href;
  const now = new Date();
  const canRequest = data.tenancies.some(t => t.status === 'active' && (!t.ends_at || t.ends_at > now.toISOString()));
  const requests = data.requests.filter(r => !['closed', 'completed', 'cancelled'].includes(r.status));
  const nextInspections = data.inspections.filter(i =>
    ['confirmed', 'scheduled'].includes(i.status) && Date.parse(i.starts_at) > now.getTime()
  ).sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  const documents = [...data.documents].sort((a, b) =>
    (Date.parse(b.issued_at || b.created_at) || 0) - (Date.parse(a.issued_at || a.created_at) || 0)
  );
  const metrics: DashboardMetric[] = [
    {label: 'Linked properties', value: data.properties.length, to: '/tenancies', icon: 'property'},
    {label: 'Open requests', value: requests.length, to: '/requests', icon: 'activity'},
    {label: 'Upcoming inspections', value: nextInspections.length, to: '/inspections', icon: 'calendar'},
    {label: 'Shared documents', value: documents.length, to: '/documents', icon: 'document'},
  ];

  return <div className="cd cd-tenant">
    <header className="cd-shell cd-hero">
      <div className="cd-hero-core">
        <div className="cd-hero-copy">
          <span className="cd-kicker"><span aria-hidden="true"/> Tenant Portal</span>
          <h1>Tenancy overview</h1>
          <p>Keep track of maintenance, inspections and documents shared with your tenancy.</p>
          <div className="cd-actions">
            <DashboardLink primary icon={canRequest ? 'plus' : 'arrow'} to={base + '/requests'}>{canRequest ? 'Make a request' : 'View my requests'}</DashboardLink>
            <DashboardLink to={base + '/tenancies'}>View my tenancy</DashboardLink>
          </div>
        </div>
        <TenancyDrawing/>
      </div>
    </header>
    <DashboardSummary base={base} metrics={metrics} label="Tenancy at a glance"/>
    <div className="cd-grid">
      <DashboardCard id="tenant-requests" title="Open requests" icon="activity" footer={<DashboardLink to={base + '/requests'}>View all requests</DashboardLink>}>
        {requests.length ? requests.slice(0, 4).map(r => <div className="cd-row" key={r.id}>
          <div className="cd-row-copy">
            <h3><Link to={base + '/requests/' + encodeURIComponent(r.id)}>{r.title}</Link></h3>
            <p>{r.status === 'submitted' ? 'Waiting for ProInspect to review.' : 'View the request for the latest update.'}</p>
          </div>
          <Badge status={r.status}/>
        </div>) : <div className="cd-empty"><h3>No open requests</h3><p>Requests you submit will appear here while they’re open.</p></div>}
      </DashboardCard>
      <DashboardCard id="tenant-property" title="My tenancy" icon="property" footer={<DashboardLink to={base + '/tenancies'}>Tenancy details &amp; forms</DashboardLink>}>
        {data.properties.length ? data.properties.slice(0, 5).map(p => <div className="cd-row" key={p.id}>
          <span className="cd-property-mark"><DashboardIcon name="property"/></span>
          <div className="cd-row-copy"><h3>{p.address}</h3><p>{[p.suburb, p.state, p.postcode].filter(Boolean).join(' ')}</p></div>
        </div>) : <div className="cd-empty"><h3>No property to display</h3><p>Only properties linked to your tenancy are shown here.</p></div>}
      </DashboardCard>
      <DashboardCard id="tenant-documents" title="Latest documents" icon="document" footer={<DashboardLink to={base + '/documents'}>View all documents</DashboardLink>}>
        {documents.length ? documents.slice(0, 3).map(doc => <div className="cd-row" key={doc.id}>
          <div className="cd-row-copy"><h3>{doc.title}</h3><p>{[doc.address, displayDate(doc.issued_at || doc.created_at)].filter(Boolean).join(' · ')}</p></div>
          <a className="cd-action" href={`/api${base}/documents/${encodeURIComponent(doc.id)}/download`} aria-label={`Download PDF: ${doc.title}`}>
            Download PDF<span className="cd-action-icon"><DashboardIcon name="download"/></span>
          </a>
        </div>) : <div className="cd-empty"><h3>No documents shared yet</h3><p>Reports and documents issued to your tenancy will appear here.</p></div>}
      </DashboardCard>
      <DashboardCard id="tenant-inspections" title="Upcoming inspections" icon="calendar" footer={<DashboardLink to={base + '/inspections'}>View all inspections</DashboardLink>}>
        {nextInspections.length ? nextInspections.slice(0, 3).map(i => <div className="cd-row" key={i.id}>
          <div className="cd-row-copy"><h3>{i.service_name || 'Property inspection'}</h3><time dateTime={i.starts_at}>{displayDate(i.starts_at)}</time></div>
          <Badge status={i.status}/>
        </div>) : <div className="cd-empty"><h3>No upcoming inspections</h3><p>Scheduled visits shared with your tenancy will appear here.</p></div>}
      </DashboardCard>
    </div>
  </div>;
}
