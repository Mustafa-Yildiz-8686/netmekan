# 02: Architecture

## 1. The big picture

```mermaid
flowchart LR
    U[Browser / installed PWA] -->|HTTPS :443<br/>HTTP/2 + HTTP/3| C[Caddy<br/>reverse proxy + TLS]
    C -->|/ pages, /_next assets| W[web<br/>Next.js]
    C -->|/api/*| A[api<br/>NestJS HTTP]
    C -->|/ws/* WebSocket| R[realtime<br/>NestJS + Socket.IO]
    C -->|/media/* public files| S3[(Object storage<br/>S3-compatible)]
    C -->|/stats/* script| UM[Umami analytics]
    W -->|server-side fetch<br/>internal network| A
    A --> PG[(PostgreSQL<br/>main DB)]
    A --> V[(Valkey<br/>cache, sessions, rate limits,<br/>queues, pub/sub)]
    A --> S3
    R --> V
    R --> PG
    WK[worker<br/>NestJS + BullMQ] --> PG
    WK --> V
    WK --> S3
    WK -->|SafeHttpClient| EXT[External APIs<br/>TMDB, Wikipedia, UD, RSS feeds,<br/>AI providers, payments, email SMTP]
    A -->|SafeHttpClient| EXT
    UM --> PG2[(PostgreSQL<br/>umami DB)]
```

**Seven moving parts** (plus external services):

| Component | Role | Why it is separate |
|---|---|---|
| **Caddy** | Terminates TLS (HTTPS), routes paths to services, compresses, sets some headers, serves as the single public entry point | Only one thing faces the internet; certificates renew automatically. |
| **web** (Next.js) | Renders HTML pages (server-side for SEO and speed), ships the React app, handles locale routing, metadata, sitemap, PWA manifest/service worker | Rendering is a different workload from data logic; can be cached and scaled separately. |
| **api** (NestJS) | Business logic: authentication, authorisation, validation, database access, REST endpoints `/api/v1/*` | One authoritative place for rules and security. |
| **realtime** (NestJS + Socket.IO) | Long-lived WebSocket connections: chat, notifications, presence, live games, watch parties | Long connections behave very differently from short HTTP requests (memory, deploys, scaling). |
| **worker** (NestJS + BullMQ) | Background jobs: emails, RSS fetching, image processing, AI bot replies, digests, cleanups, scheduled tasks | Slow or unreliable work never blocks a user's request. |
| **PostgreSQL** | Durable relational data: the source of truth | ACID transactions, constraints, full-text search. |
| **Valkey** | In-memory data: cache, session cache, rate-limit counters, job queues, pub/sub between realtime instances | Microsecond reads; ephemeral by design. |
| **Object storage** | Images and files (avatars, attachments, listing photos) | Files don't belong in the DB; S3 API is the industry standard. |
| **Umami** | Cookieless visitor analytics | Separate DB, separate concern, replaceable. |

## 2. Request flows (read these to understand the system)

### 2.1 Anonymous visitor opens a thread page

```mermaid
sequenceDiagram
    participant B as Browser
    participant C as Caddy
    participant W as web (Next.js)
    participant A as api (NestJS)
    participant V as Valkey
    participant P as PostgreSQL
    B->>C: GET https://netmekan.com/tr/forum/t/8fk2a-slug
    C->>W: proxy (adds X-Forwarded-For, X-Request-Id)
    W->>A: GET http://api:4000/api/v1/threads/8fk2a?page=1 (internal)
    A->>V: cache lookup thread:8fk2a:p1
    alt cache hit
        V-->>A: JSON
    else cache miss
        A->>P: SELECT thread + posts (rendered_html) LIMIT 20
        P-->>A: rows
        A->>V: SET with 30 s TTL
    end
    A-->>W: JSON
    W-->>C: HTML (SSR) + Cache-Control + CSP nonce
    C-->>B: HTML (compressed)
    B->>C: GET /_next/static/... (JS/CSS, long cache)
```

### 2.2 Logged-in user posts a reply

