# 0021: Classifieds, points shop and FakePay sandbox

Status: accepted
Date: 2026-12-08

## Context

Phase 17 adds a classifieds market (payment arranged off-site), the points
spending path, and a sandbox checkout. Real money must never move; the payments
work is a learning exercise in webhooks, idempotency and reconciliation.

## Decision

- **Listings are venue content.** Sellers need TL2; the first three listings and
  every restricted category stay `pending` until moderator approval. Public list
  queries only return `active`. Prices are integer kuruş; `free` is zero and
  missing price means “offer”.
- **Phone masking:** listing HTML is rendered through the shared sanitiser; for
  anonymous viewers, phone-like sequences are replaced with `[telefon gizli]`.
  This reduces scraping, not determined attackers.
- **Contact = DM.** `POST /market/listings/:id/contact` reuses the deterministic
  DM key from chat and returns the conversation id. Listing context cards and
  deal/rating flows are deferred.
- **Wallet is the ledger.** Spending and earning write two entries that sum to
  zero. `wallet_balances` is a cache; `reconcile()` recomputes from the ledger,
  reports mismatches and repairs the cache. Idempotent spends use a unique
  transaction id so a double-click cannot charge twice.
- **Shop** is a static catalog (frame, theme, highlight, supporter badge).
  Inventory rows are unique per user/item; equipping is a flag switch.
- **FakePay** is the mandatory provider adapter for local/CI. Checkout creates a
  pending order with a unique idempotency key. The webhook verifies an HMAC
  signature, dedupes by provider event id, and only then marks the order paid
  and grants the product (NP via the ledger, supporter badge/inventory once).
  The redirect/test-pay endpoint never grants twice.
- **No card data** is collected. Stripe/iyzico adapters remain optional owner
  decisions; the interface shape is documented but not built.

## Consequences

Easier: webhook retries are safe; balances are auditable; marketplace policy is
enforced in one status field. Harder: no listing search filters beyond query/
category/city/max price, no saved-search notifications, no deal ratings, no
admin queue UI, no refund reversal for points, and FakePay is not a real
provider. `reconcile` only checks rows that already have a cache row; users
without a cache are synced on the next operation.
