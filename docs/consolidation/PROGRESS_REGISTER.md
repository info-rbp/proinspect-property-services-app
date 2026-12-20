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
