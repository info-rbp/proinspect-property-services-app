import { z } from 'zod';

export const SectorSchema = z.enum(['RESIDENTIAL', 'COMMERCIAL', 'STRATA']);
export const PathwaySchema = z.enum(['GUEST', 'SUBSCRIPTION', 'AGENCY']);
export const AuthoritySchema = z.enum([
  'OWNER',
  'MANAGING_AGENT',
  'STRATA_MANAGER',
  'AUTHORISED_REPRESENTATIVE',
]);

export const PropertyInputSchema = z.object({
  propertyId: z.string().min(1).optional(),
  addressLine1: z.string().trim().min(5, 'Enter a valid WA street address').max(200),
  suburb: z.string().trim().min(2, 'Enter a suburb').max(100),
  state: z.literal('WA').default('WA'),
  postcode: z
    .string()
    .trim()
    .regex(/^6\d{3}$/, 'Enter a valid Western Australian postcode (6xxx)'),
  sector: SectorSchema,
  bedrooms: z.number().int().min(0).max(50).nullable().optional(),
  lotOrUnit: z.string().trim().max(40).nullable().optional(),
  strataPlanRef: z.string().trim().max(60).nullable().optional(),
  keyReference: z.string().trim().max(80).nullable().optional(),
});

export const EmailVerificationRequestSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
});

export const EmailVerificationConfirmSchema = z.object({
  email: z.string().trim().email(),
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit verification code'),
});

export const HoldSlotSchema = z.object({
  slotId: z.string().min(1),
  serviceId: z.string().min(1),
  sessionToken: z.string().min(8).max(128),
  quantity: z.number().int().min(1).max(20).default(1),
});

export const CreateBookingSchema = z.object({
  idempotencyKey: z.string().trim().min(8).max(120),
  pathway: PathwaySchema,
  serviceId: z.string().min(1),
  sector: SectorSchema,
  clientId: z.string().min(1).optional(),
  legalPayerClientId: z.string().min(1).optional(),
  invoiceRecipientName: z.string().trim().max(160).optional(),
  invoiceRecipientEmail: z.string().trim().email().optional(),
  property: PropertyInputSchema,
  customerName: z.string().trim().min(2, 'Enter full contact name').max(120),
  customerEmail: z.string().trim().email('Enter a valid email address'),
  customerPhone: z
    .string()
    .trim()
    .regex(/^[+\d\s()-]{8,20}$/, 'Enter a valid Australian phone number'),
  authorityToArrange: AuthoritySchema,
  statutoryNoticeAcknowledged: z.literal(true, {
    message:
      'You must acknowledge that ProInspect bookings do not replace statutory notice-of-entry requirements.',
  }),
  termsAccepted: z.literal(true, {
    message: 'Accept the ProInspect Terms of Service to proceed.',
  }),
  termsVersion: z.string().min(3).max(40),
  privacyAccepted: z.literal(true, {
    message: 'Acknowledge the Australian Privacy Policy to proceed.',
  }),
  privacyVersion: z.string().min(3).max(40),
  marketingOptIn: z.boolean().default(false),
  accessInstructions: z.string().trim().min(3, 'Provide property access instructions').max(1000),
  serviceAnswers: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).default({}),
  holdId: z.string().min(1).optional(),
  slotId: z.string().min(1).optional(),
  emailVerificationId: z.string().min(1).optional(),
  acceptedQuoteId: z.string().min(1).optional(),
  quantity: z.number().int().min(1).max(20).default(1),
  paymentMethodChoice: z
    .enum(['STRIPE_CHECKOUT', 'SUBSCRIPTION_ENTITLEMENT', 'ACCOUNT_TERMS', 'QUOTATION_REQUEST'])
    .optional(),
  recurringFrequency: z.enum(['NONE', 'QUARTERLY', 'BIANNUAL', 'ANNUAL']).default('NONE'),
});

export const AgencyBulkBookingSchema = z.object({
  idempotencyKey: z.string().trim().min(8).max(120),
  clientId: z.string().min(1),
  legalPayerClientId: z.string().min(1),
  invoiceRecipientName: z.string().trim().min(2).max(160),
  invoiceRecipientEmail: z.string().trim().email(),
  serviceId: z.string().min(1),
  propertyIds: z.array(z.string().min(1)).min(1).max(25),
  slotId: z.string().min(1),
  authorityToArrange: AuthoritySchema,
  statutoryNoticeAcknowledged: z.literal(true),
  termsAccepted: z.literal(true),
  termsVersion: z.string().min(3),
  privacyAccepted: z.literal(true),
  privacyVersion: z.string().min(3),
  accessInstructions: z.string().trim().min(3).max(1000),
  paymentTerms: z.enum(['ACCOUNT_TERMS', 'STRIPE_CHECKOUT']),
  recurringFrequency: z.enum(['NONE', 'QUARTERLY', 'BIANNUAL', 'ANNUAL']).default('NONE'),
});

export const RescheduleSchema = z.object({
  newSlotId: z.string().min(1),
  reason: z.string().trim().min(3).max(400),
});

export const CancelBookingSchema = z.object({
  reason: z.string().trim().min(3).max(400),
});

export const IssueQuoteSchema = z.object({
  amountCents: z.number().int().positive().max(10_000_000),
  scopeNotes: z.string().trim().min(5).max(2000),
  validDays: z.number().int().min(1).max(90).default(14),
});

export const RefundRequestSchema = z.object({
  amountCents: z.number().int().positive().optional(),
  reason: z.string().trim().min(4).max(400),
});

export const StaffAssignSchema = z.object({
  staffId: z.string().min(1),
});

export const SlotConfigSchema = z.object({
  slotDatePerth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startHourPerth: z.number().int().min(6).max(18),
  durationMinutes: z.number().int().min(30).max(240).default(90),
  capacityTotal: z.number().int().min(1).max(10),
  assignedStaffId: z.string().min(1).optional(),
});
