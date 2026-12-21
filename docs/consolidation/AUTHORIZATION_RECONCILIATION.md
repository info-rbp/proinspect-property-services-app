# Authentication and Authorisation Reconciliation

## Authoritative architecture

- Retain the master application's server-verified session and relationship-based authorisation architecture.
- Retain the master role, organisation membership, property relationship and tenancy relationship checks.
- Do not introduce a competing runtime authentication system.

## Specialist imports

- Residential portal: no server authentication implementation; retain its UI only as source material.
- Onboarding platform: local and Express API prototype; reconcile identity and organisation data to master entities.
- Booking portal: Firebase Google sign-in and server sessions; retain for reference only until a master-approved identity-provider migration is prepared.

## Reconciliation strategy

1. Preserve HttpOnly/session or approved server-verified sessions.
2. Map users to master customer/staff identities.
3. Map organisation, agency and property access to existing memberships and relationships.
4. Move document permissions and restricted information behind master authorisation checks.
5. Defer Google Identity Platform migration until an explicit architecture approval.
6. Do not delete or modify Firebase accounts, Firestore resources or Google Workspace configuration.