1. Browser sends `POST /api/v1/threads/8fk2a/posts` with JSON body, the session cookie `__Host-nm_session` (automatically), and header `X-CSRF-Token`.
2. Caddy forwards to **api**. Middleware chain: request-id → security headers → rate limiter (Valkey) → session loader (Valkey cache, DB fallback) → CSRF check (token + `Origin` header) → permission guard (`post:create` on this board, trust level, not banned/muted) → Zod validation.
3. Service layer, **in one database transaction**: render Markdown to sanitised HTML; insert `posts` row; update thread counters; insert `outbox_events` row `post.created`.
4. Response `201` with the new post.
5. **Outbox relay** (in worker) reads the outbox, publishes jobs: notify subscribers, notify @mentioned users, update search vector, trigger AI bot if a bot was mentioned, update reputation.
6. Notification job inserts `notifications` rows, then publishes to Valkey channel `user:{id}`; **realtime** instances subscribed via the Socket.IO adapter push the event to that user's open tabs. Email/web-push jobs are queued based on preferences.

### 2.3 Realtime chat message

Browser ↔ realtime over WebSocket (`/ws`, authenticated by the same session cookie during the handshake; Origin checked). Client emits `chat:send {roomId, body, clientMsgId}` → server validates, rate-limits, checks membership and blocks → persists message in PostgreSQL → emits to Socket.IO room `room:{id}` (Valkey adapter fans out across instances) → acknowledges to sender with server id (dedupe by `clientMsgId`).

### 2.4 Background job: RSS fetch

Scheduler (BullMQ repeatable job) every 15 min enqueues `rss.fetch {sourceId}` per due source → worker fetches via **SafeHttpClient** with `If-None-Match`/`If-Modified-Since` → parses feed → upserts items by GUID/URL hash → stores title, summary (truncated), link, image URL (proxied/cached) → emits `news.item.created` to outbox.

### 2.5 Third-party data (TMDB, Wikipedia)

Always through `packages/integrations` adapters: **cache first** (Valkey, TTL per type, plus a DB table for durable caching of TMDB titles), **then** external call with timeout (3 s), retry with backoff, circuit breaker; failure returns `null` and the UI shows a graceful fallback.

## 3. Repository and code layout

See `AGENTS.md` §9 for the tree. Inside `apps/server`:

```
apps/server/src/
├── main.api.ts          # HTTP entrypoint
├── main.realtime.ts     # Socket.IO entrypoint
├── main.worker.ts       # BullMQ worker + scheduler entrypoint
├── core/                # config, logger, prisma, valkey, outbox, feature flags, safe-http, crypto, storage, mail, captcha
├── common/              # guards, interceptors, filters, decorators, pagination, errors
└── modules/
    ├── auth/            # registration, login, sessions, 2FA, passkeys, password reset, email verification
    ├── users/           # profiles, settings, follows, blocks, mutes
    ├── media/           # uploads, image processing, signed URLs
    ├── forum/           # categories, boards, threads, posts, reactions, tags, bookmarks, read-state
    ├── polls/
    ├── notifications/
    ├── moderation/      # reports, actions, filters, bans, trust levels, legal requests
    ├── admin/           # admin-only endpoints, metrics, settings, audit log queries
    ├── search/
    ├── chat/
    ├── news/            # RSS sources, items, comments, articles
    ├── newsletter/
    ├── sozluk/
    ├── knowledge/       # Wikipedia, Urban Dictionary lookups
    ├── debate/
    ├── games/
    ├── cinema/          # TMDB catalogue, reviews, watchlists, video sources, watch parties
    ├── ai-bots/
    ├── market/          # listings, offers
    ├── economy/         # points ledger, shop, cosmetics
    ├── payments/
    ├── learning/        # courses, lessons, quizzes, flashcards
    ├── events/
    ├── groups/
    └── dating/
```

**Module rules**

- Each module exposes a **service interface**; other modules call the service, never its Prisma tables directly. (This keeps a future split into separate services possible, and keeps the code understandable.)
- Cross-module side effects go through **domain events** via the outbox (e.g., forum emits `post.created`; notifications, search, reputation and ai-bots react). Modules do not import each other in cycles.
- Each module folder contains: `*.controller.ts` (HTTP), `*.gateway.ts` (realtime, if any), `*.service.ts` (logic), `*.repository.ts` (DB), `*.processor.ts` (jobs), `*.events.ts`, `*.spec.ts` tests, and a `README.md` (one page: purpose, endpoints, events, tables).

## 4. API design conventions

- REST, JSON, base path `/api/v1`. Resource-oriented nouns: `GET /threads/:id`, `POST /threads/:id/posts`.
- **Pagination:** cursor-based (`?cursor=…&limit=20`) for feeds and chat; page numbers allowed for forum threads (old-forum feel, SEO-friendly `?page=3`).
- **Errors:** RFC 9457 Problem Details JSON: `{ type, title, status, detail, instance, errors? }`. Error codes are stable strings (`auth.invalid_credentials`) translated by the web app.
- **Idempotency:** `Idempotency-Key` header supported on POSTs that create money/points/orders/listings.
- **Versioning:** URL prefix; breaking changes → `/v2`.
- **Docs:** OpenAPI 3.1 generated from Zod contracts, served at `/api/docs` in development and to admins in production.
- **Rate-limit headers:** `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset` (IETF draft) and `Retry-After` on 429.

