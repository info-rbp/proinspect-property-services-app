-- Forward-only PostgreSQL translation of 0067_co_living_onboarding.sql.

-- Source SHA-256: 4f37d1c948c7b54594e8c9faca4173eecafec87bf49ee35b2895473ae365c413

CREATE TABLE co_living_onboarding_projects (
  id TEXT PRIMARY KEY,
  property_id TEXT NOT NULL,
  client_id TEXT NOT NULL,
  stage TEXT NOT NULL DEFAULT 'enquiry' CHECK(stage IN('enquiry','site_visit','proposal','implementation','advertising','tenanted')),
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN('active','on_hold','withdrawn','completed')),
  objectives TEXT NOT NULL CHECK(length(trim(objectives)) BETWEEN 8 AND 2000),
  assigned_to TEXT,
  version BIGINT NOT NULL DEFAULT 1 CHECK(version>0),
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE co_living_onboarding_assessments (
  project_id TEXT PRIMARY KEY,
  visit_at TEXT,
  summary TEXT NOT NULL CHECK(length(trim(summary)) BETWEEN 8 AND 3000),
  internal_notes_envelope TEXT NOT NULL CHECK(length(internal_notes_envelope)>30),
  proposed_rooms BIGINT NOT NULL CHECK(proposed_rooms BETWEEN 1 AND 100),
  evidence_reference TEXT NOT NULL CHECK(length(trim(evidence_reference)) BETWEEN 8 AND 500),
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN('draft','reviewed')),
  updated_by TEXT NOT NULL,
  reviewed_by TEXT,
  updated_at TEXT NOT NULL,
  reviewed_at TEXT
);

CREATE TABLE co_living_onboarding_proposals (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  version BIGINT NOT NULL CHECK(version>0),
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN('draft','issued','accepted','declined','changes_requested','superseded')),
  traditional_weekly_cents BIGINT NOT NULL CHECK(traditional_weekly_cents>=0),
  room_weekly_cents BIGINT NOT NULL CHECK(room_weekly_cents>=0),
  parking_weekly_cents BIGINT NOT NULL CHECK(parking_weekly_cents>=0),
  furnishing_budget_cents BIGINT NOT NULL CHECK(furnishing_budget_cents>=0),
  works_budget_cents BIGINT NOT NULL CHECK(works_budget_cents>=0),
  management_fee_bp BIGINT NOT NULL DEFAULT 2500 CHECK(management_fee_bp=2500),
  utility_cap_of_fee_bp BIGINT NOT NULL DEFAULT 2500 CHECK(utility_cap_of_fee_bp=2500),
  assumptions TEXT NOT NULL CHECK(length(trim(assumptions)) BETWEEN 15 AND 3000),
  agreement_version TEXT NOT NULL CHECK(length(trim(agreement_version)) BETWEEN 3 AND 120),
  document_reference TEXT NOT NULL CHECK(length(trim(document_reference)) BETWEEN 8 AND 500),
  created_by TEXT NOT NULL,
  reviewed_by TEXT,
  created_at TEXT NOT NULL,
  issued_at TEXT,
  UNIQUE(project_id,version)
);

CREATE TABLE co_living_onboarding_decisions (
  id TEXT PRIMARY KEY,
  proposal_id TEXT NOT NULL UNIQUE,
  project_id TEXT NOT NULL,
  proposal_version BIGINT NOT NULL,
  decision TEXT NOT NULL CHECK(decision IN('approved','declined','changes_requested')),
  note TEXT NOT NULL CHECK(length(trim(note)) BETWEEN 3 AND 1000),
  actor_id TEXT NOT NULL,
  decided_at TEXT NOT NULL
);

CREATE TABLE co_living_onboarding_checks (
  project_id TEXT NOT NULL,
  code TEXT NOT NULL CHECK(length(code) BETWEEN 5 AND 80),
  stage TEXT NOT NULL CHECK(stage IN('enquiry','site_visit','proposal','implementation','advertising')),
  status TEXT NOT NULL CHECK(status IN('submitted','verified','rejected')),
  evidence_reference TEXT NOT NULL CHECK(length(trim(evidence_reference)) BETWEEN 8 AND 500),
  submitted_by TEXT NOT NULL,
  reviewed_by TEXT,
  submitted_at TEXT NOT NULL,
  reviewed_at TEXT,
  PRIMARY KEY(project_id,code)
);

