# Feature 14: Marketplace, points economy and sandbox payments

**Phase:** 17 (a minimal points ledger may land in Phase 13 for game rewards). **Depends on:** 02 (media), 05, 07 (DMs). **Owner decision O8:** sandbox checkout + site points; classifieds arrange payment off-site. No real money moves through netmekan.

## 1. Classifieds marketplace ("Pazar")

Inspired by old forum "Alım-Satım" sections and sahibinden/letgo-style classifieds, kept simple and safe.

- **Listing kinds:** Satılık (sell), Aranıyor (wanted), Takas (trade), Ücretsiz (give away), Hizmet (service, e.g., tutoring).
- **Categories** (admin-editable tree): Elektronik (Telefon, Bilgisayar, Konsol & Oyun, Bileşen), Kitap & Ders Notu (printed only; no pirated PDFs), Ev & Yaşam, Giyim, Hobi & Koleksiyon, Spor, Müzik Aletleri, Öğrenci (yurt eşyası), Hizmetler (özel ders, tasarım…), Diğer.
- **Prohibited items** (policy page + enforcement): weapons, drugs, alcohol/tobacco, medicines, counterfeit, stolen goods, adult content, animals (or restricted), personal data, accounts/credentials, gambling, financial products, digital piracy, anything illegal in Turkey ⚖️. Restricted categories require moderator approval.
- **Listing fields:** title, description (Markdown limited), price (TRY, integer kuruş) or "Teklif ver" (make offer) / free, condition (new/like new/good/fair/parts), photos (1–10, processed by media pipeline), city (+ optional district; never exact address), delivery options (elden teslim / face-to-face, kargo / shipping), expiry (30 days, renewable).
- **Requirements:** TL2+, verified email, no active sanctions; first 3 listings reviewed by moderators.
- **Browse:** category pages, search with filters (price range, city, condition, kind, has photo, sort by newest/price), saved searches with notifications ("yeni ilan uyarısı"), favourites.
- **Contact:** "Satıcıya mesaj gönder" opens a DM thread tagged with the listing (context card at top). Phone numbers/emails in listings are discouraged and auto-masked to reduce scraping and scams.
- **Deal flow:** seller marks Reserved/Sold; can pick the buyer from DM participants → both get a prompt to rate each other (stars + short comment). Ratings only possible after a confirmed deal, one per listing.
- **Safety centre** page: meet in public places, never pay in advance to strangers, typical scam patterns (fake cargo links, IBAN changes), report button. Scam-pattern word filter on DMs with listing context (e.g., "kapora", off-site payment links) shows a warning banner.
- **Legal:** netmekan is a venue for user listings, not a seller ⚖️. Consumer-law obligations for marketplace intermediaries (e-commerce law 6563, intermediary service provider rules) must be reviewed if the marketplace ever handles payments or becomes commercial.

## 2. Points economy ("netpuan", NP)

- **Double-entry ledger** (`ledger_*` tables, D25): every movement is a transaction with ≥ 2 entries summing to zero; user balance = sum of their account's entries (cached and verified nightly by a reconciliation job that alerts on mismatch).
- **Earning** (system account → user): daily login streak (small), first post of the day, receiving likes (capped), accepted answer, debe entry, achievements, tournament prizes, debate wins, event attendance (organiser confirms). Caps per day to prevent farming; no earning for TL0.
- **Spending** (user → system): cosmetic shop items: avatar frames, username colours (accessible contrast enforced), profile badges, custom titles, theme unlocks (Portal 2005 free; future themes may cost points), streak freezes in games, "highlight my listing" for 24 h (capped), entry for fun tournaments.
- **Transfers between users:** "Bahşiş" (tip) small amounts with daily caps, TL2+ only, to teach transactional integrity; can be disabled by flag.
- **No cash value**, not purchasable with real money (except the sandbox demo below, which uses test cards), not withdrawable. Terms state this clearly. This keeps the site non-commercial and avoids e-money/gambling regulation ⚖️.
- **Idempotency:** every earning/spending carries an idempotency key (e.g., `achievement:{userId}:{key}`) with a unique constraint.
- Wallet page `/me/wallet`: balance, history with filters, inventory, equip items.

## 3. Sandbox payments (learning payment gateways)

- **Products (demo only):** "Destekçi Rozeti / Supporter badge" (sandbox, 1 month or lifetime), "NP Paketi" (sandbox points pack). Prominent banner on these pages: **"TEST MODU: Gerçek ödeme alınmaz. Test kartı kullanın."** Real card numbers must be rejected client-side by a test-card allowlist hint and server-side by provider test mode.
- **Provider adapters** (`PaymentProvider` interface: `createCheckout`, `verifyWebhook`, `parseEvent`, `refund`, `getStatus`):
  1. **FakePay** (built-in): a local mock checkout page and signed webhook simulator, always available, used in tests and CI.
  2. **Stripe (test mode)**: Checkout Session + webhook (`checkout.session.completed`, `charge.refunded`), signature verification with the endpoint secret.
  3. **iyzico (sandbox)**: Checkout Form / Pay with iyzico, callback + retrieve-result verification, 3-D Secure simulation; Turkish-local learning.
  Owner chooses which of Stripe/iyzico to enable (open question; both optional, FakePay mandatory).
- **Flow:** create `orders` row (`pending`, idempotency key) → redirect to provider checkout → user pays with test card → provider calls our webhook → verify signature → **dedupe** by `payment_events.event_id` → transaction: mark order `paid`, grant entitlement (badge or points via ledger) → notify user. Return URL page polls order status (never trusts the redirect alone).
- **Refunds:** admin action → provider refund API → webhook confirms → reverse ledger transaction / revoke badge.
- **Learning focus:** webhooks, signatures, idempotency, eventual consistency, reconciliation, PCI DSS scope (we never touch card data: hosted checkout → SAQ A concept), 3-D Secure, why "redirect success" ≠ "paid".

## API (examples)
`GET /market/listings?…`, `POST /market/listings`, `PATCH /market/listings/:id`, `POST /market/listings/:id/status`, `POST /market/listings/:id/favorite`, `POST /market/listings/:id/contact`, `POST /market/deals/:id/rating`, `GET|POST /market/saved-searches`, `GET /me/wallet`, `GET /me/wallet/transactions`, `GET /shop/items`, `POST /shop/items/:id/buy` (Idempotency-Key), `POST /me/inventory/:id/equip`, `POST /wallet/tips`, `POST /payments/checkout` `{product, provider}`, `POST /payments/webhooks/:provider` (public, signature-verified, CSRF-exempt), `GET /me/orders`, admin: `POST /admin/orders/:id/refund`, `GET /admin/ledger/reconciliation`.

## Acceptance criteria
- Sending the same webhook 5 times results in one paid order and one ledger transaction.
- Concurrent double-click "buy" with the same idempotency key charges points once.
- Ledger reconciliation job detects a manually corrupted cached balance in tests.
- A listing in a restricted category is not visible until approved.
- Phone numbers in listing descriptions are masked for logged-out visitors.
