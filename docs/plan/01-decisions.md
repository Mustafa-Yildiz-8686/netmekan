# 01: Decisions

Two parts: **(A) the owner's answers** from the planning interview on 2026-12-02 (product decisions; only the owner changes these), and **(B) architecture decisions** made by the planner based on those answers (change only via a new ADR in `docs/adr/`).

---

## A. Owner decisions (planning interview, 2026-12-02)

| # | Topic | Decision | Notes |
|---|---|---|---|
| O1 | Audience | **Fully public from launch** | Moderation, legal pages, anti-spam, age gate must be complete before first public deploy (Phase 8). |
| O2 | Architecture | **Next.js frontend + NestJS backend**, all TypeScript, one monorepo | Separate processes so the layers are visible for learning. |
| O3 | Hosting | **Local Docker first, then one VPS** (~€10–15/month) | Same containers locally and in production. |
| O4 | Learning style | Owner is a **beginner**. Teach **systems, architecture, why each service exists and how**, with real technical detail (HTTP, SQL, cookies…). **Do not** teach line-by-line coding or CSS detail. Goal: become a better computer engineer and **AI-assisted software project manager**. | See `11-learning-curriculum.md`. |
| O5 | Languages | **Turkish + English** at launch; Turkish default for Turkish browsers | Framework ready for more. Planning docs in English. |
| O6 | Visual style | Start with **clean modern social** as the base theme; **add more themes** later, first a **retro-modern portal** theme | Token-based design system from day one so themes are cheap. Dark/light mode for each theme. |
| O7 | Video | **Provider-neutral streaming layer**: whatever licensed API/stream the owner obtains later (possibly paid) must plug in. **Watch parties: yes.** **User video uploads: set aside** (backlog). TMDB catalogue with trailers and where-to-watch. | Never integrate unlicensed sources. If a provider is complicated, write the adapter interface + "to be implemented" and keep going. |
| O8 | Payments | **Sandbox checkout + site points** | No real money. Classifieds arrange payment off-site. |
| O9 | AI connection | **Users bring their own API key** | No AI cost to the site. Keys encrypted at rest. |
| O10 | AI features | **Bots in forum and rooms** | User-owned bots answer @mentions in threads, chatrooms, debates. |
| O11 | Extra features A | **Sözlük module** (with Wikipedia + Urban Dictionary panels), **Learning hub** | Custom profile pages and blogs/Q&A not selected → backlog. |
| O12 | Extra features B | **Multiplayer games**, **Events and calendar** | Voice rooms and public API not selected → backlog. |
| O13 | Build order | **Solid core, launch early** | Phases 0–8 then public launch; later modules ship to the live site. |
| O14 | Workflow | Two modes: **"AI builds, I approve each phase"** = Supervised; **"mostly autonomous"** = Autonomous. Owner chooses per situation. **The plan must be fully portable** (everything in md files). | See `AGENTS.md` §2–3. |
| O15 | Community focus | **General internet hangout, Turkish-first** (content), viable for English. Many boards for different people. First wave named by owner: **dating, student forum, games**, then **political discourse, debate hub**, etc. | Initial board list in `features/03-forum.md`. |
| O16 | Age policy | **18+ accounts only** | Anyone may read public pages. Age-verification hook prepared (see legal doc). |
| O17 | Original prompt list | Login, account creation, boards, news, chatting, image upload, mini games, chatrooms, polls, marketplace, AI bots via API key, debate rooms, RSS news with comments, video streaming, about/contact, password reset, email verification, search and filtering, dark/light mode, language selection, notifications; HTTPS, CSRF, XSS, SQLi prevention, secure auth/sessions, rate limiting, validation/sanitisation, CSP, WCAG, SEO metadata, XML sitemap, robots.txt; admin analytics, newsletter, user dashboards, admin panels, API integrations, payment gateways, CAPTCHA, PWA; Wikipedia, Urban Dictionary, courses pages | All covered. Traceability table in section C. |

## B. Architecture decisions (planner)

