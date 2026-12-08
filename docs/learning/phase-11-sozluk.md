# Phase 11 — Sözlük and knowledge links

> **What you will understand after this lesson:** why Turkish casing breaks
> naive normalisation, how a collaborative dictionary stores entries, what a
> novice moderation queue is for, and how to enrich a page with a third-party
> API without making the page depend on it.

---

## 1. One topic, many spellings

Users type `İstanbul`, `istanbul`, `ISTANBUL`. They mean one topic. But Turkish
has two i's:

| Input | Turkish lowercase | English lowercase   |
| ----- | ----------------- | ------------------- |
| `İ`   | `i`               | `i` + combining dot |
| `I`   | `ı`               | `i`                 |
| `i`   | `i`               | `i`                 |
| `ı`   | `ı`               | `ı`                 |

`ırmak` (river) and `irmak` (a name) must stay different. A plain
`toLowerCase("tr")` turns `ISTANBUL` into `ıstanbul`, which does not match.
netmekan lowercases with `en-US`, strips the combining dot and keeps `ı`:

```text
İstanbul → i̇stanbul → istanbul
ISTANBUL → istanbul → istanbul
ırmak    → ırmak
irmak    → irmak
```

This is why the normaliser has tests. Text normalisation is a product rule, not
a one-line utility.

---

## 2. Data model

```mermaid
erDiagram
    users ||--o{ sozluk_entries : writes
    sozluk_topics ||--o{ sozluk_entries : contains
    sozluk_entries ||--o{ sozluk_favorites : receives
    sozluk_topics ||--o{ sozluk_topic_follows : followed
```

- `sozluk_topics.title_normalized` is unique. Creating an existing topic returns
  `409` instead of a duplicate.
- Entries are numbered per topic (`entry_number`), so `#12` is stable within a
  topic even if other entries are deleted.
- Deleting is soft (`deleted_at`) and decrements the topic count. Favourites stay
  in the table for audit but the entry is hidden.
- Following a topic is a join table; it powers the “Takip” list and later
  notifications.

---

## 3. Cross-references without allowing HTML

Sözlük users write `(bkz: başlık)` and `(ara: terim)`. The server rewrites those
into Markdown links **before** the shared renderer:

```text
(bkz: Türkiye) → [bkz: Türkiye](/sozluk/b/t%C3%BCrkiye)
```

The result still goes through `sanitize-html` with the site-wide allow-list, so
`<script>` and `javascript:` URLs are removed. Never build a second renderer
with weaker rules just because “it is only a dictionary”.

---

## 4. The novice queue

A new account can write, but its first entries at TL0 are marked `is_novice`.
Visibility:

| Viewer    | Sees novice entries? |
| --------- | -------------------- |
| Anonymous | no                   |
| Author    | own only             |
| TL3+      | yes                  |
| Moderator | yes, and can approve |

This teaches the core moderation pattern: **the author must always see their own
content**, otherwise the UI looks broken; everyone else sees a queue. It also
means counts can differ by viewer, which is a deliberate privacy decision.

The implementation uses trust level, not a favourite threshold yet. That is a
documented simplification.

---

## 5. Lists are queries, not tables

“Gündem”, “Bugün” and “Debe” are different `WHERE` clauses:

- Gündem: topics with an entry in the last 24 hours, newest first.
- Bugün: topics with an entry since midnight in Europe/Istanbul.
- Debe: entries from yesterday, ordered by favourites, then their topics.
- Rastgele: a random offset over the topic count.

Computing Debe on demand from a **fixed day window** makes it reproducible: the
same date produces the same list regardless of when it is requested. A nightly
snapshot table becomes worthwhile only when the query gets expensive.

Timezone note: Turkey has used UTC+3 year-round since 2016, so the day math uses
a fixed offset. A country with DST would need a real timezone library.

---

## 6. The knowledge panel

```mermaid
sequenceDiagram
    participant Browser
    participant API
    participant Cache as knowledge_cache
    participant Wiki as tr.wikipedia.org
    Browser->>API: GET /knowledge/panel?title=istanbul
    API->>Cache: lookup wiki:tr:istanbul
    alt fresh
        Cache-->>API: summary
    else miss
        API->>Wiki: REST summary
        Wiki-->>API: extract + thumbnail + URL
        API->>Cache: store 24 h
    end
    API-->>Browser: panel
```

Rules that keep this safe and cheap:

- server-side only, through `SafeHttpClient`;
- 4-second timeout and a size cap;
- 24-hour cache, 1-hour negative cache;
- failure returns `null`; the page still renders;
- every summary links to Wikipedia and shows **CC BY-SA 4.0**;
- thumbnails are hot-linked from `upload.wikimedia.org` (allowed by CSP).

### Urban Dictionary: deliberately off

The spec marks Urban Dictionary as ⚖️. Its endpoint is unofficial and has no
documented terms. Calling it would be a legal/policy decision, so netmekan only
shows a warning and an outbound search link. No response body from that site is
parsed or stored. The owner can decide to enable an adapter later; the page
already has a place for it.

---

## 7. What we built

- Topics, entries, favourites, follows and knowledge cache migrations.
- Turkish-aware normalisation with unit tests; `(bkz:)`/`(ara:)` rendering.
- Public list/detail/autocomplete endpoints; write/edit/delete/favourite/follow.
- Novice visibility and moderator approval.
- Wikipedia summary cache and panel; Urban link-only.
- `/sozluk` with search suggestions and list tabs; `/sozluk/b/[slug]` with
  entries, sorting, pagination, composer, favourite, follow and info panel.
- Seeded topics.
- Integration test for title folding, duplicate rejection, novice visibility,
  favourite counts and autocomplete.

**Deferred:** title merge/redirect, entry revision history, entry reactions
beyond favourites, “Tarihte bugün”, author stats, wiki inline hover cards,
Urban adapter, full-text entry search.

---

## 8. Check yourself

- Why does `toLowerCase("tr")` fail the Istanbul acceptance test?
- Why must the author see their own novice entry?
- What makes Debe reproducible for a fixed date?
- What happens on the topic page when Wikipedia times out?
- Why is the Wikipedia summary cache in Postgres rather than only in Valkey?
- What legal question does Urban Dictionary raise?
