import type { Principal, Property, Workspace } from '../domain/index.ts';
import { RETIRED_WORKSPACES } from '../domain/residential-policy.ts';

/**
 * Connected portal journey destinations for the single ProInspect application.
 *
 * The reference residential-application, onboarding and booking repositories
 * are UI/workflow references, not a second login, data store or payment ledger.
 * All links lead to existing master React Router routes whose loaders/actions
 * independently authorise the member, property and operation.
 *
 * This is a journey index, NOT an eligibility or operational-readiness engine.
 * Never infer a tenancy approval, booked appointment or paid entitlement here.
 */
export interface PortalJourneyAction {
  label: string;
  href: string;
}
export interface PortalJourney {
  id: 'property-onboarding' | 'rental-applications' | 'tenancy-onboarding' |
      'service-bookings' | 'service-delivery' | 'resident-tenancy' | 'staff-delivery';
  title: string;
  description: string;
  detail: string;
  actions: PortalJourneyAction[];
}
export interface PortalJourneyContext {
  workspace: Workspace;
  staffRole?: Principal['staffRole'];
  properties?: readonly Pick<Property, 'id' | 'sector'>[];
  tenancies?: readonly { id: string; status?: string }[];
  bookings?: readonly { id: string; status?: string }[];
  workOrders?: readonly { id: string; status?: string }[];
}

const active = (status: string | undefined) =>
  !['cancelled', 'completed', 'closed', 'ended', 'voided'].includes(status ?? '');

export function portalJourneys({
  workspace: w, staffRole, properties = [], tenancies = [], bookings = [], workOrders = [],
}: PortalJourneyContext): PortalJourney[] {
  // Historical commercial/strata memberships can browse existing records, but
  // may not be offered new services by a journey shortcut.
  if (RETIRED_WORKSPACES.has(w.kind)) return [];
  const base = w.href;
  const hasProperty = properties.some(p => p.sector === 'residential');
  const activeTenancies = tenancies.filter(t => active(t.status)).length;
  const activeBookings = bookings.filter(b => active(b.status)).length;
  const activeOrders = workOrders.filter(o => active(o.status)).length;
  if (w.kind === 'landlord' || w.kind === 'property-manager') {
    const journeys: PortalJourney[] = [{
      id: 'property-onboarding',
      title: 'Customer and property onboarding',
      description: 'Use your verified owner or agency relationship to set up properties.',
      detail: hasProperty
        ? `${properties.length} authorised property record(s) available in this workspace.`
        : 'Add an authorised residential property before arranging property-specific services.',
      actions: [{label: 'Manage properties', href: base + '/properties'}],
    }];
    if (w.role !== 'viewer') {
      journeys.push({
        id: 'service-bookings',
        title: 'Book and manage inspections',
        description: 'Select a service and property, then follow its booking and payment state.',
        detail: `${activeBookings} current booking(s). Confirmed visits flow into authorised work records.`,
        actions: [
          ...(hasProperty ? [{label: 'Book a service', href: base + '/book'}] : []),
          {label: 'View bookings', href: base + '/bookings'},
          {label: 'View service progress', href: base + '/work-orders'},
        ],
      });
      journeys.push({
        id: 'tenancy-onboarding',
        title: 'Tenancy onboarding and resident access',
        description: 'Review tenancies, invite the correct residents and manage their authorised records.',
        detail: `${activeTenancies} current tenancy record(s). Tenant accounts require verified invitations.`,
        actions: [
          {label: 'Manage tenancies', href: base + '/tenancies'},
          {label: 'Review documents', href: base + '/documents'},
          ...(w.role === 'owner' || w.role === 'admin'
            ? [{label: 'Resident invitations', href: base + '/resident-invitations'}] : []),
        ],
      });
    }
    return journeys;
  }
  if (w.kind === 'tenant') return [{
    id: 'resident-tenancy',
    title: 'Your tenancy and property requests',
    description: 'Use only your invited tenancy and the records issued to your membership.',
    detail: `${activeTenancies} visible tenancy record(s). Your permissions do not include applicant assessment, ownership or billing.`,
    actions: [
      {label: 'View my tenancy', href: base + '/tenancies'},
      {label: 'Property requests', href: base + '/requests'},
      {label: 'Issued documents', href: base + '/documents'},
    ],
  }];
  if (w.kind !== 'staff') return [];
  const journeys: PortalJourney[] = [];
  if (staffRole === 'administrator' || staffRole === 'operations_manager') {
    journeys.push({
      id: 'rental-applications',
      title: 'Rental applications to tenancy handover',
      description: 'Review applications and verified lessor decisions before preparing an authorised tenancy.',
      detail: 'Open a submitted case for review, statutory documents and its linked tenancy handover.',
      actions: [
        {label: 'Rental application queue', href: base + '/rental-applications'},
        {label: 'Leasing administration', href: base + '/leasing'},
        {label: 'Tenancy records', href: base + '/tenancies'},
      ],
    });
    journeys.push({
      id: 'service-delivery',
      title: 'Booking through service delivery',
      description: 'Review confirmed appointments, work-order allocation and issued reports.',
      detail: `${activeBookings} booking(s) and ${activeOrders} open work order(s) in this operations scope.`,
      actions: [
        {label: 'Booking schedule', href: base + '/bookings'},
        {label: 'Work orders', href: base + '/work-orders'},
        {label: 'Report review', href: base + '/reports'},
      ],
    });
  } else if (staffRole === 'inspector') {
    journeys.push({
      id: 'staff-delivery',
      title: 'Assigned service delivery',
      description: 'Work on your assigned visits, jobs and reports within your staff permissions.',
      detail: `${activeOrders} visible open work order(s).`,
      actions: [
        {label: 'My schedule', href: base + '/bookings'},
        {label: 'Work orders', href: base + '/work-orders'},
        {label: 'Reports', href: base + '/reports'},
      ],
    });
  }
  return journeys;
}

/** Only server-returned workspace memberships can produce an entry point. */
export function portalJourneyEntry(w: Workspace, staffRole?: Principal['staffRole']): string | null {
  return portalJourneys({workspace:w,staffRole}).length ? w.href + '/portal-journeys' : null;
}
