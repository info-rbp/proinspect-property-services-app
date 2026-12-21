-- Forward-only PostgreSQL translation of 0064_direct_inspection_booking_cash_terms.sql.

-- Source SHA-256: d427f0cd8a13c5bd89d762070671b51efa4428eaa6694d2a1335e44133652994

CREATE TABLE cash_payment_term_requests (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL,
  term_code TEXT NOT NULL CHECK(term_code IN('upon_booking','net_7','eom_7')),
  credit_limit_cents BIGINT CHECK(
  (term_code='upon_booking' AND credit_limit_cents IS NULL)
  OR (term_code IN('net_7','eom_7') AND credit_limit_cents IS NOT NULL
   AND credit_limit_cents BETWEEN 1 AND 100000000)
 ),
  reason TEXT NOT NULL CHECK(length(reason)>=8),
  status TEXT NOT NULL DEFAULT 'pending'
 CHECK(status IN('pending','approved','declined')),
  requested_by TEXT NOT NULL,
  reviewed_by TEXT,
  review_reference TEXT,
  created_at TEXT NOT NULL,
  reviewed_at TEXT
);

CREATE TABLE cash_client_terms (
  client_id TEXT PRIMARY KEY,
  term_code TEXT NOT NULL CHECK(term_code IN('upon_booking','net_7','eom_7')),
  credit_limit_cents BIGINT CHECK(
  (term_code='upon_booking' AND credit_limit_cents IS NULL)
  OR (term_code IN('net_7','eom_7') AND credit_limit_cents IS NOT NULL
   AND credit_limit_cents BETWEEN 1 AND 100000000)
 ),
  source_request_id TEXT NOT NULL UNIQUE,
  approved_by TEXT NOT NULL,
  approved_at TEXT NOT NULL
);

CREATE TABLE booking_intake_secrets (
  booking_id TEXT PRIMARY KEY,
  envelope TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE cash_booking_charges (
  booking_id TEXT PRIMARY KEY,
  payment_id TEXT NOT NULL UNIQUE,
  client_id TEXT NOT NULL,
  term_code TEXT NOT NULL CHECK(term_code IN('net_7','eom_7')),
  amount_ex_gst_cents BIGINT NOT NULL CHECK(amount_ex_gst_cents>0),
  gst_cents BIGINT NOT NULL CHECK(gst_cents>=0),
  status TEXT NOT NULL DEFAULT 'awaiting_service'
 CHECK(status IN('awaiting_service','ready_to_invoice','invoice_prepared','cancelled')),
  completed_at TEXT,
  period TEXT,
  invoice_id TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE cash_invoice_batches (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL,
  term_code TEXT NOT NULL CHECK(term_code IN('net_7','eom_7')),
  period TEXT NOT NULL,
  subtotal_cents BIGINT NOT NULL CHECK(subtotal_cents>0),
  gst_cents BIGINT NOT NULL CHECK(gst_cents>=0),
  total_cents BIGINT NOT NULL CHECK(total_cents=subtotal_cents+gst_cents),
  status TEXT NOT NULL DEFAULT 'prepared' CHECK(status IN('prepared','issued','paid','exception','void')),
  issued_at TEXT,
  due_at TEXT,
  provider_invoice_id TEXT UNIQUE,
  prepared_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(client_id,term_code,period,status)
);

CREATE TABLE cash_invoice_items (
  booking_id TEXT PRIMARY KEY,
  invoice_id TEXT NOT NULL
);

CREATE TABLE inspection_price_candidates (
  service_id TEXT PRIMARY KEY,
  source_document TEXT NOT NULL,
  source_row TEXT NOT NULL,
  source_label TEXT NOT NULL,
  candidate_ex_gst_cents BIGINT NOT NULL CHECK(candidate_ex_gst_cents > 0),
  review_status TEXT NOT NULL DEFAULT 'pending_review'
  CHECK(review_status IN('pending_review','approved','rejected')),
  recorded_at TEXT NOT NULL DEFAULT (pi_compat.strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE UNIQUE INDEX cash_terms_one_pending ON cash_payment_term_requests(client_id) WHERE status='pending';

CREATE INDEX cash_charges_status ON cash_booking_charges(client_id,status,period);

ALTER TABLE cash_payment_term_requests ADD FOREIGN KEY (reviewed_by) REFERENCES users (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE cash_payment_term_requests ADD FOREIGN KEY (requested_by) REFERENCES users (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE cash_payment_term_requests ADD FOREIGN KEY (client_id) REFERENCES clients (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE cash_client_terms ADD FOREIGN KEY (approved_by) REFERENCES users (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE cash_client_terms ADD FOREIGN KEY (source_request_id) REFERENCES cash_payment_term_requests (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE cash_client_terms ADD FOREIGN KEY (client_id) REFERENCES clients (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE booking_intake_secrets ADD FOREIGN KEY (booking_id) REFERENCES bookings (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE cash_booking_charges ADD FOREIGN KEY (client_id) REFERENCES clients (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE cash_booking_charges ADD FOREIGN KEY (payment_id) REFERENCES payments (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE cash_booking_charges ADD FOREIGN KEY (booking_id) REFERENCES bookings (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE cash_invoice_batches ADD FOREIGN KEY (prepared_by) REFERENCES users (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE cash_invoice_batches ADD FOREIGN KEY (client_id) REFERENCES clients (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE cash_invoice_items ADD FOREIGN KEY (invoice_id) REFERENCES cash_invoice_batches (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE cash_invoice_items ADD FOREIGN KEY (booking_id) REFERENCES cash_booking_charges (booking_id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE inspection_price_candidates ADD FOREIGN KEY (service_id) REFERENCES services (id) ON UPDATE NO ACTION ON DELETE NO ACTION;
