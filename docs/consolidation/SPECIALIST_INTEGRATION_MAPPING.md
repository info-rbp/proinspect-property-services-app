# Specialist Integration Mapping

| Specialist source | Master route/equivalent | Mapping disposition |
|---|---|---|
| Residential application portal | `/rental-application/:token`, `/rental-applications`, `/rental-applications/:applicationId` | Master routes and rental-domain implementations are authoritative; compare specialist validation/UI and add only verified gaps. |
| Onboarding platform | `/onboarding`, `/organisation`, `/co-living-onboardings`, property and tenancy routes | Master onboarding domain and shared entities are authoritative; no separate customer/property/organisation database. |
| Booking guest wizard | `/guest/book/:serviceId?`, `/guest/verify`, `/guest/manage`, `/guest/checkout-result` | Master guest and v4 service routes remain authoritative; reconcile specialist test workflow before replacing isolated source. |
| Booking registered portal | `/w/:kind/:scopeId/book/:serviceId?`, `/w/:kind/:scopeId/bookings`, `/w/:kind/:scopeId/work-orders`, `/w/:kind/:scopeId/finance` | Master booking, work-order and financial modules remain authoritative. |
| Booking staff/admin portal | `/w/staff/*` staff workspaces and operations routes | Master role and relationship authorisation remain authoritative. |

The specialist sources remain under `imports/residential-application-portal`, `imports/onboarding-platform` and `imports/booking-portal` until their workflows pass master route, data-model, authorisation, test and accessibility verification.
