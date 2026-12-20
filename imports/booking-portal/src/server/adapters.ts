import crypto from 'node:crypto';
import Stripe from 'stripe';
import type { IntegrationReadiness } from '../shared/types.js';

export const INACCESSIBLE_EXTERNAL_RESOURCES: IntegrationReadiness['inaccessibleExternalResources'] = [
  {
    name: 'ProInspect database workbook (Google Sheets)',
    url: 'https://docs.google.com/spreadsheets/d/1QedKrPtvmDd-UO4tOyG4sGXzYP1QBJs8WK6lsOp4lg4/edit',
    reason: 'Private Google Drive resource; no workspace OAuth/service credentials supplied in runtime.',
  },
  {
    name: 'Master database and configuration workbook (Google Sheets)',
    url: 'https://docs.google.com/spreadsheets/d/11rLWEt0hmi5ogsv_31domgeXtvlu7RMpPakxXHbem0k/edit',
    reason: 'Private Google Drive resource; no workspace OAuth/service credentials supplied in runtime.',
  },
  {
    name: 'Stripe integration guide (Google Docs)',
    url: 'https://docs.google.com/document/d/1F4plrvXatnB9SxjT8aiFL3qlK_ckAr9O/edit',
    reason: 'Private Google Drive document; inaccessible from isolated sandbox.',
  },
  {
    name: 'Existing ProInspect repository',
    url: 'https://github.com/info-rbp/proinspect',
    reason: 'Private or external GitHub repository not cloned into this environment.',
  },
  {
    name: 'Existing ProInspect Booking Portal Application repository',
    url: 'https://github.com/info-rbp/ProInspect-Booking-Portal-Application',
    reason: 'Private or external GitHub repository not cloned into this environment.',
  },
];

export class StripeModeMismatchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StripeModeMismatchError';
  }
}

export function resolveConfiguredStripeMode(): 'test' | 'live' {
  const appMode = (process.env.APP_STRIPE_MODE || 'test').toLowerCase() === 'live' ? 'live' : 'test';
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim() || '';
  if (secretKey) {
    const keyIsLive = secretKey.startsWith('sk_live_') || secretKey.startsWith('rk_live_');
    const keyIsTest = secretKey.startsWith('sk_test_') || secretKey.startsWith('rk_test_');
    if (appMode === 'test' && keyIsLive) {
      throw new StripeModeMismatchError(
        'Stripe configuration mismatch: APP_STRIPE_MODE=test cannot use a live Stripe secret key.'
      );
    }
    if (appMode === 'live' && keyIsTest) {
      throw new StripeModeMismatchError(
        'Stripe configuration mismatch: APP_STRIPE_MODE=live cannot use a test Stripe secret key.'
      );
    }
  }
  return appMode;
}

export function getStripeClient(): Stripe | null {
  resolveConfiguredStripeMode();
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) return null;
  return new Stripe(key, {
    stripeAccount: process.env.STRIPE_ACCOUNT_ID?.trim() || undefined,
  });
}

export function getStripeWebhookSecret(): string {
  return process.env.STRIPE_WEBHOOK_SECRET?.trim() || 'whsec_proinspect_local_test_adapter';
}

export function signTestStripeWebhookPayload(rawPayload: string, secret = getStripeWebhookSecret()): string {
  const timestamp = Math.floor(Date.now() / 1000);
  const signedPayload = `${timestamp}.${rawPayload}`;
  const sig = crypto.createHmac('sha256', secret).update(signedPayload).digest('hex');
  return `t=${timestamp},v1=${sig}`;
}

