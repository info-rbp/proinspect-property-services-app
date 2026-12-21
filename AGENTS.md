# ProInspect Consolidation Agent Instructions

- Work only on `integration/master-application-consolidation` unless explicitly authorized otherwise.
- Never commit directly to `main`.
- Never force-push, rewrite existing history, discard changes, reset, or destructively clean.
- Preserve existing reference branches and source branch history.
- Keep specialist imports isolated under `imports/<application>/` until integration is verified.
- Do not create duplicate customer, organisation, property, tenancy, booking, pricing or payment-ledger implementations.
- Keep live Stripe, live payments, production infrastructure, customer data migration and customer communications inactive.
- Do not add or expose credentials. Configuration templates are allowed only when values are empty or synthetic.
- Source of Truth documents take precedence over conflicting prototype assumptions.
- Google Cloud is the exclusive target hosting and deployment environment; do not add active Cloudflare runtime, build or deployment dependencies.
- Keep the active application on Node.js 22, PostgreSQL 17 and the existing React/TypeScript/React Router/pnpm/Vite package architecture.
- Preserve Cloudflare configuration and history only as explicitly labelled reference material; do not deploy, decommission or modify existing Cloudflare infrastructure.
- Use Google Cloud adapters and PostgreSQL transactions for the target runtime; do not introduce runtime shims for retired Worker APIs.
- Update `docs/consolidation/PROGRESS_REGISTER.md` after each work package.

