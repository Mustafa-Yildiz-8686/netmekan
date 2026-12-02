# PROGRESS

> Updated by the implementing AI at every task and phase gate. The owner reads this to see where things stand.

**Current mode:** Autonomous ("mostly autonomous") — set by the owner on 2026-12-02
**Current phase:** Phase 2: Identity and accounts, _starting_
**Last updated:** 2026-12-02

## Phase status

| Phase | Name                       | Status         | Lesson                                                   | Approved   |
| ----- | -------------------------- | -------------- | -------------------------------------------------------- | ---------- |
| 0     | Foundations                | ✅ complete    | [Lesson 00](docs/learning/phase-00-foundations.md)       | autonomous |
| 1     | Shell, design system, i18n | ✅ complete    | [Lesson 01](docs/learning/phase-01-shell-design-i18n.md) | autonomous |
| 2     | Identity                   | 🚧 in progress | —                                                        | —          |
| 3     | Profiles & media           | ⏳             | —                                                        | —          |
| 4     | Forum + search v1          | ⏳             | —                                                        | —          |
| 5     | Realtime + notifications   | ⏳             | —                                                        | —          |
| 6     | Moderation + admin         | ⏳             | —                                                        | —          |
| 7     | Hardening, SEO, analytics  | ⏳             | —                                                        | —          |
| 8     | Deploy → PUBLIC LAUNCH     | ⏳             | —                                                        | —          |
| 9     | Chat                       | ⏳             | —                                                        | —          |
| 10    | News & newsletter          | ⏳             | —                                                        | —          |
| 11    | Sözlük + knowledge         | ⏳             | —                                                        | —          |
| 12    | Polls & debate             | ⏳             | —                                                        | —          |
| 13    | Games (single) + points    | ⏳             | —                                                        | —          |
| 14    | Multiplayer games          | ⏳             | —                                                        | —          |
| 15    | Cinema & watch parties     | ⏳             | —                                                        | —          |
| 16    | AI bots                    | ⏳             | —                                                        | —          |
| 17    | Marketplace & payments     | ⏳             | —                                                        | —          |
| 18    | Learning & student hub     | ⏳             | —                                                        | —          |
| 19    | Events & groups            | ⏳             | —                                                        | —          |
| 20    | PWA push + Portal theme    | ⏳             | —                                                        | —          |
| 21    | Dating (legal gate)        | ⏳             | —                                                        | —          |
| 22    | Scale & advanced ops       | ⏳             | —                                                        | —          |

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
13. Stop the dev server, keep the API running, run `pnpm test:e2e` (it starts the
    production build) and confirm all 10 tests pass.

## Phase 2 tasks

- [ ] Read `features/01-identity-accounts.md` and copy its acceptance list here
- [ ] Data model: users, sessions, auth tokens, roles, permissions, login
      attempts, consents
- [ ] Registration with 18+ gate, terms/privacy consent, Turnstile test keys,
      honeypot, disposable email blocklist
- [ ] Login, logout, session cookies (`__Host-nm_session`), rotation, revocation
- [ ] CSRF token + Origin/Sec-Fetch-Site checks
- [ ] Valkey rate limiter
- [ ] Email verification + password reset via Mailpit
- [ ] PolicyService + RBAC + permission decorator + route meta-test
- [ ] Audit log writer
- [ ] Account security page (sessions; 2FA next)
- [ ] Seed owner admin account (credentials printed once)
- [ ] 2FA (TOTP) and passkeys (2b) — may follow
- [ ] Lesson 02, glossary, report

## Owner feedback

_(Owner notes from manual testing; addressed first in the next session.)_

## Known issues / deferred items

| Severity | Item                                                                          | Status           |
| -------- | ----------------------------------------------------------------------------- | ---------------- |
| S4       | `cpu-features` optional native build fails on Node 26; ssh2 JS fallback works | accepted         |
| S4       | GitHub Actions written but not executed (no remote; Q1)                       | waiting on owner |
| S3       | CSP is Report-Only; enforcement in Phase 7                                    | scheduled        |
| S3       | Outbox relay logs only; real dispatch in Phase 4/5                            | scheduled        |
| S3       | Lighthouse accessibility not automated yet                                    | Phase 7          |
| S4       | `next start` warns with standalone output; use standalone server in Docker    | Phase 8          |
| S4       | 404 depends on experimental `globalNotFound`                                  | revisit          |
