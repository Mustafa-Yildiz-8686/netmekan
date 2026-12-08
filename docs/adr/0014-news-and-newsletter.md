# 0014: News aggregation and double opt-in newsletter

Status: accepted
Date: 2026-12-08

## Context

Phase 10 adds aggregated news from RSS/Atom feeds and a newsletter subscription
flow. Feeds are untrusted input from arbitrary URLs; newsletter signup is an
unauthenticated endpoint that sends email.

## Decision

- **Feeds:** `news_sources` + `news_items`. A worker polls active sources every
  15 minutes (and 20 s after boot) through `SafeHttpClient`, which rejects
  private/loopback addresses, non-standard ports, credentials in URLs and
  oversized responses, and follows at most three redirects. Parsing uses
  `fast-xml-parser` supporting RSS 2.0 and Atom.
- **Idempotency:** each item gets a SHA-256 of `source + guid + title`; the
  unique `guid_hash` plus `upsert` makes repeated fetches harmless. Source
  errors are recorded with a counter and the last error instead of breaking the
  poll loop.
- **Content:** only title, short plain-text summary, image URL, author, date and
  the original link are stored. The original article is never copied; the UI
  links out with `rel="noopener noreferrer nofollow"`. Comments on news items are
  deferred until they can reuse forum threads.
- **Newsletter:** `newsletter_subscribers` with a hashed token, `confirmed_at`
  and `unsubscribed_at`. Signup is public but captcha-checked, honeypot-checked,
  timing-checked and IP rate limited. No email is sent to an unconfirmed address
  except the confirmation. The mailed token is both confirmation and
  unsubscribe proof. Confirming rotates the token and sends a welcome email.
- **Admin:** admins add sources and trigger a fetch; the subscribers endpoint
  lists confirmed, non-unsubscribed addresses for export. Campaign sending is
  deliberately left to a later provider-backed phase.

## Consequences

Easier: sources are independent of deploy; a broken feed is visible and
retryable; opt-in is provable. Harder: the site depends on external feeds for
freshness; HTML summaries are stripped to text; newsletters need an external
provider (SMTP is only suitable for local/testing volumes). Abuse controls are
per-IP; a distributed signup attack needs captcha plus provider-side suppression.
