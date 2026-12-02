# Feature 09: Sözlük module and knowledge links (Wikipedia, Urban Dictionary)

**Phase:** 11. **Depends on:** 03 (markdown, reactions), 05.

## Concept

A collaborative "dictionary" in the tradition of Ekşi Sözlük (founded 1999): anyone (verified) can open a **başlık** (topic, lowercase, any phrase: a word, a person, an event, a feeling) and write **entries** (definitions, opinions, jokes, information) under it. Entries are short-to-medium texts, chronological, numbered, and cross-linked with `(bkz: …)`. It's an original implementation; no copying of Ekşi's branding, design or content.

## Topics (başlık)

- Title rules: lowercase (Turkish-aware), 1–80 chars, normalised (trim, collapse spaces, NFC); unique by `title_normalized`; typo-merge by moderators (redirect old title to new).
- Topic page: title, entries (10 per page, numbered, oldest first by default; options: newest, today's, best "şükela" mode = top by favorites), entry count, "follow topic", "write entry" box at bottom, **knowledge side panel** (see below).
- Topic lists (left column on sözlük pages): **Gündem** (trending: entries in last 24 h weighted), **Bugün** (topics with entries today), **Debe** ("dünün en beğenilen entry'leri": computed daily at 00:05 Europe/Istanbul from favorites + reactions, top 50), **Rastgele** (random), **Takip** (followed topics/authors), **Çaylak** (novice queue, see below), **Tarihte bugün** (entries from this day in previous years).

## Entries

- Markdown subset + sözlük syntax: `(bkz: başlık)` → link to topic, `(ara: terim)` → search link, `` `başlık` `` "hede" inline topic link, `--- spoiler ---` blocks, `#123456` link to entry by id, `@kullanıcı` mention.
- Entry footer: date/time (and edit time), author (nick), favorite ⭐ count, reactions (Şükela 👍, Faydalı 💡, Komik 😂), share, report, "mesaj at" (DM author).
- Edit by author any time (history kept); delete by author (soft) or moderators.
- **Novice ("çaylak") system** (opt-in setting by admin): new accounts' first N entries (e.g., 10) are visible only in the çaylak queue until reviewed by TL3+/moderators or until the author reaches TL1 with ≥ X favorites. Teaches moderation queues and trust bootstrapping.
- Writer stats on profile: entry count, favorites received, most-favorited entries, first entry date.

## Knowledge side panel (topic page) and inline links

```
┌ Bilgi kutusu / Info ──────────────────┐
│ 📖 Vikipedi (tr) / Wikipedia (en)     │
│  [thumbnail] summary (2–3 sentences)… │
│  → Vikipedi'de oku   (CC BY-SA 4.0)   │
│ 🏙 Urban Dictionary (en slang)        │
│  ⚠ may contain offensive content [▼]  │
│  definition #1 (thumbs up count)…     │
│  → urbandictionary.com'da oku         │
│ 🎬 Related title (TMDB), 📚 Course…   │
└───────────────────────────────────────┘
```

### Wikipedia (Wikimedia REST API)
- Endpoints: page summary (`/api/rest_v1/page/summary/{title}` on `tr.wikipedia.org` / `en.wikipedia.org`), search (`/w/rest.php/v1/search/title?q=`), and language links for tr↔en.
- Lookup strategy: exact title in topic language → search top hit with high similarity → other language → none. Disambiguation pages shown as "Birden fazla anlam" with links.
- **Etiquette:** descriptive `User-Agent` (`netmekan/1.0 (https://<domain>/bot; contact)`), server-side only, cache results 24 h in `knowledge_cache` + Valkey, honour 429 `Retry-After`, global concurrency limit; attribute with link and licence (CC BY-SA 4.0); thumbnails from `upload.wikimedia.org` (allowed in CSP) or proxied.
- Also used by `[[wiki:term]]` links in forum posts and entries (hover card) and by cinema/people pages (biography fallback).

### Urban Dictionary
- **Unofficial, undocumented** endpoint (`https://api.urbandictionary.com/v0/define?term=`), used by many community libraries but **may change or disappear** and has no official terms for API use. Therefore: feature flag `knowledge.urban` (default **on** for English-looking terms, off if it fails), server-side only, cache 7 days, at most top 2 definitions, collapsed with an "offensive content possible" warning, text shown as plain text (escaped; strip their `[bracket]` link syntax), clear link back to the source. If the owner prefers zero risk, keep it off and show only a "search on Urban Dictionary" link. ⚖️
- Adapter returns `null` on any failure; the panel hides the section.

## Search

Topic title autocomplete (trigram, `unaccent`, Turkish folding) in the sözlük search bar: typing jumps to existing topic or offers "bu başlığı aç / create topic". Entry full-text search with filters (author, date range, topic, min favorites).

## API

`GET /sozluk/topics?list=gundem|bugun|debe|random|takip|caylak`, `GET /sozluk/topics/:publicId?page=&sort=`, `POST /sozluk/topics` `{title, firstEntry}`, `POST /sozluk/topics/:id/entries`, `PATCH /sozluk/entries/:id`, `DELETE /sozluk/entries/:id`, `POST /sozluk/entries/:id/favorite`, `GET /sozluk/autocomplete?q=`, `GET /knowledge/wikipedia?term=&lang=`, `GET /knowledge/urban?term=`, `GET /knowledge/panel?topicId=`.

## Acceptance criteria

- `İstanbul`, `istanbul` and `ISTANBUL` resolve to the same topic `istanbul`; `ırmak` and `irmak` remain distinct topics but appear in each other's suggestions.
- Debe for a given date is stable and reproducible (job idempotent).
- If Wikipedia is down, topic pages render without the panel and without errors; after recovery, cached data is used.
- Urban Dictionary content is escaped (test with HTML in definition) and collapsed by default.
