# 03: Technology stack

## Version policy

- Versions below were checked in **December 2026**. Before installing, the implementer must check the current stable release and security advisories (npm, GitHub Security Advisories, vendor blog), then **pin exact versions** in `package.json` / image tags.
- Use **Renovate** (or Dependabot) for weekly update PRs; security updates applied within 7 days (critical within 48 h).
- Container images pinned by tag **and** digest in production.
- Notable 2026 context: Next.js had several security releases in 2026 (critical RCE fixed in 16.4.1, more advisories fixed in 16.4.5). **Use the latest 16.x patch (≥ 16.4.6 at time of writing) or newer.**

## Runtime and language

| Tech | Version target | Purpose | Why |
|---|---|---|---|
| Node.js | Current **Active LTS** (24 or 26; check nodejs.org release schedule) | Runs web, api, realtime, worker | One language everywhere; huge ecosystem |
| TypeScript | Current stable, `strict: true` | Type safety | Catches bugs before runtime; types double as documentation |
| pnpm | Latest 10.x+ | Package manager, workspaces | Fast, disk-efficient (owner has limited disk), strict dependency isolation |
| Turborepo | Latest | Task runner with caching | Runs lint/test/build across packages in the right order |

## Frontend (`apps/web`)

| Tech | Purpose | Notes |
|---|---|---|
| **Next.js 16** (App Router, React 19) | SSR/streaming HTML, routing, metadata, sitemap/robots generation, image optimisation | Server Actions disabled (D3). `output: 'standalone'` for small Docker image. |
| **Tailwind CSS v4** | Styling via utility classes and CSS variables | Theme = set of CSS variables; dark mode via `data-theme` + `color-scheme`. |
| **Radix UI primitives / shadcn/ui pattern** | Accessible components (dialogs, menus, tabs, tooltips) | Components live in `packages/ui`, owned by us. |
| **next-intl** | i18n, locale routing, ICU plural/select messages | `tr` default, `en`. |
| **TanStack Query** | Client-side data fetching, caching, optimistic updates | For interactive parts (reactions, chat history, infinite lists). |
| **React Hook Form + Zod resolver** | Forms with shared validation | Same schemas as API. |
| **socket.io-client** | Realtime | Wrapped in a `RealtimeProvider`. |
| **Tiptap or Milkdown (Markdown mode)** / textarea + toolbar | Post editor | Start with a textarea + toolbar + live preview (simplest, robust); rich editor optional later. |
| **hls.js** and **Shaka Player** | Video playback (HLS; DASH + DRM) | Loaded only on video pages. |
| **chess.js**, **react-chessboard** (or similar) | Chess UI and rules | Rules also validated on server. |
| **Serwist** | Service worker for PWA (offline page, caching, push) | Successor of next-pwa. |
| **Lucide** | Icons | Consistent, tree-shakable. |

## Backend (`apps/server`)

| Tech | Purpose | Notes |
|---|---|---|
| **NestJS 11** (Fastify adapter) | HTTP API framework with modules, DI, guards | Fastify is faster than Express; Nest structure is great for learning architecture. |
| **Zod** + `nestjs-zod` | Validation and OpenAPI generation | Schemas in `packages/contracts`. |
| **Prisma 7** | ORM, migrations | Rust-free engine; `Prisma.sql` for raw queries. |
| **PostgreSQL 18** | Database | Extensions: `pg_trgm`, `unaccent`, `citext`, `pgcrypto`. Text search configs `turkish`, `english`. |
| **Valkey 8** (+ `ioredis` client) | Cache, sessions, rate limits, pub/sub | Redis-protocol compatible. Verify BullMQ compatibility notes; fall back to Redis 7.x if any issue. |
| **BullMQ** | Job queues, scheduling | Dashboard: Bull Board mounted at `/admin/queues` (admin only). |
| **Socket.IO 4** + `@socket.io/redis-adapter` | Realtime | WebSocket transport preferred. |
| **@node-rs/argon2** | Password hashing (Argon2id) | Native, fast; parameters in security doc. |
| **otplib** | TOTP 2FA | RFC 6238. |
| **@simplewebauthn/server** (+ browser) | Passkeys / WebAuthn | Phase 2b. |
| **unified / remark / rehype + rehype-sanitize** | Markdown rendering | Shared in `packages/markdown`. |
| **sharp** | Image processing | Resize, strip metadata, WebP/AVIF. |
| **file-type** | Magic-byte file type detection | Never trust extension or client MIME. |
| **Nodemailer** + **React Email** (or MJML) | Email sending and templates | Bilingual templates. |
| **rss-parser** / **feedsmith** | RSS/Atom parsing | Behind SafeHttpClient. |
| **pino** + `nestjs-pino` | Structured logs | JSON; redaction rules. |
| **prom-client** | Metrics (`/metrics`, internal only) | HTTP latency, queue depth, sockets. |
| **@sentry/node** (pointing at GlitchTip or Sentry) | Error tracking | Scrub PII. |
| **web-push** | Web Push (VAPID) | Phase 20. |
| **glicko2** (or own implementation) | Game ratings | Phase 14. |
| **@anthropic-ai/sdk**, **openai** SDK (OpenAI-compatible) | AI bot providers | Phase 16; Anthropic default models e.g. `claude-sonnet-5-5`, `claude-haiku-5-5` (verify current IDs at implementation). |
| **stripe** SDK, **iyzipay** SDK | Sandbox payments | Phase 17. |

