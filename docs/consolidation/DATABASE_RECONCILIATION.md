# Database Reconciliation

## Authoritative baseline

- The master application remains the authoritative runtime schema.
- D1 migration history is preserved through migration `0067_co_living_onboarding.sql`.
- PostgreSQL migration scaffolding is preserved under `database/postgres/` for staged migration work.
- The specialist booking import contains an independent SQLite/D1 migration; it is isolated and must not be applied as an additional booking engine migration.
- Residential and onboarding imports contain no production database migration of equal scope.

## Reconciliation rules

1. Use master primary keys, foreign keys and financial invariants.
2. Add only new migrations after model and test evidence.
3. Keep booking, entitlement, payment and work-order ledgers in the master finance/domain model.
4. Do not copy Firestore or Google Sheets storage schemas into the master runtime as competing source-of-truth stores.
5. Migrate customer, organisation, property, tenancy and application data only with synthetic test fixtures until explicit cutover approval exists.
6. Preserve all 0067 and earlier migration history; never edit an applied migration.

## Outstanding verification

- PostgreSQL parity for master migrations 0063-0067 is unresolved. The foundation does not contain the 0063-0067 tables in `database/postgres/migrations/0001_platform.sql`; a new migration will be required after commercial decision and toolchain review.
- Migration 0063 is blocked from PostgreSQL activation by CON-01 until owner approval establishes the weekly/monthly commercial rule.
- Migration 0068+ reconciliation for specialist-imported fields.
- Synthetic foreign-key, financial invariant, audit and application-handover tests.
- Live D1/Firestore/Sheets data inventories before any future cutover.
