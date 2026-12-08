# Runbook — local Docker stack

This stack is a production-shaped local environment, not the public deployment.
It uses its own data volumes and host ports so it can coexist with `pnpm dev`.

## URLs

| URL                                  | What                                       |
| ------------------------------------ | ------------------------------------------ |
| http://localhost:8080                | Site through Caddy (use this one)          |
| http://localhost:8080/api/healthz    | API liveness through Caddy                 |
| http://localhost:8080/api/readyz     | API readiness through Caddy                |
| http://localhost:8080/api/v1/metrics | Prometheus metrics (optional bearer token) |
| http://localhost:9000                | Portainer                                  |
| http://localhost:8026                | Mailpit                                    |
| http://localhost:8890                | SeaweedFS filer                            |
| http://localhost:3001                | Web container directly (debug)             |
| http://localhost:4100                | API container directly (debug)             |
| http://localhost:4101                | Realtime container directly (debug)        |

Host data ports: Postgres **5434**, Valkey **6380**, Mailpit SMTP **1026**,
SeaweedFS S3 **8334**.

## Start / stop

```bash
cd ~/Desktop/Claude_Projects/netmekan

# start (builds if needed)
./infra/scripts/prod-up.sh

# stop (keeps volumes)
./infra/scripts/prod-down.sh

# logs
docker compose -f infra/compose/compose.prod.yml logs -f api web caddy
```

`--env-file .env.prod` is required if you call Compose directly. The scripts
handle it.

## Owner account

The seed prints the owner password to the seed container log. It is also stored
in `.env.prod` as `SEED_OWNER_PASSWORD` for this local environment. The seeded
owner must change the password on first login; after changing it, update
`.env.prod` if you want a fresh-volume seed to use the same value.

```bash
docker logs netmekan-prod-seed-1
```

## Rebuild after code changes

```bash
./infra/scripts/prod-up.sh
```

Compose rebuilds changed images and recreates services. Migrations run again
(idempotent) before the API.

## Migrations and seed manually

```bash
docker compose -f infra/compose/compose.prod.yml run --rm migrate
docker compose -f infra/compose/compose.prod.yml run --rm seed
```

## Inspect the database

```bash
docker exec netmekan-prod-postgres psql -U netmekan -d netmekan -c "\dt"
docker exec netmekan-prod-postgres psql -U netmekan -d netmekan -c \
  "select username, status, role_id from users order by created_at desc limit 10;"
```

## Reset the environment (destroys data)

```bash
./infra/scripts/prod-down.sh -v
./infra/scripts/prod-up.sh
```

## Portainer

Portainer at http://localhost:9000 already sees the Docker engine. The
`netmekan-prod-*` containers appear under **Containers**. To manage the stack
from Portainer, create a stack named `netmekan` from
`infra/compose/compose.prod.yml` and provide `.env.prod` values as environment
variables. The CLI scripts remain the source of truth for now.

## Troubleshooting

| Symptom                | Check                                                                                      |
| ---------------------- | ------------------------------------------------------------------------------------------ |
| 502 from Caddy         | `docker compose ... ps`; api/web health                                                    |
| `api/healthz` 404      | Caddyfile health rewrites; restart caddy                                                   |
| Login cookie not kept  | Use `localhost` (not 127.0.0.1) and the Caddy port 8080                                    |
| Web realtime errors    | `NEXT_PUBLIC_REALTIME_URL` in the web image; rebuild web                                   |
| Migrations failed      | `docker compose ... logs migrate`; database health                                         |
| Port already allocated | Dev stack uses 3000/4000/4001/5433/6379/8025; prod uses 8080/3001/4100/4101/5434/6380/8026 |
