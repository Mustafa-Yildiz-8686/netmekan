# Phase 4 — The forum, Markdown and search

> **What you will understand after this lesson:** how relational data is shaped
> for a forum, what a query plan tells you, why counters and posts need
> transactions, how PostgreSQL full-text search works, and why Markdown must be
> sanitised on the server.

The forum is the first module where users create **long-lived content** that
other people read, quote, search and moderate. The database stops being a small
identity store and becomes the product. This is also where the project starts to
feel like a real system: more tables, more queries, more failure modes.

---

## 1. The data model in one picture

```mermaid
erDiagram
    CATEGORY ||--o{ BOARD : contains
    BOARD ||--o{ THREAD : hosts
    THREAD ||--o{ POST : has
    THREAD ||--o{ THREAD_TAG : tagged
    TAG ||--o{ THREAD_TAG : labels
    THREAD ||--o| POLL : may_have
    POLL ||--o{ POLL_OPTION : offers
    POLL ||--o{ POLL_VOTE : receives
    USER ||--o{ THREAD : authors
    USER ||--o{ POST : writes
    POST ||--o{ POST_REVISION : history
    POST ||--o{ REACTION : receives
    USER ||--o{ BOOKMARK : saves
    USER ||--o{ READ_STATE : tracks
```

A **category** groups boards (Technology, Life, International). A **board** is a
forum (Software, Books). A **thread** is a topic with a title; its first post is
post #1. Replies are posts #2, #3… The thread stores `post_count`,
`reply_count`, `last_post_at` and `last_post_id` so the board list does not need
to aggregate posts on every page load.

That is **denormalisation**: the same fact (number of posts) exists in two
places. It makes reads fast and writes responsible for keeping both sides
consistent — which is why thread creation and replies run in transactions.

---

## 2. Transactions: all or nothing

Creating a thread touches several rows:

```mermaid
sequenceDiagram
    participant API
    participant DB
    API->>DB: BEGIN
    API->>DB: INSERT thread
    API->>DB: INSERT post #1
    API->>DB: INSERT poll + options (optional)
    API->>DB: UPDATE thread last_post_id
    API->>DB: UPDATE board counters
    API->>DB: UPSERT read_state
    API->>DB: INSERT audit_log
    API->>DB: COMMIT
```

If the process dies after inserting the thread but before the post, the forum
would contain an empty thread. A transaction guarantees that either all rows
exist or none do. PostgreSQL's default isolation is **Read Committed**; it is
enough here because the writes are independent inserts plus counter increments.
Counter increments use `UPDATE … SET post_count = post_count + 1`, which takes a
row lock and serialises concurrent replies on the same board.

Post numbering (`post_number`) is assigned from `thread.postCount + 1` inside the
transaction. Two simultaneous replies could compute the same number; the unique
constraint `(thread_id, post_number)` rejects the loser, and the client can
retry. A production refinement is `SELECT … FOR UPDATE` on the thread row or a
sequence per thread, at the cost of more contention.

---

## 3. Indexes and query plans

An index is a sorted data structure (usually a B-tree) that lets the database
find rows without scanning the table. The cost is write time and disk space.

The forum has several access patterns:

| Query                       | Index                                                         |
| --------------------------- | ------------------------------------------------------------- |
| Board page: latest threads  | `(board_id, is_pinned, last_post_at)`                         |
| Thread page: posts in order | `(thread_id, created_at)` + unique `(thread_id, post_number)` |
| Author's posts              | `(author_id)`                                                 |
| Search                      | GIN on `search_vector`                                        |
| Title autocomplete/fuzzy    | GIN trigram on `title`                                        |

### Reading `EXPLAIN ANALYZE`

Run:

```sql
EXPLAIN (ANALYZE, BUFFERS)
SELECT p.id
FROM posts p
WHERE p.search_vector @@ websearch_to_tsquery('tr_unaccent', 'istanbul')
ORDER BY ts_rank_cd(p.search_vector, websearch_to_tsquery('tr_unaccent', 'istanbul')) DESC
LIMIT 20;
```

