# Phase 0 server README

The backend is one NestJS codebase with three processes:

| Process    | Entry                  | Port | Responsibility                                                |
| ---------- | ---------------------- | ---- | ------------------------------------------------------------- |
| `api`      | `src/main.api.ts`      | 4000 | HTTP JSON API `/api/v1/*`, health at `/healthz` and `/readyz` |
| `realtime` | `src/main.realtime.ts` | 4001 | Socket.IO at `/ws/socket.io`                                  |
| `worker`   | `src/main.worker.ts`   | —    | BullMQ jobs and outbox relay                                  |

```bash
pnpm dev:api
pnpm dev:realtime
pnpm dev:worker
```

Configuration is validated at startup by `src/core/config/env.schema.ts`.
Missing or malformed variables stop the process immediately.

Health:

```bash
curl -s http://localhost:4000/healthz | jq
curl -s http://localhost:4000/readyz | jq
curl -s http://localhost:4001/healthz | jq
```

Phase 0 deliberately contains no business endpoints. Feature modules arrive
with the phases in `docs/plan/07-roadmap.md`.
