# 0008: Forum core, Markdown, polls and search

Status: accepted
Date: 2026-12-03

## Context

Phase 4 is the community's core: categories, boards, threads, posts, reactions,
bookmarks, subscriptions, read state, polls and search. The plan requires a
sanitised Markdown flavour, PostgreSQL full-text search (D11), cursor-friendly
lists, JSON-LD, and moderation hooks that Phase 6 will expand. This ADR records
the implementation choices and the deliberate Phase 4 boundaries.

## Options considered

1. **Markdown renderer.** `markdown-it` + `sanitize-html` versus the unified
   (`remark`/`rehype`) pipeline. Both are safe when configured with raw HTML
   disabled and a strict allow-list. `markdown-it` is smaller, synchronous and
   easy to wrap as a pure function; highlighting and mention rules are simple
   plugins. Chosen. `rehype-sanitize` would have been equally defensible.
2. **Highlighting.** Shiki (plan) is beautiful but asynchronous and adds a
   sizeable WASM/theme payload. `highlight.js` runs synchronously in the same
   render and is adequate for Phase 4. Shiki can replace it later behind the
   same `renderMarkdown` function.
3. **Store Markdown or HTML?** Re-render on every read (simple storage, more CPU)
   versus store both `body_md` and sanitised `body_html` (fast reads, must
   re-render on edit). We store both; the renderer is deterministic and edits
   are rare. Raw HTML is never trusted; only the output of the sanitiser is sent
   to the browser.
4. **Search.** PostgreSQL full-text with a custom `tr_unaccent` configuration
   and generated `tsvector` columns, versus `ILIKE` (slow, no ranking) or an
   external engine (Meilisearch, Phase 22). Chosen as D11 says. Generated
   columns keep the vector in sync without triggers.
5. **Thread body.** Duplicate the first post body on `threads` versus keep only
   `posts`. We keep the first post in `posts` and store an excerpt on the
   thread; one source of truth for edits.
6. **Visibility of held content.** A boolean `is_held` on threads/posts, shown
   only to the author and moderators, versus a separate moderation table. The
   boolean is enough for Phase 4; Phase 6 adds reports and a queue.
7. **Reactions.** A generic `reactions` table keyed by `(user, target_type,
target_id)` versus per-module tables. Generic is compact and covers posts and
   threads now, with room for later targets.
8. **Pagination.** Page numbers for threads/posts (SEO and forum expectations)
   and offset cursors for search. Member/search cursors avoid deep-page costs;
   forum pages are bounded and canonicalised.

## Decision

- **Schema:** `categories`, `boards`, `threads`, `posts`, `post_revisions`,
  `tags`, `thread_tags`, `reactions`, `bookmarks`, `subscriptions`,
  `read_states`, `drafts`, `polls`, `poll_options`, `poll_votes`.
- **Markdown package:** `@netmekan/markdown` exposes `renderMarkdown`,
  `markdownToPlainText`, `excerptFromMarkdown`, `extractMentions`. Raw HTML is
  disabled; the sanitiser allows a small tag list, safe links with
  `rel="nofollow noopener noreferrer"`, mentions, GFM tables/task lists and code
  highlighting. Images may only point at our `/api/v1/media/...` route, which
  prevents external tracking pixels.
- **Posting:** creating a thread writes the thread and post #1 atomically,
  updates board counters and the author's read state, and stores a poll if
  supplied. TL0 posts containing links/images are `is_held` and excluded from
  lists until a moderator approves (Phase 6 UI; the data flag exists now).
- **Editing:** edits within 5 minutes do not create a revision; later edits copy
  the previous body into `post_revisions`.
- **Deletion:** soft delete; a deleted reply renders a placeholder so quotes do
  not vanish; deleting post #1 soft-deletes the thread.
- **Reactions/bookmarks/subscriptions/read state:** idempotent upserts; reaction
  removal is a separate DELETE. Reaction counts are denormalised on posts.
- **Polls:** single or multiple choice, optional close date, optional anonymous
  flag; single-choice voting replaces the previous vote and decrements counts.
- **Search:** generated `threads.search_vector` (title A + excerpt B) and
  `posts.search_vector` (plain text B) using `to_tsvector('tr_unaccent', …)`,
  GIN indexes, `websearch_to_tsquery`, `ts_rank_cd` and `ts_headline`. Headlines
  are escaped and only `<mark>` is re-allowed. Thread titles also get a trigram
  index. Sort by relevance or newest; filters for board and author; cursor is an
  offset for now.
- **UI:** `/forum` categories/boards, `/forum/b/:slug` thread list with sort and
  pagination, `/forum/t/:publicId` posts + poll + reactions + reply + moderation
  controls, `/forum/new` composer with preview/tags/poll, `/search` with
  threads/posts/users tabs, latest threads on the home page. Thread pages are
  server-rendered with canonical metadata and `DiscussionForumPosting` JSON-LD.
- **Moderation (Phase 4 subset):** lock/unlock, pin/unpin, feature/unfeature and
  delete through one endpoint, restricted to moderator/admin/owner roles and
  audited.

## Consequences

Easier: one sanitised rendering path for every future Markdown surface (chat,
Sözlük, articles); search stays inside PostgreSQL and is transactionally
consistent with content; reactions and read state are generic; the forum gives
Phase 5 a source of notification events. Harder: storing HTML means edits must
re-render; typed search across Turkish/English needs tuning (we use Turkish
stemming for both for now); counter updates and post numbering are in the write
path and need the transaction; deep search pages use offsets. Watch: board/post
counter drift (add a reconciliation job), held-content approval UX, and search
quality for English content.

**Deferred:** drafts autosave UI, structured BBCode quotes, oneboxes, wiki
links, syntax-highlight theme switching, Shiki, top-of-thread summary, "best of"
filter, thread merge/split, slow mode, realtime new-reply banner (Phase 5),
notification fan-out (Phase 5), full moderation queue (Phase 6), and saved
searches (Phase 7).

## Learning note

The forum is a good example of **boundaries**: the browser sends Markdown, the
server renders and sanitises it once, the database stores both forms, and the
browser only ever receives HTML produced by our allow-list. Search is the same
idea with a different input: a user query is parsed by PostgreSQL's
`websearch_to_tsquery`, never concatenated into SQL. Every feature here is
untrusted input crossing a boundary where the server decides what is safe.