CREATE TABLE co_living_onboarding_tasks (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  stage TEXT NOT NULL CHECK(stage IN('enquiry','site_visit','proposal','implementation','advertising','tenanted')),
  title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 5 AND 240),
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN('open','blocked','completed')),
  due_at TEXT,
  owner_visible BIGINT NOT NULL DEFAULT 1 CHECK(owner_visible IN(0,1)),
  evidence_reference TEXT,
  created_by TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE co_living_onboarding_items (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  space_label TEXT NOT NULL CHECK(length(trim(space_label)) BETWEEN 2 AND 100),
  item_name TEXT NOT NULL CHECK(length(trim(item_name)) BETWEEN 3 AND 180),
  supplier TEXT NOT NULL CHECK(length(trim(supplier)) BETWEEN 2 AND 160),
  quantity BIGINT NOT NULL CHECK(quantity BETWEEN 1 AND 100),
  unit_cost_cents BIGINT NOT NULL CHECK(unit_cost_cents BETWEEN 0 AND 100000000),
  actual_total_cents BIGINT CHECK(actual_total_cents BETWEEN 0 AND 100000000),
  status TEXT NOT NULL DEFAULT 'planned' CHECK(status IN('planned','quoted','ordered','delivered','installed')),
  receipt_reference TEXT,
  warranty_reference TEXT,
  updated_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE co_living_onboarding_variations (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  description TEXT NOT NULL CHECK(length(trim(description)) BETWEEN 8 AND 500),
  extra_budget_cents BIGINT NOT NULL CHECK(extra_budget_cents BETWEEN 1 AND 100000000),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN('pending','approved','declined')),
  requested_by TEXT NOT NULL,
  decided_by TEXT,
  created_at TEXT NOT NULL,
  decided_at TEXT
);

