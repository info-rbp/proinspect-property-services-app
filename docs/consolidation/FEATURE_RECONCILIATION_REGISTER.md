# Feature Reconciliation Register

| Area | Master baseline | Residential import | Onboarding import | Booking import | Reconciliation disposition |
|---|---|---|---|---|---|
| Residential application | Rental application/domain and migration support exist | Complete standalone applicant, household, income, rental history, references and document UI | No equivalent | Limited booking customer fields | Retain master database/authorisation; compare UI and validation; integrate missing verified fields only |
| Onboarding | Shared customer/property/organisation/onboarding packages exist | Not present | Customer, organisation, property, engagement and submission flows | Client account setup and agency roles | Retain master identities and entities; adopt verified specialist journey gaps; do not create duplicate databases |
| Guest booking | Guest/registered booking packages and migrations exist | Not present | Not present | Guest wizard, confirmation, rescheduling/cancellation views, test checkout | Retain master booking engine; reconcile workflow and provider contracts |
| Booking pricing | Master service catalogue, booking and finance packages exist | Not present | Not present | Service catalogue, prices, entitlements and payment status in independent schema | Reconcile approved rules; no duplicate pricing or ledger |
| Stripe | Master Stripe staging/support code exists | Not present | Not present | Test checkout, webhook, refund, customer portal and idempotency code | Keep test-only until unified and approved; do not activate live payments |
| Authentication | Server-verified session architecture exists | Not implemented | Local/API prototype | Firebase Google sign-in plus server sessions | Master session and relationship authorisation remain authoritative |
| Google integrations | Integrations documentation and existing code exist | Not present | Firebase config only | Gmail, Calendar, Sheets and OAuth | Retain isolated until approved integration contracts are unified |
| Database | D1 through migration 0067 and PostgreSQL migration foundation | Prototype only, no database | Express/local data | Independent D1 migration and Firestore/Sheets dependencies | No live data migration; reconcile schemas and synthetic tests |

## Not yet implemented claims

Features are not classified as production-integrated solely because source code exists. Integration requires route/build/test, security and data-model verification.

