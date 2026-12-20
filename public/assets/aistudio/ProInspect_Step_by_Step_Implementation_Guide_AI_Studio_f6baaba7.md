# ProInspect Property Services — Step-by-Step Implementation Guide (Stages 2–4)

**Purpose:** A practical, linear, step-by-step guide to finish the core consolidated **ProInspect Property Services** application using **Google AI Studio (Build mode)** and **GitHub Actions**.  
**What changed from the older 1,538-line spec:** All duplicate scaffolding, unapproved commercial features, and dense governance tables have been removed or deferred so you can follow **one clear sequence from Step 0 to Phase 5** and get a clean, working, tested Google Cloud-ready application.

---

## Quick Context (Read Once)

- **Repository:** `info-rbp/proinspect-property-services-app` (GitHub repo ID `1504049913`, owner ID `235419395`)
- **Working branch to build from:** `integration/master-application-consolidation` (`b3c1aa7`) — **NOT `main`**.
- **Default branch (`main` at `0c974b6`):** Contains three divergent commits (`3ce4604`, `ce5a8d8`, `54cb596`) pushed directly from AI Studio. We will copy only the good pieces into `integration/master-application-consolidation` and leave the bad ones behind.
- **Keep this stack (already verified in Stage 1, S2-001, and S2-002):**
  - Node.js `22.22.0` + `pnpm 10.17.1` (keep `.node-version`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`)
  - Single Google Cloud runtime: `apps/platform/node/`
  - Single Terraform / Cloud Build folder: `infra/gcp/` (`australia-southeast1`, Sydney)
  - Single PostgreSQL 17 database: `database/postgres/migrations/` (`0001_platform.sql` immutable + forward `0002`–`0006`)
- **What is already working on `integration/master-application-consolidation` (do not redo):**
  - Stage 1 environment & ADR-0002 Google Cloud-only build (no `@cloudflare/vite-plugin`, no `cloudflare:` imports)
  - `S2-001` route/API/test inventory (PR #3, CI green)
  - `S2-002` automated checks + PostgreSQL 17 suites: **10/10** transactions, **9/9** phase-2 parity, **2/2** Node proof, **1/1** GCS contract (PR #4, CI green at `b3c1aa7`)
  - `Google Cloud foundation` CI green; ClamAV `private-scanner` CI green
  - Registered booking entry extended for landlord, property manager, commercial, and strata manager workspaces (PR #2)

---

## Step 0: Prepare GitHub & Google AI Studio (Do This First, Manually — ~5 Minutes)

These are GitHub/AI Studio settings, so you must do them yourself before running any code phases.

1. **Make the repository Private**
   - In GitHub, go to **Settings → General → Danger Zone → Change repository visibility → Private**.
   - Confirm the GitHub connector still has access if you want automated reviews later.
2. **Block direct pushes to `main`**
   - Go to **Settings → Rules → Rulesets → New ruleset → New branch ruleset**.
   - Name: `Protect main branch` | Enforcement: `Active` | Target: include `main` (`refs/heads/main`).
   - Turn on: **Restrict deletions**, **Block force pushes**, and **Require a pull request before merging** (`0` approvals if working solo, `1` if you want a second reviewer).
   - Click **Create**.
3. **Create a clean feature branch from `integration/master-application-consolidation`**
   - In GitHub, switch the branch dropdown to `integration/master-application-consolidation`.
   - Type `reconcile/main-into-integration-20261220` and click **Create branch from integration/master-application-consolidation**.
4. **Point Google AI Studio at the right branch**
   - Open **Google AI Studio → Build**.
   - Click **Add files (+) → Import from GitHub** → choose `info-rbp/proinspect-property-services-app` → select **`reconcile/main-into-integration-20261220`** (never `main`).
   - Upload this guide (`ProInspect_Step_by_Step_Implementation_Guide_AI_Studio.md`).
5. **Run this quick sanity check before making any edits**
   Ask AI Studio to confirm all of these exist in the workspace:
   - `package.json` (uses `pnpm`, not `npm`), `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `.node-version`
   - `apps/platform/node/server.mjs` and `apps/platform/node/google/application.mjs`
   - `infra/gcp/foundation/main.tf` and `infra/gcp/cloudbuild.yaml`
   - `database/postgres/migrations/0001_platform.sql` through `0006_co_living_onboarding.sql`
   - `tests/runtime/invoice-delivery.mjs`, `tests/runtime/reporting.mjs`, `tests/runtime/commercial.mjs`
   - **Stop if any are missing** — re-import from the correct branch before continuing.

> **Important rule for every phase below:** Google AI Studio's sandbox has no live PostgreSQL 17, Docker, Terraform, `gcloud`, or Stripe test credentials. **Push every phase to its own feature branch, open a PR into `integration/master-application-consolidation`, and rely on GitHub Actions CI as the source of truth for pass/fail.** Never enable billing, run `terraform apply`, change DNS, or turn on live Stripe.

---

## Phase 1: Bring Over Only the Good Changes from `main` & Fix Bot Verification

**Branch:** `reconcile/main-into-integration-20261220` (PR into `integration/master-application-consolidation`)  
**Goal:** Salvage the working UI/timezone/bot-protection improvements from `main` (`ce5a8d8`, `54cb596`) without importing the broken `npm` migration, duplicate server files, or Cloudflare shim.

### Step 1.1 — Know what to SKIP (do NOT copy these from `main`)
Leave all of these **out** of `integration/master-application-consolidation`:
- `package.json` (`npm`/`npx` switch, port `3000`) and deletions of `.node-version` and `pnpm-workspace.yaml` (from `3ce4604`)
- `scripts/dev.mjs` and `public/assets/aistudio/*`
- `apps/platform/server/cloudflare-workers-shim.ts` (contradicts ADR-0002)
- `apps/platform/vite.gcp.config.ts` (uses the Cloudflare shim)
- `apps/platform/server/gcp-server.mjs` (duplicates `apps/platform/node/server.mjs`; uses stubbed task/cron handlers, `tokeninfo`, and spoofable `x-forwarded-for` rate limit)
- `apps/platform/server/node-entry.ts` (passes `{}` to `PostgresD1Adapter` and defaults to `australia-southeast2`)
- Root `Dockerfile`, `.dockerignore`, `cloudbuild.yaml`, and `infra/terraform/*` (duplicates `apps/platform/node/Dockerfile` and `infra/gcp/`)
- `tests/gcp-server.test.ts` (tests the dropped server)

### Step 1.2 — Copy the safe UI, favicon, and timezone fixes
Port these exact changes from `main` (`ce5a8d8` and `54cb596`):
1. **`Australia/Perth` date formatting** across the ~16 route files updated in `ce5a8d8` (preserve existing route logic on `integration`).
2. **Booking intent title** in `apps/platform/app/routes/booking-intent.tsx`.
3. **Favicon & root nonce wiring:** copy `apps/platform/public/favicon.svg` and update `apps/platform/app/root.tsx` so scripts receive the server-generated CSP `nonce` from `runtimeContext` (never from a client header).
4. **Marketing navigation & mobile drawer:** apply changes from `apps/marketing/app/components/site-chrome.tsx` and `packages/ui/marketing-rebuild-nav.css` so `/book` and `/client` stay visible on desktop and pinned at the top of the mobile menu drawer.

### Step 1.3 — Add and FIX centralized bot protection
Copy `packages/security/bot-protection.ts` and `apps/platform/worker/features/bot-guard.server.ts` from `main` (`54cb596`), then apply these **two security fixes**:

1. **Fail closed when `hostname` is missing on reCAPTCHA Enterprise.**  
   In `packages/security/bot-protection.ts`, replace the current check:
   ```ts
   // BEFORE (bug: silently passes if hostname is missing)
   if (
     allowedHosts?.length &&
     body.tokenProperties.hostname &&
     !allowedHosts.includes(body.tokenProperties.hostname.toLowerCase())
   ) {
     return { ok: false, provider: 'recaptcha_enterprise', reason: 'HOSTNAME_MISMATCH' };
   }

   // AFTER (fail closed if hostname is missing OR mismatched)
   if (
     allowedHosts?.length &&
     (!body.tokenProperties.hostname ||
       !allowedHosts.includes(body.tokenProperties.hostname.toLowerCase()))
   ) {
     return { ok: false, provider: 'recaptcha_enterprise', reason: 'HOSTNAME_MISMATCH' };
   }
   ```
2. **Require an explicit flag before allowing legacy Turnstile fallback.**  
   In `resolveBotProtection()`, only return `turnstile_legacy` when an explicit transition env var (e.g. `ALLOW_LEGACY_TURNSTILE === 'true'`) is set **and** Turnstile keys exist. Keep `local_disabled` strictly restricted to `env.APP_ENV === 'local'`.

Then apply the `verifyPublicFormBot()` call sites from `main` (`54cb596`) to:
- `packages/auth/server.ts`
- `apps/platform/worker/features/commercial-intake.server.ts`
- `apps/platform/worker/features/enquiries.server.ts`
- `apps/platform/worker/features/guest.server.ts`
- `apps/platform/worker/features/leasing.server.ts`
- `apps/platform/worker/features/open-home.server.ts`
- `apps/platform/worker/features/rental-applications.server.ts`
- `apps/platform/worker/features/v4-service-requests.server.ts`

### Step 1.4 — Add clean `.env.example` and real bot unit tests
1. Add `.env.example` with **placeholder/example variable names only** (zero real secrets), using `pnpm`, port `5173`/`5174`, and region `australia-southeast1`.
2. Create `tests/bot-protection.test.ts` (do **not** keep the misleading `evaluatePortalIntegrations` hardcoded-`true` test from `main`'s `tests/portal-workflow-integration.test.ts`):
   - Test 1: rejects mismatched hostname on reCAPTCHA Enterprise (`HOSTNAME_MISMATCH`)
   - Test 2: **rejects missing hostname** on reCAPTCHA Enterprise (`HOSTNAME_MISMATCH`)
   - Test 3: accepts matching hostname + score above threshold on reCAPTCHA Enterprise
   - Test 4: rejects missing/mismatched hostname on legacy Turnstile when transition flag is `true`
   - Test 5: refuses `turnstile_legacy` fallback when transition flag is unset/false

### Step 1.5 — Regenerate inventory, open PR, and verify CI
1. Run (if available locally) `pnpm test:inventory` — if `scripts/qa/s2-001-inventory.mjs --check` reports drift because of `tests/bot-protection.test.ts`, regenerate `docs/qa/S2-001_SOURCE_INVENTORY.json` with `node scripts/qa/s2-001-inventory.mjs`.
2. Commit and push to `reconcile/main-into-integration-20261220`.
3. Open a PR into `integration/master-application-consolidation`.

**Phase 1 is DONE when:**
- `S2-001 test inventory integrity` is **green** on the PR SHA.
- `S2-002 automated application checks` is **green** on the PR SHA (including PG 17 **10/10** & **9/9**).
- No dropped files from Step 1.1 appear in the PR diff.
- Merge PR 1 into `integration/master-application-consolidation`.

---

## Phase 2: Fix All Failing Stage 2 CI Checks (Secrets, Browser, Hydration, Assets)

**Branch:** `fix/s2-ci-browser-assets-20261220` (created from updated `integration/master-application-consolidation`)  
**Goal:** Turn every Stage 2 automated workflow green on a single commit SHA.

### Step 2.1 — Fix PR-triggered secret scanning (`S2-SEC-001`)
**Problem:** `.github/workflows/secret-scan.yml` passes on `push` to `integration/master-application-consolidation` but **fails on `pull_request`** with `403 Resource not accessible by integration`.

1. Open `.github/workflows/secret-scan.yml`.
2. **Do NOT use `pull_request_target` or grant write permissions.**
3. Choose the cleanest fix:
   - **Option A (preferred — zero GitHub API calls):** Replace `gitleaks/gitleaks-action` with a pinned Gitleaks CLI release step that runs directly against the checked-out Git history (`fetch-depth: 0`):
     `gitleaks detect --source . --redact --no-banner --exit-code 1`
     (Keep `permissions: contents: read` and `persist-credentials: false`.)
   - **Option B (if keeping `gitleaks-action`):** Add `pull-requests: read` under `permissions:` and verify the `pull_request` event succeeds without trying to post PR comments or upload artifacts.
4. Keep `--redact` / comment suppression enabled so no credential value can ever appear in logs.

### Step 2.2 — Fix failing browser, public page, and visual CI suites (`S2-003`)
Currently failing on `b3c1aa7`:
- `Verify ProInspect` (`local-regression` → step *Browser acceptance and responsive screenshots*)
- `Public service page acceptance` (step *Chromium accessibility, navigation and page acceptance*)
- `Reconciliation marketing acceptance`
- `Website Improvement Guide visual acceptance`

1. Open the failed job logs in GitHub Actions for each workflow above. Copy the **exact first error** (do not guess).
2. Fix the root cause for each failure without disabling tests or weakening assertions:
   - If the local dev/preview server fails to start or `/api/health` fails, fix the server startup/loader context path cleanly (never bypass auth checks).
   - If navigation or lazy-loaded images fail visibility/accessibility checks, ensure proper `alt` text, scroll-into-view before asserting below-the-fold lazy images, and accessible focus order on desktop (`1440px`+), tablet, and mobile (`390px`).
   - Note: `tests/runtime/invoice-delivery.mjs`, `reporting.mjs`, and `commercial.mjs` **exist** in the repo — do not remove references to them in `tests/handbook-register.test.mjs`.
3. Confirm `pnpm exec playwright test --list` matches what actually runs, and record exact pass/fail/skip counts from GitHub Actions.

### Step 2.3 — Verify SSR hydration & per-request CSP nonce parity (`S2-004`)
1. Inspect `apps/platform/app/root.tsx`, `apps/platform/app/entry.server.tsx`, and `apps/platform/node/server.mjs`.
2. Ensure every HTML response generates **one unique random nonce per request** and passes that exact nonce into React Router's `runtimeContext` so SSR `<script>` tags and client hydration match cleanly.
3. Verify:
   - No `unsafe-inline` in `script-src`.
   - Zero console errors, warnings, or React hydration mismatches on `/`, `/about`, `/book`, `/start`, and `/account`.
   - Two concurrent requests with different synthetic sessions never leak state or nonces across requests.
   - Add or update a regression test in `tests/` asserting nonce parity and clean 401/403/404/405 responses.

### Step 2.4 — Resolve the missing Git LFS image (`S2-005`)
**Problem:** `imports/residential-application-portal/public/proinspect-courtyard.webp` points to an unavailable Git LFS object (returns 404).

1. Search the repository for every reference to `proinspect-courtyard.webp`.
2. Pick the right fix based on the search result:
   - **If unused outside `imports/`:** Remove the broken LFS pointer reference (or replace `.gitattributes` tracking only for that file) and note in `docs/qa/S2_DEFECT_REGISTER.md` that the archived import media pointer was retired.
   - **If actually used by `apps/platform` or `apps/marketing`:** Replace it with a real, licensed, ProInspect-owned WebP committed directly to the app's `public/` directory (not a broken LFS pointer).
3. Verify built `apps/platform` and `apps/marketing` serve favicons, CSS, fonts, and images with HTTP `200`, valid MIME types, and no broken links.

### Step 2.5 — Open PR 2 and check ALL Stage 2 CI workflows
Push `fix/s2-ci-browser-assets-20261220`, open a PR into `integration/master-application-consolidation`, and confirm **all seven** pass on the exact PR SHA:
- `Secret scanning (Stage 2)` (on **both** `pull_request` and `push`)
- `Verify ProInspect` (including `private-scanner` ClamAV + browser suite)
- `Public service page acceptance`
- `Reconciliation marketing acceptance`
- `Website Improvement Guide visual acceptance`
- `S2-002 automated application checks`
- `S2-001 test inventory integrity`

**Phase 2 is DONE when:** all seven workflows are **green** on the PR SHA and merged into `integration/master-application-consolidation`.

---

## Phase 3: Align the Google Cloud Runtime & Terraform (Repo-Side Only)

**Branch:** `feat/gcp-runtime-alignment-20261220` (created from updated `integration/master-application-consolidation`)  
**Goal:** Upgrade the **existing** `apps/platform/node/` server and `infra/gcp/` Terraform so they match this repository and support real nonproduction operational serving cleanly. **Do NOT run `terraform apply` or deploy.**

### Step 3.1 — Fix Workload Identity Federation in `infra/gcp/foundation/main.tf` (`GCP-003`)
**Problem:** WIF still binds to the old repo `info-rbp/proinspect` (ID `1406530255`) and branch `migration/google-cloud-foundation`.

1. Open `infra/gcp/foundation/main.tf` around `google_iam_workload_identity_pool_provider.github` and `google_service_account_iam_member.federation`.
2. Update the values to match **this** repository:
   - Replace `'1406530255'` with `'1504049913'`
   - Replace `info-rbp/proinspect` with `info-rbp/proinspect-property-services-app`
   - Replace `proinspect@1406530255` with `proinspect-property-services-app@1504049913`
   - Keep `assertion.repository_owner_id == '235419395'` unchanged
   - Point `assertion.ref` and `assertion.workflow_ref` strictly to `refs/heads/integration/master-application-consolidation` and `.github/workflows/google-cloud-foundation.yml` (never use wildcards or allow arbitrary PR/fork refs).
3. Keep `region = "australia-southeast1"` (Sydney) everywhere in `infra/gcp/` and `apps/platform/node/`.
4. Open `infra/gcp/foundation/tests/guardrails.tftest.hcl` and add an `assert` block inside `isolated_capacity_and_access` verifying:
   - `strcontains(google_iam_workload_identity_pool_provider.github.attribute_condition, "'1504049913'")`
   - `!strcontains(google_iam_workload_identity_pool_provider.github.attribute_condition, "'1406530255'")`
   - `alltrue([for f in google_service_account_iam_member.federation : strcontains(f.member, "proinspect-property-services-app@1504049913")])`

### Step 3.2 — Fix `APP_ENV` and operational mode in `apps/platform/node/` (`GCP-005`)
1. Open `apps/platform/node/google/application.mjs`:
   - In `applicationEnv(db, cloud, key, source)`, **stop hardcoding `APP_ENV: 'staging'`**. Pass the validated stage (`dev`, `staging`, or `production` once explicitly approved) so dev/staging/prod cannot accidentally misidentify themselves.
   - Keep `stagingFlags` loaded from `apps/platform/node/google/staging-flags.json` with **all 41 unapproved commercial/regulated flags still `"false"`**.
   - Keep all 3 existing authenticated internal endpoints intact (they already match `infra/gcp/foundation/main.tf`):
     - `POST /internal/jobs/events`
     - `POST /internal/jobs/outbox`
     - `POST /internal/jobs/daily`
     - *(Do **not** replace these with `oauth2.googleapis.com/tokeninfo` or a static bearer secret — Cloud Run IAM + OIDC via `invoker_iam_disabled = false` and `pi-mig-*-invoker` handles auth.)*
2. Open `apps/platform/node/server.mjs`:
   - Keep `FOUNDATION_PROOF=true` working for proof checks.
   - Add an explicit operational mode (e.g. `RUN_MODE=application`) that **fails closed at startup** if required config is missing: valid 40-char `BUILD_SHA`, valid 32-byte base64 `DATA_ENCRYPTION_KEY`, `GCP_ADAPTERS_ENABLED=true`, `GCP_SQL_ENABLED=true`, `APP_ORIGIN`, and configured bot-protection keys (outside local).
   - Add a `GET /readyz` endpoint returning `200` only when required adapters/config are initialized (returning `503` otherwise, never leaking secret values or connection strings). Keep `/healthz` as the fast liveness probe.
   - Propagate the per-request random CSP `nonce` through `getLoadContext` in **operational mode as well as proof mode**.
   - Update CSP headers: allow reCAPTCHA Enterprise origins (`https://www.google.com/recaptcha/`, `https://www.gstatic.com/recaptcha/`, `https://recaptchaenterprise.googleapis.com`) when reCAPTCHA is configured; **omit** `challenges.cloudflare.com` unless legacy Turnstile fallback is explicitly enabled.
   - Keep request logs strictly redacted (status, duration, event name — no raw tokens, cookies, bodies, or PII).

### Step 3.3 — Fix `CF-Connecting-IP` in `apps/platform/app/routes/prelaunch.tsx` (`GCP-006` / `GCP-007`)
**Problem:** Line 32 of `prelaunch.tsx` returns `503` outside `local` whenever `CF-Connecting-IP` is absent, while `apps/platform/node/google/application.mjs` explicitly deletes `CF-Connecting-IP` on Cloud Run.

1. Open `apps/platform/app/routes/prelaunch.tsx`:
   - Replace the direct `MARKETING_TURNSTILE_SITE_KEY` / `MARKETING_TURNSTILE_SECRET_KEY` readiness check in `loader` and `action` with the shared `resolveBotProtection()` + `verifyPublicFormBot()` from Phase 1.
   - Remove the hard requirement on `request.headers.get('CF-Connecting-IP')` when running on Google Cloud.
   - For `clientKey` rate-limit hashing (line 43), use a small trusted helper (e.g. `resolveTrustedClientKey(request, env)`):
     - Only read a forwarded IP header when a trusted proxy/edge flag (e.g. `TRUSTED_PROXY_HEADER`) is explicitly configured by the deployment platform — **never** blindly trust raw `CF-Connecting-IP` or client-spoofable `X-Forwarded-For[0]`.
     - When no trusted proxy header is available in non-local staging, fall back to a server-verified signal (email digest + bot-assessment score) and keep registration behind fail-closed bot verification rather than disabling abuse protection.
2. Add unit tests covering:
   - Missing `CF-Connecting-IP` on Cloud Run staging no longer throws a false `503` when reCAPTCHA Enterprise is configured.
   - Missing/invalid bot token still returns `403`.
   - Spoofed `CF-Connecting-IP` / `X-Forwarded-For` headers are ignored unless `TRUSTED_PROXY_HEADER` is explicitly enabled.

### Step 3.4 — Confirm Cloud Tasks OIDC & single container build (`GCP-012`, `GCP-015`)
1. Open `apps/platform/node/google/bindings.mjs`:
   - Confirm `region = 'australia-southeast1'`.
   - Confirm `enqueue()` targets `/internal/jobs/events` (matches `infra/gcp/foundation/main.tf`'s `http_target.uri_override` and queue-level `oidc_token` using `pi-mig-*-invoker`).
   - Do **not** add any duplicate queue path or static bearer secret.
2. Check `apps/platform/node/Dockerfile` and `infra/gcp/cloudbuild.yaml`:
   - Confirm Node `22.22.0`, `pnpm --frozen-lockfile`, non-root runtime user, `BUILD_SHA` passed in, and immutable SHA256 digest output.
3. Confirm all 4 Cloud Scheduler jobs in `infra/gcp/foundation/main.tf` remain `paused = true`.

### Step 3.5 — Open PR 3 and verify CI
Push `feat/gcp-runtime-alignment-20261220`, open a PR into `integration/master-application-consolidation`, and confirm:
- `Google Cloud foundation` workflow is **green** (`terraform fmt -check`, `validate`, `guardrails.tftest.hcl`)
- `S2-002 automated application checks` is **green**
- `Secret scanning (Stage 2)` is **green**
- No `terraform apply` was run.

**Phase 3 is DONE when:** PR 3 CI is green and merged into `integration/master-application-consolidation`.

---

## Phase 4: Core Master Portal Workflows & Real Security Tests

**Branch:** `feat/s4-core-master-workflows-20261220` (created from updated `integration/master-application-consolidation`)  
**Goal:** Make the **three core imported journeys** work end-to-end inside the **master routes and single PostgreSQL database**, with real negative-authorization and E2E tests. **Keep `imports/` read-only reference code only.**

### Step 4.1 — Onboarding core (`SP-ONB`)
Compare `imports/onboarding-platform/` against these **master routes**:
`/start`, `/onboarding`, `/organisation`, `/workspaces`, `/invitations/accept`, `/w/:kind/:scopeId/properties`, `/w/:kind/:scopeId/tenancies`

1. List any missing *required* form fields or validation steps from `imports/onboarding-platform/` that belong in the master onboarding domain (`packages/onboarding/`, `packages/domain/`).
2. Add **only** those missing fields/UX steps into the master routes (one identity, one property record — no duplicate tables or Firebase auth).
3. Verify:
   - Free owner signup → email verification → landlord workspace → property creation works with zero default paid subscription.
   - Professional agency application → **independent staff approval** required (applicant cannot self-approve).
   - Owner can appoint and revoke an agency; revocation immediately removes workspace access.
4. **Leave gated (`false`):** Co-Living vs RoomShare policy renames (`CON-03`), rent/bond/direct-debit proposals, and paid onboarding flags.

### Step 4.2 — Residential rental application core (`SP-RES`)
Compare `imports/residential-application-portal/` against these **master routes**:
`/properties-for-lease/:kind/:slug/apply`, `/rental-application/:token`, `/rental-application/recover`, `/w/:kind/:scopeId/rental-applications`, `/rental-applications/:applicationId`

1. Port **only** missing validated UI/UX gaps (draft save/resume, co-applicant invite, consented reference check fields, clear error messages without PII in URLs).
2. Route all document uploads through the master GCS adapter + fail-closed ClamAV scanner contract (`RESTRICTED_DOCUMENTS`).
3. Keep one authoritative application ID across applicant submission, staff review queue, and approved tenancy handover.
4. **Do not** add automated AI tenant approval/scoring — keep owner/agency approval authority intact.

### Step 4.3 — Booking & work-order core (`SP-BOOK`)
Compare `imports/booking-portal/` against these **master routes**:
`/book/:serviceId?`, `/w/:kind/:scopeId/book/:serviceId?`, `/w/:kind/:scopeId/bookings`, `/w/:kind/:scopeId/work-orders`, `/w/:kind/:scopeId/finance`

1. Confirm landlord, property manager, commercial, and strata manager workspaces can initiate bookings; viewer and resident roles are denied server-side.
2. Verify all bookings use:
   - PostgreSQL transactional capacity/holds (no in-memory locks, no double-booking)
   - Server-side quote & entitlement snapshot (never trust client-sent prices)
   - UTC storage with `Australia/Perth` display formatting
   - Signed **test-mode** webhook → idempotent ledger update → work order creation (redirect alone never marks paid/confirmed)
3. **Leave gated (`false`):** live Stripe, Stripe Connect transfers, contractor payouts, and unapproved 50% cancellation auto-charges.

### Step 4.4 — Reconcile the 45 residential service IDs (catalogue flags only)
1. Compare `PRO-RES-01`–`PRO-RES-06` (45 IDs) in `packages/service-catalogue/` against your Source of Truth.
2. Tag each service accurately as `approved-launch`, `deferred`, or `requires-definition`.
3. **Do NOT invent or activate prices, GST treatment, or subscription frequencies** (`CON-01` and `DEF-01`–`DEF-12` remain open for owner signoff).

### Step 4.5 — Add real server + PostgreSQL security & E2E tests (`S2-007`, `S2-008`)
Add or extend real tests in `tests/runtime/` and `tests/browser/` (no mocked config objects) covering:

**Negative security checks (`S2-007`):**
1. Anonymous user gets `401`/`302` on restricted routes, APIs, `.data` loader requests, and document downloads.
2. Owner A cannot read or edit Owner B's properties, bookings, applications, reports, documents, or invoices.
3. Tenant A cannot access Tenant B's tenancy/room or landlord financial ledger; revoked/expired invites fail.
4. Unapproved property manager cannot claim property control or self-approve their organisation application.
5. Staff maker-checker blocks self-approval of credits, refunds, or restricted report releases.
6. Document download fails closed if scanner is unavailable or object is quarantined.

**Core E2E journeys with real DB readback (`S2-008`):**
1. Owner signup → property setup → booking → test-mode signed webhook → work order → report issue.
2. Applicant draft → save/recover → submit with doc upload → staff review → approved tenancy handover.
3. Agency application → staff approval → owner appointment → scoped access → revocation denies access.
4. Concurrent 20-way booking contention & webhook replay produce exactly one booking and one ledger entry.

**Phase 4 is DONE when:** PR 4 passes `s2-automated-checks.yml`, `verify.yml`, `public-service-pages.yml`, `secret-scan.yml`, and `s2-test-inventory.yml` on the exact PR SHA and is merged into `integration/master-application-consolidation`.

---

## Phase 5: Code Hygiene, Defect Register & Stage 2 Signoff Pack

**Branch:** `docs/s2-defect-register-and-gate-20261220` (created from updated `integration/master-application-consolidation`)  
**Goal:** Produce a clean, auditable Stage 2–4 status record bound to **one final SHA**.

### Step 5.1 — Code quality & dependency audit baseline (`S2-006`)
1. Run `pnpm format:check` and record the baseline (fix high-risk issues without giant unrelated formatting commits).
2. Run a dependency vulnerability/licence check (`pnpm audit --prod`) and record any high/critical advisories with compensating controls or upgrades.
3. Do **not** remove `wrangler`, `miniflare`, or `@cloudflare/workers-types` yet — log them for post-parity cleanup (`GCP-020`).

### Step 5.2 — Create `docs/qa/S2_DEFECT_REGISTER.md` (`S2-009`)
Create a single clean Markdown register listing every P0–P3 issue (ID, severity, status, SHA, root cause, fix PR, verification test), covering at minimum:
- Historical Git LFS WebP (`proinspect-courtyard.webp`)
- PR-triggered Gitleaks `403`
- Browser boot / `/api/health` / public & visual CI failures
- SSR hydration / CSP nonce parity
- WIF old repo ID (`1406530255` → `1504049913`)
- `prelaunch.tsx` `CF-Connecting-IP` mismatch
- Cloud SQL nonprod ZONAL / `point_in_time_recovery_enabled = false`
- Divergent `main` commits (`3ce4604`, `ce5a8d8`, `54cb596`)

### Step 5.3 — Update registers & verify exact-SHA Stage 2 CI (`S2-010`)
1. Update `docs/consolidation/PROGRESS_REGISTER.md` with exact PR numbers, merged SHAs, and GitHub Actions URLs from Phases 1–4.
2. Confirm `docs/qa/S2-001_SOURCE_INVENTORY.json` passes drift check (`pnpm test:inventory`).
3. Verify **one final commit SHA** on `integration/master-application-consolidation` has green runs for:
   - `S2-001 test inventory integrity`
   - `S2-002 automated application checks`
   - `Secret scanning (Stage 2)` (PR + push)
   - `Verify ProInspect` (ClamAV + browser suite)
   - `Public service page acceptance`
   - `Reconciliation marketing acceptance`
   - `Website Improvement Guide visual acceptance`
   - `Google Cloud foundation`

**Phase 5 is DONE when:** the single exact-SHA evidence pack is committed and merged, ready for owner Stage 2 **GO**.

---

## Appendix A: External & Owner-Only Tasks (Outside Google AI Studio)

AI Studio **cannot** perform or approve these — track them separately after Phase 5:

1. **GitHub settings:** Set repo to Private, protect `main` with branch ruleset (Step 0).
2. **GCP setup (`GCP-001`, `GCP-002`, `GCP-004`):** Confirm project ownership, billing, AUD budget, required APIs, tfstate bucket locking, and approve any `terraform apply`.
3. **Hosted nonproduction verification (`GCP-008`–`011`, `014`, `016`–`019`):** Cloud SQL PG 17 IAM auth + Cloud Run Job migrator + HA/PITR policy + restore drill; live GCS bucket IAM/lifecycle; deployed private ClamAV scanner service; Secret Manager rotation; alerts/load tests; VPC/DNS/TLS; staging rehearsal dossier.
4. **Business & legal decisions:** `CON-01` (`$50 + GST/month` vs `/week`), `CON-03` (Co-Living/RoomShare), `DEF-01`–`DEF-12`, GST & cancellation fee rules, regulated rent/bond/client-money custody, live Stripe & Google Workspace OAuth approvals.
5. **Post-cutover retirement (`GCP-020`):** Retire dev-only Cloudflare dependencies (`wrangler`, `miniflare`, `@cloudflare/workers-types`) and legacy Cloudflare accounts only after approved production cutover.
6. **Stages 5–7:** Release candidate pack, hosted staging UAT (`UA-01`–`UA-15`), and production launch.

---

## Appendix B: Copy-Paste Prompts for Google AI Studio (One Per Phase)

Upload this file in AI Studio, verify Step 0, then paste **one** prompt per PR:

- **Phase 1:**
  > Follow `ProInspect_Step_by_Step_Implementation_Guide_AI_Studio.md` strictly. First run Step 0.5 sanity check and confirm we are on branch `reconcile/main-into-integration-20261220` (branched from `integration/master-application-consolidation`, keeping `pnpm`). Execute **Phase 1 (Steps 1.1–1.5)** only. Do NOT import any item listed in Step 1.1. Fix the missing-hostname bypass in `packages/security/bot-protection.ts` and require an explicit flag for legacy Turnstile fallback. Output a short summary of files changed, exact checks run, and anything skipped.

- **Phase 2:**
  > Execute **Phase 2 (Steps 2.1–2.5)** only from `ProInspect_Step_by_Step_Implementation_Guide_AI_Studio.md` on branch `fix/s2-ci-browser-assets-20261220`. Fix PR-triggered `.github/workflows/secret-scan.yml` without `pull_request_target`, fix failing browser/public/visual CI tests without weakening assertions, enforce per-request CSP nonce parity, and resolve the missing Git LFS `proinspect-courtyard.webp` reference. Output a short summary of files changed, exact checks run, and remaining blockers.

- **Phase 3:**
  > Execute **Phase 3 (Steps 3.1–3.5)** only from `ProInspect_Step_by_Step_Implementation_Guide_AI_Studio.md` on branch `feat/gcp-runtime-alignment-20261220`. Work strictly inside `apps/platform/node/` and `infra/gcp/`. Update WIF repo ID to `1504049913` + guardrail assertions, stop hardcoding `APP_ENV: 'staging'`, add fail-closed operational mode + `/readyz` + CSP nonce propagation in `server.mjs`, fix `prelaunch.tsx` `CF-Connecting-IP` safely without trusting raw client headers, keep all Cloud Scheduler jobs paused, and do NOT run `terraform apply`. Output a short summary of files changed and exact checks run.

- **Phase 4:**
  > Execute **Phase 4 (Steps 4.1–4.5)** only from `ProInspect_Step_by_Step_Implementation_Guide_AI_Studio.md` on branch `feat/s4-core-master-workflows-20261220`. Port only missing required UX/validation gaps from `imports/` into the master routes and single PostgreSQL DB for `SP-ONB`, `SP-RES`, and `SP-BOOK` (keep all unapproved/regulated flags `false` in `staging-flags.json`). Reconcile the 45 `PRO-RES` catalogue flags without inventing prices, and add real server/PostgreSQL negative authz and E2E tests (`S2-007`, `S2-008`). Output a short summary of files changed and tests added.

- **Phase 5:**
  > Execute **Phase 5 (Steps 5.1–5.3)** only from `ProInspect_Step_by_Step_Implementation_Guide_AI_Studio.md` on branch `docs/s2-defect-register-and-gate-20261220`. Record the `pnpm format:check` and `pnpm audit --prod` baselines, create `docs/qa/S2_DEFECT_REGISTER.md`, update `docs/consolidation/PROGRESS_REGISTER.md` with exact PR/SHA/CI links, verify `S2-001` inventory integrity, and list exact CI status for the candidate SHA.
