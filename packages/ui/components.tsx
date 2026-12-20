import { cloneElement, isValidElement, useId, type ReactNode } from 'react';
import { statusLabel } from '../domain/index';
export function Badge({ status }: { status: string }) {
  return <span className="badge" data-status={status}>{statusLabel(status)}</span>;
}
export function PageHeading({ eyebrow, title, description, children }: {
  eyebrow?: string; title: string; description?: string; children?: ReactNode;
}) {
  return <header className="page-heading"><div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h1>{title}</h1>{description && <p>{description}</p>}</div>{children && <div className="actions">{children}</div>}</header>;
}
export function EmptyState({ title, description, children }: {
  title: string; description: string; children?: ReactNode;
}) {
  return <div className="empty"><div className="empty-icon" aria-hidden="true">◇</div><h3>{title}</h3><p>{description}</p>{children}</div>;
}
const FIELD_LABELS: Record<string, string> = {
  propertyId: 'Property',
  serviceId: 'Service',
  startsAt: 'Appointment time',
  contactPhone: 'Contact phone',
  accessMethod: 'Access arrangement',
  instructions: 'Access instructions',
  noticeConfirmed: 'Entry notice confirmation',
  legalConsent: 'Terms acceptance',
  requestKey: 'Submission reference',
  occupancyStatus: 'Current occupancy',
  tenantAttendeeEmail: 'Tenant email',
  tenantAttendeePhone: 'Tenant phone',
  tenantAttendeeName: 'Tenant name',
  email: 'Email address',
  name: 'Full name',
  phone: 'Phone number',
  role: 'Customer type',
  properties: 'Portfolio size',
  consent: 'Consent',
};
function humanizeFieldKey(key: string): string {
  const leaf = key.split('.').at(-1) ?? key;
  if (FIELD_LABELS[leaf]) return FIELD_LABELS[leaf];
  if (FIELD_LABELS[key]) return FIELD_LABELS[key];
  const spaced = leaf.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').trim();
  return spaced ? spaced.charAt(0).toUpperCase() + spaced.slice(1) : 'Field';
}
export function Feedback({ value }: {
  value?: { message?: string; error?: string; fields?: Record<string, string[]>; ok?: boolean } | null;
}) {
  if (!value || (!value.message && !value.error)) return null;
  return <div className={`notice ${value.error ? 'error' : ''}`} role={value.error ? 'alert' : 'status'} tabIndex={-1}>
    <strong>{value.error ?? value.message}</strong>
    {value.fields && <ul className="error-list">{Object.entries(value.fields).flatMap(([key, errors]) => errors?.map(text => <li key={key + text}><strong>{humanizeFieldKey(key)}:</strong> {text}</li>) ?? [])}</ul>}
  </div>;
}
export function Field({ label, name, help, children }: {
  label: string; name?: string; help?: string; children: ReactNode;
}) {
  const generatedId = useId();
  const element = isValidElement<Record<string, unknown>>(children) ? children : null;
  const controlId = typeof element?.props.id === 'string' ? element.props.id : name ?? generatedId;
  const helpId = `${controlId}-help`;
  const describedBy = [element?.props['aria-describedby'], help ? helpId : null].filter(Boolean).join(' ');
  return <div className="field">
    <label htmlFor={controlId}>{label}</label>
    {element ? cloneElement(element, { id: controlId, 'aria-describedby': describedBy || undefined }) : children}
    {help && <span className="help" id={helpId}>{help}</span>}
  </div>;
}
export function Metric({ label, value, detail }: { label: string; value: string | number; detail: string }) {
  return <div className="metric"><div className="overline">{label}</div><strong>{value}</strong><span>{detail}</span></div>;
}
