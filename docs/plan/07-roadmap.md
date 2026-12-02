# 07: Roadmap

**23 phases (0–22) + backlog.** Phases 0–8 build the solid core and end with the **public launch**. Phases 9–22 add modules to the live site, one at a time, each behind a feature flag.

Every phase ends with the **Phase Gate** in `AGENTS.md` §5 (tests, lesson, report, manual checklist). "👤 Owner" marks actions only the owner can do (accounts, money, legal, approvals). Estimates are rough AI-implementation sessions, not calendar time.

```mermaid
flowchart LR
    P0[0 Foundations] --> P1[1 Shell, design system, i18n]
    P1 --> P2[2 Identity]
    P2 --> P3[3 Profiles & media]
    P3 --> P4[4 Forum + search v1]
    P4 --> P5[5 Realtime + notifications]
    P5 --> P6[6 Moderation + admin]
    P6 --> P7[7 Hardening, SEO, analytics, legal pages]
    P7 --> P8[8 Deploy & operate → PUBLIC LAUNCH 🚀]
    P8 --> P9[9 Chat]
    P9 --> P10[10 News & newsletter]
    P10 --> P11[11 Sözlük + knowledge]
    P11 --> P12[12 Polls & debate]
    P12 --> P13[13 Games single + points]
    P13 --> P14[14 Multiplayer games]
    P14 --> P15[15 Cinema & watch parties]
    P15 --> P16[16 AI bots BYOK]
    P16 --> P17[17 Marketplace & payments]
    P17 --> P18[18 Learning & student hub]
    P18 --> P19[19 Events & groups]
    P19 --> P20[20 PWA push + Portal theme]
    P20 --> P21[21 Dating ⚖️ gate]
    P21 --> P22[22 Scale & advanced ops]
```

Phases 9–20 are mostly independent of each other; the owner may **reorder** them (e.g., games before news) without breaking dependencies, except: 14 after 13, 16 after 12 (debate judge) or skip judge, 21 after the legal gate.

---

## Phase 0: Foundations and orientation
**Goal:** a running skeleton of every process, with tooling, so all later work has a home.

