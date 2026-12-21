export type SectorType = 'RESIDENTIAL' | 'COMMERCIAL' | 'STRATA';

export type BookingPathway = 'GUEST' | 'SUBSCRIPTION' | 'AGENCY';

export type BookingStatus =
  | 'DRAFT'
  | 'AWAITING_VERIFICATION'
  | 'AWAITING_QUOTE'
  | 'AWAITING_PAYMENT'
  | 'AWAITING_APPROVAL'
  | 'CONFIRMED'
  | 'SCHEDULED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'RESCHEDULED'
  | 'FAILED';

export type PaymentStatus =
  | 'NOT_REQUIRED'
  | 'INCLUDED_IN_SUBSCRIPTION'
  | 'UNPAID'
  | 'PENDING'
  | 'PAID'
  | 'ACCOUNT_TERMS'
  | 'PARTIALLY_REFUNDED'
  | 'REFUNDED'
  | 'FAILED';

export type SchedulingStatus =
  | 'UNSCHEDULED'
  | 'HELD'
  | 'SCHEDULED'
  | 'RESCHEDULED'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'COMPLETED';

export type WorkOrderStatus =
  | 'NOT_CREATED'
  | 'OPEN'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED';

export type PriceApprovalStatus = 'APPROVED' | 'PENDING_APPROVAL' | 'BLOCKED';

export type GstClassification = 'GST_TAXABLE' | 'GST_FREE' | 'INPUT_TAXED';

export type SubscriptionStatus =
  | 'ACTIVE'
  | 'SUSPENDED'
  | 'EXPIRED'
  | 'HISTORICAL'
  | 'CANCELLED';

export type UserRole = 'CUSTOMER' | 'AGENCY_USER' | 'STAFF' | 'ADMIN';

export type AuthorityRole =
  | 'OWNER'
  | 'MANAGING_AGENT'
  | 'STRATA_MANAGER'
  | 'AUTHORISED_REPRESENTATIVE';

export interface ServiceCategory {
  id: string;
  code: string;
  name: string;
  description: string;
  sortOrder: number;
}

export interface ServicePrice {
  id: string;
  serviceId: string;
  sector: SectorType;
  pricingTier: 'STANDARD' | 'AGENCY_CONTRACT';
  chargingUnit: 'PER_INSPECTION' | 'PER_HOUR' | 'PER_ATTENDANCE';
  baseAmountCents: number;
  gstClassification: GstClassification;
  gstAmountCents: number;
  totalAmountCents: number;
  currency: 'AUD';
  approvalStatus: PriceApprovalStatus;
  effectiveFrom: string;
  effectiveTo: string | null;
}

export interface ServiceQuestion {
  id: string;
  label: string;
  type: 'text' | 'number' | 'select' | 'boolean';
  required: boolean;
  options?: string[];
  helpText?: string;
}

export interface ProInspectService {
  id: string;
  code: string;
  categoryId: string;
  categoryName: string;
  serviceGroup: string;
  name: string;
  shortSummary: string;
  scopeSummary: string;
  durationMinutes: number;
  bufferMinutes: number;
  requiresQuote: boolean;
  directSchedulingAllowed: boolean;
  eligibleSectors: SectorType[];
  requirements: ServiceQuestion[];
  deliverables: string[];
  preparationNotes: string;
  prices: ServicePrice[];
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: UserRole;
  proinspectSubjectId: string;
}

export interface ClientAccount {
  id: string;
  clientCode: string;
  legalName: string;
  tradingName: string;
  clientType: 'INDIVIDUAL' | 'COMPANY' | 'AGENCY' | 'STRATA';
  abn: string;
  billingEmail: string;
  accountTermsDays: number;
  accountTermsApproved: boolean;
  stripeCustomerId: string | null;
  membershipRole: 'OWNER' | 'MANAGER' | 'COORDINATOR' | 'VIEWER';
  canBook: boolean;
  canApproveSpend: boolean;
}

export interface PropertyRecord {
  id: string;
  clientId: string;
  addressLine1: string;
  suburb: string;
  state: 'WA';
  postcode: string;
  sector: SectorType;
  bedrooms: number | null;
  lotOrUnit: string | null;
  strataPlanRef: string | null;
  keyReference: string | null;
}

export interface SubscriptionEntitlement {
  id: string;
  serviceId: string;
  serviceCode: string;
  serviceName: string;
  allowanceTotal: number;
  allowanceUsed: number;
  allowanceRemaining: number;
  isExcluded: boolean;
  overageDiscountPct: number;
  notes: string | null;
}

export interface ClientSubscriptionSummary {
  id: string;
  clientId: string;
  productCode: string;
  productName: string;
  status: SubscriptionStatus;
  stripeSubscriptionId: string | null;
  periodStartUtc: string;
  periodEndUtc: string;
  restrictions: string[];
  entitlements: SubscriptionEntitlement[];
}

export interface AvailabilitySlot {
  id: string;
  slotDatePerth: string;
  startTimeUtc: string;
  endTimeUtc: string;
  capacityTotal: number;
  capacityReserved: number;
  capacityBooked: number;
  capacityAvailable: number;
  assignedStaffId: string | null;
  assignedStaffName: string | null;
  isBlocked: boolean;
}

export interface BookingSummary {
  id: string;
  bookingReference: string;
  serviceOrderId: string;
  serviceId: string;
  serviceCode: string;
  serviceName: string;
  propertyId: string;
  propertyAddress: string;
  suburb: string;
  postcode: string;
  clientId: string | null;
  clientName: string | null;
  pathway: BookingPathway;
  sector: SectorType;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  authorityToArrange: AuthorityRole;
  statutoryNoticeAcknowledged: boolean;
  termsVersion: string;
  termsAcceptedAtUtc: string;
  privacyVersion: string;
  privacyAcceptedAtUtc: string;
  bookingStatus: BookingStatus;
  paymentStatus: PaymentStatus;
  schedulingStatus: SchedulingStatus;
  workOrderStatus: WorkOrderStatus;
  workOrderNumber: string | null;
  assignedStaffId: string | null;
  assignedStaffName: string | null;
  scheduledStartUtc: string | null;
  scheduledEndUtc: string | null;
  calendarSyncStatus: string;
  googleCalendarEventId: string | null;
  emailVerified: boolean;
  subtotalCents: number;
  gstCents: number;
  totalCents: number;
  currency: 'AUD';
  preparationNotes: string;
  createdAtUtc: string;
}

export interface IntegrationReadiness {
  productionReady: boolean;
  environment: string;
  stripeMode: 'test' | 'live';
  stripeConfigured: boolean;
  stripeWebhookConfigured: boolean;
  proinspectApiConnected: boolean;
  googleCalendarConnected: boolean;
  emailProviderConnected: boolean;
  inaccessibleExternalResources: Array<{
    name: string;
    url: string;
    reason: string;
  }>;
  adaptersActive: string[];
  requiredProductionCredentials: string[];
}
