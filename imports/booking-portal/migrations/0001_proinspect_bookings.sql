-- ProInspect Bookings Canonical D1 / SQLite Schema Migration (0001)
-- Preserves stable string IDs (never spreadsheet row numbers) and separates
-- booking_status, payment_status, scheduling_status, and work_order_status.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS service_categories (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS services (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  category_id TEXT NOT NULL REFERENCES service_categories(id),
  service_group TEXT NOT NULL,
  name TEXT NOT NULL,
  short_summary TEXT NOT NULL,
  scope_summary TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL,
  buffer_minutes INTEGER NOT NULL DEFAULT 30,
  requires_quote INTEGER NOT NULL DEFAULT 0,
  direct_scheduling_allowed INTEGER NOT NULL DEFAULT 1,
  eligible_sectors_json TEXT NOT NULL,
  requirements_json TEXT NOT NULL,
  deliverables_json TEXT NOT NULL,
  preparation_notes TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS service_prices (
  id TEXT PRIMARY KEY,
  service_id TEXT NOT NULL REFERENCES services(id),
  sector TEXT NOT NULL,
  pricing_tier TEXT NOT NULL DEFAULT 'STANDARD',
  charging_unit TEXT NOT NULL DEFAULT 'PER_INSPECTION',
  base_amount_cents INTEGER NOT NULL,
  gst_classification TEXT NOT NULL DEFAULT 'GST_TAXABLE',
  gst_amount_cents INTEGER NOT NULL,
  total_amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'AUD',
  approval_status TEXT NOT NULL CHECK (approval_status IN ('APPROVED', 'PENDING_APPROVAL', 'BLOCKED')),
  effective_from TEXT NOT NULL,
  effective_to TEXT
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('CUSTOMER', 'AGENCY_USER', 'STAFF', 'ADMIN')),
  proinspect_subject_id TEXT NOT NULL UNIQUE,
  password_hash TEXT,
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS clients (
  id TEXT PRIMARY KEY,
  client_code TEXT NOT NULL UNIQUE,
  legal_name TEXT NOT NULL,
  trading_name TEXT NOT NULL,
  client_type TEXT NOT NULL CHECK (client_type IN ('INDIVIDUAL', 'COMPANY', 'AGENCY', 'STRATA')),
  abn TEXT NOT NULL,
  billing_email TEXT NOT NULL,
  account_terms_days INTEGER NOT NULL DEFAULT 0,
  account_terms_approved INTEGER NOT NULL DEFAULT 0,
  stripe_customer_id TEXT,
  billing_account_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS client_memberships (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  client_id TEXT NOT NULL REFERENCES clients(id),
  role TEXT NOT NULL CHECK (role IN ('OWNER', 'MANAGER', 'COORDINATOR', 'VIEWER')),
  can_book INTEGER NOT NULL DEFAULT 1,
  can_approve_spend INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  UNIQUE(user_id, client_id)
);

CREATE TABLE IF NOT EXISTS properties (
  id TEXT PRIMARY KEY,
  client_id TEXT REFERENCES clients(id),
  address_line_1 TEXT NOT NULL,
  suburb TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'WA',
  postcode TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT 'AU',
  sector TEXT NOT NULL CHECK (sector IN ('RESIDENTIAL', 'COMMERCIAL', 'STRATA')),
  bedrooms INTEGER,
  lot_or_unit TEXT,
  strata_plan_ref TEXT,
  access_notes_encrypted TEXT,
  key_reference TEXT,
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS subscription_products (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  stripe_product_id TEXT,
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS client_subscriptions (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL REFERENCES clients(id),
  subscription_product_id TEXT NOT NULL REFERENCES subscription_products(id),
  status TEXT NOT NULL CHECK (status IN ('ACTIVE', 'SUSPENDED', 'EXPIRED', 'HISTORICAL', 'CANCELLED')),
  stripe_subscription_id TEXT,
  period_start_utc TEXT NOT NULL,
  period_end_utc TEXT NOT NULL,
  restrictions_json TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS subscription_entitlements (
  id TEXT PRIMARY KEY,
  client_subscription_id TEXT NOT NULL REFERENCES client_subscriptions(id),
  service_id TEXT NOT NULL REFERENCES services(id),
  allowance_total INTEGER NOT NULL,
  allowance_used INTEGER NOT NULL DEFAULT 0,
  is_excluded INTEGER NOT NULL DEFAULT 0,
  overage_discount_pct INTEGER NOT NULL DEFAULT 0,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS availability_slots (
  id TEXT PRIMARY KEY,
  slot_date_perth TEXT NOT NULL,
  start_time_utc TEXT NOT NULL,
  end_time_utc TEXT NOT NULL,
  capacity_total INTEGER NOT NULL,
  capacity_reserved INTEGER NOT NULL DEFAULT 0,
  capacity_booked INTEGER NOT NULL DEFAULT 0,
  assigned_staff_id TEXT REFERENCES users(id),
  is_blocked INTEGER NOT NULL DEFAULT 0,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS reservation_holds (
  id TEXT PRIMARY KEY,
  slot_id TEXT NOT NULL REFERENCES availability_slots(id),
  service_id TEXT NOT NULL REFERENCES services(id),
  session_token TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL CHECK (status IN ('ACTIVE', 'CONVERTED', 'EXPIRED', 'RELEASED')),
  expires_at_utc TEXT NOT NULL,
  created_at_utc TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS service_orders (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  pathway TEXT NOT NULL CHECK (pathway IN ('GUEST', 'SUBSCRIPTION', 'AGENCY')),
  ordering_user_id TEXT REFERENCES users(id),
  authorising_client_id TEXT REFERENCES clients(id),
  legal_payer_client_id TEXT REFERENCES clients(id),
  invoice_recipient_name TEXT,
  invoice_recipient_email TEXT,
  payment_method_type TEXT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'AUD',
  subtotal_cents INTEGER NOT NULL,
  gst_cents INTEGER NOT NULL,
  total_cents INTEGER NOT NULL,
  pricing_authority_type TEXT NOT NULL,
  pricing_authority_id TEXT NOT NULL,
  stripe_checkout_session_id TEXT,
  stripe_payment_intent_id TEXT,
  stripe_mode TEXT NOT NULL CHECK (stripe_mode IN ('test', 'live')),
  idempotency_key TEXT NOT NULL UNIQUE,
  created_at_utc TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS service_order_lines (
  id TEXT PRIMARY KEY,
  service_order_id TEXT NOT NULL REFERENCES service_orders(id),
  service_id TEXT NOT NULL REFERENCES services(id),
  property_id TEXT NOT NULL REFERENCES properties(id),
  quantity INTEGER NOT NULL DEFAULT 1,
  unit_amount_cents INTEGER NOT NULL,
  gst_amount_cents INTEGER NOT NULL,
  total_amount_cents INTEGER NOT NULL,
  entitlement_applied_id TEXT REFERENCES subscription_entitlements(id)
);

CREATE TABLE IF NOT EXISTS bookings (
  id TEXT PRIMARY KEY,
  booking_reference TEXT NOT NULL UNIQUE,
  service_order_id TEXT NOT NULL REFERENCES service_orders(id),
  service_id TEXT NOT NULL REFERENCES services(id),
  property_id TEXT NOT NULL REFERENCES properties(id),
  client_id TEXT REFERENCES clients(id),
  pathway TEXT NOT NULL CHECK (pathway IN ('GUEST', 'SUBSCRIPTION', 'AGENCY')),
  sector TEXT NOT NULL CHECK (sector IN ('RESIDENTIAL', 'COMMERCIAL', 'STRATA')),
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  authority_to_arrange TEXT NOT NULL,
  statutory_notice_acknowledged INTEGER NOT NULL,
  terms_version TEXT NOT NULL,
  terms_accepted_at_utc TEXT NOT NULL,
  privacy_version TEXT NOT NULL,
  privacy_accepted_at_utc TEXT NOT NULL,
  marketing_opt_in INTEGER NOT NULL DEFAULT 0,
  access_instructions_encrypted TEXT NOT NULL,
  service_answers_json TEXT NOT NULL,
  booking_status TEXT NOT NULL,
  payment_status TEXT NOT NULL,
  scheduling_status TEXT NOT NULL,
  work_order_status TEXT NOT NULL,
  slot_id TEXT REFERENCES availability_slots(id),
  scheduled_start_utc TEXT,
  scheduled_end_utc TEXT,
  assigned_staff_id TEXT REFERENCES users(id),
  google_calendar_event_id TEXT,
  calendar_sync_status TEXT NOT NULL DEFAULT 'NOT_REQUIRED',
  email_verified INTEGER NOT NULL DEFAULT 0,
  recurring_frequency TEXT NOT NULL DEFAULT 'NONE',
  cancellation_reason TEXT,
  cancelled_at_utc TEXT,
  created_at_utc TEXT NOT NULL,
  updated_at_utc TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS guest_access_tokens (
  id TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL REFERENCES bookings(id),
  token_hash TEXT NOT NULL UNIQUE,
  purpose TEXT NOT NULL DEFAULT 'GUEST_BOOKING_MANAGEMENT',
  expires_at_utc TEXT NOT NULL,
  revoked_at_utc TEXT,
  last_used_at_utc TEXT,
  created_at_utc TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS email_verifications (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  verified_at_utc TEXT,
  expires_at_utc TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at_utc TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS quotations (
  id TEXT PRIMARY KEY,
  quote_number TEXT NOT NULL UNIQUE,
  booking_id TEXT NOT NULL REFERENCES bookings(id),
  service_id TEXT NOT NULL REFERENCES services(id),
  property_id TEXT NOT NULL REFERENCES properties(id),
  client_id TEXT REFERENCES clients(id),
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  scope_notes TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL CHECK (status IN ('REQUESTED', 'ISSUED', 'ACCEPTED', 'DECLINED', 'EXPIRED')),
  amount_cents INTEGER,
  gst_cents INTEGER,
  total_cents INTEGER,
  valid_until_utc TEXT,
  issued_by_staff_id TEXT REFERENCES users(id),
  accepted_at_utc TEXT,
  created_at_utc TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS work_orders (
  id TEXT PRIMARY KEY,
  work_order_number TEXT NOT NULL UNIQUE,
  booking_id TEXT NOT NULL UNIQUE REFERENCES bookings(id),
  client_id TEXT REFERENCES clients(id),
  property_id TEXT NOT NULL REFERENCES properties(id),
  service_id TEXT NOT NULL REFERENCES services(id),
  assigned_staff_id TEXT REFERENCES users(id),
  status TEXT NOT NULL CHECK (status IN ('OPEN', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')),
  scope_summary TEXT NOT NULL,
  access_summary_redacted TEXT NOT NULL,
  reporting_requirements TEXT NOT NULL,
  scheduled_start_utc TEXT,
  scheduled_end_utc TEXT,
  created_at_utc TEXT NOT NULL,
  updated_at_utc TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS booking_history (
  id TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL REFERENCES bookings(id),
  actor_type TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  from_state TEXT,
  to_state TEXT,
  details_json TEXT NOT NULL,
  created_at_utc TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS invoices (
  id TEXT PRIMARY KEY,
  invoice_number TEXT NOT NULL UNIQUE,
  service_order_id TEXT NOT NULL REFERENCES service_orders(id),
  booking_id TEXT NOT NULL REFERENCES bookings(id),
  legal_payer_client_id TEXT REFERENCES clients(id),
  recipient_name TEXT NOT NULL,
  recipient_email TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('DRAFT', 'ISSUED', 'PAID', 'VOID', 'REFUNDED')),
  subtotal_cents INTEGER NOT NULL,
  gst_cents INTEGER NOT NULL,
  total_cents INTEGER NOT NULL,
  due_at_utc TEXT NOT NULL,
  paid_at_utc TEXT,
  created_at_utc TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  service_order_id TEXT NOT NULL REFERENCES service_orders(id),
  booking_id TEXT NOT NULL REFERENCES bookings(id),
  provider TEXT NOT NULL CHECK (provider IN ('STRIPE', 'ACCOUNT_TERMS')),
  stripe_checkout_session_id TEXT,
  stripe_payment_intent_id TEXT,
  stripe_charge_id TEXT,
  stripe_mode TEXT NOT NULL CHECK (stripe_mode IN ('test', 'live')),
  amount_cents INTEGER NOT NULL,
  refunded_cents INTEGER NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'AUD',
  status TEXT NOT NULL CHECK (status IN ('PENDING', 'SUCCEEDED', 'FAILED', 'REFUNDED', 'PARTIALLY_REFUNDED')),
  created_at_utc TEXT NOT NULL,
  updated_at_utc TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS refunds (
  id TEXT PRIMARY KEY,
  payment_id TEXT NOT NULL REFERENCES payments(id),
  booking_id TEXT NOT NULL REFERENCES bookings(id),
  stripe_refund_id TEXT,
  amount_cents INTEGER NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('REQUESTED', 'APPROVED', 'SUCCEEDED', 'REJECTED')),
  requested_by TEXT NOT NULL,
  processed_by TEXT,
  created_at_utc TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS stripe_events (
  provider_event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  stripe_mode TEXT NOT NULL CHECK (stripe_mode IN ('test', 'live')),
  payload_json TEXT NOT NULL,
  processing_status TEXT NOT NULL CHECK (processing_status IN ('PROCESSED', 'IGNORED', 'FAILED')),
  error_message TEXT,
  processed_at_utc TEXT,
  created_at_utc TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL REFERENCES bookings(id),
  work_order_id TEXT NOT NULL REFERENCES work_orders(id),
  property_id TEXT NOT NULL REFERENCES properties(id),
  title TEXT NOT NULL,
  r2_object_key TEXT NOT NULL,
  issued_to_guest INTEGER NOT NULL DEFAULT 0,
  issued_at_utc TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS email_queue (
  id TEXT PRIMARY KEY,
  booking_id TEXT REFERENCES bookings(id),
  recipient_email TEXT NOT NULL,
  template_key TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  subject TEXT NOT NULL,
  body_preview TEXT NOT NULL,
  contains_access_secrets INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('QUEUED', 'SENT', 'FAILED', 'RETRY_SCHEDULED')),
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at_utc TEXT NOT NULL,
  sent_at_utc TEXT
);

CREATE TABLE IF NOT EXISTS integration_events (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  event_type TEXT NOT NULL,
  reference_id TEXT NOT NULL,
  status TEXT NOT NULL,
  detail TEXT NOT NULL,
  created_at_utc TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_type TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT NOT NULL,
  metadata_json TEXT NOT NULL,
  created_at_utc TEXT NOT NULL
);
