# Feature 08: News (RSS aggregation, comments, staff articles) and newsletter

**Phase:** 10. **Depends on:** 03 (comments reuse forum patterns), 04, 05.

## News aggregation (RSS/Atom)

- **Sources** managed by admins: name, feed URL, site URL, language, category (Gündem, Teknoloji, Bilim, Spor, Ekonomi, Kültür-Sanat, Oyun, Dünya), fetch interval (default 15–30 min), active flag. Seed with ~20–40 reputable Turkish and English sources that publish public RSS (implementer proposes the list; owner approves; prefer outlets with clear feed terms). Respect each publisher's terms; store **only** headline, short summary (≤ 500 chars, plain text, from the feed's own description), link, publication time, and image URL. **Never** scrape or republish full articles (copyright ⚖️).
- **Fetcher** (worker, `feeds` queue): conditional GET (ETag/Last-Modified), SafeHttpClient, per-host politeness (max 1 req/2 s per host), exponential backoff on errors, auto-disable after N consecutive failures with admin alert.
- **Parsing/normalisation:** RSS 2.0, Atom, JSON Feed; HTML stripped from summaries; dates normalised to UTC; dedupe by GUID hash, then by canonical URL hash, then by title similarity (trigram > 0.9 within 24 h) to cluster the same story from multiple sources ("3 kaynak" badge).
- **Images:** hotlinking third-party images leaks visitor IPs and breaks CSP; instead the worker fetches the image (SafeHttpClient), re-encodes a small thumbnail, stores it in our storage (cached 30 days), and credits the source. ⚖️ Thumbnail use is generally tolerated for news aggregation but should be confirmed; feature flag `news.thumbnails`.
- **Ranking:** "Öne Çıkanlar" (featured) = recency × source weight × site engagement (comments, reactions, clicks); "En Son" (latest) = chronological; per category pages; per language filter.
- **Clicks:** outbound link through `/news/out/:id` (counts clicks; `rel="noopener"`; no referrer stripping needed).

## News item page and comments

- `/news/item/:publicId`: headline, source + favicon, time, summary, "Habere git / Read at source" prominent button, related items (same cluster), **comment thread** (generic `comments` component: nested 2 levels, reactions, sort by top/new, moderation same as forum), "Discuss in forum" button creating/linking a forum thread in the `news` board.
- Comments require TL0+ verified; links in comments limited by TL.

## Staff articles (CMS-lite)

- Admins/editors write articles (Markdown + images + embeds), with status draft/review/published, scheduled publishing, cover image, SEO fields, language. Used for site announcements, editorials, community highlights, "Haftanın özeti" (weekly digest) posts.

## Public feeds

The site itself exposes RSS/Atom: `/rss/news.xml`, `/rss/forum/latest.xml`, `/rss/forum/b/:board.xml`, `/rss/sozluk/gundem.xml`, `/rss/articles.xml`. (Old-web practice, and good for the learning lesson.)

## Newsletter

- Subscribe forms: footer, `/newsletter`, registration (separate unticked checkbox). Fields: email, language, topics (weekly digest, announcements).
- **Double opt-in:** confirmation email with signed link; only confirmed subscribers receive issues; consent record stored (time, IP hash, text version) ⚖️.
- **Issues:** composed in admin (Markdown + blocks: top threads, debe, new games, events) or **auto-generated weekly digest** draft from metrics (top threads, best entries, upcoming events) that an admin reviews and sends.
- **Sending:** batched by worker (respect provider rate limits), per-recipient unsubscribe link (signed), `List-Unsubscribe` + `List-Unsubscribe-Post: List-Unsubscribe=One-Click` headers (required by major mailbox providers for bulk senders), plain-text alternative, no tracking pixels (privacy; open rates not tracked; click counts via redirect optional and disclosed).
- **Bounces/complaints:** webhook from email provider → mark subscriber `bounced/complained`, stop sending.
- **ETK/İYS ⚖️:** content is non-commercial community news. If it ever includes commercial promotion, registration with İYS (İleti Yönetim Sistemi) and its consent rules apply. Keep newsletter non-commercial by policy; noted in legal doc.

## API

`GET /news?category=&lang=&sort=`, `GET /news/items/:publicId`, `GET /news/out/:id` (redirect), `GET /comments?targetType=&targetId=`, `POST /comments`, `GET /articles`, `GET /articles/:slug`, `POST /newsletter/subscribe`, `GET /newsletter/confirm?token=`, `GET|POST /newsletter/unsubscribe?token=`; admin: `CRUD /admin/feed-sources`, `POST /admin/feed-sources/:id/test`, `CRUD /admin/articles`, `CRUD /admin/newsletter/issues`, `POST /admin/newsletter/issues/:id/send-test`, `POST /admin/newsletter/issues/:id/schedule`.

## Acceptance criteria

- A feed returning 304 is not re-parsed; a feed with private-IP URL is refused.
- The same story from 3 sources appears once with "3 kaynak".
- Unconfirmed subscribers never receive issues; one-click unsubscribe works from Gmail-style header (test POST).
- News item pages carry `noindex` if they have no comments (thin content) and canonical to our page; link to source has `rel="noopener"`.
