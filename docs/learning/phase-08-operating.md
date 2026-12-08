# Phase 8 — Packaging and operating the site

> **What you will understand after this lesson:** what a Docker image is, how a
> multi-stage build keeps runtime small, how Caddy routes one origin to three
> processes, how migrations run before an app starts, and what “production” adds
> beyond `localhost`.

This phase is about **packaging**. The app already worked in development; the
job now is to make the same code run as a set of containers with repeatable
builds, healthchecks, migrations, secrets and a reverse proxy.

---

## 1. Image vs container vs Compose

- **Image**: an immutable filesystem + metadata built from a Dockerfile. It
  contains the app and its runtime dependencies.
- **Container**: a running instance of an image with its own process, network
  and writable layer.
- **Compose**: a YAML file describing several containers, their networks,
  volumes, dependencies and healthchecks.

```mermaid
flowchart LR
    S[Source + lockfile] --> B[Docker build]
    B --> I[Image]
    I --> C1[api container]
    I --> C2[realtime container]
    I --> C3[worker container]
```

The same server image runs three roles with different commands. That is a
deliberate trade-off: a smaller image count and identical code, at the cost of
one image carrying all three dependencies.

---

## 2. Multi-stage builds

A naive Dockerfile copies `node_modules`, source, tests and dev tools into the
final image. Multi-stage builds separate:

1. **deps** — install dependencies from the lockfile.
2. **build** — copy source, compile TypeScript, build the web app.
3. **runtime** — copy only the built output and production dependencies.

For the server we use `pnpm deploy --prod` into `/out`, which copies the compiled
`dist` and only production dependencies, including workspace packages. For the
web we copy Next's **standalone** output plus `.next/static` and `public`.

Smaller images are faster to pull, cheaper to store, and expose fewer tools to an
attacker. Build tools should not be in production.

---

## 3. One origin, three processes

Browsers should see one origin: cookies, CSRF and CORS are simpler.

```mermaid
flowchart LR
    B[Browser :8080] --> C[Caddy]
    C -->|/api/*| A[api:4000]
    C -->|/ws*| R[realtime:4001]
    C -->|everything else| W[web:3000]
```

Caddy terminates HTTP and proxies by path. In production it also terminates
TLS (ACME) and serves HTTP/3. The API health endpoints are mounted at the root,
so Caddy rewrites `/api/healthz` → `/healthz` and `/api/readyz` → `/readyz`.

Why not expose three ports to the browser? Because `http://localhost:4000` from
`http://localhost:3000` is a different origin: cookies, CSRF and CORS all become
harder. One origin is the boring, safe default.

---

## 4. Migrations before the app

A new container may start before the database schema is ready. Compose solves
this with ordering:

```mermaid
sequenceDiagram
    participant P as Postgres
    participant M as migrate
    participant S as seed
    participant A as api
    P-->>M: healthy
    M->>P: prisma migrate deploy
    M-->>S: completed
    S->>P: idempotent seed
    S-->>A: completed
    A->>P: serve requests
```

`migrate` runs `prisma migrate deploy` (never `migrate dev` in production).
`seed` is idempotent and creates the owner/boards/badges only if missing. The API
waits for `service_completed_successfully`, not just “container started”.

Migrations must be **expand/contract** for zero downtime later: add columns,
deploy code that writes both, backfill, then remove old columns. A destructive
migration in the same deploy as the code is a rollback trap.

---

## 5. Healthchecks and restart policies

A process can be “running” and unable to serve. Healthchecks ask a question:

- API: `GET /healthz` → process alive.
- Readiness: `GET /readyz` → Postgres + Valkey reachable.
- Web: `GET /healthz` → Next server responds.
- Realtime: `GET /healthz`.

Compose uses health to order startup (`depends_on: condition: service_healthy`)
and Docker can restart unhealthy containers. `restart: unless-stopped` keeps the
site up after a crash but does not restart a container you stopped on purpose.

Watch out: a healthcheck that checks too much becomes a restart loop when a
dependency is down; check readiness separately from liveness.

---

## 6. Secrets and environment

Never bake secrets into an image. Images are layers; a deleted secret can still
exist in a layer. netmekan reads secrets from environment variables validated at
startup.

- `.env.prod` is local and git-ignored.
- `.env.prod.example` documents every key with placeholders.
- Docker Compose `env_file` injects values; service-level `environment` overrides
  hostnames for the internal network.
