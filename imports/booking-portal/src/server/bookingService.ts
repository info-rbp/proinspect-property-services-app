import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type {
  AvailabilitySlot,
  BookingSummary,
  ClientAccount,
  ClientSubscriptionSummary,
  PropertyRecord,
  ProInspectService,
  SectorType,
  ServiceCategory,
  ServicePrice,
  SubscriptionEntitlement,
  UserRole,
} from '../shared/types.js';
import type {
  AgencyBulkBookingSchema,
  CancelBookingSchema,
  CreateBookingSchema,
  HoldSlotSchema,
  IssueQuoteSchema,
  PropertyInputSchema,
  RefundRequestSchema,
  RescheduleSchema,
  SlotConfigSchema,
} from '../shared/validation.js';
import type { z } from 'zod';
import {
  createCheckoutSessionViaAdapter,
  getStripeClient,
  getStripeWebhookSecret,
  resolveConfiguredStripeMode,
  syncCalendarEventViaAdapter,
  verifyTestStripeWebhookSignature,
} from './adapters.js';
import {
  encryptAccessInstructions,
  generateSecureToken,
  redactAccessForEmail,
  sha256Hex,
} from './crypto.js';
import { getDb } from './db.js';
import { formatPerthTimeRange, perthLocalToUtcIso } from '../shared/timezone.js';

export class DomainError extends Error {
  statusCode: number;
  code: string;
  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

function uid(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(8).toString('hex')}`;
}

function runInTransaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function expireStaleReservationHolds(db: DatabaseSync = getDb()): number {
  const nowIso = new Date().toISOString();
  return runInTransaction(db, () => {
    const staleHolds = db
      .prepare(
        `SELECT id, slot_id, quantity FROM reservation_holds WHERE status = 'ACTIVE' AND expires_at_utc <= ?`
      )
      .all(nowIso) as Array<{ id: string; slot_id: string; quantity: number }>;

    for (const hold of staleHolds) {
      db.prepare(`UPDATE reservation_holds SET status = 'EXPIRED' WHERE id = ?`).run(hold.id);
      db.prepare(
        `UPDATE availability_slots
         SET capacity_reserved = MAX(0, capacity_reserved - ?)
         WHERE id = ?`
      ).run(hold.quantity, hold.slot_id);
    }
    return staleHolds.length;
  });
}

export function listServiceCatalog(db: DatabaseSync = getDb()): {
  categories: ServiceCategory[];
  services: ProInspectService[];
} {
  const categories = db
    .prepare(
      `SELECT id, code, name, description, sort_order as sortOrder
       FROM service_categories WHERE is_active = 1 ORDER BY sort_order ASC`
    )
    .all() as unknown as ServiceCategory[];

  const serviceRows = db
    .prepare(
      `SELECT s.*, c.name as category_name
       FROM services s
       JOIN service_categories c ON c.id = s.category_id
       WHERE s.is_active = 1
       ORDER BY c.sort_order ASC, s.code ASC`
    )
    .all() as Array<Record<string, unknown>>;

  const priceRows = db
    .prepare(
      `SELECT id, service_id as serviceId, sector, pricing_tier as pricingTier,
              charging_unit as chargingUnit, base_amount_cents as baseAmountCents,
              gst_classification as gstClassification, gst_amount_cents as gstAmountCents,
              total_amount_cents as totalAmountCents, currency, approval_status as approvalStatus,
              effective_from as effectiveFrom, effective_to as effectiveTo
       FROM service_prices`
    )
    .all() as unknown as ServicePrice[];

  const pricesByService = new Map<string, ServicePrice[]>();
  for (const p of priceRows) {
    const arr = pricesByService.get(p.serviceId) || [];
    arr.push(p);
    pricesByService.set(p.serviceId, arr);
  }

  const services: ProInspectService[] = serviceRows.map((row) => ({
    id: String(row.id),
    code: String(row.code),
    categoryId: String(row.category_id),
    categoryName: String(row.category_name),
    serviceGroup: String(row.service_group),
    name: String(row.name),
    shortSummary: String(row.short_summary),
    scopeSummary: String(row.scope_summary),
    durationMinutes: Number(row.duration_minutes),
    bufferMinutes: Number(row.buffer_minutes),
    requiresQuote: Boolean(row.requires_quote),
    directSchedulingAllowed: Boolean(row.direct_scheduling_allowed),
    eligibleSectors: JSON.parse(String(row.eligible_sectors_json)),
    requirements: JSON.parse(String(row.requirements_json)),
    deliverables: JSON.parse(String(row.deliverables_json)),
    preparationNotes: String(row.preparation_notes),
    prices: pricesByService.get(String(row.id)) || [],
  }));

  return { categories, services };
}

export function resolveApprovedServicePrice(
  db: DatabaseSync,
  serviceId: string,
  sector: SectorType,
  preferredTier: 'STANDARD' | 'AGENCY_CONTRACT' = 'STANDARD'
): ServicePrice {
  const prices = db
    .prepare(
      `SELECT id, service_id as serviceId, sector, pricing_tier as pricingTier,
              charging_unit as chargingUnit, base_amount_cents as baseAmountCents,
              gst_classification as gstClassification, gst_amount_cents as gstAmountCents,
              total_amount_cents as totalAmountCents, currency, approval_status as approvalStatus,
              effective_from as effectiveFrom, effective_to as effectiveTo
       FROM service_prices
       WHERE service_id = ? AND sector = ?`
    )
    .all(serviceId, sector) as unknown as ServicePrice[];

  if (prices.length === 0) {
    throw new DomainError(
      422,
      'PRICE_NOT_CONFIGURED',
      'No pricing record exists for this service and sector.'
    );
  }

  // Strictly reject unapproved or blocked pricing records
  const preferred = prices.find((p) => p.pricingTier === preferredTier) || prices[0];
  if (preferred.approvalStatus !== 'APPROVED') {
    throw new DomainError(
      422,
      'PRICE_NOT_APPROVED',
      `Pricing record ${preferred.id} is marked ${preferred.approvalStatus} and cannot be charged.`
    );
  }
  return preferred;
}

export function listAvailableSlots(
  db: DatabaseSync = getDb(),
  datePerth?: string
): AvailabilitySlot[] {
  expireStaleReservationHolds(db);
  const nowIso = new Date().toISOString();
  const rows = db
    .prepare(
      `SELECT a.id, a.slot_date_perth as slotDatePerth, a.start_time_utc as startTimeUtc,
              a.end_time_utc as endTimeUtc, a.capacity_total as capacityTotal,
              a.capacity_reserved as capacityReserved, a.capacity_booked as capacityBooked,
              a.assigned_staff_id as assignedStaffId, u.full_name as assignedStaffName,
              a.is_blocked as isBlocked
       FROM availability_slots a
       LEFT JOIN users u ON u.id = a.assigned_staff_id
       WHERE a.start_time_utc > ?
         ${datePerth ? 'AND a.slot_date_perth = ?' : ''}
       ORDER BY a.start_time_utc ASC`
    )
    .all(...(datePerth ? [nowIso, datePerth] : [nowIso])) as Array<Record<string, unknown>>;

  return rows.map((r) => {
    const capTotal = Number(r.capacityTotal);
    const capRes = Number(r.capacityReserved);
    const capBook = Number(r.capacityBooked);
    return {
      id: String(r.id),
      slotDatePerth: String(r.slotDatePerth),
      startTimeUtc: String(r.startTimeUtc),
      endTimeUtc: String(r.endTimeUtc),
      capacityTotal: capTotal,
      capacityReserved: capRes,
      capacityBooked: capBook,
      capacityAvailable: r.isBlocked ? 0 : Math.max(0, capTotal - capRes - capBook),
      assignedStaffId: r.assignedStaffId ? String(r.assignedStaffId) : null,
      assignedStaffName: r.assignedStaffName ? String(r.assignedStaffName) : null,
      isBlocked: Boolean(r.isBlocked),
    };
  });
}

export function createReservationHold(
  input: z.infer<typeof HoldSlotSchema>,
  db: DatabaseSync = getDb(),
  ttlMinutes = 10
): { holdId: string; slotId: string; expiresAtUtc: string; quantity: number } {
  expireStaleReservationHolds(db);
  const now = new Date();
  const expiresAtUtc = new Date(now.getTime() + ttlMinutes * 60_000).toISOString();

  return runInTransaction(db, () => {
    const slot = db
      .prepare(
        `SELECT id, capacity_total, capacity_reserved, capacity_booked, is_blocked, start_time_utc
         FROM availability_slots WHERE id = ?`
      )
      .get(input.slotId) as
      | {
          id: string;
          capacity_total: number;
          capacity_reserved: number;
          capacity_booked: number;
          is_blocked: number;
          start_time_utc: string;
        }
      | undefined;

    if (!slot) {
      throw new DomainError(404, 'SLOT_NOT_FOUND', 'Selected appointment window was not found.');
    }
    if (slot.is_blocked) {
      throw new DomainError(409, 'SLOT_BLOCKED', 'Selected appointment window is blocked by staff.');
    }
    if (slot.start_time_utc <= now.toISOString()) {
      throw new DomainError(409, 'SLOT_IN_PAST', 'Selected appointment window has already passed.');
    }
    const available = slot.capacity_total - slot.capacity_reserved - slot.capacity_booked;
    if (available < input.quantity) {
      throw new DomainError(
        409,
        'SLOT_CAPACITY_EXHAUSTED',
        'Insufficient appointment capacity remaining for this window.'
      );
    }

    const holdId = uid('hold');
    db.prepare(
      `INSERT INTO reservation_holds (id, slot_id, service_id, session_token, quantity, status, expires_at_utc, created_at_utc)
       VALUES (?, ?, ?, ?, ?, 'ACTIVE', ?, ?)`
    ).run(
      holdId,
      input.slotId,
      input.serviceId,
      input.sessionToken,
      input.quantity,
      expiresAtUtc,
      now.toISOString()
    );

    db.prepare(
      `UPDATE availability_slots SET capacity_reserved = capacity_reserved + ? WHERE id = ?`
    ).run(input.quantity, input.slotId);

    return { holdId, slotId: input.slotId, expiresAtUtc, quantity: input.quantity };
  });
}

export function requestEmailVerification(
  email: string,
  db: DatabaseSync = getDb()
): { verificationId: string; expiresAtUtc: string; devPreviewCode?: string } {
  const normalized = email.trim().toLowerCase();
  const code = String(crypto.randomInt(100000, 999999));
  const verificationId = uid('ev');
  const nowIso = new Date().toISOString();
  const expiresAtUtc = new Date(Date.now() + 15 * 60_000).toISOString();

  db.prepare(
    `INSERT INTO email_verifications (id, email, code_hash, expires_at_utc, attempts, created_at_utc)
     VALUES (?, ?, ?, ?, 0, ?)`
  ).run(verificationId, normalized, sha256Hex(code), expiresAtUtc, nowIso);

  queueTransactionalEmail(db, {
    bookingId: null,
    recipientEmail: normalized,
    templateKey: 'EMAIL_VERIFICATION',
    idempotencyKey: `email_verify_${verificationId}`,
    subject: 'ProInspect Bookings — Verify your email address',
    bodyPreview: `Your 6-digit verification code is ${code}. Expires in 15 minutes.`,
    containsAccessSecrets: false,
  });

  const isEmailLive = Boolean(process.env.EMAIL_PROVIDER_API_KEY?.trim());
  return {
    verificationId,
    expiresAtUtc,
    devPreviewCode: isEmailLive ? undefined : code,
  };
}

export function confirmEmailVerification(
  email: string,
  code: string,
  db: DatabaseSync = getDb()
): { verificationId: string; verified: true } {
  const normalized = email.trim().toLowerCase();
  const nowIso = new Date().toISOString();
  const record = db
    .prepare(
      `SELECT id, code_hash, expires_at_utc, attempts, verified_at_utc
       FROM email_verifications
       WHERE email = ?
       ORDER BY created_at_utc DESC
       LIMIT 1`
    )
    .get(normalized) as
    | {
        id: string;
        code_hash: string;
        expires_at_utc: string;
        attempts: number;
        verified_at_utc: string | null;
      }
    | undefined;

  if (!record) {
    throw new DomainError(404, 'VERIFICATION_NOT_FOUND', 'Request a verification code first.');
  }
  if (record.expires_at_utc <= nowIso) {
    throw new DomainError(410, 'VERIFICATION_EXPIRED', 'Verification code has expired.');
  }
  if (record.attempts >= 5) {
    throw new DomainError(429, 'VERIFICATION_LOCKED', 'Too many failed attempts.');
  }
  if (record.code_hash !== sha256Hex(code.trim())) {
    db.prepare(`UPDATE email_verifications SET attempts = attempts + 1 WHERE id = ?`).run(record.id);
    throw new DomainError(400, 'INVALID_CODE', 'Verification code does not match.');
  }

  db.prepare(`UPDATE email_verifications SET verified_at_utc = ? WHERE id = ?`).run(nowIso, record.id);
  return { verificationId: record.id, verified: true };
}

export function queueTransactionalEmail(
  db: DatabaseSync,
  params: {
    bookingId: string | null;
    recipientEmail: string;
    templateKey: string;
    idempotencyKey: string;
    subject: string;
    bodyPreview: string;
    containsAccessSecrets: boolean;
  }
): { queued: boolean; deduplicated: boolean; emailId: string } {
  if (params.containsAccessSecrets) {
    throw new DomainError(
      500,
      'SECURITY_VIOLATION',
      'Confidential property access instructions cannot be included in transactional emails.'
    );
  }
  const existing = db
    .prepare(`SELECT id FROM email_queue WHERE idempotency_key = ?`)
    .get(params.idempotencyKey) as { id: string } | undefined;

  if (existing) {
    return { queued: false, deduplicated: true, emailId: existing.id };
  }

  const emailId = uid('eml');
  const nowIso = new Date().toISOString();
  const isLiveEmail = Boolean(process.env.EMAIL_PROVIDER_API_KEY?.trim());
  const status = isLiveEmail ? 'QUEUED' : 'SENT';

  db.prepare(
    `INSERT INTO email_queue (
      id, booking_id, recipient_email, template_key, idempotency_key,
      subject, body_preview, contains_access_secrets, status, attempts, created_at_utc, sent_at_utc
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, 1, ?, ?)`
  ).run(
    emailId,
    params.bookingId,
    params.recipientEmail,
    params.templateKey,
    params.idempotencyKey,
    params.subject,
    params.bodyPreview,
    status,
    nowIso,
    status === 'SENT' ? nowIso : null
  );

  return { queued: true, deduplicated: false, emailId };
}

export function getAuthorisedClientsForUser(userId: string, db: DatabaseSync = getDb()): ClientAccount[] {
  return db
    .prepare(
      `SELECT c.id, c.client_code as clientCode, c.legal_name as legalName,
              c.trading_name as tradingName, c.client_type as clientType,
              c.abn, c.billing_email as billingEmail,
              c.account_terms_days as accountTermsDays,
              c.account_terms_approved as accountTermsApproved,
              c.stripe_customer_id as stripeCustomerId,
              m.role as membershipRole, m.can_book as canBook,
              m.can_approve_spend as canApproveSpend
       FROM client_memberships m
       JOIN clients c ON c.id = m.client_id
       WHERE m.user_id = ? AND m.is_active = 1`
    )
    .all(userId)
    .map((r: Record<string, unknown>) => ({
      id: String(r.id),
      clientCode: String(r.clientCode),
      legalName: String(r.legalName),
      tradingName: String(r.tradingName),
      clientType: r.clientType as ClientAccount['clientType'],
      abn: String(r.abn),
      billingEmail: String(r.billingEmail),
      accountTermsDays: Number(r.accountTermsDays),
      accountTermsApproved: Boolean(r.accountTermsApproved),
      stripeCustomerId: r.stripeCustomerId ? String(r.stripeCustomerId) : null,
      membershipRole: r.membershipRole as ClientAccount['membershipRole'],
      canBook: Boolean(r.canBook),
      canApproveSpend: Boolean(r.canApproveSpend),
    }));
}

export function getClientProperties(
  userId: string,
  clientId: string,
  db: DatabaseSync = getDb()
): PropertyRecord[] {
  const membership = db
    .prepare(
      `SELECT id FROM client_memberships WHERE user_id = ? AND client_id = ? AND is_active = 1`
    )
    .get(userId, clientId);
  if (!membership) {
    throw new DomainError(
      403,
      'CLIENT_ACCESS_DENIED',
      'You are not authorised to view properties for this client account.'
    );
  }
  return db
    .prepare(
      `SELECT id, client_id as clientId, address_line_1 as addressLine1, suburb, state,
              postcode, sector, bedrooms, lot_or_unit as lotOrUnit,
              strata_plan_ref as strataPlanRef, key_reference as keyReference
       FROM properties
       WHERE client_id = ? AND is_active = 1
       ORDER BY address_line_1 ASC`
    )
    .all(clientId) as unknown as PropertyRecord[];
}

export function onboardClientProperty(
  userId: string,
  clientId: string,
  input: z.infer<typeof PropertyInputSchema>,
  accessNotes = 'Confirmed via onboarding',
  db: DatabaseSync = getDb()
): PropertyRecord {
  const membership = db
    .prepare(
      `SELECT can_book FROM client_memberships WHERE user_id = ? AND client_id = ? AND is_active = 1`
    )
    .get(userId, clientId) as { can_book: number } | undefined;
  if (!membership || !membership.can_book) {
    throw new DomainError(403, 'CLIENT_ACCESS_DENIED', 'Not authorised to onboard properties for this client.');
  }
  const propId = uid('prop');
  db.prepare(
    `INSERT INTO properties (
      id, client_id, address_line_1, suburb, state, postcode, country, sector,
      bedrooms, lot_or_unit, strata_plan_ref, access_notes_encrypted, key_reference, is_active
    ) VALUES (?, ?, ?, ?, 'WA', ?, 'AU', ?, ?, ?, ?, ?, ?, 1)`
  ).run(
    propId,
    clientId,
    input.addressLine1,
    input.suburb,
    input.postcode,
    input.sector,
    input.bedrooms ?? null,
    input.lotOrUnit ?? null,
    input.strataPlanRef ?? null,
    encryptAccessInstructions(accessNotes),
    input.keyReference ?? null
  );
  return {
    id: propId,
    clientId,
    addressLine1: input.addressLine1,
    suburb: input.suburb,
    state: 'WA',
    postcode: input.postcode,
    sector: input.sector,
    bedrooms: input.bedrooms ?? null,
    lotOrUnit: input.lotOrUnit ?? null,
    strataPlanRef: input.strataPlanRef ?? null,
    keyReference: input.keyReference ?? null,
  };
}

export function getClientSubscriptionSummary(
  clientId: string,
  db: DatabaseSync = getDb()
): ClientSubscriptionSummary | null {
  const sub = db
    .prepare(
      `SELECT cs.id, cs.client_id as clientId, sp.code as productCode, sp.name as productName,
              cs.status, cs.stripe_subscription_id as stripeSubscriptionId,
              cs.period_start_utc as periodStartUtc, cs.period_end_utc as periodEndUtc,
              cs.restrictions_json as restrictionsJson
       FROM client_subscriptions cs
       JOIN subscription_products sp ON sp.id = cs.subscription_product_id
       WHERE cs.client_id = ?
       ORDER BY CASE cs.status WHEN 'ACTIVE' THEN 0 ELSE 1 END, cs.period_end_utc DESC
       LIMIT 1`
    )
    .get(clientId) as Record<string, unknown> | undefined;

  if (!sub) return null;

  const entitlements = db
    .prepare(
      `SELECT se.id, se.service_id as serviceId, s.code as serviceCode, s.name as serviceName,
              se.allowance_total as allowanceTotal, se.allowance_used as allowanceUsed,
              se.is_excluded as isExcluded, se.overage_discount_pct as overageDiscountPct,
              se.notes
       FROM subscription_entitlements se
       JOIN services s ON s.id = se.service_id
       WHERE se.client_subscription_id = ?`
    )
    .all(String(sub.id))
    .map((e: Record<string, unknown>): SubscriptionEntitlement => ({
      id: String(e.id),
      serviceId: String(e.serviceId),
      serviceCode: String(e.serviceCode),
      serviceName: String(e.serviceName),
      allowanceTotal: Number(e.allowanceTotal),
      allowanceUsed: Number(e.allowanceUsed),
      allowanceRemaining: Math.max(0, Number(e.allowanceTotal) - Number(e.allowanceUsed)),
      isExcluded: Boolean(e.isExcluded),
      overageDiscountPct: Number(e.overageDiscountPct),
      notes: e.notes ? String(e.notes) : null,
    }));

  return {
    id: String(sub.id),
    clientId: String(sub.clientId),
    productCode: String(sub.productCode),
    productName: String(sub.productName),
    status: sub.status as ClientSubscriptionSummary['status'],
    stripeSubscriptionId: sub.stripeSubscriptionId ? String(sub.stripeSubscriptionId) : null,
    periodStartUtc: String(sub.periodStartUtc),
    periodEndUtc: String(sub.periodEndUtc),
    restrictions: JSON.parse(String(sub.restrictionsJson || '[]')),
    entitlements,
  };
}

export function evaluateSubscriptionEligibility(
  db: DatabaseSync,
  clientId: string,
  serviceId: string,
  sector: SectorType
): {
  eligibleForIncluded: boolean;
  entitlementId: string | null;
  reason: string;
  subscriptionStatus: string | null;
} {
  const sub = getClientSubscriptionSummary(clientId, db);
  if (!sub) {
    return {
      eligibleForIncluded: false,
      entitlementId: null,
      reason: 'No subscription record found for client.',
      subscriptionStatus: null,
    };
  }
  const nowIso = new Date().toISOString();
  if (sub.status !== 'ACTIVE') {
    return {
      eligibleForIncluded: false,
      entitlementId: null,
      reason: `Subscription status is ${sub.status}; included entitlements are unavailable.`,
      subscriptionStatus: sub.status,
    };
  }
  if (sub.periodEndUtc <= nowIso) {
    return {
      eligibleForIncluded: false,
      entitlementId: null,
      reason: 'Subscription period has expired.',
      subscriptionStatus: 'EXPIRED',
    };
  }
  if (sector !== 'RESIDENTIAL') {
    return {
      eligibleForIncluded: false,
      entitlementId: null,
      reason: 'Residential Portfolio Care excludes commercial and strata common-property services.',
      subscriptionStatus: sub.status,
    };
  }
  const ent = sub.entitlements.find((e) => e.serviceId === serviceId);
  if (!ent || ent.isExcluded) {
    return {
      eligibleForIncluded: false,
      entitlementId: null,
      reason: ent?.notes || 'Service is not included in this subscription plan.',
      subscriptionStatus: sub.status,
    };
  }
  if (ent.allowanceRemaining <= 0) {
    return {
      eligibleForIncluded: false,
      entitlementId: ent.id,
      reason: 'Annual included allowance for this service has been exhausted.',
      subscriptionStatus: sub.status,
    };
  }
  return {
    eligibleForIncluded: true,
    entitlementId: ent.id,
    reason: `Included under ${sub.productName} (${ent.allowanceRemaining} of ${ent.allowanceTotal} remaining).`,
    subscriptionStatus: sub.status,
  };
}

function recordBookingHistory(
  db: DatabaseSync,
  bookingId: string,
  actorType: string,
  actorId: string,
  eventType: string,
  fromState: string | null,
  toState: string | null,
  details: Record<string, unknown>
): void {
  db.prepare(
    `INSERT INTO booking_history (
      id, booking_id, actor_type, actor_id, event_type, from_state, to_state, details_json, created_at_utc
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    uid('bh'),
    bookingId,
    actorType,
    actorId,
    eventType,
    fromState,
    toState,
    JSON.stringify(details),
    new Date().toISOString()
  );
}

