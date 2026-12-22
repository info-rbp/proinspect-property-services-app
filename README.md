# ProInspect

ProInspect is a property-services platform for public marketing, leasing, customer workspaces and operational staff workflows.

The target runtime uses:

- Node.js 22.22.0
- pnpm 10.17.1
- React 19 and React Router 8
- TypeScript and Vite
- PostgreSQL 17
- Google Cloud Storage, Cloud Tasks and Firebase Identity Toolkit adapters
- Google Cloud Run or another approved Google Compute target

The public site and authenticated application are designed to share one origin and one relationship-aware domain model. Workspace selection does not grant authority; verified user relationships and exact membership, tenancy or staff grants do.

## Applications

- `apps/platform`: public routes, sign-in, registration, customer portals and operational application APIs
- `apps/marketing`: public marketing and leasing route modules reused by the platform
- `packages/`: shared authentication, authorisation, domain, booking, finance, onboarding, reporting and UI packages
- `database/migrations/`: source migration history
- `database/postgres/`: PostgreSQL 17 baseline and forward migrations
- `infra/gcp/`: Google Cloud infrastructure and build foundation
- `docs/`: architecture, domain, launch and verification records

## Start locally

Use the pinned Node 22 toolchain:

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm local:init
pnpm dev
```

In another terminal:

```sh
pnpm dev:marketing
```

Both local development servers start independently:

- Platform: `http://127.0.0.1:5173/`
- Marketing: `http://127.0.0.1:5174/`

`pnpm local:init --test-fixtures` creates synthetic local data only. It must not be used for live customer data or an approved pricing/communications release.

### Local application mode (PostgreSQL)

The full sign-in and workspace experience can run against a loopback PostgreSQL cluster with synthetic demo accounts:

```sh
pnpm local:db start
```

Then start the Node application server with `RUN_MODE=application`, `LOCAL_DATABASE_URL=postgresql://<user>@127.0.0.1:55432/proinspect_local`, `APP_ORIGIN=http://127.0.0.1:3001` and the local demo variables described in `apps/platform/node/server.mjs`. Open `http://127.0.0.1:3001/signin` and use a synthetic demo account such as `client@proinspect.test` with the local demo password configured through `LOCAL_DEMO_PASSWORD_HASH`.

- `pnpm local:db start` initialises (if needed) and starts the cluster on `127.0.0.1:55432`
- `pnpm local:db clear-rate-limits` clears the sign-in limiter after repeated automated attempts
- `pnpm local:db psql` opens the database, and `pnpm local:db stop` stops the cluster

The cluster lives under `.tmp/`, is gitignored and must never hold live customer data.

## Verify

```sh
pnpm check
pnpm test:integration
pnpm exec playwright install --with-deps chromium
pnpm test:browser
```

CI verifies source inventory, TypeScript, Node and schema tests, application builds and migration checks. Browser and integration suites use local or disposable fixtures.

## Google Cloud and deployment

Google Cloud is the exclusive target deployment environment. PostgreSQL transactions and the Google adapters under `apps/platform/node/google/` are the target runtime integration path.

### Provisioned staging infrastructure (`infra/terraform/`)

The staging environment is provisioned in the `proinspect-property-services` GCP project (`australia-southeast1`):

- **Cloud Run v2** — `proinspect-staging` container service (Node.js 22, replaces Cloudflare Workers)
- **Cloud SQL PostgreSQL 17** — `proinspect-staging-pg17` with private VPC networking (no public IP)
- **Cloud Storage** — documents and restricted document buckets with versioning and lifecycle rules
- **Artifact Registry** — `proinspect` Docker repository
- **Cloud Tasks** — `proinspect-staging-events` queue for background job processing
- **Cloud Scheduler** — scheduled cron jobs for outbox, daily, retention, rental scans, etc.
- **Secret Manager** — runtime secrets (DATA_ENCRYPTION_KEY, DATABASE_URL, STRIPE keys, etc.)
- **Service accounts** — `proinspect-staging-run` and `proinspect-staging-sched` with least-privilege IAM bindings
- **Monitoring** — uptime check, 5xx alert, Cloud SQL CPU alert

### Foundation infrastructure (`infra/gcp/`)

- **Bootstrap** — Terraform state bucket, Artifact Registry repositories, builder service account
- **Foundation** — nonproduction dev/staging proof environments, migration jobs, workload identity federation for GitHub OIDC

### Deployment

Container images are built via Cloud Build and deployed to Cloud Run. The `Dockerfile.gcp-staging` (multi-stage) builds the platform application and copies pre-built assets into a runtime-only image.

Production infrastructure, database migration, DNS cutover, live payment activation and customer communications require separate owner approval. Deployment scripts intentionally fail closed until an approved Google Cloud release workflow is configured.

See:

- `docs/ARCHITECTURE.md`
- `docs/DOMAIN_MODEL.md`
- `docs/AUTHORIZATION.md`
- `docs/PORTALS.md`
- `docs/LAUNCH_SCOPE.md`
- `docs/architecture/ADR-0002-google-cloud-only.md`
- `docs/consolidation/CLOUDFLARE_TO_GOOGLE_CLOUD_INVENTORY.md`
- `docs/consolidation/PROGRESS_REGISTER.md` (GCP-011)

## Historical Cloudflare material

Cloudflare configuration and deployment evidence have been retained only where separately recorded as historical reference. They must not be used to provision resources, deploy the application or infer production readiness. Existing live Cloudflare infrastructure is untouched.
