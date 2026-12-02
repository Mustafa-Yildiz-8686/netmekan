# Feature 03: Forum (boards)

**Phase:** 4. **Depends on:** 01, 02. The heart of the site, inspired by vBulletin/phpBB/DonanımHaber structure + Discourse UX.

## Structure

Category → Board → Thread → Post. Board types:
- `discussion`: standard threads.
- `qa`: question threads, author (or mods) can mark **accepted answer**; answers sortable by votes.
- `debate`: threads with an attached **argument map** (pro/con columns) and optional linked formal debate (features/10).
- `news`: auto-threads for news items (features/08) or staff posts.
- `announcement`: staff only, read-only replies optional.

## Initial board map (seed data, editable by admin)

Turkish names first (English in parentheses). Launch with a focused subset (marked ★) to avoid an empty-feeling site; others are created as activity grows.

| Category | Boards |
|---|---|
| **netmekan** | ★ Duyurular (Announcements), ★ Tanışma & Kahve (Introductions & lounge), ★ Öneri & Hata Bildirimi (Feedback & bugs), Site Yapımı (How this site is built: devlog + lessons) |
| **Gündem & Tartışma** | ★ Gündem (Current affairs), ★ Siyaset & Toplum (Politics & society: strict rules), ★ Münazara Salonu (Debate hub, `debate` type), Felsefe (Philosophy), Ekonomi |
| **Teknoloji** | ★ Yazılım & Programlama, ★ Donanım (Hardware), Yapay Zekâ, Mobil, Siber Güvenlik, Linux & Açık Kaynak, Soru-Cevap (Tech Q&A, `qa` type) |
| **Oyun** | ★ Oyun Genel, PC, Konsol, Mobil Oyun, Satranç & Akıl Oyunları, netmekan Oyunları (site games, tournaments) |
| **Öğrenci & Kariyer** | ★ Üniversite Hayatı, Sınavlar (YKS, KPSS, ALES, YDS), Ders Notları & Kaynaklar, Kariyer & İş, Yurtdışı Eğitim, (per-university boards via student hub, features/15) |
| **Sinema, Dizi & Kültür** | ★ Film, ★ Dizi, Kitap, Müzik, Anime & Çizgi, (episode/title threads auto-linked from cinema module) |
| **Yaşam** | ★ Gündelik Hayat, İlişkiler (Relationships; links to dating module), Spor, Seyahat, Yemek, Sağlık & Spor (no medical advice disclaimer), Evcil Hayvanlar, Otomobil |
| **Alım-Satım** | Pazar Yeri tartışma (marketplace talk; listings live in market module) |
| **International** | ★ English Lounge, Language Exchange (Dil Değişimi) |
| **Arşiv** | archived boards |

Board rules (Markdown) shown at top and on the new-thread form; politics board requires reading rules (checkbox once) before first post.

## Threads

- Create: board, title (10–150 chars), body (Markdown editor), tags (up to 5; TL2+ can create new tags), prefix (board-defined, e.g., [Soru] [Rehber] [Haber]), optional poll, optional "debate mode" (argument map), attachments (images).
- Display: numbered posts, 20 per page (user setting 10/20/50), quote button (selected text quoting like Discourse), reply-to link, reactions, share link to post `#p123`, report, bookmark, edit (with history visible to everyone after grace period of 5 min), delete (soft).
- Thread tools: subscribe level (watching/tracking/normal/muted), "jump to first unread", progress indicator, summary of top posts ("best of" filter: top-liked posts only).
- Moderator tools: lock, pin (board/global), move, merge, split (selected posts to new thread), close after date, slow mode, rename, change author (for bots/system), soft-delete with reason, view deleted, view edit history, IP-hash correlation.
- Live: new replies appear as a "N new replies" banner via realtime subscription `thread:{id}`; typing indicator optional ("2 kişi yazıyor").
- Old-forum touches: thread view counter, "who's reading" list, last-post column on board list, hot thread icon, signature under posts, user post count next to avatar.

## Posts and the Markdown flavour

- CommonMark + GFM (tables, strikethrough, task lists, autolinks).
- Site extensions: `@mention`, `:emoji:` shortcodes + Unicode, `>! spoiler`, `[quote="user, post:12"]…[/quote]` (structured quotes), `(bkz: başlık)` links to sözlük topic, `[[wiki:Ankara]]` Wikipedia hovercard link, oneboxes for allowed URLs (YouTube → trailer card, TMDB link → title card, internal links → rich preview), code blocks with syntax highlighting (Shiki, server-side), `[poll]` reference to attached poll.
- Max 50,000 chars; images limited by trust level.
- Drafts autosave every 10 s to server (`drafts` table) and localStorage.

## Reactions

Like (❤️ "Beğen") as primary + a small fixed set: Teşekkürler 🙏, Komik 😂, Bilgilendirici 💡, Katılmıyorum 🤔. Counts shown, who-reacted list on click. No downvotes in forum (to reduce negativity; disagreement is a reaction), except in `qa` answer ranking (up/down votes, TL1+).

## Lists and discovery

- Board list (classic table: board, description, threads, posts, last post).
- Latest, Top (day/week/month/year/all), Unread, New (since last visit), Following feed, Tag pages.
- Home feed (members): mixture of followed users, subscribed boards, trending (score = reactions + replies weighted with time decay, HN/Reddit-style `score / (age_hours + 2)^1.5`).
- Board-level and global "hot" lists cached in Valkey, recomputed every 5 min.

## Embedded polls

Thread author can attach a poll (features/10 poll engine): single/multiple choice, closing date, results visibility, anonymous or public votes.

## Search (Phase 4 v1; features/18)

Full-text over thread titles and posts with filters: board, author, tag, date range, has:image, in:title, status (open/locked), sort (relevance, newest, most replies, most liked).

## Unread tracking

`read_states` updated when a post scrolls into view (debounced, batched every 5 s). Board list shows bold unread boards; thread list shows unread counts per thread.

## Notifications emitted

Reply to your thread, reply to your post, quote, mention, reaction (batched: "Ali and 4 others liked your post"), new thread in watched board, accepted answer, moderator action on your content.

## API (examples)

`GET /forum/categories`, `GET /forum/boards/:slug?page=`, `POST /forum/threads`, `GET /forum/threads/:publicId?page=`, `PATCH /forum/threads/:id`, `POST /forum/threads/:id/posts`, `PATCH /forum/posts/:id`, `DELETE /forum/posts/:id`, `GET /forum/posts/:id/revisions`, `POST /reactions` `{targetType,targetId,kind}`, `DELETE /reactions`, `POST /bookmarks`, `PUT /subscriptions`, `POST /forum/threads/:id/read` `{lastReadPostNumber}`, `GET /forum/latest`, `GET /forum/top?period=`, `GET /forum/unread`, `POST /forum/threads/:id/moderation` `{action,…}`, `POST /drafts`, `GET /tags?q=`.

## Acceptance criteria (excerpt)

- A TL0 user's first post containing a link is held for moderation, not published.
- Quoting a deleted post shows "[silinmiş mesaj / deleted post]".
- Editing a post after 5 min creates a revision visible in history.
- Thread pages render server-side with correct canonical, `?page=N` canonicals, and JSON-LD `DiscussionForumPosting`.
- Reaction by the same user twice is idempotent.
- Performance: thread page with 20 posts → API p95 < 80 ms with warm cache on prod VPS.
