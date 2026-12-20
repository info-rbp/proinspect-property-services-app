# Source Repository Audit Register

| Repository | Default branch | Latest audited head | Framework / runtime | Audit result |
|---|---|---|---|---|
| info-rbp/proinspect | main | `7122f11365369ecdfee022be15f6a6c5bda04b71` | React 19, TypeScript, React Router 8, pnpm 10, Vite 7, Cloudflare Workers/D1 | Authoritative master baseline already imported; migrations 0038-0067 present. |
| info-rbp/proinspect-residential-application-portal | main | `57e0bf938083ffac0d52804df8dbd69d2e1091ed` | React 19, TypeScript, Vite 8, pnpm | Standalone residential application prototype; imported under `imports/residential-application-portal`. |
| info-rbp/ProInspect-Onboarding-Platform | main | `502e2695f223dd1ac4ab29dea5d3989aa8817407` | React 19, Express, TypeScript, Vite 8, Firebase client | Customer, organisation and property onboarding prototype; imported under `imports/onboarding-platform`. |
| info-rbp/proinspect-booking-portal | main | `2b2956f455a892f0da9f3907b1b065c643b44528` | React 19, Express, TypeScript, Vite 8, Firebase, Stripe, Cloudflare Worker, Google APIs | Guest/registered booking, staff, portal and test-payment prototype; imported under `imports/booking-portal`. |

## Master application

- Primary routes and shared packages remain in `apps/platform`, `apps/marketing`, and `packages/*`.
- The master uses a monorepo layout, React Router, Vite, Cloudflare runtime adapters, D1 migrations and shared domain packages.
- Migration history is preserved through `0067_co_living_onboarding.sql`.
- `86421eb` was not present in the cloned destination.

## Residential portal

- Entrypoints: `src/main.tsx`, `src/App.tsx`.
- Supports residential, collective and hosted-room intake; co-applicants; rental history; employment; references; vehicles/pets; supporting-document categories; declarations and a submission summary.
- No integrated database or server implementation is present in the specialist source.
- Retain as an isolated reference until its workflows are reconciled with the master rental application and tenancy handover packages.

## Onboarding platform

- Entrypoints: `server.ts`, `src/main.tsx`, `src/App.tsx`.
- Supports customer identity, client type, agency/organisation details, engagement model, property setup and submissions.
- Uses local draft persistence and an Express submission API.
- No duplicate customer, organisation or property database should be introduced; integrate through master domain models.

## Booking portal

- Entrypoints: `server.ts`, `worker/index.ts`, `src/main.tsx`, `src/App.tsx`.
- Includes guest and registered booking pathways, staff/admin views, scheduling, Stripe test flows, subscription and client data, Google Calendar/Gmail/Sheets integrations and Firestore rules.
- Includes one independent D1 migration and one independent server/database implementation.
- Preserve as an isolated reference until reconciled with the master `packages/booking`, `packages/finance`, `packages/guest-booking`, and master database schema.

