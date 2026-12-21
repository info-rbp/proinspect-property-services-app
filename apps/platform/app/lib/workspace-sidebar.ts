import { RETIRED_WORKSPACES } from '../../../../packages/domain/residential-policy.ts';
import { getNavigationProfile } from '../../../../packages/domain/portal-navigation.ts';
import { portalJourneyEntry } from '../../../../packages/operations/portal-journeys.ts';
import type { WorkspaceData } from './workspace';

export type SidebarNavItem = readonly [path: string, label: string, icon: string];

const RETIRED_TOOLS = new Set([
  'council-appointments',
  'schemes',
  'commercial-leases',
  'facilities',
  'building-communications',
  'market-packs',
]);

const RETIRED_WORKSPACE_ALLOWED_PATHS = new Set([
  '',
  'records',
  'reports',
  'documents',
  'billing',
  'finance',
  'bookings',
  'work-orders',
]);

const STAFF_PRIMARY_LABELS: Readonly<Record<string, string>> = {
  '': 'Today',
  bookings: 'Schedule',
  'work-orders': 'Work Orders',
  reports: 'Reports',
  properties: 'Clients & properties',
  finance: 'Finance',
};

type NavCandidate = readonly [when: boolean, item: SidebarNavItem];

function buildRawCandidates(
  data: Pick<WorkspaceData, 'workspace' | 'user' | 'properties' | 'restrictedEnabled' | 'amenitiesEnabled'>,
): SidebarNavItem[] {
  const { workspace: w, user } = data;
  if (w.kind === 'building-manager') {
    return [
      ['', 'Overview', ''],
      ['facilities', 'Building operations', ''],
      ['building-communications', 'Notice drafts', ''],
      ['documents', 'Authorised building reports', ''],
      ['community', 'Community & building updates', ''],
    ];
  }
  if (w.kind === 'commercial-occupant') {
    return [
      ['', 'Overview', ''],
      ['occupant-premises', 'My premises', ''],
      ['occupant-requests', 'My requests', ''],
    ];
  }

  const customer = ['landlord', 'property-manager', 'commercial', 'strata-manager'].includes(w.kind);
  const management = ['landlord', 'property-manager', 'commercial'].includes(w.kind);
  const staff = w.kind === 'staff';
  const staffRole = user.staffRole ?? '';
  const staffAdmin = staff && ['administrator', 'operations_manager'].includes(staffRole);
  const ownerOrAdmin = ['owner', 'admin'].includes(w.role);
  const tags = w.experienceTags ?? [];
  const hasCoLivingTag = tags.includes('co_living') || tags.includes('student_living');
  const hasCommercialProperty = data.properties.some((p) => p.sector === 'commercial');

  const candidates: readonly NavCandidate[] = [
    [true, ['', 'Overview', '']],
    [true, ['records', 'Browse all records', '']],
    [Boolean(portalJourneyEntry(w, user.staffRole)), ['portal-journeys', 'Connected journeys', '']],
    [management || staff, ['properties', management ? 'My properties' : 'Properties', '']],
    [
      w.kind === 'landlord' || staffAdmin,
      ['co-living-onboardings', staff ? 'Co-Living Establishments' : 'Co-Living Onboarding', ''],
    ],
    [
      ['landlord', 'property-manager'].includes(w.kind) && hasCoLivingTag,
      ['co-living', tags.includes('student_living') ? 'Student & co-living' : 'Co-living', ''],
    ],
    [
      w.kind === 'property-manager' && ownerOrAdmin,
      ['outsourcing', 'Outsourced ProInspect services', ''],
    ],
    [
      (['landlord', 'property-manager'].includes(w.kind) && w.role !== 'viewer') ||
        (['commercial', 'strata-manager'].includes(w.kind) && ownerOrAdmin),
      ['resident-invitations', 'Invite residents & members', ''],
    ],
    [
      w.kind === 'commercial' && ownerOrAdmin,
      ['commercial-occupancies', 'Occupants & invitations', ''],
    ],
    [
      (w.kind === 'strata-manager' && ownerOrAdmin) || staffAdmin,
      ['council-appointments', 'Council appointments', ''],
    ],
    [
      management,
      ['portfolio', w.kind === 'landlord' ? 'Inspection plans' : 'Portfolio operations', ''],
    ],
    [
      ['strata-manager', 'building', 'council'].includes(w.kind) || (staff && staffRole !== 'inspector'),
      ['schemes', w.kind === 'building' ? 'My building' : 'Schemes & buildings', ''],
    ],
    [customer || staff, ['bookings', 'Bookings', '']],
    [customer || staff, ['booking-changes', 'Booking changes', '']],
    [customer || staff, ['work-orders', 'Work orders', '']],
    [
      management || w.kind === 'tenant' || (staff && staffRole !== 'inspector'),
      ['tenancies', w.kind === 'tenant' ? 'My tenancy & forms' : 'Tenancies & forms', ''],
    ],
    [
      w.kind !== 'council',
      ['requests', w.kind === 'tenant' || w.kind === 'building' ? 'My requests' : 'Requests', ''],
    ],
    [staffAdmin, ['wa-form-queue', 'WA residential forms', '']],
    [staffAdmin, ['bond-review-queue', 'WA bond operations', '']],
    [w.kind === 'tenant', ['inspections', 'Inspections', '']],
    [w.kind === 'tenant', ['my-room', 'My residence', '']],
    [true, ['reports', staff ? 'Report creation & review' : 'Issued inspection reports', '']],
    [true, ['documents', 'Documents & reports', '']],
    [
      (customer && w.role !== 'viewer') || staffAdmin,
      ['document-operations', 'Document preparation', ''],
    ],
    [customer, ['service-agreements', 'Service agreements', '']],
    [staffAdmin, ['account-tags', 'Account experience tags', '']],
    [staffAdmin, ['release-readiness', 'Release acceptance', '']],
    [staffAdmin, ['pricing-administration', 'Service price approvals', '']],
    [staffAdmin, ['legal-administration', 'Legal versions & acceptance', '']],
    [staffAdmin, ['agency-administration', 'Agency contracts & statements', '']],
    [staffAdmin, ['v2-business', 'Business services & agreements', '']],
    [staffAdmin, ['maintenance-delivery', 'Maintenance delivery', '']],
    [staffAdmin, ['asset-compliance', 'Assets & compliance', '']],
    [staffAdmin, ['market-packs', 'Specialist market packs', '']],
    [staffAdmin, ['enterprise-intelligence', 'Capital & portfolio intelligence', '']],
    [
      customer || w.kind === 'council' || (staff && staffRole !== 'inspector'),
      ['finance', w.kind === 'council' ? 'Council decisions' : 'Approvals & payments', ''],
    ],
    [(customer && ownerOrAdmin) || staffAdmin, ['billing', 'Billing & reconciliation', '']],
    [(management && ownerOrAdmin) || staffAdmin, ['contractor-payments', 'Contractor payments', '']],
    [
      customer || w.kind === 'council' || (staff && staffRole !== 'inspector'),
      ['reporting', 'Operational reporting', ''],
    ],
    [customer && ownerOrAdmin, ['team', 'Team & access', '']],
    [staff && staffRole !== 'inspector', ['administration', 'Operations administration', '']],
    [staff && staffRole !== 'inspector', ['services', 'Service catalogue', '']],
    [staffAdmin, ['enquiries', 'Marketing enquiries', '']],
    [staffAdmin, ['leasing', 'Property leasing', '']],
    [staffAdmin, ['open-home-checkins', 'Open home attendance', '']],
    [staffAdmin, ['rental-applications', 'Rental applications', '']],
    [staffAdmin, ['guest-orders', 'One-off booking requests', '']],
    [staffAdmin, ['v4-service-requests', 'V4 service requests', '']],
    [staffAdmin, ['integrations', 'Integrations', '']],
    [Boolean(data.restrictedEnabled) && (w.kind === 'tenant' || staff), ['confidential', 'Confidential assistance', '']],
    [(w.kind === 'property-manager' && ownerOrAdmin) || staffAdmin, ['owner-invitations', 'Owner visibility invitations', '']],
    [
      (['commercial', 'property-manager'].includes(w.kind) && hasCommercialProperty) || staffAdmin,
      ['commercial-leases', 'Lease obligations & dates', ''],
    ],
    [['strata-manager', 'building', 'council'].includes(w.kind) || staffAdmin, ['facilities', 'Building operations', '']],
    [w.kind === 'strata-manager' || staffAdmin, ['building-communications', 'Notice draft reviews', '']],
    [['building', 'council', 'strata-manager'].includes(w.kind), ['community', 'Community & building updates', '']],
    [Boolean(data.amenitiesEnabled) && ['strata-manager', 'building'].includes(w.kind), ['amenities', 'Shared amenity requests', '']],
  ];

  return candidates.filter(([when]) => when).map(([, item]) => item);
}

