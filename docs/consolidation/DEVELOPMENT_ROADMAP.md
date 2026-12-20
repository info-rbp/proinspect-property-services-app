# Consolidation Development Roadmap

## Completed consolidation baseline

1. Privacy and baseline verification.
2. Source repository audit.
3. History-preserving isolated imports.
4. Reference branch rehearsals.
5. Google Cloud foundation additive reconciliation.
6. Governance and reconciliation documentation.
7. Node 22/pnpm 10 toolchain configuration and frozen dependency installation.
8. Google Cloud runtime adapter dependencies and Node/PostgreSQL foundation.
9. Type checking, production-target builds, Node tests and local platform/marketing server checks.

## Stage 1 — Development Environment Stabilisation

**Verified:** Node `22.22.0` and pnpm `10.17.1` configuration, fresh-shell recreation through `scripts/dev/activate-toolchain.sh`, frozen lockfile installation, workspace typecheck/build/tests, schema suite, standard Node bundle loading, PostgreSQL 17 migration application/idempotency and phase-2 PostgreSQL/SQLite parity.

The PostgreSQL baseline mismatch is resolved: the immutable `0001_platform.sql` and source catalog represent D1 history through migration 0062. The checker had compared those baseline files against later D1 migrations. The checker now verifies the 0062 baseline separately and checks PostgreSQL forward migrations 0002–0006 against D1 migrations 0063–0067. Applied migration 0001 and its checksum are preserved.

**Stage 1 acceptance: GO.** The bootstrap recreates the pinned toolchain under the user cache from a fresh Bash shell, and the required installation, check, build, schema and PostgreSQL evidence is verified. At Stage 1 signoff, Stage 2 had not started; subsequently S2-001 source inventory work was initiated under a separate review branch.

Stage 1 acceptance criteria:

- Node 22.22.0 and pnpm 10.17.1 are reproducibly available.
- Frozen lockfile install, typecheck, application build and Node tests pass.
- Google Node bundle loads without Cloudflare runtime imports.
- PostgreSQL 17 baseline, forward migrations, constraints and phase-2 tests pass on a disposable database.
- Remaining commercial decisions and Google Cloud migration work are clearly documented.

The application/code, database and reproducible toolchain criteria pass in this workspace. The Stage 1 records distinguish verified behavior from later security and infrastructure work.

## Stage 2 — Application testing inventory and security

- **S2-SEC-001 — Establish approved secret scanning in CI:** first verify GitHub-native secret-scanning entitlement/settings and repository permissions. If unavailable, select an approved scanner, pin its CI action or tool version, check dependency advisories before adding tooling, scan pull-request changes and repository history, and ensure findings are redacted from logs/artifacts. Establish a reviewed false-positive baseline without suppressing real credentials. Do not start this package without owner approval.

No dedicated local scanner or CI secret-scanning workflow was available during Stage 1 finalization; the repository settings API returned no enabled secret-scanning status. A local credential-pattern scan is not a substitute for this package and does not constitute a complete security assessment.

## Google Cloud migration — remaining Stage 3 work

Google Cloud is the exclusive target, but this roadmap does not authorize infrastructure provisioning or release. Complete these items through separately approved work packages:

1. Finish replacing Worker-shaped shared interfaces and remaining Cloudflare-specific business/security dependencies without weakening authorization or bot protection.
2. Approve a Google-compatible bot-protection provider and migrate the Turnstile flows with equivalent abuse-control tests.
3. Verify Google Cloud Storage object access, private/restricted document boundaries, lifecycle and recovery behavior.
4. Complete Cloud Tasks and Cloud Scheduler delivery semantics, retries, idempotency, leases and outbox recovery; keep production queues/schedules inactive until approved.
5. Resolve migration parity after D1 0067, preserve applied PostgreSQL history, and obtain owner approval before any commercial seeds or service activations.
6. Complete Terraform, IAM/workload identity, Cloud Run, Cloud SQL, Secret Manager, Artifact Registry, Cloud Build, logging, monitoring and nonproduction infrastructure reviews.
7. Retire Wrangler/Miniflare dependencies, Cloudflare workflows and historical environment configuration only after equivalent Google tests and a separate live Cloudflare decommission decision.
8. Reconcile specialist routes, authentication, payment contracts and business approvals under the existing reconciliation registers.

