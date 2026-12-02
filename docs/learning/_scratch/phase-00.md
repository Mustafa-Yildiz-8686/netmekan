# Phase 0 scratch notes

Raw notes captured while building. These feed the lesson; they are not polished.

## Environment

- Host had Node 22.23.1 via nvm. Plan targets current Active LTS (Node 26).
  Installed `26.14.0`, pinned in `.nvmrc` and `engines`.
- pnpm missing. Installed `pnpm@12.25.1` globally.
- Docker 29.5.3, Compose v5.1.4, 14 GB RAM but only ~1.8 GB free (lots of swap
  already used). Kept only data services in Docker.
- System ports: 9000 owned by Portainer (host). Our SeaweedFS uses 8333/8888/
  9333; Postgres uses 5433 to avoid the system Postgres on 5432.

## Version surprises (2026-12-02 registry)

- NestJS is at 12.6.3 and is **ESM-only**. This changed the whole server
  tsconfig/module strategy.
- Prisma `latest` dist-tag is 8.0.0-rc.36; used 7.10.1 (last stable major).
- TypeScript latest is 7.0.2, but `typescript-eslint` 8.74 supports `<6.1.0`.
  Used TypeScript 6.0.3.
- `concurrently` latest was 10.1.0, not 9.1.7 as first guessed. pnpm caught it.
- Prisma 7 requires `@prisma/adapter-pg`, a `prisma.config.ts`, and an explicit
  generator `output`. The generated client is TypeScript source, not
  `node_modules/.prisma/client`.
- pnpm 12 renamed the build-script allow-list to `allowBuilds` (the older
  `onlyBuiltDependencies` key was ignored). `pnpm approve-builds --all` fixed it.
- `cpu-features` (optional dependency of ssh2/testcontainers) fails to compile
  against Node 26 headers; ssh2 falls back to pure JS. Install still succeeds.

## Failures and fixes

1. **pnpm install failed** because `packages/db` extended
   `@netmekan/config/tsconfig.base.json` without depending on the workspace
   package. Added `@netmekan/config: workspace:*` to every package that extends
   it.
2. **Prisma postinstall failed** for the same reason: `prisma generate` loads
   tsconfig, which could not resolve the shared config.
3. **`ERR_PNPM_IGNORED_BUILDS`** on install: pnpm 12 blocks lifecycle scripts by
   default. Added `allowBuilds` entries for Prisma, SWC, esbuild, sharp,
   Tailwind oxide, etc.
4. **Server typecheck failed with TS1479** ("CommonJS module cannot import ESM")
   because NestJS 12 is ESM. Set `"type": "module"` in `apps/server`, switched to
   NodeNext, appended `.js` to relative imports, and cast the pino `Logger` to
   Nest's `LoggerService` to bridge dual-package types.
5. **Vitest needed SWC**: esbuild does not emit `design:paramtypes` decorator
   metadata, so Nest DI fails. Added `unplugin-swc` to both vitest configs.
6. **ioredis 6 default import was not constructable** under NodeNext. Use the
   named `Redis` export.
7. **Web unit test picked up Playwright specs**. Excluded `e2e/**` from Vitest.
8. **SeaweedFS was unreachable from the host** because `-ip=127.0.0.1` made it
   bind loopback inside the container. Added `-ip.bind=0.0.0.0`; S3/filer/master
   all answered 200 from the host.
9. **Fastify generated `req-1` request IDs** while pino generated UUIDs. Added
   Fastify `genReqId`/`requestIdHeader` and made pino reuse the assigned id.

## Useful commands

```bash
# toolchain
source ~/.nvm/nvm.sh && nvm use 26.14.0
pnpm install
pnpm approve-builds --all
pnpm install

# data services
docker compose -f infra/compose/compose.dev.yml up -d
docker compose -f infra/compose/compose.dev.yml ps
docker compose -f infra/compose/compose.dev.yml logs --tail=50 seaweedfs
curl -s http://localhost:8333/       # S3
curl -s http://localhost:8888/       # filer
curl -s http://localhost:9333/cluster/status

# database
pnpm db:migrate
pnpm db:seed
PGPASSWORD=netmekan psql -h localhost -p 5433 -U netmekan -d netmekan -c '\dx'

# apps
pnpm dev
curl -i http://localhost:4000/healthz
curl -i http://localhost:4000/readyz
curl -i http://localhost:4001/healthz
curl -s 'http://localhost:4001/ws/socket.io/?EIO=4&transport=polling'

# quality
pnpm lint
pnpm typecheck
pnpm test
pnpm --filter @netmekan/server test:integration
pnpm build
pnpm test:e2e
```

## Observations for the lesson

- Liveness vs readiness is easy to demonstrate: stop Postgres, `/healthz` stays
  200, `/readyz` becomes 503, then recovers.
- The page is server-rendered; view-source contains the health JSON values before
  JS runs.
- Prisma 7's generated TypeScript client makes the ORM less magical but adds a
  build step (`prisma generate` before `tsc`).
- The outbox relay logs and marks rows published; there are no business events
  yet, so the demo is inert by design.
- Docker Postgres 18 mounts `/var/lib/postgresql` (not the older
  `/var/lib/postgresql/data`) because the image layout changed for upgrades.
- Next 16 uses Turbopack by default for build; production build took ~3 s on
  this machine.
- Memory pressure is real: four data containers + three Node dev processes +
  browser will be tight. Prefer running only what the phase needs.