On a small test set (200 threads, 4 000 posts) the plan looked like this:

```text
Limit  (cost=295.61..295.66 rows=20) (actual time=102.392..102.484 rows=20)
  ->  Sort  (cost=295.61..295.67 rows=24)
        Sort Key: ts_rank_cd(search_vector, '''istanbul'''::tsquery) DESC
        ->  Seq Scan on posts p  (cost=0.00..295.06 rows=24)
              Filter: (search_vector @@ '''istanbul'''::tsquery)
              Rows Removed by Filter: 6
```

A **sequential scan** is not automatically bad. Here every one of the 4 000
posts contained the word "istanbul", so the filter removed only 6 rows: reading
the table was cheaper than walking the GIN index and then fetching most rows.
With selective terms and 200 000 posts the planner will prefer the GIN index.
The lesson: measure with realistic data, and read the plan rather than guessing
from the SQL.

`cost` is an abstract unit; `actual time` is milliseconds per loop. `rows` is an
estimate; compare it with actual rows to spot stale statistics (`ANALYZE`).
`Buffers: shared hit` means the page was already in memory; `read` means disk.

---

## 4. Full-text search in PostgreSQL

A `tsvector` is a sorted list of lexemes with positions. `to_tsvector` turns text
into that form; `to_tsquery` turns a query into lexemes; `@@` asks whether a
document matches.

netmekan creates a custom configuration:

```sql
CREATE TEXT SEARCH CONFIGURATION tr_unaccent (COPY = turkish);
ALTER TEXT SEARCH CONFIGURATION tr_unaccent
  ALTER MAPPING FOR word, asciiword, hword, hword_part, asciihword, hword_asciipart
  WITH unaccent, turkish_stem;
```

- **unaccent** folds `ç/ğ/ı/ö/ş/ü` so `cagri` finds `çağrı`.
- **turkish_stem** reduces `kitaplar` to `kitap`, so plural searches work.
- The configuration is used in generated columns:

```sql
ALTER TABLE posts
  ADD COLUMN search_vector tsvector
  GENERATED ALWAYS AS (
    setweight(to_tsvector('tr_unaccent', coalesce(plain_text, '')), 'B')
  ) STORED;
```

A generated column is computed by PostgreSQL on insert/update; it cannot drift
because the application never writes it. The GIN index makes `@@` fast.

`websearch_to_tsquery` accepts user-style input (`"exact phrase"`, `-exclude`,
`OR`) without throwing on quotes or operators. That is also an injection
defence: the query is data, never SQL text.

`ts_headline` builds a snippet with `<mark>` around matches. It does **not**
escape the rest of the text, so netmekan escapes everything and re-allows only
the two mark tags. Never put raw `ts_headline` output into `innerHTML`.

For English content we still use the Turkish configuration in this phase. That
is a known trade-off; language-aware per-row configurations are a later tuning
step.

---

## 5. Markdown and XSS

Markdown is a convenience syntax that becomes HTML. The dangerous part is that
HTML can contain scripts, event handlers, iframes and `javascript:` URLs. The
pipeline is therefore:

```mermaid
flowchart LR
    A[User Markdown] --> B[markdown-it<br/>html:false]
    B --> C[sanitize-html<br/>allow-list]
    C --> D[bodyHtml stored]
    D --> E[Browser innerHTML]
```

Rules that matter:

1. **Raw HTML is off.** `<script>` typed by a user is escaped text, not a tag.
2. **Allow-list, not deny-list.** Only known-safe tags (`p`, `strong`, `a`,
   `code`, `pre`, `table`, …) and attributes (`href`, `src`, `alt`) survive.
3. **URL schemes.** Only `http`, `https` and `mailto` are allowed; protocol
   relative `//evil` and `javascript:` are rejected.
4. **Links** get `rel="nofollow noopener noreferrer"`; external links open in a
   new tab.
5. **Images** may only point at `/api/v1/media/...`. External images are
   tracking pixels and privacy leaks, so they are removed.
