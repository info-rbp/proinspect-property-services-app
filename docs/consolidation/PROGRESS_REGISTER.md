# Consolidation Progress Register

Last updated: 2026-12-20

## Resolved

- RC-001: local tool and workspace baseline verified.
- RC-002: destination repository verified PRIVATE.
- RC-003: source repository heads, branches and package shapes audited.
- RC-004: integration baseline verified at `7122f11365369ecdfee022be15f6a6c5bda04b71`; pre-consolidation recovery branch `recovery/preconsolidation-20261220` created.
- RC-006: residential portal imported, source history preserved and integrated.
- RC-007: onboarding platform imported, source history preserved and integrated.
- RC-008: booking portal imported, source history preserved and integrated.
- RC-016: Node.js runtime configuration reconciled to `22.22.0`; pnpm `10.17.1` verified in the isolated toolchain.
- RC-017: Google Cloud runtime adapter dependencies reconciled and a frozen pnpm lockfile install verified.
- RC-018: application type checking and recursive application build pass.
- RC-019: Node unit/regression suite passes.
- RC-020: platform and marketing development servers start locally and return HTTP 200.

## Current package

RC-009: reference branch rehearsals complete. Google Cloud additive infrastructure reconciliation is committed on `reconciliation/google-cloud-foundation` and merged into integration. Onboarding and simple booking rehearsals have no content conflicts.

RC-010: compatible Google Cloud artifacts reconciled; package/lock and scheduler conflicts remain controlled.
RC-011: database reconciliation plan documented against migrations 0063-0067 and PostgreSQL scaffolding.
RC-012: authentication and relationship-authorisation reconciliation plan documented.
RC-013: specialist feature imports remain isolated pending route/data/security/test integration.
RC-014: Stripe reconciliation remains test-only and pending master-ledger integration.
RC-015: business decision register remains open for owner approval.

RC-011 PostgreSQL gap: migrations 0063-0067 are absent from the PostgreSQL foundation. Migration 0063 remains blocked by CON-01; no commercial seed or live activation was added.

## Source heads

- Residential: `57e0bf938083ffac0d52804df8dbd69d2e1091ed`
- Onboarding: `502e2695f223dd1ac4ab29dea5d3989aa8817407`
- Booking: `2b2956f455a892f0da9f3907b1b065c643b44528`

## Environment blockers

- Environment: Ubuntu 24.04.5 LTS x86_64 remote ADC/VS Code workspace sandbox, `/workspaces/proinspect-property-services-app/info-rbp/proinspect-property-services-app`.
- Active repository shell Node remains `v26.13.1`; an isolated compatible Node `v22.22.0` and pnpm `10.17.1` toolchain is available at `/tmp/proinspect-toolchain/node_modules/.bin`.
- Docker daemon `29.1.3` is available, but `docker compose` is unavailable. PostgreSQL 17 image pulling succeeds; authenticated container startup is blocked by the execution runtime policy.
- Dependency installation passes with `pnpm install --frozen-lockfile`.
- `pnpm typecheck`, `pnpm build`, and `pnpm test` pass.
- `pnpm test:schema` is blocked by database-target approval in this runtime.
- Playwright Chromium is installed; the 155-test suite was partially rerun and stopped after test 76.
- Platform URL: `http://127.0.0.1:5173/`. Marketing URL: `http://127.0.0.1:5174/`.
- Browser inspection observed one missing favicon and a React hydration nonce mismatch; neither prevents HTTP 200 page loading.
- Staging configuration check correctly reports missing deployment secrets and does not enable deployment.
- Formatting check reports existing Prettier differences and is not a dependency or toolchain failure.
- `git subtree` is unavailable, so imports used prefix commits plus unrelated-history merge commits.
- System-level Node/pnpm installation is blocked; the isolated toolchain must be activated by adding `/tmp/proinspect-toolchain/node_modules/.bin` to `PATH`.
- PostgreSQL 17 migration tests require a disposable loopback database and remain blocked by credential-policy restrictions.
- `86421eb` is absent locally.

