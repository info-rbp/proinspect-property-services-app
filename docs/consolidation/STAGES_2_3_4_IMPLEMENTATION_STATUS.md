# Stages 2–4 implementation checkpoint (20 December 2026)

## Authority and scope

- Base: `integration/master-application-consolidation`; changes are isolated on a review branch.
- Google Cloud is the exclusive target per `docs/architecture/ADR-0002-google-cloud-only.md`.
- Business terms and workflows require the connected Source of Truth; this checkpoint does **not** resolve CON-01, CON-03 or DEF-01–12.
- No staging/production infrastructure, live Stripe payments, external messages, production data or original source repositories were modified.
- A GitHub connector review is **not** the same as executing the local build or browser tests. All new tests must run in CI before acceptance.

## Implemented in this review branch

| Work package | Change | Evidence needed |
|---|---|---|
| S2-SEC-001 (partial) | New dedicated full-history Gitleaks GitHub Actions workflow, pinned to a verified v3 commit; PR and scheduled scans, no finding artifacts or PR comments by default. | An actual successful scan plus review of false positives, entitlement and findings; remediation/rotation for real credentials. |
| S2-007 / S4 booking integration (partial) | Registered booking entry now offers all existing master bookable workspace kinds (landlord, property manager, commercial, strata manager), excluding viewer and resident roles. Existing server APIs remain authoritative. | Unit tests and browser journeys with verified synthetic accounts. |
| S3 Cloud Storage parity (partial) | Added a fake-provider test for immutable-generation reads, metadata classification and deletes, wired into the existing verification workflow. | Passing CI, separate restricted-document access tests and approved nonproduction bucket lifecycle/recovery tests. |

## Source review observations requiring verified remediation

1. **Public intake behind Google Cloud**: `apps/platform/app/routes/prelaunch.tsx` requires `CF-Connecting-IP` in nonlocal environments, while `apps/platform/node/google/application.mjs` explicitly removes this client-supplied header. The production-target public registration flow therefore needs a trusted Google Cloud-compatible request identity/rate-limiting design. Never accept a client-supplied `CF-Connecting-IP` replacement without a defined trusted proxy boundary, and do not disable the existing abuse gates.
2. **Cloud Run public access**: `infra/gcp/foundation/main.tf` configures IAM-protected foundation services. Verify intended public vs restricted services and nonproduction access prior to staging; no unauthenticated access should be granted by this review branch.
3. **Stage 2 browser suite**: no complete head-SHA Playwright run, failure counts, hydration fix evidence or accessibility gate results were available in this connector session. Stage 2 remains incomplete.
4. **Stage 3 residual legacy**: Worker-shaped interfaces, bot protection, Google Storage restricted document lifecycle, Tasks/Scheduler retries and outbox semantics, Cloud SQL restore, Terraform/Workload Identity, logging and monitoring require implementation and hosted nonproduction verification.
5. **Stage 4 specialist sources**: `imports/residential-application-portal`, `imports/onboarding-platform`, `imports/booking-portal` are still isolated. Existing master rental, onboarding and booking routes remain authoritative; do not activate independent Firebase, Sheets, SQLite or client-side localStorage operational stores.
6. **Business decisions**: conflicting subscription frequency, Co-Living terminology and DEF-01–12 remain open. No commercial seeds or funds-handling arrangements were activated.

## Acceptance status

- **Stage 2: IN PROGRESS / NO GO** — CI secret scan results, full Playwright execution, defect remediation, authz and workflow evidence outstanding.
- **Stage 3: IN PROGRESS / NO GO** — Google Cloud adapters and PostgreSQL foundation exist, but operational parity and approved hosted verification are incomplete.
- **Stage 4: IN PROGRESS / NO GO** — one shared booking entry gap addressed; specialist portals require full functionality, data, security and end-to-end integration.

## Next technical order

1. Review the draft PR and CI outcomes at the exact source SHA. Triage secret scan findings without disclosing credentials.
2. Run full Playwright and Node/PostgreSQL regression, fix hydration and asset defects, and establish a severity-ranked defect register.
3. Design and implement trusted Google Cloud public intake/bot protection and internal Cloud Run identity boundaries; verify negative access tests.
4. Complete Storage, Tasks, Scheduler, Cloud SQL recovery and infrastructure tests using authorised nonproduction environments.
5. Integrate specialist portal journeys incrementally, one master-route/master-ledger feature at a time, with synthetic cross-portal browser and authorisation evidence.

## Subsequent S2-001 inventory work

Merged PR #3 adds `docs/qa/S2-001_SOURCE_INVENTORY.json`, `docs/qa/S2-001_COVERAGE_MATRIX.md`, a deterministic regeneration/check script and standalone CI source-drift validation. It includes 33 customer/public/staff/shared infrastructure test families. The standalone S2-001 inventory integrity workflow passed (run 50612835978). The catalogue establishes the *scope of testing* only; it is not evidence that application cases pass. S2-002 automated verification is complete on its documented exact CI SHA; S2-003 onward and security acceptance remain outstanding.

## S2-002 independent automated-check evidence

[S2-002 run 50613236187](https://github.com/info-rbp/proinspect-property-services-app/actions/runs/50613236187) completed successfully for exact code SHA `c2cc3f5435502eb0338b7944f3e92c88f440570a`. Frozen install, typecheck, handbook/inventory, Node and schema tests, platform/marketing builds, Google Node proof, Cloud Storage document contract and disposable PostgreSQL 17 suites passed (**10/10 booking/finance transactions; 9/9 phase-2 parity**). Source archive checkout skips LFS hydration for historical unresolvable media, which remains a separate release asset problem. Playwright, security and specialist integration gates remain incomplete.