| ID | Decision | Why (short) | Alternatives rejected |
|---|---|---|---|
| D1 | **pnpm workspaces + Turborepo monorepo** | One repo, shared types, cached builds; standard in TS world. | Polyrepo (overhead), Nx (heavier). |
| D2 | **One NestJS codebase, three processes**: `api` (HTTP), `realtime` (WebSocket), `worker` (background jobs) | Teaches process roles and scaling independently, without duplicating code. | Single process (blurs roles), microservices (too much for one person). |
| D3 | **Next.js renders UI only; it never talks to the database.** All data goes through the NestJS API. **Server Actions disabled**; mutations go from browser to `/api` directly. | Clear separation of concerns; one place for auth/validation; smaller attack surface (several 2026 Next.js advisories concerned Server Actions). | Next.js as full backend. |
| D4 | **Same-origin deployment**: Caddy routes `/` → web, `/api/*` → api, `/ws/*` → realtime on one domain | First-party cookies, no CORS complexity, simpler CSRF. | Separate `api.` subdomain. |
| D5 | **Server-side sessions with opaque tokens in an HttpOnly cookie**, stored hashed in PostgreSQL and cached in Valkey. **No JWT for browser sessions.** | Revocable instantly, simpler to reason about, best practice for first-party web apps. | JWT access/refresh (revocation hard), third-party auth SaaS (less learning, data leaves). |
| D6 | **Auth built in-house from vetted primitives** (Argon2id, `@simplewebauthn/server`, `otplib`), following OWASP cheat sheets, exhaustively tested | Maximum learning, full control, NestJS-native. | Better Auth (excellent, but Next.js-centric and hides concepts), Auth.js (v5 long in beta), Keycloak (heavy JVM). |
| D7 | **PostgreSQL 18** as the single source of truth; **Prisma 7** ORM with SQL migrations committed and reviewed | Readable schema for a beginner, mature migrations; raw SQL via tagged templates for full-text search and reports. | Drizzle (closer to SQL; good alternative), TypeORM (weaker typing). |
| D8 | **Valkey** (open-source Redis fork) for cache, rate limits, session cache, pub/sub, BullMQ queues, Socket.IO adapter | One fast in-memory store, BSD licence. | Redis 8 (licence changes), RabbitMQ (extra system). |
| D9 | **BullMQ** for background jobs + **transactional outbox** table for domain events | Reliable, retryable jobs; outbox prevents lost events when DB commits but queue push fails. | pg-boss (fine alternative), cron-only. |
| D10 | **Socket.IO** with Valkey adapter for realtime | Rooms, reconnection, acknowledgements, fallback; scales across instances. | Raw `ws` (more to build), SSE (one-way only), Pusher SaaS. |
| D11 | **PostgreSQL full-text search** (`turkish` and `english` configs + `pg_trgm` + `unaccent`) behind a `SearchProvider` interface | No extra server on a RAM-constrained VPS; good enough to tens of thousands of posts. Meilisearch adapter possible later. | Elasticsearch/OpenSearch (too heavy), Meilisearch from day one. |
| D12 | **S3-compatible object storage** behind `StorageProvider`: **SeaweedFS** locally; production choice between SeaweedFS on the VPS or a managed bucket (Hetzner Object Storage / Cloudflare R2), see open questions | Same API everywhere; MinIO Community Edition was archived in 2026. | Local disk (does not scale, harder backups), MinIO (unmaintained CE). |
| D13 | **Caddy** reverse proxy with automatic HTTPS (Let's Encrypt), HTTP/3 | Simplest correct TLS, great teaching value. | Nginx + certbot, Traefik. |
| D14 | **Docker Compose** in production on one VPS; deploy by CI building images to GHCR and the server pulling them | Understandable end-to-end; no Kubernetes. | Kubernetes (overkill), Coolify/Dokploy (hides the lesson; acceptable later). |
| D15 | **Zod schemas shared** in `packages/contracts`; OpenAPI generated from them for docs | Single source of truth for validation and types. | class-validator DTOs only. |
| D16 | **Markdown** for all user content (CommonMark + GFM subset + site extensions), rendered server-side with unified/remark/rehype and **rehype-sanitize** with a strict allowlist; rendered HTML cached in the DB | Safe, portable, familiar; old-forum BBCode-feel via toolbar. | Raw HTML (XSS), WYSIWYG storing HTML. |
| D17 | **UUIDv7 primary keys** (time-ordered) + short public IDs in URLs (`/forum/t/8fk2a-baslik-slug`) | Non-guessable, index-friendly, no enumeration. | Serial integers (enumerable), UUIDv4 (index fragmentation). |
| D18 | **Locale-prefixed URLs** `/tr/...` and `/en/...` with English path segments in both; `hreflang` alternates | Simple routing, correct SEO. Localised slugs possible later. | Cookie-only locale (bad SEO). |
| D19 | **Cookieless self-hosted analytics (Umami v3)** + internal product metrics from our own DB | No consent banner needed for analytics; privacy-friendly; Postgres-based. | Google Analytics (privacy, KVKK transfer issues), Plausible CE (ClickHouse, heavier). |
| D20 | **Cloudflare Turnstile** CAPTCHA behind a `CaptchaProvider` interface, plus honeypots and rate limits | Free, privacy-friendlier, mostly invisible. | reCAPTCHA (tracking), hCaptcha (alternative adapter). |
| D21 | **Email via SMTP abstraction** (Nodemailer); **Mailpit** in development; transactional provider in production (owner chooses) | Provider-agnostic; Mailpit lets the owner see every email locally. | Hard-wiring one provider SDK. |
| D22 | **Design system:** Tailwind CSS v4 + Radix-based accessible primitives (shadcn/ui pattern, components copied into `packages/ui`) + CSS-variable **design tokens** per theme | Accessible by default, themeable via tokens, no runtime CSS-in-JS. | MUI (heavy, opinionated), Bootstrap. |
| D23 | **next-intl** for i18n | Mature App Router support, ICU messages, locale routing. | i18next (fine alternative). |
| D24 | **Feature flags** stored in DB, cached in Valkey, editable in admin panel | Turn modules off in production instantly. | Env-var flags (need redeploy), SaaS (cost). |
| D25 | **Points economy = double-entry ledger**; balances derived, never edited directly | Teaches accounting integrity; prevents duplication bugs. | Mutable `balance` column. |
| D26 | **AI = provider adapters** (Anthropic first, OpenAI-compatible second) using the **bot owner's key**, encrypted with **envelope encryption** (AES-256-GCM data keys, master key from env) | O9/O10; supports any OpenAI-compatible provider including local Ollama. | Site-paid AI. |
| D27 | **Video = `VideoSource` adapters** (YouTube embed, HLS/DASH URL with optional DRM via Shaka Player, allow-listed iframe embeds, Internet Archive public domain, future licensed provider) | O7: any legal source plugs in. | Hard-coding one source. |
| D28 | **Payments = `PaymentProvider` adapters**: `FakePay` (built-in mock), Stripe test mode, iyzico sandbox | O8: learn webhooks and idempotency without real money. | Single provider. |
| D29 | **Server-authoritative multiplayer games** (game rules in `packages/games`, validated on server) | Prevents cheating; teaches state synchronisation. | Peer-to-peer. |
| D30 | **Observability:** pino JSON logs, Sentry-compatible error tracking (self-hosted GlitchTip or Sentry free tier), Prometheus metrics endpoint, external uptime checks; Grafana stack optional (Phase 22) | Fits an 8 GB VPS. | Full ELK/Grafana stack from day one. |
| D31 | **Testing:** Vitest (unit), Nest testing + Testcontainers (integration, real Postgres/Valkey), Playwright (E2E) with axe-core (a11y), k6 (load) | Real dependencies in tests; accessibility automated. | Mocks everywhere. |

## C. Traceability: original wishes → where they live

| Wish | Spec | Phase |
|---|---|---|
| Login, account creation, password reset, email verification | features/01 | 2 |
| Boards | features/03 | 4 |
| News, RSS feed, commenting | features/08 | 10 |
| Chatting, chatrooms | features/07 | 9 |
| Image upload | features/02 (media pipeline) | 3 |
| Mini games | features/11 | 13–14 |
| Polls | features/10 | 4 (embedded), 12 |
| Marketplace, payment gateways | features/14 | 17 |
| AI bot via API key | features/13 | 16 |
| Debate rooms | features/10 | 12 |
| Video streaming + APIs | features/12 | 15 |
| About us, contact us | features/19 | 1, 7 |
| Search and filtering | features/18 | 4+ |
| Dark/light mode, language selection | features/19, 06-ui | 1 |
| Notifications | features/04 | 5 |
| HTTPS … robots.txt | 05-security, features/19 | 2, 7, 8 |
| Analytics and visitor tracking | features/06 | 7 |
| Newsletter | features/08 | 10 |
| User dashboards, admin panels | features/06 | 3, 6 |
| API integrations | packages/integrations, features/09, 12, 13 | various |
| CAPTCHA / bot protection | 05-security, features/01 | 2 |
| PWA | features/19 | 7, 20 |
| Wikipedia, Urban Dictionary | features/09 | 11 |
| Courses pages | features/15 | 18 |
| Dating, student forum, games, political discourse, debate hub | features/17, 15, 11, 03, 10 | various |
