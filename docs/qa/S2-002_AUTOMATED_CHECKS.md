# S2-002 — Automated Application Checks

## Purpose

Establish **repeatable, source-SHA-bound automated verification** of the existing Google Cloud-targeted ProInspect application. This is not browser acceptance, live payment authorisation, a security clearance, or deployment approval.

## Authoritative workflow

[Stage 2 S2-002 GitHub Actions](../../.github/workflows/s2-automated-checks.yml)

Run in the connected GitHub repository on every pull request targeting the consolidation branch or main, on integration branch pushes, and through manual dispatch. Uses:

- Exact PR-head commit checkout (rather than a potentially different synthetic merge ref).
- Node.js **22.22.0** and pnpm **10.17.1**.
- Frozen pnpm lockfile installation.
- Disposable GitHub-hosted PostgreSQL **17**, loopback only, synthetic credentials and allowlisted test databases.
- No Cloudflare runtime, production database, live Stripe or Google Cloud deployment.

## Automated acceptance checklist

| Gate | Exact command or evidence | Required |
| --- | --- | --- |
| Identity | SHA from `git rev-parse HEAD` must match the triggering PR source SHA | Pass |
| Toolchain | `node --version`, `pnpm --version` pinned | Pass |
| Dependency integrity | `pnpm install --frozen-lockfile` | Pass |
| Handbook and QA inventory | `pnpm check` invokes handbook and S2-001 inventory checks | Pass |
| Type safety | `pnpm check` invokes TypeScript typecheck | Pass |
| Node regression | `pnpm check` invokes Node unit/domain suites | Pass |
| Python schema | `pnpm check` invokes all configured Python schema checks | Pass |
| Application builds | `pnpm check` invokes both workspace builds | Pass |
| PostgreSQL migration parity | `postgres-schema.py --check` and `--check-forward` | Pass |
| Standard Node runtime proof | Node proof and encryption tests | Pass |
| Cloud Storage adapter contract | Existing generation/metadata/deletion test | Pass |
| Booking/finance transactions | `SPIKE_DATABASE_URL=... node --test tests/migration/postgres.test.mjs` | Pass (10 tests) |
| PostgreSQL domain parity | `PHASE2_DATABASE_URL=... node --test tests/migration/phase2.test.mjs` | Pass (9 tests) |

### Source archive and historical LFS restriction

The existing `.github/workflows/verify.yml` source capture used `git archive`, which attempted to download the absent object behind `imports/residential-application-portal/public/proinspect-courtyard.webp` (Git LFS returned 404). For evidence-only source archives the workflow now sets `GIT_LFS_SKIP_SMUDGE=1`, which preserves the *pointer* in the source snapshot rather than pretending the unavailable media bytes were recovered. The archive is **not** proof of a deployable frontend with complete media. Repair or replace the historical WebP under S2-005/release asset verification.

The independent S2-002 automated-checks workflow does not need to hydrate this historical imported media to test source, types, builds, Node and PostgreSQL. Its checkout explicitly avoids LFS downloads.

## Explicit scope boundary

- **S2-002:** frozen install; build, TypeScript, configured Node/Python tests; PostgreSQL baseline and forward migrations; Node compatibility and transaction/finance parity.
- **S2-003:** Playwright full-suite browser, hydration, navigation, visual, responsive and accessibility acceptance.
- **S2-SEC-001:** full-history and pull-request secret scanning, including remediation and permission issues.
- **Stage 3:** hosted Cloud Run/Cloud SQL/Cloud Storage/Tasks/Scheduler verification and provider security.
- **Stage 4:** specialist application feature integration.
- **Stage 5+:** staging and production release approval.

## Acceptance evidence procedure

Record the **exact successful GitHub Actions run URL**, test-source SHA, database tests' actual pass/fail counts, failing actions if any and any skipped suites. Do not mark S2-002 complete if its independent application-and-PostgreSQL job is skipped, cancelled or red. CI runs from other commits, including historical Stage 1 evidence, do not substitute for the tested S2-002 commit.

No files containing production credentials, private applicant records or actual payment transactions are required.

## First passing S2-002 acceptance run

- **Result:** SUCCESS on exact source SHA `c2cc3f5435502eb0338b7944f3e92c88f440570a`.
- **GitHub Actions:** [S2-002 run 50613236187](https://github.com/info-rbp/proinspect-property-services-app/actions/runs/50613236187).
- **Frozen install and `pnpm check`:** passed. Handbook, QA inventory, TypeScript, Node/domain tests, Python schema and both application builds passed.
- **PostgreSQL booking/finance transaction tests:** **10/10 passed**, 0 failed and 0 skipped.
- **PostgreSQL phase-2 parity:** **9/9 passed**, 0 failed and 0 skipped; **1,814** SQL statements prepared and **58** SQLite parity scenarios (825 operations) checked.
- **Standard Node proof:** **2/2 passed**; Google Storage generation/metadata contract **1/1 passed**.
- **Immutable baseline and forward migration comparisons:** passed.
- **Unrelated acceptance:** Playwright/browser, access review, PR secret scanning, missing historical LFS media and hosted Google Cloud verification remain separately gated.

This is source-SHA-bound evidence. Documentation-only follow-up commits receive a new exact-source check before merge.
