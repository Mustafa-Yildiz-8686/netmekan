# Phase 17 — Marketplace, wallet and sandbox payments

> **What you will understand after this lesson:** why webhooks must be
> idempotent, how a points ledger prevents double-spending, why a marketplace
> is a venue rather than a shop, and what “test mode” must guarantee.

---

## 1. Listings are not products

netmekan does not sell the item and does not move money for it. A listing is
user content with a status:

```text
pending → active → reserved → sold
        ↘ rejected
```

New sellers' first three listings wait for a moderator; restricted categories
always wait. Public queries filter `status=active`, so an unapproved listing is
not “hidden with CSS” — it is not in the response.

Phone numbers are masked for logged-out visitors by rewriting the sanitised
HTML. This is friction against scraping, not a guarantee.

---

## 2. Double-entry points, again

Every movement is two rows:

```text
earn: user +100, system:mint -100
spend: user -50, system:mint +50
```

Balance is `SUM(user rows)`. `wallet_balances` is only a cache for fast display.
The reconciliation job recomputes and alerts if the cache disagrees. In the
test, the cache is deliberately corrupted to 999; reconciliation reports
`actual=50` and repairs it.

The unique transaction id is the anti-double-click tool. Two requests with the
same idempotency key produce one transaction; the second sees the existing rows
and does nothing.

---

## 3. Webhooks: the hard part of payments

A provider calls your webhook. It may call twice, five times, out of order, or
after a timeout. The handler must be safe under all of these.

```mermaid
sequenceDiagram
    participant P as Provider
    participant W as Webhook
    participant DB
    P->>W: POST eventId=evt_1 paid
    W->>W: verify HMAC
    W->>DB: insert payment_event(evt_1) unique
    W->>DB: mark order paid
    W->>DB: grant entitlement
    P->>W: retry evt_1
    W->>DB: unique violation → return 200
```

Rules:

1. **Verify the signature** before trusting the body.
2. **Dedupe by provider event id** with a unique constraint.
3. **Make the grant idempotent** with its own source id.
4. **Return 200 on duplicates** so the provider stops retrying.
5. Never grant from the browser redirect; poll the order status.

The test sends the same webhook five times and asserts one paid order and one
+100 ledger grant.

---

## 4. Test mode

FakePay is an internal provider: hosted “checkout” page, HMAC-signed webhook,
test product catalogue. The UI says **TEST MODU: Gerçek ödeme alınmaz**. No card
fields exist, so there is no card data to leak or store. Real providers would
use hosted checkout and webhooks with their own signatures; the interface is the
same shape.

---

## 5. What we built

- Market categories, listings, favorites, saved searches, inventory, wallet
  cache, orders and payment events.
- Listing create/list/detail/status/favorite/contact/approve; phone masking.
- Wallet spend/award/reconcile with double-entry rows.
- Shop catalog, buy, inventory, equip.
- FakePay checkout, test pay, signed idempotent webhook, orders.
- `/market`, `/market/[id]`, `/wallet` UI.
- Integration test: restricted listing hidden, webhook ×5 → one grant,
  duplicate buy → one charge, reconciliation detects corruption.

**Deferred:** saved-search alerts, deal/rating flow, listing photos upload,
admin queue UI, refunds, Stripe/iyzico, tips, streak freezes, visual inventory.

---

## 6. Check yourself

- Why is `status=pending` safer than hiding a listing in CSS?
- What makes the webhook idempotent at two different layers?
- Why is the browser redirect not proof of payment?
- What does a double-entry ledger store that a balance column does not?
- Why is a test-mode checkout still useful if no money moves?
- What is the residual risk of phone masking?