6. **Code highlighting** emits escaped HTML from the highlighter; it is still
   passed through the sanitiser.

The package has a corpus of malicious inputs (script tags, `onerror`, SVG,
`<math>`, iframes, data URIs, protocol-relative links). Each test asserts the
output has no dangerous tag or attribute. **Test the output, not the intent.**

Storing sanitised HTML makes reads fast but means every edit must re-render. If
you ever bypass the pipeline, add a test that fails loudly.

---

## 6. Pagination and counters

Forum pages use **page numbers** (`?page=3`, 20 posts each) because users and
search engines expect them and because thread length is bounded in practice.
Search uses an **offset cursor** for now. Member/search lists use keyset
cursors: `WHERE (created_at, id) < (last_created, last_id)` which stays fast at
deep pages.

`OFFSET 100000` makes PostgreSQL read and discard 100 000 rows. Keyset
pagination does not. The trade-off is that you cannot jump to page 500; that is
usually fine for search.

Counters (`post_count`, `reply_count`, `reaction_count`) are denormalised. They
must be updated in the same transaction as the row they count. If a bug drifts
them, a reconciliation query can rebuild:

```sql
UPDATE threads t
SET post_count = (SELECT count(*) FROM posts p WHERE p.thread_id = t.id AND p.deleted_at IS NULL),
    reply_count = (SELECT count(*) FROM posts p WHERE p.thread_id = t.id AND p.deleted_at IS NULL AND p.post_number > 1);
```

---

## 7. Moderation hooks and held content

Phase 4 does not build the full moderation queue, but it puts the flag in the
data model: `is_held` on threads and posts. A TL0 user's first post containing a
link or image is stored but excluded from lists and only visible to its author
and moderators. Phase 6 adds report queues, sanctions and approval UI.

Soft deletion (`deleted_at`) keeps the row so quotes can render
"[silinmiş mesaj]" instead of a broken reference. Deleting post #1 soft-deletes
the thread. Moderation actions are audited.

---

## 8. Caching and the home feed

The home page asks the API for the latest threads. At low traffic this is one
indexed query. At high traffic the next step is a short-TTL Valkey cache
(`forum:latest:{locale}`, 60 s) invalidated on thread creation/reply. The plan
also calls for a trending score `score / (age_hours + 2)^1.5` recomputed every
5 minutes. Phase 4 computes ordering from `last_post_at` and replies; the
trending job is a later optimisation, not a correctness requirement.

Cache rules of thumb:

- Cache **public, slow-changing** data.
- Never cache per-user state in a shared key.
- Include the locale in the key.
- Invalidate on write or accept a short staleness window.
- Measure hit rate; a cache with a 20% hit rate adds complexity for little gain.

---

## 9. Operating the forum

```bash
# Board counters vs actual rows
docker exec netmekan-postgres psql -U netmekan -d netmekan -c "
  select b.slug, b.thread_count, count(t.id) as actual_threads
  from boards b left join threads t on t.board_id=b.id and t.deleted_at is null
  group by b.id order by b.slug;"

# Search vector sanity
docker exec netmekan-postgres psql -U netmekan -d netmekan -c "
  select title, search_vector from threads order by created_at desc limit 3;"

# Load test (200 threads × 20 posts is quick; 10k × 20 is the plan scale)
LOAD_THREADS=200 LOAD_POSTS_PER_THREAD=20 pnpm --filter @netmekan/db seed:load
LOAD_CLEAN=1 pnpm --filter @netmekan/db seed:load
```

Common failures:

| Symptom               | Likely cause                                                         |
| --------------------- | -------------------------------------------------------------------- |
| New thread 403        | Member role lacks `post:create`, or permission cache is stale        |
| Post 409/500          | Concurrent post number collision; retry                              |
| Search finds nothing  | Query is a partial word (`ko` vs `konu`) or language config mismatch |
| Counters wrong        | A failed transaction or a manual delete; run reconciliation          |
| Held thread invisible | Expected: TL0 link/image posts wait for moderation                   |

