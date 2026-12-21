CREATE TABLE client_onboarding_sessions (
 id TEXT PRIMARY KEY,
 user_id TEXT UNIQUE NOT NULL REFERENCES users(id),
 firebase_uid TEXT UNIQUE,
 client_id TEXT UNIQUE REFERENCES clients(id),
 selected_flow TEXT CHECK(selected_flow IN ('ONB-RES-OWNER','ONB-RES-AGENCY')),
 approval_status TEXT NOT NULL DEFAULT 'not_required' CHECK(approval_status='not_required'),
 current_stage INTEGER NOT NULL DEFAULT 2 CHECK(current_stage BETWEEN 1 AND 6),
 completed_stages_json TEXT NOT NULL DEFAULT '[1]',
 draft_envelope TEXT,
 properties_deferred INTEGER NOT NULL DEFAULT 0 CHECK(properties_deferred IN (0,1)),
 subscription_intent TEXT NOT NULL DEFAULT 'none' CHECK(subscription_intent IN ('none','callback_requested')),
 review_confirmed_at TEXT,
 completed_at TEXT,
 revision INTEGER NOT NULL DEFAULT 0,
 updated_at TEXT NOT NULL
) STRICT;
