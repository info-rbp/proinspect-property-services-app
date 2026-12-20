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

- S1-001 complete: Verified Ubuntu 24.04.5 x86_64 remote workspace, Bash shell, repository path, package-registry connectivity, runtime permissions and tool availability.
- S1-002 partial: Repository pins agree on Node `22.22.0` and pnpm `10.17.1`; CI uses the checked-in Node version. mise is not installed in this runtime, so the verified toolchain remains under `/tmp/proinspect-toolchain` and does not survive workspace recreation.
- S1-003: `pnpm install --frozen-lockfile` passes without changing the lockfile.
- S1-004/S1-005 complete: Verified isolated PostgreSQL 17 authentication, connectivity, forward migration application, idempotent migration-runner behavior and transaction rollback.
- S1-006 complete for current baseline: PostgreSQL phase-2 suite passes 9/9, including 1,814 application queries and SQLite parity fixtures. PostgreSQL transaction suite passes when run on a fresh disposable database. `pnpm test:schema` passes.
- S1-007 complete: Node typecheck, application build, Google Node bundle loading and unit/regression tests pass. Generated Google bundles contain no `cloudflare:` imports.
- S1-008 complete: Development environment runbook and Google Cloud-only architecture/progress records updated.

Stage 1 remains at its approval gate because the compatible toolchain is temporary in this workspace. The Google Node bundle and PostgreSQL parity blockers have been resolved. No Stage 2 work has started.

## Google Cloud pivot status

- GCP-001: Cloudflare runtime/build/deployment references inventoried and classified in `CLOUDFLARE_TO_GOOGLE_CLOUD_INVENTORY.md`. The active Vite Cloudflare plugin was removed; legacy Wrangler/Miniflare tooling and Worker-shaped types remain documented pending broader migration.
- GCP-002: Platform and marketing builds no longer activate the Cloudflare Vite plugin. Node domain bundle has no Worker resolver/stub or `cloudflare:` import. Scheduler/coordinator imports from `cloudflare:workers` were removed. Node proof and full build pass.
- GCP-003: The previous schema mismatch was a cutoff error: the checked-in PostgreSQL baseline and source catalog intentionally stop at D1 0062, while the checker compared later D1 migrations. The checker now verifies baseline 0062 and separately verifies forward translations 0063–0067. Applied migration 0001 and its checksum were not changed.
- GCP-003: PostgreSQL forward migrations 0002–0006 cover structural D1 changes 0063–0067. Request-only service records are retained only where their prices are null and booking mode is request; unresolved candidate pricing and seed activation are not migrated.
- GCP-004/GCP-005: PostgreSQL booking transactions/advisory locks pass concurrency and rollback tests; Google Storage, Tasks and Scheduler adapters exist. Production resources are not provisioned. Full storage, background-job, bot-protection and runtime-interface parity remains open.
- GCP-006/GCP-007: Platform build includes the Node domain bundle; old Worker export gate removed. Phase-2 parity validates the PostgreSQL schema, 1,814 static queries, triggers, SQLite behavior fixtures and synthetic signed booking/payment journey.
- GCP-008: Former Cloudflare preview/provisioning/migration workflows are disabled in this branch; platform and marketing `deploy` scripts fail closed. Existing Cloudflare live infrastructure and external Git integration were not changed. Wrangler and Miniflare remain for isolated historical tests.
- GCP-009: Google-only ADR, architecture, development, database and inventory records are updated. Turnstile replacement and remaining Google Cloud resource/processing work are still open.
- GCP-010: Node bundle, PostgreSQL schema and phase-2 blockers are resolved locally. Persistent Node/pnpm activation is the remaining Stage 1 environment blocker.

RC-009: reference branch rehearsals complete. Google Cloud additive infrastructure reconciliation is committed on `reconciliation/google-cloud-foundation` and merged into integration. Onboarding and simple booking rehearsals have no content conflicts.

RC-010: Google Cloud runtime dependencies and the Node booking adapter export are reconciled; deeper master/reference scheduler reconciliation remains controlled.
RC-011: database reconciliation plan documented against migrations 0063-0067 and PostgreSQL scaffolding.
RC-012: authentication and relationship-authorisation reconciliation plan documented.
RC-013: specialist feature imports remain isolated pending route/data/security/test integration.
RC-014: Stripe reconciliation remains test-only and pending master-ledger integration.
RC-015: business decision register remains open for owner approval.

RC-011 PostgreSQL gap: migrations 0063-0067 are absent from the PostgreSQL foundation. Migration 0063 remains blocked by CON-01; no commercial seed or live activation was added.

## Source heads

- Residential: `57e0bf938083ffac0d52804df8dbd69d2e1091ed`
- Onboarding: `502e2695f223dd1ac4ab29dea5d3989aa8817407`
- Booking: `2b2956f455a892f0da9f3907b1b065c643b44528`

## Environment and approval blockers

- OS/runtime: Ubuntu 24.04.5 LTS x86_64 remote ADC workspace, Bash, repository at `/workspaces/proinspect-property-services-app/info-rbp/proinspect-property-services-app`.
- System Node/npm: `v26.13.1` / `11.20.0`; system pnpm and Corepack absent. A verified Node `v22.22.0` / pnpm `10.17.1` toolchain exists at `/tmp/proinspect-toolchain/node_modules/.bin`, but this is temporary.
- `.mise.toml`, `.node-version`, `package.json` and the Google foundation workflow pin the required toolchain. mise itself is not installed here; follow `docs/consolidation/DEVELOPMENT_ENVIRONMENT.md` to install/activate it persistently.
- Docker daemon `29.1.3` is available; Compose and host PostgreSQL client/server tools are absent. PostgreSQL 17 was verified in a loopback-only, no-volume container using synthetic data.
- Registry access works. Frozen install, typecheck, recursive build, unit/regression tests and `pnpm test:schema` pass.
- PostgreSQL phase-2 suite passes 9/9, PostgreSQL transaction/concurrency suite passes 10/10 on a fresh database, and migration-runner reapplication returns no work.
- `postgres-schema.py --check` verifies baseline D1 0062; `--check-forward` verifies exact generated SQL for D1 0063–0067. `0001_platform.sql` and its applied checksum are unchanged.
- Remaining migrations after 0067, commercial approval/activation rules and full service catalogue operational seeding remain separate reconciliation work. Candidate pricing has not been activated.
- Platform URL: `http://127.0.0.1:5173/`. Marketing URL: `http://127.0.0.1:5174/`. Start the apps separately because both Vite inspect plugins contend for port 9229.
- Staging config check reports missing deployment secrets and keeps deployment disabled. Formatting check reports existing Prettier differences.
- `git subtree` is unavailable, so imports used prefix commits plus unrelated-history merge commits.
- `86421eb` is absent locally.
- No Google Cloud resource was provisioned or deployed. Turnstile has no approved Google-compatible replacement yet; retain current bot protection and keep production release gated.
- Cloudflare direct Git integration outside this repository was not changed. Existing live Cloudflare services remain untouched pending an explicit decommissioning decision.

