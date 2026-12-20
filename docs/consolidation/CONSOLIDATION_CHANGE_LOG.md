# Consolidation Change Log

## 2026-12-20

- Verified destination privacy: PRIVATE.
- Cloned destination and three specialist sources into isolated audit/work locations.
- Created recovery branch `recovery/preconsolidation-20261220`.
- Confirmed integration baseline `7122f11365369ecdfee022be15f6a6c5bda04b71`.
- Imported residential source under `imports/residential-application-portal`.
- Imported onboarding source under `imports/onboarding-platform`.
- Imported booking source under `imports/booking-portal`.
- Preserved source ancestry using import content commits and unrelated-history merge commits.
- Merged verified import branches into `integration/master-application-consolidation`.
- Added Google Cloud SQL, Storage, Tasks, React Router server, node-fetch-server, pg and Google auth dependencies.
- Reconciled `.node-version` to Node `22.22.0`.
- Added the Google booking adapter export used by the Node/PostgreSQL domain entry.
- Verified Node 22.22.0/pnpm 10.17.1 dependency installation, frozen lockfile installation, type checking and application build.
- Verified unit tests and local platform/marketing HTTP startup.
- Stage 1: documented mise activation and the disposable PostgreSQL test lifecycle; aligned the PostgreSQL CI workflow and Node proof image to `.node-version`.
- Stage 1: verified PostgreSQL 17.12 loopback connectivity, 10 transaction tests, baseline migration apply/idempotency and rollback; schema and Node regression suites pass.
- Stage 1 remains gated: the PostgreSQL phase-2 test cannot load the generated bundle's `cloudflare:` import, and the PostgreSQL generator check identifies a checked-in baseline mismatch. No migration history or generated baseline was rewritten.

## 2026-12-20 — Google Cloud-only Stage 1 remediation

- Recorded Google Cloud as the exclusive target architecture in ADR-0002 and updated repository agent instructions.
- Removed the Cloudflare Vite plugin from platform and marketing builds and removed the unused direct dependency from the manifest/lockfile.
- Removed `cloudflare:workers` Durable Object imports/inheritance and the obsolete Node Worker shim; the Google domain bundle no longer injects a Cloudflare compatibility resolver.
- Made the platform production build generate the standard React Router application and Node Google domain bundle. Removed the Worker export gate and made both legacy application `deploy` scripts fail closed.
- Disabled repository workflows that provision or deploy the legacy Cloudflare previews, modify D1, or invoke the old staging deployment. Existing external Cloudflare Git integration and live infrastructure remain untouched.
- Moved the Google runtime's nonsecret false release-gate defaults out of Wrangler configuration into `apps/platform/node/google/staging-flags.json`.
- Reconciled the PostgreSQL baseline checker to D1 0062, identified the mismatch as an incorrect comparison cutoff, and generated forward-only PostgreSQL migrations 0002–0006 for D1 migrations 0063–0067. Preserved `0001_platform.sql` and did not activate candidate prices.
- Added the separate forward catalog and verified the phase-2 suite against PostgreSQL 17. Corrected PostgreSQL-incompatible `ORDER BY` usage discovered while preparing the application SQL corpus.
- Added a Node/PostgreSQL synthetic registered-owner booking and signed-settlement journey; kept test-only service prices confined to its fresh disposable database.
- Updated the development runbook, architecture, database reconciliation, roadmap, progress register and Cloudflare dependency/replacement inventory.
- Verification: frozen lockfile install, typecheck, full application build, Node regression tests, schema suite, generated Node bundle parse/import check, PostgreSQL phase-2 suite (9/9) and transaction suite (10/10 on a fresh database) pass.
- Stage 1 remains at the approval gate because the compatible Node/pnpm toolchain in this remote workspace is temporary. Turnstile replacement and remaining Google Cloud resource/processing work remain open; no cloud resources or live services were changed.

