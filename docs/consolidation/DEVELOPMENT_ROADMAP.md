# Consolidation Development Roadmap

## Completed

1. Privacy and baseline verification.
2. Source repository audit.
3. History-preserving isolated imports.
4. Reference branch rehearsals.
5. Google Cloud foundation additive reconciliation.
6. Governance and reconciliation documentation.
7. Node 22/pnpm 10 toolchain verification and frozen lockfile installation.
8. Google Cloud runtime adapter dependencies reconciled in the integration manifest.
9. Type checking, application build and Node unit tests established as passing baselines.
10. Local platform and marketing development servers verified at their loopback URLs.

## Stage 1 — Development Environment Stabilisation

- S1-001 complete: current remote workspace and available tooling independently verified.
- S1-002 partial: `.mise.toml` provides the persistent Node/pnpm pins and CI/Docker are aligned; mise is not installed in this runtime, so the active toolchain is temporary.
- S1-003 complete: frozen dependency install passes.
- S1-004/S1-005 complete: isolated PostgreSQL 17.12 connectivity, migration runner idempotency and transaction rollback verified.
- S1-006 partial: schema and transaction suites pass; phase-2 parity is blocked by the generated bundle's `cloudflare:` import, and the PostgreSQL baseline generator reports a mismatch.
- S1-007 complete: typecheck, application build, Node tests and local server HTTP checks pass.
- S1-008 complete: `DEVELOPMENT_ENVIRONMENT.md` documents the supported setup, test database lifecycle, tests and current limitations.

**Approval gate:** Do not start Stage 2 until S1-002 is provisioned in the persistent workspace and the PostgreSQL phase-2/runtime and generated-baseline discrepancies are reviewed.

## Required before shared integration

1. Keep the approved Node 22/pnpm 10 toolchain available in persistent development sessions.
2. Verify the reconciled Google Cloud adapter manifest and lockfile in the supported CI workflow.
3. Reconcile the reference scheduler implementation with the newer master booking scheduler.
4. Map specialist routes into master routes.
5. Reconcile D1/PostgreSQL migration fields in migration 0068+.
6. Reconcile Stripe test contracts against master payment ledgers.
7. Add synthetic end-to-end tests for booking, application and onboarding handover.
8. Obtain owner approval for CON-01, CON-03 and DEF-01 through DEF-12.
