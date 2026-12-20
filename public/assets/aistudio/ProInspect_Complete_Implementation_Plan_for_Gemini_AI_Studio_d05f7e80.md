# ProInspect Property Services
## Complete Application Implementation, Verification and Google Cloud Release Specification
### Execution instructions and master work register for Gemini in Google AI Studio

**Document version:** 1.0  
**Prepared:** 20 December 2026 (Australia/Perth)  
**Repository:** [`info-rbp/proinspect-property-services-app`](https://github.com/info-rbp/proinspect-property-services-app) (private)  
**Development branch:** `integration/master-application-consolidation`  
**Branch inspected:** `b3c1aa7f8e113d95d019a165ec1f372716ff1687`  
**Production/default branch at inspection:** `main` at `7122f11365369ecdfee022be15f6a6c5bda04b71`  
**Target hosting platform:** **Google Cloud only**. Stripe and approved Google Workspace/payment providers are external integrations, not additional application hosting platforms.  
**Release designation:** **NOT PRODUCTION READY**. No approval to provision production infrastructure, enable live payment collection, alter DNS, migrate real customer data, or decommission historical systems is supplied by this document.

> **IMPORTANT - HOW TO USE THIS FILE:** This is an implementation specification, not proof that any unexecuted task has passed. Gemini must read the live repository and the most recent Source of Truth before making changes. Every completion claim requires an exact source commit SHA, actual test output, an artifact or PR, and the relevant owner approval. The repository and project may have changed after the date above.

---

# PART I - GEMINI OPERATING INSTRUCTIONS

## 1. Instruction block for Gemini: read first, treat as binding project rules

You are the engineering implementation agent responsible for completing the existing **ProInspect Property Services** application. Work on the user's **actual, existing, private monorepo**; do not generate a parallel replacement application. Your goal is a coherent, secure and tested customer/staff/property-services platform deployable exclusively to Google Cloud.

### 1.1 Immutable rules

1. **Verify before editing.** Read `AGENTS.md` if it exists, `.github/copilot-instructions.md` if it exists, the Source of Truth, ADRs, package manifests, route registry, current migrations, GitHub Actions and the documents listed in Section 3. Confirm actual branch and commit SHA before each work package.
2. **Business requirements come from the connected ProInspect Source of Truth.** Do not invent prices, inclusions, subscriptions, fees, service names, tenant-money arrangements, legal rights, licence status, operational approvals, providers, customer claims, customer data, or business capabilities. If documents conflict, record a decision rather than silently selecting an interpretation. Do not edit the Source of Truth without explicit owner approval.
3. **Google Cloud is the sole deployment target.** The target application is React/TypeScript/React Router using the existing Node.js 22 toolchain and PostgreSQL 17. No active Cloudflare Workers, D1, R2, Durable Objects or Wrangler deployment path may be required in the target runtime. Historical sources and tests can remain as migration evidence until fully reconciled.
4. **Preserve the master application's domain authority.** Existing master authentication, verified relationships, PostgreSQL data model, service catalogue authority, booking capacity, financial ledger, report security and operational workflows remain authoritative. Specialist imports are feature references only; do not adopt their independent identity stores, Firebase/Firestore, spreadsheet-as-database, Express prototype database, or localStorage as business records.
5. **Never invent test success.** `pnpm check`, PostgreSQL 17, Playwright, accessibility, secret scanning, provider sandbox, hosted infrastructure and recovery each require actual evidence tied to the exact commit. An interrupted test, queued CI job or screenshot is not a passing result.
6. **No deployment by implication.** Do not use Google AI Studio's automatic Cloud Run deploy control, enable Google billing, execute Terraform `apply`, migrate actual user data, change DNS, trigger an actual email/SMS, or enable live Stripe until the named owner has separately approved that specific action and environment.
7. **No silent security downgrade.** Preserve and independently verify server-side role/relationship access, request-origin checks, anti-bot measures, session integrity, document isolation, payment webhooks, approvals and audit logs. Do not make an endpoint unauthenticated as an expedient way to pass testing.
8. **Forward-only PostgreSQL migrations.** Preserve `database/postgres/migrations/0001_platform.sql`, all existing applied migration checksums and prior schema history. Add versioned migrations only after comparing master domain and source contracts. Include safe preflight, downgrade/roll-forward or documented recovery strategies where appropriate.
9. **No accidental financial activation.** Stripe must stay in sandbox/test or disabled modes until approved. Do not collect, allocate, custody, transfer or direct-debit **rent, tenancy bonds or other regulated client money** merely because a prototype includes the UX. Obtain a provider and legal/compliance decision first.
10. **No secrets in source, prompts, screenshots, logs or PRs.** Read actual secrets only via approved Google Secret Manager access in the authorised environment. Use synthetic fixture values in tests and examples.
11. **Protect live and historical infrastructure.** Never destroy/decommission old Cloudflare accounts, source repos, resources or DNS until an individually approved migration/cutover plan says so. Do not modify `main` directly.
12. **Produce reviewable changes.** Use a fresh short-lived branch from current integration, implement one bounded work package at a time, run tests, update the registers, commit and open a PR. Do not claim a merge, deployment or pass until it can be verified.
13. **Treat all unimplemented portions of the Source of Truth as requirements discovery, not already approved product detail.** Sections 4-8 contain outline/placeholder content; do not convert an `X` or a heading into an invented business rule.
14. **Stay within the requested work package.** Record cross-stage dependencies as blockers instead of quietly activating live systems or building unrequested billing flows.

### 1.2 How to use Google AI Studio Build mode with this project

Google's current [AI Studio Build documentation](https://ai.google.dev/gemini-api/docs/aistudio-build-mode) describes **Import from GitHub** from the prompt's Add files (+) control and two-way repository syncing from the **Settings > GitHub** tab. Use that functionality only if it successfully imports the **existing monorepo and selected development branch** rather than constructing a new, simplified application.

1. Open **Google AI Studio > Build**. From the prompt's **Add files (+)** control, choose **Import from GitHub** and select `info-rbp/proinspect-property-services-app`; use the approved development branch, not the old default `main`. Authenticate using an account explicitly authorised for the private repository.
2. Verify the imported files are recognisably the actual repository: root `package.json`, `pnpm-lock.yaml`, `apps/platform`, `apps/marketing`, `packages`, `database/postgres`, `infra/gcp`, `tests`, `.github/workflows` and `imports`. Confirm the exact branch and HEAD; an incorrect import is a **stop condition**.
3. Attach this Markdown file and **the current full `ProInspect Property Services - Source of Truth File.docx`**, or connect an authenticated source that Gemini can actually read. A Google Drive URL alone is not evidence that AI Studio has read a private document.
4. Include the project-specific architecture and reconciliation files identified in Section 3 as reference attachments if the import omits them. AI Studio may not have all repo files or a production-equivalent test environment; record any limitation.
5. In Settings > GitHub, verify two-way sync, compare branch/diff, and sync only a reviewed short-lived branch. **Never allow GitHub sync to overwrite the integration branch or `main` with an AI Studio-generated scaffold.** If branch-safe sync is unavailable, produce a patch in an authorised local workspace and open the PR there.
6. Reuse the existing Node/React Router/TypeScript/PostgreSQL architecture. Build previews can validate appearance, but are not evidence of Cloud Run, Cloud SQL, private documents, queue execution, payments or tenancy authority.
7. Follow one work package per instruction cycle. After changes, inspect the diff, preserve required APIs and migrations, run available tests, check CI and report missing evidence; then move to the next approved task.
8. The Google AI Studio **Deploy** control is not authorised by this specification. Staging/production deployment must go through the approved, audited release pipeline and separate owner decision.

**If Gemini cannot access or write the real repository:** produce a complete, auditable patch and an explicit list of what could **not** be executed. Never claim it implemented, committed or tested something it could only describe.

### 1.3 Gemini execution loop (use for EVERY work package)

1. **Discover:** confirm branch/SHA, Source of Truth version, applicable work-package ID, business dependencies, data/authorization surfaces and existing test evidence.
2. **Reconcile:** compare master code, imported specialist references, authoritative documents and actual deployed/runtime state (when authorised). Identify contradictions and do not assume that source presence equals deployed functionality.
3. **Design:** write the smallest safe change plan, affected files, migration impact, permissions, provider contract, failure modes and tests. Create/refresh an ADR only for material architecture changes.
4. **Implement:** edit only approved files and preserve existing functionality. Use feature flags defaulting to off for features with pending commercial/provider/legal decisions.
5. **Test:** execute the relevant automated checks with synthetic data, then actual negative security and end-to-end checks. Record command, environment, exact SHA, pass/fail/skip counts and logs/artifact links.
6. **Security review:** inspect new dependencies, secrets, tokens, user data, logs, webhook signatures, rate limits, tenant scope, document downloads and SQL integrity. Scan code and history through approved CI.
7. **Deliver:** commit to a feature branch, open PR into `integration/master-application-consolidation`, link evidence, list outstanding blockers and update the work registers.
8. **Gate:** mark a work package complete only if its definition of done is satisfied. Never cross a stage or external activation gate without its required approval.

### 1.4 Required completion report after each work package

```text
Work package: <ID and title>
Business requirement: <Source of Truth section or approved decision>
Repository / branch / exact SHA: <verified>
Changes: <files and reasons>
PostgreSQL changes: <migration IDs, or none>
Infrastructure changes: <plan only / test / apply approved / none>
Security and authorization effect: <explicit>
Commands run: <exact commands>
Results: <pass / fail / skipped counts, CI URLs and timestamps>
Negative and cross-customer tests: <what actually passed>
Operational/recovery tests: <what actually passed>
Remaining defects and decisions: <IDs, owners, severity>
PR / commit: <verified URLs>
Work package verdict: PASS / FAIL / BLOCKED / NOT STARTED
Stage verdict: GO / NO GO / not evaluated
External actions taken: <none unless explicitly authorised>
```

---

# PART II - AUTHORITY, CURRENT BASELINE AND SCOPE

## 2. Product and business authority

### 2.1 Source hierarchy (apply in this order)

1. **Business authority:** [ProInspect Property Services - Source of Truth File.docx](https://docs.google.com/document/d/1PsF1DBwC8x5CTRhX5XdaVFFxT3ol2TSa/edit), particularly Section 1 (business and operating models), Section 2 (five service categories), and Section 3 (detailed residential catalogue, subscriptions, commercial rules and customer journeys). Sections 4-8 also contain placeholders that are **not equivalent to approved implementation specifications**.
2. **Explicit owner decisions made after the relevant Source of Truth revision**, with date, authority, affected products and signed acceptance. Never infer one from previous prototype code.
3. **Accepted architectural direction:** `docs/architecture/ADR-0002-google-cloud-only.md`; `ADR-0001-account-driven-platform.md` where consistent.
4. **Master operational contracts and current source:** authenticated workspace, domain, database, booking, finance and report modules in the consolidated repository.
5. **Consolidation reconciliation registers:** `docs/consolidation/*` and Stage 2 acceptance evidence. They may contain historical/status inconsistencies; reconcile rather than preferring an older statement over fresh verified evidence.
6. **Imported specialist applications:** design/behaviour references only; cannot override master records or the business authority.
7. **External provider guidance:** Google Cloud, Stripe and Google Workspace product docs applicable to the approved integration.

If sources conflict, create a decision record with citations, alternatives, risk, owner, impact and activation hold. The agent may implement noncontroversial structural plumbing behind disabled flags but must not select an unapproved commercial interpretation.

### 2.2 Actual service scope

**Five primary service categories:**
- **Residential:** inspections/reports, marketing/leasing, tenancy-related administration, maintenance coordination, forms and bond administration (within lawful scope).
- **Commercial:** property operations/inspection/occupancy, marketing and leasing, maintenance, business due diligence/acquisition/sale and proposed alternative leasing (subject to approvals).
- **Strata:** strata-company and council support, common property/building operations, notices, maintenance, approvals and records.
- **Co-Spaces:** Co-Living, Co-Working and Co-Sharing, subject to specific product/relationship definitions and approval. The repository also contains **RoomShare** references requiring reconciliation.
- **Construction:** construction project management, modular building, maintenance, fit-outs and refurbishment, including contractor engagement and agreed project scopes.

**Commercial engagement models:** On-Demand, Subscription-Based, Managed, Project-Based, Transaction-Based and Tailored Service Solutions. These are service arrangements; they do not automatically create a separate application, database or independent customer identity.

**Single-platform responsibilities:** discover services; register and verify identity; establish approved customer/organisation/property/tenancy relationships; purchase or request eligible services; book/modify appointments; approve expenditure; access documents/reports; maintain subscriptions and invoices; complete authorised staff reviews; communicate and track work orders, contractors and incidents. Expand only where the authoritative business material and legal/provider approvals permit.

### 2.3 High-consequence residential business details from Source of Truth

- Source of Truth Section **3.5.2**: **Residential Inspections Subscription, AUD 50 + GST per month per billable residential property**.
- Section **3.5.3**: **Residential Outsourced Subscription, AUD 250 + GST per month per billable residential property**.
- Section **3.6.5**: subscriptions are fixed **monthly** fees; annualised amounts AUD 600 and AUD 3,000 **excluding GST**, respectively. These annualised amounts do **not** establish annual commitment terms.
- The separate `BUSINESS_DECISION_REGISTER.md` still labels **CON-01** open because some historical/specialist code references **AUD 50 + GST per week**. **Reconcile the discrepancy and obtain recorded owner approval before enabling live subscription pricing.** Do not quietly overwrite the business decision register or seed live prices.
- The Source of Truth contains **45 unique residential service IDs** in six groups (`PRO-RES-01` through `PRO-RES-06`, with 10, 6, 3, 3, 4 and 19 service definitions respectively). Verify code/catalogue mappings against these exact IDs and detailed exclusions; neither all 45 being in documentation nor a marketing page means they are all activated.
- Section **3.6** contains an On-Demand Pricing Guide, but expressly says **GST treatment of individual service fees** and some **charging units** still require confirmation. Do not publish prices as final or debit customers before these are resolved.
- Section **3.6.6** requires subscription entitlements to be evaluated before an additional standard service charge. Exclusions, exhausted allowances, out-of-scope work and third-party costs can change the calculation. Ambiguous dash entries in the inspections subscription pricing guide are **not automatically free/included**.
- Section **3.6.7**: On-Demand services are ordinarily prepaid, with specific approved customer account terms possible; monthly subscription payment timing, renewals, collections and cancellation conditions require further definition.
- Sections **3.6.9-3.6.10** describe **50% cancellation and failed-attendance/non-access rates when chargeable**, but cancellation windows, subscription cases, calculation basis and exception policies require further definition. **Do not automatically charge a 50% fee in all cases.**
- Section **3.6.8** contemplates Stripe integration but explicitly distinguishes ProInspect service revenue, external third-party property expenditure, and **regulated rent/bond/client money**. No implementation may inadvertently make ProInspect custodian of the latter without approved compliance and appropriate authorisation.
- Source of Truth preserves customer authority for tenant selection/approval and material client decisions. Tenant participation in reports/condition responses does not automatically constitute admission of damage or acceptance of bond deduction.

**Current commercial blockers:** CON-01, CON-03, DEF-01 through DEF-12, individual service GST treatment/charging basis, subscription term and renewal policy, cancellation/non-access parameters, and any regulated-money/provider arrangements. Keep decisions separate and retain revision history when resolved.

## 3. Authoritative repository sources for Gemini

Before coding, open and compare these existing files, **not an AI Studio-generated substitute**:

| Purpose | Actual repository source |
|---|---|
| Architecture and hosting | `docs/architecture/ADR-0002-google-cloud-only.md`; `docs/architecture/ADR-0001-account-driven-platform.md` |
| Progress and stage gates | `docs/consolidation/PROGRESS_REGISTER.md`; `DEVELOPMENT_ROADMAP.md`; `STAGES_2_3_4_IMPLEMENTATION_STATUS.md` |
| Business conflicts | `docs/consolidation/BUSINESS_DECISION_REGISTER.md` and full Source of Truth |
| Portal and specialist mapping | `docs/consolidation/FEATURE_RECONCILIATION_REGISTER.md`; `SPECIALIST_INTEGRATION_MAPPING.md`; `AUTHORIZATION_RECONCILIATION.md` |
| Finance | `docs/consolidation/STRIPE_RECONCILIATION.md`; `packages/finance/`; `apps/platform/worker/features/` |
| Database | `docs/consolidation/DATABASE_RECONCILIATION.md`; `database/postgres/migrations/`; `database/postgres/source-catalog.json`; `forward-catalog.json` |
| Platform routes | `apps/platform/app/routes.ts`; `apps/platform/app/routes/`; `apps/platform/worker/api.ts`; `apps/platform/worker/features/router.server.ts` |
| Marketing routes | `apps/marketing/app/routes.ts`; `packages/marketing/public-sitemap-v2.ts`; `packages/marketing/modular-release.ts` |
| Master modules | `packages/domain/`, `auth/`, `authorization/`, `database/`, `booking/`, `guest-booking/`, `onboarding/`, `service-catalogue/`, `operations/`, `report-engine/`, `security/`, `notifications/`, `legal-policy.ts` |
| Specialist references | `imports/residential-application-portal/`; `imports/onboarding-platform/`; `imports/booking-portal/` |
| GCP runtime | `apps/platform/node/server.mjs`; `apps/platform/node/google/`; `apps/platform/node/Dockerfile` |
| GCP infrastructure | `infra/gcp/foundation/main.tf`; `postgres.tf`; `adapters.tf`; `infra/gcp/cloudbuild.yaml`; `.github/workflows/google-cloud-foundation.yml` |
| Stage 2 coverage | `docs/qa/S2-001_COVERAGE_MATRIX.md`; `S2-001_SOURCE_INVENTORY.json`; `scripts/qa/s2-001-inventory.mjs` |
| Stage 2 automated checks | `docs/qa/S2-002_AUTOMATED_CHECKS.md`; `.github/workflows/s2-automated-checks.yml`; `.github/workflows/verify.yml` |
| Tests | `tests/*.test.ts`, `tests/*.test.py`, `tests/browser/*.spec.ts`, `tests/runtime/`, `tests/migration/` |
| CI controls | `.github/workflows/secret-scan.yml`, `s2-test-inventory.yml`, public/visual acceptance, release and Google Cloud foundation workflows |
| Toolchain | `.node-version`, `.mise.toml`, `package.json`, `pnpm-lock.yaml`, `scripts/dev/activate-toolchain.sh` |

## 4. Observed repository status at this document's preparation

| Area | Observed state | Meaning / required next step |
|---|---|---|
| Branch consolidation | `integration/master-application-consolidation` **101 commits ahead** of `main`, 0 behind at inspection | `main` is **not** the completed application; Gemini must select integration, confirm SHA and protect both branches. |
| Stage 1 | Documented **GO**, 8/8 work packages; reproducible Node 22.22.0 / pnpm 10.17.1 | Retain verified baseline; don't redo foundation without an actual regression. |
| S2-001 | PR #3 merged; 33 scenario families, source inventory and integrity CI passed | Inventory exists; source file count is not test coverage or pass count. |
| S2-002 | **PR #4 merged into integration**. Successful application/PostgreSQL job at SHA `c2cc3f5435502eb0338b7944f3e92c88f440570a`: [run 50613236187](https://github.com/info-rbp/proinspect-property-services-app/actions/runs/50613236187) | 10/10 transaction and 9/9 phase-2 tests passed on this SHA. **Post-merge CI passed at integration SHA `b3c1aa7f8e113d95d019a165ec1f372716ff1687` ([run 50613897796](https://github.com/info-rbp/proinspect-property-services-app/actions/runs/50613897796)); revalidate after subsequent changes.** |
| Full Stage 2 | **NO GO** | Playwright, authorization, defect remediation, security and exact-merge release evidence incomplete. |
| Secret scan | PR-triggered Gitleaks workflow fails; branch push scan has passed | Repair PR permission/trigger/entitlement and verify history; do not treat single push success as complete security clearance. |
| Browser/public/visual CI | Recent historical failures and incomplete runs | Repair platform local `/api/health` startup/routing context, hydration/nonce and assets; rerun entire head-SHA suite. |
| Historical Git LFS | `imports/residential-application-portal/public/proinspect-courtyard.webp` points to an unavailable LFS object | S2-002 CI can skip media hydration for evidence-only source archive; **restore/replace actual release asset** or remove verified unused dependency under S2-005. |
| PostgreSQL | Baseline `0001_platform.sql` through D1 0062, forward migrations `0002-0006` translating D1 0063-0067 | Local parity proven; hosted Cloud SQL, restore/PITR, integration of subsequent changes and operational access still open. |
| Google Cloud Node runtime | Node bundle loads and some foundation proof tests pass | `apps/platform/node/server.mjs` remains `FOUNDATION_PROOF=true`, `dev/staging`-only and operational routes conditional on adapters/SQL; not a validated production serving path. |
| Terraform | GCP foundation targeting project `proinspect-property-services`, region `australia-southeast1` (Sydney), dev/staging resources | Verify actual project/ownership/budgets. **Workload Identity Federation conditions still bind an older `info-rbp/proinspect` repository and migration branch**; real consolidated identity reconciliation is required before deploying. |
| Google Cloud operational safety | Cloud Storage and Tasks adapters, Scheduler/Secret Manager/Cloud Run/Cloud SQL Terraform scaffolding | Not proof of hosted functional parity, recovery, scanner access or production readiness. |
| Staging switches | Many `apps/platform/node/google/staging-flags.json` flags are `false`, including financial, onboarding/application, calendar, bonds and reporting | Do not enable all at once. Each is a separately gated security/business/provider work package. |
| Stage 4 specialist portals | Source imported and feature/route mapping documented; limited booking entry improvement merged | Full functional, data, security and E2E integration remains open. |
| Stripe | Master sandbox/ledger architecture exists; imported test paths exist | No live mode or regulatory client-money approval; webhook, payment, dispute and financial reconciliation gate remains. |
| Google Cloud staging/production | No approved deployment evidence | Hosted dev/staging, UAT and production cutover require new approval and immutable release candidate. |

**Status caveat:** these observations are a dated snapshot. Gemini must query current GitHub branch, current CI, current GCP configuration and current Source of Truth before reporting an up-to-date project status.

## 5. Single-platform target architecture

```mermaid
flowchart TD
    U[Public website, customer and staff browsers] --> EDGE[Approved HTTPS ingress and abuse protection]
    EDGE --> WEB[Cloud Run Node.js React Router app]
    WEB --> ID[Master server-verified identity and relationship authorization]
    WEB --> DB[Cloud SQL PostgreSQL 17 - authoritative transactional data]
    WEB --> DOCS[Cloud Storage - public/controlled/restricted documents]
    WEB --> SEC[Secret Manager - server-side secrets]
    WEB --> TASKS[Cloud Tasks - authenticated asynchronous delivery]
    SCHED[Cloud Scheduler - approved paused-until-ready jobs] --> WEB
    TASKS --> WEB
    WEB --> EXT[Approved Stripe / Google Workspace / scanner providers]
    BUILD[GitHub approved CI + Cloud Build + Artifact Registry] --> WEB
    LOGS[Cloud Logging, Monitoring, Audit Logs, Alerts] --- WEB
    LOGS --- DB
```

### 5.1 Architectural boundaries

- **One authoritative property/user/organisation/tenancy/account model.** All role-based portals resolve to server-verified principal and approved relationships; client-chosen workspace IDs are never authorization grants.
- **One authoritative PostgreSQL database** for operational records, application/tenancy relationships, service catalogue and entitlement state, bookings, approvals, audit/outbox, reporting, finance and provider reconciliation. Cloud Storage holds objects, not business authorization or transactional state.
- **One Node runtime** for React Router SSR and master API (or explicitly reviewed separately deployed internal services as needed). Cloud Run is stateless; do not rely on local disk, in-memory locks, timers or one container instance to protect bookings or payments.
- **Cloud Tasks is at-least-once delivery in practice**; handlers must validate service identity, deduplicate events and make durable mutations idempotent. Cloud Scheduler events must also be safe to replay or run concurrently.
- **Cloud SQL as financial and booking transaction authority.** Use correct locking, constraints, immutable events and outbox guarantees; do not assume a D1 SQLite query is automatically valid PostgreSQL.
- **Separate environment and least-privilege identities.** Dev, staging and production use separately approved projects/resources/IAM/secrets, with distinct Stripe/provider environments and feature switches. Existing dev/staging Terraform is a foundation, not a production template ready to apply unreviewed.
- **External integrations are adapters** with tested contracts, retries, authorization and consent; they cannot silently become independent sources of truth.
- **Direct public website traffic and internal job traffic are different trust boundaries.** A service being reachable over HTTPS does not make it authorized to run an internal job.

### 5.2 Technology mapping

| Historical capability | Approved target | Work still required |
|---|---|---|
| Cloudflare Workers | Google Cloud Run Node.js | Remove active Worker-only assumptions, verify SSR, production server, ingress, health, logging and operational API routing. |
| D1 | Cloud SQL PostgreSQL 17 | Forward migrations, SQL semantic parity, concurrency, backup/restore and production-safe migration jobs. |
| R2 | Google Cloud Storage | Restricted bucket IAM, retention, signed-download controls, object version/generation, scanner and lifecycle. |
| Durable Objects / booking serialization | PostgreSQL transactions, locks and appropriate durable coordination | Verify all reservation paths, hold expiry, waitlists if approved, timezones, retries and multi-instance concurrency. |
| Queues | Cloud Tasks (and Pub/Sub only where justified/approved) | OIDC/audience, handler idempotency, backoff, dead-letter/replay process, operational alerting. |
| Cron | Cloud Scheduler | Authenticated invokes, paused schedules until acceptance, job ownership and audit. |
| Worker secrets | Secret Manager plus workload identity | Least-privilege access, versions, rotation, key management and log redaction. |
| Wrangler deployment | Cloud Build, Artifact Registry, Cloud Run revision controls and Terraform | Immutable digest, source provenance, approvals, rollout, rollback and historical job retirement. |
| Turnstile | Approved bot/WAF solution compatible with Google Cloud | Choose based on abuse threat model; never accept arbitrary forwarded client-IP headers. |

---
# PART III - COMPLETE WORK BREAKDOWN STRUCTURE

## 6. How to prioritise the work

**Priority levels:** `P0` = blocks secure development or production safety; `P1` = essential for the approved release scope; `P2` = important completeness/quality or conditional service; `P3` = subsequent approved market expansion. **P0 does not grant permission to activate a live provider.**

**Work status vocabulary:** `NOT STARTED`, `IN PROGRESS`, `IMPLEMENTED - UNVERIFIED`, `VERIFIED AT SHA`, `BLOCKED BY DECISION`, `APPROVED / RELEASED`. Do not report estimated percentage completion as an objective metric without a defined denominator and evidence.

| Execution gate | Primary objective | Prerequisites | Exit condition |
|---|---|---|---|
| G0 - Governance and source reconciliation | Accurate, conflict-free, authorised requirements and build scope | Current Source of Truth, current repo/branches | Signed decision register and reviewed phased release scope |
| G1 - Stage 2: application quality | Reproducible builds, tests, identity and data isolation | Stage 1 (already accepted) | All S2-001..010 and S2-SEC-001 pass on the approved exact SHA |
| G2 - Stage 3: Google Cloud application parity | Secure hosted Node, PostgreSQL, storage, background jobs and recoverability | G1 core safety checks, infrastructure approval | Approved nonproduction Cloud Run/Cloud SQL run with full parity and recoverability evidence |
| G3 - Stage 4: specialist integration | Single seamless applicant, onboarding, booking and cross-portal experience | Master auth/data/financial contracts and staging-safe infrastructure | All in-scope specialist journeys and negative tests pass |
| G4 - Commercial and service activation | Approved catalogue, subscriptions, payments and sector policies | Business decisions, sandbox provider acceptance and legal review | Signed commercial flags / plans and ledger evidence, no improper trust/client money |
| G5 - Release assurance | UAT, security, performance, recovery, support, legal and provider signoffs | G1-G4 | Staging release readiness report and independent GO approval |
| G6 - Production | Controlled immutable deployment, validated rollback and operations | G5, approved release plan and customer notices | Production smoke, settlement/privacy controls, monitoring and handover signed off |

**Parallel development:** Independent front-end tests, Terraform design, scanner sandbox and specialist UX comparisons can proceed in parallel. **Integration/activation cannot bypass the dependency gates.** Stage labels are a governance aid; do not postpone urgent security corrections solely because their formal stage number is later.

---

# PART IV - STAGE 2: APPLICATION TESTING, CI AND SECURITY

## 7. S2-001 - Complete application test inventory

**Observed:** implemented and merged as PR #3. Maintain, do not recreate.

- [x] The source-derived inventory records approximately 187 platform route entries, 243 marketing route entries, 190 API patterns/families and 201 test-source files at its original source snapshot; these counts are **not executed cases**.
- [x] The S2-001 matrix covers 33 public, registered-user, staff, integration and technical test families.
- [x] Dedicated `scripts/qa/s2-001-inventory.mjs --check`, `pnpm test:inventory` and CI drift prevention exist.
- [ ] For each later source change, regenerate the catalogue intentionally, reconcile new/retired routes, investigate duplicates and attach exact-SHA inventory CI. When stage work adds routes, use this drift protection as part of its definition of done.

**Acceptance:** no stale route/API/test catalogue in the current release candidate, with manual review of dynamic workspace dispatch and false assumptions about candidate test coverage. **Evidence:** S2-001 matrix, JSON inventory and passing CI.

## 8. S2-002 - Automated application checks and reproducible builds (P0)

**Observed:** the S2-002 branch work was merged in PR #4. The independent job **passed** on source SHA `c2cc3f5435502eb0338b7944f3e92c88f440570a` ([run 50613236187](https://github.com/info-rbp/proinspect-property-services-app/actions/runs/50613236187)): booking/finance PostgreSQL **10/10**; domain parity **9/9**; Node proof **2/2**; Cloud Storage contract **1/1**; typechecking, configured unit/Python tests, builds, schema and migration checks all passed. **Post-merge S2-002 GitHub Actions on integration SHA `b3c1aa7f8e113d95d019a165ec1f372716ff1687` also completed successfully ([run 50613897796](https://github.com/info-rbp/proinspect-property-services-app/actions/runs/50613897796)); rerun when the release SHA changes.**

**Remaining work:**

- [ ] Make `.github/workflows/s2-automated-checks.yml` a required, non-skippable check for protected PRs/merges as permitted by repository rules. Enforce the actual head-SHA build and immutable test evidence.
- [ ] Verify pinned Node `22.22.0`, pnpm `10.17.1`, frozen lockfile, Python/schema dependencies and PostgreSQL 17 on clean ephemeral CI runners; never depend on a warm `/tmp` cache.
- [ ] Verify `pnpm check`, `pnpm test:inventory`, `pnpm typecheck`, configured Node and Python suites, both app builds, schema `--check`, `--check-forward`, Node runtime proof and Storage contract tests.
- [ ] Run PostgreSQL transaction tests on allowlisted loopback disposable fixture DB `proinspect_spike` and phase-2 parity on `proinspect_phase2`; verify fresh schema application, migration idempotency, booking concurrency, webhook replay and rollback.
- [ ] Preserve summary and test logs with the exact commit SHA, test totals, elapsed environment and failure classification; pin/scoped CI permissions and dependency versions.
- [ ] Fix flaky or environmentally sensitive tests at their source; never disable assertions or report a skipped test as passing. Document tests unavailable because of approved environment restrictions.
- [ ] Resolve or separately classify any historical shared CI failures. A green S2-002 job is **not** proof that Playwright/visual/secrets passed.

**S2-002 exit:** independent exact-commit S2-002 job passed and evidence reviewed, with all required stages of that job completed and no fabricated pass counts. **Do not conflate S2-002 with G1 completion.**

## 9. S2-003 - Complete browser/end-to-end acceptance (P0)

- [ ] Repair the local platform test-server boot path and `/api/health`/React Router API routing, including any loader environment or runtime context issue; verify the correct dev/prod browser server mode. Do not bypass server authentication checks to make health pass.
- [ ] Run **all** `tests/browser/*.spec.ts` using `pnpm test:browser` with pinned Chromium against isolated synthetic accounts and a database initialised through the approved `pnpm local:init --test-fixtures` flow.
- [ ] Run the separate marketing V2 browser suite using `pnpm test:marketing-v2` and validate that the browser tests cover marketing routes actually served by the consolidated platform, not an obsolete independent shell.
- [ ] Audit current test discovery (`pnpm exec playwright test --list`) and report actual total, passed, failed, skipped, flaky, timed out, interrupted and not-run. Never repeat the historical 155-test figure as a live fact.
- [ ] Run desktop, narrow mobile, tablet and keyboard focus checks for public pages, signup, landlord/client onboarding, tenant/resident, staff/admin, booking, property setup, reporting and documents.
- [ ] Verify server-rendered page assets, navigation, hydration, error and loading states, required consent and accessible controls.
- [ ] Test every source-authoritative workflow at least once with a real server-side state change and server-side readback; UI-only mocks do not count as integration acceptance.
- [ ] Ensure Playwright trace/screenshot/HTML/JSON results and exact head SHA are retained with privacy-safe synthetic data; failed browser startup does not count as test coverage.

**S2-003 exit:** complete passing suite or a signed, time-bounded defect disposition for noncritical exceptions; no unresolved P0/P1 browser defects in the release scope.

## 10. S2-004 - Hydration, request context and SSR correctness (P0/P1)

- [ ] Reproduce and root-cause reported React hydration/nonce mismatch rather than suppressing warnings.
- [ ] Check `apps/platform/app/root.tsx`, `apps/platform/app/entry.server.tsx`, shared route layouts, Vite SSR and Google Node request/response bridges.
- [ ] Validate that CSP nonce is unique as required, consistently propagated to SSR/client scripts, and never inserted from untrusted user headers or stale cache.
- [ ] Validate loader/session context across local Vite, built Node preview and Cloud Run-targeted listener using synthetic authentication.
- [ ] Test route errors, redirects, server/client rendering parity, `Set-Cookie`, `Cache-Control`, CSP, CSRF, bad content types and 404/405/500 behaviour.
- [ ] Test concurrency and multiple requests with different principals to ensure no cross-request context leaks.

**Exit:** no hydration errors on approved routes; a regression test for the specific former failure; safe CSP and session boundaries.

## 11. S2-005 - Public assets, favicon, Git LFS and media reliability (P0/P1)

- [ ] Resolve **missing Git LFS object** behind `imports/residential-application-portal/public/proinspect-courtyard.webp`. Determine whether the actual object is available from an authorised original source, whether the asset is referenced by the live master app, and whether replacement or intentional removal is approved.
- [ ] Do not pass off an LFS pointer file or `GIT_LFS_SKIP_SMUDGE=1` source archive as a deployable, hydrated media artifact. The skip is acceptable only for source-only CI tasks that do not need those bytes.
- [ ] Verify `apps/marketing` and `apps/platform` favicons, icons, manifest, CSS, fonts and images in dev, SSR build and intended serving path. Verify no unresolved 404s, incorrect MIME, bad cache lifetime, external hotlinks or broken alt text.
- [ ] Confirm bundler image optimisation and public-asset routing are deterministic; ensure CI does not depend on locally cached media or private temporary resources.
- [ ] Audit imported media licences and verify photos/logos belong to ProInspect or are otherwise licensed; no unlicensed image copying into public production.
- [ ] Add clean-checkout asset integrity test and built-app smoke that validates critical CSS/JS/media and favicons are served.

**Exit:** clean checkout/build with all required media bytes or documented absence of an unused retired file; full public asset tests pass.

## 12. S2-006 - Formatting, types, dependencies and code quality (P1)

- [ ] Establish a reviewed baseline for `pnpm format:check`; remediate actual code formatting debt without unrelated high-volume rewrites that obscure security/functionality changes.
- [ ] Remove dead imports and unused Cloudflare dependencies only when no active business path depends on them; prefer separate compatibility-removal PRs.
- [ ] Audit runtime and dev dependency vulnerabilities, licences and pinned versions, including Google Cloud clients, React/React Router, PostgreSQL client and build tooling. Document accepted temporary vulnerabilities with compensating controls.
- [ ] Add/prefer static quality checks for TypeScript, Python, Terraform formatting and existing migration verification, scoped by repository reality.
- [ ] Validate error handling, input schemas, logging, common UI components and time-zone/currency primitives rather than just making linters green.

**Exit:** agreed mandatory code checks pass; documented baseline and no unreviewed critical supply-chain exposure.

## 13. S2-007 - Authentication, authorisation, privacy and access isolation (P0)

**Required principal/role coverage:** anonymous user, registered unassigned account, landlord, property manager, staff (including read-only/restricted), tenant, resident/commercial occupant, commercial owner/occupier, strata manager, building manager and council roles that actually exist in the domain. **Do not invent additional role grants.**

- [ ] Reconcile `packages/auth`, `packages/authorization`, `packages/domain`, workspace API dispatch and all specialist workflows; verify principal/session and relationship-based authorization server-side.
- [ ] Test unauthenticated access denial and appropriate redirects for every restricted route and API, including JSON `.data`/React Router loader requests and downloads.
- [ ] Test owner A against owner B's property, bookings, work orders, reports, documents, finance, applicant data and tenancy records; enforce query-time client/relationship scope.
- [ ] Test tenant-to-tenant/room/bed and occupant-to-occupant separation; revoked/expired tenancy and invitation cannot revive authority.
- [ ] Test a property manager without approved engagement cannot self-create control of an owner's property or approve its own professional onboarding application.
- [ ] Test staff roles with read-only and separated approval authority; no self-approval of price changes, credits, refunds, subscriber activation, report issuance or restricted document release where policy prohibits it.
- [ ] Test token hash/replay/expiry, session cookies, CSRF, origin validation, rate limits, explicit account linking and signup/invite flows.
- [ ] Verify security checks apply identically to file data, report generated PDFs, document download links, object generations and uploaded supporting documents.
- [ ] Verify no personal or financial information is exposed in URLs, browser storage, logs, action errors, cached response headers or analytics.
- [ ] Verify workspace-specific names and navigation do not leak unavailable resources; UI hiding must not be relied upon as server authorization.

**Exit:** approved negative-access matrix from `docs/qa/S2-001_COVERAGE_MATRIX.md`, test fixtures and actual head-SHA passing results; no unresolved P0 cross-customer access defects.

## 14. S2-008 - Existing end-to-end operational workflow verification (P0/P1)

- [ ] **Account to property:** email verification -> free account -> landlord workspace -> property profile -> service eligibility; separate professional organisation application -> staff approval -> authorised workspace.
- [ ] **Residential:** property -> tenancy invitation -> tenant consent/claim -> lease/tenancy data and document access -> PCR/report review -> maintenance request -> approved work order -> report delivery -> proper role-specific audit.
- [ ] **Booking:** service discovery -> authenticated customer/property authority -> eligibility/entitlement -> availability -> transactional reservation -> payment obligation -> confirmation -> reschedule/cancel -> staff work order -> report or service closeout.
- [ ] **Agency:** approved owner/agency appointment -> agency-managed property -> scoped staff actions -> billing/statement -> owner reporting -> appointment revocation.
- [ ] **Commercial/strata/co-living:** run existing master workflow variants with test accounts, including negative permissions and restricted records. Do not count isolated `imports/` user interfaces as integrated.
- [ ] **Documents:** upload -> quarantine/scanner -> review -> approved issuance -> recipient access -> expiry/revocation -> retention/purge.
- [ ] **Finance:** test Checkout/invoice -> signed webhook -> idempotent ledger update -> refund/credit with separated approvals -> customer financial history; no real money.
- [ ] **Failure/retry:** webhook replay, missing provider, double booking, stale version, unavailable scanner, expired login link, queue redelivery and database failover simulations where safe.

**Exit:** evidence-backed lifecycle tests on master APIs and UI, with each scenario mapped to one account, one property/tenancy and auditable records.

## 15. S2-009 - Defect register and triage (P0)

- [ ] Create `docs/qa/S2_DEFECT_REGISTER.md` (or existing equivalent) with IDs, severity, ownership, environment, source SHA, reproduction, expected/actual, affected role/data, first occurrence, remediation PR, regression test and verification evidence.
- [ ] Group: P0 security/data integrity/incorrect funds, P1 complete workflow blocker, P2 UI/usability, P3 backlog. Include CI infrastructure defects separately from application defects.
- [ ] Record historical LFS, PR secret-scan permission, `/api/health` browser boot, hydration/CSP, public/visual CI, Terraform WIF old repository reference, public `CF-Connecting-IP` mismatch and incomplete GCP job identity.
- [ ] Fix P0/P1 issues immediately; a deferment requires independently approved scope/risk and an expiration/remediation owner.
- [ ] Prevent false closure: a commit or screenshot alone does not close a defect; the original reproduction and negative tests must pass.

**Exit:** every discovered issue classified, linked and dispositioned; zero unresolved critical scope blockers for the release candidate.

## 16. S2-010 - Final Stage 2 regression and acceptance (P0)

- [ ] Re-run all applicable S2-002, Playwright, marketing, accessibility, server auth, reports, documents and synthetic database checks against the **same immutable candidate SHA**.
- [ ] Include zero-warning/no-hydration startup, full-browser final counts, lint/format policy, asset hydration, security scanners and dependency review.
- [ ] Preserve CI results, artifacts and SHA in a Stage 2 acceptance dossier, with explicit exceptions and signoffs.
- [ ] Ensure no application/CI migrations were modified after the tested candidate without new evidence.
- [ ] Confirm remaining S3/S4 work is documented and feature-gated, not falsely declared complete.

**Exit:** owner/independent reviewer issues a documented Stage 2 GO. Until then, Stage 2 is **NO GO**.

## 17. S2-SEC-001 - Secret scanning, history and supply-chain assurance (P0)

- [ ] Fix `.github/workflows/secret-scan.yml`: recent pull_request-triggered Gitleaks jobs failed with GitHub **403 `Resource not accessible by integration`**, while branch push scans have succeeded. Verify GitHub event types, token permissions, action entitlement/license, comment/upload behaviour and same-repo vs fork boundaries; select an approved credential-free or correctly permission-scoped method.
- [ ] Use least-privilege GitHub job permissions; avoid `pull_request_target` plus untrusted code execution. Explicitly pin permitted action revisions or verified release digests.
- [ ] Scan full reachable history and current source, including imported specialist projects, configs, legacy sample files, workflow envs, Terraform state references and generated frontend assets; respect redaction and secret-handling policies.
- [ ] Triage genuine leaks versus synthetic test fixtures; remove secrets from active runtime, rotate/revoke externally if authorised, and assess history cleanup separately with owner approval. Never paste credential values in issue descriptions or CI logs.
- [ ] Verify dependency/container/SBOM/license advisories, artifact provenance, GitHub branch protection, required checks and no deployment from unreviewed refs.
- [ ] Add tests for insecure cookie/CSRF bypass, forged webhook, public restricted object, request smuggling/oversized body, SSR origin spoofing, role impersonation and unsafe file types.

**Exit:** approved PR + history scan passes and findings are dispositioned, with separate authorization/penetration testing evidence and no unreviewed critical findings.

## 18. Stage 2 minimum acceptance scorecard

| Gate | Minimum acceptable outcome |
|---|---|
| S2-001 | Current route/API/test inventory passes drift CI |
| S2-002 | Independent exact-SHA application checks and PostgreSQL 17 suites pass |
| S2-003 | Complete browser suites executed and in-scope cases pass; no concealed skips |
| S2-004 | Root cause and regression for hydration/context failures |
| S2-005 | No missing required release assets or invalid LFS pointers in deployed output |
| S2-006 | Agreed code quality and dependency policy passes |
| S2-007 | Cross-user, role and restricted-document negative security suite passes |
| S2-008 | Existing operational workflows pass E2E with durable server-side readback |
| S2-009 | Defect register complete; critical defects resolved |
| S2-010 | Candidate-SHA final regression evidence and reviewer GO |
| S2-SEC-001 | Secret/history/CI security scans pass and findings reviewed |

---

# PART V - STAGE 3: FULL GOOGLE CLOUD DEPLOYMENT ARCHITECTURE AND OPERATIONS

## 19. Stage 3 engineering work packages

### GCP-001 - Inventory and approve environment boundaries (P0)

- [ ] Confirm actual Google Cloud project ownership, billing, organization policies, verified regions, data-residency requirements, quotas, approved cost ceilings and project naming. Existing Terraform references project **`proinspect-property-services`** and region **`australia-southeast1` (Sydney)** for nonproduction; do not assume those represent a final production decision.
- [ ] Document separate **development, staging and production** projects/resources or an expressly approved alternative with strict identity, network and data segregation.
- [ ] Register application, database, secret, storage, queue, scheduler, scanner and migration service identities and human approvers; make an architecture diagram and resource inventory.
- [ ] Confirm all resources are owned by authorised ProInspect accounts; avoid applying infrastructure using a personal, unreviewed high-privilege credential.

**Acceptance:** signed environment specification with owners, regions, resource boundaries, estimated costs and deployment approvals.

### GCP-002 - Google Cloud API enablement (P0)

Enable **only** the APIs required by the approved architecture, after checking current project state. Candidate core APIs:

| Category | Candidate Google Cloud service API | Activation condition |
|---|---|---|
| Deploy/run | `run.googleapis.com` | Cloud Run services and migration jobs |
| Build | `cloudbuild.googleapis.com` | Cloud Build pipeline |
| Container registry | `artifactregistry.googleapis.com` | Image storage |
| Database | `sqladmin.googleapis.com` | Cloud SQL PostgreSQL |
| Object storage | `storage.googleapis.com` | Documents and static buckets |
| Background jobs | `cloudtasks.googleapis.com`, `cloudscheduler.googleapis.com` | Authenticated queues and schedules |
| Secrets | `secretmanager.googleapis.com` | Server-side secret versions and access |
| Identity | `iam.googleapis.com`, `iamcredentials.googleapis.com`, `sts.googleapis.com` | Service accounts and federated workflows as applicable |
| Networking | `compute.googleapis.com`, `servicenetworking.googleapis.com` | Private SQL/VPC/HTTPS load balancer/security where selected |
| Monitoring | `logging.googleapis.com`, `monitoring.googleapis.com` | Logs, dashboards and alerting |
| Project bootstrap | `serviceusage.googleapis.com`, `cloudresourcemanager.googleapis.com` | API and project policy management |
| Optional cryptography | `cloudkms.googleapis.com` | Only if approved CMEK/keys need KMS |
| Optional public anti-abuse | `recaptchaenterprise.googleapis.com` | Only if reCAPTCHA Enterprise selected |
| Optional DNS / certificates | `dns.googleapis.com`, `certificatemanager.googleapis.com` | Only if Cloud DNS / Certificate Manager selected |
| Optional Workspace | Gmail/Calendar/Sheets APIs and OAuth consent configuration | Only for individually approved integrations |
| Optional messaging | `pubsub.googleapis.com` | Only if the event design specifically requires Pub/Sub |

- [ ] Record per-environment API list, owner, billing impact and least-privilege service identity.
- [ ] Do not enable unused APIs because the application could hypothetically use them.

**Acceptance:** reproducible infrastructure configuration and validated, reviewed API inventory.

### GCP-003 - Repair GitHub Workload Identity Federation (P0)

- [ ] Inspect `infra/gcp/foundation/main.tf`. The existing provider condition references the **original `info-rbp/proinspect` repo**, an older repository ID and `migration/google-cloud-foundation` branch/workflow. It is not a valid unreviewed production identity for `info-rbp/proinspect-property-services-app`.
- [ ] Resolve the **actual current consolidated repo ID, owner ID, approved workflow reference and trusted GitHub environment**, rather than guessing IDs or weakening claims.
- [ ] Define strict OIDC token audience/issuer, repository/branch/environment conditions and separate dev/staging/prod deploy service accounts. Require an explicit protected environment approval for prod.
- [ ] Review `roles/iam.workloadIdentityUser`, `roles/iam.serviceAccountUser`, Cloud Build/Artifact Registry/Cloud Run/SQL permissions. Do not grant editor/owner or wildcard federation to the repo.
- [ ] Test positive approved-branch deployment token issuance and negative attempts from another repository, PR/fork, unapproved branch and wrong workflow ref.

**Acceptance:** verified trusted federation from new repo and denied impersonation from non-approved contexts.

### GCP-004 - Infrastructure state, Terraform and policy verification (P0)

- [ ] Audit backend GCS bucket `proinspect-property-services-migration-tfstate` and its actual ownership/access; ensure state locking/versioning, encryption, public prevention, retention and break-glass recovery are appropriate.
- [ ] Verify Terraform Google provider version, migration plan and drift. Preserve live resources; never `terraform destroy` or blindly import existing state.
- [ ] Run `terraform fmt`, `terraform validate`, provider checks, plan-to-file, IAM/policy review, secrets detection and cost estimate. Require human approval before any billable `apply`.
- [ ] Distinguish current proof services (`proinspect-migration-dev/staging`) from intended real application services; production must not reuse insecurely configured proof resources without redesign/review.
- [ ] Maintain a reviewed infrastructure inventory with resource names, dependencies, owner and cost.

**Acceptance:** approved, reproducible plan and state access controls; no unexpected resources or privilege escalation.

### GCP-005 - Production-capable Cloud Run Node/React Router runtime (P0)

- [ ] Audit `apps/platform/node/server.mjs`: it requires `FOUNDATION_PROOF=true`, restricts environment to `dev/staging`, and serves operational routes only when adapters and SQL flags are enabled. Separate foundation proof from an approved production server contract; never simply disable all guards.
- [ ] Define public marketing/auth routes, authenticated workspace routes, staff-only routes, webhook ingress and private `/internal/*` endpoints under distinct, testable authorization boundaries. Determine whether one or multiple Cloud Run services are justified by independent security needs.
- [ ] Validate `PORT`, host binding, startup/liveness/readiness health (`/healthz`, `/health`, `/api/health`), timeouts, request size, SSR and asset serving, CSP, session cookies, cache controls, graceful SIGTERM and connection cleanup.
- [ ] Configure CPU/memory, instance min/max, concurrency and connection-pool ceilings against Cloud SQL max connections. Account for cold starts, migrations and partial dependency outages.
- [ ] Ensure untrusted headers such as client-provided `CF-Connecting-IP`, `X-Forwarded-For` and arbitrary Host are not treated as authenticated claims. Establish trusted proxy boundaries before using client address in policy decisions.
- [ ] Add fail-closed secure environment validation, no accidental staging bypass in prod, and real-built-container end-to-end smoke.

**Acceptance:** verified Cloud Run service serves approved operational Node app securely and consistently; no Worker runtime import, fake/proof-only success or cross-request auth leakage.

### GCP-006 - HTTPS ingress, domain, CDN and abuse controls (P0)

- [ ] Design approved external HTTPS entry: public website vs internal services, verified domain, redirects, HSTS/certificates, TLS policy, secure cookies and method/body protections.
- [ ] If using an Application Load Balancer plus serverless NEG and Cloud Armor, ensure **direct Cloud Run URL cannot bypass the edge policy**; select appropriate Cloud Run ingress settings and prohibit unauthorised direct access.
- [ ] Configure Cloud Armor/rate limits, WAF and optional bot evaluation based on actual threat model and costs. Decide how genuine client IP information is established at a trusted edge.
- [ ] Ensure webhook endpoints remain compatible with verified Stripe signature checks, not merely IP allowlists; reject fake signatures even when traffic comes from an allowed network.
- [ ] Test bots, fake forwarded headers, malformed payloads, repeated signup requests, large uploads, CORS/origin and unauthorized internal paths.

**Acceptance:** documented ingress threat model and attack tests, trusted origin handling and no bypass around WAF/Cloud Run IAM.

### GCP-007 - Resolve the public prelaunch/registration security mismatch (P0)

- [ ] The public `prelaunch.tsx` path historically depends on `CF-Connecting-IP` in nonlocal modes, while `apps/platform/node/google/application.mjs` strips untrusted Cloudflare request identity. Reconcile with a Google Cloud-compatible, **verified** request-identity and abuse-protection control.
- [ ] Decide approved anti-bot provider: e.g. reCAPTCHA Enterprise and/or Cloud Armor with appropriate challenge/risk controls, or explicitly approved retention of an external provider where permitted. Do not merely disable Turnstile or fabricate a replacement token.
- [ ] Validate server-side token/action/audience/domain/risk evaluation if the chosen provider uses it; verify expiry, replay, missing token, wrong action and provider outage.
- [ ] Keep signup/enquiries operational only after the replacement is proven and the required security gate passes.

**Acceptance:** public intake works in the actual Google Node context and resists spoofing/automated submission.

### GCP-008 - Cloud SQL PostgreSQL 17 connection and resource integrity (P0)

- [ ] Build on the existing Node Cloud SQL connector with scoped service identity and approved private connection design. Confirm IAM DB authentication, minimum SQL privileges for runtime vs migration, TLS, network access and database existence.
- [ ] Reconcile Node pool settings with Cloud Run max instances, database connection limits and retry strategy. No independent database per portal.
- [ ] Verify connection failure behaviour, read/write timeouts, rollbacks, prepared queries, row isolation, transaction boundaries and secure error responses.
- [ ] Ensure schema D1 baseline (through 0062), additive PostgreSQL `0002`-`0006` and any subsequent master migrations are accounted for in correct order.
- [ ] Explicitly compare SQL semantics: SQLite truth values, autoincrement, CHECK/FK/UNIQUE, date handling, amounts in integer cents, JSON, triggers, collations, `RETURNING`, nulls and lock concurrency.

**Acceptance:** hosted nonproduction Cloud SQL synthetic end-to-end tests with least-privilege identities and zero schema/query drift.

### GCP-009 - Database migration jobs, backup, PITR and recovery (P0)

- [ ] Review current `infra/gcp/foundation/postgres.tf`: the nonproduction sample uses a **ZONAL** Cloud SQL instance and `point_in_time_recovery_enabled = false`; this is **not** sufficient evidence of an approved production HA/PITR policy.
- [ ] Agree separate RPO/RTO, HA/regional availability, backup schedules, retention, PITR, maintenance windows, storage growth, restore permissions and disaster exercises.
- [ ] Run schema migrations through a **single authenticated Cloud Run Job**, never from every application instance, using migration-only credentials and an immutable container digest.
- [ ] Test fresh database, upgrade from supported versions, idempotency, concurrent migrator refusal, interrupted migration recovery, exact checksums and a restore to a separate instance with verified application integrity.
- [ ] Do not modify already applied migration checksums; define data migrations with preflight, backfill, monitoring and staged cutover.

**Acceptance:** successful restore and consistent post-restore application smoke within the approved RPO/RTO; tested migration job runbook and evidence.

### GCP-010 - Cloud Storage document security and lifecycle (P0)

- [ ] Distinguish marketing assets, standard business documents and **restricted** applicant/tenancy/medical-or-sensitive-if-any/legal evidence objects. Use separate buckets/prefix policies only when the chosen design actually enforces isolation.
- [ ] Apply uniform bucket-level access, public access prevention, per-service IAM, encryption, versioning/generation pinning and restricted document caching controls.
- [ ] Implement private upload/download flows with server-side metadata and relationship permission checks. Review signed URL expiry, revocation and avoid treating object path as permission.
- [ ] Ensure uploads are quarantined, type/size validated, scanned and explicitly released before distribution or PDF incorporation. Fail closed on scanner outage.
- [ ] Implement retention, expiry, erasure, subject access, version cleanup, backup and restore with approved policies for each document category.
- [ ] Reconcile R2-to-Cloud Storage semantics (multipart upload, `head`, `put`, `get`, `delete`, metadata, list, generation), with hosted tests and negative-access proof.

**Acceptance:** signed-off confidential document lifecycle on nonproduction Cloud Storage, including cross-account denial, malware fixture, revocation, recoverability and expiry.

### GCP-011 - Private document malware scanner (P0)

- [ ] Reuse and verify the existing ClamAV/private-scanner code and test engine; do not infer a hosted scanner exists because CI's synthetic antivirus test passes.
- [ ] Choose approved scanner placement (private Cloud Run service or equivalent), authenticated call path, IAM, request/response signatures, body limits, timeouts, retries, quarantine and scanning outcomes.
- [ ] Test genuine benign files, EICAR test pattern, scanner down, ambiguous result, oversized file, compressed/container formats and permission denial; avoid logging document contents.
- [ ] Ensure scanner cannot be bypassed by editing object metadata or uploading via an unrelated specialist portal.

**Acceptance:** hosted scanner test, private access isolation and fail-closed document publication.

### GCP-012 - Cloud Tasks, event outbox and retry consistency (P0)

- [ ] Verify queue name, target URL, internal path, service account and OIDC token from **both Terraform queue config and `apps/platform/node/google/bindings.mjs` enqueue code**. Queue-level configuration does not excuse missing authentication in an individually submitted HTTP task.
- [ ] Enforce `roles/run.invoker`, expected audience, signing identity, method and payload validation for internal task dispatch; reject direct anonymous requests.
- [ ] Ensure durable outbox write and business transaction commit agree; if enqueue fails, no paid/approved business event is silently lost.
- [ ] Make task handlers **idempotent** by stable event IDs, dedupe ledger and safe retries; verify lost acknowledgement, repeated task, random reorder, concurrent workers and poison payload.
- [ ] Configure max concurrency/rate, retries/backoff, monitoring, alerting and a reviewed replay/poison-message handling policy. Do not assume Cloud Tasks guarantees exactly-once delivery.

**Acceptance:** hosted nonproduction task delivery and negative IAM test; simulated replay produces one financial/booking effect.

### GCP-013 - Cloud Scheduler and time-based business flows (P1)

- [ ] Map each legacy scheduled action to an explicit owned job: outbox, daily expirations, booking hold cleanup, reminders, reports, subscriptions, legal/record retention and other verified master actions.
- [ ] Keep all schedules **paused until the corresponding feature has passed domain/security/provider testing**.
- [ ] Authenticate Scheduler with a dedicated OIDC invoker and correct audience; verify jobs never use personal credentials or unauthenticated public URLs.
- [ ] Make jobs UTC/time-zone aware (especially WA local date and recurring billing), bounded, idempotent and safe after missed runs or clock jumps.
- [ ] Audit duplicate schedules, end-of-month/daylight-saving logic, concurrency, retries and monitoring, including no double invoice or tenant notification.

**Acceptance:** one explicitly approved schedule per workflow, documented owners and safe retriable job tests.

### GCP-014 - Secret Manager, encryption and key rotation (P0)

- [ ] Define server-side secret inventory per environment: session/auth cryptography, data encryption keys, Stripe webhook/API keys, email/provider secrets, Google integration OAuth secrets, document scanner secrets and signing credentials as actually required.
- [ ] Use individual Secret Manager versions, least-privilege service identities and documented rotation. Never commit `.env` files or use front-end-accessible variables for payment/identity secrets.
- [ ] Separate encryption key rotation from data migration and establish a tested key/version/decryption/rollback strategy, including AAD and previously issued documents/tokens.
- [ ] Audit secret exposure in Terraform state, Cloud Build logs, GitHub Actions, application errors and crash reports. Preserve production incident response procedure.

**Acceptance:** no plaintext credentials in repository/client bundle/logs; verified secret retrieval and rotation/recovery in approved nonproduction.

### GCP-015 - Cloud Build, Artifact Registry, image provenance and releases (P0)

- [ ] Inspect `infra/gcp/cloudbuild.yaml` and `apps/platform/node/Dockerfile`; rebuild with pinned dependencies, `SOURCE_SHA`, SBOM/scanning, nonroot runtime and deterministic assets. Verify all required Git LFS media is actually available for release.
- [ ] Verify Cloud Build source identity and GitHub permissions, project/service account, Artifact Registry repository and build access, vulnerabilities, image digest and reproducible deployment.
- [ ] Deploy by **immutable SHA256 image digest**, not an uncontrolled moving tag. Preserve exact git SHA, build logs, dependency integrity, migration status and approval record.
- [ ] Introduce protected dev -> staging -> production promotion without rebuilding business code between environments. Separate deployment identity and service identity.
- [ ] Use Cloud Run revision labels and staged traffic allocation/rollback with strong environment gates, not unchecked continuous production deploy.
- [ ] Eliminate active Cloudflare deployment triggers; never break historical reference repos without approval.

**Acceptance:** signed/traceable image with exact source, successful safe nonproduction rollout and tested revision rollback.

### GCP-016 - Monitoring, logging, audit and incident response (P1)

- [ ] Establish request ID/correlation ID across SSR request, booking, Stripe event, task, scheduler job, PDF generation and outbound notification.
- [ ] Use structured privacy-safe logging, never full secrets/tokens/client identifiers/financial account details. Mask restricted applicant/tenancy/document fields.
- [ ] Define dashboards and alerts for 5xx, latency, instance failures, SQL saturation, queue backlog, failed webhooks, unpaid/duplicate invoice events, scanner outage, denied auth spikes, document access anomalies and backups.
- [ ] Define named on-call roles, runbook, escalation path, support workflows and incident evidence retention; do not invent phone numbers or SLO values.
- [ ] Test alert firing/recovery in an approved nonproduction environment, including retention and audit tamper visibility.

**Acceptance:** working dashboards, delivered alerts and an operational response drill.

### GCP-017 - Performance, scalability and cost controls (P1)

- [ ] Load test representative public and authenticated flows, file uploads, PDFs, database-heavy dashboards, 20-way booking contention and simultaneous webhook/job retry.
- [ ] Define/approve concurrency, p95/p99 targets, Cloud Run instance caps, SQL pool limits, storage size, task rate, egress, Cloud Armor costs, scanner expense and budgets.
- [ ] Apply cloud budget alerts and cost attribution labels; avoid surprise spend from AI Studio deploys or high-volume test jobs.
- [ ] Optimise expensive routes/queries based on measurements, not assumed performance. Verify graceful degradation during provider outages.

**Acceptance:** owner-approved performance/cost envelope, measured tests and verified alerts.

### GCP-018 - Network, DNS, certificates and service boundary hardening (P1)

- [ ] Review private Cloud SQL VPC peering/subnets, Cloud Run egress, proxy/CDN, Service Networking, Cloud Armor, HTTPS certificates and DNS plan.
- [ ] Review service-level public access/ingress restrictions and private scanner/job endpoints. Admin/staff authorization must remain application-enforced even where network is trusted.
- [ ] Implement domain ownership verification, redirect policy, security headers and trusted origin; never repoint production domains without approved cutover.
- [ ] Test SSR public endpoints, Stripe webhook ingress, Google Workspace OAuth callbacks, email magic links and download URLs in staging with the final chosen hostname.

**Acceptance:** documented network graph, negative bypass tests and approved DNS/certificates.

### GCP-019 - Google Cloud staging deployment rehearsal (P0)

- [ ] After G1 and necessary G2 checks, provision **approved nonproduction** resources only; review the exact Terraform plan/cost before apply.
- [ ] Deploy immutable Node container digest with adapter flags carefully enabled, run Cloud Run migration job against a disposable hosted DB, then validate application health and synthetic workflows.
- [ ] Test public signup, professional approval, property setup, booking transaction and report/document permission denial on hosted architecture before enabling further specialist features.
- [ ] Verify Cloud Storage, scanner, Tasks/Scheduler, Secret Manager, IAM, logs/alerts, database backup restore and deployment rollback.
- [ ] Record every resource identifier, git SHA, image digest, flags and results; clean test data without destroying shared approved infrastructure.

**Acceptance:** signed hosted staging dossier. Does **not** authorise user-facing production traffic.

### GCP-020 - Legacy Cloudflare and migration retirement (P1, after parity)

- [ ] Inventory Worker-only imports, `@cloudflare/workers-types`, Wrangler, Miniflare, legacy D1/R2/Queues/Cron/Turnstile and disabled preview workflows.
- [ ] Confirm business behaviour has equivalent verified Node/PostgreSQL/Google contract tests before deleting a historical adapter.
- [ ] Remove Cloudflare dependencies **from active production runtime/build/release** and documentation; keep archived legacy source only where required for legal/migration provenance.
- [ ] Separately plan historical Cloudflare DNS/credential/resource retirement, data extraction, evidence retention and rollback after official production cutover. Decommission only with explicit owner authorization.

**Acceptance:** no active Cloudflare deployment dependency, no lost domain/security behaviour and separately approved historical system retirement.

---
# PART VI - STAGE 4: FULL SPECIALIST PORTAL AND MASTER APPLICATION INTEGRATION

## 20. Stage 4 integration principles

**Never treat a source import as a live feature.** For every specialist capability, Gemini must compare: (1) Source of Truth, (2) imported source, (3) master UI routes, (4) master domain/API, (5) PostgreSQL entities/migrations, (6) authorisation, (7) security, (8) tests and (9) actual runtime feature flags. Integrate only the missing, approved capability.

A feature is **integrated** only when a user can complete its intended task via the **consolidated master route** and the durable server-authoritative data can be read by the correct other portal, with positive/negative tests passing.

### 20.1 Master entities and ownership

- **Identity:** one verified person/principal; email verification, session and invitations governed by master `packages/auth` and authorization rules.
- **Organisation/customer account:** reviewed professional agency where applicable, owner and firm membership, appointment authority and defined workspace kind/scope.
- **Property:** unique authoritative property record; residential/commercial/strata attributes, owners, agents, occupants and access rules.
- **Tenancy/occupancy:** valid period, tenant and room/bed relationship where applicable; lease/signed form metadata, expiry and permission lifecycle.
- **Service engagement:** customer, property, catalogue code, entitlement/quote, appointment, order, approval, deliverable, cancellation status.
- **Finance:** immutable cent-based money values, approved invoicing/payment intent, settlement, refund/credit, audit and outbox, with customer/third-party/regulated-money categories distinct.
- **Document/report:** restricted object, classification, identity/relationship, version/generation, scanner outcome, review and issuance state.
- **Workforce and supplier:** staff roles, assigned contractors, quotes, completed work, invoice approval, notes, required qualifications and audit, subject to approved business scope.
- **Notifications/integrations:** consent, recipient role, template version, provider message state, retry/idempotency and audit reference.

**Anti-patterns:** duplicate users across portals; application status stored only in browser; customer price computed only in React; multiple Stripe ledgers; spreadsheet as primary tenancy database; insecure object URLs; an unreviewed direct-debit mandate bypassing compliance.

## 21. SP-RES - Residential Application Portal integration (P0/P1)

**Import:** `imports/residential-application-portal/`  
**Master UI references:** public listing/application routes under `apps/platform/app/routes.ts`, including `/properties-for-lease/:kind/:slug/apply`, `/rental-application/:token`, `/rental-application/recover`, `/rental-package/:token`, `/rental-recipient/verify/:token`; staff/customer workspace routes `/w/:kind/:scopeId/rental-applications`, `/rental-applications/:applicationId`, `/rental-applications/:applicationId/print`.  
**Master API reference:** `apps/platform/worker/api.ts` and relevant `rental-*` / leasing feature modules.

### SP-RES-01 - Functional comparison

- [ ] Catalogue every imported screen, form field, validation, draft state, employment/income section, applicant household/co-applicant, rental history, emergency contact, reference and evidence upload. Compare actual Source of Truth and master schema; mark each as `already in master`, `missing approved`, `prototype-only`, `requires decision` or `out of release`.
- [ ] Preserve applicant privacy and lawful/approved collection purposes. Require explicit applicant consent for reference checks, declarations, upload/use and any third-party screening provider; avoid speculative scoring or discriminatory automation.
- [ ] Keep one application ID across web routes, staff review, email links, documents and tenancy handover.

### SP-RES-02 - Applicant journey and recoverability

- [ ] Implement/reconcile property listing -> application initiation -> verified applicant -> save draft -> validated sections -> co-applicant invite/verification -> upload -> declarations -> submit -> receipt -> status and secure recovery.
- [ ] Support partial completion, resumption, session expiry, accessibility, mobile screens, constrained uploads and clear validation errors without exposing data on URLs.
- [ ] Verify token-bound application access, household permissions, withdrawal/expiry and concurrent updates.

### SP-RES-03 - Private documents, references and checks

- [ ] Integrate upload through master restricted Cloud Storage contract with scanner/quarantine and explicitly approved retention policy.
- [ ] Implement permissions per applicant, co-applicant, owner/agency reviewer and restricted staff. Prevent a property owner from viewing unrelated applicant records even where both participate in the same market.
- [ ] Reference invitations must be consented, token-bound, expiring, auditable and resistant to replay; provider responses cannot silently approve/reject an applicant.

### SP-RES-04 - Staff review, outcomes and tenancy handover

- [ ] Staff sees submitted applications for an assigned property only, with review queue, evidence, notes, decision trail, approvals and applicant notifications.
- [ ] Keep customer/agency's tenant selection/approval authority as defined in the Source of Truth. Do not auto-approve based on AI scoring, income or document extraction.
- [ ] After authorised approval, hand over accepted applicant data to a proposed tenancy/lease process **only after required contracts, consents and legal steps are completed**.
- [ ] Ensure unsuccessful/withdrawn application handling, retention and secure erasure according to approved privacy rules.

### SP-RES-05 - Data and test acceptance

- [ ] Reconcile schema with `database/postgres/migrations/` and master application domain, use additive forward migration and synthetic fixture builders.
- [ ] Execute applicant vs co-applicant vs unrelated user vs owner vs agency vs staff positive/negative tests; token replay, wrong property, upload threat, expired consent, duplicate submission and concurrent review.
- [ ] Browser test mobile/desktop, draft recovery and completed applicant -> review -> approved tenancy handover without an independent import server.

**Exit:** every approved applicant workflow functions through master routes, master auth, PostgreSQL and restricted storage; no parallel applicant store or unreviewed data migration.

## 22. SP-ONB - Onboarding Platform integration (P0/P1)

**Import:** `imports/onboarding-platform/`  
**Master routes:** `/start`, `/onboarding`, `/organisation`, `/workspaces`, `/invitations/accept`, `/w/:kind/:scopeId/properties`, `/w/:kind/:scopeId/tenancies`, `/w/:kind/:scopeId/co-living-onboardings`.  
**Master authoritative modules:** `packages/onboarding/`, `packages/auth/`, `packages/authorization/`, `packages/domain/`, master property/tenancy API.

### SP-ONB-01 - Applicant/customer identity and free registration

- [ ] Compare imported registration UI against the master server-verified email/session contract; do not replace it with local-state or imported Firebase account ownership.
- [ ] Support approved free individual landlord account, verified identity, business/contact details, acceptance and privacy notices. Do not create paid subscriptions or financial entitlements by default.
- [ ] Ensure account creation is idempotent and appropriate user/organisation linking does not allow account takeover.

### SP-ONB-02 - Professional organisation, owner and agency workflows

- [ ] Collect approved agency/organisation details and evidence, record status `submitted/review/pending/approved/rejected` as supported by authoritative business definitions.
- [ ] Staff review and approval must be independent of applicant; only approved membership and appointment grants yield professional workspace authority.
- [ ] Property owners can review/invite an agency under explicit permissions; support revocation, delegation/expiry, conflicts and staff audit.
- [ ] Migrate useful imported forms into master routes without duplicating customer or property records.

### SP-ONB-03 - Property portfolio and tenancy onboarding

- [ ] Support property profile, residential/commercial classification, ownership/management evidence, unit/lot/room relationships, service area, access method, tenancy occupancy and approved operational instructions.
- [ ] Verify unique property identifiers, duplicate detection, approved owner/agency mapping, property historical records and amendments without losing original audit provenance.
- [ ] Support **new and existing tenancy onboarding** as separately approved workflows: invitation/verified identity, intended occupancy, lease/form evidence, relevant bond status and handover of issued records.
- [ ] **Conditional proposed workflow only:** tenancy lease signing -> bond documentation -> rent direct-debit setup and initial bond payment, and importing existing tenancies, were discussed as potential application requirements. **Do not implement collection or mandate activation as approved facts.** The Source of Truth explicitly restricts handling rent/bond/client money; the specific licensed provider, funds custody, trust-account treatment, legal disclosure, bond lodgement, mandate owner, consent and reconciliation must receive separate approval.
- [ ] Where external lease signing is approved, verify e-sign provider, document templates/version, signatory authority, tamper-evident final record and lawful notice/delivery.

### SP-ONB-04 - Co-Living and Co-Sharing onboarding

- [ ] Reconcile co-living project/property setup, private room/bed allocation, tenant privacy, lawful building/space rules, occupancy agreements and specialist add-ons.
- [ ] Address **CON-03** explicitly: Co-Living vs RoomShare terminology and applicability; do not map a living arrangement onto an unapproved subscription, lease form or authority.
- [ ] Verify overlap constraints, consent, visibility, maintenance access and property/room-specific financial attribution.

### SP-ONB-05 - Operational and test acceptance

- [ ] Test free owner -> property -> permitted service, professional agency request -> staff approval -> owner agency appointment, verified occupant invite and revocation.
- [ ] Test cross-organisation denial, self-approval prevention, tenancy-room overlap, duplicate property, lost invitation and signed record release.
- [ ] Test accessibility and client portal continuity; all records must be visible from master staff/owner/occupant views according to permissions.

**Exit:** imported onboarding features are reconciled into one identity and property model and correctly handed over to master portals, without external prototype data authority.

## 23. SP-BOOK - Booking Portal integration (P0/P1)

**Import:** `imports/booking-portal/`  
**Master public/registered entry:** `/book/:serviceId?`, `/w/:kind/:scopeId/book/:serviceId?`, `/w/:kind/:scopeId/bookings`, `/w/:kind/:scopeId/work-orders`, `/w/:kind/:scopeId/finance`; historical guest `/guest/*` and `/api/guest/*` routes have account-required/retired behaviour in relevant flows.  
**Master booking/finance:** `packages/booking/`, `packages/guest-booking/`, `packages/service-catalogue/`, `packages/finance/` and PostgreSQL ledger.

### SP-BOOK-01 - Booking UI and journey reconciliation

- [ ] Compare imported catalogue cards, stepper, date picker, quote, checkout, confirmation, rescheduling, cancellation, customer dashboard and staff roster to current master features.
- [ ] Integrate missing approved UX with master route/API; do not create a separate booking database, pricing engine, payment order or Stripe customer account.
- [ ] Maintain server-verified customer, property, subscription entitlement and service eligibility. The source import's unrestricted guest checkout does **not** automatically override the master account-required direction.
- [ ] Reconcile previously merged registered booking entry support for landlord, property-manager, commercial and strata-manager workspaces; prove actual server access for each, plus deny view-only, tenant and unrelated workspaces.

### SP-BOOK-02 - Availability, holds, scheduling and concurrency

- [ ] Define actual service eligibility, geographic/service area, duration, resource, employee/contractor/calendar constraints, property access, lead time and booking state.
- [ ] Use PostgreSQL transactional capacity/locking and durable time-limited holds; review hold expiry, reschedule and cancelled booking release, provider availability disagreement and multiple Cloud Run instances.
- [ ] Test at least concurrent-booking collision, identical retry, modified replay, adjacent half-open slots, blocked resources, stale optimistic version and late transaction rollback.
- [ ] Handle Australia/Perth display timezone separately from canonical UTC timestamps; do not silently reinterpret provider time zones.

### SP-BOOK-03 - Commercial entitlement, quotes and financial obligations

- [ ] Distinguish included subscription services, allowed quota, separately billable services, approved customer account terms, quote-required jobs and externally incurred property costs.
- [ ] Implement master server-side quote preview and accepted-quote persistence with snapshot/version of service rules; no raw client price trust.
- [ ] Create Payment Intent/Checkout Session/invoice **in Stripe test mode only** if approved test contract exists; signed event must update one ledger idempotently.
- [ ] Avoid marking appointment paid/confirmed simply because browser returned from Stripe; confirm authenticated provider event/ledger and capacity state.

### SP-BOOK-04 - Confirmation, staff handover and changes

- [ ] Create auditable work order with assigned service, customer, property and required access instructions only when booking and payment/approval conditions are satisfied.
- [ ] Implement approved SMS/email/in-app confirmation, customer booking history, reschedule/cancel/refund/credit paths and attendance completion as distinct states.
- [ ] Apply customer-notice/cancellation/non-access fees only where approved terms permit them; service-level 50% candidates do not automatically define all cases.
- [ ] Validate staff roster/calendar reconciliation and double-booking prevention, including integration failure recovery.

### SP-BOOK-05 - Full acceptance

- [ ] Synthetic owner -> book -> pay/test -> signed webhook -> staff schedule -> property report -> issue; negative/expired/duplicate/refund scenarios.
- [ ] Customer journey on mobile, desktop and keyboard; accessible date selection; no direct Stripe/Google provider secrets in browser.
- [ ] Confirm guest/request routes that have been retired clearly redirect/deny without secretly reviving paid anonymous booking.

**Exit:** one master booking engine with cross-portal end-to-end evidence, transactional financial effects and verified scheduling/authorisation.

## 24. SP-X - Shared platform and cross-portal integration work (P0/P1)

| ID | Work package | Required deliverable | Acceptance |
|---|---|---|---|
| SP-X-01 | Single identity and profile | One verified session/account, invitations and approved membership across all portals | Cross-portal login/logout, expiry, revoked role negative tests |
| SP-X-02 | Master PostgreSQL data | One owner/property/organisation/tenancy/booking/report/ledger model; no duplicate specialist DB | Data lineage, FK constraints and cross-portal readback |
| SP-X-03 | Shared design and navigation | Consistent branding, responsive UI, accessible information architecture, role-aware navigation | 390px, desktop, keyboard, WCAG-oriented checks and route correctness |
| SP-X-04 | Customer/owner portal | Property, booking, subscription/charges, approvals, reports, notices and documents within authorised scope | Synthetic owner lifecycle and denial of other portfolio |
| SP-X-05 | Tenant/resident portal | Verified tenancy/room; issued records; requested maintenance; PCR response; authorised communications | Tenant A cannot see tenant B, and cannot self-issue owner rights |
| SP-X-06 | Commercial/occupant portal | Commercial premise/lease, documents, requests, occupancy and authorised finance | Occupant and owner data separation and accurate terms |
| SP-X-07 | Strata/building/council portal | Scheme/lot relations, common property operations, maintenance, notices, governance | Each audience has only mandated scheme authority; expiry/revocation |
| SP-X-08 | Staff/admin portal | Review queues, calendars, property/service operations, private cases, finance oversight, release gates | Roles, audit, separation of duties, negative staff privilege tests |
| SP-X-09 | Reporting | Field observations, photos, offline drafts/sync, review, PDF render, issue, dispute/response | Version/sync conflict and restricted PDF download tests |
| SP-X-10 | Documents | Quarantined upload, version, private issue, expiry, retention/erasure and reader authorization | Scanner fail-closed and cross-account access denied |
| SP-X-11 | Notifications | Consent-aware email/in-app reminders and verified recipient routing | Idempotent delivery, suppression, bounce/failure, audit |
| SP-X-12 | Business search/records | Search, filter, pagination, audit and detail views within tenant/role scope | Data isolation with deep links and exports |
| SP-X-13 | Agency/owner handover | Explicit appointment/authority, scope, termination and property records | No self-approval or privilege retention after expiry |
| SP-X-14 | Shared legal acceptance | Dated, versioned accepted terms by feature and responsible party | No payment/e-sign route without required acceptance |
| SP-X-15 | Integration error recovery | Outbox, manual replay, provider status and compensating actions | Partial failures are visible, traceable and safe to retry |

## 25. Full sector and operating-model completeness

**The product encompasses all five categories**, but do not assume every possible product is release-ready. For each service category, create a *service contract matrix* with: service ID, detailed scope, prerequisites, pricing approval, GST treatment, booking type, entity/property authority, staff/contractor qualifications, outputs, document/privacy policy, permissions, feature flag and test status. Mark items `approved-launch`, `deferred`, or `requires-definition` based on the Source of Truth and explicit owner decisions.

### 25.1 Residential (45 unique Source of Truth service IDs)

| Group | Authoritative IDs | Named services to reconcile | Mandatory gates |
|---|---|---|---|
| `PRO-RES-01` Property Inspections and Reporting | `001`-`010` | Property Condition Report (PCR), Routine Inspection, Property Inventory Report, Pre-Leasing Condition Inspection, Follow-Up Routine Inspection, Exit Inspection, Exit Inspection with Outgoing Tenants, Video Walkthrough, Property Photography, Vacant Property Checks | Correct reporting/form templates, tenant response, lawful access, staff evidence, appointment scope |
| `PRO-RES-02` Property Marketing and Leasing | `001`-`006` | Open Homes, Private Open Homes, Property Marketing, Application Support and Hosting, Tenant Reference Checks, Residential Tenancy Agreement | Application approvals, privacy, marketing inclusions, lawful contract and consent scope |
| `PRO-RES-03` Maintenance and Insurance | `001`-`003` | Maintenance and Contractor Attendance, Completed Works Inspection, Insurance Claims Management | Owner expenditure approvals, qualifications, quote/contractor separation |
| `PRO-RES-04` Property Access and Key Management | `001`-`003` | Key Safe Installation, Locksmith Services, Key Auditing | Restricted key data, authorised access, visit and incident logs |
| `PRO-RES-05` Security Bond Administration | `001`-`004` | Lodgement of Security Bond Money, Variation of Security Bond Money, Security Bond Release Application, Management of Bond Disputes | Do not custody or move regulated bond money without explicit approved lawful design |
| `PRO-RES-06` Tenancy Related Forms | `001`-`019` | Form 10, 11, 19, 20, 21, 24, 25, 26, 27, 28, 1A, 1B, 1C, CP2, 3, 12, 13; Eviction Support and Management; Abandonment of Goods Management | Current WA prescribed forms, notice timing, owner/staff signatory approval, no unlawful action |

- [ ] Reconcile **all 45** IDs and names with the master `packages/service-catalogue/` and operational service contract. Distinguish descriptive marketing pages from purchasable services.
- [ ] Reconcile current Source of Truth **individual listed fees** and proposed units with the actual Pricing Guide; do not silently configure live payment until individual GST inclusion/exclusion is approved.
- [ ] Implement two **approved-in-principle source-document** monthly subscription plans at their Source of Truth values, but retain live pricing flags disabled until CON-01/document-specific charging and terms are formally reconciled.
- [ ] Build entitlements and allowances at property and active period level. Never charge a standard included service twice; prohibit unapproved free services when a pricing-guide dash is ambiguous.
- [ ] Review WA legal forms and tenancy notice, entry, rent, abandoned property and bond requirements as current legislation; publish only validated, versioned templates and workflows.
- [ ] Implement evidence/document/version/audit workflows and owner/tenant/staff permissions for PCR, routine inspection, exit and follow-ups.
- [ ] Separate direct property expense approval from ProInspect service revenue. Any cancellation and non-access fees must use approved timing/waiver policy, not only the proposed 50% rate.

### 25.2 Commercial services

- [ ] Map commercial landlords, agency, business owners, occupants and approved staff to commercial property/tenancy and business-transaction authority.
- [ ] Reconcile commercial property inspection/PCR, routine/exit/make-good, advertising, open homes, applications, licence/sublease/assignment documents and maintenance/access/key workflows.
- [ ] Integrate staff review of commercial applications, private applicant documents, approval and occupancy handover; test business-to-business isolation.
- [ ] Implement commercial terms, rent/turnover calculation, POS reconciliation and revenue split **only after separate financial, tenancy, processor and contractual approval**. The proposed turnover-rent model in the Source of Truth is a strategic product description, not authorisation to handle retailer proceeds.
- [ ] Keep business due diligence, acquisitions and sales as independent, approved scoped engagements with confidentiality, conflicts and licensing review, rather than generic checkout services.

### 25.3 Strata services

- [ ] Define strata company, strata manager, council of owners, building manager, lot and common property roles/relationships based on actual documented authority.
- [ ] Implement common property issues/inspections, maintenance/work orders, budgets/approvals, records, notices, key/access tracking and council review where authorised.
- [ ] Enforce scheme/lot/unit boundaries; a council member cannot see an unrelated scheme's restricted client/tenant records.
- [ ] Reconcile staff review queues, meeting/decision records, document versions, contractor scope and strata compliance obligations against approved contracts and WA legislation.

### 25.4 Co-Spaces / Co-Living / Co-Working / Co-Sharing / RoomShare

- [ ] Obtain a decision for CON-03 to distinguish **Co-Spaces** category, Co-Living vs RoomShare product label, separate room/bed tenancy rights, and Co-Working/Co-Sharing service scope.
- [ ] Reconcile property configuration, private room/bed/unit allocations, occupant invitations, shared spaces, occupancy dates, access, maintenance, communications, charges and document permissions.
- [ ] Enforce concurrency/overlap rules for one room/bed, privacy between occupants, specific property access and verified owner/agency authority.
- [ ] Keep any rental-income collection, security bonds, licence vs lease terms and utilities apportionment behind legal/provider approval; do not activate based on prototype labels.

### 25.5 Construction, maintenance and modular projects

- [ ] Define approved maintenance, construction, fit-out, refurbishment and modular-building service scopes and qualification/licensing requirements.
- [ ] Establish request -> site assessment -> quotation -> customer expenditure approval -> contractor assignment -> attendance -> variation -> completion evidence -> invoice/report, all with auditable transitions.
- [ ] Separate public marketing of construction/modular offerings from booked or purchasable operational capabilities; defer unapproved products.
- [ ] Reconcile supplier onboarding, insurance/qualification record, safety/incident reporting, purchase orders, cost variations, warranties and document handover.

### 25.6 Service arrangement models

- [ ] **On-Demand:** verified account/property, approved one-off price/quote, payment/prepay/approved account terms, booking and delivery.
- [ ] **Subscription:** approved plan, property billing unit, effective dates, allowances/inclusions/exclusions, monthly renewal, cancellation notice, grace/failed payment, amendments and ledger.
- [ ] **Managed:** signed agreement and delegated service scope, spending authority, owner approval boundaries, service levels, periodic statement and termination.
- [ ] **Project-Based:** agreed scope, milestones, variations, subcontractors, deliverables, staged approval and invoicing.
- [ ] **Transaction-Based:** business/property transaction authority, legal/licensing prerequisites, due diligence confidentiality, agreed staged or success fees and audit.
- [ ] **Tailored:** individually approved terms and service bundles, never constructed by hidden/unchecked default eligibility.

---

# PART VII - STRIPE, GOOGLE WORKSPACE, TENANCY MONEY AND COMMERCIAL CONTROLS

## 26. PAY - Unified Stripe implementation, test-mode first (P0)

### PAY-01 - One financial authority

- [ ] Use only master finance/booking/order ledger; do not copy the booking import's independent Stripe customer records, separate SQLite/Firestore orders or transaction history as live authority.
- [ ] Map each authorised payer, customer, organisation/property, quote, service, subscription, invoice and expense to stable server-generated identifiers.
- [ ] Use integer cents (`AUD`), explicit tax treatment, immutable provider event IDs and reconcilable ledger state. Prevent client-edited amounts and double charges.
- [ ] Distinguish **ProInspect service fee**, **approved third-party contractor/property expense**, **regulated rent/bond/client money** and **provider transfer/marketplace** semantics.

### PAY-02 - Stripe Checkout / one-off service payments

- [ ] Create a test Checkout Session/Payment Intent only after server-side service eligibility, current price/quote snapshot, property authority and booking availability checks.
- [ ] Persist order state as pending until signed webhook; success redirect alone must not fulfil work order or cause duplicated receipts.
- [ ] Handle declined card, expired session, abandoned checkout, retry, partial/full refund, cancellation fee and settlement mismatch with separate ledger transitions.

### PAY-03 - Subscriptions

- [ ] Record Source of Truth monthly plan semantics and authorised amount only after CON-01 and GST/terms are reconciled.
- [ ] Implement server-controlled plan version, per-billable-property subscription eligibility, plan changes, billing anchor, invoices, proration policy (approval required), failed-payment handling, grace/suspension and cancellation effective date.
- [ ] Implement entitlement check at time of booking and booking modification; subscription inclusion should prevent duplicate standard service billing.
- [ ] Provide customer billing portal only when provider authentication, account scope and redirect origin are validated.

### PAY-04 - Stripe webhooks, refunds and ledger reconciliation

- [ ] Verify webhook signature using raw body and versioned secret, validate event types/accounts, deduplicate by event ID+payload hash and ensure transactional idempotency.
- [ ] Process asynchronous and out-of-order events, including refunds, disputes, failed invoices, credit notes, account updates and payment adjustments where approved.
- [ ] Enforce separation of duties for credits/refunds; prohibit self-approval where master policy requires maker-checker review.
- [ ] Provide safe replay, dead-letter and reconciliation reports; reconcile Stripe provider totals with master invoices and settlement.

### PAY-05 - Contractor Connect and marketplace

- [ ] Assess Stripe Connect or other provider contracts **separately** from normal service payments. Do not automatically activate transfers, direct charges, application fees or marketplace collection.
- [ ] Verify licensing, contractor KYC, taxation, beneficiary identity, fee disclosure, payout/refund/dispute responsibility and correct funds flow before enabling any transfers.
- [ ] Keep `CONTRACTOR_PAYMENTS_ENABLED`, `STRIPE_CONNECT_COLLECTION_ENABLED`, `STRIPE_CONNECT_TRANSFERS_ENABLED` and similar flags **false until approved**.

### PAY-06 - Rent, bond and direct-debit proposals

- [ ] Distinguish tenant payment of **rent or bond** from ProInspect's own fees. Source of Truth Section 3.6.8 explicitly disallows unapproved ProInspect handling of regulated tenancy funds.
- [ ] Record a legally verified decision about processor, trust/custody, bank mandate, bond lodgement, landlord/agent recipient, ledger ownership, refunds, chargebacks, initial payment, payment failures, fees and authorisation to debit.
- [ ] Only after approval, design new-tenant lease -> verified bond documentation -> external lawful payment/mandate creation -> tenancy activation -> staff/owner visibility and existing-tenancy migration. Do not route these through ProInspect's ordinary operating revenue ledger.
- [ ] Require explicit consent, evidence, change/revocation process, notices and security safeguards. Do not store raw bank account details in app/browser logs.

**Financial exit:** signed provider test-mode end-to-end scenarios, reconciled ledger/permissions and independently approved commercial rules; separate signed live-mode decision before any real payment/transfer.

## 27. INT - Google Workspace and other provider integration work (P1)

### INT-01 - Integration architecture

- [ ] Identify which business tasks truly need Gmail, Google Calendar, Google Sheets, Google Drive/Docs, OAuth, e-sign, SMS, property-report tool or another specialist provider. A connector existing in `imports/` is not an approved requirement.
- [ ] Prefer minimal, scoped OAuth/service-identity permissions; use customer consent and reviewed domain-wide delegation only if absolutely required and separately authorised.
- [ ] Use Secret Manager and server-only credentials; protect callback endpoints with state/nonce/signature/authorized origins and secure logs.
- [ ] Define retry, idempotency, rate limits, provider errors, account revocation, staff ownership and data retention for each integration.

### INT-02 - Google Calendar / appointments

- [ ] Make master booking availability authoritative; Google Calendar sync must not independently confirm a service without PostgreSQL reservation and staff scheduling rules.
- [ ] Map organiser/resource calendars, employee time-off, time zones, updates, cancellations and conflict resolution; avoid duplicate invitations on task retry.
- [ ] Implement stable calendar event IDs and reconciliation with booking/work-order version; revoke calendar access without leaving orphaned business records.

### INT-03 - Gmail/email/SMS/in-app notifications

- [ ] Use approved sender/domain and notification templates; configure DKIM/SPF/DMARC and provider reputation requirements where applicable.
- [ ] Distinguish transactional notifications, account verification, marketing consent, tenant notices, legal service of documents and staff alerts.
- [ ] Retry provider errors with durable idempotency; suppress duplicate/misdirected emails and avoid leaking applicant/property documents in open email bodies.
- [ ] Include actual send, delivery/bounce and opt-out evidence appropriate to provider and legal category.

### INT-04 - Sheets/Docs/Drive and specialist property reporting

- [ ] Keep PostgreSQL and Cloud Storage as primary authorities; Sheets may be an approved export/sync/review surface only.
- [ ] Restrict data scope and OAuth; avoid uncontrolled Drive/Sheet sharing of personally identifiable or sensitive applicant records.
- [ ] Reconcile document generation, e-sign, form templates, PDF provenance and third-party reporting callbacks with approved scanner/issuance controls.

**Integration exit:** provider contract tests + isolated nonproduction end-to-end + negative callback/permissions + consent/retention documentation.

---
# PART VIII - STAGING, RELEASE, SECURITY, COMPLIANCE AND BUSINESS ACCEPTANCE

## 28. STG - Stage 5: Prepare a release candidate (P0)

### STG-01 - Release-scope and dependency freeze

- [ ] Obtain owner-approved **MVP scope** describing exactly which portals, services, categories, subscriptions, fee models, integrations and jurisdictions may be customer-facing. A large imported feature set does **not** automatically belong to the first release.
- [ ] Mark every service, experimental route, administrative tool, provider and feature switch `enabled in MVP`, `disabled with safe UI`, `staging only`, or `future approved development`.
- [ ] Reconcile Source of Truth and business register, including CON-01 monthly pricing conflict, CON-03 Co-Living/RoomShare terminology, DEF-01..12, on-demand GST treatment, cancellation terms, data retention and any financial/legal provider dependency.
- [ ] Obtain explicit product/legal/payment approval for any feature that handles rental applications, tenancy records, regulated money, staff-only decision making, contractor payout or prescribed forms.
- [ ] Freeze target release SHA, change log, migration inventory, image digest and feature-flag manifest for final tests.

**Exit:** signed release scope, no hidden commercial activation and traceable changelog.

### STG-02 - Environment and secrets readiness

- [ ] Verify staging Google Cloud project, budget/region, Cloud Run/Cloud SQL/Cloud Storage/IAM/Tasks/Scheduler/Secret Manager and approved provider accounts.
- [ ] Produce a redacted environment matrix of **required names**, source, owner and security classification; never include values. Test missing-secret failure modes.
- [ ] Establish authentication/session key rotation, staging identity, no live personal information, isolated Stripe test keys and email/SMS suppression or reviewed sandbox delivery.
- [ ] Review least privilege, secret versions, VPC/network route, HTTPS, audit logs, backups and purge/reseed procedures.

**Exit:** independently verified staging config, not just a passed `config:check` against default values.

### STG-03 - AppSec, supply chain and privacy assessment

- [ ] Full dependency/SBOM/container and repository-history secret scan, remediation and false-positive review.
- [ ] Threat model for public signup, applicant identity docs, e-sign evidence, tenancy/bond records, booking slot and payment abuse, invoice/credit approval, staff impersonation, internal jobs and cloud provider callbacks.
- [ ] Review authentication/session, OWASP-style web vulnerabilities, SSRF in provider URLs, malicious uploads, SQL injection/queries, CORS/CSRF, RLS/query scoping, IDOR/BOLA, log leakage, content security policy and admin privileges.
- [ ] Independent penetration or targeted external security assessment for critical surfaces as approved; record findings and closure evidence.
- [ ] Australia privacy/data handling and applicable WA rental/strata/contractor/legal requirements reviewed against **current official requirements**; document privacy policy, consents, retention periods, breach response and staff handling. The product code must not substitute for professional legal signoff where required.

**Exit:** no unreviewed critical findings; approved privacy/security release report.

### STG-04 - Nonfunctional production-readiness tests

- [ ] Accessibility: test against an approved WCAG target (recommend WCAG 2.2 AA where feasible), including keyboard, focus, screen readers, errors, contrast, PDF accessibility and mobile device behaviour.
- [ ] Performance/load: representative public traffic, concurrent portal users, booking contention, uploads/report PDF, Cloud SQL connection exhaustion and background job backlog.
- [ ] Resilience: SQL failover and recovery, scanner offline, Stripe webhook outage/replay, Cloud Tasks redelivery, Calendar desync, network outage and rollback.
- [ ] Logging/cost/security: verify no private data in telemetry; monitor alerts, quotas, budget notifications, access logs and abuse spikes.
- [ ] Supportability: approved support contacts, user help, staff operating guides, incident classification, escalation, backup/restore runbooks, owner administration and audit exports.

**Exit:** measured evidence against business-approved SLO, response, privacy, accessibility, RPO/RTO and cost thresholds. Do not invent numerical targets.

### STG-05 - Release evidence pack

- [ ] Produce `docs/release/RELEASE_CANDIDATE_<SHA>.md` with source SHA, build digest, migration version, infrastructure plan, environment, flags, test counts and links, security approvals, open risks, manual decisions, rollback and runbook.
- [ ] Attest that all significant evidence was collected for **the same** commit and approved environment. Identify every skipped/blocked test explicitly.
- [ ] Require independent reviewer + owner GO. No self-approved production release by the same identity that made code changes.

**Exit:** immutable, complete and independently signed release pack.

## 29. UAT - Stage 6: Google Cloud staging and user acceptance

### UAT-01 - Hosted staging acceptance

- [ ] Deploy only approved candidate SHA/digest to the authorised staging project, with a dedicated nonproduction database and restricted documents.
- [ ] Exercise real hosted Node SSR/portals/API authentication, database, storage, scanner, scheduling, Task dispatch, provider test webhooks, emails as permitted, audit logs and flags.
- [ ] Perform negative tests from outside trusted network contexts: anonymous internal job, spoofed Origin/IP, wrong role, second customer, wrong Stripe signature, restricted storage URL and document link after revocation.
- [ ] Verify startup/readiness, failover simulation and rollback of revision plus schema-compatible recovery.

### UAT-02 - Customer and staff acceptance scenarios

Each scenario needs a persona, precondition, test account/property, exact steps, expected authoritative database/ledger/doc changes, screenshots/logs and an independent signoff.

| Scenario | Required users | Positive acceptance | Mandatory negative acceptance |
|---|---|---|---|
| UA-01 | Anonymous prospect | Marketing, service scope, contact and compliant prelaunch registration | No internal/workspace data exposure; bot rate limit works |
| UA-02 | New owner | Verified free owner signup, property and approved service request | Cannot self-grant staff/agency or paid entitlement |
| UA-03 | Professional agency + staff | Agency application and independent staff approval | Applicant cannot approve self or claim another agency |
| UA-04 | Owner + agency | Explicit property appointment and managed workflow | Revoked agency loses access and pending approvals controlled |
| UA-05 | Tenant + owner | Verified invitation, issued PCR/response, restricted maintenance request | Tenant cannot see other tenancy or financial ledger |
| UA-06 | Applicant + staff | Rental application, secure documents, review and lawful handover | Different applicant/agency denied access |
| UA-07 | Residential subscriber | Approved monthly plan, entitlement booking, invoice/test settlement | No unapproved plan, price, inclusion or duplicate billing |
| UA-08 | On-demand customer | Quote/service, schedule, test payment, booking and work order | Wrong amount, double reservation, unsigned callback rejected |
| UA-09 | Staff inspector + owner | Report drafting, evidence, reviewer approval, PDF issuance | Unreviewed draft and restricted evidence inaccessible |
| UA-10 | Commercial client | Commercial property/request/application and approved occupancy | No unauthorised occupant or cross-business exposure |
| UA-11 | Strata manager/council | Scheme review, notices, maintenance and documents | Unrelated scheme and improper council approval denied |
| UA-12 | Co-Living property/occupant | Approved room/bed tenancy/operations and private communications | Duplicate allocation, unrelated occupant records denied |
| UA-13 | Staff finance | Refund/credit approval and ledger/provider reconciliation | Maker-checker violation and replay duplicate denied |
| UA-14 | Staff operations | Calendar update, delayed Task retry, notices and audit | Duplicate delivery/action and unapproved communications suppressed |
| UA-15 | Cloud operator | Restore backup, replay outstanding jobs and rollback app revision | Recovery preserves permissions, ledger and released docs |

- [ ] Conduct stakeholder and representative user review with recorded outcomes, not simply developer self-attestation.
- [ ] Use approved Australian date/time, address, GST and document formatting; legal advice for WA-specific forms/fees as applicable.
- [ ] Fix UAT P0/P1 defects and rerun impacted scenarios. Preserve UAT traceability, version/date and signoff.

**Stage 6 exit:** staging UAT report, no unresolved critical workflow/security defects, approved cutover runbook and independent GO.

## 30. PROD - Stage 7: Production launch and operational handover

### PROD-01 - Prelaunch approvals and change window

- [ ] Owner approval of cost, production project, verified region/data residency, business terms, Stripe live profile, sender domains, DNS/certificates, privacy/terms and operational escalation.
- [ ] Confirm legitimate access to customer data/source system and lawful data-migration/consent basis. Never migrate real data as an implicit part of code deployment.
- [ ] Freeze candidate source SHA/image digest, runbook, schema versions, feature switches, backup snapshot, contact list, rollback gates, post-deploy monitors and a controlled change window.

### PROD-02 - Immutable deployment and database change

- [ ] Verify backups and restore drill; migrate with separately approved Cloud Run Job credentials and forward-only checked migrations.
- [ ] Deploy the **same tested digest**; use limited Cloud Run traffic/safe rollout and verified startup, session, Cloud SQL, storage, queue and configuration.
- [ ] Run security smoke, callback/webhook, successful test-only or approved low-risk real transaction probes and financial reconciliation as appropriate; do not generate unapproved real charges.
- [ ] Monitor error rates, SQL connections, queue age, missing document permissions, payment settlements, reports, outbound messages and business KPIs. Follow agreed stop/rollback thresholds.

### PROD-03 - Cutover, hypercare and legacy treatment

- [ ] Change verified DNS/domain/certificates only as planned; validate application links and callback origins.
- [ ] Validate all critical personas and customer flows against production, without exposing unrelated private data or risking duplicate real payments.
- [ ] Provide hypercare monitoring and incident response during the agreed period; establish ongoing SLA and support handover.
- [ ] Preserve legacy Cloudflare system until separately approved decommissioning; take custody of necessary records, logs and backups, then decommission per formal plan.

**Stage 7 exit:** actual production smoke, financial/document integrity, monitoring, ownership, support and recovery all signed off; no outstanding critical incident.

---

# PART IX - DETAILED DATA, IDENTITY AND QUALITY CONTRACTS

## 31. Data model, migrations and source-of-truth traceability

### 31.1 Master entity traceability matrix

| Entity / bounded context | Must support | Privacy and integrity invariants | Acceptance evidence |
|---|---|---|---|
| `principal/user` | Verified person, login, security settings and invite links | No unverified self-created authority, secure expiry/revocation | Session/role negative tests |
| `client/organisation` | Individual, professional agency, commercial, strata and service engagement | Approved relationship, organisation-specific scope | Approval and cross-tenant tests |
| `property` | Owner/agent attribution, classification, address and occupancy | Property cannot be attached by arbitrary user ID | Ownership/professional grant tests |
| `tenancy/occupancy` | Start/end, resident, room/bed, lawful documentation and status | No unauthorised overlap, stable historical attribution | Invite, revocation and overlap tests |
| `service_catalogue` | Source ID, category, requirements, active flag and approved charge model | One authoritative active price/plan version, no prototype override | Source-of-truth reconciliation check |
| `subscription/entitlement` | Property billing units, included services, allowances, effective dates | No unapproved plan activation or double standard fee | Plan/booking and billing tests |
| `booking/reservation` | Resource, date range, customer/property, hold, version and status | No conflicting live reservation; safe concurrent retry | 20-way booking contention tests |
| `work_order` | Approved scope, booking, staff/contractor, evidence and lifecycle | Cannot reach scheduled/paid state via forged browser redirect | End-to-end and ledger tests |
| `payment/invoice/credit` | Invoice/order, cents, GST classification, signed provider event | Immutable ledger, no over-refund/double settlement | Stripe webhook/finance tests |
| `audit/outbox/event` | Actor, action, time, object, version, delivery state | No missing durable event or duplicate money effect | Retry/transaction rollback tests |
| `rental_application` | Applicant/co-applicants, property, status, consent | No unapproved reviewer access to private details | Applicant and staff access tests |
| `document/object` | Storage version, classification, scanner, owner and expiry | No document leak or bypass of quarantine | Private document and scanner tests |
| `report` | Version, evidence, reviewer, issued PDF and recipient | No unapproved issue or incorrect cross-tenant download | Report lifecycle tests |
| `notification` | Audience, template, consent, provider reference | Safe retry and no mistaken recipient | Provider replay/revocation tests |
| `contractor/supplier` | Approved engagement, qualification, work and payout | Separate expense approvals and transfer authority | Maker-checker and provider tests |

### 31.2 Database implementation rules

- [ ] Every write uses an explicitly authorised principal, validated input and transaction appropriate to its domain. Avoid generated IDs that become access grants.
- [ ] Postgres integer cents, UTC event timestamps, half-open reservation ranges, unique constraints, FK constraints and approved indexes/locks are preserved.
- [ ] Operational data never relies on transient Cloud Run memory as its only copy; use durable PostgreSQL/Cloud Storage.
- [ ] Data retention, deletion, export and audit follow a **reviewed** classification policy; do not hard-code unsupported periods.
- [ ] All privileged audit entries identify action and actor and support safe privacy redaction; audit records themselves are protected from routine editing.
- [ ] Every schema change includes a migration, application schema tests, backward compatibility analysis for rollout window, and cross-portal regression tests.

## 32. Identity and portal access-control matrix

The actual domain workspace kinds and approved membership roles in `packages/domain/` and `packages/authorization/` are authoritative. The matrix below specifies **testing expectations**, not new permissions.

| Persona | Expected access boundary | Must NOT obtain by default |
|---|---|---|
| Anonymous public visitor | Marketing, published listings, available public legal info | Customer workspaces, staff operations, invoices, private applicant docs |
| Verified unassigned account | Profile and approved onboarding/applications | Property control, staff role, agency/council authority |
| Residential owner/landlord | Owned/authorised properties, selected services, booking, approved financial/doc records | Other owners' properties or internal staff functions |
| Property manager | Explicitly approved managed property/organisation scopes | Owner authority for unrelated clients or self-approved organisation |
| Tenant/resident | Current authorised tenancy/room, issued records, relevant requests and responses | Landlord prices/ledger, other occupants' data, owner approval powers |
| Commercial owner/occupant | Approved property/premises and occupancy scope | Other business tenant data, commercial staff operations |
| Strata manager | Approved strata scheme/company | Other schemes, unrelated lot/tenant secrets |
| Building manager/council | Explicitly delegated building/committee functionality | Unrestricted financial/refund authority or other scheme |
| Staff operator/reviewer | Job-scoped operations and approved review tasks | Escalated financial/release actions if role does not grant them |
| Restricted finance/release approver | Separately approved maker-checker authority | Ability to self-request and approve prohibited financial changes |
| Internal task/scanner identity | Narrow authenticated service-to-service function | Public/user workspace APIs and general Cloud SQL admin access |

**Test requirement:** positively prove allowed functions and negatively prove all prohibited cross-role/cross-entity actions through actual APIs and document downloads. **UI visibility is never authorization evidence.**

## 33. Work package test naming and evidence conventions

Suggested path layout (adapt to existing repository standards; do not duplicate unrelated harnesses):

```text
docs/qa/
  S2_DEFECT_REGISTER.md
  RELEASE_TEST_EVIDENCE.md
  WORK_PACKAGE_REGISTER.md
  S2-001_COVERAGE_MATRIX.md
  S2-001_SOURCE_INVENTORY.json
  S2-002_AUTOMATED_CHECKS.md

tests/
  browser/                 # Real Playwright SSR, role and E2E
  migration/               # PostgreSQL/SQLite parity and Node runtime
  runtime/                 # Master service integration against disposable data
  *.test.ts                # Node domain/authorization/contract
  *.test.py                # Schema and migration checks

infra/gcp/
  foundation/              # Existing Terraform, review before mutation
  cloudbuild.yaml          # Existing image builder, update with tested release contract

apps/platform/node/google/ # Existing Google Cloud adapters, one authoritative implementation
```

Every test-evidence record must include: scenario ID, source SHA, real test or stub classification, fixture data, environment, command, timestamp, result, actual error if failed, proof link, reviewer and risk disposition. Captured screenshots must be synthetic/anonymised. Never upload a real applicant's documents to a generic AI Studio prompt or a public artifact store.

## 34. Functional completeness and acceptance matrix by application surface

| Surface | Minimum approved scenario | Evidence suite examples in repository | Conditions still open |
|---|---|---|---|
| Public marketing | Correct service sector descriptions, public navigability, legal policies, enquiry | `tests/browser/unified-site.spec.ts`, `marketing-accessibility.spec.ts` | Published vs deferred catalogue, correct bot controls |
| Signup/identity | Verified account, signout, session expiry and account linking | `tests/browser/onboarding-entry.spec.ts`, auth tests | Hosted identity/provider readiness |
| Landlord/property | Free onboarding, property creation and authorised management | `tests/browser/property-setup.spec.ts`, residential schema | Owner vs agency controls |
| Professional agency | Submitted application, independent staff approval and appointment | `tests/browser/connected.spec.ts`, agency tests | Approved service contract and agency activation |
| Tenant/resident | Invitation/verified tenancy, PCR response, maintenance and private docs | `tests/browser/connected.spec.ts`, resident scope | Lease/bond/direct-debit proposals need separate decisions |
| Rental applicant | Draft/submit/recovery, private documents, staff review and handover | `tests/runtime/rental-journey.mjs`, rental tests | Full specialist integration and retention approvals |
| Booking | Authorised customer, quote, booking/changes and work orders | `tests/runtime/registered-booking.mjs`, PostgreSQL transaction suites | Full specialist wizard, hosted queue/payment integration |
| Report engine | Observation, offline recovery, evidence, reviewer, final PDF issue | `tests/browser/reporting.spec.ts`, report tests | Hosted document scanner and restricted storage |
| Finance | Invoice, subscriptions, refund, maker-checker and webhook replay | `tests/stripe-sandbox.test.ts`, PG transaction suite | Commercial/GST and live provider approvals |
| Commercial | Applications, occupancy and property operations | `tests/browser/commercial-application.spec.ts` | Provider, legal and cross-business authority |
| Strata/council | Scheme, building/council operations and notices | `tests/browser/connected.spec.ts`, portal tests | Role/authority and sector scope approval |
| Co-Living | Room/bed allocation, private permissions, onboarding | `tests/browser/co-living-onboarding.spec.ts` | CON-03 and tenant money/contract constraints |
| Staff operations | Today/queues, booking, work order, finance and private cases | `tests/browser/stage2-portals.spec.ts` | Staff privilege matrix, approvals and hostability |
| Background processing | Authorized Tasks/Scheduler and retry/duplicate safety | `tests/migration/phase2.test.mjs` plus new hosted tests | GCP-OIDC and operations parity |
| Storage and scanner | Upload/quarantine/download/revoke/private object | `tests/migration/google-storage-contract.test.mjs`, scanner tests | Hosted scanner/ACL/lifecycle and retention |

*Existing test filenames are candidate evidence; Gemini must inspect each file and verify it actually asserts the claimed behaviour before marking a scenario covered.*

---

# PART X - DEPENDENCIES, RELEASE BLOCKERS AND DECISIONS

## 35. Critical-path dependency graph

```mermaid
flowchart TD
  SOURCE[Source of Truth and owner decisions] --> SCOPE[Approved staged release scope]
  CI[Fix checkout, browser and secret CI] --> S2[Stage 2 verified candidate]
  SCOPE --> GCP[Cloud Run, Cloud SQL, IAM and ingress]
  S2 --> GCP
  GCP --> HOSTED[Hosted nonproduction workflow parity]
  HOSTED --> PORTALS[Specialist integration end-to-end]
  PORTALS --> COMM[Stripe and approved commercial/provider tests]
  SOURCE --> COMM
  COMM --> UAT[Staging security, backup, UAT and cost acceptance]
  UAT --> OWNER[Independent owner release GO]
  OWNER --> PROD[Immutable production promotion]
```

## 36. Immediate P0/P1 blockers to assign first

| ID | Severity | Verified concern | Next action | Dependency / owner decision |
|---|---|---|---|---|
| BLK-001 | P0 | Pull-request secret-scan 403 despite successful branch-push scan | Repair PR workflow permissions/entitlement, execute history scan and review results | S2-SEC-001 |
| BLK-002 | P0 | Full Playwright suite not proven at current integration SHA; previous `/api/health` startup/runtime-context failures | Reproduce, repair and execute complete browser suite | S2-003/004 |
| BLK-003 | P0 | Terraform GitHub WIF binds old `info-rbp/proinspect` identity and migration ref | Resolve current verified repo ID and protected branch/workflow conditions | GCP-003 |
| BLK-004 | P0 | Public intake depends on Cloudflare client-IP semantics absent from target Node path | Implement approved trusted edge anti-abuse solution and test spoofing | GCP-006/007 |
| BLK-005 | P0 | Cloud Run server remains restricted foundation-proof runtime | Implement secure approved operational serving path and environment validation | GCP-005 |
| BLK-006 | P0 | Hosted database, storage and task/scheduler parity not yet proven | Complete nonproduction GCP integration and IAM/retry evidence | GCP-008..013 |
| BLK-007 | P0 | Master portal specialist sources are not fully integrated | Complete residential application, onboarding and booking journeys | Stage 4 |
| BLK-008 | P0 | Client-facing pricing/terms and regulated payment details unresolved | Reconcile Section 3 Source of Truth, business decision register and provider/legal approvals | CON-01/CON-03/DEF, GST, bonds/rent |
| BLK-009 | P1 | Historical required/possibly used WebP backed by unavailable LFS object | Restore binary, verify replacement or formally retire unused asset | S2-005 |
| BLK-010 | P1 | Public/visual GitHub workflows have recorded failures | Repair launch routes, health, hydration, assets and re-run | S2-003..006 |
| BLK-011 | P0 | Production backup/PITR/HA and disaster assumptions unapproved | Define RPO/RTO, modify production design, verify restore | GCP-009 |
| BLK-012 | P0 | Full access isolation, report/document release and staff maker-checker acceptance absent | Execute cross-portal negative-access and document tests | S2-007, SP-X, STG |
| BLK-013 | P0 | No approved production deployment and no safe customer data migration evidence | Stage 5-7 release approvals and cutover plan | Owner |
| BLK-014 | P1 | Existing stubs/feature flags disabled across finance, booking, tenancy forms and integrations | Activate only tested, approved features individually | GCP, Stage 4/5 |

## 37. Owner decision register to resolve, not improvise

| Decision | Source / contradiction | Required signed decision |
|---|---|---|
| BD-01: Subscription monthly frequency | Source of Truth Section 3.5/3.6 says **AUD 50 + GST/month** inspection and **AUD 250 + GST/month** outsourced; older code/CON-01 includes weekly language | Confirm authoritative product IDs, per-property units, effective dates and which code/marketing replaces legacy values |
| BD-02: On-demand GST | Source of Truth Section 3.6 explicitly says GST inclusion/exclusion unclear in individual pricing guide | Approve treatment per service, tax calculation, rounding and invoice disclosure |
| BD-03: Service charging bases | Some per-appointment/report/claim/contractor units labelled proposed or requiring definition | Approve precise billable quantity, limits, allowances and external materials/labour handling |
| BD-04: Subscription term | Billing anchors, cancellation and renewal conditions remain to be defined | Approve trial/minimum term, notices, refund/proration/failed payment handling |
| BD-05: Cancellation and non-access | Source suggests 50% where chargeable; windows and subscription handling unresolved | Approve fee base, triggers, exemptions, notice, refund and evidence process |
| BD-06: Ambiguous subscription inclusion | Certain `-` entries for tenancy forms lack inclusion/price interpretation | Approve included/excluded/per-transaction determination and allowances |
| BD-07: Co-Living vs RoomShare | Source of Truth categories and historical product routes differ | Approve product definitions, tenancy type, property structure and public naming |
| BD-08: DEF-01..DEF-12 | 12 separately unresolved source/business-definition items | Owner provides decision, scope and affected code/flags per item |
| BD-09: Rent and bond arrangements | Proposed lease/bond/direct debit onboarding vs financial/regulatory constraints | Approve payment/trust provider, custodian, mandates, compliance, audit, custody and go-live scope |
| BD-10: Contractor marketplace | Stripe Connect/proposed transfer models not approved as live | Approve beneficiary, KYC, fee and dispute ownership, lawful payments and identity |
| BD-11: Specialist feature set | Imported portal features may exceed master/Source of Truth approved release scope | Approve per-feature merge/deferral, user experience and data collection |
| BD-12: Provider choices | Google Calendar/Gmail/Sheets, e-sign, SMS, recaptcha/bot, scanner, report provider | Approve providers, OAuth scopes, privacy, costs, uptime and contracts |
| BD-13: Production cloud | Existing Sydney dev/staging Terraform is not final live configuration | Approve projects, region, data residency, HA, budgets, release identities and RPO/RTO |
| BD-14: Consent and legal documents | Tenant forms, applicant data, property agreements, notices, privacy/terms | Approve templates, versions, signatories, retention and lawful service procedures |
| BD-15: Production release | Full application state and staging acceptance | Signed GO for exact digest, source SHA, flags, provider modes, rollback and customer communications |

**Decision rule:** use `PENDING OWNER APPROVAL`, not a guessed placeholder value, in production configuration. Keep related switches disabled until approved and tested.

## 38. Example status register format for ongoing project management

Use one row for each package and add PR/evidence/owner to the actual repository register.

| ID | Stage | Priority | Current observed status | Acceptance evidence needed |
|---|---|---|---|---|
| S2-001 | 2 | P0 | Merged; source inventory validated | Refreshed source snapshot CI when routes change |
| S2-002 | 2 | P0 | PR #4 merged; post-merge exact-SHA CI passed at `b3c1aa7` (run 50613897796) | Green exact integration release candidate SHA |
| S2-003 | 2 | P0 | Outstanding | Full Playwright case results |
| S2-004 | 2 | P0 | Outstanding | Hydration/context regression tests |
| S2-005 | 2 | P1 | Outstanding | Real media and asset validation |
| S2-006 | 2 | P1 | Outstanding | Approved code checks |
| S2-007 | 2 | P0 | Outstanding | Negative auth/role/privacy matrix |
| S2-008 | 2 | P0 | Outstanding | Existing master lifecycle E2E |
| S2-009 | 2 | P0 | Outstanding | Defect register and dispositions |
| S2-010 | 2 | P0 | Outstanding | Full final exact-SHA Stage 2 GO |
| S2-SEC-001 | 2 | P0 | PR scanning fails; push scanning partially works | Green redacted source/history security scan and review |
| GCP-001..020 | 3 | P0/P1 | Foundation partial; hosted parity unverified | Google Cloud infra, IAM and hosted test dossier |
| SP-RES / SP-ONB / SP-BOOK | 4 | P0 | Source imported, master integration incomplete | Full journeys, cross-portal tests and permissions |
| SP-X / domain sectors | 4 | P0/P1 | Partial master capabilities; overall acceptance missing | Cross-sector service/role contract matrix |
| PAY / INT | 4/5 | P0/P1 | Sandbox and historical code; activation unapproved | Provider sandbox, legal and signed commercial decisions |
| STG-01..05 | 5 | P0 | Not approved | Release candidate, security, performance and recovery |
| UAT-01..02 | 6 | P0 | Not started | Hosted staging and user signoff |
| PROD-01..03 | 7 | P0 | Not authorised | Signed production release and operational handover |

---

# PART XI - OPERATIONAL COMMANDS, CHECKS AND EXTERNAL REFERENCES

## 39. Approved local command sequence (example, inspect scripts before execution)

These commands are **development/test only**, assume a correctly mounted repository and approved synthetic data, and are **not deployment commands**. They should be run in an authorised shell/CI runner, not pasted as an implicit instruction to deploy from AI Studio.

```bash
# Verify source, branch and clean worktree.
git remote -v
git status --short --branch
git rev-parse HEAD

# Use the repository-managed development runtime, if Bash environment supports it.
source scripts/dev/activate-toolchain.sh
node --version
pnpm --version

# Frozen dependencies and source integrity.
pnpm install --frozen-lockfile
pnpm test:inventory
pnpm check
python3 scripts/migration/postgres-schema.py --check
python3 scripts/migration/postgres-schema.py --check-forward

# Additional browser and application-integration suites - separate Stage 2 evidence.
pnpm exec playwright test --list
pnpm test:browser
pnpm test:marketing-v2

# Use the repo's controlled, disposable PostgreSQL 17 test process
# or the dedicated `.github/workflows/s2-automated-checks.yml`.
# NEVER point a test command at a hosted production database.
```

**Do not infer `pnpm check` includes all Playwright, runtime, historical LFS or hosted GCP checks.** Inspect scripts and record each actual suite separately. GitHub Actions is the most useful exact-commit evidence surface if AI Studio lacks a full Linux/DB/container/browser environment.

## 40. Google Cloud operational verification commands (templates only)

Replace uppercase placeholders **only after approval and discovery**. Templates are read-only unless specifically identified. Do not issue permission-changing commands merely to inspect state.

```bash
# Read-only inventory; safe only with an authorised GCP account.
gcloud config get-value project
gcloud services list --enabled --project="<APPROVED_PROJECT>"
gcloud run services list --project="<APPROVED_PROJECT>" --region="<APPROVED_REGION>"
gcloud sql instances list --project="<APPROVED_PROJECT>"
gcloud artifacts repositories list --project="<APPROVED_PROJECT>" --location="<APPROVED_REGION>"
gcloud tasks queues list --project="<APPROVED_PROJECT>" --location="<APPROVED_REGION>"
gcloud scheduler jobs list --project="<APPROVED_PROJECT>" --location="<APPROVED_REGION>"

# Inspect Terraform without mutating infrastructure.
terraform -chdir=infra/gcp/foundation fmt -check
terraform -chdir=infra/gcp/foundation validate
# `terraform plan` is read-mostly but may require authenticated state and can
# expose resource/secret metadata; run only in the approved controlled workspace.
```

Never put actual secret values, service account keys, Stripe credentials, real customer data or private URLs in prompts or reports.

## 41. Official external product guidance for implementation review

These sources describe technical mechanisms only. They do not override ProInspect commercial rules or authorize use of billable services.

- [Google AI Studio - Build apps; Import from GitHub and two-way sync](https://ai.google.dev/gemini-api/docs/aistudio-build-mode)
- [Cloud Run - Deploy container images, revisions and authentication](https://docs.cloud.google.com/run/docs/deploying)
- [Cloud Run - Service identity and IAM](https://docs.cloud.google.com/run/docs/configuring/services/service-identity)
- [Cloud SQL PostgreSQL - Connect from Cloud Run, including IAM database authentication](https://docs.cloud.google.com/sql/docs/postgres/connect-run)
- [Cloud Build - Connect GitHub repository](https://docs.cloud.google.com/build/docs/automating-builds/github/connect-repo-github)
- [Cloud Tasks - HTTP tasks and authenticated target requests](https://docs.cloud.google.com/tasks/docs/creating-http-target-tasks)
- [Serverless network endpoint groups and load balancer](https://docs.cloud.google.com/load-balancing/docs/negs/serverless-neg-concepts)
- [Cloud Armor and Cloud Run ingress](https://docs.cloud.google.com/armor/docs/integrating-cloud-armor)
- [Google Cloud services and products documentation](https://cloud.google.com/docs)
- [Stripe documentation](https://docs.stripe.com/)
- [WA Consumer Protection - renting](https://www.consumerprotection.wa.gov.au/renting)
- [Office of the Australian Information Commissioner](https://www.oaic.gov.au/)

**Review dates matter:** cloud APIs, Google AI Studio integration features, Stripe requirements and WA legal rules change. Verify the current vendor/legal guidance at the time of each implementation and release.

---
# PART XII - READY-TO-USE GEMINI PROMPTS FOR GOOGLE AI STUDIO

The following prompts are intentionally specific. **Attach this full document and the latest Source of Truth before sending them.** Work from a connected **existing** monorepo, not a newly generated scaffold. Run one prompt at a time; do not auto-approve stage changes.

## 42. Prompt A - Bootstrap, audit and reconcile current progress

> **Paste this into Google AI Studio Build after importing the repository and attaching the Source of Truth.**

```text
You are the implementation engineer for ProInspect Property Services.

The authoritative execution document is:
ProInspect_Complete_Implementation_Plan_for_Gemini_AI_Studio.md

The authoritative business document is:
ProInspect Property Services - Source of Truth File.docx

Use the EXISTING private repository:
info-rbp/proinspect-property-services-app

Work from current integration/master-application-consolidation, not the stale
pre-consolidation main, and do not scaffold a replacement application.

Google Cloud is the exclusive application runtime and deployment target.
Keep Node.js 22.22.0, pnpm 10.17.1, React Router, PostgreSQL 17,
master identity and relationship authorization, master booking and finance
ledgers, and forward-only PostgreSQL migrations.

STEP 1: Verify your actual repository and branch access. Display the verified
remote, branch, commit SHA, root files, tool/runtime availability, exact
GitHub CI status and available Google Cloud access. If a tool is unavailable,
state that precisely and never claim it was run.

STEP 2: Read the full Source of Truth, accepted ADR, development roadmap,
progress register, business decision register, Stripe/authorization/database
reconciliation, specialist integration mapping, S2-001 matrix and S2-002 CI.
Do not infer that Source of Truth Sections 4-8 placeholders are approved rules.

STEP 3: Audit actual tests, code, PRs and infrastructure. Resolve stale
statuses in a proposed register. Distinguish code implemented from verified,
merged, deployed, business-approved and production-ready. Note the verified
monthly residential subscription values and separately open GST/terms/CON-01.

STEP 4: Produce an evidence-linked risk and dependency list. Prioritize P0
CI/security/browser/identity blockers before any feature activation.

STEP 5: Implement the FIRST bounded, approved P0 development work package
that can be completed without external deployment or unapproved business terms.
Create a short-lived branch, write regression tests, execute available tests,
check GitHub CI, document the exact SHA and create a PR.

Do not alter main, deploy infrastructure, enable live Stripe, create customer
data, change DNS, or decommission Cloudflare. Stop before any activity that
requires specific owner/financial/legal approval and record the decision.

End with the work-package completion report format in Section 1.4.
```

## 43. Prompt B - Finish Stage 2 tests and security

```text
Continue the EXISTING ProInspect repository on a review branch from the latest
integration/master-application-consolidation.

Read the current Source of Truth and this Master Implementation Specification.
Do not repeat completed Stage 1 or S2-001 work. Verify S2-002 on the exact
latest merge SHA; previous success on another commit is supporting history,
not current acceptance.

Implement Stage 2 remaining packages in dependency order:
S2-SEC-001, S2-003, S2-004, S2-005, S2-006, S2-007, S2-008, S2-009,
S2-010. Repair the PR secret-scanner permissions/entitlement, missing or
unused historical LFS media, full browser startup/React Router request
context, hydration, and public/visual workflows. Never disable tests or
weaken auth to obtain green CI.

Use S2-001_COVERAGE_MATRIX.md to identify untested customer, tenant,
staff/admin, document and API access boundaries. Add real negative tests
for cross-account records, restricted PDFs, invitation expiry, staff maker-
checker and provider webhook signature/replay. Use synthetic data.

Run full CI, Node/Python checks, PostgreSQL 17, Playwright and marketing
browser suites; record actual passed/failed/skipped and the exact source SHA.
Create and maintain an actionable defect register. Only recommend Stage 2 GO
when all acceptance gates and a reviewer have passed.

Preserve all Stage 3/4 unimplemented work as a queue; do not deploy.
Provide verified commits/PRs, evidence and next blocking item.
```

## 44. Prompt C - Implement Google Cloud without bypassing controls

```text
Implement the outstanding Google Cloud GCP-001..020 work packages for the
existing ProInspect Node.js/PostgreSQL application, in small reviewed PRs.

Start by auditing the existing dev/staging Terraform, identity federation,
Cloud Run server, Cloud SQL schema/migration runner, document and scanner
adapters, Cloud Tasks/Cloud Scheduler, Artifact Registry and Cloud Build.
Do not create a parallel Firebase/Firestore/Cloud Functions application.

Prioritize the historical GitHub Workload Identity Federation reference to
info-rbp/proinspect, trusted public request identity/CF-Connecting-IP mismatch,
Foundation Proof-only Cloud Run server, private document isolation, Cloud Tasks
OIDC idempotency, Cloud SQL restore/PITR/HA policy and built application SSR.

Write exact, validated Terraform/Node changes, tests and config documentation
with least privileges. Keep dev/staging vs prod isolated. Verify official
Google Cloud API requirements and resource region/cost before proposing apply.

Do not provision billable resources or perform Terraform apply, enable a
public Cloud Run service, change DNS, retrieve live secrets or execute a
customer data migration without separate explicit owner authorization.
Where hosted tests are blocked by access, implement the local contract tests
and a reproducible hosted verification plan; mark hosted evidence as BLOCKED,
not PASSED.

Open a PR for each bounded change; report the exact SHA, changed files,
negative IAM checks, database migration integrity and unexecuted steps.
```

## 45. Prompt D - Integrate specialist portals with master authority

```text
Integrate the specialist sources into the EXISTING ProInspect master
application in the following priority order, using the Source of Truth:
1) Residential Application Portal;
2) Onboarding Platform;
3) Booking Portal;
4) shared tenant, customer, staff, finance, document and notification flows.

For each imported feature, compare source UI, master route, master API,
PostgreSQL entity, security/authorization, approval and tests. Classify as
already supported, approved gap, duplicate, unapproved or deferred.

DO NOT copy the imported Firebase/Firestore, spreadsheet-as-database,
prototype Express backend or localStorage business authority. Maintain one
verified identity, one PostgreSQL system, master pricing and financial ledger,
server-side booking concurrency, restricted Cloud Storage and staff controls.

Build customer and staff workflows end-to-end only after their prerequisites.
For applicant and tenancy flows, preserve private documents, consents,
reviewer authority and lawful lease/bond boundaries. Keep rent/bond direct
debit and live transfers DISABLED pending recorded business/legal/provider
approval. Reconcile CON-01, CON-03 and DEF-01..12 instead of guessing.

Add and run browser, API, Postgres and cross-user negative tests. Show actual
pass/fail results and evidence. Create short-lived PRs, avoid major unrelated
refactoring and do not activate production features.
```

## 46. Prompt E - Produce approved staging and production release evidence

```text
Review the complete ProInspect implementation and all required gates in this
specification, and inspect the current Source of Truth plus final integration
commit. Do not infer readiness from a PR merge or a locally green unit test.

Assemble Stage 5 release candidate evidence: exact source SHA, image digest,
all green mandatory CI, 33-family coverage mapping, 45 residential source
service IDs classification, complete approved subscription/fee treatment,
security/privacy findings, hosted Cloud Run/Cloud SQL/Cloud Storage tests,
queue/scheduler/scanner/provider acceptance, database restore, RPO/RTO,
role and tenant isolation, accessibility, performance, alerting, runbook,
rollback and explicit known exclusions.

Identify every not-run or blocked test. Prepare Stage 6 staging UAT cases
UA-01..UA-15 and a named decision owner/reviewer checklist. Do not present
completion until independently reviewed.

Only if the user separately approves the exact production release action,
project, region, cost, secrets, provider mode, DNS and cutover window may an
authorized deployment process be invoked. Otherwise stop at the release
approval gate with an executable plan, not a claim of production deployment.
```

---

# PART XIII - FINAL DEFINITION OF DONE

## 47. What 'application complete' means

ProInspect may be described as **fully implemented for an explicitly approved release scope** only when all the following are true:

- [ ] The latest Source of Truth and signed business decision register agree with each activated product, service, fee, inclusion, agreement, retention and provider.
- [ ] Existing master routes and authorised APIs cover the approved public, client, tenant/resident, professional, commercial, strata, Co-Spaces, construction/maintenance and staff/admin workflows.
- [ ] All approved specialist application capabilities have been reconciled into the master; no duplicate live data/financial identity or missed required workflow remains.
- [ ] Cloud Run actually serves production-safe SSR and APIs; it is not the foundation-proof stub, local Vite preview or an AI Studio generated unrelated app.
- [ ] Cloud SQL PostgreSQL 17 owns the complete approved operational state, with durable migration provenance, concurrency constraints, backups/PITR/HA and successful restore evidence.
- [ ] Cloud Storage and private scanner enforce document confidentiality, quarantine, review, lifecycle and revocation.
- [ ] Cloud Tasks/Scheduler internal endpoints are authenticated, durable, idempotent and observable; no event duplication changes booking/payment results.
- [ ] Complete Stage 2 automated/browser/API/security/role/asset/finance/test suites pass on the **release candidate SHA**, including no unreviewed critical defects and real synthetic end-to-end workflows.
- [ ] Stripe test-mode and Google Workspace provider contracts pass; live payment/money handling is explicitly approved and compliant before activation.
- [ ] Terraform, GitHub identity federation, build provenance, registry images, IAM, secrets, network ingress and bot protection have been reviewed and verified in nonproduction.
- [ ] Australian/WA privacy, tenancy, prescribed form, property access, licensing and regulated-money requirements have received current, documented review appropriate to enabled features.
- [ ] The approved service catalogue and two residential subscriptions are correctly versioned and gated; ambiguous tax/fee/contract cases are not silently enabled.
- [ ] Operational monitoring, incident support, audit log handling, cost limits, backups, disaster recovery, performance and accessibility have been tested against approved thresholds.
- [ ] A staging UAT and independent owner release decision has been recorded against the exact approved digest, configuration/flags and migration.
- [ ] Production deploy, DNS/cutover, customer data migration and historical system retirement were performed only through separately authorised change controls.
- [ ] Final handover includes technical architecture, runbooks, user/staff documentation, support contacts, environment register, incident and rollback procedure, business decisions, PR list and acceptance artifacts.

**Fail-closed rule:** Any unapproved financial configuration, unresolved cross-tenant privacy exposure, disabled mandatory security gate, missing recovery capability, incorrectly scoped IAM principal or contradictory legal/commercial terms produces **NO GO** for production. Work may continue safely in isolated development branches without implying product acceptance.

## 48. Final delivery requirements for Gemini

For each milestone and final handover, provide:

1. Repository and exact branch/commit of code actually read and changed.
2. Source of Truth revision and referenced section numbers, with business decisions recorded separately.
3. Work package IDs addressed and explicit status of **every** package, not a vague percent complete.
4. Changed files and precise integration behaviour, including permissions, entities and migration versions.
5. Running test commands, actual pass/fail/skip counts, exact CI URLs and evidence/test SHA.
6. Schema, Stripe, storage, Task/Scheduler and provider changes, including feature flags and rollback.
7. Threat/privacy/safety tests, negative authorization and scanner outcomes.
8. Separate hosted Google Cloud verification: project/environment, immutable image, migration job and resource status.
9. Defects and unresolved legal/commercial/security decisions with owner and activation blocker.
10. Explicit GO/NO GO at the appropriate stage, with independent reviewer signoff and no invented approval.

**Stop condition:** If any critical information, authority, provider capability or runtime access is unavailable, Gemini must still deliver all **safe, feasible** code, documentation and tests that it can verify in the current work package. It must then label the restricted step accurately as `BLOCKED BY APPROVAL`, `BLOCKED BY ACCESS`, or `NOT VERIFIED`; never silently simulate deployment or fabricate test results.

---

**End of ProInspect complete implementation and Google Cloud release specification.**  
**Business authority:** the connected Source of Truth and explicit approved owner decisions.  
**Engineering authority:** the verified existing private consolidated GitHub repository.  
**Deployment authority:** a separately signed Google Cloud environment/release decision.  
**No repository, cloud, payment, DNS or customer-data changes are performed by this Markdown file.**
