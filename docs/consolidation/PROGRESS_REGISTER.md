# Consolidation Progress Register

Last updated: 2026-12-20

## Resolved

- RC-001: local tool and workspace baseline verified.
- RC-002: destination repository verified PRIVATE.
- RC-003: source repository heads, branches and package shapes audited.
- RC-004: integration baseline verified at `7122f11365369ecdfee022be15f6a6c5bda04b71`; pre-consolidation recovery branch `recovery/preconsolidation-20261220` created.
- RC-006: residential portal imported, source history preserved and integrated.
- RC-007: onboarding platform imported, source history preserved and integrated.
- RC-008: booking portal imported, source history preserved and integrated.
- RC-016: Node.js runtime configuration reconciled to `22.22.0`; pnpm `10.17.1` verified in the isolated toolchain.
- RC-017: Google Cloud runtime adapter dependencies reconciled and a frozen pnpm lockfile install verified.
- RC-018: application type checking and recursive application build pass.
- RC-019: Node unit/regression suite passes.
- RC-020: platform and marketing development servers start locally and return HTTP 200.

## Stage 1 — Development Environment Stabilisation

- S1-001 complete: Verified Ubuntu 24.04.5 x86_64 remote workspace, Bash shell, repository path, package-registry connectivity, runtime permissions and available development tools.
- S1-002 complete: `.node-version`, `.mise.toml`, `package.json`, the Node Dockerfile and CI agree on Node `22.22.0` and pnpm `10.17.1`. `scripts/dev/activate-toolchain.sh` recreates the exact toolchain in a user-local cache and activates it in a fresh Bash shell without changing system Node `26.13.1`. Verified executables are `/root/.cache/proinspect/toolchains/node-22.22.0-pnpm-10.17.1/node_modules/.bin/node` and `/root/.cache/proinspect/toolchains/node-22.22.0-pnpm-10.17.1/node_modules/.bin/pnpm`.
- S1-003 complete: `pnpm install --frozen-lockfile` passes without changing `pnpm-lock.yaml`; the Google Cloud package inventory reflects the actual manifest and lockfile.
- S1-004 complete: Disposable PostgreSQL 17 test environment and safe startup/reset instructions are verified; no production database is used.
- S1-005 complete: PostgreSQL authentication, loopback connectivity, migration application/idempotency and transaction rollback were verified with synthetic test data.
- S1-006 complete: PostgreSQL phase-2 tests pass 9/9, including 1,814 application queries and SQLite parity fixtures; transaction tests pass 10/10 on a fresh disposable database. Baseline and forward migration checks pass.
- S1-007 complete: `pnpm check` passes handbook checks, typecheck, Node regression tests, schema suite and application builds; the Google Node bundle loads without Cloudflare runtime imports.
- S1-008 complete: Runbook, architecture, dependency inventory, roadmap, change log and progress records describe the verified workflow and later-stage boundaries.

**Stage 1 development-environment acceptance: GO.** The eight S1 work packages are verified. **Stage 2 recommendation at Stage 1 signoff: GO subject to owner approval.** S2-001 source inventory work began after signoff; it does not constitute Stage 2 test acceptance. Dedicated secret scanning was not available at Stage 1 signoff; later Stage 2 secret-scanning workflows must be validated independently. This is a verification limitation, not a claim that the repository has passed a complete security assessment.

## Google Cloud pivot status

