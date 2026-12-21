import { V2_SECONDARY } from './public-sitemap-v2.ts';

/** Public marketing navigation is editorial, never a permission grant. */
export const PRIMARY_NAVIGATION = [
  { label: 'Residential', href: '/residential' },
  { label: 'Commercial', href: '/commercial' },
  { label: 'Co-Spaces', href: '/co-spaces' },
  { label: 'Maintenance', href: '/maintenance' },
  { label: 'Construction', href: '/construction' },
  { label: 'Leasing', href: '/leasing' },
  { label: 'Managed Solutions', href: '/subscriptions' },
  { label: 'Contact Us', href: '/contact' },
] as const;

export const PUBLIC_NAVIGATION = PRIMARY_NAVIGATION;

/** A category can own descendant and legacy routes without claiming to be
 * the exact current page. Order explicit aliases before prefix matches. */
const CATEGORY_ALIASES: readonly [string, readonly string[]][] = [
  [
    '/subscriptions',
    [
      '/managed-solutions',
      '/residential/subscriptions',
      '/residential/subscription-offers',
      '/subscription-terms',
    ],
  ],
  ['/co-spaces', ['/co-living', '/roomshare', '/co-spaces/co-working', '/student-living']],
  [
    '/leasing',
    [
      '/tenants',
      '/properties-for-lease',
      '/open-home',
      '/rental-application',
      '/rental-package',
      '/rental-recipient',
      '/commercial-application',
    ],
  ],
  ['/residential', ['/residential-property-support', '/services', '/service-finder', '/who-we-help']],
];
const within = (path: string, prefix: string) => path === prefix || path.startsWith(prefix + '/');
export function activePrimaryCategory(pathname: string): string | undefined {
  const path = pathname.replace(/\/+$/, '') || '/';
  for (const [category, aliases] of CATEGORY_ALIASES)
    if (aliases.some((alias) => within(path, alias))) return category;
  return PRIMARY_NAVIGATION.find((item) => within(path, item.href))?.href;
}
export const activePublicCategory = activePrimaryCategory;

/** Only completed public destinations and existing page sections. No service activation. */
export const SECONDARY_NAVIGATION: Record<string, readonly { label: string; href: string }[]> = {
  '/residential': [
    { label: 'Residential services', href: '/residential/services' },
    { label: 'Property inspections', href: '/residential/services/property-inspections' },
    { label: 'Open homes', href: '/residential/services/open-homes' },
    { label: 'Leasing support', href: '/residential/services/leasing-support' },
    { label: 'Maintenance management', href: '/residential/services/maintenance-management' },
    { label: 'Access control', href: '/residential/services/access-control' },
    { label: 'Exit inspections', href: '/residential/services/exit-inspections' },
    { label: 'Bond administration', href: '/residential/services/bond-administration' },
    { label: 'Tailored property solutions', href: '/residential/services/other-property-support' },
  ],
  '/commercial': [
    { label: 'Proposed solutions', href: '/commercial#commercial-solutions' },
    { label: 'Property types', href: '/commercial#property-types' },
    { label: 'Discuss your requirements', href: '/contact' },
  ],
  '/co-spaces': [
    { label: 'Co-Living', href: '/co-living' },
    { label: 'Co-Living property setup', href: '/co-living/property-setup' },
    { label: 'Explore advertised spaces', href: '/co-spaces#available-spaces' },
  ],
  '/maintenance': [
    { label: 'Maintenance solutions', href: '/maintenance#maintenance-solutions' },
    { label: 'How property care works', href: '/maintenance#property-care-process' },
    { label: 'Tenant maintenance help', href: '/tenants#maintenance-help' },
  ],
  '/modular': V2_SECONDARY['/modular'],
  '/tenants': [
    { label: 'Tenant assistance', href: '/tenants#tenant-actions' },
    { label: 'Inspection guidance', href: '/tenants#inspection-help' },
    { label: 'Maintenance and urgent assistance', href: '/tenants#maintenance-help' },
    { label: 'Resume an application', href: '/rental-application/recover' },
    { label: 'Access your tenant workspace', href: '/client' },
  ],
  '/leasing': [
    { label: 'All advertised properties', href: '/leasing' },
    { label: 'Residential listings', href: '/leasing?type=residential#available-properties' },
    { label: 'Co-Living listings', href: '/leasing?type=co-living#available-properties' },
  ],
  '/subscriptions': [
    { label: 'Subscription information', href: '/subscriptions' },
    { label: 'Existing Residential subscription', href: '/residential/subscriptions' },
    { label: 'Subscription terms', href: '/subscription-terms' },
  ],
  '/information': [
    { label: 'About ProInspect', href: '/about' },
    { label: 'Contact us', href: '/contact' },
    { label: 'Help Centre', href: '/help-centre' },
    { label: 'Resources', href: '/resources' },
    { label: 'Example reports', href: '/example-reports' },
    { label: 'Privacy', href: '/privacy' },
    { label: 'Website terms', href: '/website-terms' },
    { label: 'Platform terms', href: '/platform-terms' },
    { label: 'Booking policy', href: '/booking-policy' },
    { label: 'Service scopes', href: '/service-scopes' },
    { label: 'Terms overview', href: '/terms' },
  ],
};
