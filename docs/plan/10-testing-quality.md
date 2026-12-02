# 10: Testing and quality

## Test pyramid

| Layer | Tool | What | Where |
|---|---|---|---|
| Static | TypeScript strict, ESLint (security, a11y, import rules), Prettier, knip | Type errors, unsafe patterns, unused code | pre-commit + CI |
| Unit | Vitest | Pure logic: markdown sanitiser, permission policy, rating math, SM-2, IRV, ledger rules, game rules, slugify/Turkish casing, rate-limit math | `*.spec.ts` next to code |
| Integration | `@nestjs/testing` + Supertest + **Testcontainers** (real Postgres 18 + Valkey) | Endpoints with DB: auth flows, authz matrix, CSRF, validation errors, transactions, outbox, webhooks idempotency | `apps/server/test/` |
| Realtime | socket.io-client in tests against realtime app | Auth handshake, room authz, rate limits, two-instance fan-out | `apps/server/test/realtime` |
| E2E | Playwright (Chromium + WebKit + Firefox for key flows; mobile viewport) | User journeys per phase acceptance criteria | `apps/web/e2e/` |
| Accessibility | `@axe-core/playwright` on every page in E2E + manual keyboard/screen reader per phase | WCAG 2.2 AA | E2E |
| Visual (optional) | Playwright screenshots of key pages per theme/mode | Theme regressions | E2E |
| Performance | Lighthouse CI (budgets), k6 load tests | Core Web Vitals, API latency under load | Phase 7, 22 |
| Security | ZAP baseline/full, dependency audit, Trivy, XSS/SQLi corpora | Vulnerabilities | Phase gates + CI |

## Mandatory test suites

- **Authorization matrix:** for each endpoint × role (anonymous, TL0, TL2, banned, owner of resource, other user, moderator, admin) expected status; generated table-driven tests. Includes "every route has a permission decorator" meta-test.
- **XSS corpus** against Markdown renderer and every user-visible text field.
- **Turkish text suite:** casing, slugify, search folding, sorting.
- **Idempotency suite:** webhooks, ledger, reactions, joins, RSVPs.
- **Time suite:** timezones, DST transitions, RRULE.
- **i18n completeness:** script fails CI if any key exists in one locale but not the other.

## Test data

- `pnpm db:seed` (small, deterministic: owner admin, 10 users, boards, sample threads, entries, games) for development.
- `pnpm db:seed:load` (large, synthetic: 10k users, 200k posts, 50k entries, 100k messages) for performance checks; uses Faker with Turkish locale.
- E2E uses isolated DB per run (Testcontainers or schema reset), deterministic clocks where needed.

## Quality gates (CI blocks merge if failing)

- All tests pass; coverage on `core/`, `auth`, `moderation`, `economy`, `payments`, `markdown` ≥ 90 % lines; overall ≥ 70 %.
- No ESLint errors; no TypeScript errors.
- No high/critical vulnerabilities (or documented, time-boxed exception approved by owner).
- Bundle size budget: first-load JS for content pages ≤ 170 KB gzip (warn), ≤ 220 KB (fail).
- Lighthouse (CI, mobile) on home, thread, entry, profile: Performance ≥ 85 (CI hardware), Accessibility ≥ 95, Best Practices ≥ 95, SEO ≥ 95.

## Performance budgets (production VPS)

| Metric | Target |
|---|---|
| LCP (75th percentile) | < 2.5 s |
| INP | < 200 ms |
| CLS | < 0.1 |
| TTFB anonymous thread page | < 400 ms |
| API p95 read | < 150 ms |
| API p95 write | < 300 ms |
| Realtime message fan-out (same instance) | < 100 ms |
| Concurrent sockets supported at launch | ≥ 2,000 on the VPS (verify with k6) |

## Manual QA per phase (owner)

Each phase report includes a 5–15 step checklist in plain language (see AGENTS.md §5). The owner runs it, notes problems in `PROGRESS.md` under "Owner feedback", and the next session addresses them first.

## Bug handling

- Bugs found during a phase: fix before the gate.
- Bugs found after launch: `PROGRESS.md` "Known issues" list (or GitHub Issues if repository exists) with severity (S1 outage/security, S2 major feature broken, S3 minor, S4 cosmetic); S1 interrupts current phase.
- Every bug fix includes a regression test.
