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

Production infrastructure, database migration, DNS cutover, live payment activation and customer communications require separate owner approval. Deployment scripts intentionally fail closed until an approved Google Cloud release workflow is configured.

See:

- `docs/ARCHITECTURE.md`
- `docs/DOMAIN_MODEL.md`
- `docs/AUTHORIZATION.md`
- `docs/PORTALS.md`
- `docs/LAUNCH_SCOPE.md`
- `docs/architecture/ADR-0002-google-cloud-only.md`
- `docs/consolidation/CLOUDFLARE_TO_GOOGLE_CLOUD_INVENTORY.md`

## Historical Cloudflare material

Cloudflare configuration and deployment evidence have been retained only where separately recorded as historical reference. They must not be used to provision resources, deploy the application or infer production readiness. Existing live Cloudflare infrastructure is untouched.