- GCP-001: Cloudflare runtime/build/deployment references inventoried and classified in `CLOUDFLARE_TO_GOOGLE_CLOUD_INVENTORY.md`. The active Vite Cloudflare plugin was removed; legacy Wrangler/Miniflare tooling and Worker-shaped types remain documented pending broader migration.
- GCP-002: Platform and marketing builds no longer activate the Cloudflare Vite plugin. Node domain bundle has no Worker resolver/stub or `cloudflare:` import. Scheduler/coordinator imports from `cloudflare:workers` were removed. Node proof and full build pass.
- GCP-003: The previous schema mismatch was a cutoff error: the checked-in PostgreSQL baseline and source catalog intentionally stop at D1 0062, while the checker compared later D1 migrations. The checker now verifies baseline 0062 and separately verifies forward translations 0063–0067. Applied migration 0001 and its checksum were not changed.
- GCP-003: PostgreSQL forward migrations 0002–0006 cover structural D1 changes 0063–0067. Request-only service records are retained only where their prices are null and booking mode is request; unresolved candidate pricing and seed activation are not migrated.
- GCP-004/GCP-005: PostgreSQL booking transactions/advisory locks pass concurrency and rollback tests; Google Storage, Tasks and Scheduler adapters exist. Production resources are not provisioned. Full storage, background-job, bot-protection and runtime-interface parity remains open.
- GCP-006/GCP-007: Platform build includes the Node domain bundle; old Worker export gate removed. Phase-2 parity validates the PostgreSQL schema, 1,814 static queries, triggers, SQLite behavior fixtures and synthetic signed booking/payment journey.
- GCP-008: Former Cloudflare preview/provisioning/migration workflows are disabled in this branch; platform and marketing `deploy` scripts fail closed. Existing Cloudflare live infrastructure and external Git integration were not changed. Wrangler and Miniflare remain for isolated historical tests.
- GCP-009: Google-only ADR, architecture, development, database and inventory records are updated. Turnstile replacement and remaining Google Cloud resource/processing work are still open.
- GCP-010: Node bundle and PostgreSQL schema/phase-2 blockers are resolved and verified. S1-002 now provides a self-recreating user-local Node/pnpm activation path; all Stage 1 environment work packages are complete.
- GCP-011: Google Cloud infrastructure provisioned and validated in project `proinspect-property-services` (region `australia-southeast1`). Staging environment (`infra/terraform/`) applied: Cloud Run v2 service `proinspect-staging` (healthy, serving traffic), Cloud SQL PostgreSQL 17 instance `proinspect-staging-pg17` with private networking (VPC, subnetwork, service peering), Cloud Storage buckets (documents, restricted), Artifact Registry repository `proinspect`, Cloud Tasks queue `proinspect-staging-events`, 8 Cloud Scheduler jobs, Secret Manager secrets (9 runtime secrets with versions), service accounts (run, scheduler), IAM bindings, Monitoring (uptime check, 5xx alert, CPU alert). Container image `australia-southeast1-docker.pkg.dev/proinspect-property-services/proinspect/platform:staging` built and deployed. `infra/gcp/bootstrap/` (state bucket, Artifact Registry, builder SA) and `infra/gcp/foundation/` (nonproduction dev/staging proof environments, migration jobs, workload identity federation) previously provisioned. `terraform.tfvars` created from example (gitignored). GCP authentication completed via gcloud reauthentication.
- GCP-012: Booking-portal import (`imports/booking-portal/`) central database integration and security hardening. `src/server/centralDatabase.ts`: `CENTRAL_DATABASE_ID` now environment-configurable via `PROINSPECT_CENTRAL_DATABASE_ID`; schema validation expanded to 8 worksheets (Services, Service_Prices, Bookings, System_Settings, Clients, Properties, Service_Categories, Subscription_Products); typed read-only retrieval functions added for services, prices, bookings, clients, properties, service categories, subscription products, and system settings; retry logic with exponential backoff; write operations explicitly disabled. `src/server/db.ts`: synthetic service catalogue and fixture seeding restricted to non-production (`NODE_ENV !== 'production'`); construction services seeding also gated. `src/server/app.ts`: `/api/services` attempts central database first with SQLite fallback; `/api/health` includes central database status. `src/shared/calendarConfig.ts`: `PROINSPECT_GOOGLE_CALENDAR_ID` and `PROINSPECT_GOOGLE_CALENDAR_ICS_URL` now environment-configurable. `firestore.rules`: hardcoded administrator email removed; admin access now requires membership in `admins` collection; client-creatable booking statuses restricted to `DRAFT`, `AWAITING_PAYMENT`, `AWAITING_QUOTE` (removed `CONFIRMED` and `SCHEDULED`). `tests/firestore.rules.test.ts`: updated to match rule changes. Specialist import remains isolated under `imports/booking-portal/` per AGENTS.md; not yet integrated into the main application runtime.
- GCP-013: Google Cloud infrastructure reconciliation and operational database enablement. Consolidated Terraform configuration: `infra/gcp/bootstrap/` (state bucket, Artifact Registry, builder SA) retained as authoritative foundation; `infra/gcp/foundation/` (nonproduction dev/staging proof environments, migration jobs, workload identity federation) retained; `infra/terraform/` reconciled to standardise on Sydney (australia-southeast1) region, added GCS backend, added `terraform.tfvars` with staging values, added `migrate:postgres:dry-run` and `migrate:postgres` npm scripts. Fixed hardcoded bindings in `apps/platform/node/google/bindings.mjs`: project, region, service names, bucket names, queue names now derived from environment variables (`GCP_PROJECT_ID`, `GCP_REGION`, `APP_ORIGIN`, `CLOUD_TASKS_QUEUE`, `PRIVATE_SCANNER_URL`); supports `production` environment in addition to `dev`/`staging`. Fixed `apps/platform/node/google/application.mjs`: `APP_ENV` now dynamic from environment; internal job endpoints (`/internal/jobs/*`, `/internal/adapters/check`) require OIDC identity (Cloud Scheduler/Tasks headers) before execution. Standardised `cloudbuild.yaml`: pnpm 10.17.1 frozen lockfile, Node.js 22, Sydney region, correct service account. Parameterized Workload Identity Federation in `infra/gcp/foundation/main.tf` with `repository_owner_id`, `repository_id`, `repository_name` variables to authorize current repo `info-rbp/proinspect-property-services-app`. All three Terraform configurations validate (`terraform validate` passes). Cloud SQL development database not yet provisioned (requires budget approval and `sql_environments` variable set). Production deployment not yet approved.
- GCP-014: Phase 2 infrastructure enhancements for operational database and security hardening. `infra/terraform/cloudsql.tf`: Cloud SQL instances now conditionally provisioned via `sql_environments` variable (empty = no database); added `sql_allowance_aud` and `migration_image` variables; added migration service accounts, IAM grants, migration Cloud Run jobs, and disk monitoring per environment; production instances get point-in-time recovery (35-day retention) vs nonproduction (14-day); all instances have deletion protection. `infra/terraform/scanner.tf`: new private document scanner infrastructure - quarantine bucket, scanner service account, scanner Cloud Run service (internal ingress only), scanner IAM bindings, quarantine bucket IAM for runtime and scanner, scanner error monitoring; disabled by default via `scanner_enabled`. `infra/terraform/storage.tf`: added `storage_class` variable, `public_assets_enabled` toggle, public assets bucket with object-level access control. `infra/terraform/tasks_scheduler.tf`: added `scheduler_paused` variable (default true for nonproduction), Cloud Tasks failed dispatch monitoring. `infra/terraform/monitoring.tf`: added `uptime_check_enabled` variable, uptime check failed alert, Cloud SQL CPU alert conditional on SQL being enabled. `infra/terraform/secrets_iam.tf`: confirmed `DATABASE_URL` in secret names list. `infra/terraform/variables.tf`: added `uptime_check_enabled`, `sql_environments`, `sql_allowance_aud`, `migration_image`, `scanner_enabled`, `scanner_image`, `storage_class`, `public_assets_enabled`, `scheduler_paused` variables. `infra/terraform/terraform.tfvars`: updated with all new variables set to safe nonproduction defaults. All Terraform configurations validate. Cloud SQL, scanner, and production deployment remain unprovisioned pending owner approval and budget.

