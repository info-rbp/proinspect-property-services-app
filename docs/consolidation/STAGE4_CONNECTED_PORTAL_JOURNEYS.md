# Stage 4 — Connected portal journeys (integration increment)

**Target:** `info-rbp/proinspect-property-services-app` / `main`.

This increment connects the existing production-candidate master routes for residential applications, onboarding, bookings, work orders and resident accounts. It does not copy prototype backends, create a second ledger, or bypass feature gates.

## Source repositories reviewed

- [Residential application portal](https://github.com/info-rbp/proinspect-residential-application-portal): applicant, co-applicant, history, references, document and declarations UI; its in-browser demonstration state is *not* an operational applicant database.
- [Onboarding platform](https://github.com/info-rbp/ProInspect-Onboarding-Platform): five-stage onboarding wizard, agency submissions, property fields and local drafts; its local storage/worksheet or independent Express/Firebase records do *not* become master customer/tenancy records.
- [Booking portal](https://github.com/info-rbp/proinspect-booking-portal): booking wizard, customer views and staff booking administration, payment/provider prototypes; independent Firebase, Stripe, D1/Firestore/Sheets operational stores do *not* become master booking or financial authorities.
- [Consolidated master](https://github.com/info-rbp/proinspect-property-services-app): authoritative workspace identities, property/tenancy data, booking transactions, work orders, staff rental case review, document grants and PostgreSQL migrations.

## Implemented connections

| Journey | Source of current data | Master entry route | Next master route |
| --- | --- | --- | --- |
| Customer/property onboarding | Authorised workspace + properties | `/workspaces`, `/w/:kind/:scopeId/portal-journeys` | `/w/:kind/:scopeId/properties` |
| Customer service booking | Authorised workspace + bookings | `/w/:kind/:scopeId/portal-journeys` | `/w/:kind/:scopeId/book`, `/bookings`, `/work-orders` |
| Residential tenancy onboarding | Authorised workspace + tenancy records | `/w/:kind/:scopeId/portal-journeys` | `/tenancies`, `/documents`, eligible resident invitations |
| Staff rental applications | Staff manager role + restricted case API | `/w/staff/:scopeId/portal-journeys` | `/rental-applications`, `/leasing`, `/tenancies` |
| Successful application handover | Restricted staff rental application API | `/rental-applications/:applicationId` | Linked tenancy, statutory WA forms, bond register, rent routing evidence |
| Staff bookings and delivery | Staff-authorised bookings and work orders | `/w/staff/:scopeId/portal-journeys` | `/bookings`, `/work-orders`, `/reports` |
| Invited tenant access | Invited tenancy and resident scope | `/w/tenant/:scopeId/portal-journeys` | `/tenancies`, `/requests`, `/documents` |

- `packages/operations/portal-journeys.ts` is a *presentation-only routing/summary contract*. No new API permissions or commercial entitlement are introduced.
- The new `portal-journeys` route is nested beneath the existing workspace loader and only uses server-returned authorised workspace data. Every linked loader/API still independently rechecks access.
- Staff applicant queues are visible only to administrator/operations-manager roles in the journey index; inspectors do not receive applicant shortcuts. Historical retired commercial/strata workspaces receive no new acquisition links.
- The existing applicant outcome/tenancy-handover transaction remains authoritative. A successful application does **not** independently sign a lease, activate tenancy rights, collect rent or lodge a bond.
- Customer dashboard no longer advertises an unresolved weekly subscription term. Approved catalogue, pricing and billing remain in the existing master modules.
- No external email, real applicant data, live payment or cloud infrastructure is accessed by this change.

## Checks and scope

Run `npm run typecheck`, `npm test` and `npm run build` on the main-target PR. The source inventory is refreshed for the new route and unit suite. CI pass is required to verify the TypeScript build and data/route contract.

**Still to complete before claiming full Stage 4 acceptance:** execute authenticated customer/tenant/staff browser journeys, confirm the existing feature-flagged tenancy-handover release and tenant invitations in a nonproduction PostgreSQL environment, reconcile remaining detailed specialist UI/validation gaps, exercise real document-access boundaries, and verify Stripe test-mode and notification callbacks on end-to-end journeys. This increment does not assert those operations have been executed or accepted.

**Source-of-truth rule:** the Residential Inspections Subscription is described in the connected Source of Truth as AUD 50 + GST per month per billable property, while some historical code remains weekly. Do not activate conflicting commercial billing or change the master ledger as part of portal-link integration.

## Selective main branch integration

This change selectively ports original PRs #6 and #7 to `main`, without merging all of `integration/master-application-consolidation`. The original `packages/operations/portal-integration.ts` on `main` is retained as the staging-readiness evaluator, and its existing tests remain unchanged. New connected-journey navigation lives in `packages/operations/portal-journeys.ts`, with the existing central `workspace-sidebar.ts` retained as the authority for navigation presentation.
