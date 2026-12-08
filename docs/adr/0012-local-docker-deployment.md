# 0012: Local production-like deployment

Status: accepted
Date: 2026-12-08

## Context

The plan's Phase 8 deploys to a VPS with a domain, TLS, email and off-site
backups. The owner asked to keep everything on localhost for now and use
Portainer on port 9000, while continuing to build. We therefore implemented the
production-shaped container stack locally, with no DNS/TLS/VPS dependency, and
kept the same images/compose file portable to a server later.

## Decision

- **One server image** (`infra/docker/server.Dockerfile`) for api, realtime and
  worker, selected by command. A separate `migrate` target carries the Prisma
  CLI and source needed for migrations/seed.
- **Standalone Next image** (`infra/docker/web.Dockerfile`) built with
  `API_INTERNAL_URL=http://api:4000` and `NEXT_PUBLIC_REALTIME_URL` set to the
  public origin.
- **Caddy** in front of web/api/realtime on port 8080, with `/api/healthz` and
  `/api/readyz` rewrites because the API serves those at the root.
- **Own data services** in `compose.prod.yml` with distinct host ports:
  Postgres 5434, Valkey 6380, Mailpit 8026/1026, SeaweedFS 8334/8890/9334, so
  the development stack can coexist.
- **Secrets** live in `.env.prod` (git-ignored), generated locally. The seeded
  owner password is stored there for this local environment.
- **Migrations and seed** run as one-shot Compose services before the API;
  re-running them is idempotent.
- **Portainer** remains the existing container on 9000; all `netmekan-prod-*`
  containers are visible there. Deploying the Compose file as a Portainer stack
  is a later owner/UI step; the CLI path is documented.
- **No TLS/domain/email provider** yet. Caddy runs HTTP only. Public launch
  remains blocked on owner infrastructure and legal approval.

## Consequences

Easier: the same images can move to a VPS; migrations/seed are repeatable; the
stack has healthchecks and restart policies; the owner can inspect containers in
Portainer. Harder: the builder images are large (full workspace for
migrations), the Next public origin is baked at build time, and the local stack
uses HTTP with `COOKIE_SECURE=true` (localhost is treated as trustworthy by
browsers). Production needs a rebuild with the real domain and HTTPS.

**Deferred:** GHCR image publishing/CD, Caddy TLS/ACME, off-site backups,
external uptime checks, production email/Turnstile keys, and the actual VPS.
