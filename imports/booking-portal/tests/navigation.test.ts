import { describe, expect, it } from 'vitest';
import { readRouteLocation, routeUrl } from '../src/lib/navigation';

describe('Client Portal routing', () => {
  it('opens the client workspace from a direct URL', () => {
    const location = readRouteLocation(new URL('https://example.test/portal/properties'));
    expect(location.route).toBe('portal');
    expect(location.section).toBe('properties');
  });

  it('falls back to overview for unsupported client sections', () => {
    expect(readRouteLocation(new URL('https://example.test/portal/unknown')).section).toBe('overview');
  });

  it('preserves service selection on deep links', () => {
    const href = routeUrl('wizard', { serviceCode: 'PRO-RES-01-001' });
    expect(readRouteLocation(new URL(href, 'https://example.test')).serviceCode).toBe('PRO-RES-01-001');
  });

  it('recognises existing Google AI Studio query links', () => {
    const location = readRouteLocation(new URL('https://example.test/?view=manage&token=guest-token'));
    expect(location.route).toBe('manage');
    expect(location.guestToken).toBe('guest-token');
  });

  it('preserves checkout and confirmation references', () => {
    const checkout = readRouteLocation(new URL(
      routeUrl('test-checkout', { checkoutSessionId: 'sess123', bookingRef: 'BKG-123' }),
      'https://example.test',
    ));
    expect(checkout.checkoutSessionId).toBe('sess123');
    expect(checkout.bookingRef).toBe('BKG-123');

    const confirmation = readRouteLocation(new URL(
      routeUrl('confirmation', { bookingRef: 'BKG-123' }),
      'https://example.test',
    ));
    expect(confirmation.route).toBe('confirmation');
    expect(confirmation.bookingRef).toBe('BKG-123');
  });
});
