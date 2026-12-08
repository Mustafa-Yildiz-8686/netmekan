# Inspection guide

This is the owner's map for reviewing what has been built. You do not need to
read code to understand the system; the plan, lessons and phase reports carry
the architecture. Use the paths below depending on how much time you have.

---

## 1. The shortest useful review (20–30 minutes)

1. Open **http://localhost:3000/tr**.
2. Read **[PROGRESS.md](../../PROGRESS.md)** sections:
   - Phase status table (top)
   - Phase 7 report (latest)
   - Known issues / deferred items (bottom)
3. Click through:
   - `/tr/forum` → a board → a thread → reply
   - `/tr/u/owner` (profile)
   - `/tr/me` (dashboard)
   - `/tr/me/settings` (profile + avatar upload)
   - `/tr/me/security` (2FA, password, email, export, deletion)
   - `/tr/notifications`
   - `/tr/search?q=forum`
   - `/tr/legal/5651`
4. Open **http://localhost:8025** (Mailpit) and look at the latest emails.
5. Stop. Decide whether the product feels like the plan. Report anything that
   feels confusing or wrong.

---

## 2. The one-hour architecture review

Read in this order:

| Time   | File                                                       | What to look for                                |
| ------ | ---------------------------------------------------------- | ----------------------------------------------- |
| 10 min | [README](../../README.md)                                  | System diagram and repository map               |
| 10 min | [docs/plan/01-decisions.md](../plan/01-decisions.md)       | Owner decisions and D1–D31 architecture choices |
| 10 min | [docs/plan/02-architecture.md](../plan/02-architecture.md) | Request flows and boundaries                    |
| 10 min | [docs/plan/04-data-model.md](../plan/04-data-model.md)     | Actual tables built so far                      |
| 10 min | [Phase 2 lesson](phase-02-identity.md)                     | Sessions, CSRF, hashing, 2FA                    |
| 10 min | [Phase 4 lesson](phase-04-forum-search.md)                 | SQL, indexes, Markdown safety, search           |

Then look at the code map at the end of this guide.

---

## 3. The half-day deep review

Read the lessons in order. Each is written as a standalone chapter with
diagrams, real headers/queries, failure modes, a PM corner and experiments.

| Lesson                                                                | What you will understand                                           |
| --------------------------------------------------------------------- | ------------------------------------------------------------------ |
| [00 — Foundations](phase-00-foundations.md)                           | Client/server, HTTP, ports, containers, monorepo, CI               |
| [01 — Shell, design system, i18n](phase-01-shell-design-i18n.md)      | SSR/CSR, hydration, tokens, accessibility, Turkish/English routing |
| [02 — Identity](phase-02-identity.md)                                 | Cookies, sessions vs JWT, Argon2id, CSRF, rate limits, TOTP        |
| [03 — Profiles and media](phase-03-profiles-media.md)                 | Object storage, presigned URLs, EXIF, image pipeline, social graph |
| [04 — Forum and search](phase-04-forum-search.md)                     | Transactions, indexes, query plans, pagination, FTS, XSS           |
| [05 — Realtime and notifications](phase-05-realtime-notifications.md) | WebSockets, pub/sub, queues, outbox, at-least-once                 |
| [06 — Moderation and admin](phase-06-moderation-admin.md)             | Trust and safety, sanctions, RBAC, audit, admin UX                 |
| [07 — Production readiness](phase-07-production-readiness.md)         | CSP, headers, SEO, Core Web Vitals, analytics, PWA, backups        |

After each lesson, do the “Try it yourself” experiments. The
[glossary](glossary.md) defines every term and says where it appears in
netmekan.

---

## 4. Why the system looks like this — ADRs

Read an ADR when a lesson says “see ADR N” or when you disagree with a choice.

