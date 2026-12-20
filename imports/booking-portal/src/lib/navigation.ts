export type ActiveRoute = 'landing' | 'wizard' | 'portal' | 'manage' | 'staff' | 'test-checkout' | 'confirmation';

export interface RouteLocation {
  route: ActiveRoute;
  section: string | null;
  serviceCode: string | null;
  guestToken: string | null;
  checkoutSessionId: string | null;
  bookingRef: string | null;
  emailSignInToken: string | null;
}

const PORTAL_SECTIONS = new Set(['overview', 'properties', 'bookings', 'subscription', 'billing']);
const PATHS: Record<ActiveRoute, string> = {
  landing: '/',
  wizard: '/book',
  portal: '/portal',
  manage: '/manage',
  staff: '/staff',
  'test-checkout': '/checkout/test',
  confirmation: '/confirmation',
};

function resolvePath(pathname: string): { route: ActiveRoute; section: string | null } {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === '/') return { route: 'landing', section: null };
  if (path === '/book') return { route: 'wizard', section: null };
  if (path === '/portal') return { route: 'portal', section: 'overview' };
  if (path.startsWith('/portal/')) {
    const section = path.slice('/portal/'.length);
    if (PORTAL_SECTIONS.has(section)) return { route: 'portal', section };
    return { route: 'portal', section: 'overview' };
  }
  if (path === '/manage') return { route: 'manage', section: null };
  if (path === '/staff') return { route: 'staff', section: null };
  if (path === '/checkout/test') return { route: 'test-checkout', section: null };
  if (path === '/confirmation') return { route: 'confirmation', section: null };
  return { route: 'landing', section: null };
}

/** Retain legacy AI Studio query deep links while using canonical path-based navigation. */
export function readRouteLocation(url: URL): RouteLocation {
  const view = url.searchParams.get('view');
  const resolved = resolvePath(url.pathname);
  let route = resolved.route;
  let section = resolved.section;

  const legacy: Record<string, ActiveRoute> = {
    manage: 'manage',
    portal: 'portal',
    staff: 'staff',
    'stripe-test-checkout': 'test-checkout',
    confirmation: 'confirmation',
  };
  if (view && legacy[view] && url.pathname === '/') {
    route = legacy[view];
    section = route === 'portal' ? 'overview' : null;
  }

  return {
    route,
    section,
    serviceCode: url.searchParams.get('service'),
    guestToken: url.searchParams.get('token'),
    checkoutSessionId: url.searchParams.get('session_id'),
    bookingRef: url.searchParams.get('ref'),
    emailSignInToken: view === 'gmail-signin' ? url.searchParams.get('auth_token') : null,
  };
}

export function routeUrl(
  route: ActiveRoute,
  options: {
    section?: string | null;
    serviceCode?: string | null;
    guestToken?: string | null;
    checkoutSessionId?: string | null;
    bookingRef?: string | null;
  } = {},
): string {
  const section = options.section && PORTAL_SECTIONS.has(options.section) ? options.section : null;
  const pathname = route === 'portal' && section && section !== 'overview'
    ? `/portal/${section}`
    : PATHS[route];
  const query = new URLSearchParams();
  if (route === 'wizard' && options.serviceCode) query.set('service', options.serviceCode);
  if (route === 'manage' && options.guestToken) query.set('token', options.guestToken);
  if (route === 'test-checkout' && options.checkoutSessionId) query.set('session_id', options.checkoutSessionId);
  if (route === 'test-checkout' && options.bookingRef) query.set('ref', options.bookingRef);
  if (route === 'confirmation' && options.bookingRef) query.set('ref', options.bookingRef);
  const suffix = query.toString();
  return `${pathname}${suffix ? `?${suffix}` : ''}`;
}
