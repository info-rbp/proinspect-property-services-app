# ProInspect application architecture

## Authoritative target

Google Cloud Platform is the exclusive target hosting and deployment environment. The application uses React, TypeScript, React Router, Node.js 22, pnpm 10.17.1 and Vite. The target services are Cloud Run, Cloud SQL PostgreSQL 17, Cloud Storage, Cloud Tasks, Cloud Scheduler, Secret Manager, Artifact Registry, Cloud Build, Cloud Logging/Monitoring and Terraform. Stripe and approved Google Workspace integrations remain subject to their own security and business approvals.

The existing master application remains the source of truth for identity, organisations, properties, tenancies, bookings, work orders, pricing and payment ledgers. Shared domain and security logic stays in the existing workspace packages. Specialist imports remain isolated until their routes, data ownership, security controls and tests are verified.

## Runtime and data

The active server target is standard Node.js. The Google adapter connects the existing domain application to PostgreSQL, Cloud Storage and Cloud Tasks. PostgreSQL transactions and advisory locks protect booking capacity and idempotent writes; Cloud Scheduler is the intended trigger for scheduled processing. Existing migrations are immutable, with changes applied only through new forward migrations.

The PostgreSQL baseline migration `0001_platform.sql` and `source-catalog.json` represent D1 source history through migration 0062. PostgreSQL migrations `0002`–`0006` translate structural changes from D1 migrations 0063–0067. Unresolved commercial prices and activation rules are excluded. See [ADR-0002](architecture/ADR-0002-google-cloud-only.md) and the [database reconciliation register](consolidation/DATABASE_RECONCILIATION.md).

## Security and operations

Authorization continues to be enforced by the existing account/workspace and relationship checks for every request. Private files use separate storage boundaries; payment and booking operations remain transactional and idempotent. Runtime credentials belong in Google Secret Manager or approved workload identity bindings and are never committed.

No Google Cloud resource is provisioned or deployed by this development-stage change. Live Stripe, production data migration, customer communication and infrastructure activation remain disabled pending explicit approval. Bot-protection replacement for the existing Turnstile integration remains unresolved; do not remove or bypass that control until an approved replacement and equivalent tests exist.

## Historical references

Cloudflare Worker, D1, R2, Durable Object, Queue, Cron Trigger and Wrangler materials are retained only as migration evidence or to support isolated legacy tests while they are being replaced. They are not approved application hosting or deployment targets. Existing live Cloudflare resources must remain untouched until a separate decommissioning decision.

The previous Cloudflare-specific deployment guide is a historical record: [Deployment reference](DEPLOYMENT.md). See the [Cloudflare-to-Google Cloud inventory](consolidation/CLOUDFLARE_TO_GOOGLE_CLOUD_INVENTORY.md) for status and replacement mapping.