- Generate with `openssl rand -hex 32` (session/CSRF/encryption) and a separate
  IP hash salt.

The seed owner password is printed once. In a real deployment, rotate it and do
not keep it in the compose file.

---

## 7. Volumes and data lifecycle

Containers are disposable; volumes are not. netmekan's production-like stack has
named volumes for Postgres, Valkey and SeaweedFS.

- `docker compose down` keeps volumes.
- `docker compose down -v` destroys data.
- A backup is a copy **outside** the volume; the restore drill proves it.

The local stack uses different host ports and volume names from development so
both can coexist. That is also why “it works in dev” is not a deployment test.

---

## 8. Portainer

Portainer is a UI over the Docker API. It shows containers, logs, stats, volumes
and lets you create stacks. It is convenient but not a deployment strategy:
whatever Portainer does is still Docker objects. For reproducibility keep the
Compose file in git and treat Portainer as an inspector.

Security: Portainer has full Docker control. Bind it to localhost (as here) or
put it behind authentication/VPN; never expose it to the public internet.

---

## 9. CI/CD and image registries

The local stack builds on the machine. A real pipeline:

1. CI runs lint/typecheck/test/build.
2. Build server/web images and tag them with the git SHA.
3. Push to GHCR (GitHub Container Registry).
4. SSH to the VPS, pull the new tags, run migrations, recreate services.
5. Healthcheck; roll back to the previous tag on failure.

The key rule: **build once, deploy the same image**. Rebuilding on the server
makes “works on my machine” return.

---

## 10. Operating commands

```bash
# start/stop
./infra/scripts/prod-up.sh
./infra/scripts/prod-down.sh

# status
docker compose -f infra/compose/compose.prod.yml ps

# logs
docker compose -f infra/compose/compose.prod.yml logs -f api web caddy

# migrate/seed manually
docker compose -f infra/compose/compose.prod.yml run --rm migrate
docker compose -f infra/compose/compose.prod.yml run --rm seed

# inspect DB
docker exec netmekan-prod-postgres psql -U netmekan -d netmekan -c "\dt"

# backup/restore (dev scripts work against any exposed Postgres; adapt host/port)
./infra/scripts/backup.sh
```

---

## 11. What production still needs

The local stack is HTTP, single-host and manually started. A public deployment
still needs:

- A domain and DNS records.
- A VPS (owner purchase) with SSH keys, firewall, fail2ban, unattended upgrades.
- Caddy TLS/ACME and HSTS.
- Real email provider with SPF/DKIM/DMARC.
- Off-site backups and a scheduled restore drill.
- External uptime/error monitoring and alerts.
- Production Turnstile keys and admin 2FA enforcement.
- Legal approval of the drafts ⚖️.

None of these are code problems; they are owner/operations decisions.

---

## 12. Project Manager corner

### Acceptance criteria

- A fresh machine can build and start the stack from the repo + `.env.prod`.
- Migrations and seed run automatically and are idempotent.
- The browser uses one origin; cookies and WebSocket work through the proxy.
- A container crash does not require manual intervention.
- Logs are reachable; healthchecks reflect real readiness.
- Portainer shows the stack; no data service is publicly exposed.

### Questions for review

1. What is the difference between an image and a container?
2. Why does the API wait for the migration container?
3. Which data is in a volume, and where is the backup?
4. What happens if Caddy restarts mid-request?
5. Which secrets rotate, and who can read `.env.prod`?
6. What is the rollback plan for a bad image?
7. Which ports must never be exposed publicly?

### Risks

| Risk                    | Mitigation                                       |
| ----------------------- | ------------------------------------------------ |
| Secret in image         | Env-only secrets, `.dockerignore`                |
| Migration destroys data | Expand/contract, backup first                    |
| Port conflict           | Distinct dev/prod ports                          |
| Portainer exposed       | localhost/VPN + auth                             |
| Single host failure     | Off-site backups, later second host              |
| No TLS locally          | Accept for localhost; TLS required before launch |

---

## 13. Check yourself

- Why do we use `pnpm deploy --prod` instead of copying the whole workspace?
- Why is `NEXT_PUBLIC_REALTIME_URL` baked at build time, and what does that mean
  for changing domains?
- What does `service_completed_successfully` guarantee that `service_started`
  does not?
- Why must a production migration be backward compatible?
- What is the difference between a healthcheck and readiness?
- Why is Portainer dangerous if exposed?