## 5. Realtime design

- Namespace `/` with authenticated sockets only; anonymous sockets allowed only for public read-only rooms (e.g., spectating a public chess game, a public chatroom preview) with stricter limits.
- Room naming: `user:{id}`, `room:{id}`, `dm:{conversationId}`, `thread:{id}` (live new replies), `game:{id}`, `party:{id}`, `debate:{id}`.
- Event naming: `domain:verb` (`chat:message`, `notif:new`, `game:move`, `party:sync`).
- Every client→server event: validated with Zod, rate limited per socket and per user, authorised per room.
- **Presence:** heartbeat every 25 s; presence stored in Valkey sorted sets with expiry; "online" counter for the portal widget.
- **Deploys:** clients auto-reconnect with exponential backoff and resubscribe; messages missed during reconnect are fetched via REST using the last seen cursor.

## 6. Data and caching strategy

| Data | Store | Cache | Invalidation |
|---|---|---|---|
| Users, content, transactions | PostgreSQL | Valkey for hot reads (profiles, thread first pages, board lists) | Delete on write via domain event; short TTLs (30–300 s) as safety net |
| Sessions | PostgreSQL (`sessions`, token hashed) | Valkey `session:{hash}` 15 min | Deleted on logout/revoke |
| Rate-limit counters | Valkey only | — | TTL |
| Presence, typing | Valkey only | — | TTL |
| Feature flags, site settings | PostgreSQL | Valkey + in-process 10 s | Pub/sub `config:changed` |
| TMDB / Wikipedia / UD responses | PostgreSQL cache tables (durable) | Valkey | TTL (TMDB 24 h, Wikipedia 24 h, UD 7 d) |
| Images | Object storage | Caddy/browser `Cache-Control: immutable` (content-hashed keys) | New key on change |
| Public HTML | Not cached at the edge initially | `Cache-Control: private` for logged-in, short `s-maxage` for anonymous (Phase 22: CDN) | — |

## 7. Background jobs (queues)

| Queue | Jobs (examples) | Concurrency |
|---|---|---|
| `outbox` | relay outbox events to other queues | 1 (ordered) |
| `email` | verification, reset, notifications, digests, newsletter batches | 5 |
| `notifications` | fan-out, web push | 10 |
| `media` | image resize/strip EXIF/convert, avatar crop | 2 (CPU heavy) |
| `feeds` | RSS fetch, Wikipedia/TMDB refresh | 4 |
| `ai` | bot replies, debate judging | 3 (per-owner fairness) |
| `games` | rating updates, tournament pairing, game timeouts | 4 |
| `maintenance` | session cleanup, soft-delete purge, data export packaging, account deletion, sitemap regen, backups trigger | 1 |
| `scheduled` | repeatable: digests (daily/weekly), debe (daily 00:05 TR), trending recompute (5 min), event reminders (1 min) | — |

All jobs idempotent, with retry (exponential backoff, max 5), dead-letter inspection in admin panel.

## 8. Environments

| Env | Where | Purpose |
|---|---|---|
| `development` | Owner's PC: apps native (`pnpm dev`), data services in Docker (`compose.dev.yml`) | Building |
| `test` | CI runner + local; Testcontainers spin real Postgres/Valkey | Automated tests |
| `production` | One VPS, all services in Docker (`compose.prod.yml`) | Real users |
| `staging` (Phase 22, optional) | Same VPS, separate compose project & DB, `staging.` subdomain, password-protected | Rehearsal of deploys and migrations |

## 9. Scaling path (documented for learning; not built now)

1. Single VPS (launch): everything in Compose. Vertical scaling first (bigger VPS).
2. Move PostgreSQL to its own server or a managed DB; add automated PITR (WAL archiving).
3. CDN in front (Cloudflare) for static assets and images.
4. Run 2+ `web`/`api`/`realtime` instances behind Caddy (sticky sessions not needed for API; Socket.IO uses Valkey adapter and WebSocket-only transport).
5. Read replicas for heavy reads; Meilisearch for search; dedicated media worker.
6. Only then consider splitting modules into services (they already communicate via events).
