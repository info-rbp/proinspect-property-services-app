# Database Reconciliation

## Authoritative target

Cloud SQL PostgreSQL 17 is the target operational database. D1 migrations are retained as historical schema and business-behavior evidence only; D1 is not an operational dependency of the Google runtime.

The checked-in PostgreSQL `0001_platform.sql` and `source-catalog.json` are an immutable foundation through D1 migration 0062. The former `postgres-schema.py --check` mismatch was caused by comparing that intentionally historical baseline against the current full D1 migration stream through 0067. The baseline checker now stops at 0062. It does not rewrite migration 0001 or its applied checksum.

## Forward migrations 0063–0067

The PostgreSQL migration generator translates source D1 migrations 0063–0067 into forward-only PostgreSQL migrations:

| PostgreSQL migration | Source D1 migration | Reconciled scope |
|---|---|---|
| `0002_residential_weekly_contracts.sql` | 0063 | Structural weekly-contract schema and constraints; no new commercial rule or activation. |
| `0003_direct_inspection_booking_cash_terms.sql` | 0064 | Structural cash-term changes; unresolved inspection candidate prices are not activated or migrated. |
| `0004_residential_service_intents.sql` | 0065 | Service-intent structures and only safe request-mode/null-price service records. |
| `0005_residential_property_profiles.sql` | 0066 | Property-profile schema and constraints. |
| `0006_co_living_onboarding.sql` | 0067 | Co-Living onboarding schema, indexes, constraints and translated triggers. |

`forward-catalog.json` describes the translated delta separately from the baseline manifest. `python3 scripts/migration/postgres-schema.py --check` verifies the 0062 baseline; `--check-forward` verifies the forward SQL/catalog against source migrations. The PostgreSQL phase-2 test applies these migrations to a fresh PostgreSQL 17 database, checks schema and seed parity, validates translated triggers, prepares 1,814 application queries and executes SQLite behavior fixtures. The migration runner is also verified idempotently.

## Reconciliation rules

1. Keep the master application as the source of truth for users, clients, organisations, properties, tenancies, bookings, work orders, pricing and payment ledgers.
2. Apply only new forward migrations; do not rewrite or checksum-change already-applied migrations.
3. Keep booking, entitlement and payment changes transactional and preserve audit/idempotency behavior.
4. Do not copy Firestore, Sheets or imported specialist schemas into the master runtime as competing stores.
5. Use synthetic data and disposable databases for verification. Production and customer records are out of scope.
6. Do not activate candidate prices, subscription terms, commercial seeds or service offers until the owner approves the relevant decisions.

## Verification and outstanding work

- Verified locally: baseline through 0062, forward translations 0063–0067, PostgreSQL 17 phase-2 parity (9/9), 1,814 static SQL statements, translated trigger type checks, 58 SQLite fixture scenarios/825 operations, Node application adapter and synthetic signed booking/payment journey.
- Verified separately: PostgreSQL booking/settlement transaction suite (10/10) on a fresh disposable database, including 20-way capacity contention, idempotency, rollback, cancellation and webhook replay.
- The runtime service catalogue remains initialized by the application catalogue source; operational seeding in Cloud SQL must remain request-only and must not activate candidate prices.
- Reconcile D1 migrations after 0067 as they are introduced.
- Complete Cloud Tasks/Cloud Scheduler outbox retries, document storage lifecycle, security control migration and approved nonproduction Cloud SQL recovery testing.
- No Cloud SQL data migration, Cloud Storage bucket provisioning, production schema change, live Stripe activation or infrastructure deployment is authorized by this record.
