# PROGRESS

> Updated by the implementing AI at every task and phase gate. The owner reads this to see where things stand.

**Current mode:** Autonomous ("mostly autonomous") — set by the owner on 2026-12-02
**Current phase:** Phase 1: App shell, design system, theming, i18n, _in progress_
**Last updated:** 2026-12-02

## Phase status

| Phase | Name                       | Status         | Lesson                                             | Approved   |
| ----- | -------------------------- | -------------- | -------------------------------------------------- | ---------- |
| 0     | Foundations                | ✅ complete    | [Lesson 00](docs/learning/phase-00-foundations.md) | autonomous |
| 1     | Shell, design system, i18n | 🚧 in progress | —                                                  | —          |
| 2     | Identity                   | ⏳             | —                                                  | —          |
| 3     | Profiles & media           | ⏳             | —                                                  | —          |
| 4     | Forum + search v1          | ⏳             | —                                                  | —          |
| 5     | Realtime + notifications   | ⏳             | —                                                  | —          |
| 6     | Moderation + admin         | ⏳             | —                                                  | —          |
| 7     | Hardening, SEO, analytics  | ⏳             | —                                                  | —          |
| 8     | Deploy → PUBLIC LAUNCH     | ⏳             | —                                                  | —          |
| 9     | Chat                       | ⏳             | —                                                  | —          |
| 10    | News & newsletter          | ⏳             | —                                                  | —          |
| 11    | Sözlük + knowledge         | ⏳             | —                                                  | —          |
| 12    | Polls & debate             | ⏳             | —                                                  | —          |
| 13    | Games (single) + points    | ⏳             | —                                                  | —          |
| 14    | Multiplayer games          | ⏳             | —                                                  | —          |
| 15    | Cinema & watch parties     | ⏳             | —                                                  | —          |
| 16    | AI bots                    | ⏳             | —                                                  | —          |
| 17    | Marketplace & payments     | ⏳             | —                                                  | —          |
| 18    | Learning & student hub     | ⏳             | —                                                  | —          |
| 19    | Events & groups            | ⏳             | —                                                  | —          |
| 20    | PWA push + Portal theme    | ⏳             | —                                                  | —          |
| 21    | Dating (legal gate)        | ⏳             | —                                                  | —          |
| 22    | Scale & advanced ops       | ⏳             | —                                                  | —          |

## Phase 0 tasks

- [x] `git init`, `.gitignore`, `.editorconfig`, `README` update, `LICENSE` decision (default "All rights reserved", ADR 0002)
- [x] Toolchain: Node 26.14.0 via nvm, pnpm 12.25.1, Docker check, `.nvmrc`, `engines`, `packageManager`
- [x] Monorepo: pnpm workspaces, Turborepo, `packages/config` (strict TS, ESLint flat config, Prettier), husky + lint-staged + commitlint
- [x] `apps/web`: Next.js 16.4.6 App Router, Tailwind v4, "Merhaba netmekan" page, `/healthz`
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

**Deviations from plan.**

- NestJS 12.6.3 (not 11) because it is the current stable; it is ESM-only, so
  `apps/server` uses ESM (ADR 0001).
- Prisma 7.10.1 (not 8 RC) because Prisma 8 is a release candidate.
- TypeScript 6.0.3, not 7.0.2, because `typescript-eslint` does not support TS 7.
- Node 26.14.0 (Active LTS) with a known Prisma 7 preinstall warning; all tests
  pass.
- Phase 0 page text is hard-coded Turkish; Phase 1 replaces it with next-intl.
- `.env` dev secrets were generated locally; they are not committed. The owner
  must generate production secrets in Phase 8.

**Known issues / deferred.**

