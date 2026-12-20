# Cloudflare-to-Google Cloud dependency inventory

Updated: 20 December 2026
Scope: active master application and its repository tooling; imported source histories and live Cloudflare resources are not modified.

## Runtime and dependency findings

| Dependency / behavior | Classification | Evidence and disposition |
|---|---|---|
| `cloudflare:workers`, `cloudflare:sockets` runtime imports | Runtime dependency | No such imports remain in the generated platform Node/Google bundles. Booking scheduler and legacy coordinator no longer extend Durable Object classes. `build-domain.mjs` no longer injects a Worker compatibility stub. |
| `@cloudflare/vite-plugin` | Obsolete build tooling | Removed from the root manifest, lockfile and platform/marketing Vite configurations. Historical source inventory and a regression assertion are retained; it is not installed. |
| `@cloudflare/workers-types` | Development/type tooling | Still declared as the global TypeScript type package because shared worker-shaped domain interfaces remain. It is not a runtime dependency in the Google bundle; replacing those shared interfaces is future migration work. |
| Wrangler | Deployment tooling | Still declared and used by legacy D1 rehearsals, preview/provisioning scripts and Cloudflare workflows. It is not part of the platform production build; `apps/platform` now blocks its old `deploy` script. Disable/retire remaining paths only after their Google equivalents and approvals are verified. |
| Miniflare | Development/test tooling | Remains used by legacy isolated D1/Worker integration tests. These tests are not evidence of the Google production runtime; equivalent Node/PostgreSQL coverage is being established before retiring them. |
| Cloudflare Worker entry and binding-shaped shared interfaces | Historical/runtime adapter surface | `apps/platform/worker/app.ts`, `packages/database/types.ts` and related features still express Worker handler, queue and storage interfaces. The active Node adapter invokes the shared domain logic; eliminate the remaining API-shaped abstractions only as Google adapters cover their behavior. |
| D1 migration history 0001–0067 | Historical schema and behavior reference | Retained as source evidence. PostgreSQL baseline `0001_platform.sql` matches through D1 migration 0062; new PostgreSQL forward migrations 0002–0006 translate structural D1 changes 0063–0067. D1 is not an operational Google runtime dependency. |
| R2 document bindings | Infrastructure functionality | Google Cloud Storage adapter exists. Production buckets and data migration are not provisioned or approved. |
| Durable Objects / booking capacity | Infrastructure functionality | PostgreSQL transaction locking and capacity tests replace booking coordination for the Google runtime; booking transaction suite passes on PostgreSQL 17. |
| Queues, Cron Triggers and Worker `waitUntil` | Background processing | Google Cloud Tasks and Cloud Scheduler adapters route local task/scheduled handlers. Production queues and schedules are not provisioned. Legacy Worker queue code remains pending full functional parity. |
| Turnstile scripts, bindings and CSP origins | Security/business functionality | Existing bot-protection control remains in the application. An approved Google-compatible replacement has not been selected; do not remove or bypass this control. This is a production-readiness blocker. |
| Wrangler JSON configs, environment entries and Cloudflare CI workflows | Historical deployment configuration | `apps/platform/wrangler.jsonc`, `apps/marketing/wrangler.jsonc`, and workflow/scripts under `.github/workflows/` and `scripts/deploy/` remain. Cloudflare credentials in `config/environment.json` are now grouped as `legacy-cloudflare`; the platform build no longer calls `prepare-direct.mjs` or the Worker export check, and both application deploy scripts fail closed. Provisioning/deploy workflows are disabled in this branch; external Git integration is unchanged. |

## Direct dependency classification

The current root manifest directly declares `@cloudflare/workers-types`, `miniflare` and `wrangler` as development dependencies; `@cloudflare/vite-plugin` is absent from both `package.json` and `pnpm-lock.yaml`. `pnpm why` confirms the type package is used by the shared Worker-shaped type surface and Wrangler's peer requirements. Miniflare is imported by legacy Worker/D1 runtime fixtures, and Wrangler is invoked by isolated D1 rehearsals and retained legacy deployment/provisioning scripts. The lockfile contains the pinned direct packages and Wrangler's Miniflare peer tree, including a Miniflare 5 alpha peer; these remain development-only and are not part of the production Node bundle.

The frozen lockfile install is the consistency check for the manifest/lock pair. The consolidation change log records removal of `@cloudflare/vite-plugin` from the manifest and lockfile; it does not claim that the remaining Workers types, Miniflare or Wrangler dependencies have been retired.

The Google Cloud runtime refactor removed `@cloudflare/vite-plugin` from the lockfile while retaining the other direct development dependencies listed above. The Stage 1 toolchain bootstrap and frozen install did not change `package.json` or `pnpm-lock.yaml`.

## Google Cloud replacement mapping

| Cloudflare capability | Target |
|---|---|
| Workers request serving | Cloud Run / Node.js 22 |
| D1 operational database | Cloud SQL PostgreSQL 17 |
| R2 | Google Cloud Storage |
| Durable Object state and mutual exclusion | PostgreSQL transactions, constraints and advisory locks |
| Queues | Google Cloud Tasks, subject to delivery/retry semantics |
| Cron Triggers | Google Cloud Scheduler |
| Worker secrets and bindings | Secret Manager and workload identity |
| Wrangler build and deploy | Cloud Build, Artifact Registry and guarded Cloud Run release |
| Turnstile | Not selected; requires an approved compatible bot-protection product |

No cloud resource, live service, DNS record, payment flow or customer dataset was changed. The full migration of residual Worker-shaped interfaces, legacy CI, provider security, storage and scheduled/queued operations remains open for later approved work.
