# 08: Operations

How netmekan runs: locally, in CI, and in production. Runbooks referenced here live in `docs/runbooks/` (created in Phase 8).

## 1. Local development

```bash
# one-time
fnm install --lts && fnm use --lts      # Node Active LTS
npm install -g pnpm
pnpm install
cp .env.example .env                    # fill dev values (defaults work)

# every day
docker compose -f infra/compose/compose.dev.yml up -d   # postgres:5433, valkey:6379, mailpit:8025, seaweedfs:8333
pnpm db:migrate && pnpm db:seed
pnpm dev                                # web :3000, api :4000, realtime :4001, worker
```

| URL | What |
|---|---|
| http://localhost:3000 | Website |
| http://localhost:4000/api/docs | OpenAPI docs (dev only) |
| http://localhost:8025 | Mailpit: see every email the app sends |
| http://localhost:3000/admin/queues | Bull Board (admin login) |
| `psql -h localhost -p 5433 -U netmekan` | Database shell |

**Disk/RAM hygiene on the owner's machine:** `docker system df` weekly; prune unused images (with owner approval); Next.js `.next` and Turborepo cache can be cleared with `pnpm clean`.

## 2. Configuration (environment variables)

All variables documented in `.env.example` with comments; validated at startup by Zod (`apps/server/src/core/config`, `apps/web/env.ts`). Groups:

`NODE_ENV, APP_URL, APP_ENV (development|staging|production)`; `DATABASE_URL`; `VALKEY_URL`; `S3_ENDPOINT, S3_REGION, S3_BUCKET_PUBLIC, S3_BUCKET_PRIVATE, S3_ACCESS_KEY, S3_SECRET_KEY`; `SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM`; `SESSION_SECRET, CSRF_SECRET, APP_ENCRYPTION_KEY, IP_HASH_SALT`; `TURNSTILE_SITE_KEY, TURNSTILE_SECRET`; `TMDB_API_TOKEN`; `WIKIMEDIA_USER_AGENT`; `SENTRY_DSN`; `UMAMI_WEBSITE_ID, UMAMI_URL`; `VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY`; `STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET` (test); `IYZICO_API_KEY, IYZICO_SECRET, IYZICO_BASE_URL` (sandbox); `FEATURE_FLAGS_BOOTSTRAP` (optional JSON).

Secrets in production: `/srv/netmekan/.env` (mode 600, owner `deploy`), never in images or git. Rotation procedure per secret documented in runbook `secrets-rotation.md`.

## 3. CI/CD (GitHub Actions)

```mermaid
flowchart LR
    PR[Pull request / push] --> L[lint + typecheck]
    L --> T[unit + integration tests<br/>(Postgres/Valkey service containers)]
    T --> B[build apps]
    B --> E[E2E Playwright + axe<br/>against compose stack]
    E --> S[security: audit/OSV, Trivy, CodeQL]
    S -->|main branch| I[build & push images to GHCR<br/>tag = git SHA]
    I --> D{manual approval<br/>(environment: production)}
    D --> X[deploy job via SSH:<br/>backup DB → pull images → migrate → up -d → smoke test]
    X -->|smoke fails| R[automatic rollback to previous SHA]
```

- Branch protection on `main`: required checks, no force push.
- Deploy requires manual approval (GitHub environment protection) until the owner opts into continuous deployment.
- Migrations follow **expand → migrate → contract** so old and new code both work during deploy.
- Release notes generated from Conventional Commits; public `/changelog` page optional.

## 4. Production topology (single VPS)

```
VPS (Ubuntu LTS, 4 vCPU / 8 GB / 80+ GB)
├── ufw: allow 22 (SSH, key-only, maybe non-default port), 80, 443 (tcp+udp for HTTP/3)
├── docker compose project "netmekan"
│   ├── caddy        (ports 80/443)          ← only public container
│   ├── web          (internal :3000)
│   ├── api          (internal :4000)
│   ├── realtime     (internal :4001)
│   ├── worker
│   ├── postgres     (volume pgdata)          ← never published
│   ├── valkey       (volume valkeydata, AOF on)
│   ├── seaweedfs    (volume media) [if self-hosted storage chosen]
│   ├── umami        (internal)
│   └── glitchtip    (optional) / or Sentry SaaS
├── /srv/netmekan/.env, compose.prod.yml, Caddyfile
├── restic → off-site repository (Storage Box / S3 bucket)
└── unattended-upgrades, fail2ban, chrony
```

