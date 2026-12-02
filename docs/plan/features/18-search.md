# Feature 18: Search and filtering

**Phase:** 4 (forum search v1), extended in each module's phase, global search polish in Phase 7. **Depends on:** 03.

## Goals
- One global search box (`/` shortcut, Ctrl/Cmd-K command palette) that finds threads, posts, sözlük topics/entries, users, news, titles (cinema), listings, courses, events, groups.
- Per-module search pages with rich filters.
- Correct Turkish behaviour: `ı/i/İ/I` folding, diacritics-insensitive fallback (`cagri` finds `çağrı`), stemming via PostgreSQL `turkish` text search config; English via `english` config.

## Implementation (PostgreSQL, D11)
- Each searchable table has `search_vector tsvector` maintained by a **generated column** or trigger: `setweight(to_tsvector(cfg, title), 'A') || setweight(to_tsvector(cfg, body_plain), 'B')`, `cfg` from row `lang` (`turkish`/`english`/`simple`).
- GIN index on `search_vector`; **trigram** GIN index (`pg_trgm`) on titles/usernames for fuzzy/autocomplete; `unaccent` for accent-insensitive matching via a custom text-search configuration (`turkish_unaccent`).
- Query parsing: `websearch_to_tsquery` (supports `"phrases"`, `-exclude`, `OR`), plus prefix matching for autocomplete.
- Ranking: `ts_rank_cd` × recency decay × engagement (likes/replies) × type boost; tuneable weights in config.
- Highlighting: `ts_headline` on the server for snippets (with sanitised `<mark>`).
- Permissions: results filtered by visibility (private boards, groups, deleted content, blocked users, dating excluded entirely).
- `SearchProvider` interface (`index`, `remove`, `query`) so Meilisearch/OpenSearch can be swapped in (Phase 22 option) by subscribing to the same domain events.

## Filters (examples)
| Module | Filters |
|---|---|
| Forum | board, category, author, tag, date range, has:image, has:poll, in:title, status, min replies, sort (relevance/newest/oldest/most replies/most liked) |
| Sözlük | topic vs entry, author, date range, min favorites |
| Users | trust level, joined range, active recently, has avatar |
| News | source, category, language, date |
| Cinema | movie/tv, genre, year range, min rating, provider available in TR |
| Market | category, kind, price range, city, condition, has photo |
| Learn | provider, language, level, topic, free/paid |
| Events | kind, city, date range, group |

- Filter state lives in the URL query string (shareable, back-button friendly).
- **Saved searches** (market, forum) with optional notifications (worker runs saved searches periodically against new content).
- Zero-result queries logged (anonymised) for admin insights.
- Search result pages are `noindex`.

## Performance targets
p95 < 150 ms for typical queries on 1M posts on the production VPS (verify with seeded data + k6 in Phase 7); `EXPLAIN ANALYZE` of key queries documented in the search lesson.

## API
`GET /search?q=&type=&…filters&cursor=`, `GET /search/suggest?q=` (autocomplete across topics, users, boards, titles), `CRUD /me/saved-searches`.

## Acceptance criteria
- `İSTANBUL`, `istanbul`, `Istanbul` all find "İstanbul" content; `kitaplar` matches `kitap` (stemming).
- Content in a private board never appears for non-members (test).
- Injection-like input (`'); DROP TABLE`, `:*`, `&|!`) returns safe results without errors.
