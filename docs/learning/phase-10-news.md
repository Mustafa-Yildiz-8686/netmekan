# Phase 10 — News feeds and newsletters

> **What you will understand after this lesson:** how untrusted RSS becomes a
> safe news page, why fetching is a worker job, how SSRF protection works, and
> what "double opt-in" proves.

---

## 1. Pull, don't scrape

An RSS/Atom feed is a contract: the publisher gives you titles, links,
timestamps and a short summary in XML. netmekan stores that metadata and links
to the original. It does not copy the article body.

```mermaid
flowchart LR
    W[Worker every 15 min] --> S[SafeHttpClient]
    S -->|HTTPS| F[Publisher feed]
    F --> P[XML parser]
    P --> U[Upsert by guid hash]
    U --> D[(news_items)]
    D --> A[Public API]
    A --> UI[/news]
```

Fetching happens in the **worker**, not in a request: a page visit must never
wait for a slow publisher. The first fetch runs 20 seconds after boot, then on
an interval.

---

## 2. SSRF: the URL is hostile input

Server-Side Request Forgery is when an attacker makes your server request an
internal address. An admin-supplied feed URL is still untrusted: a compromised
admin account or a malicious feed redirect could point at
`http://169.254.169.254/` (cloud metadata) or `http://10.0.0.5/`.

`SafeHttpClient` checks:

- scheme is `http`/`https`, no credentials in the URL;
- port is 80/443;
- hostname is not localhost;
- DNS results contain no loopback, private, link-local, CGNAT or multicast
  address;
- redirects are followed manually, at most three times, re-checking each hop;
- the body is capped (1 MB for feeds) and the request times out.

DNS rebinding is reduced but not fully eliminated; a stricter production version
pins the resolved IP for the actual connection.

---

## 3. Idempotent ingestion

A feed usually returns the same items every poll. Inserting blindly would create
duplicates. The pipeline hashes `source + guid + title` and stores it in a unique
column. `upsert` means the second poll updates the title and inserts nothing.

If one source is down, the loop records `error_count` and `last_error` and
continues with the next source. One broken feed must not stop the news page.

---

## 4. Displaying syndicated content

- Summaries are stripped of HTML and truncated.
- The image URL is loaded by the browser, not proxied (privacy trade-off; a
  proxy is a later option).
- Outbound links use `rel="noopener noreferrer nofollow"`.
- The source name and timestamp are always shown. Attribution is not optional.

---

## 5. Newsletter double opt-in

```mermaid
sequenceDiagram
    participant V as Visitor
    participant API
    participant DB
    participant Mail
    V->>API: subscribe(email)
    API->>DB: upsert token_hash (unconfirmed)
    API->>Mail: confirmation link
    V->>API: confirm(token)
    API->>DB: confirmed_at = now, rotate token
    API->>Mail: welcome + unsubscribe link
```

Double opt-in proves the address owner asked to subscribe. Without it, anyone
could subscribe anyone else and the site would send unsolicited mail.

The database stores only a **hash** of the token. A database leak does not let
someone confirm or unsubscribe other addresses. The same token is the
unsubscribe proof so old emails keep working; confirming rotates it.

Public signup has a honeypot field, a minimum completion time, captcha and IP rate
limits. Responses are deliberately vague so the endpoint cannot be used to test
whether an address is subscribed.

---

## 6. Why campaign sending is deferred

Sending a newsletter is not a `for` loop over addresses. It needs:

- a provider with SPF/DKIM/DMARC and bounce/complaint handling;
- a queue with retries and per-provider rate limits;
- List-Unsubscribe headers and a suppression list;
- legal review of consent text and the privacy notice ⚖️.

Local SMTP (Mailpit) is fine for development. Production email remains an owner
decision.

---

## 7. What we built

- `news_sources`, `news_items`, `newsletter_subscribers` migrations.
- Safe HTTP client with private-address checks.
- RSS 2.0/Atom parser, idempotent upsert, error tracking.
- Worker interval fetch (36 items fetched from two seeded feeds during testing).
- `/news`, `/news/[id]`, `/newsletter` and confirm/unsubscribe pages.
- Admin source management and manual fetch.
- Integration test for subscribe → confirm → unsubscribe.

**Deferred:** news comments, staff articles/CMS, campaign sending, feed caching,
image proxy, per-source categories UI, OPML import.

---

## 8. Check yourself

- Why does news fetching run in the worker instead of the API request?
- What damage can an SSRF bug do in a cloud environment?
- Why is `guid_hash` unique, and what happens on the second poll?
- What does double opt-in protect against?
- Why store a token hash instead of the token?
- Why is `rel="nofollow"` used on source links?
