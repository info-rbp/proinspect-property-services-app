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

## 2026-12-20 — Stage 1 development environment gate finalization

- Added `scripts/dev/activate-toolchain.sh`, which validates the repository's Node/pnpm pins, recreates the exact versions in a user-local cache with host npm when missing, and activates them in the current Bash shell without modifying system Node or project dependencies.
- Verified exact Node `22.22.0` and pnpm `10.17.1` activation from a clean Bash environment without the previous `/tmp` toolchain path, and verified recreation in a separate clean prefix. System Node `26.13.1` remains installed and unchanged.
- Reconciled the Cloudflare dependency inventory against `package.json`, `pnpm-lock.yaml` and `pnpm why`: the Vite plugin is removed; Workers types, Miniflare and Wrangler remain declared development dependencies for shared types and legacy tests/scripts. Frozen installation confirms the manifest/lock pair.
- Confirmed PostgreSQL migrations and test sources are unchanged from the verified Google Cloud pivot commit; the recorded phase-2 result (9/9) and fresh-database transaction result (10/10) therefore apply to the current database implementation. The final work package changes only the developer toolchain bootstrap and documentation.
- Ran the final frozen install, `pnpm check`, PostgreSQL baseline `--check` and forward migration `--check`; all pass. The Google Node bundle loads with standard Node and has no Cloudflare runtime imports.
- No approved dedicated secret-scanning executable or CI secret-scanning workflow was available; repository metadata reported no enabled GitHub secret-scanning status. A limited, non-disclosing credential-pattern check of the six changed files reported no potential matches, but did not scan repository history and is not a complete security assessment. S2-SEC-001 now covers GitHub-native availability or an approved, pinned CI scanner and repository-history scan.
- Stage 1 environment acceptance is GO. Stage 2 is recommended to proceed only after owner approval. Turnstile, remaining Google Cloud service parity, full Wrangler/Miniflare retirement, specialist integration and live/commercial activation remain assigned to later stages; no infrastructure was deployed and no Stage 2 work was started.

