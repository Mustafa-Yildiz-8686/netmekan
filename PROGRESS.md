# PROGRESS

> Updated by the implementing AI at every task and phase gate. The owner reads this to see where things stand.

**Current mode:** Autonomous ("mostly autonomous") — set by the owner on 2026-12-02
**Current phase:** Wrap-up and owner review
**Last updated:** 2026-12-08

## Wrap-up — what is running now

The local production-like stack at http://localhost:8080 was rebuilt on
2026-12-08 with every module below and re-seeded. `migrate deploy` applied all
migrations, the worker fetched 36 news items, and `/tr`, forum, chat, news,
sözlük, polls, debate, games, cinema, market, learn, events and groups returned 200. Docker images: `netmekan-server:local`, `netmekan-server-migrate:local`,
`netmekan-web:local`.

**Verified at wrap-up:** `pnpm lint`, `pnpm typecheck`, `pnpm test` and
`pnpm build` pass; 24 server integration tests pass; the local stack is healthy.

**Owner decisions still blocking public launch:** domain/DNS/VPS/TLS, real email
provider + SPF/DKIM/DMARC, production Turnstile keys, legal review of the
drafted pages ⚖️, admin 2FA enforcement, off-site backups and monitoring, and
the dating module (disabled `dating` flag). FakePay/Stripe/iyzico remain test
mode; real payments are not enabled.

**Known slice-level gaps:** cinema player drift sync, AI forum triggers,
multiplayer chess/clocks/ratings, marketplace saved-search alerts and refunds,
event recurrence/reminders, group boards, automated cross-theme contrast, and
multi-host scaling. Each is listed in its phase report and ADR.

## Phase status

| Phase | Name                       | Status      | Lesson                                                        | Approved   |
| ----- | -------------------------- | ----------- | ------------------------------------------------------------- | ---------- |
| 0     | Foundations                | ✅ complete | [Lesson 00](docs/learning/phase-00-foundations.md)            | autonomous |
| 1     | Shell, design system, i18n | ✅ complete | [Lesson 01](docs/learning/phase-01-shell-design-i18n.md)      | autonomous |
| 2     | Identity                   | ✅ complete | [Lesson 02](docs/learning/phase-02-identity.md)               | autonomous |
| 3     | Profiles & media           | ✅ complete | [Lesson 03](docs/learning/phase-03-profiles-media.md)         | autonomous |
| 4     | Forum + search v1          | ✅ complete | [Lesson 04](docs/learning/phase-04-forum-search.md)           | autonomous |
| 5     | Realtime + notifications   | ✅ complete | [Lesson 05](docs/learning/phase-05-realtime-notifications.md) | autonomous |
| 6     | Moderation + admin         | ✅ complete | [Lesson 06](docs/learning/phase-06-moderation-admin.md)       | autonomous |
| 7     | Hardening, SEO, analytics  | ✅ complete | [Lesson 07](docs/learning/phase-07-production-readiness.md)   | autonomous |
| 8     | Deploy → PUBLIC LAUNCH     | 🟡 local    | [Lesson 08](docs/learning/phase-08-operating.md)              | autonomous |
| 9     | Chat                       | ✅ complete | [Lesson 09](docs/learning/phase-09-chat.md)                   | autonomous |
| 10    | News & newsletter          | ✅ complete | [Lesson 10](docs/learning/phase-10-news.md)                   | autonomous |
| 11    | Sözlük + knowledge         | ✅ complete | [Lesson 11](docs/learning/phase-11-sozluk.md)                 | autonomous |
| 12    | Polls & debate             | ✅ complete | [Lesson 12](docs/learning/phase-12-polls-debate.md)           | autonomous |
| 13    | Games (single) + points    | ✅ complete | [Lesson 13](docs/learning/phase-13-games.md)                  | autonomous |
| 14    | Multiplayer games          | ✅ slice    | [Lesson 14](docs/learning/phase-14-multiplayer.md)            | autonomous |
| 15    | Cinema & watch parties     | ✅ slice    | [Lesson](docs/learning/phase-cinema.md)                       | autonomous |
| 16    | AI bots                    | ✅ slice    | [Lesson](docs/learning/phase-ai-bots.md)                      | autonomous |
| 17    | Marketplace & payments     | ✅ complete | [Lesson 17](docs/learning/phase-17-marketplace.md)            | autonomous |
| 18    | Learning & student hub     | ✅ slice    | [Lesson 15](docs/learning/phase-15-learning.md)               | autonomous |
| 19    | Events & groups            | ✅ slice    | [Lesson 16](docs/learning/phase-16-events-groups.md)          | autonomous |
| 20    | PWA push + Portal theme    | ✅ slice    | [Lesson 20](docs/learning/phase-20-pwa-push-theme.md)         | autonomous |
| 21    | Dating (legal gate)        | ⛔ blocked  | [ADR 0025](docs/adr/0025-scale-and-dating-deferral.md)        | —          |
| 22    | Scale & advanced ops       | ✅ docs/ops | [Lesson 22](docs/learning/phase-22-scale.md)                  | autonomous |

## Phase 0 tasks

- [x] `git init`, `.gitignore`, `.editorconfig`, `README` update, `LICENSE` decision (default "All rights reserved", ADR 0002)
- [x] Toolchain: Node 26.14.0 via nvm, pnpm 12.25.1, Docker check, `.nvmrc`, `engines`, `packageManager`
- [x] Monorepo: pnpm workspaces, Turborepo, `packages/config` (strict TS, ESLint flat config, Prettier), husky + lint-staged + commitlint
- [x] `apps/web`: Next.js 16.4.6 App Router, Tailwind v4, shell page, `/healthz`
- [x] `apps/server`: NestJS 12.6.3 with `api`, `realtime`, `worker` entrypoints; Zod env validation; pino with request IDs; `/healthz` + `/readyz`
- [x] `packages/db`: Prisma 7.10.1, first migration (extensions + `outbox_events`, `feature_flags`, `site_settings`), seed
- [x] `packages/contracts`: Zod + shared types; `HealthResponse`, `ReadyResponse`, `ProblemDetails`
- [x] `infra/compose/compose.dev.yml`: Postgres 18 (5433), Valkey 8, Mailpit, SeaweedFS S3; healthchecks
- [x] Root scripts: `dev`, `db:migrate`, `db:seed`, `lint`, `typecheck`, `test`, `build`, `test:e2e`
- [x] Tests: Vitest unit tests, Testcontainers integration test, Playwright smoke + axe
- [x] CI workflow written (GitHub Actions; not executed, no remote yet)
- [x] Outbox relay skeleton + BullMQ `hello` demo job (visible in worker logs)
- [x] `docs/learning/glossary.md` started; PROGRESS initialised

## Phase 0 report

**What was built.** A runnable monorepo skeleton: Next.js page that server-side
fetches API health; NestJS API with validated config, pino request logging,
RFC 9457 errors, liveness/readiness; realtime Socket.IO process; BullMQ worker
with outbox relay skeleton; Prisma schema/migration/seed; Docker data services;
tests and CI definition.

**Deviations.** NestJS 12 (ESM-only), Prisma 7.10.1 (8 is RC), TypeScript 6.0.3
(typescript-eslint does not support 7 yet), Node 26.14.0. See ADR 0001.

**Metrics.** 13 unit tests, 2 integration tests, 3 E2E tests, 1 migration,
4 extensions, 3 tables. All local quality commands green.

**Lesson:** [Phase 0](docs/learning/phase-00-foundations.md).
**ADRs:** [0001](docs/adr/0001-runtime-and-major-versions.md),
[0002](docs/adr/0002-local-git-and-licence-default.md),
[0003](docs/adr/0003-health-endpoints-and-dev-proxy.md).

## Phase 1 tasks

- [x] Design tokens (Modern light/dark) + automated contrast tests
- [x] `packages/ui` components: Button, Input, Textarea, Card, Avatar, Dialog,
      Dropdown, Tabs, Toast, Skeleton, Pagination, EmptyState
- [x] Layout: top bar, left rail, right column, footer, mobile bottom nav, drawer
- [x] next-intl with `/tr` `/en`, locale detection, switcher
- [x] Theme + mode switcher with no-flash script and cookie
- [x] Static page skeletons: about, contact, rules, privacy, terms, cookies,
      accessibility, credits, faq, security, status, how-it's-built, legal/5651
- [x] Error pages (403, 404, 500), skip link, `/dev/ui` component gallery
- [x] Playwright + axe on all pages (10 E2E tests)
- [x] CSP nonce middleware in Report-Only mode + report collector
- [x] Lesson 01, glossary additions, phase report

## Phase 1 report

**What was built.**

- `packages/i18n`: 218 keys in Turkish and English, strict key-completeness test,
  locale casing helpers, `Intl` number formatting.
- `packages/ui`: 12 component families on Radix primitives, semantic tokens,
  light/dark Modern theme, 22 contrast assertions (WCAG AA).
- App shell: sticky header, global search placeholder, left rail, right context
  rail, footer, mobile bottom navigation and drawer, skip link, active states.
- Localized routes `/tr` and `/en` with cookie/`Accept-Language` negotiation,
  route-preserving language switcher, `hreflang` alternates, translated metadata.
- Theme/mode switcher (`nm_theme`, `nm_mode`) with a CSP-nonced pre-paint script;
  no white flash for dark-mode users (E2E verifies computed background).
- 14 static page skeletons in both languages, marked TASLAK/DRAFT where legal
  review is required; contact form visibly disabled until Phase 2.
- 403, 404 and 500 pages; 404 is a full document with correct `lang` and
  `noindex`.
- CSP Report-Only with per-request nonce + `/api/v1/csp-report` collector;
  security headers (nosniff, Referrer-Policy, Permissions-Policy, COOP,
  X-Frame-Options, HSTS in production).
- `/dev/ui` gallery for visual and keyboard checks in development.

**Deviations from plan.**

- Added `nm_mode` alongside `nm_theme` so a theme can have independent
  system/light/dark modes; documented in the cookie page.
- Added a root layout and `x-locale` header so error/404 pages also have a
  correct `lang`. The `[locale]` layout is now a nested layout.
