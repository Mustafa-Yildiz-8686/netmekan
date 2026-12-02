# 0001: Runtime and major versions at the start of the build

Status: accepted
Date: 2026-12-02

## Context

The plan was written in December 2026 but explicitly says to re-check versions
before installing (`docs/plan/03-tech-stack.md` § Version policy). The registry
on build day offered:

- Node 26.14.0 (current Active LTS) and Node 24.18.0 (maintenance LTS).
- Next.js 16.4.6, React 19.3.1.
- NestJS 12.6.3 — a major release that ships as **ESM only**.
- Prisma 8.0.0-rc.36 (`latest` dist-tag) and Prisma 7.10.1 (`prev`, last stable).
- TypeScript 7.0.2 (the native compiler) and 6.0.3.
- `typescript-eslint` 8.74.0, which declares TypeScript `<6.1.0` support.

## Options considered

1. **Plan-era versions** (Nest 11, Prisma 7, TypeScript 5.x). Safe but already
   behind two majors; less learning value and more upgrade work immediately.
2. **Newest dist-tags** (Nest 12, Prisma 8 RC, TypeScript 7). Bleeding edge;
   Prisma 8 is a release candidate and the lint ecosystem does not yet support
   TypeScript 7. Too much risk for Phase 0.
3. **Newest stable + compatibility floor** (chosen): Nest 12 stable, Prisma
   7.10.1 (last stable major), TypeScript 6.0.3 (newest version
   `typescript-eslint` supports), Node 26 Active LTS.

## Decision

Pin exact versions in `package.json`:

| Component                        | Version                       |
| -------------------------------- | ----------------------------- |
| Node.js                          | 26.14.0 (`.nvmrc`, `engines`) |
| pnpm                             | 12.25.1 (`packageManager`)    |
| Next.js / React                  | 16.4.6 / 19.3.1               |
| NestJS                           | 12.6.3 (ESM)                  |
| Prisma CLI + Client + pg adapter | 7.10.1                        |
| TypeScript                       | 6.0.3                         |
| Zod                              | 4.6.7                         |
| Tailwind CSS                     | 4.3.5                         |
| Vitest / Playwright              | 5.1.2 / 1.65.2                |

Consequences that shaped the code:

- `apps/server` is an ESM package (`"type": "module"`); local imports use `.js`
  specifiers as NodeNext requires.
- Prisma 7 requires a **driver adapter** (`@prisma/adapter-pg`) and a
  `prisma.config.ts`; the generated client is plain TypeScript in
  `packages/db/src/generated/prisma` and is git-ignored.
- Vitest uses `unplugin-swc` because esbuild alone does not emit NestJS
  decorator metadata (`design:paramtypes`).
- TypeScript 7 and Prisma 8 are deliberately deferred. Revisit when
  `typescript-eslint` supports TS 7 and Prisma 8 is stable.

## Consequences

Easier: we start on current stable releases and avoid a forced migration in the
next phase. Harder: Nest 12 ESM examples on the internet are often CommonJS, and
Prisma 7 docs differ from the widely known Prisma 5/6 setup. Watch: Node 26 is
newer than Prisma 7's preinstall allow-list prints (it warns but works; all
tests pass). If a native dependency fails on Node 26, fall back to Node 24 LTS,
which the plan also permits.

## Learning note

Versions are part of architecture. A major version can change the _module
system_ (CommonJS vs ESM), the _database access model_ (Prisma 7 driver
adapters), or the _toolchain contract_ (TypeScript 7 vs ESLint). The right
question is not "what is newest?" but "which set of versions is mutually
supported, and which upgrade can wait?" We pinned exact versions and wrote this
down so the next session does not re-litigate it.
