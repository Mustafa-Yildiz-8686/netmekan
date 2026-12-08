# netmekan

> **net + mekan** ("the place on the net"). An experimental, all-in-one community website: forums, sözlük, chat, news, debates, games, cinema and watch parties, marketplace, learning hub, events, AI bots and more. Its spirit is the 2000s–2010s forum era, rebuilt with modern technology, security and operations.

**Status: Phases 0–20 built locally; public launch is intentionally deferred until the owner completes infrastructure, legal and moderation decisions.** The repository contains a running monorepo: Next.js web with Turkish/English routes; identity/2FA, profiles/media, forum/search, realtime/notifications, moderation/admin, chat, RSS news + double opt-in newsletter, sözlük with knowledge panel, polls/debates, single- and multiplayer games with a points ledger, cinema/watch parties, events/groups, marketplace + FakePay sandbox, learning hub/SM-2 flashcards, AI bots, PWA push and two themes. Dating is blocked on a legal decision ⚖️. See [`PROGRESS.md`](PROGRESS.md) for the per-phase reports and manual checklists.

## The two goals (in priority order)

1. **Build a good website**: secure, accessible, fast, operable, and pleasant to use. It is a real public site, not a toy.
2. **Learn by watching AI build it**: every phase ends with a lesson about the _systems_ involved (HTTP, SQL, cookies, queues, TLS, caching, deployment…), written for a beginner who wants to become a strong computer engineer and AI-assisted software project manager, **not** a line-by-line coder.

## Quick start

Requirements: Linux, Node 26 (`.nvmrc`), pnpm 12, Docker + Compose.

```bash
# one-time
nvm install 26.14.0 && nvm use 26.14.0
npm install -g pnpm@12.25.1
pnpm install
cp .env.example .env          # dev defaults already work
docker compose -f infra/compose/compose.dev.yml up -d
pnpm db:migrate
pnpm db:seed

# every day
pnpm dev                      # web :3000, api :4000, realtime :4001, worker
```

| URL                                     | What                                 |
| --------------------------------------- | ------------------------------------ |
| http://localhost:3000                   | Website                              |
| http://localhost:3000/healthz           | Web liveness                         |
| http://localhost:4000/healthz           | API liveness                         |
| http://localhost:4000/readyz            | API readiness (Postgres + Valkey)    |
| http://localhost:4001/healthz           | Realtime liveness                    |
| http://localhost:8025                   | Mailpit (every development email)    |
| http://localhost:8888                   | SeaweedFS filer UI                   |
| `psql -h localhost -p 5433 -U netmekan` | Database shell (password `netmekan`) |

Quality commands: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm test:e2e`.
`pnpm test:e2e` runs against a production build; run `pnpm build` first and stop
`pnpm dev` so the Playwright web server can reuse the production output.

## How the system is organised

```mermaid
flowchart LR
    B[Browser] --> W[web :3000<br/>Next.js]
    B --> A[api :4000<br/>NestJS HTTP]
    B --> R[realtime :4001<br/>Socket.IO]
    W -->|server-side fetch| A
    A --> P[(PostgreSQL :5433)]
    A --> V[(Valkey :6379)]
    R --> V
    WK[worker<br/>BullMQ] --> P
    WK --> V
    S[(SeaweedFS :8333<br/>S3 API)]