export function verifyTestStripeWebhookSignature(
  rawBody: Buffer | string,
  signatureHeader: string,
  secret = getStripeWebhookSecret()
): boolean {
  const parts = Object.fromEntries(
    signatureHeader.split(',').map((part) => {
      const idx = part.indexOf('=');
      return idx > -1 ? [part.slice(0, idx).trim(), part.slice(idx + 1).trim()] : [part, ''];
    })
  );
  const timestamp = parts.t;
  const v1 = parts.v1;
  if (!timestamp || !v1) return false;
  const payloadStr = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : rawBody;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${timestamp}.${payloadStr}`)
    .digest('hex');
  const a = Buffer.from(v1, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function createCheckoutSessionViaAdapter(params: {
  orderId: string;
  orderNumber: string;
  bookingReference: string;
  serviceName: string;
  propertyAddress: string;
  customerEmail: string;
  stripeCustomerId?: string | null;
  totalCents: number;
  currency: 'AUD';
  appOrigin: string;
  idempotencyKey: string;
}): Promise<{
  sessionId: string;
  checkoutUrl: string;
  mode: 'test' | 'live';
  isSimulated: boolean;
}> {
  const mode = resolveConfiguredStripeMode();
  const stripe = getStripeClient();

  if (stripe) {
    const session = await stripe.checkout.sessions.create(
      {
        mode: 'payment',
        customer: params.stripeCustomerId || undefined,
        customer_email: params.stripeCustomerId ? undefined : params.customerEmail,
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: 'aud',
              unit_amount: params.totalCents,
              product_data: {
                name: params.serviceName,
                description: `ProInspect Booking ${params.bookingReference} · ${params.propertyAddress}`,
              },
            },
          },
        ],
        metadata: {
          proinspect_order_id: params.orderId,
          proinspect_order_number: params.orderNumber,
          booking_reference: params.bookingReference,
          stripe_mode: mode,
        },
        success_url: `${params.appOrigin}/?view=confirmation&ref=${encodeURIComponent(
          params.bookingReference
        )}&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${params.appOrigin}/?view=book&payment=cancelled&ref=${encodeURIComponent(
          params.bookingReference
        )}`,
      },
      { idempotencyKey: `checkout_${params.idempotencyKey}` }
    );
    return {
      sessionId: session.id,
      checkoutUrl: session.url || '',
      mode,
      isSimulated: false,
    };
  }

  // Explicitly marked local test-mode adapter when STRIPE_SECRET_KEY is not configured
  const sessionId = `cs_test_sim_${crypto.randomBytes(10).toString('hex')}`;
  return {
    sessionId,
    checkoutUrl: `${params.appOrigin}/?view=stripe-test-checkout&session_id=${encodeURIComponent(
      sessionId
    )}&ref=${encodeURIComponent(params.bookingReference)}`,
    mode: 'test',
    isSimulated: true,
  };
}

export async function createCustomerPortalViaAdapter(params: {
  stripeCustomerId: string;
  returnUrl: string;
}): Promise<{ url: string; isSimulated: boolean; warning?: string }> {
  const stripe = getStripeClient();
  if (stripe) {
    const session = await stripe.billingPortal.sessions.create({
      customer: params.stripeCustomerId,
      return_url: params.returnUrl,
    });
    return { url: session.url, isSimulated: false };
  }
  return {
    url: params.returnUrl,
    isSimulated: true,
    warning:
      'Stripe secret key is not configured in this sandbox; Customer Portal redirect is running in development adapter mode.',
  };
}

export async function syncCalendarEventViaAdapter(params: {
  action: 'CREATE' | 'UPDATE' | 'CANCEL';
  bookingReference: string;
  serviceName: string;
  propertyAddress: string;
  startUtc: string;
  endUtc: string;
  existingEventId?: string | null;
}): Promise<{
  status: 'SYNCED' | 'FAILED' | 'MOCKED_DEV';
  eventId: string | null;
  detail: string;
}> {
  const calendarId = process.env.GOOGLE_CALENDAR_ID?.trim();
  const accessToken = process.env.GOOGLE_CALENDAR_ACCESS_TOKEN?.trim();

  if (calendarId && accessToken) {
    try {
      const base = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
        calendarId
      )}/events`;
      if (params.action === 'CANCEL' && params.existingEventId) {
        const resp = await fetch(`${base}/${encodeURIComponent(params.existingEventId)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (!resp.ok && resp.status !== 404) {
          throw new Error(`Google Calendar DELETE failed (${resp.status})`);
        }
        return {
          status: 'SYNCED',
          eventId: params.existingEventId,
          detail: 'Cancelled Google Calendar event.',
        };
      }

      const body = {
        summary: `ProInspect: ${params.serviceName} (${params.bookingReference})`,
        location: params.propertyAddress,
        description: `Canonical Booking Reference: ${params.bookingReference}. Timezone: Australia/Perth.`,
        start: { dateTime: params.startUtc, timeZone: 'Australia/Perth' },
        end: { dateTime: params.endUtc, timeZone: 'Australia/Perth' },
      };

      const url =
        params.action === 'UPDATE' && params.existingEventId
          ? `${base}/${encodeURIComponent(params.existingEventId)}`
          : base;
      const resp = await fetch(url, {
        method: params.action === 'UPDATE' && params.existingEventId ? 'PATCH' : 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
      if (!resp.ok) {
        throw new Error(`Google Calendar ${params.action} failed (${resp.status})`);
      }
      const data = (await resp.json()) as { id: string };
      return {
        status: 'SYNCED',
        eventId: data.id,
        detail: `Synchronised event ${data.id} with Google Calendar.`,
      };
    } catch (err) {
      return {
        status: 'FAILED',
        eventId: params.existingEventId || null,
        detail: err instanceof Error ? err.message : 'Google Calendar sync failed',
      };
    }
  }

  // Unverified / dev adapter mode: never pretend Google Calendar is live-connected
  const eventId =
    params.action === 'CANCEL'
      ? params.existingEventId || null
      : params.existingEventId || `gcal_dev_${params.bookingReference}`;
  return {
    status: 'MOCKED_DEV',
    eventId,
    detail:
      'Google Calendar credentials not configured; recorded in local operational sync queue without live Google API call.',
  };
}

export function getIntegrationReadiness(): IntegrationReadiness {
  let stripeMode: 'test' | 'live' = 'test';
  try {
    stripeMode = resolveConfiguredStripeMode();
  } catch {
    stripeMode = 'test';
  }

  const stripeConfigured = Boolean(process.env.STRIPE_SECRET_KEY?.trim());
  const stripeWebhookConfigured = Boolean(process.env.STRIPE_WEBHOOK_SECRET?.trim());
  const proinspectApiConnected = Boolean(
    process.env.PROINSPECT_API_BASE_URL?.trim() && process.env.PROINSPECT_SERVICE_TOKEN?.trim()
  );
  const googleCalendarConnected = Boolean(
    process.env.GOOGLE_CALENDAR_ID?.trim() && process.env.GOOGLE_CALENDAR_ACCESS_TOKEN?.trim()
  );
  const emailProviderConnected = Boolean(process.env.EMAIL_PROVIDER_API_KEY?.trim());

  const adaptersActive: string[] = [];
  const requiredProductionCredentials: string[] = [];

  if (!proinspectApiConnected) {
    adaptersActive.push('Local SQLite D1 Schema Mirror (Synthetic WA Dataset)');
    requiredProductionCredentials.push('PROINSPECT_API_BASE_URL & PROINSPECT_SERVICE_TOKEN');
  }
  if (!stripeConfigured) {
    adaptersActive.push('Stripe Test-Mode Checkout & Webhook Simulator');
    requiredProductionCredentials.push('STRIPE_SECRET_KEY & STRIPE_PUBLISHABLE_KEY');
  }
  if (!stripeWebhookConfigured) {
    requiredProductionCredentials.push('STRIPE_WEBHOOK_SECRET');
  }
  if (!googleCalendarConnected) {
    adaptersActive.push('Google Calendar Local Sync Queue Adapter');
    requiredProductionCredentials.push('GOOGLE_CALENDAR_ID & GOOGLE_CALENDAR_ACCESS_TOKEN');
  }
  if (!emailProviderConnected) {
    adaptersActive.push('Transactional Email Outbox Ledger (No External SMTP)');
    requiredProductionCredentials.push('EMAIL_PROVIDER_API_KEY');
  }

  // Cannot claim production readiness if any mocked/dev adapters are active or external sources are unverified
  const productionReady =
    proinspectApiConnected &&
    stripeConfigured &&
    stripeWebhookConfigured &&
    googleCalendarConnected &&
    emailProviderConnected;

  return {
    productionReady,
    environment: process.env.NODE_ENV || 'development',
    stripeMode,
    stripeConfigured,
    stripeWebhookConfigured,
    proinspectApiConnected,
    googleCalendarConnected,
    emailProviderConnected,
    inaccessibleExternalResources: INACCESSIBLE_EXTERNAL_RESOURCES,
    adaptersActive,
    requiredProductionCredentials,
  };
}