RC-009: reference branch rehearsals complete. Google Cloud additive infrastructure reconciliation is committed on `reconciliation/google-cloud-foundation` and merged into integration. Onboarding and simple booking rehearsals have no content conflicts.

RC-010: Google Cloud runtime dependencies and the Node booking adapter export are reconciled; deeper master/reference scheduler reconciliation remains controlled.
RC-011: database reconciliation plan documented against migrations 0063-0067 and PostgreSQL scaffolding.
RC-012: authentication and relationship-authorisation reconciliation plan documented.
RC-013: specialist feature imports remain isolated pending route/data/security/test integration.
RC-014: Stripe reconciliation remains test-only and pending master-ledger integration.
RC-015: business decision register remains open for owner approval.

RC-011 PostgreSQL update: structural D1 migrations 0063–0067 are translated as forward-only PostgreSQL migrations 0002–0006 and verified by `--check-forward`. Further migrations after D1 0067, commercial pricing/activation decisions and related seed data remain open; no unapproved commercial values were activated.

## Source heads

- Residential: `57e0bf938083ffac0d52804df8dbd69d2e1091ed`
- Onboarding: `502e2695f223dd1ac4ab29dea5d3989aa8817407`
- Booking: `2b2956f455a892f0da9f3907b1b065c643b44528`