CREATE TABLE co_living_onboarding_events (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  action TEXT NOT NULL CHECK(length(action) BETWEEN 5 AND 100),
  detail TEXT NOT NULL CHECK(length(detail) BETWEEN 1 AND 1000),
  request_key TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE co_living_onboarding_listing_links (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  listing_id TEXT NOT NULL,
  evidence_reference TEXT NOT NULL CHECK(length(trim(evidence_reference)) BETWEEN 8 AND 500),
  linked_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(project_id,listing_id)
);

CREATE UNIQUE INDEX co_living_onboarding_one_active ON co_living_onboarding_projects(property_id)
 WHERE status IN('active','on_hold');

CREATE INDEX co_living_onboarding_client ON co_living_onboarding_projects(client_id,updated_at);

CREATE UNIQUE INDEX co_living_onboarding_one_issued ON co_living_onboarding_proposals(project_id)
 WHERE status='issued';

CREATE INDEX co_living_onboarding_tasks_by_project ON co_living_onboarding_tasks(project_id,stage,status);

CREATE INDEX co_living_onboarding_items_by_project ON co_living_onboarding_items(project_id,status);

CREATE INDEX co_living_onboarding_variations_by_project ON co_living_onboarding_variations(project_id,status);

CREATE UNIQUE INDEX co_living_onboarding_event_request ON co_living_onboarding_events(project_id,request_key)
 WHERE request_key IS NOT NULL;

CREATE INDEX co_living_onboarding_events_by_project ON co_living_onboarding_events(project_id,created_at);

CREATE INDEX co_living_onboarding_listing_by_project ON co_living_onboarding_listing_links(project_id,listing_id);

ALTER TABLE co_living_onboarding_projects ADD FOREIGN KEY (created_by) REFERENCES users (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE co_living_onboarding_projects ADD FOREIGN KEY (assigned_to) REFERENCES users (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE co_living_onboarding_projects ADD FOREIGN KEY (client_id) REFERENCES clients (id) ON UPDATE NO ACTION ON DELETE RESTRICT;

ALTER TABLE co_living_onboarding_projects ADD FOREIGN KEY (property_id) REFERENCES properties (id) ON UPDATE NO ACTION ON DELETE RESTRICT;

ALTER TABLE co_living_onboarding_assessments ADD FOREIGN KEY (reviewed_by) REFERENCES users (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE co_living_onboarding_assessments ADD FOREIGN KEY (updated_by) REFERENCES users (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE co_living_onboarding_assessments ADD FOREIGN KEY (project_id) REFERENCES co_living_onboarding_projects (id) ON UPDATE NO ACTION ON DELETE RESTRICT;

ALTER TABLE co_living_onboarding_proposals ADD FOREIGN KEY (reviewed_by) REFERENCES users (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE co_living_onboarding_proposals ADD FOREIGN KEY (created_by) REFERENCES users (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE co_living_onboarding_proposals ADD FOREIGN KEY (project_id) REFERENCES co_living_onboarding_projects (id) ON UPDATE NO ACTION ON DELETE RESTRICT;

ALTER TABLE co_living_onboarding_decisions ADD FOREIGN KEY (actor_id) REFERENCES users (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE co_living_onboarding_decisions ADD FOREIGN KEY (project_id) REFERENCES co_living_onboarding_projects (id) ON UPDATE NO ACTION ON DELETE RESTRICT;

ALTER TABLE co_living_onboarding_decisions ADD FOREIGN KEY (proposal_id) REFERENCES co_living_onboarding_proposals (id) ON UPDATE NO ACTION ON DELETE RESTRICT;

ALTER TABLE co_living_onboarding_checks ADD FOREIGN KEY (reviewed_by) REFERENCES users (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE co_living_onboarding_checks ADD FOREIGN KEY (submitted_by) REFERENCES users (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE co_living_onboarding_checks ADD FOREIGN KEY (project_id) REFERENCES co_living_onboarding_projects (id) ON UPDATE NO ACTION ON DELETE RESTRICT;

ALTER TABLE co_living_onboarding_tasks ADD FOREIGN KEY (updated_by) REFERENCES users (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE co_living_onboarding_tasks ADD FOREIGN KEY (created_by) REFERENCES users (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE co_living_onboarding_tasks ADD FOREIGN KEY (project_id) REFERENCES co_living_onboarding_projects (id) ON UPDATE NO ACTION ON DELETE RESTRICT;

ALTER TABLE co_living_onboarding_items ADD FOREIGN KEY (updated_by) REFERENCES users (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE co_living_onboarding_items ADD FOREIGN KEY (project_id) REFERENCES co_living_onboarding_projects (id) ON UPDATE NO ACTION ON DELETE RESTRICT;

ALTER TABLE co_living_onboarding_variations ADD FOREIGN KEY (decided_by) REFERENCES users (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE co_living_onboarding_variations ADD FOREIGN KEY (requested_by) REFERENCES users (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE co_living_onboarding_variations ADD FOREIGN KEY (project_id) REFERENCES co_living_onboarding_projects (id) ON UPDATE NO ACTION ON DELETE RESTRICT;

ALTER TABLE co_living_onboarding_events ADD FOREIGN KEY (actor_id) REFERENCES users (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE co_living_onboarding_events ADD FOREIGN KEY (project_id) REFERENCES co_living_onboarding_projects (id) ON UPDATE NO ACTION ON DELETE RESTRICT;

ALTER TABLE co_living_onboarding_listing_links ADD FOREIGN KEY (linked_by) REFERENCES users (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE co_living_onboarding_listing_links ADD FOREIGN KEY (listing_id) REFERENCES leasing_listings (id) ON UPDATE NO ACTION ON DELETE RESTRICT;

ALTER TABLE co_living_onboarding_listing_links ADD FOREIGN KEY (project_id) REFERENCES co_living_onboarding_projects (id) ON UPDATE NO ACTION ON DELETE RESTRICT;

-- co_living_onboarding_residential
CREATE FUNCTION pi_compat.co_living_onboarding_residential() RETURNS trigger LANGUAGE plpgsql AS $$
#variable_conflict use_column
BEGIN
  IF (NOT EXISTS
 (SELECT 1 FROM properties WHERE id=NEW.property_id AND sector='residential' AND archived_at IS NULL)) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'CO_LIVING_RESIDENTIAL_ONLY';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER pi_fwd_0067_co_living_onboarding_residential_c1cd46e2 BEFORE INSERT ON co_living_onboarding_projects
  FOR EACH ROW EXECUTE FUNCTION pi_compat.co_living_onboarding_residential();

-- co_living_onboarding_assessment_independent
CREATE FUNCTION pi_compat.co_living_onboarding_assessment_independent() RETURNS trigger LANGUAGE plpgsql AS $$
#variable_conflict use_column
BEGIN
  IF (NEW.status='reviewed' AND OLD.status!='reviewed') IS NOT TRUE THEN RETURN NEW; END IF;
  IF (NEW.reviewed_by IS NULL OR NEW.reviewed_by=OLD.updated_by) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'INDEPENDENT_REVIEW_REQUIRED';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER pi_fwd_0067_co_living_onboarding_assessment_ind_a1c25b81 BEFORE UPDATE OF status ON co_living_onboarding_assessments
  FOR EACH ROW EXECUTE FUNCTION pi_compat.co_living_onboarding_assessment_independent();

-- co_living_onboarding_proposal_immutable
CREATE FUNCTION pi_compat.co_living_onboarding_proposal_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
#variable_conflict use_column
BEGIN
  RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'PROPOSAL_IMMUTABLE';
  RETURN NEW;
END $$;
CREATE TRIGGER pi_fwd_0067_co_living_onboarding_proposal_immut_b916a72e BEFORE UPDATE OF
 project_id,version,traditional_weekly_cents,room_weekly_cents,parking_weekly_cents,
 furnishing_budget_cents,works_budget_cents,management_fee_bp,utility_cap_of_fee_bp,
 assumptions,agreement_version,document_reference,created_by,created_at ON co_living_onboarding_proposals
  FOR EACH ROW EXECUTE FUNCTION pi_compat.co_living_onboarding_proposal_immutable();

-- co_living_onboarding_proposal_review
CREATE FUNCTION pi_compat.co_living_onboarding_proposal_review() RETURNS trigger LANGUAGE plpgsql AS $$
#variable_conflict use_column
BEGIN
  IF (NEW.status='issued' AND OLD.status!='issued') IS NOT TRUE THEN RETURN NEW; END IF;
  IF (NEW.reviewed_by IS NULL OR NEW.reviewed_by=OLD.created_by) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'INDEPENDENT_REVIEW_REQUIRED';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER pi_fwd_0067_co_living_onboarding_proposal_revie_1192a546 BEFORE UPDATE OF status ON co_living_onboarding_proposals
  FOR EACH ROW EXECUTE FUNCTION pi_compat.co_living_onboarding_proposal_review();

-- co_living_onboarding_decision_immutable
CREATE FUNCTION pi_compat.co_living_onboarding_decision_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
#variable_conflict use_column
BEGIN
  RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'DECISION_IMMUTABLE';
  RETURN NEW;
END $$;
CREATE TRIGGER pi_fwd_0067_co_living_onboarding_decision_immut_af81b213 BEFORE UPDATE ON co_living_onboarding_decisions
  FOR EACH ROW EXECUTE FUNCTION pi_compat.co_living_onboarding_decision_immutable();

-- co_living_onboarding_decision_no_delete
CREATE FUNCTION pi_compat.co_living_onboarding_decision_no_delete() RETURNS trigger LANGUAGE plpgsql AS $$
#variable_conflict use_column
BEGIN
  RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'DECISION_IMMUTABLE';
  RETURN OLD;
END $$;
CREATE TRIGGER pi_fwd_0067_co_living_onboarding_decision_no_de_2c2be30f BEFORE DELETE ON co_living_onboarding_decisions
  FOR EACH ROW EXECUTE FUNCTION pi_compat.co_living_onboarding_decision_no_delete();

-- co_living_onboarding_check_independent
CREATE FUNCTION pi_compat.co_living_onboarding_check_independent() RETURNS trigger LANGUAGE plpgsql AS $$
#variable_conflict use_column
BEGIN
  IF (NEW.status='verified' AND OLD.status!='verified') IS NOT TRUE THEN RETURN NEW; END IF;
  IF (NEW.reviewed_by IS NULL OR NEW.reviewed_by=OLD.submitted_by) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'INDEPENDENT_REVIEW_REQUIRED';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER pi_fwd_0067_co_living_onboarding_check_independ_315cab7a BEFORE UPDATE OF status ON co_living_onboarding_checks
  FOR EACH ROW EXECUTE FUNCTION pi_compat.co_living_onboarding_check_independent();

-- co_living_onboarding_variation_immutable
CREATE FUNCTION pi_compat.co_living_onboarding_variation_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
#variable_conflict use_column
BEGIN
  RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'VARIATION_IMMUTABLE';
  RETURN NEW;
END $$;
CREATE TRIGGER pi_fwd_0067_co_living_onboarding_variation_immu_65c222be BEFORE UPDATE OF
 project_id,description,extra_budget_cents,requested_by,created_at ON co_living_onboarding_variations
  FOR EACH ROW EXECUTE FUNCTION pi_compat.co_living_onboarding_variation_immutable();

-- co_living_onboarding_event_immutable
CREATE FUNCTION pi_compat.co_living_onboarding_event_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
#variable_conflict use_column
BEGIN
  RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'EVENT_IMMUTABLE';
  RETURN NEW;
END $$;
CREATE TRIGGER pi_fwd_0067_co_living_onboarding_event_immutabl_d94ccf09 BEFORE UPDATE ON co_living_onboarding_events
  FOR EACH ROW EXECUTE FUNCTION pi_compat.co_living_onboarding_event_immutable();

-- co_living_onboarding_event_no_delete
CREATE FUNCTION pi_compat.co_living_onboarding_event_no_delete() RETURNS trigger LANGUAGE plpgsql AS $$
#variable_conflict use_column
BEGIN
  RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'EVENT_IMMUTABLE';
  RETURN OLD;
END $$;
CREATE TRIGGER pi_fwd_0067_co_living_onboarding_event_no_delet_c55426ec BEFORE DELETE ON co_living_onboarding_events
  FOR EACH ROW EXECUTE FUNCTION pi_compat.co_living_onboarding_event_no_delete();

-- co_living_onboarding_item_budget_guard
CREATE FUNCTION pi_compat.co_living_onboarding_item_budget_guard() RETURNS trigger LANGUAGE plpgsql AS $$
#variable_conflict use_column
BEGIN
  IF (NEW.status IN('ordered','delivered','installed')) IS NOT TRUE THEN RETURN NEW; END IF;
  IF ((
    SELECT COALESCE(SUM(COALESCE(actual_total_cents,unit_cost_cents*quantity)),0)
    FROM co_living_onboarding_items
    WHERE project_id=NEW.project_id AND id!=NEW.id AND status IN('ordered','delivered','installed')
  ) + COALESCE(NEW.actual_total_cents,NEW.unit_cost_cents*NEW.quantity) >
    (SELECT COALESCE(MAX(furnishing_budget_cents+works_budget_cents),0)
     FROM co_living_onboarding_proposals
     WHERE project_id=NEW.project_id AND status='accepted') +
    (SELECT COALESCE(SUM(extra_budget_cents),0)
     FROM co_living_onboarding_variations
     WHERE project_id=NEW.project_id AND status='approved')) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'BUDGET_APPROVAL_REQUIRED';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER pi_fwd_0067_co_living_onboarding_item_budget_gu_eabcbc9a BEFORE UPDATE OF status,actual_total_cents ON co_living_onboarding_items
  FOR EACH ROW EXECUTE FUNCTION pi_compat.co_living_onboarding_item_budget_guard();

-- co_living_onboarding_decision_matches_proposal
CREATE FUNCTION pi_compat.co_living_onboarding_decision_matches_proposal() RETURNS trigger LANGUAGE plpgsql AS $$
#variable_conflict use_column
BEGIN
  IF (NOT EXISTS (
    SELECT 1 FROM co_living_onboarding_proposals p
    WHERE p.id=NEW.proposal_id AND p.project_id=NEW.project_id
      AND p.version=NEW.proposal_version AND
      ((NEW.decision='approved' AND p.status='accepted')
      OR (NEW.decision='declined' AND p.status='declined')
      OR (NEW.decision='changes_requested' AND p.status='changes_requested'))
  )) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'PROPOSAL_DECISION_MISMATCH';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER pi_fwd_0067_co_living_onboarding_decision_match_16b25580 BEFORE INSERT ON co_living_onboarding_decisions
  FOR EACH ROW EXECUTE FUNCTION pi_compat.co_living_onboarding_decision_matches_proposal();
