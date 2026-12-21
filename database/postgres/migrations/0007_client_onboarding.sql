-- Forward-only PostgreSQL translation of 0068_client_onboarding.sql.

-- Source SHA-256: bc2bc0a96c2302a65dbd49a27156094463d8f2433d4e0637bf818400b5c9026f

CREATE TABLE client_onboarding_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT UNIQUE NOT NULL,
  firebase_uid TEXT UNIQUE,
  client_id TEXT UNIQUE,
  selected_flow TEXT CHECK(selected_flow IN ('ONB-RES-OWNER','ONB-RES-AGENCY')),
  approval_status TEXT NOT NULL DEFAULT 'not_required' CHECK(approval_status='not_required'),
  current_stage BIGINT NOT NULL DEFAULT 2 CHECK(current_stage BETWEEN 1 AND 6),
  completed_stages_json TEXT NOT NULL DEFAULT '[1]',
  draft_envelope TEXT,
  properties_deferred BIGINT NOT NULL DEFAULT 0 CHECK(properties_deferred IN (0,1)),
  subscription_intent TEXT NOT NULL DEFAULT 'none' CHECK(subscription_intent IN ('none','callback_requested')),
  review_confirmed_at TEXT,
  completed_at TEXT,
  revision BIGINT NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

ALTER TABLE client_onboarding_sessions ADD FOREIGN KEY (client_id) REFERENCES clients (id) ON UPDATE NO ACTION ON DELETE NO ACTION;

ALTER TABLE client_onboarding_sessions ADD FOREIGN KEY (user_id) REFERENCES users (id) ON UPDATE NO ACTION ON DELETE NO ACTION;