## Environment and approval blockers

- OS/runtime: Ubuntu 24.04.5 LTS x86_64 remote ADC workspace, Bash, repository at `/workspaces/proinspect-property-services-app/info-rbp/proinspect-property-services-app`.
- System Node/npm: `v26.13.1` / `11.20.0`; system pnpm, Corepack and mise are absent. `scripts/dev/activate-toolchain.sh` has been verified from a fresh shell and recreates Node `v22.22.0` and pnpm `10.17.1` under the user cache without changing system Node.
- `.mise.toml`, `.node-version`, `package.json`, `apps/platform/node/Dockerfile` and CI agree on the pinned toolchain. `pnpm install --frozen-lockfile` and `pnpm check` pass.
- Docker daemon `29.1.3` is available; Compose and host PostgreSQL client/server tools are absent. PostgreSQL 17 was verified in a loopback-only, no-volume container using synthetic data.
- Registry access works. Frozen install, typecheck, recursive build, unit/regression tests and `pnpm test:schema` pass.
- PostgreSQL phase-2 suite passes 9/9, PostgreSQL transaction/concurrency suite passes 10/10 on a fresh database, and migration-runner reapplication returns no work.
- `postgres-schema.py --check` verifies baseline D1 0062; `--check-forward` verifies exact generated SQL for D1 0063–0067. `0001_platform.sql` and its applied checksum are unchanged.
- Remaining migrations after 0067, commercial approval/activation rules and full service catalogue operational seeding remain separate reconciliation work. Candidate pricing has not been activated.
- Platform URL: `http://127.0.0.1:5173/`. Marketing URL: `http://127.0.0.1:5174/`. Start the apps separately because both Vite inspect plugins contend for port 9229.
- Staging config check reports missing deployment secrets and keeps deployment disabled. Formatting check reports existing Prettier differences.
- No approved dedicated secret-scanning binary or CI secret-scanning workflow is available in this workspace/repository state; the repository settings API reported no enabled status. S2-SEC-001 will assess GitHub-native availability and an approved CI scanner; credential matches must be redacted and the scan must include repository history.
- `git subtree` is unavailable, so imports used prefix commits plus unrelated-history merge commits.
- `86421eb` is absent locally.
- No Google Cloud resource was provisioned or deployed. Turnstile has no approved Google-compatible replacement yet; retain current bot protection and keep production release gated.
- Cloudflare direct Git integration outside this repository was not changed. Existing live Cloudflare services remain untouched pending an explicit decommissioning decision.


## Stage 2 — S2-001 application test inventory

- S2-001 source and scenario inventory committed on `feature/s2-001-test-coverage-inventory-20261220`, with an independently successful source inventory CI check; PR #3 was merged into the integration branch. `docs/qa/S2-001_SOURCE_INVENTORY.json` records 187 platform route records, 243 marketing route records, 190 API handler pattern/family records and 201 test-source files (not 201 executed tests).
- `docs/qa/S2-001_COVERAGE_MATRIX.md` maps 33 public/customer/staff/integration/infrastructure scenario families to actual candidate test sources and required security/negative-access assertions. These are candidate evidence only.
- `scripts/qa/s2-001-inventory.mjs` and the dedicated GitHub Actions integrity workflow detect stale route/API/test catalogues without executing customer flows or needing the missing LFS media object.
- **S2-001 inventory: COMPLETE and merged in PR #3 (run 50612835978).** Inventory validation is not execution evidence.

## Stage 2 — S2-002 automated application checks