Resource limits per container (`deploy.resources.limits`), `restart: unless-stopped`, healthchecks, log rotation (`json-file` max-size 50m, max-file 5).

## 5. Backups and restore

| What | How | Frequency | Retention |
|---|---|---|---|
| PostgreSQL (main + umami) | `pg_dump -Fc` → restic | Nightly 03:30 TR + before every deploy | 7 daily, 4 weekly, 6 monthly |
| Object storage (media) | restic of SeaweedFS volume or bucket replication | Nightly | same |
| Config (`.env`, Caddyfile, compose) | restic (encrypted) | On change + nightly | same |
| Valkey | Not backed up (ephemeral); AOF for restart durability | — | — |

- **RPO** (max data loss): 24 h at launch (improve to minutes with WAL archiving in Phase 22). **RTO** (time to restore): < 2 h, documented and rehearsed.
- **Restore drill:** monthly automated restore of the latest dump into a temporary container + sanity queries; quarterly full manual drill onto a fresh VPS (runbook `restore.md`).
- 3-2-1 rule explained in lesson 08.

## 6. Monitoring and alerting

| Signal | Tool | Alert when |
|---|---|---|
| Uptime (home, `/api/healthz`, realtime handshake) | External monitor (Uptime Kuma on another machine, or a free hosted monitor) | Down 2 checks in a row |
| Errors | GlitchTip/Sentry | New issue, error spike |
| Logs | `docker logs` + structured JSON; Loki optional | — |
| Metrics | `/metrics` (internal), admin dashboard; Prometheus/Grafana Phase 22 | p95 latency > 500 ms, 5xx > 1 %, queue backlog > 1000, outbox lag > 60 s |
| Host | Simple script/cron + node exporter later | Disk > 80 %, RAM swap heavy, load high |
| Certificates | Caddy logs + external check | < 14 days to expiry |
| Backups | Backup job reports to monitor (heartbeat URL) | Missed heartbeat |
| Security | Failed-login spikes, admin actions out of hours | Thresholds |

Alerts go to the owner via email and optionally Telegram bot.

## 7. Runbooks (written in Phase 8, kept current)

`deploy.md`, `rollback.md`, `restore.md`, `secrets-rotation.md`, `disk-full.md`, `high-error-rate.md`, `db-slow.md`, `spam-wave.md` (registration mode → invite, raise limits, bulk cleanup), `security-incident.md` (contain, rotate secrets, revoke sessions, KVKK breach notification within 72 h to the Board when required ⚖️, user comms), `legal-request.md` (5651/KVKK handling), `email-deliverability.md`, `provider-outage.md` (TMDB/Wikipedia/email down → flags), `maintenance-mode.md`.

Each runbook: symptoms, impact, immediate actions, diagnosis commands, resolution, verification, follow-up (postmortem template in `docs/runbooks/postmortem-template.md`).

## 8. Cost estimate (December 2026, verify)

| Item | Monthly |
|---|---|
| VPS 4 vCPU / 8 GB (e.g., Hetzner CX33-class or CAX21) | ~€8–15 (prices rose in June 2026; check console; plus ~€0.50 IPv4) |
| Off-site backup storage (e.g., Storage Box 1 TB or small bucket) | ~€3–5 |
| Domain (.com ~€10–15/year; .com.tr requires documents) | ~€1 |
| Email provider (free tier for low volume) | €0–10 |
| Error tracking (Sentry free tier or self-hosted) | €0 |
| Cloudflare (Turnstile, optional DNS/CDN) | €0 |
| TMDB, Wikipedia, YouTube embeds | €0 (non-commercial) |
| **Total** | **~€12–30** |

## 9. Maintenance calendar

- Weekly: review Renovate PRs, error tracker, moderation stats.
- Monthly: restore drill (automated check), dependency major updates, access review, disk/cost review.
- Quarterly: full restore drill, security review (ZAP, ASVS delta), legal pages review, incident tabletop.
- Yearly: transparency report, architecture review (ADR updates), domain/cert/vendor renewals.
