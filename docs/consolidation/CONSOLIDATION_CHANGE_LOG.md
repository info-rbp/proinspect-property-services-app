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

