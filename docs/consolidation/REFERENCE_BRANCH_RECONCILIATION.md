# Reference Branch Reconciliation

## Google Cloud foundation

- Merge base: `15382bea37d05b0a9533b040e6d79591a7883442`
- Integration-to-reference divergence: 312 commits behind, 12 commits ahead.
- Rehearsal produced conflicts in `.gitignore`, `apps/platform/worker/scheduler.ts`, `package.json`, `pnpm-lock.yaml`, and `tests/runtime/registered-booking.mjs`.
- Disposition: no automatic merge. Preserve the reference branch and reconcile selected infrastructure changes after source-level review against the newer master application.
- Deployment workflow remains guarded; no resources or infrastructure were provisioned.
- Controlled reconciliation status: compatible Docker, Node adapters, PostgreSQL migration scaffolding, Terraform, migration scripts, migration tests and documentation have been copied onto a dedicated reconciliation branch with no-overwrite semantics.
- Deferred conflict: `package.json` and `pnpm-lock.yaml` require regeneration under the repository's Node 22/pnpm 10 toolchain; stale lockfile and booking-test changes were not copied.
- Deferred conflict: `apps/platform/worker/scheduler.ts` requires a reviewed extraction of `reserveBookingRequest` because the Node runtime needs shared booking logic while the newer master file must remain authoritative.

## Onboarding portal reference

- Merge base: `3353e4c7a7385e6d44afb362c8d420554069c86a`
- Integration-to-reference divergence: 55 commits behind, 1 commit ahead.
- Rehearsal: clean.
- Disposition: unique commit `c3d92e9f61979c4c51556f069e426e0e4d545d80` requires source-level review before any change is copied into the integrated master onboarding module.
- Disposition: the commit adds a staging onboarding Worker, test and Wrangler foundation; it is not adopted as a second production onboarding runtime. Equivalent journeys remain under the master `/onboarding` route and shared domain packages.

## Simple booking enhancement reference

- Merge base: `19bc68493200d44e20d7e02551b3bbd752c6e850`
- Integration-to-reference divergence: 87 commits behind, 1 commit ahead.
- Rehearsal: clean.
- Disposition: unique commit `c7c91b4c86c94fb7aa40ab12f5a4443c27c11df3` requires source-level review; no blind merge was performed.
- Disposition: the commit is a scope/sitemap document, not an implementation. It requires no uncontrolled merge and must be reconciled against master `/guest/*`, `/book/:serviceId` and workspace booking routes.
