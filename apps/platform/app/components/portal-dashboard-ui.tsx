import { type ReactNode } from 'react';
import { Link } from 'react-router';
import './client-dashboard.css';

const iconPaths = {
  property: 'M3 11 12 4l9 7M5 10v10h14V10m-9 10v-6h4v6',
  calendar: 'M5 6h14a1 1 0 0 1 1 1v12H4V7a1 1 0 0 1 1-1Zm3-3v6m8-6v6M4 11h16m-12 4h3',
  activity: 'M4 12h4l3-6 3 12 2-6h4',
  check: 'M20 11a8 8 0 1 1-4-6M8 11l3 3 9-9',
  plus: 'M12 5v14M5 12h14',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  document: 'M6 3h8l4 4v14H6V3Zm8 0v5h4M9 12h6m-6 4h6',
  download: 'M12 4v11m-4-4 4 4 4-4M5 16v4h14v-4',
} as const;
type IconName = keyof typeof iconPaths;
export type DashboardMetric = {label: string; value: number; to: string; icon: IconName};

export function DashboardIcon({ name }: { name: IconName }) {
  return <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><path d={iconPaths[name]}/></svg>;
}

export function DashboardLink({ to, children, primary = false, icon = 'arrow' }: {
  to: string; children: ReactNode; primary?: boolean; icon?: IconName;
}) {
  return <Link className={'cd-action' + (primary ? ' cd-action-primary' : '')} to={to}>
    {children}<span className="cd-action-icon"><DashboardIcon name={icon}/></span>
  </Link>;
}

export function DashboardCard({ id, title, icon, children, footer }: {
  id: string; title: string; icon: IconName; children: ReactNode; footer?: ReactNode;
}) {
  const heading = `client-dashboard-${id}`;
  return <section className={`cd-shell cd-card cd-card-${id}`} aria-labelledby={heading}>
    <div className="cd-card-core">
      <header className="cd-card-header"><span className="cd-icon"><DashboardIcon name={icon}/></span><h2 id={heading}>{title}</h2></header>
      <div className="cd-card-content">{children}</div>
      {footer && <footer className="cd-card-footer">{footer}</footer>}
    </div>
  </section>;
}

export function DashboardSummary({base, metrics, label = 'Workspace at a glance'}: {
  base: string; metrics: DashboardMetric[]; label?: string;
}) {
  return <nav className="cd-shell cd-summary" aria-label={label}>
    <ul>{metrics.map(({label, value, to, icon}) => <li key={to}>
      <Link to={base + to} className="cd-metric">
        <span className="cd-icon"><DashboardIcon name={icon}/></span>
        <span className="cd-metric-label">{label}</span>
        <strong>{value}</strong>
        <span className="cd-metric-arrow"><DashboardIcon name="arrow"/></span>
      </Link>
    </li>)}</ul>
  </nav>;
}