- **S2-002: PASS on exact source SHA `c2cc3f5435502eb0338b7944f3e92c88f440570a`** ([GitHub Actions run 50613236187](https://github.com/info-rbp/proinspect-property-services-app/actions/runs/50613236187)).
- Frozen install, pinned Node 22.22.0/pnpm 10.17.1, `pnpm check` (handbook, inventory, typecheck, Node/domain tests, Python schema, platform and marketing builds), immutable PostgreSQL baseline/forward checks, standard Node bundle proof and Google Storage contract all passed.
- Disposable PostgreSQL 17 booking/finance transactions **10/10**, phase-2 domain parity **9/9** (zero failures and skips). Prepared **1,814** SQL statements; compared **58** SQLite parity fixtures and **825** operations.
- CI source archiving no longer attempts to hydrate the missing historical LFS WebP during evidence capture. The absent media binary is not recovered and remains an S2-005/release asset concern.
- **Stage 2 overall is still NO GO:** S2-003 browser testing, security scanning and authorisation review, defects, end-to-end workflows and final regression acceptance remain outstanding. The complete `Verify ProInspect` workflow has additional browser responsibilities beyond S2-002.

## 2026-12-21 — Client registration and invitation separation

- Public registration offers residential ownership and management. Existing invitation preview, acceptance, and workspace authority checks remain separate. The six-stage wizard uses the existing verified session cookie and versioned legal receipts.
- Source migration 0068 and PostgreSQL migration 0007 add one session per user. Progress, selections and property edits persist before review. Completion atomically creates the account, membership, property relationships, profiles and service areas. Specific service IDs remain in the encrypted draft. Subscription callbacks use the operations outbox. The free-registration migration remains unchanged.
- Configure Firebase Email/Password with an eight-character minimum, FIREBASE_API_KEY and FIREBASE_PROJECT_ID. Use the existing DATA_ENCRYPTION_KEY, APP_ORIGIN and OPERATIONS_EMAIL, plus EMAIL_SINK in staging. Set LEGAL_ACCEPTANCE_ENABLED=true with approved privacy and platform-terms versions. No credentials or release flags were deployed.
- Local evidence includes signed test tokens with fixture keys, invitation replay protection, migrated SQLite tests, a temporary PostgreSQL 18 agency registration through the built application and a byte comparison of the served CSV. Live Firebase and PostgreSQL 17 release verification are outstanding.

### Registration change inventory

Paths below are relative to the repository root. The platform application paths in the first five rows are relative to `apps/platform/app/`.

| Files | Purpose |
|---|---|
| `routes/client-entry.tsx`, `routes/signin.tsx`, `routes/start.tsx` | Separate new clients from invitation access, preserve email sign-in, and resume the saved step. |
| `routes/signup.tsx`, `routes/signup.css`, `routes/onboarding.tsx`, `routes/organisation.tsx` | Render and style the six steps and redirect both legacy routes. |
| `lib/client-setup.server.ts` | Load the user’s session and process same-origin POSTs for registration, details, legal receipts, CSV, property edits, service preferences and finalisation. |
| `components/ResidentialPropertyWizard.tsx` | Share the room and parking counters. |
| `routes/overview.tsx`, `components/ClientDashboard.tsx` | Load progress and show resume and deferred-property prompts. Owners use property setup. Managers are directed to contact ProInspect for post-registration assistance with management authority. |
| `apps/platform/public/proinspect-properties-template.csv`, `apps/platform/node/server.mjs` | Serve the supplied WA template with a CSV content type. |
| `apps/platform/node/google/application.mjs`, `apps/platform/node/google/bindings.mjs`, `apps/platform/worker/app.ts` | Supply runtime configuration and allow browser connections to Firebase Identity Toolkit. |
| `apps/platform/worker/api.ts` | Prevent legacy onboarding from duplicating or bypassing a wizard session. |
| `packages/auth/firebase.server.ts`, `packages/database/types.ts`, `config/environment.json`, `scripts/configuration.mjs` | Verify signed, recent, email-verified Firebase password identities and define the Firebase configuration group. |
| `packages/onboarding/entry.ts`, `packages/onboarding/registry.ts`, `packages/onboarding/client.ts` | Separate registration from invitations, enable agency self-registration, and share schemas, CSV utilities and service choices. |
| `database/migrations/0068_client_onboarding.sql`, `database/postgres/migrations/0007_client_onboarding.sql`, `database/postgres/forward-catalog.json` | Add session storage, constraints, user and client links, and regenerate PostgreSQL metadata. |
| `tests/client-setup.test.ts`, `tests/client-portal-foundation.test.ts`, `tests/modular-onboarding.test.ts`, `tests/release-upgrade.test.py` | Exercise signed fixture identities, both flows, sign-out and resume, CSV and manual properties, invitation use and replay, no billing, public entry and upgrade recovery. |
| `docs/qa/S2-001_SOURCE_INVENTORY.json`, `docs/consolidation/PROGRESS_REGISTER.md` | Refresh the test catalogue and record changes and verification. |

Local verification passed the repository check, 450 Node tests, schema suite, PostgreSQL forward comparison and production builds. A 390 px Chromium smoke test with a synthetic authenticated owner imported the supplied CSV, rendered five review tiles and opened the property dashboard. The checked-out package has no lint script. No live Firebase, mail delivery or production operations were exercised.

## 2026-12-21 — Active Cloudflare runtime removal

- Replaced the root README and product runtime description with the Google Cloud, Node.js and PostgreSQL target architecture.
- Removed active Wrangler configurations for platform, marketing and the residential campaign, plus the standalone private-document-scanner Cloudflare application and marketing Worker entrypoint.
- Removed direct `@cloudflare/workers-types`, `miniflare` and `wrangler` dependencies from the root manifest. The local initialization script no longer applies D1 migrations or invokes Wrangler; it prepares local environment files and directs PostgreSQL setup through the disposable PostgreSQL 17 verification script.
- Removed the private-scanner package copy from the Google Node container build and updated the Node-origin browser tests.
- Historical Cloudflare configurations, scripts and evidence remain present only as explicit reference material and deployment commands remain disabled or fail closed. Retired Worker implementation modules are not yet fully migrated; the Google application target remains incomplete until route/domain parity is verified.

## 2026-12-21 — Feature branch merged into main

- `feature/client-onboarding-six` was merged into `main` at merge commit `3f9d92e` after resolving overlapping Cloudflare and application updates.
- Post-merge launch fixes were added on `fix/post-merge-app-launch` and merged into `main`; the fix resolved Firebase package declarations and malformed sign-in JSX introduced during the merge.
- The built Node foundation server was launched locally at `http://127.0.0.1:3001/`; `/about` returned HTTP 200 and rendered the ProInspect public application in Chromium.

## 2026-12-21 — Local application mode and workspace recovery

- Added `RUN_MODE=application` to `apps/platform/node/server.mjs`, connecting the Node server to a loopback PostgreSQL database with schema migrations and synthetic local demo accounts. HTML pages use the React Router server listener with a PostgreSQL runtime context; `/api/*` stays on the platform API adapter.
- Local demo sign-in uses the `local` environment and synthetic password hash only; live Firebase, payments, email delivery and production infrastructure remain inactive.
- Restored missing imports in `routes/workspace.tsx`, `routes/overview.tsx`, `routes/start.tsx` and `components/ClientDashboard.tsx` that were lost during the feature merge, and added a friendly workspace error boundary.
- Verified in Chromium that demo sign-in redirects to `/workspaces`, and that landlord, property-manager, tenant and staff workspaces plus their key sub-pages (properties, bookings, requests, documents, finance, work orders, reports) render with HTTP 200 and no error boundary.
- Remaining known gaps: the public build does not run full production parity checks; local demo rate-limit rows must be cleared only during automated testing.

## 2026-12-21 — Legacy test migration and local tooling follow-up

- Migrated the 21 legacy test failures off the removed Wrangler/Worker configuration: deployment-structure tests now assert the Google Cloud/Node target and fail-closed Cloudflare commands; flag tests read `config/environment.json` defaults and the code gates that require explicit `'true'` values; stale UI assertions were rewritten against the current sign-in, navigation and portal-journey APIs.
- Restored the standardized `PROPERTY SERVICES` wordmark in `workspace.tsx` and `signin.tsx`.
- Added `tests/session-cookie.test.ts` to lock in `__Host-proinspect` (Secure, HttpOnly, SameSite=Lax, no Domain) for hosted sessions and the non-Secure `proinspect_local` cookie for loopback only.
- Added `scripts/dev/local-postgres.sh` (`pnpm local:db`) for starting/stopping the local cluster, opening psql and clearing synthetic rate-limit rows, and documented local application mode in the README.
- Enabled `allowImportingTsExtensions` in `tsconfig.json`, added reference-only ambient Worker types under `packages/database/legacy-worker-globals.d.ts` (type-only, no runtime or dependency), and fixed two test typing defects so `pnpm typecheck` reports zero errors.
- Verification: `pnpm test` 446/446 plus the additional suites pass, `pnpm typecheck` passes, the platform production build succeeds, and the landlord workspace renders in Chromium with no console errors.
