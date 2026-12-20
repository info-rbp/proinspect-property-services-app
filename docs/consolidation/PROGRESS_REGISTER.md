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

## Current package

### Stage 1 — Development Environment Stabilisation

- S1-001: Verified Ubuntu 24.04.5 x86_64 remote ADC workspace, Bash shell, repository path, package-registry connectivity, runtime permissions and tool availability.
- S1-002: Repository pins agree on Node `22.22.0` and pnpm `10.17.1`; CI and the Node proof image now use the same Node release. mise is not installed in this runtime, so the active compatible toolchain remains under `/tmp/proinspect-toolchain`.
- S1-003: `pnpm install --frozen-lockfile` passes without changing the lockfile.
- S1-004: Started and removed an isolated PostgreSQL `17.12` container bound only to `127.0.0.1:54329`, with no mounted volume and synthetic-only data.
- S1-005: Verified PostgreSQL authentication/connectivity, baseline migration apply and idempotent re-run, and transaction rollback.
- S1-006: `pnpm test:schema` and the PostgreSQL transaction suite (10/10) pass. Full phase-2 parity remains blocked before test execution by Node's unsupported `cloudflare:` ESM import; the PostgreSQL generator check also reports that the checked-in `0001_platform.sql` differs from generated output. No migration file was rewritten.
- S1-007: Type checking, recursive build, and the Node unit/regression suite pass. Platform and marketing development servers return HTTP 200 on their documented loopback URLs.
- S1-008: Added the development environment runbook and aligned the Google Cloud foundation CI workflow and Node proof image with `.node-version`.

Stage 1 remains at its approval gate pending a persistent mise installation in the workspace and resolution of the PostgreSQL phase-2 loader/schema-baseline blockers. No Stage 2 work has started.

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

## Environment blockers

- OS/runtime: Ubuntu 24.04.5 LTS x86_64 remote ADC workspace, Bash, repository at `/workspaces/proinspect-property-services-app/info-rbp/proinspect-property-services-app`.
- System Node/npm: `v26.13.1` / `11.20.0`; system pnpm and Corepack absent. A verified Node `v22.22.0` / pnpm `10.17.1` toolchain exists at `/tmp/proinspect-toolchain/node_modules/.bin`, but this is temporary.
- `.mise.toml`, `.node-version`, `package.json` and the Google foundation workflow pin the required toolchain. mise itself is not installed here; follow `docs/consolidation/DEVELOPMENT_ENVIRONMENT.md` to install/activate it persistently.
- Docker daemon `29.1.3` is available; Compose, host PostgreSQL client/server tools and `psql` are absent. PostgreSQL `17.12` was verified in a loopback-only, no-volume container using synthetic data; the container was stopped after testing.
- Registry access works. Frozen install, typecheck, recursive build, unit/regression tests and `pnpm test:schema` pass.
- PostgreSQL transaction suite passes 10/10; direct baseline migration apply, idempotency, ledger and transaction rollback pass.
- PostgreSQL phase-2 parity test fails before tests execute because Node cannot load `cloudflare:` from the generated server bundle. `tests/migration/node-proof.test.mjs` encounters the same runtime issue.
- `python3 scripts/migration/postgres-schema.py --check` reports `0001_platform.sql differs from source migrations`; generated output differs substantially. Preserve the checked-in baseline pending a separate schema reconciliation.
- Existing PostgreSQL gaps remain: migrations 0063–0067 are absent; migration 0063 remains blocked by CON-01.
- Platform URL: `http://127.0.0.1:5173/`. Marketing URL: `http://127.0.0.1:5174/`. Start the apps separately because both Vite inspect plugins contend for port 9229.
- Staging config check reports missing deployment secrets and keeps deployment disabled. Formatting check reports existing Prettier differences.
- `git subtree` is unavailable, so imports used prefix commits plus unrelated-history merge commits.
- `86421eb` is absent locally.