Tasks
1. `git init`, `.gitignore`, `.editorconfig`, `README` update, `LICENSE` decision (👤 open question; default "All rights reserved" until decided).
2. Install toolchain notes: Node Active LTS via fnm, pnpm, Docker check. `.nvmrc`, `package.json` engines + `packageManager`.
3. Monorepo: pnpm workspaces, Turborepo, `packages/config` (TS strict base, ESLint flat config incl. security + a11y plugins, Prettier), husky + lint-staged + commitlint.
4. `apps/web`: Next.js 16 App Router, TypeScript, Tailwind v4, "Hello netmekan" page, `/healthz`.
5. `apps/server`: NestJS 11 (Fastify) with three entrypoints (`api`, `realtime`, `worker`); config module with Zod-validated env; pino logger with request id; `/healthz` and `/readyz` (checks DB/Valkey).
6. `packages/db`: Prisma 7, first migration (extensions: `pg_trgm`, `unaccent`, `citext`, `pgcrypto`; `outbox_events`, `feature_flags`, `site_settings`), seed script.
7. `packages/contracts`: Zod + shared types; first contract `HealthResponse`.
8. `infra/compose/compose.dev.yml`: Postgres 18 (host port 5433), Valkey, Mailpit (8025 UI, 1025 SMTP), SeaweedFS S3; named volumes; healthchecks; profile `extras` for Umami later.
9. Root scripts: `pnpm dev` (all apps in parallel), `pnpm db:migrate`, `pnpm db:seed`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm e2e`.
10. Test setup: Vitest in packages/server, Playwright skeleton with one smoke test, Testcontainers for integration.
11. CI (GitHub Actions file ready even if no remote yet): install, lint, typecheck, test, build; service containers.
12. Outbox relay skeleton and BullMQ wiring in worker (one demo job "hello" visible in logs).
13. `docs/learning/glossary.md` started; `PROGRESS.md` initialised.

👤 Owner: decide whether to create a GitHub repository now (recommended, private) → `13-open-questions.md` Q1.

Acceptance: `docker compose -f infra/compose/compose.dev.yml up -d` + `pnpm dev` → web on :3000 shows page that displays API health fetched server-side; `pnpm test` and `pnpm build` pass; Mailpit and SeaweedFS UIs reachable.

Lesson 00: *How the web works & how this project is organised*: client/server, DNS, IP, TCP, TLS, HTTP request/response anatomy, what a process/port is, containers vs VMs, why monorepo, what each of our 7 parts does, git basics as a PM (commits, branches, diffs), how to read a CI result.

## Phase 1: App shell, design system, theming, i18n
**Goal:** the site looks and feels like netmekan in both languages and both modes, with accessible components.

Tasks: design tokens (Modern theme light/dark) + contrast tests; `packages/ui` core components (06-ui §5 subset: Button, Input, Dialog, Dropdown, Tabs, Toast, Avatar, Card, Skeleton, Pagination, EmptyState); layout (top bar, left rail, right column, footer, mobile bottom nav, drawer); next-intl with `/tr` `/en`, locale detection, switcher; theme + mode switcher with no-flash script and cookie; static page skeletons (about, contact (form disabled until Phase 2 adds captcha/mail), rules, privacy, terms, cookies, accessibility, credits, faq, legal/5651) with placeholder text marked ⚖️; error pages (404/500); skip link; `/dev/ui` component gallery (dev only); Playwright + axe on all pages; CSP nonce middleware in Report-Only mode early (so we never build CSP-incompatible code).

Acceptance: all pages pass axe; keyboard navigation works; theme persists across reloads without flash; switching language preserves route; Lighthouse a11y ≥ 95 locally.

Lesson 01: *Rendering on the web*: HTML/CSS/JS roles, SSR vs CSR vs static, hydration, React Server Components (concept), what a design system and tokens are, accessibility fundamentals (WCAG, screen readers, the accessibility tree), i18n concepts (locales, ICU plurals, Turkish casing problem "the Turkish I"), cookies first look (theme cookie).

## Phase 2: Identity and accounts
**Goal:** secure registration, login, sessions, email verification, password reset, 2FA; CSRF, rate limiting and CAPTCHA infrastructure.

Tasks: features/01 fully (except passkeys → 2b, may be done in this phase if time allows); tables of §1 data model; session middleware + `__Host-` cookies; CSRF token + Origin checks; rate-limit module (Valkey sliding window); `CaptchaProvider` (Turnstile + dev bypass key); `MailService` (Nodemailer → Mailpit) with bilingual templates; `PolicyService` + RBAC + permission decorator + "all routes declare permission" test; audit log writer; account security page (sessions, 2FA); data export/delete flows (export can be minimal now, extended later); contact form enabled (captcha + mail); disposable email blocklist; HIBP check (feature flag); seed: owner admin account (credentials printed once in console, must change on first login + enable 2FA).
2b: passkeys with SimpleWebAuthn (register, login, as 2FA).

👤 Owner: create a Cloudflare account + Turnstile site key when ready (dev uses Cloudflare's public test keys).

Acceptance: features/01 acceptance list; security tests for CSRF, session fixation, enumeration, brute-force; ZAP baseline scan clean for auth pages.

Lesson 02: *Identity on the web*: cookies in depth (attributes, `__Host-` prefix, SameSite), sessions vs JWT, password hashing (why Argon2id, salts, peppers), timing attacks and user enumeration, CSRF (attack demo + defences), CAPTCHA and bot economics, rate limiting algorithms (fixed window, sliding window, token bucket), 2FA/TOTP math, passkeys/public-key crypto intuition, email deliverability basics. PM corner: writing security acceptance criteria.

## Phase 3: Profiles, social graph, media pipeline, user dashboard v1
Tasks: features/02 (profiles, settings, follow/block/mute, member directory, hover cards, signature); media upload pipeline (presigned PUT to SeaweedFS, worker processing with sharp, variants, EXIF stripping, quotas, orphan cleanup, signed URLs for private media); avatar crop UI; `/me` dashboard v1; privacy settings enforcement; block enforcement helpers used by later modules.

Acceptance: features/02 acceptance; uploads work end-to-end; private media unreachable without auth.

Lesson 03: *Files and storage*: object storage vs filesystem vs database blobs, S3 API, presigned URLs, image formats (JPEG/PNG/WebP/AVIF), EXIF privacy leak, MIME sniffing attacks, CDN concept, background processing intro (why the worker exists), the social graph as data (many-to-many tables, indexes).

## Phase 4: Forum core, embedded polls, search v1
Tasks: features/03 (categories, boards seeded with initial map, threads, posts, Markdown pipeline package with sanitiser + XSS corpus tests, editor with preview/drafts/mentions/emoji/image paste, reactions, bookmarks, subscriptions, read-state/unread, tags, prefixes, moderator thread tools basic: lock/pin/move/delete, edit history), poll engine + embedding (features/10 part 1), trending score job, Home feed v1, search v1 (features/18 for forum + users + global box), JSON-LD for threads, thread page caching in Valkey.

Acceptance: features/03 and 18 acceptance (forum part); seeded load test data (10k threads, 200k posts via seed script) to check performance; `EXPLAIN ANALYZE` of top 5 queries recorded in lesson.

Lesson 04: *Databases for real*: relational model, SQL basics (SELECT/JOIN/WHERE/ORDER/LIMIT), indexes and B-trees, query plans, N+1 problem, transactions and ACID, pagination (offset vs cursor), denormalised counters and their trade-offs, full-text search (tsvector, stemming, GIN), caching and invalidation ("two hard things"), XSS deep dive via Markdown sanitisation.

## Phase 5: Realtime foundation and notifications
Tasks: realtime server (Socket.IO, Valkey adapter, handshake auth, origin check, event validation, rate limits, presence), `RealtimeProvider` in web, live "new replies" banner on threads, typing indicator (optional), online counter widget, notifications (features/04 except web push), email notification delays/digests, preferences UI, unsubscribe links, outbox → notification fan-out jobs, Bull Board for admins (temporary auth guard).

Acceptance: features/04 acceptance; realtime survives restart of realtime process (clients reconnect); two realtime instances locally share events (`docker compose --scale` test or second process).

Lesson 05: *Realtime systems*: HTTP polling vs long polling vs SSE vs WebSockets, persistent connections and their cost, pub/sub, horizontal scaling and why we need the Valkey adapter, message queues and background jobs (BullMQ), at-least-once delivery, idempotency, the transactional outbox pattern, email delivery pipeline.

## Phase 6: Moderation, trust levels, admin panel v1
Tasks: features/05 (reports, queue, sanctions, word filters, spam scoring, held content, trust level automation job, appeals, legal requests workflow), reputation + badges engine (features/02 part 2), admin panel v1 (features/06: dashboard KPIs, users, moderation, content/boards, feature flags, site settings, audit log, contact inbox, jobs), registration modes (open/invite/closed), maintenance banner.

Acceptance: features/05 + 06 acceptance; a seeded "spam attack" script (many accounts posting links) is contained by limits and filters; moderators can clean up within minutes.

Lesson 06: *Trust and safety engineering*: threat modelling an online community (spam, raids, harassment, illegal content), defence in depth, RBAC vs ABAC, trust/reputation systems and gaming them, audit logs and accountability, moderator UX, transparency and appeals, Law 5651 notice-and-takedown in practice. PM corner: writing a content policy, risk register.

## Phase 7: Hardening, SEO, analytics, legal pages, PWA basics: launch readiness
Tasks: CSP enforced (after report-only review) + all security headers + header tests; ASVS L2 self-assessment checklist file and fixes; ZAP full scan; dependency audit; error tracking (Sentry SDK → GlitchTip/Sentry, PII scrubbing); metrics endpoints; SEO (metadata everywhere, OG images, JSON-LD, sitemap index + children, robots.txt env-aware, hreflang); Umami integration (cookieless, own-domain script, custom events) + internal `daily_metrics` job + admin KPI charts; legal pages filled with drafts based on `09-legal` (👤 owner/lawyer review), cookie page, credits page, security.txt; PWA basics (manifest, icons, service worker, offline page, install prompt); performance pass (bundle analysis, image sizes, caching headers, Core Web Vitals); a11y audit (manual keyboard + screen reader smoke); k6 load test on local production-like build (`compose.prod.yml` locally); backup/restore scripts tested locally.

👤 Owner: legal texts review ⚖️; choose domain name (Q2); choose email provider (Q3); choose object storage for production (Q4).

Acceptance: Lighthouse ≥ 90 all categories on home/thread/profile (mobile); securityheaders A+ (tested via local tunnel or after deploy); zero high/critical vulns; restore drill succeeded locally; sitemap valid.

Lesson 07: *Production readiness*: Content Security Policy in depth, security headers, OWASP Top 10 walkthrough with where each is handled in netmekan, SEO mechanics (crawling, indexing, canonical, hreflang, sitemaps, structured data), web performance (Core Web Vitals, caching layers), privacy-friendly analytics (how cookieless counting works), observability (logs vs metrics vs traces), PWAs and service workers.

## Phase 8: Deploy and operate → PUBLIC LAUNCH 🚀
Tasks: `compose.prod.yml` (all services, resource limits, restart policies, healthchecks, read-only FS, non-root), production Dockerfiles (multi-stage, small images), Caddyfile (TLS, HTTP/3, routing, compression, security headers for static, maintenance page fallback, request size limits, access logs → traffic log retention ⚖️), server provisioning runbook (👤 create VPS; AI guides via SSH commands the owner runs or approves): non-root deploy user, SSH keys only, firewall (ufw: 22/80/443), fail2ban, unattended-upgrades, Docker install, swap, time sync; DNS records (A/AAAA, CAA, email SPF/DKIM/DMARC); secrets on server; CI/CD: build images → GHCR → deploy job (SSH, `docker compose pull && up -d`, run migrations first with backup before), rollback procedure; backups: nightly `pg_dump` + restic to off-site storage + weekly restore test job; monitoring: external uptime checks (home, API health, realtime), alerts to owner (email/Telegram), error tracker; status page; runbooks (deploy, rollback, restore, disk full, cert issue, high error rate, spam wave, security incident, legal request); launch checklist (below); soft launch with friends (24–72 h) then open registration.

👤 Owner: buy domain, create VPS, create off-site backup storage, set DNS, create email provider account + verify domain, GitHub repo + secrets, Turnstile production keys, approve go-live.

**Launch checklist (must all be ✅):** legal pages live and reviewed ⚖️; contact + 5651 notice channel working; moderation team (at least owner + 1 trusted mod) with 2FA; backups verified by restore; monitoring alerts tested; rate limits + Turnstile active; CSP enforced; robots/sitemap correct; email deliverability tested (mail-tester score ≥ 9/10); admin account 2FA; feature flags for unfinished modules off; error tracker clean for 24 h on soft launch; incident contact plan.

Lesson 08: *Operating a website*: Linux server basics (users, permissions, systemd, logs), SSH and keys, firewalls and ports, DNS records in depth, TLS certificates and ACME, reverse proxies, containers in production, CI/CD pipelines, migrations without downtime (expand/contract), backups (3-2-1 rule, RPO/RTO), monitoring and alerting, incident response and postmortems, cost management. PM corner: release planning, go/no-go meetings, launch checklists.

---

## Phase 9: Chat
features/07. Lesson 09: *Chat system design*: message ordering, delivery guarantees, read receipts at scale, presence, optimistic UI, why E2E encryption is hard (Signal protocol overview), data retention.

## Phase 10: News aggregation and newsletter
features/08. 👤 Owner approves initial feed source list. Lesson 10: *Integrating the outside world*: RSS/Atom, HTTP caching (ETag, Last-Modified, 304), polite crawling, SSRF attacks and defences, deduplication, copyright basics for aggregators, email at scale (bounces, complaints, List-Unsubscribe, SPF/DKIM/DMARC refresher), ETK/İYS.

## Phase 11: Sözlük and knowledge links
features/09. Lesson 11: *APIs and caching strategy*: REST APIs as a consumer, rate limits/429, User-Agent etiquette, cache TTL design, circuit breakers and graceful degradation, unofficial API risk management, Turkish text normalisation and collation.

## Phase 12: Standalone polls and debate hub
features/10. Lesson 12: *Time and state machines*: server-authoritative clocks, state machines (debate lifecycle), voting system design and manipulation resistance, tree data in SQL (adjacency list, recursive CTEs) for argument maps.

## Phase 13: Single-player games, leaderboards, achievements, points ledger v1
features/11 part 1 + ledger core from features/14. Lesson 13: *Games on the web and trust*: game loop, canvas, determinism and seeds, why clients can't be trusted, replay verification, sorted sets for leaderboards, double-entry bookkeeping for points.

## Phase 14: Multiplayer games, ratings, tournaments
features/11 part 2. Lesson 14: *Multiplayer architecture*: authoritative server, latency and lag compensation, state sync vs event sync, matchmaking, Glicko-2 rating intuition, tournament pairing algorithms, cheating detection limits.

## Phase 15: Cinema catalogue, video layer, watch parties
features/12. 👤 Owner: TMDB API account + key; decide on any licensed video provider (later). Lesson 15: *Video on the web*: codecs and containers, adaptive bitrate streaming (HLS/DASH), CDNs, DRM and EME, embed APIs and terms, clock synchronisation (NTP idea), adapter pattern for provider neutrality.

## Phase 16: AI bots (bring your own key)
features/13. Lesson 16: *LLMs in products*: how LLM APIs work (tokens, context windows, streaming), cost control, prompt injection and why tools are dangerous, envelope encryption and key management, provider abstraction, responsible AI labelling.

## Phase 17: Marketplace, points shop, sandbox payments
features/14. 👤 Owner chooses Stripe test and/or iyzico sandbox and creates sandbox accounts (FakePay works without). Lesson 17: *Money systems*: payment flows, hosted checkout and PCI scope, 3-D Secure, webhooks and signature verification, idempotency keys, reconciliation, marketplace trust and scams, consumer law overview.

## Phase 18: Learning hub and student hub
features/15. Lesson 18: *Product design for learning*: spaced repetition algorithms, progress data modelling, content moderation for UGC courses, publishing the netmekan lessons as a course.

## Phase 19: Events, calendar, groups
features/16. Lesson 19: *Time is hard*: timezones, DST, RRULE recurrence, iCalendar format, multi-tenant-like scoping (groups) and permission inheritance.

## Phase 20: PWA push, offline polish, Portal 2005 theme
Web push (features/04), offline reading/drafts (features/19), Portal 2005 theme + layout variant, shoutbox, high-contrast theme, appearance settings complete. Lesson 20: *Platform features*: service worker lifecycle, push architecture (VAPID, push services), theming architecture, progressive enhancement.

## Phase 21: Dating (after legal gate ⚖️)
features/17. 👤 Owner: complete legal gate. Lesson 21: *Privacy engineering*: special-category data, consent management, data minimisation, retention, safety-by-design, abuse patterns.

## Phase 22: Scale and advanced operations (optional, learning-driven)
Staging environment; Prometheus + Grafana + Loki dashboards; Postgres tuning, PITR with WAL archiving (pgBackRest/WAL-G); CDN (Cloudflare) in front; load test to find limits; read replica experiment; Meilisearch adapter experiment; blue-green deploy for web/api; chaos drills (kill containers, fill disk on staging). Lesson 22: *Scaling and reliability*: SLOs/SLIs/error budgets, capacity planning, replication, CDNs, deployment strategies, chaos engineering.

---

## Backlog (not scheduled; owner may promote any item)

| Item | Notes |
|---|---|
| User video uploads + transcoding (FFmpeg → HLS) | Owner parked it (O7). Needs storage, CPU, moderation, copyright process. |
| Licensed streaming provider adapters | When owner obtains access; adapter interface ready (features/12). |
| Voice/video rooms (LiveKit/WebRTC) | Spoken debates, study rooms. |
| Public developer API + webhooks + API keys | Developer portal, OAuth apps. |
| Personal blogs, Q&A-site mode | Partly covered by `qa` boards. |
| MySpace-style custom profile pages | Sandboxed custom CSS. |
| OAuth login (Google, GitHub, e-Devlet if feasible) | e-Devlet integration relevant to age verification ⚖️. |
| E2E-encrypted DMs | Research project. |
| Native apps (Capacitor/React Native) | PWA first. |
| Tavla, Okey, more multiplayer games | |
| AI moderation assist | Interface exists; owner chose no site-paid AI. |
| More languages (de, ar with RTL) | i18n ready. |
| Wiki module (community knowledge base) | |
| Badges marketplace / trading cards | Fun economy extension. |
| Federation (ActivityPub) | Advanced learning topic. |