| ADR                                                   | Decision                                             |
| ----------------------------------------------------- | ---------------------------------------------------- |
| [0001](../adr/0001-runtime-and-major-versions.md)     | Node/pnpm/Next/Nest/Prisma/TypeScript/Zod versions   |
| [0002](../adr/0002-local-git-and-licence-default.md)  | Local git only, proprietary licence for now          |
| [0003](../adr/0003-health-endpoints-and-dev-proxy.md) | Health endpoints and the dev proxy                   |
| [0004](../adr/0004-ui-i18n-theming.md)                | UI package, locale delivery, no-flash theming        |
| [0005](../adr/0005-auth-sessions-csrf.md)             | Opaque sessions, cookies, CSRF, Argon2id             |
| [0006](../adr/0006-mfa-and-account-lifecycle.md)      | TOTP, recovery, email/username change, export/delete |
| [0007](../adr/0007-profiles-social-media.md)          | Profiles, follow/block/mute, media pipeline          |
| [0008](../adr/0008-forum-markdown-search.md)          | Forum schema, Markdown, polls, PostgreSQL search     |
| [0009](../adr/0009-realtime-notifications.md)         | Socket.IO, Redis adapter, notifications              |
| [0010](../adr/0010-moderation-admin.md)               | Reports, sanctions, word filters, reputation, admin  |
| [0011](../adr/0011-launch-hardening.md)               | CSP enforcement, SEO, metrics, PWA, legal drafts     |

---

## 5. What to click and what each thing proves

| URL                    | What to inspect                                                 |
| ---------------------- | --------------------------------------------------------------- |
| `/tr`                  | Localized shell, latest threads, PWA manifest link              |
| `/tr/forum`            | Categories/boards, counters                                     |
| `/tr/forum/b/yazilim`  | Thread list, pins, pagination, sort                             |
| `/tr/forum/t/<id>`     | Markdown rendering, reactions, poll, reply, report, live banner |
| `/tr/forum/new`        | Markdown preview, tags, poll composer                           |
| `/tr/search?q=...`     | Threads/posts/users tabs, highlighted snippets                  |
| `/tr/u/<username>`     | Public profile, follow/block/mute, privacy                      |
| `/tr/me`               | Dashboard: completeness, counts, MFA/session status             |
| `/tr/me/settings`      | Profile fields, avatar/banner upload, privacy matrix            |
| `/tr/me/security`      | 2FA, password, email/username change, export, deletion          |
| `/tr/me/notifications` | In-app/email/push preference matrix                             |
| `/tr/notifications`    | Notification list and read state                                |
| `/tr/admin`            | Staff-only dashboard; non-staff gets a 404                      |
| `/tr/admin/reports`    | Moderation queue                                                |
| `/tr/admin/users`      | User search, role/trust, sanctions                              |
| `/tr/legal/5651`       | Legal notice draft + intake form                                |
| `/tr/offline`          | PWA offline fallback                                            |

Supporting tools:

- **Mailpit** http://localhost:8025 — every development email.
- **SeaweedFS filer** http://localhost:8888 — uploaded media (public/private buckets).
- **API metrics** http://localhost:4000/api/v1/metrics — Prometheus text.
- **Readiness** http://localhost:4000/readyz — PostgreSQL + Valkey.
- **Realtime** http://localhost:4001/healthz.

---

## 6. Inspecting the data (no code)

```bash
# Tables and row counts
docker exec netmekan-postgres psql -U netmekan -d netmekan -c "\dt"

# Recent threads and posts
docker exec netmekan-postgres psql -U netmekan -d netmekan -c "
  select title, reply_count, view_count from threads order by created_at desc limit 10;"

# Session and MFA status for a user
docker exec netmekan-postgres psql -U netmekan -d netmekan -c "
  select username, status, trust_level, reputation, must_change_password from users order by created_at desc limit 10;"

# Notifications
docker exec netmekan-postgres psql -U netmekan -d netmekan -c "
  select type, count(*) from notifications group by type;"

# Audit trail
docker exec netmekan-postgres psql -U netmekan -d netmekan -c "
  select created_at, action, target_type from audit_log order by created_at desc limit 20;"

# Active presence
docker exec netmekan-valkey valkey-cli zrange presence:online 0 -1 withscores
```

If you want to see the admin panel with a normal test account, promote it in
development, clear the permission cache, and open `/tr/admin`:

```bash
docker exec netmekan-postgres psql -U netmekan -d netmekan -c "
  update users set role_id=(select id from roles where key='admin') where username='<username>';"
docker exec netmekan-valkey sh -c "valkey-cli --scan --pattern 'policy:*' | xargs -r valkey-cli del"
```

