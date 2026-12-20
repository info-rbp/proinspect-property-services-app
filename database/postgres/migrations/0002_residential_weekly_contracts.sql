-- Forward-only PostgreSQL translation of 0063_residential_weekly_contracts.sql.

-- Source SHA-256: 1903ade6f535baa1b84414d547e339e7951cb8a433d1cf234a3cc20872427d0e

CREATE TABLE residential_subscription_contracts (
  billing_link_id TEXT PRIMARY KEY,
  plan_version TEXT NOT NULL CHECK(plan_version='residential-all-inclusive-weekly-2026-11'),
  weekly_ex_gst_cents BIGINT NOT NULL CHECK(weekly_ex_gst_cents=5000),
  currency TEXT NOT NULL CHECK(currency='AUD'),
  billing_unit TEXT NOT NULL CHECK(billing_unit='property'),
  initial_term_months BIGINT NOT NULL CHECK(initial_term_months=24),
  cancellation_notice_days BIGINT NOT NULL CHECK(cancellation_notice_days=60),
  accepted_by TEXT NOT NULL,
  accepted_at TEXT NOT NULL,
  starts_at TEXT
);

CREATE TABLE residential_cancellation_notices (
  billing_link_id TEXT PRIMARY KEY,
  requested_by TEXT NOT NULL,
  received_at TEXT NOT NULL,
  earliest_end_at TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_review' CHECK(status IN('pending_review','provider_scheduled','completed','withdrawn')),
  provider_reference TEXT,
  reviewed_by TEXT,
  reviewed_at TEXT,
  CHECK(status='pending_review' OR (provider_reference IS NOT NULL AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL AND reviewed_by!=requested_by))
);

ALTER TABLE residential_subscription_contracts ADD FOREIGN KEY (accepted_by) REFERENCES users (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE residential_subscription_contracts ADD FOREIGN KEY (billing_link_id) REFERENCES stripe_billing_links (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE residential_cancellation_notices ADD FOREIGN KEY (reviewed_by) REFERENCES users (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE residential_cancellation_notices ADD FOREIGN KEY (requested_by) REFERENCES users (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE residential_cancellation_notices ADD FOREIGN KEY (billing_link_id) REFERENCES residential_subscription_contracts (billing_link_id) ON UPDATE NO ACTION ON DELETE NO ACTION;

-- residential_contract_identity_immutable
CREATE FUNCTION pi_compat.residential_contract_identity_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
#variable_conflict use_column
BEGIN
  RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'CONTRACT_IMMUTABLE';
  RETURN NEW;
END $$;
CREATE TRIGGER pi_fwd_0063_residential_contract_identity_immut_17497a48 BEFORE UPDATE OF
 billing_link_id,plan_version,weekly_ex_gst_cents,currency,billing_unit,initial_term_months,cancellation_notice_days,accepted_by,accepted_at ON residential_subscription_contracts
  FOR EACH ROW EXECUTE FUNCTION pi_compat.residential_contract_identity_immutable();

-- residential_contract_start_immutable
CREATE FUNCTION pi_compat.residential_contract_start_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
#variable_conflict use_column
BEGIN
  IF (OLD.starts_at IS NOT NULL AND NEW.starts_at IS DISTINCT FROM OLD.starts_at) IS NOT TRUE THEN RETURN NEW; END IF;
  RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'CONTRACT_START_IMMUTABLE';
  RETURN NEW;
END $$;
CREATE TRIGGER pi_fwd_0063_residential_contract_start_immutabl_52be9a67 BEFORE UPDATE OF starts_at ON residential_subscription_contracts
  FOR EACH ROW EXECUTE FUNCTION pi_compat.residential_contract_start_immutable();

-- residential_contract_no_delete
CREATE FUNCTION pi_compat.residential_contract_no_delete() RETURNS trigger LANGUAGE plpgsql AS $$
#variable_conflict use_column
BEGIN
  RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'CONTRACT_IMMUTABLE';
  RETURN OLD;
END $$;
CREATE TRIGGER pi_fwd_0063_residential_contract_no_delete_53cc98c3 BEFORE DELETE ON residential_subscription_contracts
  FOR EACH ROW EXECUTE FUNCTION pi_compat.residential_contract_no_delete();

-- residential_notice_receipt_immutable
CREATE FUNCTION pi_compat.residential_notice_receipt_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
#variable_conflict use_column
BEGIN
  RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'NOTICE_RECEIPT_IMMUTABLE';
  RETURN NEW;
END $$;
CREATE TRIGGER pi_fwd_0063_residential_notice_receipt_immutabl_59c75de7 BEFORE UPDATE OF
 billing_link_id,requested_by,received_at,earliest_end_at,reason ON residential_cancellation_notices
  FOR EACH ROW EXECUTE FUNCTION pi_compat.residential_notice_receipt_immutable();

-- residential_notice_no_delete
CREATE FUNCTION pi_compat.residential_notice_no_delete() RETURNS trigger LANGUAGE plpgsql AS $$
#variable_conflict use_column
BEGIN
  RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'NOTICE_RECEIPT_IMMUTABLE';
  RETURN OLD;
END $$;
CREATE TRIGGER pi_fwd_0063_residential_notice_no_delete_54f47f9c BEFORE DELETE ON residential_cancellation_notices
  FOR EACH ROW EXECUTE FUNCTION pi_compat.residential_notice_no_delete();