- S4: `cpu-features` (optional native dependency of testcontainers' ssh2) fails
  to compile on Node 26; ssh2 falls back to JS and tests pass. No action.
- S4: CI workflow is unexecuted until a GitHub remote exists (owner decision Q1).
- S3: CSP and full security headers are not active yet (Phase 1 Report-Only,
  Phase 7 enforce), by plan.
- S3: Outbox relay only logs events; dispatch arrives with forum/notifications.
- S4: Feature flags exist in DB/cache but no UI consumes them yet.
- S4: No coverage thresholds enforced yet; Phase gate coverage policy starts once
  business modules exist.

**Metrics.** 13 unit tests, 2 integration tests (real Postgres + Valkey), 3 E2E
tests (smoke + axe). 1 migration, 4 PostgreSQL extensions, 3 tables. 6 seeded
feature flags, 3 site settings. Packages: 5 workspaces. Build: lint, typecheck,
test and production build all green locally.

**Time spent.** One autonomous agent session on 2026-12-02, including version
compatibility work. Human review + manual checklist still required.

**Lesson:** [Phase 0 — How the web works and how netmekan is organised](docs/learning/phase-00-foundations.md).
**ADRs:** [0001](docs/adr/0001-runtime-and-major-versions.md),
[0002](docs/adr/0002-local-git-and-licence-default.md),
[0003](docs/adr/0003-health-endpoints-and-dev-proxy.md).

### Manual test checklist (owner, ~10 min)

1. In a terminal: `source ~/.nvm/nvm.sh && nvm use 26.14.0 && pnpm install`.
2. Start data services: `docker compose -f infra/compose/compose.dev.yml up -d`.
   Run `docker compose -f infra/compose/compose.dev.yml ps`; all four should be
   `healthy`.
3. Open http://localhost:8025 (Mailpit) and http://localhost:8888 (SeaweedFS
   filer). Both should load.
4. Apply database changes: `pnpm db:migrate && pnpm db:seed`. Expect one
   migration already applied and "Seed complete: 6 feature flags, 3 site
   settings."
5. Start the apps: `pnpm dev`. Wait for web, api, realtime and worker logs.
6. Open http://localhost:3000. You should see "Merhaba, netmekan", API status
   `çalışıyor`, PostgreSQL and Valkey `up`.
7. Open http://localhost:4000/healthz and http://localhost:4000/readyz in the
   browser. Note the JSON and the `x-request-id` response header (DevTools →
   Network).
8. Stop Postgres: `docker compose -f infra/compose/compose.dev.yml stop postgres`.
   Reload `/readyz` → HTTP 503, `database: down`. Reload the home page → the
   dependency card shows the failure. `/healthz` still returns 200.
9. Start Postgres again and reload `/readyz`; it returns to 200 within a few
   seconds.
10. Check the worker terminal: it should contain `Demo job "hello" processed`.
11. Run `pnpm lint && pnpm typecheck && pnpm test && pnpm build`. All must pass.
12. Optional: `pnpm test:e2e` (Playwright Chromium already installed? if not:
    `pnpm --filter @netmekan/web exec playwright install chromium`).

## Phase 1 tasks

- [ ] Design tokens (Modern light/dark) + automated contrast tests
- [ ] `packages/ui` core components: Button, Input, Dialog, Dropdown, Tabs,
      Toast, Avatar, Card, Skeleton, Pagination, EmptyState
- [ ] Layout: top bar, left rail, right column, footer, mobile bottom nav, drawer
- [ ] next-intl with `/tr` `/en`, locale detection, switcher
- [ ] Theme + mode switcher with no-flash script and cookie
- [ ] Static page skeletons (about, contact, rules, privacy, terms, cookies,
      accessibility, credits, faq, legal/5651)
- [ ] Error pages (404/500), skip link, `/dev/ui` component gallery
- [ ] Playwright + axe on all pages
- [ ] CSP nonce middleware in Report-Only mode
- [ ] Lesson 01, glossary additions, phase report

## Owner feedback

_(Owner notes from manual testing; addressed first in the next session.)_

## Known issues / deferred items

_(Severity S1–S4, see 10-testing-quality.md.)_

| Severity | Item                                                                          | Status           |
| -------- | ----------------------------------------------------------------------------- | ---------------- |
| S4       | `cpu-features` optional native build fails on Node 26; ssh2 JS fallback works | accepted         |
| S4       | GitHub Actions written but not executed (no remote; Q1)                       | waiting on owner |
| S3       | CSP/security headers arrive in Phase 1 (Report-Only) and Phase 7 (enforce)    | scheduled        |
| S3       | Outbox relay logs only; real dispatch in Phase 4/5                            | scheduled        |
| S4       | Hard-coded Turkish strings on the Phase 0 page                                | fixed in Phase 1 |
