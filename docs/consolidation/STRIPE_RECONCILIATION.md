# Stripe Reconciliation

## Authoritative source

The master application contains existing Stripe staging, checkout, billing, refund and payment lifecycle implementation and remains the only runtime candidate for the unified payment architecture.

## Specialist import findings

- The booking import contains test Checkout, webhook, customer portal and refund-oriented code.
- It also contains test-mode guards and a dedicated test checkout simulator.
- It does not supersede master financial or order ledgers.

## Reconciliation rules

1. One payment ledger, one order/booking authority and one idempotency strategy.
2. Keep Stripe in test/provider-double mode until the Stripe and business approvals are complete.
3. Reconcile customer references, Checkout Sessions, Payment Intents, subscriptions and webhook event deduplication in master modules.
4. No live activation, no production secret, no live payment and no customer communication.
5. Unresolved commercial definitions and contractor/rent/bond payment requirements remain blockers.
