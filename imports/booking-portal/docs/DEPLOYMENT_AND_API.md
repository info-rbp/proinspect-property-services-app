# ProInspect Bookings — Deployment, API & Integration Reference

Target hostname: `https://bookings.proinspect.systems`  
Timezone: `Australia/Perth` (AWST, UTC+8)  
Currency: `AUD` (integer cents, 10% GST classification)

---

## 1. Inaccessible External Project Resources (Explicit Disclosure)

During build in this isolated environment, the following referenced resources could not be accessed directly because authentication/repository access was unavailable:

1. `https://docs.google.com/spreadsheets/d/1QedKrPtvmDd-UO4tOyG4sGXzYP1QBJs8WK6lsOp4lg4/edit` (ProInspect database workbook)
2. `https://docs.google.com/spreadsheets/d/11rLWEt0hmi5ogsv_31domgeXtvlu7RMpPakxXHbem0k/edit` (Master database & configuration workbook)
3. `https://docs.google.com/document/d/1F4plrvXatnB9SxjT8aiFL3qlK_ckAr9O/edit` (Stripe integration guide)
4. `https://github.com/info-rbp/proinspect` (Existing ProInspect repository)
5. `https://github.com/info-rbp/ProInspect-Booking-Portal-Application` (Existing Booking Portal repository)

All schemas, API contracts, Stripe workflows, and adapters were implemented cleanly from the Master Build Instructions using standard ProInspect domain naming. Before deploying to production, reconcile table/column names against the live D1 database via an approved migration.

---

## 2. Isolated Environment & Secret Separation

Never mix test-mode and live-mode Stripe credentials. Configure secrets via Wrangler or environment secrets (never commit `.env` files):

```bash
# Staging (isolated)
wrangler secret put STRIPE_SECRET_KEY --env staging          # sk_test_...
wrangler secret put STRIPE_WEBHOOK_SECRET --env staging      # whsec_...
wrangler secret put PROINSPECT_SERVICE_TOKEN --env staging
wrangler secret put SESSION_SIGNING_SECRET --env staging
wrangler secret put ACCESS_NOTES_ENCRYPTION_KEY --env staging

# Production (only after pricing & tax approvals)
wrangler secret put STRIPE_SECRET_KEY --env production       # sk_live_...
wrangler secret put STRIPE_WEBHOOK_SECRET --env production   # whsec_...
```

---

## 3. Database Migration (Cloudflare D1)

Apply `migrations/0001_proinspect_bookings.sql` to the isolated staging D1 database first after reconciling with existing ProInspect tables:

```bash
wrangler d1 migrations apply proinspect-operational-d1 --env staging
```

---

## 4. DNS & Custom Domain (`bookings.proinspect.systems`)

1. In Cloudflare DNS for `proinspect.systems`, ensure `bookings` (and `staging-bookings` for staging) is proxied through Cloudflare Workers Custom Domains (`wrangler.toml`).
2. Enforce **Always Use HTTPS**, **TLS 1.3**, and **HSTS**.
3. Configure Turnstile site/secret keys (`VITE_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`) for public guest booking abuse protection.

---

## 5. Stripe Webhook Configuration

Create a dedicated webhook endpoint in Stripe Dashboard (Test mode for staging, Live mode for production):

- Endpoint URL: `https://bookings.proinspect.systems/api/webhooks/stripe`
- Events:
  - `checkout.session.completed`
  - `checkout.session.async_payment_succeeded`
  - `checkout.session.async_payment_failed`
  - `payment_intent.succeeded`
  - `payment_intent.payment_failed`
  - `invoice.paid`
  - `invoice.payment_failed`
  - `customer.subscription.created`
  - `customer.subscription.updated`
  - `customer.subscription.deleted`
  - `charge.refunded`

---

## 6. Build, Verify & Rollback

```bash
# Install, test, lint, and build
npm install
npm test
npm run lint
npm run build

# Verify health & readiness against staging URL
node scripts/verify-deployment.mjs https://staging-bookings.proinspect.systems
```

### Rollback Guidance

If a deployment introduces an issue:
1. Revert the Worker deployment to the prior version in Cloudflare Workers (`wrangler rollback --env staging` or `--env production`).
2. Do not drop D1 tables; use forward-only compensating migrations if schema adjustments are required.
3. Replay any unprocessed Stripe events from the Stripe Dashboard once the prior version is active (`stripe_events.provider_event_id` deduplication guarantees zero duplicate bookings).

---

## 7. API Endpoints Summary

- `GET /api/health` — Operational health and strict `productionReady` adapter check
- `GET /api/services` — Active service categories, services, requirements, and approved prices
- `GET /api/availability` — Future `Australia/Perth` slots with live capacity minus active holds
- `POST /api/availability/holds` — Atomic 10-minute slot reservation hold
- `POST /api/verifications/email/request` & `POST /api/verifications/email/confirm` — Guest email verification
- `POST /api/auth/handoff` & `GET /api/auth/me` — Shared ProInspect identity handoff
- `GET/POST /api/clients/:clientId/properties` & `GET /api/clients/:clientId/subscription` — Portfolio & entitlement readouts
- `POST /api/bookings` & `POST /api/agency/bulk-bookings` — Canonical booking, order, Work Order & Checkout creation
- `POST /api/webhooks/stripe` — Raw-body signature-verified, idempotent Stripe webhook handler
- `GET /api/guest/booking`, `POST /api/guest/booking/reschedule`, `POST /api/guest/booking/cancel`, `GET /api/guest/reports/:reportId` — Token-isolated guest management
- `GET /api/staff/dashboard`, `POST /api/staff/bookings/:id/assign`, `POST /api/staff/bookings/:id/refund`, `POST /api/staff/quotations/:id/issue`, `POST /api/staff/availability/slots`, `POST /api/staff/bookings/:id/retry-calendar` — Staff RBAC operations
