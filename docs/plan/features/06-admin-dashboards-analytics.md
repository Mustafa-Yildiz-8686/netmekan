# Feature 06: Admin panel, user dashboards, analytics

**Phase:** 6 (admin v1 + moderation UI), 7 (analytics, metrics dashboards), grows each phase. **Depends on:** 05.

## Admin panel (`/admin`, separate layout, admin/moderator roles only, 2FA required)

| Section | Capabilities |
|---|---|
| **Dashboard** | KPIs: users total/new today/7d, DAU/WAU/MAU, posts/entries/messages per day, reports open, queue depth, error rate, p95 latency, disk usage, last backup status, active sockets. Sparklines (last 30 days). |
| **Users** | Search (email/username/IP-hash), view profile + private details (email, verified, sessions, consents, sanctions, linked accounts by signals), actions: verify email manually, reset 2FA (with identity check procedure), change role, grant badge, adjust TL, sanction, impersonate-view (read-only "view as", logged), export user data, delete. |
| **Moderation** | Queue (feature 05), sanctions list, appeals, word filters, banned hashes, email domain blocks, IP bans. |
| **Content** | Categories/boards (CRUD, ordering, permissions, rules), tags, prefixes, static pages editor (versioned legal texts), announcements/banners, sözlük topic management, featured content. |
| **News** | Feed sources (add/test/disable), fetch logs, articles editor, newsletter issues (compose, preview, test send, schedule), subscriber stats. |
| **Modules** | Settings per module (games list, cinema settings, marketplace categories and prohibited items, shop items, debate formats, learning catalogue, events, dating settings). |
| **Feature flags** | Toggle modules and experiments; rollout by role/percentage/users. |
| **Site settings** | Name, logo, registration mode (open/invite/closed), default locale, email sender, Turnstile on/off, maintenance mode banner, legal identity info. |
| **Integrations** | Status and test buttons for TMDB, Wikipedia, UD, email, storage, payments; masked keys; last error. |
| **Jobs** | Bull Board (queues, failed jobs, retry), outbox lag, scheduled jobs. |
| **System** | Health of services, versions (git SHA), migrations status, cache flush (scoped), error tracker link, Umami link. |
| **Audit log** | Filterable, read-only. |
| **Legal requests** | 5651/KVKK workflow (feature 05). |
| **Contact messages** | Inbox from contact form with status and reply-by-email. |

Admin UX: keyboard friendly, tables with filters/sorting/pagination/CSV export (exports are audited), dangerous actions require typed confirmation.

## User dashboard (`/me`)

Grows per phase (feature 02 lists v1). Final: activity summary, notifications, bookmarks, drafts, subscriptions, wallet (points balance, history), inventory (cosmetics), orders (sandbox), game ratings and recent matches, watchlist, course progress and due flashcards, upcoming events, my listings and messages about them, my bots and their usage/costs, my groups, security status, data/privacy shortcuts.

## Analytics and visitor tracking

**Two layers, both privacy-friendly:**

1. **Umami v3 (self-hosted, cookieless)** for web analytics: page views, unique visitors (daily-rotating hash, no cookies), referrers, countries, devices, browsers, UTM campaigns, custom events (`register_start`, `register_complete`, `thread_create`, `game_start`, `party_join`). Script served from our domain (`/stats/script.js`) to avoid blockers breaking the site and to keep CSP tight. Respects Do Not Track (configurable). Admin sees Umami dashboard via link (Umami has its own login) or embedded share link.
2. **Internal product metrics** from our own DB (`daily_metrics` computed nightly): signups, verification rate, activation (first post within 7 days), retention cohorts (week 1/4/12), DAU/MAU stickiness, content volume by module, moderation volumes and time-to-resolution, top boards, search terms with zero results (to improve content), feature usage.

**Funnels** (admin dashboard): registration funnel (visit register → submit → verify → first post), marketplace funnel (view → message seller), games funnel.

**Explicitly not tracked:** individual browsing histories for marketing, cross-site tracking, fingerprinting, third-party pixels.

**KVKK note:** cookieless aggregate analytics minimises personal data; the privacy notice still describes it ⚖️.

## Operational dashboards (Phase 7/22)

- `/metrics` (internal only) from api/realtime/worker → Prometheus (optional) → Grafana (optional, Phase 22).
- Until then, the admin dashboard shows key numbers by querying services directly.

## Acceptance criteria

- Non-admin hitting `/admin` or `/api/v1/admin/*` gets 404 (not 403, to avoid revealing) and the attempt is logged.
- Every admin mutation creates an audit log entry.
- Feature flag off for a module hides navigation, returns 404 on its routes, and disables its jobs.
- Umami collects page views with no cookies set (E2E checks `document.cookie` and response headers).