```

- **web** renders UI only; it never touches the database (ADR 0001 lineage, decision D3 in the plan).
- **api** owns all business logic, validation and authorisation.
- **realtime** holds long-lived WebSocket connections.
- **worker** runs background jobs and the outbox relay.
- **PostgreSQL** is the source of truth; **Valkey** is cache/queues/sessions later.
- Development data services run in Docker; Node apps run natively to save RAM.

## Repository map

```
netmekan/
├── AGENTS.md, CLAUDE.md, README.md, PROGRESS.md
├── apps/
│   ├── web/          Next.js 16 App Router, Tailwind v4
│   └── server/       NestJS 12: api, realtime, worker entrypoints
├── packages/
│   ├── config/       shared TypeScript, ESLint, Prettier config
│   ├── contracts/    Zod schemas shared by web and server
│   ├── db/           Prisma 7 schema, migrations, generated client, seed
│   ├── games/        deterministic game engines + replay verification
│   ├── i18n/         Turkish/English messages and locale helpers
│   ├── markdown/     CommonMark + GFM rendering, mentions, sanitiser
│   └── ui/           design-system components and tokens
├── infra/
│   ├── compose/      compose.dev.yml, compose.prod.yml
│   ├── caddy/        one-origin reverse proxy
│   ├── docker/       server and web images
│   └── scripts/      prod-up/down, backup, restore drill, load probe
├── docs/
│   ├── plan/         the 23-phase plan and feature specs
│   ├── adr/          architecture decision records (0001–0025)
│   ├── learning/     lessons for every phase, glossary and inspection guide
│   ├── security/     ASVS L2 checklist
│   └── runbooks/     backup/restore procedures
└── .github/workflows/ci.yml
```

## Inspect what was built

If you are reviewing the project rather than continuing the build, use this
order:

| Order | File                                                                                        | Why read it                                                                                |
| ----- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| 1     | [PROGRESS.md](PROGRESS.md)                                                                  | Live phase status, reports, manual test checklists, known gaps                             |
| 2     | [Inspection guide](docs/learning/inspection-guide.md)                                       | A 30-minute, 1-hour and half-day route through the project                                 |
| 3     | [docs/learning/README.md](docs/learning/README.md)                                          | How the lessons are organised and how to use them                                          |
| 4     | [Phase 0](docs/learning/phase-00-foundations.md) … [Scale](docs/learning/phase-22-scale.md) | One lesson per phase: concepts, diagrams, experiments, PM corner                           |
| 5     | [docs/adr/](docs/adr/)                                                                      | Why each significant choice was made (start at 0001, or read the ADR linked from a lesson) |
| 6     | [docs/plan/01-decisions.md](docs/plan/01-decisions.md)                                      | Owner decisions and architecture decisions that should not be re-litigated                 |
| 7     | [docs/plan/04-data-model.md](docs/plan/04-data-model.md)                                    | Actual tables and fields built so far                                                      |
| 8     | [docs/security/asvs-l2-checklist.md](docs/security/asvs-l2-checklist.md)                    | Security status and launch gaps                                                            |
| 9     | [docs/runbooks/backup-restore.md](docs/runbooks/backup-restore.md)                          | How backups and restore drills work                                                        |

## Local production-like stack (Docker + Caddy + Portainer)

The development loop is `pnpm dev`. To run the packaged stack:

```bash
cp .env.prod.example .env.prod   # fill secrets once
./infra/scripts/prod-up.sh       # builds images, migrates, seeds, starts
```

| URL                   | What                                           |
| --------------------- | ---------------------------------------------- |
| http://localhost:8080 | Site through Caddy (one origin for web/api/ws) |
| http://localhost:9000 | Portainer                                      |
| http://localhost:8026 | Mailpit                                        |
| http://localhost:8890 | SeaweedFS filer                                |

Data services use separate host ports (Postgres 5434, Valkey 6380) so they do not
conflict with `pnpm dev`. See
[docs/runbooks/local-docker.md](docs/runbooks/local-docker.md) for start/stop,
logs, migrations, reset and troubleshooting.

## How to read the plan

| Order | File                                                                       | What it answers                                                        |
| ----- | -------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| 1     | [AGENTS.md](AGENTS.md)                                                     | **Implementer start here.** Rules, workflow modes, Definition of Done. |
| 2     | [docs/plan/00-vision-and-scope.md](docs/plan/00-vision-and-scope.md)       | What we build, for whom, what we do _not_ build.                       |
| 3     | [docs/plan/01-decisions.md](docs/plan/01-decisions.md)                     | Every decision already made.                                           |
| 4     | [docs/plan/02-architecture.md](docs/plan/02-architecture.md)               | System design and request flows.                                       |
| 5     | [docs/plan/03-tech-stack.md](docs/plan/03-tech-stack.md)                   | Technology choices and version policy.                                 |
| 6     | [docs/plan/04-data-model.md](docs/plan/04-data-model.md)                   | Database entities and conventions.                                     |
| 7     | [docs/plan/05-security.md](docs/plan/05-security.md)                       | Security requirements and tests.                                       |
| 8     | [docs/plan/06-ui-ux-design-system.md](docs/plan/06-ui-ux-design-system.md) | Information architecture and components.                               |
| 9     | [docs/plan/features/](docs/plan/features/)                                 | One detailed spec per module.                                          |
| 10    | [docs/plan/07-roadmap.md](docs/plan/07-roadmap.md)                         | **The build order**: 23 phases.                                        |
| 11    | [docs/plan/08-operations.md](docs/plan/08-operations.md)                   | Environments, deployment, CI/CD, backups.                              |
| 12    | [docs/plan/09-legal-compliance.md](docs/plan/09-legal-compliance.md)       | KVKK, Law 5651, age rules, licensing.                                  |
| 13    | [docs/plan/10-testing-quality.md](docs/plan/10-testing-quality.md)         | Test strategy and quality gates.                                       |
| 14    | [docs/plan/11-learning-curriculum.md](docs/plan/11-learning-curriculum.md) | Lesson template and concept map.                                       |
| 15    | [docs/plan/12-research-notes.md](docs/plan/12-research-notes.md)           | What we borrowed from other sites.                                     |
| 16    | [docs/plan/13-open-questions.md](docs/plan/13-open-questions.md)           | Decisions waiting for the owner.                                       |
| —     | [PROGRESS.md](PROGRESS.md)                                                 | Live status tracker.                                                   |
| —     | [docs/learning/](docs/learning/)                                           | Lessons and glossary.                                                  |

## Quick facts

- **Stack:** TypeScript everywhere. Next.js (web), NestJS (API/realtime/worker), PostgreSQL, Valkey, S3-compatible storage, Caddy, Docker.
- **Languages:** Turkish (default) and English — introduced in Phase 1.
- **Audience:** Public, adults only (18+), Turkish-first.
- **Build style:** Solid core, public launch at the end of Phase 8, then modules ship one at a time behind feature flags.

## Licence

All rights reserved (proprietary) until the owner decides otherwise — see [Q9](docs/plan/13-open-questions.md) and [`LICENSE`](LICENSE).