---

## 10. Project Manager corner

### Acceptance criteria that catch real bugs

- "A TL0 user's first post containing a link is stored as held and does not
  appear in the board list."
- "Quoting a deleted post shows a deleted-post placeholder."
- "Editing after five minutes creates a revision visible in history."
- "Reaction by the same user twice does not double the count."
- "`İSTANBUL`, `istanbul` and `Istanbul` find the same content."
- "Search with `'); DROP TABLE` returns an empty result, not an error."
- "Thread page with 20 posts returns in under 80 ms warm."

### Questions for review

1. What is the single source of truth for a post's body, and when is HTML
   re-rendered?
2. Which counters are denormalised, and how are they repaired?
3. What happens to a thread when its first post is deleted?
4. Can a user edit someone else's post? Where is that checked?
5. How are search headlines escaped?
6. What is the page size, and what happens at page 10 000?
7. Which queries have an index, and which are allowed to scan?

### Risks

| Risk                    | Mitigation                                              |
| ----------------------- | ------------------------------------------------------- |
| Stored XSS              | Allow-list sanitiser + XSS corpus tests                 |
| SQL injection in search | `websearch_to_tsquery`, parameterised queries           |
| Counter drift           | Transactions + reconciliation query                     |
| Spam threads            | Rate limits, held links for TL0, Phase 6 queue          |
| Slow search             | GIN indexes, realistic load test, later external engine |
| Accidental data loss    | Soft delete, revisions, backups (Phase 8)               |

---

## 11. What we built and deferred

**Built:** forum schema, seed board map and welcome thread, Markdown package with
mentions/emoji/GFM/highlighting and XSS tests, board/thread/post APIs, polls,
reactions, bookmarks, subscriptions, read state, basic moderation actions,
Turkish full-text search with headlines, home latest feed, forum UI with
composer/preview, search page, JSON-LD and canonical metadata, E2E thread/reply
flow, load-test script.

**Deferred:** drafts autosave UI, structured quotes/oneboxes/wiki links, Shiki,
top-post summaries, thread merge/split/slow mode, realtime banners (Phase 5),
notification fan-out (Phase 5), moderation queue (Phase 6), saved searches
(Phase 7), trending cache job.

**The trade-off:** a forum is a set of denormalised read models over a
normalised write model. Every counter buys a faster page and costs a consistency
rule. The PM question is not "is there a counter?" but "what repairs it when it
is wrong?"

---

## 12. Hands-on experiments

1. **Post a thread** in `/tr/forum/b/yazilim` with bold text, a mention, a code
   block and a poll. Inspect the stored `body_md` and `body_html` in `psql`.
2. **Try XSS:** post `<script>alert(1)</script>` and
   `[x](javascript:alert(1))`. View source; both must be inert.
3. **Edit a post** after five minutes (or update `created_at` in SQL) and check
   `post_revisions`.
4. **Run EXPLAIN** on the board page and thread page. Find the index names in
   the plan.
5. **Search Turkish:** create a thread titled "İstanbul kitapları", search
   `istanbul`, `İSTANBUL`, `cagri`/`çağrı` variants.
6. **Delete a reply** that another post quotes; the quote should show the
   placeholder.
7. **Load test:** run the seed-load script with 200×20, then 2 000×20, and
   compare search timing. Clean up afterwards.
8. **Counter drift:** manually delete a post with SQL, then run the
   reconciliation query and compare board counts.

---

## 13. Check yourself

- Why is post creation a transaction rather than three independent inserts?
- What does a sequential scan on a small table tell you, and when should you
  worry?
- Why does `websearch_to_tsquery` make SQL injection harder than string
  concatenation?
- What is the difference between `tsvector`, `tsquery` and `ts_headline`?
- Why store both Markdown and HTML? What must happen on edit?
- Why is `OFFSET` bad at deep pages, and what replaces it?
- Where is the line between Phase 4 moderation and the Phase 6 queue?