function recordAuditLog(
  db: DatabaseSync,
  actorType: string,
  actorId: string,
  action: string,
  resourceType: string,
  resourceId: string,
  metadata: Record<string, unknown>
): void {
  db.prepare(
    `INSERT INTO audit_logs (id, actor_type, actor_id, action, resource_type, resource_id, metadata_json, created_at_utc)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    uid('aud'),
    actorType,
    actorId,
    action,
    resourceType,
    resourceId,
    JSON.stringify(metadata),
    new Date().toISOString()
  );
}

export function createCanonicalWorkOrderForBooking(db: DatabaseSync, bookingId: string): string {
  const existing = db
    .prepare(`SELECT work_order_number FROM work_orders WHERE booking_id = ?`)
    .get(bookingId) as { work_order_number: string } | undefined;

  if (existing) {
    return existing.work_order_number;
  }

  const row = db
    .prepare(
      `SELECT b.id, b.booking_reference, b.client_id, b.property_id, b.service_id,
              b.assigned_staff_id, b.scheduled_start_utc, b.scheduled_end_utc,
              s.name as service_name, s.deliverables_json,
              p.address_line_1, p.suburb, p.postcode, p.key_reference
       FROM bookings b
       JOIN services s ON s.id = b.service_id
       JOIN properties p ON p.id = b.property_id
       WHERE b.id = ?`
    )
    .get(bookingId) as Record<string, unknown> | undefined;

  if (!row) {
    throw new DomainError(404, 'BOOKING_NOT_FOUND', 'Booking not found for Work Order creation.');
  }

  const woId = uid('wo');
  const woNumber = `WO-WA-${crypto.randomInt(100000, 999999)}`;
  const nowIso = new Date().toISOString();
  const deliverables = JSON.parse(String(row.deliverables_json || '[]')) as string[];
  const assignedStaff = row.assigned_staff_id ? String(row.assigned_staff_id) : 'usr_staff_1';

  db.prepare(
    `INSERT INTO work_orders (
      id, work_order_number, booking_id, client_id, property_id, service_id,
      assigned_staff_id, status, scope_summary, access_summary_redacted,
      reporting_requirements, scheduled_start_utc, scheduled_end_utc, created_at_utc, updated_at_utc
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    woId,
    woNumber,
    bookingId,
    row.client_id ? String(row.client_id) : null,
    String(row.property_id),
    String(row.service_id),
    assignedStaff,
    row.assigned_staff_id ? 'ASSIGNED' : 'OPEN',
    `${row.service_name} — ${row.address_line_1}, ${row.suburb} WA ${row.postcode}`,
    row.key_reference
      ? `Key ref ${row.key_reference} (encrypted access notes stored in Staff Portal)`
      : 'Encrypted customer access notes stored in ProInspect Staff Portal',
    deliverables.join('; '),
    row.scheduled_start_utc ? String(row.scheduled_start_utc) : null,
    row.scheduled_end_utc ? String(row.scheduled_end_utc) : null,
    nowIso,
    nowIso
  );

  db.prepare(
    `UPDATE bookings SET work_order_status = ?, assigned_staff_id = ?, updated_at_utc = ? WHERE id = ?`
  ).run(row.assigned_staff_id ? 'ASSIGNED' : 'OPEN', assignedStaff, nowIso, bookingId);

  return woNumber;
}

export async function createBookingOrder(params: {
  input: z.infer<typeof CreateBookingSchema>;
  actorUser: { id: string; email: string; role: UserRole } | null;
  appOrigin: string;
  db?: DatabaseSync;
}): Promise<{
  deduplicated: boolean;
  booking: BookingSummary;
  checkoutUrl: string | null;
  stripeSessionId: string | null;
  guestManagementToken: string | null;
  quotationId: string | null;
}> {
  const db = params.db || getDb();
  const { input, actorUser } = params;
  const stripeMode = resolveConfiguredStripeMode();

  // 1. Idempotency check
  const existingOrder = db
    .prepare(`SELECT id, stripe_checkout_session_id FROM service_orders WHERE idempotency_key = ?`)
    .get(input.idempotencyKey) as
    | { id: string; stripe_checkout_session_id: string | null }
    | undefined;

  if (existingOrder) {
    const existingBooking = db
      .prepare(`SELECT id FROM bookings WHERE service_order_id = ? LIMIT 1`)
      .get(existingOrder.id) as { id: string } | undefined;
    if (existingBooking) {
      return {
        deduplicated: true,
        booking: getBookingSummaryById(existingBooking.id, db),
        checkoutUrl: null,
        stripeSessionId: existingOrder.stripe_checkout_session_id,
        guestManagementToken: null,
        quotationId: null,
      };
    }
  }

  expireStaleReservationHolds(db);

  // 2. Service & Sector verification
  const serviceRow = db
    .prepare(`SELECT * FROM services WHERE id = ? AND is_active = 1`)
    .get(input.serviceId) as Record<string, unknown> | undefined;
  if (!serviceRow) {
    throw new DomainError(404, 'SERVICE_NOT_FOUND', 'Selected ProInspect service is unavailable.');
  }
  const eligibleSectors = JSON.parse(String(serviceRow.eligible_sectors_json)) as SectorType[];
  if (!eligibleSectors.includes(input.sector)) {
    throw new DomainError(
      422,
      'SECTOR_NOT_ELIGIBLE',
      `Service ${serviceRow.name} is not eligible for the ${input.sector} sector.`
    );
  }

  // 3. Pathway-specific authorization checks
  let authorisingClientId: string | null = null;
  let legalPayerClientId: string | null = null;
  let clientStripeCustomerId: string | null = null;
  let accountTermsApproved = false;
  let entitlementAppliedId: string | null = null;
  let pricingAuthorityType: 'APPROVED_PRICE' | 'ACCEPTED_QUOTE' | 'SUBSCRIPTION' | 'AGENCY_AGREEMENT' =
    'APPROVED_PRICE';
  let pricingAuthorityId = '';
  let subtotalCents = 0;
  let gstCents = 0;
  let totalCents = 0;

  let guestEmailIsVerified = input.pathway !== 'GUEST';
  if (input.pathway === 'GUEST') {
    if (input.emailVerificationId) {
      const verRow = db
        .prepare(`SELECT email, verified_at_utc FROM email_verifications WHERE id = ?`)
        .get(input.emailVerificationId) as
        | { email: string; verified_at_utc: string | null }
        | undefined;
      if (!verRow || !verRow.verified_at_utc || verRow.email !== input.customerEmail.trim().toLowerCase()) {
        throw new DomainError(
          403,
          'EMAIL_NOT_VERIFIED',
          'Email verification does not match or has not been completed.'
        );
      }
      guestEmailIsVerified = true;
    }
  } else {
    if (!actorUser) {
      throw new DomainError(401, 'AUTH_REQUIRED', 'Sign in through ProInspect Identity to continue.');
    }
    if (!input.clientId) {
      throw new DomainError(400, 'CLIENT_REQUIRED', 'Select an authorised client account.');
    }
    const membership = db
      .prepare(
        `SELECT m.can_book, c.account_terms_approved, c.stripe_customer_id
         FROM client_memberships m
         JOIN clients c ON c.id = m.client_id
         WHERE m.user_id = ? AND m.client_id = ? AND m.is_active = 1`
      )
      .get(actorUser.id, input.clientId) as
      | { can_book: number; account_terms_approved: number; stripe_customer_id: string | null }
      | undefined;
    if (!membership || !membership.can_book) {
      throw new DomainError(
        403,
        'CLIENT_ACCESS_DENIED',
        'You do not have permission to book on behalf of this client.'
      );
    }
    authorisingClientId = input.clientId;
    legalPayerClientId = input.legalPayerClientId || input.clientId;

    // Verify legal payer belongs to same client group if different
    if (legalPayerClientId !== authorisingClientId) {
      const payerMem = db
        .prepare(
          `SELECT c.account_terms_approved, c.stripe_customer_id
           FROM client_memberships m
           JOIN clients c ON c.id = m.client_id
           WHERE m.user_id = ? AND m.client_id = ? AND m.is_active = 1`
        )
        .get(actorUser.id, legalPayerClientId) as
        | { account_terms_approved: number; stripe_customer_id: string | null }
        | undefined;
      if (!payerMem) {
        throw new DomainError(
          403,
          'PAYER_ACCESS_DENIED',
          'You are not authorised to bill the selected legal payer account.'
        );
      }
      accountTermsApproved = Boolean(payerMem.account_terms_approved);
      clientStripeCustomerId = payerMem.stripe_customer_id;
    } else {
      accountTermsApproved = Boolean(membership.account_terms_approved);
      clientStripeCustomerId = membership.stripe_customer_id;
    }
  }

  // 4. Property ownership check or creation
  let propertyId = input.property.propertyId || null;
  if (propertyId) {
    const propRow = db
      .prepare(`SELECT id, client_id FROM properties WHERE id = ? AND is_active = 1`)
      .get(propertyId) as { id: string; client_id: string | null } | undefined;
    if (!propRow) {
      throw new DomainError(404, 'PROPERTY_NOT_FOUND', 'Selected property record was not found.');
    }
    if (authorisingClientId && propRow.client_id !== authorisingClientId) {
      throw new DomainError(
        403,
        'PROPERTY_ACCESS_DENIED',
        'Selected property does not belong to your authorised client portfolio.'
      );
    }
  } else {
    propertyId = uid('prop');
    db.prepare(
      `INSERT INTO properties (
        id, client_id, address_line_1, suburb, state, postcode, country, sector,
        bedrooms, lot_or_unit, strata_plan_ref, access_notes_encrypted, key_reference, is_active
      ) VALUES (?, ?, ?, ?, 'WA', ?, 'AU', ?, ?, ?, ?, ?, ?, 1)`
    ).run(
      propertyId,
      authorisingClientId,
      input.property.addressLine1,
      input.property.suburb,
      input.property.postcode,
      input.sector,
      input.property.bedrooms ?? null,
      input.property.lotOrUnit ?? null,
      input.property.strataPlanRef ?? null,
      encryptAccessInstructions(input.accessInstructions),
      input.property.keyReference ?? null
    );
  }

  // 5. Pricing / Quotation / Entitlement calculation on SERVER
  const isQuoteFlow =
    Boolean(serviceRow.requires_quote) && !input.acceptedQuoteId;

  if (input.acceptedQuoteId) {
    const quote = db
      .prepare(
        `SELECT id, status, amount_cents, gst_cents, total_cents, valid_until_utc
         FROM quotations WHERE id = ?`
      )
      .get(input.acceptedQuoteId) as
      | {
          id: string;
          status: string;
          amount_cents: number;
          gst_cents: number;
          total_cents: number;
          valid_until_utc: string;
        }
      | undefined;
    if (!quote || quote.status !== 'ACCEPTED') {
      throw new DomainError(422, 'QUOTE_NOT_ACCEPTED', 'Accepted quotation is required.');
    }
    if (quote.valid_until_utc && quote.valid_until_utc <= new Date().toISOString()) {
      throw new DomainError(410, 'QUOTE_EXPIRED', 'Accepted quotation has expired.');
    }
    pricingAuthorityType = 'ACCEPTED_QUOTE';
    pricingAuthorityId = quote.id;
    subtotalCents = quote.amount_cents;
    gstCents = quote.gst_cents;
    totalCents = quote.total_cents;
  } else if (!isQuoteFlow) {
    if (input.pathway === 'SUBSCRIPTION' && authorisingClientId) {
      const eligibility = evaluateSubscriptionEligibility(
        db,
        authorisingClientId,
        input.serviceId,
        input.sector
      );
      if (eligibility.eligibleForIncluded && eligibility.entitlementId) {
        entitlementAppliedId = eligibility.entitlementId;
        pricingAuthorityType = 'SUBSCRIPTION';
        pricingAuthorityId = eligibility.entitlementId;
        subtotalCents = 0;
        gstCents = 0;
        totalCents = 0;
      } else if (input.paymentMethodChoice === 'SUBSCRIPTION_ENTITLEMENT') {
        throw new DomainError(
          422,
          'SUBSCRIPTION_INELIGIBLE',
          eligibility.reason
        );
      }
    }

    if (!entitlementAppliedId) {
      const tier = input.pathway === 'AGENCY' ? 'AGENCY_CONTRACT' : 'STANDARD';
      const price = resolveApprovedServicePrice(db, input.serviceId, input.sector, tier);
      pricingAuthorityType =
        price.pricingTier === 'AGENCY_CONTRACT' ? 'AGENCY_AGREEMENT' : 'APPROVED_PRICE';
      pricingAuthorityId = price.id;
      subtotalCents = price.baseAmountCents * input.quantity;
      gstCents = price.gstAmountCents * input.quantity;
      totalCents = price.totalAmountCents * input.quantity;
    }
  }

  // 6. Payment method & Scheduling verification
  let paymentMethodType:
    | 'STRIPE_CHECKOUT'
    | 'SUBSCRIPTION_ENTITLEMENT'
    | 'ACCOUNT_TERMS'
    | 'QUOTATION_PENDING' = 'STRIPE_CHECKOUT';

  if (isQuoteFlow) {
    paymentMethodType = 'QUOTATION_PENDING';
  } else if (entitlementAppliedId) {
    paymentMethodType = 'SUBSCRIPTION_ENTITLEMENT';
  } else if (
    input.pathway === 'AGENCY' &&
    input.paymentMethodChoice === 'ACCOUNT_TERMS' &&
    accountTermsApproved
  ) {
    paymentMethodType = 'ACCOUNT_TERMS';
  } else {
    paymentMethodType = 'STRIPE_CHECKOUT';
  }

  const nowIso = new Date().toISOString();
  const orderId = uid('ord');
  const orderNumber = `SO-WA-${crypto.randomInt(100000, 999999)}`;
  const bookingId = uid('bkg');
  const bookingReference = `PI-WA-${crypto.randomInt(10000000, 99999999)}`;

  let guestRawToken: string | null = null;
  let quotationId: string | null = null;
  let slotInfo: {
    id: string;
    start_time_utc: string;
    end_time_utc: string;
    assigned_staff_id: string | null;
  } | null = null;

  // Transactional creation of order + booking + hold verification
  runInTransaction(db, () => {
    if (!isQuoteFlow) {
      if (!input.slotId && !input.holdId) {
        throw new DomainError(
          400,
          'SLOT_REQUIRED',
          'Please select an available Perth appointment window.'
        );
      }

      if (input.holdId) {
        const hold = db
          .prepare(
            `SELECT id, slot_id, status, expires_at_utc, quantity FROM reservation_holds WHERE id = ?`
          )
          .get(input.holdId) as
          | { id: string; slot_id: string; status: string; expires_at_utc: string; quantity: number }
          | undefined;
        if (!hold || hold.status !== 'ACTIVE' || hold.expires_at_utc <= nowIso) {
          throw new DomainError(
            409,
            'HOLD_EXPIRED',
            'Your temporary appointment hold has expired. Please re-select an available slot.'
          );
        }
        slotInfo = db
          .prepare(
            `SELECT id, start_time_utc, end_time_utc, assigned_staff_id
             FROM availability_slots WHERE id = ?`
          )
          .get(hold.slot_id) as typeof slotInfo;
      } else if (input.slotId) {
        const slot = db
          .prepare(
            `SELECT id, start_time_utc, end_time_utc, assigned_staff_id,
                    capacity_total, capacity_reserved, capacity_booked, is_blocked
             FROM availability_slots WHERE id = ?`
          )
          .get(input.slotId) as
          | {
              id: string;
              start_time_utc: string;
              end_time_utc: string;
              assigned_staff_id: string | null;
              capacity_total: number;
              capacity_reserved: number;
              capacity_booked: number;
              is_blocked: number;
            }
          | undefined;

        if (!slot || slot.is_blocked) {
          throw new DomainError(409, 'SLOT_UNAVAILABLE', 'Selected appointment slot is unavailable.');
        }
        const avail = slot.capacity_total - slot.capacity_reserved - slot.capacity_booked;
        if (avail < input.quantity) {
          throw new DomainError(
            409,
            'SLOT_CAPACITY_EXHAUSTED',
            'Selected appointment slot is now fully booked.'
          );
        }
        slotInfo = slot;
      }
    }

    db.prepare(
      `INSERT INTO service_orders (
        id, order_number, pathway, ordering_user_id, authorising_client_id, legal_payer_client_id,
        invoice_recipient_name, invoice_recipient_email, payment_method_type, currency,
        subtotal_cents, gst_cents, total_cents, pricing_authority_type, pricing_authority_id,
        stripe_mode, idempotency_key, created_at_utc
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'AUD', ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      orderId,
      orderNumber,
      input.pathway,
      actorUser?.id || null,
      authorisingClientId,
      legalPayerClientId,
      input.invoiceRecipientName || input.customerName,
      input.invoiceRecipientEmail || input.customerEmail,
      paymentMethodType,
      subtotalCents,
      gstCents,
      totalCents,
      pricingAuthorityType,
      pricingAuthorityId || 'QUOTE_PENDING',
      stripeMode,
      input.idempotencyKey,
      nowIso
    );

    db.prepare(
      `INSERT INTO service_order_lines (
        id, service_order_id, service_id, property_id, quantity,
        unit_amount_cents, gst_amount_cents, total_amount_cents, entitlement_applied_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      uid('sol'),
      orderId,
      input.serviceId,
      propertyId,
      input.quantity,
      Math.round(subtotalCents / input.quantity),
      Math.round(gstCents / input.quantity),
      Math.round(totalCents / input.quantity),
      entitlementAppliedId
    );

    const immediateConfirm =
      paymentMethodType === 'SUBSCRIPTION_ENTITLEMENT' || paymentMethodType === 'ACCOUNT_TERMS';

    const bookingStatus = isQuoteFlow
      ? 'AWAITING_QUOTE'
      : immediateConfirm
      ? 'SCHEDULED'
      : 'AWAITING_PAYMENT';

    const paymentStatus = isQuoteFlow
      ? 'UNPAID'
      : paymentMethodType === 'SUBSCRIPTION_ENTITLEMENT'
      ? 'INCLUDED_IN_SUBSCRIPTION'
      : paymentMethodType === 'ACCOUNT_TERMS'
      ? 'ACCOUNT_TERMS'
      : 'PENDING';

    const schedulingStatus = isQuoteFlow
      ? 'UNSCHEDULED'
      : immediateConfirm
      ? 'SCHEDULED'
      : 'HELD';

    db.prepare(
      `INSERT INTO bookings (
        id, booking_reference, service_order_id, service_id, property_id, client_id,
        pathway, sector, customer_name, customer_email, customer_phone,
        authority_to_arrange, statutory_notice_acknowledged, terms_version, terms_accepted_at_utc,
        privacy_version, privacy_accepted_at_utc, marketing_opt_in,
        access_instructions_encrypted, service_answers_json, booking_status, payment_status,
        scheduling_status, work_order_status, slot_id, scheduled_start_utc, scheduled_end_utc,
        assigned_staff_id, email_verified, recurring_frequency, created_at_utc, updated_at_utc
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'NOT_CREATED', ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      bookingId,
      bookingReference,
      orderId,
      input.serviceId,
      propertyId,
      authorisingClientId,
      input.pathway,
      input.sector,
      input.customerName,
      input.customerEmail.trim().toLowerCase(),
      input.customerPhone,
      input.authorityToArrange,
      input.termsVersion,
      nowIso,
      input.privacyVersion,
      nowIso,
      input.marketingOptIn ? 1 : 0,
      encryptAccessInstructions(input.accessInstructions),
      JSON.stringify(input.serviceAnswers),
      bookingStatus,
      paymentStatus,
      schedulingStatus,
      slotInfo ? slotInfo.id : null,
      slotInfo ? slotInfo.start_time_utc : null,
      slotInfo ? slotInfo.end_time_utc : null,
      slotInfo ? slotInfo.assigned_staff_id : null,
      guestEmailIsVerified ? 1 : 0,
      input.recurringFrequency,
      nowIso,
      nowIso
    );

    if (input.pathway === 'GUEST') {
      guestRawToken = generateSecureToken(24);
      db.prepare(
        `INSERT INTO guest_access_tokens (id, booking_id, token_hash, expires_at_utc, created_at_utc)
         VALUES (?, ?, ?, ?, ?)`
      ).run(
        uid('gat'),
        bookingId,
        sha256Hex(guestRawToken),
        new Date(Date.now() + 30 * 86400_000).toISOString(),
        nowIso
      );
    }

    if (isQuoteFlow) {
      quotationId = uid('quo');
      const quoteNum = `QT-WA-${crypto.randomInt(100000, 999999)}`;
      db.prepare(
        `INSERT INTO quotations (
          id, quote_number, booking_id, service_id, property_id, client_id,
          customer_name, customer_email, scope_notes, version, status, created_at_utc
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'REQUESTED', ?)`
      ).run(
        quotationId,
        quoteNum,
        bookingId,
        input.serviceId,
        propertyId,
        authorisingClientId,
        input.customerName,
        input.customerEmail.trim().toLowerCase(),
        JSON.stringify(input.serviceAnswers),
        nowIso
      );
    } else if (immediateConfirm && slotInfo) {
      if (input.holdId) {
        db.prepare(`UPDATE reservation_holds SET status = 'CONVERTED' WHERE id = ?`).run(input.holdId);
        db.prepare(
          `UPDATE availability_slots
           SET capacity_reserved = MAX(0, capacity_reserved - ?), capacity_booked = capacity_booked + ?
           WHERE id = ?`
        ).run(input.quantity, input.quantity, slotInfo.id);
      } else {
        db.prepare(
          `UPDATE availability_slots SET capacity_booked = capacity_booked + ? WHERE id = ?`
        ).run(input.quantity, slotInfo.id);
      }

      if (entitlementAppliedId) {
        db.prepare(
          `UPDATE subscription_entitlements SET allowance_used = allowance_used + 1 WHERE id = ?`
        ).run(entitlementAppliedId);
      }

      if (paymentMethodType === 'ACCOUNT_TERMS') {
        db.prepare(
          `INSERT INTO invoices (
            id, invoice_number, service_order_id, booking_id, legal_payer_client_id,
            recipient_name, recipient_email, status, subtotal_cents, gst_cents, total_cents,
            due_at_utc, created_at_utc
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 'ISSUED', ?, ?, ?, ?, ?)`
        ).run(
          uid('inv'),
          `INV-WA-${crypto.randomInt(100000, 999999)}`,
          orderId,
          bookingId,
          legalPayerClientId,
          input.invoiceRecipientName || input.customerName,
          input.invoiceRecipientEmail || input.customerEmail,
          subtotalCents,
          gstCents,
          totalCents,
          new Date(Date.now() + 14 * 86400_000).toISOString(),
          nowIso
        );
      }

      createCanonicalWorkOrderForBooking(db, bookingId);
    } else if (!immediateConfirm && slotInfo && !input.holdId) {
      // Create a 15-minute checkout hold automatically if client submitted a direct slotId
      const holdId = uid('hold');
      db.prepare(
        `INSERT INTO reservation_holds (id, slot_id, service_id, session_token, quantity, status, expires_at_utc, created_at_utc)
         VALUES (?, ?, ?, ?, ?, 'ACTIVE', ?, ?)`
      ).run(
        holdId,
        slotInfo.id,
        input.serviceId,
        orderId,
        input.quantity,
        new Date(Date.now() + 15 * 60_000).toISOString(),
        nowIso
      );
      db.prepare(
        `UPDATE availability_slots SET capacity_reserved = capacity_reserved + ? WHERE id = ?`
      ).run(input.quantity, slotInfo.id);
    }

    recordBookingHistory(
      db,
      bookingId,
      actorUser ? actorUser.role : 'GUEST',
      actorUser?.id || input.customerEmail,
      'BOOKING_CREATED',
      null,
      bookingStatus,
      { pathway: input.pathway, paymentMethodType, totalCents }
    );
    recordAuditLog(db, actorUser ? actorUser.role : 'GUEST', actorUser?.id || input.customerEmail, 'CREATE_BOOKING', 'BOOKING', bookingId, {
      bookingReference,
      orderNumber,
      pathway: input.pathway,
    });
  });

  // Post-commit external integrations (Stripe Checkout, Calendar Sync, Email)
  let checkoutUrl: string | null = null;
  let stripeSessionId: string | null = null;

  if (paymentMethodType === 'STRIPE_CHECKOUT') {
    const checkout = await createCheckoutSessionViaAdapter({
      orderId,
      orderNumber,
      bookingReference,
      serviceName: String(serviceRow.name),
      propertyAddress: `${input.property.addressLine1}, ${input.property.suburb} WA ${input.property.postcode}`,
      customerEmail: input.customerEmail.trim().toLowerCase(),
      stripeCustomerId: clientStripeCustomerId,
      totalCents,
      currency: 'AUD',
      appOrigin: params.appOrigin,
      idempotencyKey: input.idempotencyKey,
    });

    stripeSessionId = checkout.sessionId;
    checkoutUrl = checkout.checkoutUrl;

    db.prepare(`UPDATE service_orders SET stripe_checkout_session_id = ? WHERE id = ?`).run(
      checkout.sessionId,
      orderId
    );
    db.prepare(
      `INSERT INTO payments (
        id, service_order_id, booking_id, provider, stripe_checkout_session_id,
        stripe_mode, amount_cents, refunded_cents, currency, status, created_at_utc, updated_at_utc
      ) VALUES (?, ?, ?, 'STRIPE', ?, ?, ?, 0, 'AUD', 'PENDING', ?, ?)`
    ).run(uid('pay'), orderId, bookingId, checkout.sessionId, checkout.mode, totalCents, nowIso, nowIso);
  } else if (
    (paymentMethodType === 'SUBSCRIPTION_ENTITLEMENT' || paymentMethodType === 'ACCOUNT_TERMS') &&
    slotInfo
  ) {
    const cal = await syncCalendarEventViaAdapter({
      action: 'CREATE',
      bookingReference,
      serviceName: String(serviceRow.name),
      propertyAddress: `${input.property.addressLine1}, ${input.property.suburb} WA ${input.property.postcode}`,
      startUtc: (slotInfo as { start_time_utc: string }).start_time_utc,
      endUtc: (slotInfo as { end_time_utc: string }).end_time_utc,
    });
    db.prepare(
      `UPDATE bookings SET google_calendar_event_id = ?, calendar_sync_status = ? WHERE id = ?`
    ).run(cal.eventId, cal.status, bookingId);
    db.prepare(
      `INSERT INTO integration_events (id, provider, event_type, reference_id, status, detail, created_at_utc)
       VALUES (?, 'GOOGLE_CALENDAR', 'EVENT_CREATE', ?, ?, ?, ?)`
    ).run(uid('ie'), bookingReference, cal.status, cal.detail, nowIso);

    queueTransactionalEmail(db, {
      bookingId,
      recipientEmail: input.customerEmail.trim().toLowerCase(),
      templateKey: 'BOOKING_CONFIRMED',
      idempotencyKey: `booking_confirmed_${bookingId}`,
      subject: `ProInspect Booking Confirmed — ${bookingReference}`,
      bodyPreview: `Your ${serviceRow.name} at ${input.property.addressLine1}, ${input.property.suburb} is scheduled for ${formatPerthTimeRange(
        (slotInfo as { start_time_utc: string }).start_time_utc,
        (slotInfo as { end_time_utc: string }).end_time_utc
      )}. ${redactAccessForEmail(input.accessInstructions)}`,
      containsAccessSecrets: false,
    });
  } else if (isQuoteFlow) {
    queueTransactionalEmail(db, {
      bookingId,
      recipientEmail: input.customerEmail.trim().toLowerCase(),
      templateKey: 'QUOTE_REQUESTED',
      idempotencyKey: `quote_requested_${bookingId}`,
      subject: `ProInspect Quotation Request Received — ${bookingReference}`,
      bodyPreview: `We have received your quotation request for ${serviceRow.name}. This is not a confirmed appointment until a quotation is issued and accepted.`,
      containsAccessSecrets: false,
    });
  }

  return {
    deduplicated: false,
    booking: getBookingSummaryById(bookingId, db),
    checkoutUrl,
    stripeSessionId,
    guestManagementToken: guestRawToken,
    quotationId,
  };
}

export async function handleStripeWebhookEvent(params: {
  rawBody: Buffer | string;
  signatureHeader: string | undefined;
  db?: DatabaseSync;
}): Promise<{
  received: true;
  deduplicated: boolean;
  eventId: string;
  eventType: string;
  outcome: string;
}> {
  const db = params.db || getDb();
  const configuredMode = resolveConfiguredStripeMode();
  const stripe = getStripeClient();
  const webhookSecret = getStripeWebhookSecret();

  if (!params.signatureHeader) {
    throw new DomainError(400, 'MISSING_STRIPE_SIGNATURE', 'Missing Stripe-Signature header.');
  }

  let event: {
    id: string;
    type: string;
    livemode?: boolean;
    data: { object: Record<string, unknown> };
  };

  if (stripe && process.env.STRIPE_WEBHOOK_SECRET?.trim()) {
    event = stripe.webhooks.constructEvent(
      params.rawBody,
      params.signatureHeader,
      webhookSecret
    ) as unknown as typeof event;
  } else {
    const valid = verifyTestStripeWebhookSignature(
      params.rawBody,
      params.signatureHeader,
      webhookSecret
    );
    if (!valid) {
      throw new DomainError(400, 'INVALID_STRIPE_SIGNATURE', 'Invalid Stripe webhook signature.');
    }
    const str = Buffer.isBuffer(params.rawBody) ? params.rawBody.toString('utf8') : params.rawBody;
    event = JSON.parse(str);
  }

  // Strictly block mixing live and test records
  const eventIsLive = Boolean(event.livemode);
  if (configuredMode === 'test' && eventIsLive) {
    throw new DomainError(
      400,
      'STRIPE_MODE_MISMATCH',
      'Live-mode Stripe webhook cannot be processed in test-mode environment.'
    );
  }
  if (configuredMode === 'live' && !eventIsLive) {
    throw new DomainError(
      400,
      'STRIPE_MODE_MISMATCH',
      'Test-mode Stripe webhook cannot be processed in live-mode environment.'
    );
  }

  // Deduplicate provider event ID
  const existing = db
    .prepare(`SELECT provider_event_id FROM stripe_events WHERE provider_event_id = ?`)
    .get(event.id) as { provider_event_id: string } | undefined;

  if (existing) {
    return {
      received: true,
      deduplicated: true,
      eventId: event.id,
      eventType: event.type,
      outcome: 'ALREADY_PROCESSED',
    };
  }

  const nowIso = new Date().toISOString();
  const obj = event.data.object;
  let outcome = 'IGNORED';

  try {
    if (
      event.type === 'checkout.session.completed' ||
      event.type === 'checkout.session.async_payment_succeeded'
    ) {
      const sessionId = String(obj.id || '');
      const paymentIntentId = obj.payment_intent ? String(obj.payment_intent) : `pi_test_${sessionId}`;
      const paymentStatusStripe = String(obj.payment_status || 'paid');

      if (paymentStatusStripe !== 'paid') {
        outcome = 'AWAITING_SETTLEMENT';
      } else {
        const order = db
          .prepare(
            `SELECT id, stripe_mode, subtotal_cents, gst_cents, total_cents,
                    legal_payer_client_id, invoice_recipient_name, invoice_recipient_email
             FROM service_orders WHERE stripe_checkout_session_id = ?`
          )
          .get(sessionId) as Record<string, unknown> | undefined;

        if (!order) {
          outcome = 'ORDER_NOT_FOUND';
        } else {
          if (String(order.stripe_mode) !== configuredMode) {
            throw new DomainError(
              400,
              'STRIPE_MODE_MISMATCH',
              'Order stripe_mode does not match environment mode.'
            );
          }

          const booking = db
            .prepare(
              `SELECT b.*, s.name as service_name, p.address_line_1, p.suburb, p.postcode
               FROM bookings b
               JOIN services s ON s.id = b.service_id
               JOIN properties p ON p.id = b.property_id
               WHERE b.service_order_id = ?`
            )
            .get(String(order.id)) as Record<string, unknown>;

          runInTransaction(db, () => {
            db.prepare(
              `UPDATE service_orders SET stripe_payment_intent_id = ? WHERE id = ?`
            ).run(paymentIntentId, String(order.id));

            db.prepare(
              `UPDATE payments
               SET status = 'SUCCEEDED', stripe_payment_intent_id = ?, updated_at_utc = ?
               WHERE service_order_id = ?`
            ).run(paymentIntentId, nowIso, String(order.id));

            // Revalidate hold or slot capacity safely
            const hold = db
              .prepare(
                `SELECT id, slot_id, status, expires_at_utc, quantity
                 FROM reservation_holds
                 WHERE session_token = ? OR (slot_id = ? AND status = 'ACTIVE')
                 ORDER BY created_at_utc DESC LIMIT 1`
              )
              .get(String(order.id), String(booking.slot_id || '')) as
              | { id: string; slot_id: string; status: string; expires_at_utc: string; quantity: number }
              | undefined;

            const slotId = String(booking.slot_id || hold?.slot_id || '');
            const slot = slotId
              ? (db
                  .prepare(
                    `SELECT id, capacity_total, capacity_reserved, capacity_booked, is_blocked
                     FROM availability_slots WHERE id = ?`
                  )
                  .get(slotId) as
                  | {
                      id: string;
                      capacity_total: number;
                      capacity_reserved: number;
                      capacity_booked: number;
                      is_blocked: number;
                    }
                  | undefined)
              : undefined;

            const holdIsActive = Boolean(hold && hold.status === 'ACTIVE' && hold.expires_at_utc > nowIso);
            const slotHasSpace = Boolean(
              slot && !slot.is_blocked && slot.capacity_booked < slot.capacity_total
            );

            if (holdIsActive && slot) {
              db.prepare(`UPDATE reservation_holds SET status = 'CONVERTED' WHERE id = ?`).run(hold!.id);
              db.prepare(
                `UPDATE availability_slots
                 SET capacity_reserved = MAX(0, capacity_reserved - 1), capacity_booked = capacity_booked + 1
                 WHERE id = ?`
              ).run(slot.id);
            } else if (slotHasSpace && slot) {
              // Hold expired, but slot still has free capacity — safely claim it!
              if (hold && hold.status === 'ACTIVE') {
                db.prepare(`UPDATE reservation_holds SET status = 'CONVERTED' WHERE id = ?`).run(hold.id);
              }
              db.prepare(
                `UPDATE availability_slots SET capacity_booked = capacity_booked + 1 WHERE id = ?`
              ).run(slot.id);
            } else {
              // Payment succeeded, but reserved slot expired & is now full -> SAFE CONFLICT RECOVERY
              db.prepare(
                `UPDATE bookings
                 SET booking_status = 'AWAITING_APPROVAL',
                     payment_status = 'PAID',
                     scheduling_status = 'EXPIRED',
                     updated_at_utc = ?
                 WHERE id = ?`
              ).run(nowIso, String(booking.id));

              recordBookingHistory(
                db,
                String(booking.id),
                'STRIPE_WEBHOOK',
                event.id,
                'BOOKING_CONFLICT_PAID_NEEDS_RECOVERY',
                String(booking.booking_status),
                'AWAITING_APPROVAL',
                { reason: 'Hold expired and capacity became full before payment completion; payment preserved for rebooking or refund.' }
              );
              outcome = 'PAID_NEEDS_SLOT_RECOVERY';
              return;
            }

            db.prepare(
              `UPDATE bookings
               SET booking_status = 'SCHEDULED',
                   payment_status = 'PAID',
                   scheduling_status = 'SCHEDULED',
                   updated_at_utc = ?
               WHERE id = ?`
            ).run(nowIso, String(booking.id));

            db.prepare(
              `INSERT INTO invoices (
                id, invoice_number, service_order_id, booking_id, legal_payer_client_id,
                recipient_name, recipient_email, status, subtotal_cents, gst_cents, total_cents,
                due_at_utc, paid_at_utc, created_at_utc
              ) VALUES (?, ?, ?, ?, ?, ?, ?, 'PAID', ?, ?, ?, ?, ?, ?)`
            ).run(
              uid('inv'),
              `INV-WA-${crypto.randomInt(100000, 999999)}`,
              String(order.id),
              String(booking.id),
              order.legal_payer_client_id ? String(order.legal_payer_client_id) : null,
              String(order.invoice_recipient_name || booking.customer_name),
              String(order.invoice_recipient_email || booking.customer_email),
              Number(order.subtotal_cents),
              Number(order.gst_cents),
              Number(order.total_cents),
              nowIso,
              nowIso,
              nowIso
            );

            createCanonicalWorkOrderForBooking(db, String(booking.id));
            recordBookingHistory(
              db,
              String(booking.id),
              'STRIPE_WEBHOOK',
              event.id,
              'PAYMENT_CONFIRMED_AND_SCHEDULED',
              String(booking.booking_status),
              'SCHEDULED',
              { sessionId, paymentIntentId }
            );
            outcome = 'CONFIRMED_AND_WORK_ORDER_CREATED';
          });

          if (outcome === 'CONFIRMED_AND_WORK_ORDER_CREATED') {
            const cal = await syncCalendarEventViaAdapter({
              action: 'CREATE',
              bookingReference: String(booking.booking_reference),
              serviceName: String(booking.service_name),
              propertyAddress: `${booking.address_line_1}, ${booking.suburb} WA ${booking.postcode}`,
              startUtc: String(booking.scheduled_start_utc),
              endUtc: String(booking.scheduled_end_utc),
            });
            db.prepare(
              `UPDATE bookings SET google_calendar_event_id = ?, calendar_sync_status = ? WHERE id = ?`
            ).run(cal.eventId, cal.status, String(booking.id));

            queueTransactionalEmail(db, {
              bookingId: String(booking.id),
              recipientEmail: String(booking.customer_email),
              templateKey: 'PAYMENT_AND_BOOKING_CONFIRMED',
              idempotencyKey: `paid_confirm_${booking.id}`,
              subject: `ProInspect Booking & Payment Confirmed — ${booking.booking_reference}`,
              bodyPreview: `Payment received. Your ${booking.service_name} is confirmed for ${formatPerthTimeRange(
                String(booking.scheduled_start_utc),
                String(booking.scheduled_end_utc)
              )}.`,
              containsAccessSecrets: false,
            });
          } else if (outcome === 'PAID_NEEDS_SLOT_RECOVERY') {
            queueTransactionalEmail(db, {
              bookingId: String(booking.id),
              recipientEmail: String(booking.customer_email),
              templateKey: 'SLOT_RECOVERY_REQUIRED',
              idempotencyKey: `slot_recovery_${booking.id}`,
              subject: `Action Required: Select New Appointment Time — ${booking.booking_reference}`,
              bodyPreview: `Your payment was received safely, however your held appointment slot expired. Use your booking link to choose a new Perth appointment time or request a full refund.`,
              containsAccessSecrets: false,
            });
          }
        }
      }
    } else if (
      event.type === 'checkout.session.async_payment_failed' ||
      event.type === 'payment_intent.payment_failed'
    ) {
      const sessionId = obj.id ? String(obj.id) : '';
      const paymentIntentId = obj.payment_intent ? String(obj.payment_intent) : String(obj.id || '');
      const payment = db
        .prepare(
          `SELECT id, booking_id, service_order_id FROM payments
           WHERE stripe_checkout_session_id = ? OR stripe_payment_intent_id = ? LIMIT 1`
        )
        .get(sessionId, paymentIntentId) as
        | { id: string; booking_id: string; service_order_id: string }
        | undefined;

      if (payment) {
        runInTransaction(db, () => {
          db.prepare(`UPDATE payments SET status = 'FAILED', updated_at_utc = ? WHERE id = ?`).run(
            nowIso,
            payment.id
          );
          db.prepare(
            `UPDATE bookings
             SET booking_status = 'FAILED', payment_status = 'FAILED', scheduling_status = 'EXPIRED', updated_at_utc = ?
             WHERE id = ?`
          ).run(nowIso, payment.booking_id);

          const hold = db
            .prepare(
              `SELECT id, slot_id, quantity FROM reservation_holds WHERE session_token = ? AND status = 'ACTIVE'`
            )
            .get(payment.service_order_id) as
            | { id: string; slot_id: string; quantity: number }
            | undefined;
          if (hold) {
            db.prepare(`UPDATE reservation_holds SET status = 'RELEASED' WHERE id = ?`).run(hold.id);
            db.prepare(
              `UPDATE availability_slots SET capacity_reserved = MAX(0, capacity_reserved - ?) WHERE id = ?`
            ).run(hold.quantity, hold.slot_id);
          }

          recordBookingHistory(
            db,
            payment.booking_id,
            'STRIPE_WEBHOOK',
            event.id,
            'PAYMENT_FAILED',
            'AWAITING_PAYMENT',
            'FAILED',
            { eventType: event.type }
          );
        });

        const b = db
          .prepare(`SELECT customer_email, booking_reference FROM bookings WHERE id = ?`)
          .get(payment.booking_id) as { customer_email: string; booking_reference: string };
        queueTransactionalEmail(db, {
          bookingId: payment.booking_id,
          recipientEmail: b.customer_email,
          templateKey: 'PAYMENT_FAILED',
          idempotencyKey: `payment_failed_${payment.booking_id}_${event.id}`,
          subject: `Payment Unsuccessful — ${b.booking_reference}`,
          bodyPreview: `Your payment did not succeed, so the appointment is not confirmed. You may retry payment from your booking link.`,
          containsAccessSecrets: false,
        });
        outcome = 'MARKED_FAILED_AND_HOLD_RELEASED';
      }
    } else if (event.type === 'charge.refunded') {
      const paymentIntentId = String(obj.payment_intent || '');
      const amountRefunded = Number(obj.amount_refunded || 0);
      const payment = db
        .prepare(`SELECT id, booking_id, amount_cents FROM payments WHERE stripe_payment_intent_id = ?`)
        .get(paymentIntentId) as
        | { id: string; booking_id: string; amount_cents: number }
        | undefined;
      if (payment) {
        const full = amountRefunded >= payment.amount_cents;
        db.prepare(
          `UPDATE payments SET refunded_cents = ?, status = ?, updated_at_utc = ? WHERE id = ?`
        ).run(amountRefunded, full ? 'REFUNDED' : 'PARTIALLY_REFUNDED', nowIso, payment.id);
        db.prepare(`UPDATE bookings SET payment_status = ?, updated_at_utc = ? WHERE id = ?`).run(
          full ? 'REFUNDED' : 'PARTIALLY_REFUNDED',
          nowIso,
          payment.booking_id
        );
        if (full) {
          db.prepare(`UPDATE invoices SET status = 'REFUNDED' WHERE booking_id = ?`).run(
            payment.booking_id
          );
        }
        outcome = full ? 'FULL_REFUND_RECORDED' : 'PARTIAL_REFUND_RECORDED';
      }
    }

    db.prepare(
      `INSERT INTO stripe_events (
        provider_event_id, event_type, stripe_mode, payload_json, processing_status, processed_at_utc, created_at_utc
      ) VALUES (?, ?, ?, ?, 'PROCESSED', ?, ?)`
    ).run(event.id, event.type, configuredMode, JSON.stringify(event), nowIso, nowIso);

    return {
      received: true,
      deduplicated: false,
      eventId: event.id,
      eventType: event.type,
      outcome,
    };
  } catch (err) {
    db.prepare(
      `INSERT INTO stripe_events (
        provider_event_id, event_type, stripe_mode, payload_json, processing_status, error_message, created_at_utc
      ) VALUES (?, ?, ?, ?, 'FAILED', ?, ?)`
    ).run(
      event.id,
      event.type,
      configuredMode,
      JSON.stringify(event),
      err instanceof Error ? err.message : 'Unknown error',
      nowIso
    );
    throw err;
  }
}

export function getBookingSummaryById(bookingId: string, db: DatabaseSync = getDb()): BookingSummary {
  const r = db
    .prepare(
      `SELECT b.*, s.code as service_code, s.name as service_name, s.preparation_notes,
              p.address_line_1, p.suburb, p.postcode,
              c.trading_name as client_name,
              so.subtotal_cents, so.gst_cents, so.total_cents, so.currency,
              wo.work_order_number,
              u.full_name as assigned_staff_name
       FROM bookings b
       JOIN services s ON s.id = b.service_id
       JOIN properties p ON p.id = b.property_id
       JOIN service_orders so ON so.id = b.service_order_id
       LEFT JOIN clients c ON c.id = b.client_id
       LEFT JOIN work_orders wo ON wo.booking_id = b.id
       LEFT JOIN users u ON u.id = b.assigned_staff_id
       WHERE b.id = ?`
    )
    .get(bookingId) as Record<string, unknown> | undefined;

  if (!r) {
    throw new DomainError(404, 'BOOKING_NOT_FOUND', 'Booking not found.');
  }

  return mapBookingRow(r);
}

export function getBookingSummaryByReference(
  ref: string,
  db: DatabaseSync = getDb()
): BookingSummary {
  const r = db
    .prepare(`SELECT id FROM bookings WHERE booking_reference = ?`)
    .get(ref.trim()) as { id: string } | undefined;
  if (!r) {
    throw new DomainError(404, 'BOOKING_NOT_FOUND', 'Booking reference not found.');
  }
  return getBookingSummaryById(r.id, db);
}

function mapBookingRow(r: Record<string, unknown>): BookingSummary {
  return {
    id: String(r.id),
    bookingReference: String(r.booking_reference),
    serviceOrderId: String(r.service_order_id),
    serviceId: String(r.service_id),
    serviceCode: String(r.service_code),
    serviceName: String(r.service_name),
    propertyId: String(r.property_id),
    propertyAddress: `${r.address_line_1}, ${r.suburb} WA ${r.postcode}`,
    suburb: String(r.suburb),
    postcode: String(r.postcode),
    clientId: r.client_id ? String(r.client_id) : null,
    clientName: r.client_name ? String(r.client_name) : null,
    pathway: r.pathway as BookingSummary['pathway'],
    sector: r.sector as SectorType,
    customerName: String(r.customer_name),
    customerEmail: String(r.customer_email),
    customerPhone: String(r.customer_phone),
    authorityToArrange: r.authority_to_arrange as BookingSummary['authorityToArrange'],
    statutoryNoticeAcknowledged: Boolean(r.statutory_notice_acknowledged),
    termsVersion: String(r.terms_version),
    termsAcceptedAtUtc: String(r.terms_accepted_at_utc),
    privacyVersion: String(r.privacy_version),
    privacyAcceptedAtUtc: String(r.privacy_accepted_at_utc),
    bookingStatus: r.booking_status as BookingSummary['bookingStatus'],
    paymentStatus: r.payment_status as BookingSummary['paymentStatus'],
    schedulingStatus: r.scheduling_status as BookingSummary['schedulingStatus'],
    workOrderStatus: r.work_order_status as BookingSummary['workOrderStatus'],
    workOrderNumber: r.work_order_number ? String(r.work_order_number) : null,
    assignedStaffId: r.assigned_staff_id ? String(r.assigned_staff_id) : null,
    assignedStaffName: r.assigned_staff_name ? String(r.assigned_staff_name) : null,
    scheduledStartUtc: r.scheduled_start_utc ? String(r.scheduled_start_utc) : null,
    scheduledEndUtc: r.scheduled_end_utc ? String(r.scheduled_end_utc) : null,
    calendarSyncStatus: String(r.calendar_sync_status),
    googleCalendarEventId: r.google_calendar_event_id ? String(r.google_calendar_event_id) : null,
    emailVerified: Boolean(r.email_verified),
    subtotalCents: Number(r.subtotal_cents),
    gstCents: Number(r.gst_cents),
    totalCents: Number(r.total_cents),
    currency: 'AUD',
    preparationNotes: String(r.preparation_notes),
    createdAtUtc: String(r.created_at_utc),
  };
}

export function getGuestBookingPortalData(
  rawToken: string,
  db: DatabaseSync = getDb()
): {
  booking: BookingSummary;
  reports: Array<{ id: string; title: string; r2ObjectKey: string; issuedAtUtc: string }>;
  invoices: Array<{ invoiceNumber: string; status: string; totalCents: number; paidAtUtc: string | null }>;
  quotation: Record<string, unknown> | null;
} {
  const tokenHash = sha256Hex(rawToken.trim());
  const nowIso = new Date().toISOString();
  const tokenRow = db
    .prepare(
      `SELECT id, booking_id, expires_at_utc, revoked_at_utc
       FROM guest_access_tokens WHERE token_hash = ?`
    )
    .get(tokenHash) as
    | { id: string; booking_id: string; expires_at_utc: string; revoked_at_utc: string | null }
    | undefined;

  if (!tokenRow || tokenRow.revoked_at_utc || tokenRow.expires_at_utc <= nowIso) {
    throw new DomainError(
      403,
      'GUEST_TOKEN_INVALID',
      'This guest management link is invalid, revoked, or has expired.'
    );
  }

  db.prepare(`UPDATE guest_access_tokens SET last_used_at_utc = ? WHERE id = ?`).run(
    nowIso,
    tokenRow.id
  );

  const booking = getBookingSummaryById(tokenRow.booking_id, db);
  // Strict isolation: ONLY reports matching this exact booking_id AND issued_to_guest = 1
  const reports = db
    .prepare(
      `SELECT id, title, r2_object_key as r2ObjectKey, issued_at_utc as issuedAtUtc
       FROM reports WHERE booking_id = ? AND issued_to_guest = 1`
    )
    .all(tokenRow.booking_id) as Array<{
    id: string;
    title: string;
    r2ObjectKey: string;
    issuedAtUtc: string;
  }>;

  const invoices = db
    .prepare(
      `SELECT invoice_number as invoiceNumber, status, total_cents as totalCents, paid_at_utc as paidAtUtc
       FROM invoices WHERE booking_id = ?`
    )
    .all(tokenRow.booking_id) as Array<{
    invoiceNumber: string;
    status: string;
    totalCents: number;
    paidAtUtc: string | null;
  }>;

  const quotation =
    (db
      .prepare(`SELECT * FROM quotations WHERE booking_id = ? ORDER BY version DESC LIMIT 1`)
      .get(tokenRow.booking_id) as Record<string, unknown> | undefined) || null;

  return { booking, reports, invoices, quotation };
}

export function getGuestReportIfAuthorised(
  rawToken: string,
  reportId: string,
  db: DatabaseSync = getDb()
): { id: string; title: string; r2ObjectKey: string; bookingId: string } {
  const tokenHash = sha256Hex(rawToken.trim());
  const nowIso = new Date().toISOString();
  const tokenRow = db
    .prepare(
      `SELECT booking_id, expires_at_utc, revoked_at_utc
       FROM guest_access_tokens WHERE token_hash = ?`
    )
    .get(tokenHash) as
    | { booking_id: string; expires_at_utc: string; revoked_at_utc: string | null }
    | undefined;

  if (!tokenRow || tokenRow.revoked_at_utc || tokenRow.expires_at_utc <= nowIso) {
    throw new DomainError(403, 'GUEST_TOKEN_INVALID', 'Guest token invalid or expired.');
  }

  const report = db
    .prepare(
      `SELECT id, booking_id as bookingId, title, r2_object_key as r2ObjectKey, issued_to_guest as issuedToGuest
       FROM reports WHERE id = ?`
    )
    .get(reportId) as
    | { id: string; bookingId: string; title: string; r2ObjectKey: string; issuedToGuest: number }
    | undefined;

  if (!report || report.bookingId !== tokenRow.booking_id || !report.issuedToGuest) {
    throw new DomainError(
      403,
      'REPORT_ACCESS_DENIED',
      'Guests cannot access reports unrelated to their booking or not explicitly issued to them.'
    );
  }
  return report;
}

export async function rescheduleBooking(params: {
  bookingId: string;
  input: z.infer<typeof RescheduleSchema>;
  actorType: string;
  actorId: string;
  db?: DatabaseSync;
}): Promise<BookingSummary> {
  const db = params.db || getDb();
  const nowIso = new Date().toISOString();
  let updatedRow!: {
    bookingReference: string;
    serviceName: string;
    propertyAddress: string;
    startUtc: string;
    endUtc: string;
    existingEventId: string | null;
    customerEmail: string;
  };

  runInTransaction(db, () => {
    const booking = db
      .prepare(
        `SELECT b.*, s.name as service_name, p.address_line_1, p.suburb, p.postcode
         FROM bookings b
         JOIN services s ON s.id = b.service_id
         JOIN properties p ON p.id = b.property_id
         WHERE b.id = ?`
      )
      .get(params.bookingId) as Record<string, unknown> | undefined;

    if (!booking) {
      throw new DomainError(404, 'BOOKING_NOT_FOUND', 'Booking not found.');
    }
    if (booking.booking_status === 'CANCELLED' || booking.booking_status === 'COMPLETED') {
      throw new DomainError(
        409,
        'CANNOT_RESCHEDULE',
        `Bookings in ${booking.booking_status} state cannot be rescheduled.`
      );
    }

    const newSlot = db
      .prepare(
        `SELECT id, start_time_utc, end_time_utc, capacity_total, capacity_reserved, capacity_booked, is_blocked
         FROM availability_slots WHERE id = ?`
      )
      .get(params.input.newSlotId) as
      | {
          id: string;
          start_time_utc: string;
          end_time_utc: string;
          capacity_total: number;
          capacity_reserved: number;
          capacity_booked: number;
          is_blocked: number;
        }
      | undefined;

    if (!newSlot || newSlot.is_blocked) {
      throw new DomainError(409, 'SLOT_UNAVAILABLE', 'Requested appointment window is unavailable.');
    }
    if (newSlot.capacity_total - newSlot.capacity_reserved - newSlot.capacity_booked < 1) {
      throw new DomainError(409, 'SLOT_CAPACITY_EXHAUSTED', 'Requested slot is full.');
    }

    if (booking.slot_id && booking.scheduling_status === 'SCHEDULED') {
      db.prepare(
        `UPDATE availability_slots SET capacity_booked = MAX(0, capacity_booked - 1) WHERE id = ?`
      ).run(String(booking.slot_id));
    }

    db.prepare(
      `UPDATE availability_slots SET capacity_booked = capacity_booked + 1 WHERE id = ?`
    ).run(newSlot.id);

    const nextBookingStatus =
      booking.payment_status === 'PAID' ||
      booking.payment_status === 'INCLUDED_IN_SUBSCRIPTION' ||
      booking.payment_status === 'ACCOUNT_TERMS'
        ? 'RESCHEDULED'
        : String(booking.booking_status);

    db.prepare(
      `UPDATE bookings
       SET slot_id = ?, scheduled_start_utc = ?, scheduled_end_utc = ?,
           scheduling_status = 'RESCHEDULED', booking_status = ?, updated_at_utc = ?
       WHERE id = ?`
    ).run(
      newSlot.id,
      newSlot.start_time_utc,
      newSlot.end_time_utc,
      nextBookingStatus,
      nowIso,
      params.bookingId
    );

    db.prepare(
      `UPDATE work_orders SET scheduled_start_utc = ?, scheduled_end_utc = ?, updated_at_utc = ? WHERE booking_id = ?`
    ).run(newSlot.start_time_utc, newSlot.end_time_utc, nowIso, params.bookingId);

    // Ensure Work Order exists if recovering from expired hold after payment
    if (booking.payment_status === 'PAID' && booking.work_order_status === 'NOT_CREATED') {
      createCanonicalWorkOrderForBooking(db, params.bookingId);
    }

    recordBookingHistory(
      db,
      params.bookingId,
      params.actorType,
      params.actorId,
      'BOOKING_RESCHEDULED',
      String(booking.booking_status),
      nextBookingStatus,
      { newSlotId: newSlot.id, reason: params.input.reason }
    );

    updatedRow = {
      bookingReference: String(booking.booking_reference),
      serviceName: String(booking.service_name),
      propertyAddress: `${booking.address_line_1}, ${booking.suburb} WA ${booking.postcode}`,
      startUtc: newSlot.start_time_utc,
      endUtc: newSlot.end_time_utc,
      existingEventId: booking.google_calendar_event_id ? String(booking.google_calendar_event_id) : null,
      customerEmail: String(booking.customer_email),
    };
  });

  const cal = await syncCalendarEventViaAdapter({
    action: updatedRow.existingEventId ? 'UPDATE' : 'CREATE',
    bookingReference: updatedRow.bookingReference,
    serviceName: updatedRow.serviceName,
    propertyAddress: updatedRow.propertyAddress,
    startUtc: updatedRow.startUtc,
    endUtc: updatedRow.endUtc,
    existingEventId: updatedRow.existingEventId,
  });

  db.prepare(
    `UPDATE bookings SET google_calendar_event_id = ?, calendar_sync_status = ? WHERE id = ?`
  ).run(cal.eventId, cal.status, params.bookingId);
  db.prepare(
    `INSERT INTO integration_events (id, provider, event_type, reference_id, status, detail, created_at_utc)
     VALUES (?, 'GOOGLE_CALENDAR', 'EVENT_UPDATE', ?, ?, ?, ?)`
  ).run(uid('ie'), updatedRow.bookingReference, cal.status, cal.detail, new Date().toISOString());

  queueTransactionalEmail(db, {
    bookingId: params.bookingId,
    recipientEmail: updatedRow.customerEmail,
    templateKey: 'BOOKING_RESCHEDULED',
    idempotencyKey: `rescheduled_${params.bookingId}_${updatedRow.startUtc}`,
    subject: `ProInspect Appointment Rescheduled — ${updatedRow.bookingReference}`,
    bodyPreview: `Your appointment is now scheduled for ${formatPerthTimeRange(
      updatedRow.startUtc,
      updatedRow.endUtc
    )}.`,
    containsAccessSecrets: false,
  });

  return getBookingSummaryById(params.bookingId, db);
}

export async function cancelBooking(params: {
  bookingId: string;
  input: z.infer<typeof CancelBookingSchema>;
  actorType: string;
  actorId: string;
  db?: DatabaseSync;
}): Promise<{
  booking: BookingSummary;
  cancellationPolicyApplied: 'FREE_NOTICE_OVER_24H' | 'LATE_NOTICE_UNDER_24H';
  refundEligibilityPct: number;
}> {
  const db = params.db || getDb();
  const now = new Date();
  const nowIso = now.toISOString();
  let policy: 'FREE_NOTICE_OVER_24H' | 'LATE_NOTICE_UNDER_24H' = 'FREE_NOTICE_OVER_24H';
  let refundPct = 100;
  const calMeta = runInTransaction(db, () => {
    const booking = db
      .prepare(
        `SELECT b.*, s.name as service_name, p.address_line_1, p.suburb, p.postcode
         FROM bookings b
         JOIN services s ON s.id = b.service_id
         JOIN properties p ON p.id = b.property_id
         WHERE b.id = ?`
      )
      .get(params.bookingId) as Record<string, unknown> | undefined;

    if (!booking) {
      throw new DomainError(404, 'BOOKING_NOT_FOUND', 'Booking not found.');
    }
    if (booking.booking_status === 'CANCELLED') {
      throw new DomainError(409, 'ALREADY_CANCELLED', 'Booking is already cancelled.');
    }
    if (booking.booking_status === 'COMPLETED') {
      throw new DomainError(409, 'ALREADY_COMPLETED', 'Completed bookings cannot be cancelled.');
    }

    if (booking.scheduled_start_utc) {
      const hoursUntil =
        (new Date(String(booking.scheduled_start_utc)).getTime() - now.getTime()) / 3600_000;
      if (hoursUntil < 24) {
        policy = 'LATE_NOTICE_UNDER_24H';
        refundPct = 50;
      }
    }

    if (booking.slot_id && (booking.scheduling_status === 'SCHEDULED' || booking.scheduling_status === 'RESCHEDULED')) {
      db.prepare(
        `UPDATE availability_slots SET capacity_booked = MAX(0, capacity_booked - 1) WHERE id = ?`
      ).run(String(booking.slot_id));
    }

    // Restore subscription allowance if cancelled with >24h notice
    if (booking.payment_status === 'INCLUDED_IN_SUBSCRIPTION' && policy === 'FREE_NOTICE_OVER_24H') {
      const line = db
        .prepare(
          `SELECT entitlement_applied_id FROM service_order_lines
           WHERE service_order_id = ? AND entitlement_applied_id IS NOT NULL LIMIT 1`
        )
        .get(String(booking.service_order_id)) as { entitlement_applied_id: string } | undefined;
      if (line) {
        db.prepare(
          `UPDATE subscription_entitlements SET allowance_used = MAX(0, allowance_used - 1) WHERE id = ?`
        ).run(line.entitlement_applied_id);
      }
    }

    db.prepare(
      `UPDATE bookings
       SET booking_status = 'CANCELLED', scheduling_status = 'CANCELLED',
           work_order_status = CASE WHEN work_order_status != 'NOT_CREATED' THEN 'CANCELLED' ELSE 'NOT_CREATED' END,
           cancellation_reason = ?, cancelled_at_utc = ?, updated_at_utc = ?
       WHERE id = ?`
    ).run(`${policy}: ${params.input.reason}`, nowIso, nowIso, params.bookingId);

    db.prepare(
      `UPDATE work_orders SET status = 'CANCELLED', updated_at_utc = ? WHERE booking_id = ?`
    ).run(nowIso, params.bookingId);

    // If paid via Stripe, create a refund request record per policy
    if (booking.payment_status === 'PAID') {
      const pay = db
        .prepare(`SELECT id, amount_cents FROM payments WHERE booking_id = ? AND status = 'SUCCEEDED' LIMIT 1`)
        .get(params.bookingId) as { id: string; amount_cents: number } | undefined;
      if (pay) {
        const refundCents = Math.round((pay.amount_cents * refundPct) / 100);
        db.prepare(
          `INSERT INTO refunds (id, payment_id, booking_id, amount_cents, reason, status, requested_by, created_at_utc)
           VALUES (?, ?, ?, ?, ?, 'REQUESTED', ?, ?)`
        ).run(
          uid('rfd'),
          pay.id,
          params.bookingId,
          refundCents,
          `${policy} (${refundPct}%): ${params.input.reason}`,
          params.actorId,
          nowIso
        );
      }
    }

    recordBookingHistory(
      db,
      params.bookingId,
      params.actorType,
      params.actorId,
      'BOOKING_CANCELLED',
      String(booking.booking_status),
      'CANCELLED',
      { policy, refundPct, reason: params.input.reason }
    );

    return {
      bookingReference: String(booking.booking_reference),
      serviceName: String(booking.service_name),
      propertyAddress: `${booking.address_line_1}, ${booking.suburb} WA ${booking.postcode}`,
      existingEventId: booking.google_calendar_event_id ? String(booking.google_calendar_event_id) : null,
      customerEmail: String(booking.customer_email),
    };
  });

  if (calMeta.existingEventId) {
    const cal = await syncCalendarEventViaAdapter({
      action: 'CANCEL',
      bookingReference: calMeta.bookingReference,
      serviceName: calMeta.serviceName,
      propertyAddress: calMeta.propertyAddress,
      startUtc: nowIso,
      endUtc: nowIso,
      existingEventId: calMeta.existingEventId,
    });
    db.prepare(`UPDATE bookings SET calendar_sync_status = ? WHERE id = ?`).run(
      cal.status,
      params.bookingId
    );
  }

  queueTransactionalEmail(db, {
    bookingId: params.bookingId,
    recipientEmail: calMeta.customerEmail,
    templateKey: 'BOOKING_CANCELLED',
    idempotencyKey: `cancelled_${params.bookingId}`,
    subject: `ProInspect Booking Cancelled — ${calMeta.bookingReference}`,
    bodyPreview: `Your booking has been cancelled under policy ${policy} (${refundPct}% refund eligibility).`,
    containsAccessSecrets: false,
  });

  return {
    booking: getBookingSummaryById(params.bookingId, db),
    cancellationPolicyApplied: policy,
    refundEligibilityPct: refundPct,
  };
}

export function issueQuotation(params: {
  quotationId: string;
  staffUserId: string;
  input: z.infer<typeof IssueQuoteSchema>;
  db?: DatabaseSync;
}) {
  const db = params.db || getDb();
  const nowIso = new Date().toISOString();
  const gstCents = Math.round(params.input.amountCents * 0.1);
  const totalCents = params.input.amountCents + gstCents;
  const validUntilUtc = new Date(Date.now() + params.input.validDays * 86400_000).toISOString();

  const q = db.prepare(`SELECT * FROM quotations WHERE id = ?`).get(params.quotationId) as
    | Record<string, unknown>
    | undefined;
  if (!q) {
    throw new DomainError(404, 'QUOTE_NOT_FOUND', 'Quotation not found.');
  }

  db.prepare(
    `UPDATE quotations
     SET status = 'ISSUED', amount_cents = ?, gst_cents = ?, total_cents = ?,
         scope_notes = ?, valid_until_utc = ?, issued_by_staff_id = ?
     WHERE id = ?`
  ).run(
    params.input.amountCents,
    gstCents,
    totalCents,
    params.input.scopeNotes,
    validUntilUtc,
    params.staffUserId,
    params.quotationId
  );

  recordBookingHistory(
    db,
    String(q.booking_id),
    'STAFF',
    params.staffUserId,
    'QUOTATION_ISSUED',
    'AWAITING_QUOTE',
    'AWAITING_QUOTE',
    { quoteNumber: q.quote_number, totalCents }
  );

  return db.prepare(`SELECT * FROM quotations WHERE id = ?`).get(params.quotationId);
}

export async function respondToQuotation(params: {
  quotationId: string;
  decision: 'ACCEPT' | 'DECLINE';
  slotId?: string;
  appOrigin: string;
  db?: DatabaseSync;
}) {
  const db = params.db || getDb();
  const nowIso = new Date().toISOString();
  const q = db.prepare(`SELECT * FROM quotations WHERE id = ?`).get(params.quotationId) as
    | Record<string, unknown>
    | undefined;
  if (!q) {
    throw new DomainError(404, 'QUOTE_NOT_FOUND', 'Quotation not found.');
  }
  if (q.status !== 'ISSUED') {
    throw new DomainError(409, 'QUOTE_NOT_ISSUED', 'Only issued quotations can be accepted or declined.');
  }

  if (params.decision === 'DECLINE') {
    db.prepare(`UPDATE quotations SET status = 'DECLINED' WHERE id = ?`).run(params.quotationId);
    db.prepare(
      `UPDATE bookings SET booking_status = 'CANCELLED', updated_at_utc = ? WHERE id = ?`
    ).run(nowIso, String(q.booking_id));
    return { status: 'DECLINED', checkoutUrl: null, booking: getBookingSummaryById(String(q.booking_id), db) };
  }

  if (!params.slotId) {
    throw new DomainError(400, 'SLOT_REQUIRED', 'Select an appointment window to accept and proceed.');
  }

  const slot = db
    .prepare(
      `SELECT id, start_time_utc, end_time_utc, assigned_staff_id,
              capacity_total, capacity_reserved, capacity_booked, is_blocked
       FROM availability_slots WHERE id = ?`
    )
    .get(params.slotId) as
    | {
        id: string;
        start_time_utc: string;
        end_time_utc: string;
        assigned_staff_id: string | null;
        capacity_total: number;
        capacity_reserved: number;
        capacity_booked: number;
        is_blocked: number;
      }
    | undefined;

  if (!slot || slot.is_blocked || slot.capacity_total - slot.capacity_reserved - slot.capacity_booked < 1) {
    throw new DomainError(409, 'SLOT_UNAVAILABLE', 'Selected appointment window is unavailable.');
  }

  const booking = getBookingSummaryById(String(q.booking_id), db);
  const amountCents = Number(q.amount_cents);
  const gstCents = Number(q.gst_cents);
  const totalCents = Number(q.total_cents);

  runInTransaction(db, () => {
    db.prepare(`UPDATE quotations SET status = 'ACCEPTED', accepted_at_utc = ? WHERE id = ?`).run(
      nowIso,
      params.quotationId
    );
    db.prepare(
      `UPDATE service_orders
       SET subtotal_cents = ?, gst_cents = ?, total_cents = ?,
           pricing_authority_type = 'ACCEPTED_QUOTE', pricing_authority_id = ?,
           payment_method_type = 'STRIPE_CHECKOUT'
       WHERE id = ?`
    ).run(amountCents, gstCents, totalCents, params.quotationId, booking.serviceOrderId);

    db.prepare(
      `UPDATE bookings
       SET booking_status = 'AWAITING_PAYMENT', payment_status = 'PENDING', scheduling_status = 'HELD',
           slot_id = ?, scheduled_start_utc = ?, scheduled_end_utc = ?, assigned_staff_id = ?, updated_at_utc = ?
       WHERE id = ?`
    ).run(
      slot.id,
      slot.start_time_utc,
      slot.end_time_utc,
      slot.assigned_staff_id,
      nowIso,
      booking.id
    );

    db.prepare(
      `INSERT INTO reservation_holds (id, slot_id, service_id, session_token, quantity, status, expires_at_utc, created_at_utc)
       VALUES (?, ?, ?, ?, 1, 'ACTIVE', ?, ?)`
    ).run(
      uid('hold'),
      slot.id,
      booking.serviceId,
      booking.serviceOrderId,
      new Date(Date.now() + 15 * 60_000).toISOString(),
      nowIso
    );
    db.prepare(
      `UPDATE availability_slots SET capacity_reserved = capacity_reserved + 1 WHERE id = ?`
    ).run(slot.id);
  });

  const checkout = await createCheckoutSessionViaAdapter({
    orderId: booking.serviceOrderId,
    orderNumber: String(q.quote_number),
    bookingReference: booking.bookingReference,
    serviceName: booking.serviceName,
    propertyAddress: booking.propertyAddress,
    customerEmail: booking.customerEmail,
    totalCents,
    currency: 'AUD',
    appOrigin: params.appOrigin,
    idempotencyKey: `quote_accept_${params.quotationId}`,
  });

  db.prepare(`UPDATE service_orders SET stripe_checkout_session_id = ? WHERE id = ?`).run(
    checkout.sessionId,
    booking.serviceOrderId
  );
  db.prepare(
    `INSERT INTO payments (
      id, service_order_id, booking_id, provider, stripe_checkout_session_id,
      stripe_mode, amount_cents, refunded_cents, currency, status, created_at_utc, updated_at_utc
    ) VALUES (?, ?, ?, 'STRIPE', ?, ?, ?, 0, 'AUD', 'PENDING', ?, ?)`
  ).run(
    uid('pay'),
    booking.serviceOrderId,
    booking.id,
    checkout.sessionId,
    checkout.mode,
    totalCents,
    nowIso,
    nowIso
  );

  queueTransactionalEmail(db, {
    bookingId: booking.id,
    recipientEmail: booking.customerEmail,
    templateKey: 'QUOTATION_ACCEPTED',
    idempotencyKey: `quote_accepted_${params.quotationId}`,
    subject: `Quotation Accepted — ${booking.bookingReference}`,
    bodyPreview: `Your accepted quotation total of $${(totalCents / 100).toFixed(2)} AUD is ready for payment.`,
    containsAccessSecrets: false,
  });

  return {
    status: 'ACCEPTED',
    checkoutUrl: checkout.checkoutUrl,
    stripeSessionId: checkout.sessionId,
    booking: getBookingSummaryById(booking.id, db),
  };
}

export async function createAgencyBulkBookings(params: {
  input: z.infer<typeof AgencyBulkBookingSchema>;
  actorUser: { id: string; email: string; fullName: string; phone?: string; role: UserRole };
  appOrigin: string;
  db?: DatabaseSync;
}) {
  const db = params.db || getDb();
  const { input, actorUser } = params;
  const results = [];

  for (let i = 0; i < input.propertyIds.length; i += 1) {
    const propId = input.propertyIds[i];
    const prop = db
      .prepare(`SELECT address_line_1, suburb, postcode, sector FROM properties WHERE id = ? AND client_id = ?`)
      .get(propId, input.clientId) as
      | { address_line_1: string; suburb: string; postcode: string; sector: SectorType }
      | undefined;
    if (!prop) {
      throw new DomainError(
        403,
        'PROPERTY_ACCESS_DENIED',
        `Property ${propId} is not authorised for the selected agency.`
      );
    }

    const res = await createBookingOrder({
      input: {
        idempotencyKey: `${input.idempotencyKey}_${i}`,
        pathway: 'AGENCY',
        serviceId: input.serviceId,
        sector: prop.sector,
        clientId: input.clientId,
        legalPayerClientId: input.legalPayerClientId,
        invoiceRecipientName: input.invoiceRecipientName,
        invoiceRecipientEmail: input.invoiceRecipientEmail,
        property: {
          propertyId: propId,
          addressLine1: prop.address_line_1,
          suburb: prop.suburb,
          state: 'WA',
          postcode: prop.postcode,
          sector: prop.sector,
        },
        customerName: actorUser.fullName,
        customerEmail: actorUser.email,
        customerPhone: actorUser.phone || '+61 8 9481 2200',
        authorityToArrange: input.authorityToArrange,
        statutoryNoticeAcknowledged: true,
        termsAccepted: true,
        termsVersion: input.termsVersion,
        privacyAccepted: true,
        privacyVersion: input.privacyVersion,
        marketingOptIn: false,
        accessInstructions: input.accessInstructions,
        serviceAnswers: { bulkBatchKey: input.idempotencyKey },
        slotId: input.slotId,
        quantity: 1,
        paymentMethodChoice: input.paymentTerms,
        recurringFrequency: input.recurringFrequency,
      },
      actorUser,
      appOrigin: params.appOrigin,
      db,
    });
    results.push(res.booking);
  }
  return results;
}

export async function staffProcessRefund(params: {
  bookingId: string;
  staffUserId: string;
  input: z.infer<typeof RefundRequestSchema>;
  db?: DatabaseSync;
}) {
  const db = params.db || getDb();
  const nowIso = new Date().toISOString();
  const payment = db
    .prepare(
      `SELECT * FROM payments WHERE booking_id = ? AND status IN ('SUCCEEDED', 'PARTIALLY_REFUNDED') LIMIT 1`
    )
    .get(params.bookingId) as Record<string, unknown> | undefined;

  if (!payment) {
    throw new DomainError(404, 'PAYMENT_NOT_FOUND', 'No refundable Stripe payment found for this booking.');
  }

  const remainingCents = Number(payment.amount_cents) - Number(payment.refunded_cents);
  const refundCents = params.input.amountCents ?? remainingCents;
  if (refundCents <= 0 || refundCents > remainingCents) {
    throw new DomainError(422, 'INVALID_REFUND_AMOUNT', 'Refund amount exceeds remaining captured balance.');
  }

  const stripe = getStripeClient();
  let stripeRefundId = `re_test_${crypto.randomBytes(8).toString('hex')}`;
  if (stripe && payment.stripe_payment_intent_id) {
    const r = await stripe.refunds.create({
      payment_intent: String(payment.stripe_payment_intent_id),
      amount: refundCents,
    });
    stripeRefundId = r.id;
  }

  const newRefundedTotal = Number(payment.refunded_cents) + refundCents;
  const full = newRefundedTotal >= Number(payment.amount_cents);
  const refundStatus = full ? 'REFUNDED' : 'PARTIALLY_REFUNDED';

  runInTransaction(db, () => {
    db.prepare(
      `INSERT INTO refunds (
        id, payment_id, booking_id, stripe_refund_id, amount_cents, reason,
        status, requested_by, processed_by, created_at_utc
      ) VALUES (?, ?, ?, ?, ?, ?, 'SUCCEEDED', ?, ?, ?)`
    ).run(
      uid('rfd'),
      String(payment.id),
      params.bookingId,
      stripeRefundId,
      refundCents,
      params.input.reason,
      params.staffUserId,
      params.staffUserId,
      nowIso
    );

    db.prepare(
      `UPDATE payments SET refunded_cents = ?, status = ?, updated_at_utc = ? WHERE id = ?`
    ).run(newRefundedTotal, refundStatus, nowIso, String(payment.id));

    db.prepare(`UPDATE bookings SET payment_status = ?, updated_at_utc = ? WHERE id = ?`).run(
      refundStatus,
      nowIso,
      params.bookingId
    );
    if (full) {
      db.prepare(`UPDATE invoices SET status = 'REFUNDED' WHERE booking_id = ?`).run(
        params.bookingId
      );
    }

    recordBookingHistory(
      db,
      params.bookingId,
      'STAFF',
      params.staffUserId,
      'STRIPE_REFUND_PROCESSED',
      String(payment.status),
      refundStatus,
      { stripeRefundId, refundCents, reason: params.input.reason }
    );
  });

  return {
    stripeRefundId,
    refundedCents: refundCents,
    paymentStatus: refundStatus,
  };
}

export function staffAssignInspector(
  bookingId: string,
  staffId: string,
  actorId: string,
  db: DatabaseSync = getDb()
): BookingSummary {
  const staff = db
    .prepare(`SELECT id, full_name FROM users WHERE id = ? AND role IN ('STAFF', 'ADMIN')`)
    .get(staffId) as { id: string; full_name: string } | undefined;
  if (!staff) {
    throw new DomainError(404, 'STAFF_NOT_FOUND', 'Inspector user not found.');
  }
  const nowIso = new Date().toISOString();
  db.prepare(
    `UPDATE bookings SET assigned_staff_id = ?, updated_at_utc = ? WHERE id = ?`
  ).run(staffId, nowIso, bookingId);
  db.prepare(
    `UPDATE work_orders SET assigned_staff_id = ?, status = 'ASSIGNED', updated_at_utc = ? WHERE booking_id = ?`
  ).run(staffId, nowIso, bookingId);
  recordBookingHistory(db, bookingId, 'STAFF', actorId, 'INSPECTOR_ASSIGNED', null, null, {
    staffId,
    staffName: staff.full_name,
  });
  return getBookingSummaryById(bookingId, db);
}

export function staffUpsertAvailabilitySlot(
  input: z.infer<typeof SlotConfigSchema>,
  db: DatabaseSync = getDb()
): AvailabilitySlot {
  const startIso = perthLocalToUtcIso(input.slotDatePerth, input.startHourPerth, 0);
  const endIso = new Date(
    new Date(startIso).getTime() + input.durationMinutes * 60_000
  ).toISOString();
  const id = `slot_${input.slotDatePerth}_${input.startHourPerth}00`;

  const existing = db.prepare(`SELECT id FROM availability_slots WHERE id = ?`).get(id);
  if (existing) {
    db.prepare(
      `UPDATE availability_slots
       SET capacity_total = ?, assigned_staff_id = COALESCE(?, assigned_staff_id), is_blocked = 0
       WHERE id = ?`
    ).run(input.capacityTotal, input.assignedStaffId || null, id);
  } else {
    db.prepare(
      `INSERT INTO availability_slots (
        id, slot_date_perth, start_time_utc, end_time_utc, capacity_total,
        capacity_reserved, capacity_booked, assigned_staff_id, is_blocked, notes
      ) VALUES (?, ?, ?, ?, ?, 0, 0, ?, 0, 'Staff configured window')`
    ).run(
      id,
      input.slotDatePerth,
      startIso,
      endIso,
      input.capacityTotal,
      input.assignedStaffId || 'usr_staff_1'
    );
  }
  return listAvailableSlots(db).find((s) => s.id === id)!;
}

export function getStaffDashboardData(db: DatabaseSync = getDb()) {
  const bookings = db
    .prepare(
      `SELECT b.*, s.code as service_code, s.name as service_name, s.preparation_notes,
              p.address_line_1, p.suburb, p.postcode,
              c.trading_name as client_name,
              so.subtotal_cents, so.gst_cents, so.total_cents, so.currency,
              wo.work_order_number,
              u.full_name as assigned_staff_name
       FROM bookings b
       JOIN services s ON s.id = b.service_id
       JOIN properties p ON p.id = b.property_id
       JOIN service_orders so ON so.id = b.service_order_id
       LEFT JOIN clients c ON c.id = b.client_id
       LEFT JOIN work_orders wo ON wo.booking_id = b.id
       LEFT JOIN users u ON u.id = b.assigned_staff_id
       ORDER BY b.created_at_utc DESC`
    )
    .all()
    .map((r) => mapBookingRow(r as Record<string, unknown>));

  const quotations = db
    .prepare(
      `SELECT q.*, s.name as service_name, p.address_line_1, p.suburb, b.booking_reference
       FROM quotations q
       JOIN services s ON s.id = q.service_id
       JOIN properties p ON p.id = q.property_id
       JOIN bookings b ON b.id = q.booking_id
       ORDER BY q.created_at_utc DESC`
    )
    .all();

  const staffUsers = db
    .prepare(`SELECT id, full_name as fullName, email, role FROM users WHERE role IN ('STAFF', 'ADMIN')`)
    .all();

  const payments = db
    .prepare(
      `SELECT p.*, b.booking_reference
       FROM payments p
       JOIN bookings b ON b.id = p.booking_id
       ORDER BY p.created_at_utc DESC`
    )
    .all();

  const refunds = db
    .prepare(
      `SELECT r.*, b.booking_reference
       FROM refunds r
       JOIN bookings b ON b.id = r.booking_id
       ORDER BY r.created_at_utc DESC`
    )
    .all();

  const integrationEvents = db
    .prepare(`SELECT * FROM integration_events ORDER BY created_at_utc DESC LIMIT 50`)
    .all();

  const stripeEvents = db
    .prepare(
      `SELECT provider_event_id, event_type, stripe_mode, processing_status, error_message, created_at_utc
       FROM stripe_events ORDER BY created_at_utc DESC LIMIT 30`
    )
    .all();

  const emailQueue = db
    .prepare(
      `SELECT id, booking_id, recipient_email, template_key, subject, contains_access_secrets, status, attempts, created_at_utc, sent_at_utc
       FROM email_queue ORDER BY created_at_utc DESC LIMIT 40`
    )
    .all();

  const auditLogs = db
    .prepare(`SELECT * FROM audit_logs ORDER BY created_at_utc DESC LIMIT 50`)
    .all();

  return {
    bookings,
    quotations,
    staffUsers,
    payments,
    refunds,
    integrationEvents,
    stripeEvents,
    emailQueue,
    auditLogs,
    slots: listAvailableSlots(db),
  };
}
