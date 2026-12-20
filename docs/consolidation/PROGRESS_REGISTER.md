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

## Current package

RC-009: reference branch rehearse complete. Google Cloud foundation has content conflicts in `.gitignore`, `apps/platform/worker/scheduler.ts`, `package.json`, `pnpm-lock.yaml`, and `tests/runtime/registered-booking.mjs`; onboarding and simple booking rehearsals have no content conflicts. Controlled source-level reconciliation remains.

RC-010 through RC-015: controlled Google Cloud, database, authentication and Stripe reconciliation remain.

## Source heads

- Residential: `57e0bf938083ffac0d52804df8dbd69d2e1091ed`
- Onboarding: `502e2695f223dd1ac4ab29dea5d3989aa8817407`
- Booking: `2b2956f455a892f0da9f3907b1b065c643b44528`

## Environment blockers

- `pnpm` is not installed; external package/toolchain installation was denied.
- Node is `v26.13.1`, while the repository requires Node `>=22.22.0 <23`.
- `git subtree` is unavailable, so imports used prefix commits plus unrelated-history merge commits.
- Dependency installation/build/test checks are blocked until an approved matching Node/pnpm toolchain is available.
- `86421eb` is absent locally.

