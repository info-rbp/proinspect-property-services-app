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
- Update `docs/consolidation/PROGRESS_REGISTER.md` after each work package.