Stage 3 includes Turnstile replacement, Cloud Storage lifecycle integration, Cloud Tasks/Scheduler functional parity, full Wrangler/Miniflare retirement, and any approved nonproduction Google Cloud provisioning. None is a Stage 1 blocker.

## Later-stage boundaries

- **Stage 4:** specialist portal route, identity, data and workflow integration after source-level reconciliation and approval.
- **Stage 5:** live Stripe activation, commercial pricing/seed activation and customer-impacting operational changes only after explicit owner/business approval.

Stage 3 completion criteria:

- Approved Node.js/Cloud Run release and rollback process passes exact-artifact, health, authorization and recovery gates without Cloudflare deployment dependencies.
- PostgreSQL 17 migrations, data isolation, booking concurrency, financial integrity, authorization and document boundaries pass against an approved nonproduction environment.
- Cloud Storage, Tasks, Scheduler, Secret Manager, logging and monitoring have verified nonproduction adapters and failure/recovery tests.
- No unresolved high-risk security gaps, unapproved commercial rules, live payment activation or customer data migration.
- Cloudflare deployment paths in this repository are retired; existing live Cloudflare infrastructure remains untouched unless separately authorized for decommissioning.

## Existing reconciliation gates

- RC-009: reference branch rehearsals complete.
- RC-010: Google Cloud runtime adapter and PostgreSQL booking adapter exist; full platform behavior remains controlled.
- RC-011: PostgreSQL migrations 0063–0067 are now translated as additive migrations 0002–0006; later migration reconciliation remains open.
- RC-012: authentication and relationship-authorization reconciliation remains required.
- RC-013: specialist feature imports remain isolated pending route/data/security/test integration.
- RC-014: Stripe reconciliation remains test-only and pending master-ledger integration.
- RC-015: business decision register remains open for owner approval.

See [Progress Register](PROGRESS_REGISTER.md), [Database Reconciliation](DATABASE_RECONCILIATION.md), and [Cloudflare-to-Google Cloud Inventory](CLOUDFLARE_TO_GOOGLE_CLOUD_INVENTORY.md).

### S2-001 — Complete application test inventory

- Source-derived route/API/test catalogue: [S2-001_SOURCE_INVENTORY.json](../qa/S2-001_SOURCE_INVENTORY.json).
- Scenario coverage and negative-access matrix: [S2-001_COVERAGE_MATRIX.md](../qa/S2-001_COVERAGE_MATRIX.md).
- Route, API handler, test file and dynamic sitemap drift check: `pnpm test:inventory` (regenerate intentionally with `pnpm inventory:refresh`).
- Inventory counts are *source artefacts*, not passing tests or proven line/branch coverage. The independent S2-001 CI inventory integrity check passed (run 50612835978). PR #3 was merged into integration; application automated checks have a separate S2-002 proof. Browser, security and hosted acceptance remain required in later work packages.

### S2-002 — Execute automated application checks

- [S2-002 exact-SHA acceptance contract](../qa/S2-002_AUTOMATED_CHECKS.md) and [dedicated CI workflow](../../.github/workflows/s2-automated-checks.yml).
- First head-SHA verification **passed** on `c2cc3f5435502eb0338b7944f3e92c88f440570a` ([GitHub Actions run 50613236187](https://github.com/info-rbp/proinspect-property-services-app/actions/runs/50613236187)).
- Frozen installation, pinned Node/pnpm, `pnpm check`, Node proof, Cloud Storage contract, PostgreSQL 17 schema/migrations, **10/10** finance/booking transaction tests and **9/9** phase-2 parity checks passed.
- Stage 2 browser, secret-scan PR permissions, authorisation, workflow and release testing remain separate. Overall Stage 2 is **NO GO** pending their acceptance.