- 404 uses Next's experimental `globalNotFound` (`app/global-not-found.tsx`)
  because Next 16's normal `notFound()` shell bypasses the root layout and drops
  `<html lang>`. See ADR 0004.
- `packages/ui` is a source-only workspace package (Next transpiles it) instead
  of a separately compiled package.
- Static pages use explicit routes plus a shared `StaticPageView` and
  `staticPageMetadata` helper, rather than 12 fully duplicated page files.
- `pnpm test:e2e` runs against a production build (`next start`) because Next dev
  HMR can destroy the page context while axe is analysing. CI builds before E2E.

**Known issues / deferred.**

- S3: CSP is Report-Only by design; enforcement is Phase 7 after reviewing
  reports.
- S4: `next start` warns that `output: "standalone"` prefers the standalone
  server; production will use the standalone entrypoint in Docker (Phase 8).
- S4: Native Node warnings from Next dev (MaxListeners) appear during long dev
  sessions; they do not occur in production tests.
- S3: Lighthouse CI is not automated yet. A manual Lighthouse 13.6 run on `/tr`
  scored **1.00 (100)** for accessibility; axe + manual keyboard test pass.
  Lighthouse CI arrives in Phase 7.
- S4: Contact form, search, notifications and module routes are intentionally
  disabled/coming-soon.
- S4: 404 relies on an experimental Next flag; revisit when the behaviour is
  stable.

**Metrics.** 38 unit tests (22 token-contrast, 3 i18n, 13 server), 2 integration
tests, 10 E2E tests (including axe on shell/static/404 pages), 218 translation
keys, 34 prerendered pages, 12 component families, 4 ADRs. Lighthouse 13.6
accessibility score: **1.00 (100)** on `/tr`. `pnpm lint`, `pnpm typecheck`,
`pnpm test`, `pnpm build` and production-mode E2E pass.

**Time spent.** One autonomous agent session on 2026-12-02 after Phase 0.

**Lesson:** [Phase 1 — Rendering, design systems, accessibility and two languages](docs/learning/phase-01-shell-design-i18n.md).
**ADR:** [0004 — UI package, locale delivery and no-flash theming](docs/adr/0004-ui-i18n-theming.md).

### Manual test checklist (owner, ~15 min)

1. `docker compose -f infra/compose/compose.dev.yml up -d` and `pnpm dev`.
2. Open http://localhost:3000. It should redirect to `/tr` (Turkish browser) or
   `/en`; the page shows the shell, not just a bare heading.
3. Open `/tr/about` and click `EN` in the header. The URL becomes `/en/about`
   and the heading becomes "About".
4. Open the theme menu (sun/moon icon), choose Dark, reload. The page stays dark
   with no white flash.
5. Press Tab from the top: the first focusable element is "İçeriğe geç"; Enter
   moves focus to the main content.
6. Visit every footer page (`Hakkımızda`, `İletişim`, `Kurallar`, `Gizlilik`,
   `Kullanım Koşulları`, `Çerezler`, `Erişilebilirlik`, `Kaynaklar`, `Güvenlik`,
   `SSS`, `Nasıl yapıldı?`, `5651`). Each should load in Turkish; switch to
   English and check at least three of them.
7. On `/tr/contact`, the form is visibly disabled and explains that it opens in
   Phase 2.
8. Visit `/tr/nope`. It returns a 404 page with "Burada bir şey yok"; view source
   and check `<html lang="tr">`.
9. Visit `/tr/dev/ui`. Try the dialog, dropdown, tabs, toast and pagination with
   keyboard only. The dialog should trap focus and Escape should close it.
10. Resize the browser to mobile width. Use the bottom navigation and open the
    menu drawer; close it with Escape.
11. `curl -I http://localhost:3000/tr` and find `content-security-policy-report-only`,
    `x-content-type-options`, `referrer-policy`, `permissions-policy`.
12. Run `pnpm lint && pnpm typecheck && pnpm test && pnpm build`.
13. Stop the dev server, keep the data services running, run `pnpm test:e2e`
    (Playwright starts the API and production web build) and confirm all tests
    pass.

## Phase 2 tasks

- [x] Read `features/01-identity-accounts.md`
- [x] Data model: users, sessions, auth tokens, roles, permissions, login
      attempts, consents, audit log, blocked email domains
- [x] Registration with 18+ gate, terms/privacy consent, Turnstile test keys,
      honeypot, disposable email blocklist, neutral existing-email response
- [x] Login, logout, session cookies (`__Host-nm_session`), rotation, revocation
- [x] CSRF token + Origin/Sec-Fetch-Site checks
- [x] Valkey sliding-window rate limiter + login failure counter
- [x] Email verification + password reset via Mailpit/Nodemailer
- [x] PolicyService + RBAC + permission decorator + route meta-test
- [x] Audit log writer
- [x] Session security page (`/me/sessions`) with revoke current/others
- [x] Seed owner account (credentials printed once)
- [x] Auth pages in Turkish/English: login, register, verify, forgot, reset,
      check-email
- [x] TOTP 2FA + recovery codes (encrypted seed, replay protection, pending sessions)
- [ ] Passkeys (2b) — deferred, explicitly scheduled separately
- [x] Email/username/password change flows, new-device login email, HIBP flag
- [x] Data export and account deletion (30-day grace, worker purge)
- [x] Contact form enabled (captcha + mail)
- [ ] Real Turnstile widget + CAPTCHA UI after failed logins — owner keys, Phase 7/8
- [x] Full authz metadata test + security integration suite (CSRF, fixation,
      enumeration, brute force, replay, lifecycle); ZAP baseline deferred
- [x] Lesson 02, glossary, phase report

## Phase 2 report

**What is built.**

- Identity schema and six migrations: users, sessions, auth tokens, roles,
  permissions, role-permissions, login attempts, consents, audit log, email
  domain blocks, MFA tables and username history.
- Argon2id passwords; 18+ birth-date check; terms/privacy consent rows;
  disposable email blocklist; honeypot; time heuristic; Turnstile server
  verification with a development-only bypass; optional HIBP k-anonymity check.
- Registration returns the same neutral response for a new or existing email;
  existing accounts receive an "account exists" email.
- Email verification (single-use hashed token, 24 h) and password reset (single
  use, 30 min) via Mailpit; reset revokes every session and auto-logs-in.
- Login with email or username, optional remember-me, session fixation rotation,
  session list/revoke, login failure counters and rate limits.
- `__Host-nm_session` (Secure, HttpOnly, SameSite=Lax, Path=/) and
  `__Host-nm_csrf` (not HttpOnly) cookies; CSRF header + cookie + HMAC +
  Origin/`Sec-Fetch-Site` checks. CSRF is also required when a logged-in session
  calls a public endpoint such as login.
- TOTP 2FA with AES-256-GCM encrypted seeds, ±30 s tolerance, replay rejection,
  10 hashed single-use recovery codes, notifications, and pending sessions that
  expose no data until the second factor completes.
- Account security page: MFA status/setup/disable, password change, email change
  with confirmation to the new address and notice to the old, username change
  once per 30 days with old-name reservation, JSON data export, deletion with a
  30-day grace period and login cancellation.
- New-device login email; forced password change for the seeded owner; MFA
  change notifications; repeatable worker job that anonymises expired deletions.
- Contact form with honeypot, timing check, Turnstile and 3/hour/IP; messages go
  to `CONTACT_INBOX` with `Reply-To`.
- Global `AuthGuard`/`CsrfGuard`; `@Public`/`@RequirePermission`; route metadata
  test; audit rows with hashed IPs; 383 translation keys in tr/en.
- Seed: 4 roles, 10 permissions, 12 blocked email domains, owner account
  (password printed once, must change on first login).

**Deviations from the plan.**

- Registration does not create a session; the user verifies email and then logs
  in. This is simpler and avoids returning different response shapes for
  existing emails (ADR 0005).
- Email sending is synchronous until the Phase 5 queue. A failed send never rolls
  back an account.
- Data export is a JSON email attachment, not a worker-built ZIP with media; the
  full archive arrives with the media pipeline in Phase 3/4.
- Contact messages are emailed, not stored in a database inbox; the admin inbox
  arrives with Phase 6.
- Deleting an account anonymises identity fields; forum content does not exist
  yet, so its fate remains a ⚖️ policy decision for Phase 4.
- Passkeys (2b), the real Turnstile widget and ZAP automation are deferred with
  explicit triggers (owner keys, Phase 7/8, tooling decision).

**Known issues.**

- S2: Passkeys are not available yet (Phase 2b).
- S3: Turnstile uses Cloudflare test keys + `dev-bypass`; the real widget is
  required before public launch. The API enforces CAPTCHA after 3 failures and
  the dev UI sends the bypass token, but there is no visible challenge widget.
- S3: Session loads hit PostgreSQL; the Valkey cache is still to come.
- S3: HIBP is off by default (`HIBP_ENABLED=false`) and fails open if the API is
  unreachable; monitor logs before enabling in production.
- S3: ZAP baseline was not run automatically; the integration suite covers the
  auth attack cases. ZAP remains a launch-readiness task.
- S4: `pnpm test:e2e` requires Mailpit + Postgres + Valkey for the auth test.
- S4: `next start` warns with `output: "standalone"`; production will use the
  standalone server in Phase 8.

**Metrics.** 47 unit tests (22 server, 22 UI contrast, 3 i18n), 8 integration
tests, 11 E2E tests (auth journey + axe on shell/static/auth/security pages),
383 translation keys, 6 component families added in Phase 2 UI, 5 migrations.
Quality commands green on 2026-12-02.

**Time spent.** One autonomous agent session on 2026-12-02 after the owner's
checkpoint approval.

**Lesson:** [Phase 2 — Identity on the web](docs/learning/phase-02-identity.md).
**ADR:** [0005 — Authentication core, sessions and CSRF](docs/adr/0005-auth-sessions-csrf.md),
[0006 — Second factors, account lifecycle and abuse controls](docs/adr/0006-mfa-and-account-lifecycle.md).

### Manual test checklist (owner, ~15 min)

1. Start services and `pnpm dev`; open `/tr/register`.
2. Register with a fresh email, a real-looking username, password ≥ 10 chars,
   birth date before 2008, both consent checkboxes.