Revert by setting the role back to `member`.

---

## 7. Code map (if you want to look under the hood)

You do not need to read code line by line. These are the files that carry the
architecture:

| Area                   | Path                                                                                        |
| ---------------------- | ------------------------------------------------------------------------------------------- |
| Web routes             | `apps/web/app/[locale]/`                                                                    |
| Shared UI components   | `apps/web/components/` and `packages/ui/`                                                   |
| API modules            | `apps/server/src/modules/` (auth, profiles, media, forum, notifications, moderation, admin) |
| Security core          | `apps/server/src/core/security/`                                                            |
| Realtime gateway       | `apps/server/src/realtime/`                                                                 |
| Worker jobs            | `apps/server/src/core/jobs/` and `media.queue.ts`                                           |
| Database schema        | `packages/db/prisma/schema.prisma`                                                          |
| Migrations             | `packages/db/prisma/migrations/`                                                            |
| Shared contracts (Zod) | `packages/contracts/src/`                                                                   |
| Markdown sanitiser     | `packages/markdown/src/index.ts`                                                            |
| Tests                  | `apps/server/test/integration/`, `packages/markdown/src/*.spec.ts`, `apps/web/e2e/`         |

The Golden Rule: **the browser never talks to the database, and the API never
trusts the browser.** If you see a rule enforced only in a React component, that
is a bug.

---

## 8. Running the quality gates yourself

```bash
source ~/.nvm/nvm.sh && nvm use 26.14.0

pnpm lint
pnpm typecheck
pnpm test
pnpm build

# Stop pnpm dev first; Playwright starts a production build + API.
pnpm test:e2e
```

Backup drill:

```bash
./infra/scripts/backup.sh
./infra/scripts/restore-drill.sh
```

Dependency audit:

```bash
pnpm audit --audit-level high
```

New module smoke paths (add `?` checks as needed):

```text
/tr/news           RSS headlines
/tr/newsletter     double opt-in signup
/tr/sozluk         topics and knowledge panel
/tr/polls          single/multiple/ranked polls
/tr/debate         formal debates and vote shift
/tr/games          Birleştir + snake, points, leaderboard
/tr/games/multiplayer  XOX / Connect Four
/tr/cinema         public-domain catalogue + watch party
/tr/market         classifieds (approval rules)
/tr/wallet         NP wallet, shop, FakePay sandbox
/tr/learn          courses, quizzes, flashcards
/tr/events         RSVP + .ics
/tr/groups         public/private/secret groups
/tr/me/ai          BYOK AI bots
/tr/me/push        push subscription
```

Load probe: `node infra/scripts/load-test.mjs http://localhost:4000 20 10`.

---

## 9. Current status and what is intentionally missing

**Built through Phase 22 locally:** foundations, identity/2FA, profiles/media,
forum/search, realtime, moderation/admin, chat, RSS news + newsletter, sözlük,
polls/debates, games + points, multiplayer XOX/Connect Four, cinema/watch
parties, marketplace/FakePay, learning/SM-2, events/groups, AI bots, PWA
push/themes and scale tooling. The local production stack is at
http://localhost:8080.

**Blocked on owner:** domain, VPS, email provider, object storage, production
Turnstile keys, legal review ⚖️, admin 2FA enforcement, Umami/error tracker,
VAPID keys, and the dating module (legal gate).

**Known gaps before public launch:**

- Admin 2FA is visible in the admin UI but not enforced.
- Legal pages are structured drafts, not lawyer-approved text.
- Email notifications/digests are deferred; in-app + realtime are built.
- Passkeys (Phase 2b) are deferred.
- Real Turnstile widget/CAPTCHA UI is deferred.
- ZAP full scan and Lighthouse CI need a deployed URL.
- Three moderate dependency advisories remain; high/critical are clean.

---

## 10. How to give useful feedback

For each issue, write:

```text
Where: /tr/forum/t/...
What I did:
What I expected:
What happened:
Severity: blocker / annoying / cosmetic
```

That is enough for the next session to reproduce and fix it. If you are unsure
whether something is a bug or a deliberate deferral, check
[PROGRESS.md](../../PROGRESS.md) “Known issues” first.
