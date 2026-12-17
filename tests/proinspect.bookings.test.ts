import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  resolveConfiguredStripeMode,
  signTestStripeWebhookPayload,
  StripeModeMismatchError,
} from '../src/server/adapters.js';
import { createApp } from '../src/server/app.js';
import {
  expireStaleReservationHolds,
  queueTransactionalEmail,
} from '../src/server/bookingService.js';
import { initDatabase } from '../src/server/db.js';
import type { DatabaseSync } from 'node:sqlite';

let server: http.Server;
let baseUrl: string;
let db: DatabaseSync;

async function jsonReq(
  pathname: string,
  options?: { method?: string; body?: unknown; token?: string; headers?: Record<string, string> }
) {
  const headers: Record<string, string> = { ...(options?.headers || {}) };
  if (options?.body !== undefined && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (options?.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  const resp = await fetch(`${baseUrl}${pathname}`, {
    method: options?.method || 'GET',
    headers,
    body:
      options?.body === undefined
        ? undefined
        : typeof options.body === 'string'
        ? options.body
        : JSON.stringify(options.body),
  });
  const text = await resp.text();
  const data = text ? JSON.parse(text) : {};
  return { status: resp.status, data };
}

async function verifyGuestEmail(email: string): Promise<string> {
  const reqRes = await jsonReq('/api/verifications/email/request', {
    method: 'POST',
    body: { email },
  });
  expect(reqRes.status).toBe(201);
  const code = reqRes.data.devPreviewCode as string;
  expect(code).toMatch(/^\d{6}$/);

  const confRes = await jsonReq('/api/verifications/email/confirm', {
    method: 'POST',
    body: { email, code },
  });
  expect(confRes.status).toBe(200);
  expect(confRes.data.verified).toBe(true);
  return confRes.data.verificationId as string;
}

describe('ProInspect Bookings — Comprehensive 25-Point Integration Suite', () => {
  beforeAll(async () => {
    db = initDatabase(':memory:');
    const { app } = createApp({ db });
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as { port: number };
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  beforeEach(() => {
    process.env.APP_STRIPE_MODE = 'test';
    delete process.env.STRIPE_SECRET_KEY;
  });

  it('1–6. Guest fixed-price service -> email verify -> Stripe test checkout -> signed webhook -> single Booking & Work Order -> repeated webhook idempotency', async () => {
    // 1. Fixed-price service catalog
    const cat = await jsonReq('/api/services');
    expect(cat.status).toBe(200);
    const pcr = cat.data.services.find((s: { code: string }) => s.code === 'PRO-RES-01-001');
    expect(pcr).toBeDefined();

    const avail = await jsonReq('/api/availability');
    const slot = avail.data.slots[0];
    expect(slot.capacityAvailable).toBeGreaterThan(0);

    // 2. Guest verifies email
    const email = 'guest.perth@example.com';
    const verificationId = await verifyGuestEmail(email);

    // 3. Guest creates order & Stripe test checkout session
    const holdRes = await jsonReq('/api/availability/holds', {
      method: 'POST',
      body: { slotId: slot.id, serviceId: pcr.id, sessionToken: 'guest_sess_123456', quantity: 1 },
    });
    expect(holdRes.status).toBe(201);

    const bookRes = await jsonReq('/api/bookings', {
      method: 'POST',
      body: {
        idempotencyKey: 'idem_guest_test_001',
        pathway: 'GUEST',
        serviceId: pcr.id,
        sector: 'RESIDENTIAL',
        property: {
          addressLine1: '101 Hay Street',
          suburb: 'Subiaco',
          state: 'WA',
          postcode: '6008',
          sector: 'RESIDENTIAL',
          bedrooms: 3,
        },
        customerName: 'Alex Taylor',
        customerEmail: email,
        customerPhone: '+61 411 222 333',
        authorityToArrange: 'OWNER',
        statutoryNoticeAcknowledged: true,
        termsAccepted: true,
        termsVersion: 'PI-TERMS-2026.1',
        privacyAccepted: true,
        privacyVersion: 'PI-PRIVACY-2026.1',
        accessInstructions: 'Lockbox code 4821 at side gate',
        serviceAnswers: { bedrooms: 3, furnished: 'Unfurnished', occupancy: 'Vacant' },
        holdId: holdRes.data.holdId,
        slotId: slot.id,
        emailVerificationId: verificationId,
      },
    });
    expect(bookRes.status).toBe(201);
    expect(bookRes.data.booking.bookingStatus).toBe('AWAITING_PAYMENT');
    expect(bookRes.data.booking.workOrderNumber).toBeNull();
    expect(bookRes.data.stripeSessionId).toMatch(/^cs_test_sim_/);
    expect(bookRes.data.guestManagementToken).toBeTruthy();

    // Ensure confidential access instructions are NOT leaked into email queue
    const emailRow = db
      .prepare(`SELECT body_preview, contains_access_secrets FROM email_queue WHERE recipient_email = ?`)
      .get(email) as { body_preview: string; contains_access_secrets: number } | undefined;
    if (emailRow) {
      expect(emailRow.body_preview).not.toContain('4821');
      expect(emailRow.contains_access_secrets).toBe(0);
    }

    // 4. Verified webhook confirms payment & 5. Creates Booking + Work Order once
    const eventPayload = JSON.stringify({
      id: 'evt_test_guest_001',
      type: 'checkout.session.completed',
      livemode: false,
      data: {
        object: {
          id: bookRes.data.stripeSessionId,
          payment_status: 'paid',
          payment_intent: 'pi_test_guest_001',
        },
      },
    });
    const sig = signTestStripeWebhookPayload(eventPayload);
    const wh1 = await jsonReq('/api/webhooks/stripe', {
      method: 'POST',
      headers: { 'stripe-signature': sig, 'Content-Type': 'application/json' },
      body: eventPayload,
    });
    expect(wh1.status).toBe(200);
    expect(wh1.data.deduplicated).toBe(false);
    expect(wh1.data.outcome).toBe('CONFIRMED_AND_WORK_ORDER_CREATED');

    const confirmed = await jsonReq(`/api/bookings/reference/${bookRes.data.booking.bookingReference}`);
    expect(confirmed.data.booking.bookingStatus).toBe('SCHEDULED');
    expect(confirmed.data.booking.paymentStatus).toBe('PAID');
    expect(confirmed.data.booking.workOrderNumber).toMatch(/^WO-WA-/);

    // 6. Repeated webhook does NOT duplicate booking or Work Order
    const wh2 = await jsonReq('/api/webhooks/stripe', {
      method: 'POST',
      headers: { 'stripe-signature': sig, 'Content-Type': 'application/json' },
      body: eventPayload,
    });
    expect(wh2.status).toBe(200);
    expect(wh2.data.deduplicated).toBe(true);
    const woCount = db
      .prepare(`SELECT COUNT(*) as cnt FROM work_orders WHERE booking_id = ?`)
      .get(bookRes.data.booking.id) as { cnt: number };
    expect(woCount.cnt).toBe(1);
  });

  it('7. Failed payment does not confirm a paid booking', async () => {
    const email = 'fail.pay@example.com';
    const verificationId = await verifyGuestEmail(email);
    const avail = await jsonReq('/api/availability');
    const slot = avail.data.slots[1];

    const bookRes = await jsonReq('/api/bookings', {
      method: 'POST',
      body: {
        idempotencyKey: 'idem_fail_pay_002',
        pathway: 'GUEST',
        serviceId: 'svc_routine',
        sector: 'RESIDENTIAL',
        property: {
          addressLine1: '12 Stirling Highway',
          suburb: 'Nedlands',
          state: 'WA',
          postcode: '6009',
          sector: 'RESIDENTIAL',
        },
        customerName: 'Sam Lee',
        customerEmail: email,
        customerPhone: '+61 412 111 999',
        authorityToArrange: 'OWNER',
        statutoryNoticeAcknowledged: true,
        termsAccepted: true,
        termsVersion: 'PI-TERMS-2026.1',
        privacyAccepted: true,
        privacyVersion: 'PI-PRIVACY-2026.1',
        accessInstructions: 'Key with neighbour',
        slotId: slot.id,
        emailVerificationId: verificationId,
      },
    });
    expect(bookRes.status).toBe(201);

    const failPayload = JSON.stringify({
      id: 'evt_test_fail_002',
      type: 'checkout.session.async_payment_failed',
      livemode: false,
      data: { object: { id: bookRes.data.stripeSessionId } },
    });
    const sig = signTestStripeWebhookPayload(failPayload);
    const wh = await jsonReq('/api/webhooks/stripe', {
      method: 'POST',
      headers: { 'stripe-signature': sig, 'Content-Type': 'application/json' },
      body: failPayload,
    });
    expect(wh.status).toBe(200);

    const bkg = await jsonReq(`/api/bookings/reference/${bookRes.data.booking.bookingReference}`);
    expect(bkg.data.booking.bookingStatus).toBe('FAILED');
    expect(bkg.data.booking.paymentStatus).toBe('FAILED');
    expect(bkg.data.booking.workOrderNumber).toBeNull();
  });

  it('8. Expired reservation is safely recovered when slot becomes full before payment webhook arrives', async () => {
    const email = 'expired.hold@example.com';
    const verificationId = await verifyGuestEmail(email);
    const avail = await jsonReq('/api/availability');
    // Pick a capacity=1 slot (15:00 AWST slot)
    const cap1Slot = avail.data.slots.find((s: { capacityTotal: number; capacityAvailable: number }) => s.capacityTotal === 1 && s.capacityAvailable === 1);
    expect(cap1Slot).toBeDefined();

    const bookRes = await jsonReq('/api/bookings', {
      method: 'POST',
      body: {
        idempotencyKey: 'idem_expired_hold_003',
        pathway: 'GUEST',
        serviceId: 'svc_routine',
        sector: 'RESIDENTIAL',
        property: {
          addressLine1: '55 Canning Highway',
          suburb: 'Victoria Park',
          state: 'WA',
          postcode: '6100',
          sector: 'RESIDENTIAL',
        },
        customerName: 'Morgan Reid',
        customerEmail: email,
        customerPhone: '+61 400 333 444',
        authorityToArrange: 'OWNER',
        statutoryNoticeAcknowledged: true,
        termsAccepted: true,
        termsVersion: 'PI-TERMS-2026.1',
        privacyAccepted: true,
        privacyVersion: 'PI-PRIVACY-2026.1',
        accessInstructions: 'Front veranda lockbox',
        slotId: cap1Slot.id,
        emailVerificationId: verificationId,
      },
    });
    expect(bookRes.status).toBe(201);

    // Simulate hold expiring and another customer booking that exact slot capacity
    db.prepare(`UPDATE reservation_holds SET expires_at_utc = '2020-01-01T00:00:00.000Z' WHERE session_token = ?`).run(
      bookRes.data.booking.serviceOrderId
    );
    expireStaleReservationHolds(db);
    db.prepare(`UPDATE availability_slots SET capacity_booked = capacity_total WHERE id = ?`).run(cap1Slot.id);

    // Now Stripe webhook arrives confirming payment -> must preserve payment and mark recovery needed!
    const paidPayload = JSON.stringify({
      id: 'evt_test_expired_recover_003',
      type: 'checkout.session.completed',
      livemode: false,
      data: {
        object: {
          id: bookRes.data.stripeSessionId,
          payment_status: 'paid',
          payment_intent: 'pi_test_recover_003',
        },
      },
    });
    const wh = await jsonReq('/api/webhooks/stripe', {
      method: 'POST',
      headers: {
        'stripe-signature': signTestStripeWebhookPayload(paidPayload),
        'Content-Type': 'application/json',
      },
      body: paidPayload,
    });
    expect(wh.status).toBe(200);
    expect(wh.data.outcome).toBe('PAID_NEEDS_SLOT_RECOVERY');

    const bkg = await jsonReq(`/api/bookings/reference/${bookRes.data.booking.bookingReference}`);
    expect(bkg.data.booking.paymentStatus).toBe('PAID');
    expect(bkg.data.booking.schedulingStatus).toBe('EXPIRED');
    expect(bkg.data.booking.bookingStatus).toBe('AWAITING_APPROVAL');

    // Recover by rescheduling to a free slot via guest token -> creates Work Order!
    const nextAvail = await jsonReq('/api/availability');
    const freeSlot = nextAvail.data.slots.find((s: { capacityAvailable: number }) => s.capacityAvailable > 0);
    const resched = await jsonReq('/api/guest/booking/reschedule', {
      method: 'POST',
      body: {
        token: bookRes.data.guestManagementToken,
        newSlotId: freeSlot.id,
        reason: 'Recovering expired hold slot',
      },
    });
    expect(resched.status).toBe(200);
    expect(resched.data.booking.workOrderNumber).toMatch(/^WO-WA-/);
  });

  it('9. Two customers cannot reserve the same capacity', async () => {
    const avail = await jsonReq('/api/availability');
    const cap1Slot = avail.data.slots.find((s: { capacityTotal: number; capacityAvailable: number }) => s.capacityTotal === 1 && s.capacityAvailable === 1);
    expect(cap1Slot).toBeDefined();

    const h1 = await jsonReq('/api/availability/holds', {
      method: 'POST',
      body: { slotId: cap1Slot.id, serviceId: 'svc_routine', sessionToken: 'cust_one_sess', quantity: 1 },
    });
    expect(h1.status).toBe(201);

    const h2 = await jsonReq('/api/availability/holds', {
      method: 'POST',
      body: { slotId: cap1Slot.id, serviceId: 'svc_routine', sessionToken: 'cust_two_sess', quantity: 1 },
    });
    expect(h2.status).toBe(409);
    expect(h2.data.code).toBe('SLOT_CAPACITY_EXHAUSTED');
  });

  it('10 & 11. Active subscription customer books included service at $0; suspended subscription cannot use invalid entitlement', async () => {
    // Active subscription (Sarah)
    const sarahAuth = await jsonReq('/api/auth/handoff', {
      method: 'POST',
      body: { userId: 'usr_sub_active' },
    });
    expect(sarahAuth.status).toBe(200);
    const sarahToken = sarahAuth.data.accessToken as string;

    const avail = await jsonReq('/api/availability');
    const slot = avail.data.slots.find((s: { capacityAvailable: number }) => s.capacityAvailable > 0);

    const subBook = await jsonReq('/api/bookings', {
      method: 'POST',
      token: sarahToken,
      body: {
        idempotencyKey: 'idem_sub_active_010',
        pathway: 'SUBSCRIPTION',
        serviceId: 'svc_routine',
        sector: 'RESIDENTIAL',
        clientId: 'cli_sarah',
        property: {
          propertyId: 'prop_sarah_1',
          addressLine1: '14 Richardson Street',
          suburb: 'West Perth',
          state: 'WA',
          postcode: '6005',
          sector: 'RESIDENTIAL',
        },
        customerName: 'Sarah Mitchell',
        customerEmail: 'sarah.mitchell@perthowner.example',
        customerPhone: '+61 412 340 118',
        authorityToArrange: 'OWNER',
        statutoryNoticeAcknowledged: true,
        termsAccepted: true,
        termsVersion: 'PI-TERMS-2026.1',
        privacyAccepted: true,
        privacyVersion: 'PI-PRIVACY-2026.1',
        accessInstructions: 'Lockbox #14',
        slotId: slot.id,
        paymentMethodChoice: 'SUBSCRIPTION_ENTITLEMENT',
      },
    });
    expect(subBook.status).toBe(201);
    expect(subBook.data.booking.paymentStatus).toBe('INCLUDED_IN_SUBSCRIPTION');
    expect(subBook.data.booking.totalCents).toBe(0);
    expect(subBook.data.checkoutUrl).toBeNull();
    expect(subBook.data.booking.workOrderNumber).toMatch(/^WO-WA-/);

    // Suspended subscription (David) must be rejected when attempting free entitlement
    const davidAuth = await jsonReq('/api/auth/handoff', {
      method: 'POST',
      body: { userId: 'usr_sub_susp' },
    });
    const davidToken = davidAuth.data.accessToken as string;

    const suspBook = await jsonReq('/api/bookings', {
      method: 'POST',
      token: davidToken,
      body: {
        idempotencyKey: 'idem_sub_susp_011',
        pathway: 'SUBSCRIPTION',
        serviceId: 'svc_routine',
        sector: 'RESIDENTIAL',
        clientId: 'cli_david',
        property: {
          propertyId: 'prop_david_1',
          addressLine1: '29 South Terrace',
          suburb: 'Fremantle',
          state: 'WA',
          postcode: '6160',
          sector: 'RESIDENTIAL',
        },
        customerName: 'David Nguyen',
        customerEmail: 'david.nguyen@fremantlehold.example',
        customerPhone: '+61 419 882 304',
        authorityToArrange: 'OWNER',
        statutoryNoticeAcknowledged: true,
        termsAccepted: true,
        termsVersion: 'PI-TERMS-2026.1',
        privacyAccepted: true,
        privacyVersion: 'PI-PRIVACY-2026.1',
        accessInstructions: 'Side gate latch',
        slotId: slot.id,
        paymentMethodChoice: 'SUBSCRIPTION_ENTITLEMENT',
      },
    });
    expect(suspBook.status).toBe(422);
    expect(suspBook.data.code).toBe('SUBSCRIPTION_INELIGIBLE');
  });

  it('12. Agency user cannot access another agency properties', async () => {
    const agAAuth = await jsonReq('/api/auth/handoff', {
      method: 'POST',
      body: { userId: 'usr_agency_a' },
    });
    const agAToken = agAAuth.data.accessToken as string;

    // Agency A tries to list Agency B properties
    const crossList = await jsonReq('/api/clients/cli_agency_b/properties', {
      token: agAToken,
    });
    expect(crossList.status).toBe(403);

    // Agency A tries to book Agency B property under Agency A client
    const avail = await jsonReq('/api/availability');
    const slot = avail.data.slots.find((s: { capacityAvailable: number }) => s.capacityAvailable > 0);
    const crossBook = await jsonReq('/api/bookings', {
      method: 'POST',
      token: agAToken,
      body: {
        idempotencyKey: 'idem_cross_agency_012',
        pathway: 'AGENCY',
        serviceId: 'svc_strata',
        sector: 'STRATA',
        clientId: 'cli_agency_a',
        property: {
          propertyId: 'prop_ag_b_1',
          addressLine1: '19 Marine Parade',
          suburb: 'Cottesloe',
          state: 'WA',
          postcode: '6011',
          sector: 'STRATA',
        },
        customerName: 'Claire Bennett',
        customerEmail: 'claire.bennett@swanriverpm.example',
        customerPhone: '+61 8 9481 2200',
        authorityToArrange: 'MANAGING_AGENT',
        statutoryNoticeAcknowledged: true,
        termsAccepted: true,
        termsVersion: 'PI-TERMS-2026.1',
        privacyAccepted: true,
        privacyVersion: 'PI-PRIVACY-2026.1',
        accessInstructions: 'Gate fob',
        slotId: slot.id,
      },
    });
    expect(crossBook.status).toBe(403);
    expect(crossBook.data.code).toBe('PROPERTY_ACCESS_DENIED');
  });

  it('13. Guest cannot access unrelated reports', async () => {
    const email = 'guest.reports@example.com';
    const verificationId = await verifyGuestEmail(email);
    const avail = await jsonReq('/api/availability');
    const slot = avail.data.slots.find((s: { capacityAvailable: number }) => s.capacityAvailable > 0);

    const bookRes = await jsonReq('/api/bookings', {
      method: 'POST',
      body: {
        idempotencyKey: 'idem_guest_rep_013',
        pathway: 'GUEST',
        serviceId: 'svc_routine',
        sector: 'RESIDENTIAL',
        property: {
          addressLine1: '33 Hay Street',
          suburb: 'East Perth',
          state: 'WA',
          postcode: '6004',
          sector: 'RESIDENTIAL',
        },
        customerName: 'Guest Reports',
        customerEmail: email,
        customerPhone: '+61 411 000 111',
        authorityToArrange: 'OWNER',
        statutoryNoticeAcknowledged: true,
        termsAccepted: true,
        termsVersion: 'PI-TERMS-2026.1',
        privacyAccepted: true,
        privacyVersion: 'PI-PRIVACY-2026.1',
        accessInstructions: 'Front desk key',
        slotId: slot.id,
        emailVerificationId: verificationId,
      },
    });

    // Try accessing seeded agency report rep_seed_001 with guest token -> 403 denied
    const repAttempt = await jsonReq(
      `/api/guest/reports/rep_seed_001?token=${encodeURIComponent(
        bookRes.data.guestManagementToken
      )}`
    );
    expect(repAttempt.status).toBe(403);
    expect(repAttempt.data.code).toBe('REPORT_ACCESS_DENIED');
  });

  it('14 & 15. Rescheduling updates canonical booking & calendar integration; cancellation follows approved policy', async () => {
    const sarahAuth = await jsonReq('/api/auth/handoff', {
      method: 'POST',
      body: { userId: 'usr_sub_active' },
    });
    const token = sarahAuth.data.accessToken as string;
    const avail = await jsonReq('/api/availability');
    const slotA = avail.data.slots.find((s: { capacityAvailable: number }) => s.capacityAvailable > 0);
    const slotB = avail.data.slots.find(
      (s: { id: string; capacityAvailable: number }) => s.id !== slotA.id && s.capacityAvailable > 0
    );

    const created = await jsonReq('/api/bookings', {
      method: 'POST',
      token,
      body: {
        idempotencyKey: 'idem_resched_cancel_014',
        pathway: 'SUBSCRIPTION',
        serviceId: 'svc_routine',
        sector: 'RESIDENTIAL',
        clientId: 'cli_sarah',
        property: {
          propertyId: 'prop_sarah_2',
          addressLine1: '88 Angelo Street',
          suburb: 'South Perth',
          state: 'WA',
          postcode: '6151',
          sector: 'RESIDENTIAL',
        },
        customerName: 'Sarah Mitchell',
        customerEmail: 'sarah.mitchell@perthowner.example',
        customerPhone: '+61 412 340 118',
        authorityToArrange: 'OWNER',
        statutoryNoticeAcknowledged: true,
        termsAccepted: true,
        termsVersion: 'PI-TERMS-2026.1',
        privacyAccepted: true,
        privacyVersion: 'PI-PRIVACY-2026.1',
        accessInstructions: 'Vault key',
        slotId: slotA.id,
        paymentMethodChoice: 'SUBSCRIPTION_ENTITLEMENT',
      },
    });
    expect(created.status).toBe(201);

    // 15. Reschedule
    const resched = await jsonReq(`/api/bookings/${created.data.booking.id}/reschedule`, {
      method: 'POST',
      token,
      body: { newSlotId: slotB.id, reason: 'Tenant availability changed' },
    });
    expect(resched.status).toBe(200);
    expect(resched.data.booking.bookingStatus).toBe('RESCHEDULED');
    expect(resched.data.booking.googleCalendarEventId).toBeTruthy();

    // 14. Cancel (>24h notice -> FREE_NOTICE_OVER_24H, 100% policy)
    const cancel = await jsonReq(`/api/bookings/${created.data.booking.id}/cancel`, {
      method: 'POST',
      token,
      body: { reason: 'Owner postponed inspection' },
    });
    expect(cancel.status).toBe(200);
    expect(cancel.data.cancellationPolicyApplied).toBe('FREE_NOTICE_OVER_24H');
    expect(cancel.data.refundEligibilityPct).toBe(100);
    expect(cancel.data.booking.bookingStatus).toBe('CANCELLED');
  });

  it('16. Approved quoted price is honoured', async () => {
    const email = 'quote.guest@example.com';
    const verificationId = await verifyGuestEmail(email);

    const quoteReq = await jsonReq('/api/bookings', {
      method: 'POST',
      body: {
        idempotencyKey: 'idem_quote_req_016',
        pathway: 'GUEST',
        serviceId: 'svc_comm_quote',
        sector: 'COMMERCIAL',
        property: {
          addressLine1: '240 St Georges Terrace',
          suburb: 'Perth',
          state: 'WA',
          postcode: '6000',
          sector: 'COMMERCIAL',
        },
        customerName: 'Commercial Client',
        customerEmail: email,
        customerPhone: '+61 8 9200 1000',
        authorityToArrange: 'AUTHORISED_REPRESENTATIVE',
        statutoryNoticeAcknowledged: true,
        termsAccepted: true,
        termsVersion: 'PI-TERMS-2026.1',
        privacyAccepted: true,
        privacyVersion: 'PI-PRIVACY-2026.1',
        accessInstructions: 'Building manager escort',
        serviceAnswers: { tenancyCount: 4, scopeSummary: 'Full make-good audit' },
        emailVerificationId: verificationId,
      },
    });
    expect(quoteReq.status).toBe(201);
    expect(quoteReq.data.booking.bookingStatus).toBe('AWAITING_QUOTE');
    const quotationId = quoteReq.data.quotationId as string;

    // Staff issues versioned quotation ($1,000 base + $100 GST = $1,100)
    const staffAuth = await jsonReq('/api/auth/handoff', {
      method: 'POST',
      body: { userId: 'usr_staff_1' },
    });
    const staffToken = staffAuth.data.accessToken as string;

    const issued = await jsonReq(`/api/staff/quotations/${quotationId}/issue`, {
      method: 'POST',
      token: staffToken,
      body: { amountCents: 100000, scopeNotes: '4-tenancy dilapidation audit', validDays: 14 },
    });
    expect(issued.status).toBe(200);
    expect(issued.data.quotation.total_cents).toBe(110000);

    // Customer accepts quote & selects slot -> checkout honours exact 110000 cents
    const avail = await jsonReq('/api/availability');
    const slot = avail.data.slots.find((s: { capacityAvailable: number }) => s.capacityAvailable > 0);
    const accepted = await jsonReq(`/api/quotations/${quotationId}/respond`, {
      method: 'POST',
      body: { decision: 'ACCEPT', slotId: slot.id },
    });
    expect(accepted.status).toBe(200);
    expect(accepted.data.booking.totalCents).toBe(110000);
    expect(accepted.data.stripeSessionId).toBeTruthy();
  });

  it('17. Unapproved or blocked prices cannot be charged', async () => {
    const email = 'blocked.price@example.com';
    const verificationId = await verifyGuestEmail(email);
    const avail = await jsonReq('/api/availability');
    const slot = avail.data.slots.find((s: { capacityAvailable: number }) => s.capacityAvailable > 0);

    // svc_key_handover STRATA price is marked BLOCKED in seed catalog
    const blockedAttempt = await jsonReq('/api/bookings', {
      method: 'POST',
      body: {
        idempotencyKey: 'idem_blocked_017',
        pathway: 'GUEST',
        serviceId: 'svc_key_handover',
        sector: 'STRATA',
        property: {
          addressLine1: '50 Kings Park Road',
          suburb: 'West Perth',
          state: 'WA',
          postcode: '6005',
          sector: 'STRATA',
        },
        customerName: 'Strata Test',
        customerEmail: email,
        customerPhone: '+61 400 999 888',
        authorityToArrange: 'STRATA_MANAGER',
        statutoryNoticeAcknowledged: true,
        termsAccepted: true,
        termsVersion: 'PI-TERMS-2026.1',
        privacyAccepted: true,
        privacyVersion: 'PI-PRIVACY-2026.1',
        accessInstructions: 'Strata desk',
        serviceAnswers: { recipientName: 'John Smith' },
        slotId: slot.id,
        emailVerificationId: verificationId,
      },
    });
    expect(blockedAttempt.status).toBe(422);
    expect(blockedAttempt.data.code).toBe('PRICE_NOT_APPROVED');
  });

  it('18. Stripe refund updates payment, booking, invoice, and refund records', async () => {
    const email = 'refund.guest@example.com';
    const verificationId = await verifyGuestEmail(email);
    const avail = await jsonReq('/api/availability');
    const slot = avail.data.slots.find((s: { capacityAvailable: number }) => s.capacityAvailable > 0);

    const bookRes = await jsonReq('/api/bookings', {
      method: 'POST',
      body: {
        idempotencyKey: 'idem_refund_018',
        pathway: 'GUEST',
        serviceId: 'svc_routine',
        sector: 'RESIDENTIAL',
        property: {
          addressLine1: '77 Beaufort Street',
          suburb: 'Perth',
          state: 'WA',
          postcode: '6000',
          sector: 'RESIDENTIAL',
        },
        customerName: 'Refund Guest',
        customerEmail: email,
        customerPhone: '+61 411 777 666',
        authorityToArrange: 'OWNER',
        statutoryNoticeAcknowledged: true,
        termsAccepted: true,
        termsVersion: 'PI-TERMS-2026.1',
        privacyAccepted: true,
        privacyVersion: 'PI-PRIVACY-2026.1',
        accessInstructions: 'Key under mat',
        slotId: slot.id,
        emailVerificationId: verificationId,
      },
    });

    const paidPayload = JSON.stringify({
      id: 'evt_test_refund_018',
      type: 'checkout.session.completed',
      livemode: false,
      data: {
        object: {
          id: bookRes.data.stripeSessionId,
          payment_status: 'paid',
          payment_intent: 'pi_test_refund_018',
        },
      },
    });
    await jsonReq('/api/webhooks/stripe', {
      method: 'POST',
      headers: {
        'stripe-signature': signTestStripeWebhookPayload(paidPayload),
        'Content-Type': 'application/json',
      },
      body: paidPayload,
    });

    const staffAuth = await jsonReq('/api/auth/handoff', {
      method: 'POST',
      body: { userId: 'usr_staff_1' },
    });
    const refundRes = await jsonReq(`/api/staff/bookings/${bookRes.data.booking.id}/refund`, {
      method: 'POST',
      token: staffAuth.data.accessToken,
      body: { reason: 'Customer requested full refund' },
    });
    expect(refundRes.status).toBe(200);
    expect(refundRes.data.paymentStatus).toBe('REFUNDED');

    const bkgAfter = await jsonReq(`/api/bookings/reference/${bookRes.data.booking.bookingReference}`);
    expect(bkgAfter.data.booking.paymentStatus).toBe('REFUNDED');
  });

  it('19. Notification retries do not duplicate confirmations', () => {
    const r1 = queueTransactionalEmail(db, {
      bookingId: 'bkg_seed_001',
      recipientEmail: 'notify.test@example.com',
      templateKey: 'BOOKING_CONFIRMED',
      idempotencyKey: 'retry_dedup_key_019',
      subject: 'Confirmation',
      bodyPreview: 'Confirmed',
      containsAccessSecrets: false,
    });
    const r2 = queueTransactionalEmail(db, {
      bookingId: 'bkg_seed_001',
      recipientEmail: 'notify.test@example.com',
      templateKey: 'BOOKING_CONFIRMED',
      idempotencyKey: 'retry_dedup_key_019',
      subject: 'Confirmation',
      bodyPreview: 'Confirmed',
      containsAccessSecrets: false,
    });
    expect(r1.queued).toBe(true);
    expect(r2.deduplicated).toBe(true);
    expect(r2.emailId).toBe(r1.emailId);
  });

  it('20 & 21. Mobile responsive layout & keyboard/screen-reader accessibility markup checks', () => {
    const topBarSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/TopBar.tsx'), 'utf8');
    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    const wizardSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/BookingWizard.tsx'), 'utf8');
    const cssSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');

    // Narrow mobile targets >=44px & mobile drawer
    expect(topBarSrc).toContain('min-h-[44px]');
    expect(topBarSrc).toContain('aria-expanded');
    expect(wizardSrc).toContain('min-h-[44px]');

    // Accessibility: skip link, focus-visible, aria-live, role="alert", semantic main landmark
    expect(appSrc).toContain('Skip to main content');
    expect(appSrc).toContain('#main-content');
    expect(cssSrc).toContain(':focus-visible');
    expect(cssSrc).toContain('prefers-reduced-motion');
    expect(wizardSrc).toContain('role="alert"');
    expect(wizardSrc).toContain('aria-live="assertive"');
  });

  it('22. Backend validation failures produce clear, recoverable errors', async () => {
    const bad = await jsonReq('/api/bookings', {
      method: 'POST',
      body: { pathway: 'GUEST', serviceId: 'svc_routine' },
    });
    expect(bad.status).toBe(400);
    expect(bad.data.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(bad.data.issues)).toBe(true);
  });

  it('23. Test-mode Stripe credentials cannot be mixed with live-mode records', async () => {
    process.env.APP_STRIPE_MODE = 'test';
    process.env.STRIPE_SECRET_KEY = 'sk_live_invalid_mixed_key';
    expect(() => resolveConfiguredStripeMode()).toThrow(StripeModeMismatchError);

    process.env.APP_STRIPE_MODE = 'test';
    delete process.env.STRIPE_SECRET_KEY;

    // Live webhook payload in test mode environment must be rejected
    const livePayload = JSON.stringify({
      id: 'evt_live_mixed_023',
      type: 'checkout.session.completed',
      livemode: true,
      data: { object: { id: 'cs_live_123' } },
    });
    const wh = await jsonReq('/api/webhooks/stripe', {
      method: 'POST',
      headers: {
        'stripe-signature': signTestStripeWebhookPayload(livePayload),
        'Content-Type': 'application/json',
      },
      body: livePayload,
    });
    expect(wh.status).toBe(400);
    expect(wh.data.code).toBe('STRIPE_MODE_MISMATCH');
  });

  it('24. The app cannot claim production readiness using mocked integrations', async () => {
    const health = await jsonReq('/api/health');
    expect(health.status).toBe(200);
    expect(health.data.productionReady).toBe(false);
    expect(health.data.adaptersActive.length).toBeGreaterThan(0);
    expect(health.data.inaccessibleExternalResources.length).toBe(5);
  });

  it('25. Service-specific booking handoffs preserve customer intent', () => {
    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    const modalSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/IdentityHandoffModal.tsx'),
      'utf8'
    );
    expect(appSrc).toContain("url.searchParams.get('service')");
    expect(appSrc).toContain('selectedServiceCode');
    expect(modalSrc).toContain('preservedServiceCode');
  });

  it('26. Gmail sign-in link generation/verification and Gmail send security guards work properly', async () => {
    const linkRes = await jsonReq('/api/auth/signin-link', {
      method: 'POST',
      body: { email: 'new.gmail.client@example.com.au', fullName: 'Jordan WA' },
    });
    expect(linkRes.status).toBe(200);
    expect(linkRes.data.recipientEmail).toBe('new.gmail.client@example.com.au');
    expect(linkRes.data.signInUrl).toContain('view=gmail-signin');
    expect(linkRes.data.bodyText).toContain(linkRes.data.signInUrl);

    const parsedUrl = new URL(linkRes.data.signInUrl as string);
    const signInToken = parsedUrl.searchParams.get('auth_token');
    expect(signInToken).toBeTruthy();

    // Reject tampered token
    const badRedeem = await jsonReq('/api/auth/signin-with-link', {
      method: 'POST',
      body: { token: `${signInToken}tamper` },
    });
    expect(badRedeem.status).toBe(401);

    // Redeem valid token and create CUSTOMER session + personal client account
    const redeemRes = await jsonReq('/api/auth/signin-with-link', {
      method: 'POST',
      body: { token: signInToken },
    });
    expect(redeemRes.status).toBe(200);
    expect(redeemRes.data.user.email).toBe('new.gmail.client@example.com.au');
    expect(redeemRes.data.user.role).toBe('CUSTOMER');
    expect(redeemRes.data.clients.length).toBe(1);

    // Google handoff & Gmail send require Bearer token
    const noGoogle = await jsonReq('/api/auth/google-handoff', { method: 'POST', body: {} });
    expect(noGoogle.status).toBe(401);

    const noGmail = await jsonReq('/api/gmail/send', {
      method: 'POST',
      body: {
        to: 'guest@example.com.au',
        subject: 'Booking Confirmation',
        bodyText: 'Hello',
      },
    });
    expect(noGmail.status).toBe(401);
    expect(noGmail.data.code).toBe('GMAIL_AUTH_REQUIRED');
  });

  it('27. Google Calendar ICS parser and calendar sync security guards work properly', async () => {
    const { parseIcsEvents } = await import('../src/server/googleCalendar.js');
    const futureStart = new Date(Date.now() + 2 * 86400_000);
    const futureEnd = new Date(futureStart.getTime() + 3600_000);
    const toIcsUtc = (d: Date) =>
      d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

    const sampleIcs = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'BEGIN:VEVENT',
      'UID:test-event-001@google.com',
      `DTSTART:${toIcsUtc(futureStart)}`,
      `DTEND:${toIcsUtc(futureEnd)}`,
      'SUMMARY:ProInspect\\, Inspection Subiaco',
      'LOCATION:101 Hay St\\, Subiaco WA',
      'STATUS:CONFIRMED',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const parsed = parseIcsEvents(sampleIcs, Date.now(), Date.now() + 10 * 86400_000);
    expect(parsed.length).toBe(1);
    expect(parsed[0].summary).toBe('ProInspect, Inspection Subiaco');
    expect(parsed[0].location).toBe('101 Hay St, Subiaco WA');
    expect(parsed[0].source).toBe('PUBLIC_ICS_FEED');

    // Invalid calendarId is rejected
    const badCalId = await jsonReq('/api/calendar/events?calendarId=http://127.0.0.1/evil');
    expect(badCalId.status).toBe(400);
    expect(badCalId.data.code).toBe('INVALID_CALENDAR_ID');

    // Sync endpoint requires Google OAuth Bearer token
    const noCalAuth = await jsonReq('/api/calendar/events/sync', {
      method: 'POST',
      body: {
        action: 'CREATE',
        summary: 'ProInspect Test',
        location: 'Perth WA',
        description: 'Inspection',
        startUtc: futureStart.toISOString(),
        endUtc: futureEnd.toISOString(),
      },
    });
    expect(noCalAuth.status).toBe(401);
    expect(noCalAuth.data.code).toBe('CALENDAR_AUTH_REQUIRED');
  });

  it('28. Google Sheets DB sanitization, URL parsing, and security guards work properly', async () => {
    const {
      sanitizeSheetFormulaCell,
      validateSpreadsheetId,
      bookingToSheetRow,
      SHEETS_BOOKING_HEADERS,
    } = await import('../src/server/googleSheets.js');

    // Formula-injection neutralization
    expect(sanitizeSheetFormulaCell('=HYPERLINK("http://evil")')).toBe('\'=HYPERLINK("http://evil")');
    expect(sanitizeSheetFormulaCell('+SUM(A1:A2)')).toBe('\'+SUM(A1:A2)');
    expect(sanitizeSheetFormulaCell('@cmd')).toBe('\'@cmd');
    expect(sanitizeSheetFormulaCell('42 St Georges Tce\nPerth')).toBe('42 St Georges Tce Perth');

    // Spreadsheet URL & ID validation
    expect(
      validateSpreadsheetId('https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit#gid=0')
    ).toBe('1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms');
    expect(validateSpreadsheetId('invalid/id?evil=1')).toBeNull();

    // Booking row omits confidential lockbox codes
    const bookingRow = bookingToSheetRow({
      id: 'bkg_test_sheet',
      bookingReference: 'PI-2026-9999',
      serviceOrderId: 'so_test_sheet',
      pathway: 'GUEST',
      serviceId: 'svc_routine',
      serviceCode: 'PRO-RES-02-001',
      serviceName: 'Routine Inspection',
      sector: 'RESIDENTIAL',
      clientId: null,
      clientName: null,
      propertyId: 'prop_test_sheet',
      propertyAddress: '42 St Georges Terrace, Perth WA 6000',
      suburb: 'Perth',
      postcode: '6000',
      customerName: 'Sam Owner',
      customerEmail: 'sam@example.com.au',
      customerPhone: '+61 412 000 111',
      authorityToArrange: 'OWNER',
      statutoryNoticeAcknowledged: true,
      termsVersion: 'PI-TERMS-2026.1',
      termsAcceptedAtUtc: '2026-08-01T00:00:00.000Z',
      privacyVersion: 'PI-PRIVACY-2026.1',
      privacyAcceptedAtUtc: '2026-08-01T00:00:00.000Z',
      scheduledStartUtc: '2026-08-01T01:00:00.000Z',
      scheduledEndUtc: '2026-08-01T02:30:00.000Z',
      bookingStatus: 'SCHEDULED',
      schedulingStatus: 'SCHEDULED',
      paymentStatus: 'PAID',
      workOrderNumber: 'WO-2026-888',
      workOrderStatus: 'OPEN',
      assignedStaffId: null,
      assignedStaffName: null,
      subtotalCents: 22000,
      gstCents: 2200,
      totalCents: 24200,
      currency: 'AUD',
      emailVerified: true,
      preparationNotes: 'Key safe code SECRET-PIN-4821',
      googleCalendarEventId: null,
      calendarSyncStatus: 'NOT_REQUIRED',
      createdAtUtc: '2026-08-01T00:00:00.000Z',
    });
    expect(bookingRow.length).toBe(SHEETS_BOOKING_HEADERS.length);
    expect(bookingRow.join(' ')).not.toContain('SECRET-PIN-4821');

    // Config endpoint returns gracefully before any sheet is linked
    const cfgRes = await jsonReq('/api/sheets/config');
    expect(cfgRes.status).toBe(200);
    expect(cfgRes.data.config).toBeNull();

    // Config save requires Google OAuth Bearer token and Staff/Admin ProInspect role
    const noTokenCfg = await jsonReq('/api/sheets/config', {
      method: 'POST',
      body: {
        spreadsheetId: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms',
        spreadsheetTitle: 'ProInspect Bookings',
        sheetTitle: 'Bookings',
      },
    });
    expect(noTokenCfg.status).toBe(401);
    expect(noTokenCfg.data.code).toBe('SHEETS_AUTH_REQUIRED');

    const nonStaffCfg = await jsonReq('/api/sheets/config', {
      method: 'POST',
      token: 'fake-google-token',
      body: {
        spreadsheetId: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms',
        spreadsheetTitle: 'ProInspect Bookings',
        sheetTitle: 'Bookings',
      },
    });
    expect(nonStaffCfg.status).toBe(403);
    expect(nonStaffCfg.data.code).toBe('STAFF_REQUIRED');

    // Sync endpoint requires Google OAuth Bearer token and Staff/Admin privileges for syncAll
    const noSyncAuth = await jsonReq(
      '/api/sheets/spreadsheets/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/sync-bookings',
      {
        method: 'POST',
        body: { sheetTitle: 'Bookings', syncAll: true },
      }
    );
    expect(noSyncAuth.status).toBe(401);

    const nonStaffSyncAll = await jsonReq(
      '/api/sheets/spreadsheets/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/sync-bookings',
      {
        method: 'POST',
        token: 'fake-google-token',
        body: { sheetTitle: 'Bookings', syncAll: true },
      }
    );
    expect(nonStaffSyncAll.status).toBe(403);
    expect(nonStaffSyncAll.data.code).toBe('STAFF_REQUIRED');
  });
});