/**
 * Declaratively builds the workspace sidebar items, split into primary and secondary groups.
 * Historical deep links remain authorised server-side; retired tools are filtered from nav.
 */
export function buildWorkspaceSidebarItems(
  data: Pick<WorkspaceData, 'workspace' | 'user' | 'properties' | 'restrictedEnabled' | 'amenitiesEnabled'>,
): {
  items: SidebarNavItem[];
  primary: SidebarNavItem[];
  secondary: SidebarNavItem[];
} {
  const { workspace: w } = data;
  const isRetiredWorkspace = RETIRED_WORKSPACES.has(w.kind);

  const items = buildRawCandidates(data).filter(
    ([path]) => !RETIRED_TOOLS.has(path) && (!isRetiredWorkspace || RETIRED_WORKSPACE_ALLOWED_PATHS.has(path)),
  );

  if (isClientPortal(w.kind)) {
    items.push(['account-services','Settings',''], ['experience-settings','Portal preferences','']);
    const labels: Record<string,string> = {
      '': 'Dashboard', properties: 'My Properties', bookings: 'Bookings & Services',
      requests: 'Requests & Maintenance', documents: 'Documents & Reports',
      finance: 'Billing & Payments', 'account-services': 'Settings',
    };
    const primary = getNavigationProfile(w.kind).primary.filter(key => items.some(([path]) => path === key))
      .map((path): SidebarNavItem => [path,labels[path], '']);
    return { items, primary, secondary: items.filter(([path]) => !(path in labels)) };
  }

  const primaryPaths = getNavigationProfile(w.kind).primary;
  const primary = items
    .filter(([path]) => primaryPaths.includes(path))
    .map(([path, label, icon]): SidebarNavItem => [
      path,
      w.kind === 'staff' ? STAFF_PRIMARY_LABELS[path] ?? label : label,
      icon,
    ]);
  const secondary = items.filter(([path]) => !primaryPaths.includes(path));

  return { items, primary, secondary };
}

export function isClientPortal(kind: string) {
  return kind === 'landlord' || kind === 'property-manager';
}

// Group only links already admitted by the workspace policy.
const clientGroups: Record<string, string[]> = {
  properties: ['co-living-onboardings','co-living','resident-invitations','tenancies','owner-invitations','portfolio','outsourcing'],
  bookings: ['book','booking-changes','portal-journeys'],
  requests: ['work-orders'],
  documents: ['reports','document-operations','document-requests','service-agreements','records','reporting'],
  finance: ['billing','contractor-payments','stripe-subscribe'],
  'account-services': ['team','experience-settings'],
};

export function clientSection(path: string) {
  const segment = path.split('/')[0];
  return Object.keys(clientGroups).find(key => clientGroups[key].includes(segment)) ?? segment;
}
