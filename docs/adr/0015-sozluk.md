# 0015: Sözlük topics, entries and knowledge lookups

Status: accepted
Date: 2026-12-08

## Context

Phase 11 adds a collaborative dictionary: user-created topics and chronological
entries, cross-references, favourites, a novice review queue and an optional
knowledge panel backed by Wikipedia. Titles and search must behave correctly in
Turkish, where casing is not one-to-one.

## Decision

- **Title normalisation:** NFC, collapse whitespace, lowercase with the en-US
  locale and strip the combining dot. This maps `İstanbul`, `istanbul` and
  `ISTANBUL` to `istanbul` while keeping `ırmak` and `irmak` distinct — the
  acceptance criterion that a simple `toLowerCase("tr")` fails.
- **Data:** `sozluk_topics` (unique `title_normalized`), `sozluk_entries`
  (per-topic entry numbers, sanitised HTML, favourite counter, novice flag,
  soft delete), `sozluk_favorites`, `sozluk_topic_follows`, `knowledge_cache`.
- **Syntax:** before the shared Markdown sanitiser, `(bkz: başlık)` becomes a
  link to `/sozluk/b/<normalised>` and `(ara: terim)` a search link. The HTML
  still passes through the same allow-list; scripts never survive.
- **Novice queue:** entries from TL0 authors are `is_novice=true` and visible
  only to their author, TL3+ users and moderators. TL3+/moderators can approve.
  This is a trust-bootstrapping tool, not a shadow ban: the author always sees
  their own entry.
- **Lists:** gündem (last 24 h), bugün (today in Europe/Istanbul), debe
  (yesterday's top-favourited, deterministic window), random, takip, çaylak.
  Debe is computed on demand from a fixed day window; the scheduled snapshot
  job is a later optimisation.
- **Knowledge:** only the Wikimedia REST summary endpoint is called. Requests go
  through `SafeHttpClient`, cache for 24 h in `knowledge_cache` (negative results
  for 1 h), and link back with the CC BY-SA 4.0 attribution. Urban Dictionary is
  **not called**: the spec marks its unofficial API as a legal/policy choice, so
  the panel shows a warning and an outbound search link only. The owner can
  enable an adapter later.
- **Moderation:** word filters and `assertCanPost` run on every write; entries
  are rate limited (10 per hour).

## Consequences

Easier: one canonical topic per spelling; safe cross-links; knowledge outages
degrade to no panel. Harder: title editing/merging is not implemented yet;
entries keep only `edited_at`, not full revision history; the novice rule uses a
simple TL0 threshold rather than the planned favourites-based promotion.
Urban Dictionary content never reaches the server, which removes a legal and
XSS surface at the cost of a less rich panel.