## Infrastructure

| Tech | Purpose |
|---|---|
| **Docker** + **Docker Compose** | Containers locally and in production |
| **Caddy 2** | Reverse proxy, automatic HTTPS, HTTP/3, compression |
| **SeaweedFS** (S3 gateway) | Local/dev object storage; optional prod |
| **Mailpit** | Catch-all SMTP + web UI for development emails |
| **Umami v3** | Cookieless analytics (PostgreSQL) |
| **GlitchTip** (self-hosted, optional) or **Sentry** free tier | Error tracking |
| **GitHub Actions** | CI/CD |
| **GHCR** (GitHub Container Registry) | Docker image registry |
| **restic** | Encrypted, deduplicated off-site backups (to Hetzner Storage Box or S3 bucket) |
| **Uptime Kuma** (on a different machine) or free external monitor | Uptime checks and status page |
| **Prometheus + Grafana + Loki** | Optional (Phase 22) |
| **k6** | Load testing |

## Testing and quality

Vitest, `@nestjs/testing`, Supertest, Testcontainers, Playwright, `@axe-core/playwright`, Lighthouse CI, ESLint (flat config, `typescript-eslint` strict, `eslint-plugin-security`, `eslint-plugin-jsx-a11y`), Prettier, `knip` (unused code), `lint-staged` + `husky` pre-commit, `commitlint`, Trivy (image scan), `npm audit`/OSV-Scanner, CodeQL (if GitHub).

## External services and APIs

| Service | Used for | Cost | Terms highlights |
|---|---|---|---|
| **TMDB API** | Film/TV metadata, images, trailers list, watch providers | Free for non-commercial use | Attribution + "This product uses the TMDB API but is not endorsed or certified by TMDB."; logo in About/Credits; commercial use needs agreement. Watch-provider data must credit **JustWatch**. |
| **YouTube IFrame Player API** | Trailers, watch parties for YouTube videos | Free | Follow YouTube API Services Terms and Required Minimum Functionality; send Referer; set `origin` param; no altering of player UI or ads. |
| **Internet Archive** | Public-domain films (streamable) | Free | Check each item's licence/rights field; only public domain or CC items. |
| **Wikimedia REST API** | Article summaries (tr/en) | Free | Descriptive `User-Agent` with contact URL; respect rate limits (2026 limits apply to unauthenticated clients); cache; attribute CC BY-SA. |
| **Urban Dictionary** | Slang definitions | Free, **unofficial undocumented endpoint** `api.urbandictionary.com/v0/define` | May change/disappear; feature-flagged; cache; link back; content may be offensive → collapsed with warning. |
| **Cloudflare Turnstile** | CAPTCHA | Free | Privacy-friendly. |
| **Transactional email provider** | Production email | Free tiers exist | Owner chooses (open question). Requires SPF, DKIM, DMARC DNS records. |
| **Stripe (test mode) / iyzico (sandbox)** | Sandbox payments | Free | Sandbox only. |
| **AI providers** | Bots | Paid by bot owners | Owner's key; provider ToS apply to them. |
| **HIBP Pwned Passwords** | Breached password check (k-anonymity: only first 5 chars of SHA-1 sent) | Free | Optional but recommended. |

## Resource budget (production VPS)

Target: **4 vCPU / 8 GB RAM / 80+ GB disk** (Hetzner CX33-class or ARM CAX21-class; prices changed in June 2026: check the console). Rough RAM: PostgreSQL 1.5 GB, Valkey 256 MB, web 400 MB, api 400 MB, realtime 300 MB, worker 500 MB (sharp spikes), Umami 300 MB, SeaweedFS 300 MB, Caddy 50 MB, GlitchTip ~1 GB (optional; or use Sentry SaaS free tier) → ~5 GB with headroom.

## Development resource budget (owner's PC)

Only Postgres, Valkey, Mailpit, SeaweedFS in Docker (~1 GB RAM). Next.js and NestJS in watch mode natively (~1.5 GB). Umami/GlitchTip not run locally by default (compose profile `extras`).
