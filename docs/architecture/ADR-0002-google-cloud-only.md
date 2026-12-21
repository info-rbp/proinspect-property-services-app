# ADR-0002: Google Cloud is the exclusive target platform

Decision date: 20 December 2026
Status: accepted architectural direction; application and deployment migration remains in progress.

## Context

The master application contains Cloudflare Worker/D1 implementation and deployment history alongside an existing Google Cloud Node.js/PostgreSQL foundation. Maintaining dual-runtime compatibility adds build and test dependencies without being part of the approved target. Some Cloudflare-specific business and security integrations are not yet replaced, so they must remain visible as open migration work rather than being silently disabled.

## Decision

Google Cloud Platform is the sole target for application hosting, operational data and deployment. The target is React/TypeScript/React Router on Node.js 22, pnpm 10.17.1, Cloud Run, Cloud SQL PostgreSQL 17, Cloud Storage, Cloud Tasks, Cloud Scheduler, Secret Manager, Artifact Registry, Cloud Build, Cloud Logging/Monitoring and Terraform. Stripe and Google Workspace integrations remain subject to separate approvals.

The existing master domain model, identity and authorization controls, booking logic and financial ledgers remain authoritative. New schema changes are forward-only. Existing D1 migrations are historical comparison evidence, not an operational database dependency. Existing live Cloudflare resources are not to be changed or decommissioned under this decision.

## Replacement mapping and status

| Existing Cloudflare function | Google Cloud target | Current status |
|---|---|---|
| Workers request runtime | Cloud Run / Node.js | Node React Router build and domain bundle load; no `cloudflare:` imports remain in the generated Google bundle. |
| D1 | Cloud SQL PostgreSQL 17 | Baseline through D1 0062 is verified; additive PostgreSQL migrations translate structural D1 changes 0063–0067. |
| R2 document storage | Cloud Storage | Google storage adapter exists; production bucket provisioning and migration are not authorized. |
| Durable Object booking coordination | PostgreSQL transactions and advisory locks | Google booking adapter serializes capacity writes; PostgreSQL concurrency and rollback tests pass. |
| Queues and scheduled events | Cloud Tasks and Cloud Scheduler | Google adapters and local handler tests exist; production task queues and schedules are not provisioned. |
| Worker secrets | Secret Manager / workload identity | Target documented; production secret bindings are not provisioned. |
| Turnstile | Approved Google-compatible bot protection | Unresolved; existing controls must remain in place until an equivalent replacement is approved and tested. |
| Wrangler deployment | Cloud Build / Artifact Registry / Cloud Run release workflow | Node build path no longer invokes Wrangler. The Google release path remains separately guarded and unapproved. |

## Migration boundaries

- Do not add Cloudflare runtime imports, compatibility shims, Vite plugins or deployment commands to the active Google build.
- Retain Wrangler configuration and legacy workflows only as historical or isolated-test references until their replacements and retirement are reviewed. Do not execute them as part of Google release.
- Do not rewrite PostgreSQL migration `0001_platform.sql` or its applied checksum. The checked-in baseline is intentionally through D1 0062; the former schema-check mismatch compared it with later D1 history.
- Do not copy unresolved inspection candidate prices or activate commercial seed data. Request-only service catalogue fixtures may be used only in isolated tests.
- Do not provision resources, alter DNS, deploy code, migrate customer data, activate live Stripe, or change/decommission a live Cloudflare environment without separate approval.

## Consequences

Node.js and PostgreSQL are the acceptance runtimes for active application work. Cloudflare-specific tests and source remain migration evidence until equivalent tests cover the same behavior on Node/PostgreSQL. Stage 1 remains gated while the approved toolchain is not persistent in this workspace and residual Cloudflare deployment/tooling paths remain to be retired. Further implementation of queues, bot protection and Google infrastructure is not implied by this decision and must follow verified behavior and approval gates.