3. You are redirected to “E-postanı kontrol et”. Open Mailpit
   (http://localhost:8025), open the verification email and click the link.
4. The verification page says the address is verified. Log in at `/tr/login`.
5. The header shows your display name; open `/tr/me/security`. Enable two-factor
   authentication: scan the QR code with an authenticator app (or enter the
   secret), then enter the 6-digit code. Save the recovery codes.
6. Log out and log in again. You should see the 2FA form, not the home page.
   Enter the current authenticator code; also try using one recovery code once
   and confirm it cannot be reused.
7. On `/tr/me/security`, change your password. The current session stays, other
   devices are logged out, Mailpit receives a “password changed” email.
8. Change your email to a fresh address. Open Mailpit, click the confirmation
   link, then log in with the new address. The old address also gets a notice.
9. Change your username; the old name should be reported as reserved on a new
   registration form. A second change within 30 days must be rejected.
10. Request a data copy. Mailpit receives an email with a JSON attachment; open
    it and confirm it contains your profile, sessions and consents.
11. Request account deletion (type `DELETE`). You are logged out. Log in within
    30 days and confirm the account is restored and a “deletion cancelled” email
    arrives.
12. Open `/tr/contact`, send a message. Mailpit receives it at
    `owner@netmekan.local` with your address as `Reply-To`.
13. Open DevTools → Application → Cookies. Check `__Host-nm_session` is Secure,
    HttpOnly, SameSite=Lax, Path=/, and `__Host-nm_csrf` is readable.
14. Log out, then from the terminal call `POST /api/v1/auth/logout` with the
    session cookie but **without** `X-CSRF-Token`; expect 403.
15. `pnpm lint && pnpm typecheck && pnpm test && pnpm build`, then
    `pnpm test:e2e` with the data services up; run a keyboard-only pass over
    `/tr/login`, `/tr/me/security`, `/tr/contact`.

## Phase 3 tasks

- [x] Profile fields + privacy settings on `users`; public profile page
- [x] Follow/unfollow, block/unblock, mute/unmute with API enforcement
- [x] Member directory with search and cursor pagination
- [x] Dashboard v1 (`/me`): completeness, counts, security, recent media
- [x] Profile settings UI + avatar/banner upload
- [x] S3 storage wrapper (SeaweedFS dev), bucket bootstrap, presigned PUT
- [x] Media worker: magic bytes, pixel limit, EXIF stripping, WebP variants,
      SHA-256/perceptual hash, quotas, orphan cleanup
- [x] Public/private media serving with cache and `nosniff` headers
- [x] Unit test for EXIF stripping and renamed-PHP rejection
- [x] Integration tests for profile privacy, follow and block
- [x] Lesson 03, glossary, phase report
- [ ] Hover cards, profile activity tabs backed by content (Phase 4+)
- [ ] Signed private URLs for DM/dating recipients (later modules)
- [ ] Caddy public-media serving (Phase 8)

## Phase 3 report

**What is built.**

- Profile fields on `users` (bio, pronouns, location, website, links, signature,
  privacy switches, DM policy) with `PATCH /me/profile`; public profile
  `/u/:username` returns viewer state (self/following/muted/blocked/canDm).
- Follow, block and mute tables and endpoints; block removes follows both ways
  and makes the profile a 404 for the blocked user; member directory with
  case-insensitive search and keyset pagination; dashboard v1 with completeness,
  counts, MFA/session status and recent media.
- S3 storage wrapper with automatic bucket creation in development; presigned
  PUTs to a temp key in the private bucket; completion verifies size and type
  via HEAD before enqueueing.
- Dedicated BullMQ `media` queue and worker: magic-byte detection, 40 MP limit,
  auto-orient, WebP variants (avatar 64/128/256/512, banner 800/1600, post
  thumb/md/lg), EXIF/GPS stripping, SHA-256 and average hash, quota by trust
  level, orphan cleanup every 6 h.
- Public media serving with a one-year immutable cache and `nosniff`; private
  media owner-only for now.
- Profile settings UI with client-side square/wide crop, canvas WebP encode,
  direct browser PUT and status polling; avatar/banner auto-attach; dashboard and
  members pages; navigation entry.
- Tests: media processor unit tests (EXIF empty, PHP renamed to `.jpg` rejected),
  integration tests for profile privacy/follow/block, E2E profile edit through
  the UI and axe on new pages.

**Deviations from the plan.**

- Profile fields live on `users`, not a separate `profiles` table; 1:1 fields did
  not justify a join (ADR 0007).
- Public media is streamed through the API in development rather than served by
  Caddy/S3; production keeps the same URL shape behind Caddy (Phase 8).
- Post uploads have API/worker support but no composer UI yet; the forum phase
  uses it.
- Activity tabs show an empty state until forum content exists.
- Hover cards and signed private-media recipients are deferred with their
  modules.

**Known issues.**

- S3: a stuck worker leaves media in `processing`; retries exist, but an operator
  should check the worker log. A reconciliation job can be added later.
- S3: public media URLs are UUIDv7-based and unguessable enough for public
  images; they must never be used for private media.
- S3: SeaweedFS CORS currently allows the development origin; production bucket
  CORS must be restricted to the site origin.
- S4: E2E does not start the worker, so avatar processing is covered by unit
  tests and the manual checklist instead of Playwright.

**Metrics.** 49 unit tests (24 server, 22 UI contrast, 3 i18n), 9 integration
tests, 11 E2E tests, 472 translation keys, 6 migrations, 3 new tables
(`follows`, `blocks`, `mutes`) plus `media`. Quality commands green on 2026-12-02.

**Time spent.** One autonomous agent session on 2026-12-02.

**Lesson:** [Phase 3 — Profiles, social graphs and files](docs/learning/phase-03-profiles-media.md).
**ADR:** [0007 — Profiles, social graph and the media pipeline](docs/adr/0007-profiles-social-media.md).

### Manual test checklist (owner, ~15 min)

1. Start the data services and `pnpm dev`; log in and open `/tr/me`. Check the
   completeness bar, counts and security card.
2. Open `/tr/me/settings`. Change the display name, bio, location and signature;
   save. Reload and confirm the values persist.
3. Upload an avatar (any photo). Watch DevTools → Network: presigned PUT to
   :8333, then polling until ready. The avatar appears on `/tr/me/settings` and
   `/tr/u/<username>`.
4. Upload a banner; confirm it appears as the cover on your profile.
5. Open `/tr/members`, search for another account, open its profile, follow it.
   Your dashboard follower/following counts should change.
6. From the other account (or a private window), block/unblock and confirm the
   blocked viewer sees "Profil bulunamadı" and cannot follow.
7. Set `profileVisible=false` in settings; log out and open your profile: 404.
   Log in and it is visible again.
8. Use `curl`/Adminer to inspect `media`: status `ready`, dimensions, sha256,
   variants. Open the public bucket in the SeaweedFS UI and confirm no temp file
   remains.
9. Download a stored variant and inspect it with `exiftool` or Python PIL: no
   EXIF/GPS.
10. Try uploading a text file renamed `.jpg` through `curl`; the worker must mark
    it `failed` with `unsupported file type`.
11. `pnpm lint && pnpm typecheck && pnpm test && pnpm build`, then
    `pnpm test:e2e`; run a keyboard pass over `/tr/members`, `/tr/u/<username>`
    and `/tr/me/settings`.

## Phase 4 tasks

- [x] Forum schema: categories, boards, threads, posts, revisions, tags,
      reactions, bookmarks, subscriptions, read state, drafts, polls
- [x] Seed initial board map + welcome thread
- [x] `packages/markdown`: CommonMark/GFM, mentions, emoji, code highlighting,
      sanitisation and XSS corpus tests
- [x] Thread/post/reaction/bookmark/subscription/read-state/poll APIs
- [x] markdown editing with preview, tags and poll composer
- [x] Basic moderator actions (lock/pin/feature/delete) with audit
- [x] Turkish full-text search with accent folding, GIN indexes and headlines
- [x] Forum UI: index, board, thread, composer, search, home latest feed
- [x] JSON-LD and canonical metadata for thread pages
- [x] Load-test seed script and EXPLAIN notes
- [x] Integration + E2E coverage, lesson, glossary, ADR, report
- [ ] Drafts autosave UI, structured quotes/oneboxes, Shiki (later polish)
- [ ] Moderation queue and held-content approval UI (Phase 6)
- [ ] Realtime new-reply banner (Phase 5) and notification fan-out (Phase 5)
- [ ] Trending cache job (optimisation)

## Phase 4 report

**What is built.**

- Forum data model with categories, boards, threads, posts, revisions, tags,
  reactions, bookmarks, subscriptions, read states, drafts and polls. Separate
  migrations add generated `tsvector` columns and custom `tr_unaccent` config.
- Seed data for the full initial board map plus a welcome thread and poll-ready
  structures.
- `@netmekan/markdown` package: `markdown-it` + `sanitize-html`, raw HTML off,
  strict allow-list, safe links, media-only images, mentions, emoji, GFM task
  lists and `highlight.js` code blocks. 20 tests including an XSS corpus.
- APIs for categories/index, board threads, thread detail, create thread/reply,
  edit/delete, reactions (idempotent), bookmarks, subscriptions, read state,
  poll voting, revisions, moderation and search.
- TL0 links/images are held (`is_held`) and hidden from lists; deleted replies
  render a placeholder; edits after five minutes create revisions.
- Turkish full-text search: `websearch_to_tsquery`, `ts_rank_cd`, escaped
  `ts_headline`, board/author filters, threads/posts/users tabs.
- UI: `/forum`, `/forum/b/:slug`, `/forum/t/:publicId`, `/forum/new`,
  `/search`; responsive thread page with reactions, poll, reply composer,
  preview and moderation controls; home latest feed; header search and create.
- Server-rendered thread metadata + `DiscussionForumPosting` JSON-LD.
- Load-test script (`seed:load`), EXPLAIN notes in Lesson 04.

**Deviations from the plan.**

- `highlight.js` instead of Shiki (synchronous, smaller); the renderer boundary
  allows a later swap (ADR 0008).
- English content uses the Turkish text-search config for now; per-row language
  config is a later tuning step.
- Search pagination uses an offset cursor; forum pages use numbered pages.
- Thread view counts increment per page view; a debounced/unique view counter
  can come with analytics (Phase 7/22).
- The moderation queue, drafts autosave and realtime banner are split into their
  later phases rather than half-built here.

**Known issues.**

- S3: a concurrent reply can collide on `post_number`; the unique constraint
  rejects it. A retry/`FOR UPDATE` refinement is pending.
- S3: board/post counters can drift after manual SQL or failed jobs; a
  reconciliation query is documented.
- S3: search quality for English content is weaker due to Turkish stemming.
- S4: search headlines allow only `<mark>`; any future highlight format must go
  through the same escaping.
- S4: no cache layer for thread pages yet; p95 target needs Phase 22 load work.

**Metrics.** 69 unit tests (24 server, 20 markdown, 22 UI contrast, 3 i18n),
10 integration tests, 11 E2E tests, 544 translation keys, 9 migrations.
Quality commands green on 2026-12-03.

**Time spent.** Autonomous session on 2026-12-03.

**Lesson:** [Phase 4 — The forum, Markdown and search](docs/learning/phase-04-forum-search.md).
**ADR:** [0008 — Forum core, Markdown, polls and search](docs/adr/0008-forum-markdown-search.md).

### Manual test checklist (owner, ~15 min)

1. Open `/tr/forum`; browse categories and open `Yazılım & Programlama`.
2. Open the seeded welcome thread in `Tanışma & Kahve`; check the post, poll and
   reactions.
3. Log in, create a thread with bold text, a mention, a code block, tags and a
   poll. The preview must render before posting.
4. Try posting `<script>alert(1)</script>` and a `javascript:` link; view source
   and confirm they are inert.
5. Reply to your thread; check quote, reaction, bookmark and subscribe buttons.
6. Lock/pin the thread as owner/moderator; a locked thread must reject replies.
7. Use the header search for a word from your thread; switch between threads,
   posts and users tabs.
8. Search `İSTANBUL` and `istanbul` against an “İstanbul” thread; both must find
   it.
9. Run `LOAD_THREADS=200 LOAD_POSTS_PER_THREAD=20 pnpm --filter @netmekan/db
seed:load`, check search timing, then clean with `LOAD_CLEAN=1`.
10. `pnpm lint && pnpm typecheck && pnpm test && pnpm build`, then
    `pnpm test:e2e`; keyboard-only pass over `/tr/forum`, a thread and
    `/tr/forum/new`.

_(Owner notes from manual testing; addressed first in the next session.)_

## Phase 5 tasks

- [x] Socket.IO gateway at `/ws` with cookie auth, Origin check, Redis adapter
- [x] Rooms `user:{id}` / `thread:{id}`, join validation and per-socket limits
- [x] Presence sorted set, heartbeat and right-rail live count
- [x] Redis emitter for API/worker events; live `thread:post` banner
- [x] Notification schema, preferences and retention job
- [x] Triggers: reply, quote, mention, reaction, follow, watched thread
- [x] Block/mute filtering, self-filter, in-app preference filter
- [x] Bell with live unread count, latest dropdown, `/notifications` page,
      `/me/notifications` preference matrix, mark all read
- [x] Integration tests for notifications/blocks/preferences; manual socket test
- [ ] Email delivery, digests, signed unsubscribe, `List-Unsubscribe` (deferred)
- [ ] Notification grouping/batching UI (schema ready)
- [ ] Outbox-driven fan-out (current fan-out is synchronous)
- [ ] Push subscriptions (Phase 20)

## Phase 5 report

**What is built.**

- Authenticated Socket.IO gateway at `/ws`, WebSocket-first with polling
  fallback, Origin validation, session cookie lookup through `SessionService`,
  `user:{id}` and `thread:{id}` rooms, thread join authorisation (held/deleted
  content hidden), per-socket event limits.
- Redis adapter for multi-instance fan-out and `RealtimePublisher` (Redis
  emitter) for API/worker events. Live `thread:post` events drive a new-reply
  banner on thread pages.
- Presence via a Valkey sorted set with 30 s heartbeats, stale cleanup and live
  count in the right rail.
- Notification schema and preferences; triggers for reply, quote, mention,
  reaction, follow and watched-thread subscribers. Blocks/mutes and self are
  filtered; per-type in-app preference is respected.
- Bell with live unread count and latest five, full `/notifications` page with
  all/unread filter and cursor, `/me/notifications` matrix (in-app/email/push;
  push disabled until Phase 20), mark-all-read.
- Daily retention job deletes notifications older than 90 days.
- Integration tests for reply/reaction/follow notifications, blocked mentions
  and preference suppression; manual two-user socket test verified `thread:post`
  and `notif:new` within the target latency.

**Deviations from the plan.**

- Notification fan-out is synchronous in the creating request (small fan-out),
  not via the outbox/worker. Rows are durable and the API shape will not change
  when this moves. Email delivery is deferred.
- Notification grouping uses `group_key` in the schema but rows are not collapsed
  yet.
- Presence is a count, not a per-room list; typing indicators are deferred.
- The realtime process exposes the standard health endpoint, not custom metrics
  yet.

**Known issues.**

- S3: presence is approximate for tabs killed without a disconnect.
- S3: realtime rate limits are per socket, not shared across instances.
- S3: if Redis is unavailable, live events are lost (rows remain; bell resyncs on
  reload).
- S3: email notifications are not implemented, so mention/reply email
  preferences currently only affect future delivery.
- S4: two realtime instances share events via Redis, but there is no automated
  multi-instance test yet.

**Metrics.** 69 unit tests, 11 integration tests, 11 E2E tests, 578 translation
keys, 10 migrations. Quality commands green on 2026-12-03.

**Lesson:** [Phase 5 — Realtime, notifications and background work](docs/learning/phase-05-realtime-notifications.md).
**ADR:** [0009 — Realtime foundation and notifications](docs/adr/0009-realtime-notifications.md).

### Manual test checklist (owner, ~10 min)

1. Log in as user A in a normal window and user B in a private window.
2. Open the same thread in both. Reply from B; A's thread should show a “1 yeni
   yanıt” banner within ~2 seconds, and A's bell count should increase.
3. Open A's bell; the reply notification links to the post. Mark all read and
   reload; the count stays zero.
4. Block B from A's profile, then mention A from B; no notification should
   appear.
5. Open `/tr/me/notifications`; disable in-app replies. Reply again from B; the
   bell should not change.
6. Follow A from B; A receives a follow notification.
7. Check the right rail online count; close one tab and watch it drop after the
   heartbeat window.
8. Stop the realtime process, reply, and confirm the page still works; restart
   it and confirm the socket reconnects.
9. `pnpm lint && pnpm typecheck && pnpm test && pnpm build`, then
   `pnpm test:e2e`; keyboard pass over the bell and notification pages.

_(Owner notes from manual testing; addressed first in the next session.)_

## Phase 6 tasks

- [x] Report schema/API with idempotency, rate limit and moderator queue
- [x] Held content queue and approve/delete actions
- [x] Sanctions (note/warning/mute/suspension/ban) with immediate session effects
- [x] Word filters with Turkish/leet normalisation and block/flag actions
- [x] Reputation ledger, automatic badges and badge seeds
- [x] Admin dashboard KPIs, user search/detail/update, flags, audit log
- [x] Legal request intake and staff workflow (policy text ⚖️ owner)
- [x] Admin UI with server-side 404 guard and `noindex`
- [x] Feature-flag enforcement for the forum API
- [x] Report button on forum posts
- [x] Integration tests for filters, reports, sanctions and admin 404
- [ ] Admin 2FA enforcement (known gap, launch checklist)
- [ ] Bulk delete-and-ban, appeals workflow, shadow limits
- [ ] Contact DB inbox, site settings editor, CSV exports, Bull Board
- [ ] Public moderation log/transparency report (⚖️ policy)

## Phase 6 report

**What is built.**

- Reports: one row per reporter/target (idempotent), reason/details, open queue,
  claim/resolve/dismiss, reporter notification, audit rows.
- Held content: threads and replies flagged by TL0 links or word filters;
  moderator approve/delete queue.
- Sanctions: note, warning, mute, suspension and ban with reason/rule/points/
  duration; suspension/ban update user status and revoke all sessions; mute
  blocks posting/reactions; revoke restores access only when no active
  suspension/ban remains; notifications to the sanctioned user.
- Word filters: global/board scope, block/flag/replace, normalisation that folds
  Turkish case, diacritics, separators, leetspeak (`s.a.l.a.k` caught).
- Reputation ledger and cached total; automatic badges welcome, first-post,
  autobiographer; seeded founding-member; profile badge data available to admin.
- Admin API/UI: dashboard KPIs, user search/detail (sessions, MFA, sanctions,
  badges, reports), role/trust/verify updates, sanctions, feature flags, audit
  log, legal requests. `/admin` uses a server-side guard and returns 404 to
  non-staff; API logs `admin.forbidden`.
- Feature flags: forum API returns 404 when `forum` is off; admin toggle
  invalidates the Valkey cache.
- Report button on forum posts; moderator UI for reports/held/filters/legal.

**Deviations from the plan.**

- Admin 2FA is visible but not enforced yet. The plan requires it; enforcing it
  without locking the owner out needs an enrolment flow and a recovery path
  (Phase 7 launch checklist).
- Moderation queue covers reports and held content; appeals, legal deadlines,
  bulk spam cleanup and shadow limits are deferred.
- Reputation caps and diminishing returns are not implemented; the ledger is
  ready for them.
- Feature-flag off hides the forum API but not yet the navigation entry.
- Contact messages remain email-only (no DB inbox).

**Known issues.**

- S2: admin 2FA enforcement missing (must be completed before public launch).
- S3: moderators cannot be scoped to a single board yet.
- S3: `replace` word filters are treated as `flag` until the editor applies
  replacements.
- S3: revocation of a suspension does not notify the user yet.
- S4: reputation caps/farming resistance need tuning with real data.

**Metrics.** 69 unit tests, 12 integration tests, 11 E2E tests, 653 translation
keys, 11 migrations. Quality commands green on 2026-12-03.

**Lesson:** [Phase 6 — Trust, safety and administration](docs/learning/phase-06-moderation-admin.md).
**ADR:** [0010 — Moderation, sanctions, reputation and admin v1](docs/adr/0010-moderation-admin.md).

### Manual test checklist (owner, ~15 min)

1. Log in as a normal member and open `/tr/admin`; expect a 404. Do the same for
   `/api/v1/admin/dashboard`.
2. Promote a test account to moderator (or use the owner), clear the policy
   cache, and open `/tr/admin/reports`.
3. Report a forum post; the report appears in the queue. Claim and resolve it;
   the reporter gets a system notification.
4. Create a word filter `salak` → block. Try posting `s.a.l.a.k`; expect a
   rejection. Change it to flag and confirm the post waits in Held content.
5. Mute a user; their next post returns 403. Suspend them; their session is
   rejected. Revoke and log in again.
6. Open `/tr/admin/users`, search for a user, change trust/role, verify email,
   and apply a warning.
7. Toggle the `forum` feature flag off; `/tr/forum` and its API return 404. Turn
   it back on.
8. Like a post from another account and check the reputation event/total in
   `psql`.
9. Submit a legal request via `POST /api/v1/legal/5651` and review it in
   `/tr/admin/legal`.
10. `pnpm lint && pnpm typecheck && pnpm test && pnpm build`, then
    `pnpm test:e2e`.

_(Owner notes from manual testing; addressed first in the next session.)_

## Phase 7 tasks

- [x] Enforce CSP with nonces; security headers + E2E header test
- [x] `security.txt`, dependency overrides and high-severity audit gate
- [x] ASVS L2 checklist and known-gaps file
- [x] `/metrics` Prometheus endpoint + daily metrics job/admin table
- [x] robots.txt, sitemap with hreflang, canonical metadata, noindex private pages
- [x] JSON-LD for home/profiles (threads already), default OG image
- [x] PWA manifest, icons, offline page, service worker registration
- [x] Legal drafts: privacy, terms, rules, cookies, security, accessibility, 5651
- [x] Public 5651 request form with rate limit
- [x] Backup + restore scripts; successful restore drill; runbook
- [x] Lighthouse/performance notes and lesson 07
- [ ] Umami and error tracker (owner accounts/infrastructure)
- [ ] ZAP full scan and securityheaders.com grade after deployment
- [ ] Lighthouse CI on the deployed environment
- [ ] Admin 2FA enforcement (launch checklist gap)
- [ ] Final legal approval ⚖️

## Phase 7 report

**What is built.**

- CSP enforced with a per-request nonce, `strict-dynamic`, `object-src 'none'`,
  `frame-ancestors 'none'`, `base-uri 'self'` and the report collector. Security
  headers asserted by E2E; HSTS only in production.
- Dependency overrides for `ws` and `effect`; `pnpm audit --audit-level high`
  passes (3 moderate findings remain, documented).
- `security.txt`, ASVS L2 checklist with statuses and known gaps.
- `/api/v1/metrics` Prometheus text (optional bearer token), daily metrics table
  and worker snapshot job, admin metrics table.
- Environment-aware robots, sitemap with static/board/thread URLs and hreflang,
  canonical metadata, noindex on private/search routes, WebSite/ProfilePage
  JSON-LD and a default OG image.
- PWA: manifest, 192/512/maskable icons, apple touch icon, offline page,
  production-only service worker caching offline/static assets.
- Legal drafts (privacy, terms, rules, cookies, security, accessibility, 5651)
  with explicit DRAFT notices, paragraph rendering, and a rate-limited public
  5651 intake form.
- Backup/restore scripts with a successful local drill (users/threads restored),
  backup retention, `.gitignore` for dumps and a production runbook.
- Phase 7 lesson and ADR.

**Deviations from the plan.**

- Umami, error tracking (Sentry/GlitchTip) and Lighthouse CI need external
  accounts/infrastructure; the internal metrics seam and docs are in place.
- ZAP full scan and securityheaders.com grading require a deployed URL.
- Service worker intentionally caches only static assets + offline page; no
  authenticated/API caching.
- Admin 2FA enforcement remains open (see known issues).

**Known issues.**

- S2: admin 2FA is not enforced yet (launch blocker).
- S3: 3 moderate dependency advisories remain (high/critical clean).
- S3: legal texts are drafts and need ⚖️ owner/lawyer review.
- S3: `security.txt` uses placeholder domain/email until the domain is chosen.
- S3: Lighthouse numbers are not automated; run manually on a production build.
- S4: service worker registration is production-only, so local dev does not
  exercise it by default.

**Metrics.** 69 unit tests, 12 integration tests, 12 E2E tests, 666 translation
keys, 12 migrations. Quality commands green on 2026-12-03. Backup drill:
users/threads restored successfully. Lighthouse 13.7 (production build, mobile):
home 98/100/100, thread 90/100/100, profile 97/100/100 for
performance/accessibility/best-practices; SEO is 58–66 locally because robots
intentionally disallows indexing outside production. ZAP baseline: 0 failures,
13 warnings (dev CSP wildcard, dev bundles, optional COEP).

**Lesson:** [Phase 7 — Production readiness](docs/learning/phase-07-production-readiness.md).
**ADR:** [0011 — Launch hardening, SEO, analytics and PWA scope](docs/adr/0011-launch-hardening.md).

### Manual test checklist (owner, ~15 min)

1. `curl -sI http://localhost:3000/tr` and confirm `content-security-policy`
   (not Report-Only), `x-frame-options`, `nosniff`, referrer and permissions
   policies.
2. Open the site and check DevTools Console has no CSP violations; navigate the
   forum, notifications, settings and admin.
3. Open `/robots.txt` and `/sitemap.xml`; confirm private routes are absent and
   board/thread URLs are present.
4. Open a thread source and find `DiscussionForumPosting` JSON-LD; open a
   profile and find `ProfilePage`.
5. Open `/manifest.webmanifest`; install the PWA from the browser menu (production
   build). Turn the network off and navigate: the offline page appears.
6. Open `/tr/legal/5651`; submit a request and confirm it appears in
   `/tr/admin/legal`.
7. Run `pnpm audit --audit-level high`; confirm no high/critical findings.
8. Run `./infra/scripts/backup.sh` and `./infra/scripts/restore-drill.sh`;
   confirm the row counts.
9. `curl -s http://localhost:4000/api/v1/metrics | head` and check the gauges.
10. `pnpm lint && pnpm typecheck && pnpm test && pnpm build`, then
    `pnpm test:e2e`; run Lighthouse on `/tr`, a thread and a profile.

_(Owner notes from manual testing; addressed first in the next session.)_

## Phase 8 tasks

- [x] Production-shaped Dockerfiles (server api/realtime/worker + standalone web)
- [x] `compose.prod.yml` with own Postgres/Valkey/Mailpit/SeaweedFS
- [x] One-shot migrate + idempotent seed services before the API
- [x] Caddy reverse proxy (`/api`, `/ws`, web) on http://localhost:8080
- [x] Healthchecks, restart policies, named volumes, separate host ports
- [x] `.env.prod.example` and generated local `.env.prod` (git-ignored)
- [x] Portainer visibility on port 9000; local Docker runbook
- [x] Verified login, cookies, forum, admin and realtime through Caddy
- [ ] Public domain/VPS/TLS/DNS (owner infrastructure) ⚖️
- [ ] GHCR image publishing + SSH deploy/rollback workflow
- [ ] Off-site backups and external monitoring (Phase 22/owner)

## Phase 8 report — local deployment

**What is built.** A local production-like stack at http://localhost:8080:
Caddy routes one origin to web, API and realtime; Postgres 18, Valkey 8,
Mailpit and SeaweedFS run in their own containers with separate volumes and host
ports; migrations and seed run automatically before the API; healthchecks gate
startup; Portainer on 9000 sees every container. Server images use
`pnpm deploy --prod`; web uses Next standalone. The seeded owner password is
stored in the git-ignored `.env.prod`.

**Verified.** `GET /tr`, `/api/healthz`, `/api/readyz`, forum categories, owner
login through Caddy, Secure/HttpOnly cookies on localhost, admin panel after the
forced password change, and an authenticated Socket.IO connection (`/ws`) with a
thread room error for a missing thread.

**Deviations.** No TLS/domain/VPS/email provider yet (owner-blocked). The web
image bakes `NEXT_PUBLIC_REALTIME_URL=http://localhost:8080`; a domain change
requires rebuilding the web image. The Compose stack is started via CLI, not
Portainer stacks; Portainer is used for inspection.

**Known issues.** The migrate/seed image is large because it carries the
workspace and Prisma CLI. Local HTTP uses Secure cookies, which browsers accept
on localhost; production must use HTTPS. CI/CD image publishing and off-site
backups remain.

**Lesson:** [Phase 8 — Packaging and operating the site](docs/learning/phase-08-operating.md).
**ADR:** [0012 — Local production-like deployment](docs/adr/0012-local-docker-deployment.md).

### Manual test checklist (owner, ~10 min)

1. Open http://localhost:8080/tr; the site is served by Caddy, not the dev server.
2. Open http://localhost:9000; confirm `netmekan-prod-*` containers are healthy.
3. Log in with the owner account from `.env.prod`; change the password when asked.
4. Open a forum thread, reply, and watch the notification bell.
5. Open http://localhost:8026 and confirm the email from the login/security flow.
6. Run `docker compose -f infra/compose/compose.prod.yml ps`; all core services
   are healthy.
7. `./infra/scripts/prod-down.sh` then `./infra/scripts/prod-up.sh`; data
   survives because volumes are kept.
8. `docker exec netmekan-prod-postgres psql -U netmekan -d netmekan -c "\dt"`.

## Phase 9 tasks

- [x] Conversation/member/message schema, DM uniqueness, groups, public rooms
- [x] DM policy, blocks, trust/slow-mode/flood enforcement
- [x] REST list/create/history/send/edit/delete/read
- [x] Socket.IO conversation rooms, chat:join/leave/typing, Redis publishing
- [x] Markdown + sanitiser, word filters, moderation mute
- [x] In-app DM notifications
- [x] `/chat`, `/chat/rooms`, profile message button, seeded rooms
- [x] Integration test for DM/message/unread/block
- [ ] Attachments, typing UI, read receipts, message search, retention, E2E
- [ ] Group management UI and message reports with context

## Phase 9 report

**What is built.** A working chat system: DMs with deterministic pair keys,
groups, public rooms, membership, history pagination, optimistic send with
client message IDs, edit window, soft delete, read markers and unread counts.
DMs respect `dm_policy` and blocks in both directions. Rooms enforce minimum
trust, slow mode and flood control. Messages are persisted before Redis/Socket.IO
broadcast; the UI at `/chat` lists conversations, shows unread badges and sends
messages live. Official rooms are seeded.

**Deviations.** Typing events are emitted by the gateway but not shown in the UI
yet. Group management UI and attachments are deferred. Chat message reports use
the generic report table later. No E2E encryption by design.

**Verified.** Integration test creates two users, opens a DM, sends a sanitised
Markdown message, checks unread count, then blocks and confirms DM creation is
refused. Manual API run created a DM, sent a message and showed the unread badge.

**Lesson:** [Phase 9 — Chat and messaging](docs/learning/phase-09-chat.md).
**ADR:** [0013 — Chat](docs/adr/0013-chat.md).

### Manual test checklist (owner, ~10 min)

1. Log in as two users in two browser windows.
2. Open one profile and press “Yeni mesaj”; send a Markdown message.
3. The other user sees the unread badge and the message without reload.
4. Reply from the second window; both sides update.
5. Reload; history remains.
6. Block the other user; the existing DM becomes read-only and a new DM is
   refused.
7. Open `/tr/chat/rooms`, join `Sohbet`, send a message.
8. Paste `<script>alert(1)</script>`; it renders as text, not a script.
9. `pnpm lint && pnpm typecheck && pnpm test && pnpm build`, then `pnpm test:e2e`.

## Phase 10 tasks

- [x] News source/item schema; idempotent guid hash
- [x] SSRF-safe HTTP client (private ranges, redirects, size/time caps)
- [x] RSS 2.0 and Atom parsing in the worker, every 15 minutes
- [x] `/news` list with cursor pagination, `/news/[publicId]` detail
- [x] Admin news sources + manual fetch
- [x] Seeded BBC Türkçe and Hacker News feeds; 36 items fetched in test
- [x] Newsletter double opt-in, confirm/unsubscribe token flow
- [x] Newsletter subscribe page and status pages
- [x] Integration test for subscribe → confirm → unsubscribe
- [ ] News comments, staff articles/CMS, campaign sending
- [ ] Provider-backed email with SPF/DKIM/DMARC (owner/Phase 22)

## Phase 10 report

**What is built.** A worker-driven RSS/Atom aggregator with an SSRF-safe HTTP
client, idempotent upserts, per-source error tracking, a public `/news` list and
detail page, and admin source management. A double opt-in newsletter flow with
hashed tokens, captcha/honeypot/timing/rate-limit checks, confirmation and
unsubscribe pages, plus a confirmation integration test.

**Verified.** `pnpm --filter @netmekan/server test:integration` passes 14 tests.
Starting the worker fetched 36 items from the seeded BBC Türkçe and Hacker News
feeds and stored them in `news_items`. The newsletter test confirms the address,
checks `confirmed_at`, rotates the token, then unsubscribes and checks
`unsubscribed_at`.

**Deviations.** No news comments yet (planned with forum integration). Campaign
sending needs an email provider and legal review; only transactional mail is
sent locally. Images are loaded directly from publishers rather than proxied.

**Lesson:** [Phase 10 — News feeds and newsletters](docs/learning/phase-10-news.md).
**ADR:** [0014 — News aggregation and double opt-in newsletter](docs/adr/0014-news-and-newsletter.md).

### Manual test checklist (owner, ~8 min)

1. Open http://localhost:8080/tr/news after the worker has run; articles from
   BBC Türkçe and Hacker News appear.
2. Click an article; the summary, source and “Kaynağında oku” link are shown.
3. Log in as admin, open `/tr/admin/news`, add a feed URL, press “Şimdi çek”.
4. Open `/tr/newsletter`, subscribe with an address, and open Mailpit at
   http://localhost:8026 to find the confirmation link.
5. Click the link; the confirmation page reports success and a welcome email
   arrives.
6. Click the unsubscribe link in the welcome email; the page confirms.
7. Confirm that `/tr/admin/newsletter/subscribers` no longer lists the address.
8. Try `<script>` in a feed title via a test source; it is rendered as text.

## Phase 11 tasks

- [x] Topic/entry/favorite/follow/knowledge-cache schema
- [x] Turkish-aware title normalisation + unit tests
- [x] `(bkz:)` / `(ara:)` rendering through the shared sanitiser
- [x] Public lists (gündem, bugün, debe, random), topic detail, autocomplete
- [x] Create topic/entry, edit, soft delete, favourite, follow
- [x] Novice queue visibility and TL3+/moderator approval
- [x] Wikipedia summary panel with DB cache, timeout and licence attribution
- [x] Urban Dictionary link-only (legal ⚖️ decision deferred)
- [x] `/sozluk`, `/sozluk/b/[slug]`, nav enabled, seeded topics
- [x] Integration test: Istanbul folding, duplicate, novice visibility, favourite
- [ ] Title merge/redirect, entry revisions, full-text entry search
- [ ] Author stats on profiles, “Tarihte bugün”, wiki hover cards

## Phase 11 report

**What is built.** A working collaborative dictionary: canonical topics with
Turkish-aware titles, numbered entries, Markdown with `(bkz:)`/`(ara:)`
cross-links, favourites, topic following, sorting and pagination, gündem/bugün/
debe/random lists, autocomplete, a novice queue with moderator approval, and a
cached Wikipedia knowledge panel on topic pages. Urban Dictionary is link-only
for legal reasons.

**Verified.** Markdown unit tests cover title folding (`İstanbul`, `istanbul`,
`ISTANBUL` → `istanbul`; `ırmak` ≠ `irmak`), cross-links and script escaping.
Integration test creates a topic, gets `409` for `ISTANBUL`, adds an entry,
favourites it, checks that a TL0 author sees their own novice entry while
anonymous visitors do not, and checks autocomplete. Live API test confirmed the
create/duplicate/favourite flow.

**Deviations.** Entry revision history and topic merge are deferred. Debe is
computed on demand from a fixed Istanbul-day window instead of a nightly
snapshot. The novice threshold is TL0 rather than the favourites-based promotion.
The Urban Dictionary API is not called; the panel links out with a warning.

**Lesson:** [Phase 11 — Sözlük and knowledge links](docs/learning/phase-11-sozluk.md).
**ADR:** [0015 — Sözlük topics and knowledge lookups](docs/adr/0015-sozluk.md).

### Manual test checklist (owner, ~8 min)

1. Open `/tr/sozluk`; the seeded topics appear under Gündem.
2. Type `ISTANBUL` in search; the existing `istanbul` topic is suggested.
3. Open the topic; the Wikipedia panel is shown with a CC BY-SA link.
4. Log in and write an entry containing `(bkz: kahve)`; the link opens that topic.
5. Press ⭐ on an entry; the count increases and survives a reload.
6. Follow the topic; it appears under Takip on `/tr/sozluk`.
7. As a TL0 account, write an entry; only you see it (çaylak), log in as a
   moderator/TL3+ to see and approve it.
8. Stop the API’s outbound network temporarily; the topic page still renders
   without the knowledge panel.

## Phase 12 tasks

- [x] Standalone poll schema (single/multiple/ranked) + ranked ballots
- [x] Instant-runoff implementation with unit tests
- [x] Poll API: list/detail/create/vote, close/trust/change rules
- [x] Debate schema, rounds, votes, pre/post tallies
- [x] Server-authoritative round deadline and registration snapshot
- [x] Vote-shift winner computation, deterministic
- [x] `/polls` create + inline voting, `/debate` list/create/detail
- [x] Integration tests: IRV transfer, duplicate ballot, hidden results,
      deadline rejection, late registration, shift winner
- [ ] Argument maps, teams, AI judge, live audience chat
- [ ] Realtime `debate:state` subscription in the UI
- [ ] Poll images, poll comments, `debate` forum integration

## Phase 12 report

**What is built.** Standalone polls with single, multiple and ranked ballots,
server-enforced closing and result visibility, and an instant-runoff count with
per-round detail. A formal debate flow with scheduled/live/voting/finished
states, one speaker per side, server-set round deadlines, submissions, pre/post
audience votes, anti-brigading registration cutoff and a persuasion-shift
winner. UIs at `/polls`, `/debate` and `/debate/[publicId]`.

**Verified.** Unit tests cover IRV majority, elimination/transfer, empty and
single-candidate cases. Integration tests cover a three-ballot ranked poll whose
IRV winner is `b`, duplicate ballot rejection (`409`), hidden results for
non-voters, a debate round rejected after the deadline even with a valid body,
a vote rejected for an account created after the start snapshot, and a debate
where con wins on vote shift despite trailing before the debate. 17 integration
tests pass.

**Deviations.** No argument maps, teams, AI judge or live debate chat. The
realtime events are published but the debate UI does not subscribe yet, so
spectators refresh to see state changes. Ranked ordering is click-based, not
drag-and-drop. Standalone polls duplicate some of the forum poll model rather
than migrating it.

**Lesson:** [Phase 12 — Polls and debates](docs/learning/phase-12-polls-debate.md).
**ADR:** [0016 — Standalone polls and formal debates](docs/adr/0016-polls-debate.md).

### Manual test checklist (owner, ~10 min)

1. Open `/tr/polls`; create a ranked poll with three options.
2. Vote in a second browser; rank all options; results appear after voting.
3. Try to vote twice; the API rejects the second ballot.
4. Open `/tr/debate`; create a debate with two existing usernames, start it.
5. As each side, submit a round; the round text appears in the correct colour.
6. Vote pre-debate; after both rounds, vote post-debate and close as moderator.
7. Check that the winner is the side with the larger vote shift, not the most
   post-debate votes.
8. Create an account after the start snapshot and confirm its vote is refused.

## Phase 13 tasks

- [x] `packages/games` deterministic MergeGame engine + tests
- [x] `game_sessions` and double-entry `points_ledger_entries`
- [x] Server-issued seeds, solo and daily modes
- [x] Merge replay verification; tampered score rejected
- [x] Snake plausibility checks, unverified label, no points
- [x] Leaderboards (daily/weekly/monthly/all) with per-user dedupe
- [x] Game badges and idempotent grants
- [x] `/games`, `/games/merge`, `/games/snake`, points balance
- [x] Integration test: replay, tamper, ledger, leaderboard
- [ ] Other six single-player games
- [ ] Snake input-log replay, Valkey boards, Glicko-2
- [ ] Tournaments, streaks and daily freeze

## Phase 13 report

**What is built.** A games portal with a deterministic 2048-like game
(“Birleştir”), a canvas snake game, server-issued sessions, replay verification,
daily seeds, leaderboards, achievement badges, and a double-entry points ledger.
The merge client and server share the engine from `packages/games`.

**Verified.** Unit tests cover deterministic seeds, one-merge-per-move rules,
valid replay and invalid move rejection. Integration test starts a session,
tampers the score (+1) and receives `400 game.score_mismatch`, submits the true
score and receives `verified=true`, checks the user/system ledger entries sum to
zero, and sees the player on the leaderboard. Manual API runs awarded 7 NP and
three badges for a score of 1232. 18 integration tests pass.

**Deviations.** Only two of eight planned games ship. Snake scores are
plausibility-checked, not replayed, and are excluded from points and the verified
leaderboard. Leaderboards are SQL queries, not Valkey sorted sets. No Glicko-2,
tournaments, streaks or multiplayer yet.

**Lesson:** [Phase 13 — Games, score integrity and points](docs/learning/phase-13-games.md).
**ADR:** [0017 — Deterministic games and the points ledger](docs/adr/0017-games-points.md).

### Manual test checklist (owner, ~8 min)

1. Open `/tr/games`; the points balance and two game cards are visible.
2. Play Birleştir with arrow keys; merge tiles and watch the score.
3. Submit; the result says “doğrulanmış” and awards NP.
4. Open DevTools, edit the submitted score, or replay the API call with a
   different score; the server rejects it.
5. Start the daily challenge; the board is the same for another account today.
6. Play Snake; after dying, the score is stored as “doğrulanmamış” and awards no
   points.
7. Check `/tr/games`; your best and the leaderboard update.
8. Check your profile/achievements endpoint for the game badges.

## Phase 14 tasks

- [x] XOX and Connect Four rules in `packages/games` with tests
- [x] `game_matches` schema and migration
- [x] REST lobby: list/create/join/get/move
- [x] Socket.IO `match:join`, `match:move`, `match:state` rooms
- [x] Spectator read-only access
- [x] Lobby and board UI
- [x] Integration test: join, illegal moves, winner
- [ ] Chess, drawing/guessing, trivia
- [ ] Clocks, abandonment, Glicko-2, tournaments
- [ ] `clientSeq`/version checks, rematch, match chat

## Phase 14 report

**What is built.** Server-authoritative multiplayer for tic-tac-toe and Connect
Four. Rules live in the shared games package; the API stores the full match
state; REST supports lobby and fallback moves; Socket.IO rooms broadcast state
to players and spectators. The UI has a lobby and playable boards.

**Verified.** Shared rules tests cover XOX wins, out-of-turn and taken cells,
Connect Four column drops, wins and full columns. Integration test creates a
match, joins as the second player, makes legal moves, sees `not_your_turn` and
`cell_taken` rejections, and wins; the final state has `status=finished` and the
correct `winnerId`. 19 integration tests pass.

**Deviations.** This is a slice: chess, drawing and trivia are not built. There
are no clocks, ratings, tournaments or rematch. Concurrent moves are last-write
wins because no version check is in the `WHERE` clause. Match chat is not built.

**Lesson:** [Phase 14 — Server-authoritative multiplayer](docs/learning/phase-14-multiplayer.md).
**ADR:** [0018 — Server-authoritative multiplayer matches](docs/adr/0018-multiplayer-matches.md).

### Manual test checklist (owner, ~6 min)

1. Open `/tr/games/multiplayer`; create an XOX match in one browser.
2. Join the same match from a second account; the board becomes live.
3. Make a move; the other browser updates without a reload.
4. Try clicking an occupied cell or moving out of turn; the server refuses.
5. Play until a win; both sides show the winner.
6. Reload both tabs; the final state is still there.
7. Create a Connect Four match; click a column and watch the piece drop.
8. Open the match as a third account; the board is visible but not playable.

## Phase 15 tasks

- [x] Course/lesson/quiz/enrollment/review/progress schema
- [x] SM-2 flashcards with unit tests
- [x] Server-side quiz validation; answers absent until attempt
- [x] External link checker job through SafeHttpClient
- [x] University directory + education profile + threshold flag
- [x] `/learn`, course, lesson/quiz, `/learn/cards`, `/learn/student`
- [x] Seed: 3 external courses, 1 internal with quizzes, 10 universities
- [x] Integration test: no answer leak, attempt, threshold, flashcard due date
- [ ] Course authoring UI, reviews UI, CSV import/export
- [ ] Study timer/rooms, exam calendar, university boards, student email verify
- [ ] Dead-link admin queue and certificate pages

## Phase 15 report

**What is built.** A learning hub with curated external course metadata, a
flagship internal course with Markdown lessons and server-validated quizzes,
enrollment and reviews, SM-2 flashcards with due review, a university directory
with education profiles and threshold-gated boards, and a worker that flags dead
external course links.

**Verified.** SM-2 unit tests pin 1/6/16-day intervals, failure resets and the
1.3 ease floor. Integration test fetches a lesson and proves the payload does
not contain `correctIndex`, submits a wrong answer and receives the correct key
plus explanation, checks a university starts locked, joins it and sees the
member count, then creates a deck/card and reviews it; the next due date is in
the future. 20 integration tests and 31 server unit tests pass.

**Deviations.** No authoring UI or admin dead-link queue. University “boards” are
represented by a visibility flag; the actual forum board is not auto-created.
No CSV import/export, study timer, exam calendar, certificates or email-domain
student verification. Due dates are UTC instants.

**Lesson:** [Phase 15 — Learning hub, quizzes and spaced repetition](docs/learning/phase-15-learning.md).
**ADR:** [0019 — Learning hub and SM-2 flashcards](docs/adr/0019-learning-hub.md).

### Manual test checklist (owner, ~7 min)

1. Open `/tr/learn`; the seeded courses appear.
2. Open “netmekan Nasıl Yapıldı”; read a lesson.
3. Answer a quiz wrong; the correct option and explanation appear only after
   submitting.
4. Mark the lesson complete; the progress bar increases.
5. Open `/tr/learn/cards`, create a deck and add a card via the API/seed.
6. Review a due card with grade 5; it disappears from today’s queue.
7. Open `/tr/learn/student`, search a university and join it.
8. Check that its board shows “pano 20 kişide açılır” until 20 members.

## Phase 16 tasks

- [x] Event/RSVP schema with UTC instants + organizer timezone
- [x] Online link gate (going + 15-minute window), server-side
- [x] Capacity overflow → waitlist, cancel promotes oldest
- [x] `.ics` export with UTC DTSTART
- [x] Group/public/private/secret, join policies, membership, requests
- [x] Secret groups return 404
- [x] `/events` and `/groups` UI
- [x] Integration test: link gate, secret 404, ICS
- [ ] RRULE expansion and “this/future” edits
- [ ] Reminders, personal calendar feed, group boards/chat
- [ ] Approval UI, waitlist notifications, event covers, JSON-LD

## Phase 16 report

**What is built.** An events calendar with online/in-person/hybrid events,
RSVP (going/maybe/not going), capacity waitlist and promotion, a server-side
meeting-link gate, `.ics` export, and groups with public/private/secret
visibility, join policies, membership roles and join requests. UIs at `/events`
and `/groups`.

**Verified.** Integration test proves a secret group is `404` to non-members,
an event's online URL is absent from the public detail, stays absent after RSVP
while outside the 15-minute window, becomes visible inside the window, and the
`.ics` endpoint returns a VCALENDAR with a DTSTART. 21 integration tests pass.

**Deviations.** RRULE is stored but not expanded; only the first occurrence is
shown. No reminder jobs, calendar subscription feed, group boards/chat, approval
UI, event covers, post-event feedback or JSON-LD. ICS uses UTC rather than
`TZID` (valid and simpler; both are accepted by calendar clients).

**Lesson:** [Phase 16 — Events, calendars and groups](docs/learning/phase-16-events-groups.md).
**ADR:** [0020 — Events, RSVPs and groups](docs/adr/0020-events-groups.md).

### Manual test checklist (owner, ~7 min)

1. Open `/tr/events`; create an online event 10 minutes in the future with a URL.
2. Open the event as another account; the URL is not shown before RSVP.
3. RSVP “Katılıyorum”; after the window opens, the URL becomes visible.
4. Download the `.ics`; import it into a calendar and check the time.
5. Create an event 20:00 Istanbul; a Berlin-timezone browser shows 18:00.
6. Open `/tr/groups`; create a public group and join it from another account.
7. Create a secret group; open its URL logged out — it is a 404, not a 403.
8. Request to join a private group; check the pending request in the DB/API.

## Phase 17 tasks

- [x] Market categories/listings/favorites/saved searches/inventory/orders
- [x] Restricted and first-three listings held for approval
- [x] Phone masking for logged-out listing views
- [x] Contact seller opens a DM
- [x] Wallet spend/award with double-entry ledger + cache reconciliation
- [x] Shop buy/equip with idempotency keys
- [x] FakePay checkout + HMAC webhook + event dedupe
- [x] `/market`, `/market/[id]`, `/wallet`
- [x] Integration test: hidden listing, webhook ×5, duplicate buy, reconcile
- [ ] Saved-search alerts, deal ratings, photo upload, admin queue UI
- [ ] Refunds, Stripe/iyzico adapters, tips, inventory visuals

## Phase 17 report

**What is built.** A classifieds marketplace with categories, restricted/first-
listing moderation, phone masking, favorites and DM contact; a points wallet
with double-entry spend/award and a reconciliation cache; a cosmetic shop; and
a FakePay sandbox checkout with signed, deduplicated webhooks and order history.

**Verified.** Integration test creates a restricted listing and proves it is
absent from the public list; checks out an NP pack, sends the same webhook five
times and finds exactly one +100 ledger grant and one paid order; buys the same
shop item twice with one idempotency key and is charged once; corrupts the
wallet cache and confirms reconciliation reports and repairs it. 22 integration
tests pass.

**Deviations.** No real payment provider (owner decision), no refunds, no
saved-search notifications, deal ratings/photo upload/admin queue UI. Wallet
reconciliation covers cached rows only. Marketplace is explicitly a venue, not
a seller; legal review of intermediary rules remains owner-blocked ⚖️.

**Lesson:** [Phase 17 — Marketplace, wallet and sandbox payments](docs/learning/phase-17-marketplace.md).
**ADR:** [0021 — Classifieds, points shop and FakePay](docs/adr/0021-marketplace-payments.md).

### Manual test checklist (owner, ~8 min)

1. Open `/tr/market`; create a listing in “Hizmetler”.
2. Log out; the listing is not in the public list (pending approval).
3. Approve it directly in the DB or as an admin; it appears.
4. Open the listing logged out; phone-like text in the description is masked.
5. Log in as another user; “Satıcıya mesaj gönder” opens a DM.
6. Open `/tr/wallet`; buy a 100 NP pack with FakePay test mode.
7. The balance increases by 100; the order is `paid`.
8. Send the same webhook five times (or use the test) and confirm one grant.
9. Buy a frame twice with the same idempotency key; the balance drops once.

## Phase 15 tasks (cinema)

- [x] Cinema title/source/party/member schema
- [x] Cached catalogue + allow-listed sources (YouTube/Archive/HLS)
- [x] Public-domain seed with licence metadata
- [x] Host-only party controls; guest 403
- [x] Socket.IO `party:join/sync/control/ping`
- [x] `/cinema`, title detail, `/party/[id]` UI
- [x] Integration test: host creates, guest joins, guest control denied
- [ ] TMDB worker/adapter, JustWatch providers, search/trending
- [ ] Player timeline sync/drift correction, party chat
- [ ] Reviews, watchlist, diary, episode tracking, lists

## Phase 15 report (cinema)

**What is built.** A provider-neutral cinema catalogue backed by cached rows,
allow-listed video sources, public-domain seed content, host-created watch
parties with a server timeline, Socket.IO party rooms and host-only controls.
UI at `/cinema`, title pages and party pages.

**Verified.** Integration test creates a party from the seeded _Nosferatu_
source, joins as a guest, confirms the guest cannot control (`403`), and the
host can start playback (`state.playing=true`). 23 integration tests pass.

**Deviations.** No TMDB integration (no key/decision), so the catalogue is a
seed. The iframe player does not yet follow the server timeline; drift
correction and party chat are deferred. Only public-domain/cached sources ship;
licensed adapters are designed but not implemented.

**Lesson:** [Cinema and watch parties](docs/learning/phase-cinema.md).
**ADR:** [0022 — Cinema and watch parties](docs/adr/0022-cinema-watch-parties.md).

### Manual test checklist (owner, ~5 min)

1. Open `/tr/cinema`; the seeded public-domain title is listed.
2. Open the title; the licence/attribution line is shown.
3. Log in and start a watch party; the party page embeds the source.
4. Open the party in a second account; “Oynat” is not available.
5. As host press play; the state changes for both.
6. Stop the network to TMDB (there is none in this slice); the page still loads.
7. Check the source row in the DB; only `archive_org` is enabled.

## Phase 16 tasks (AI bots)

- [x] Encrypted AI credentials (AES-256-GCM), no key in responses
- [x] Anthropic + OpenAI-compatible adapters through SafeHttpClient
- [x] Monthly token budget and reset period
- [x] Bot user rows (`is_bot`, owner, reserved email) + persona
- [x] `/me/ai` key/bot/test UI
- [x] Integration test: encryption, bot flag, budget exhaustion
- [ ] Forum/chat mention triggers and per-room permissions
- [ ] Streaming, output moderation, owner notifications
- [ ] Provider-reported token accounting, local model exception

## Phase 16 report (AI bots)

**What is built.** A bring-your-own-key AI integration: encrypted provider
credentials, Anthropic and OpenAI-compatible adapters, monthly token budgets,
bot accounts owned by users, and a settings page to add a key, create a bot and
test a prompt.

**Verified.** Integration test stores a key and confirms the ciphertext does not
contain the plaintext, creates a bot and checks `is_bot`/`botOwnerId`, sets the
budget to exhausted and confirms `403 ai.budget_exhausted` without a network
call. 24 integration tests pass.

**Deviations.** Forum/chat mention triggers are not wired yet; only the test
endpoint exists. No streaming, moderation of model output, per-room bot
permissions or provider-reported token counts. Local models are blocked by the
SSRF policy.

**Lesson:** [AI bots](docs/learning/phase-ai-bots.md).
**ADR:** [0023 — Bring-your-own-key AI bots](docs/adr/0023-ai-bots.md).

### Manual test checklist (owner, ~4 min)

1. Open `/tr/me/ai`; add a test Anthropic/OpenAI-compatible key.
2. Reload; the key is not shown, only provider/label/usage.
3. Create a bot with a persona; the handle appears as an AI user.
4. Ask a prompt; the reply and token estimate appear.
5. Exhaust the budget in the DB; the next ask is refused with no provider call.
6. Inspect `ai_credentials.key_encrypted`; it is JSON ciphertext, not the key.

## Phase 20 tasks

- [x] Push subscription schema + subscribe/unsubscribe/test endpoints
- [x] VAPID env placeholders; feature disabled cleanly without keys
- [x] web-push sending + 404/410 cleanup
- [x] Service worker push and notification-click handlers
- [x] `/me/push` UI
- [x] Portal theme tokens (light/dark) + switcher entry
- [ ] Automatic push on new notifications
- [ ] Device management UI, VAPID rotation runbook
- [ ] Automated Portal contrast checks, per-type push preferences

## Phase 20 report

**What is built.** Web push plumbing (per-device subscriptions, VAPID-gated
sending, dead endpoint cleanup, test notification), service-worker push
handlers, a `/me/push` settings page, and a second “Portal” theme with light and
dark tokens integrated into the existing switcher.

**Verified.** Typecheck/lint/build pass; push endpoints require auth and return
`enabled=false` without VAPID keys; the Portal theme is selectable and persists
through the cookie. No automated browser push test (needs a real push service
and keys).

**Deviations.** Notifications do not yet fan out to push automatically. The
owner must generate VAPID keys and set them in `.env`. No device list/removal UI
or automated Portal contrast test. Portal is an original palette, not a copy of
any commercial interface.

**Lesson:** [PWA push and themes](docs/learning/phase-20-pwa-push-theme.md).
**ADR:** [0024 — Web push and a second theme](docs/adr/0024-pwa-push-themes.md).

### Manual test checklist (owner, ~5 min)

1. Generate VAPID keys (`npx web-push generate-vapid-keys`), put them in `.env`.
2. Open `/tr/me/push`, allow notifications, press enable.
3. Press “Test bildirimi gönder”; a browser notification appears.
4. Click it; the notifications page opens/focuses.
5. Open the theme switcher; choose “Portal (klasik)”.
6. Reload; the theme persists. Switch to dark; contrast remains readable.
7. Switch back to Modern; nothing else changes.

## Phase 21 — dating (blocked ⚖️)

No dating code was written. The module needs an explicit owner decision on 18+
verification, special-category data, retention, blocking/reporting and
moderation staffing. The `dating` feature flag exists and is disabled. See
[ADR 0025](docs/adr/0025-scale-and-dating-deferral.md).

## Phase 22 tasks (scale/ops)

- [x] Dependency-free load probe (`infra/scripts/load-test.mjs`)
- [x] Baseline: 10 readers × 5 s → 9,420 req, 0 errors, p95 10 ms
- [x] Scaling runbook (stateless vs stateful, PgBouncer, queues, alerts)
- [x] Graceful shutdown in the API
- [x] Dating feature flag disabled
- [ ] PgBouncer, multi-host deployment, autoscaling
- [ ] Central logs/metrics/alerts, queue every background job

## Phase 22 report

**What is built.** A load probe with latency percentiles, a scaling runbook,
graceful shutdown and a disabled dating flag. The baseline measurement is
recorded in ADR 0025.

**Deviations.** No multi-host deployment, autoscaling, PgBouncer, central
observability stack or queue for every job. These need infrastructure and owner
budget, not more schema.

**Lesson:** [Scale and operations](docs/learning/phase-22-scale.md).
**ADR:** [0025 — Scale posture and dating deferral](docs/adr/0025-scale-and-dating-deferral.md).

## Owner feedback

_(Owner notes from manual testing; addressed first in the next session.)_

## Known issues / deferred items

| Severity | Item                                                                          | Status           |
| -------- | ----------------------------------------------------------------------------- | ---------------- |
| S2       | Admin 2FA is not enforced yet                                                 | launch blocker   |
| S2       | Legal texts are drafts and need owner/lawyer review                           | owner ⚖️         |
| S3       | Real Turnstile widget and CAPTCHA UI after failed logins                      | before launch    |
| S3       | Umami, error tracker, ZAP/Lighthouse CI need external infrastructure          | Phase 8/22       |
| S3       | 3 moderate dependency advisories remain (high/critical clean)                 | tracked          |
| S3       | `security.txt`/sitemap use placeholder domain until the domain is chosen      | owner Q2         |
| S3       | Passkeys (Phase 2b) are not implemented                                       | scheduled 2b     |
| S4       | `cpu-features` optional native build fails on Node 26; ssh2 JS fallback works | accepted         |
| S4       | GitHub Actions written but not executed (no remote; Q1)                       | waiting on owner |
| S3       | Outbox relay logs only; notification fan-out is synchronous                   | Phase 8/22       |
| S4       | `next start` warns with standalone output; use standalone server in Docker    | Phase 8          |
| S4       | 404 depends on experimental `globalNotFound`                                  | revisit          |
