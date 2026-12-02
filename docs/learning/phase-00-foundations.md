# Lesson 00: How the web works and how netmekan is organised

> Phase 0 · Reading time ~35 min · Prerequisites: none
>
> This lesson is the map you will use for every later phase. It explains what
> happens between typing a URL and seeing a page, then shows the same ideas in
> netmekan's actual code, containers and logs.

## 1. The big picture

A website is not one program. It is a conversation between programs on different
machines: a **client** asks, a **server** answers, and behind the server several
specialised processes talk to databases, caches and each other.

In Phase 0 we built the smallest honest version of that conversation. You can
open `http://localhost:3000` and see a page rendered by Next.js. That page,
before it reaches your browser, asks a separate NestJS API on port 4000 whether
it is healthy. The API asks PostgreSQL and Valkey whether _they_ are healthy.
Nothing about this is cosmetic: the same shape — web → API → database — survives
all 23 phases, from forums to payments.

The goal of this phase was not features. It was to make every later feature have
a home, a health check, a log line, a test and a place in the repository.

## 2. Concepts from zero

### 2.1 Client and server

A **client** is a program that initiates a request. A **server** is a program
that listens for requests and responds. The words describe roles, not hardware:
your laptop can run both, and one process can be a server for one thing and a
client for another.

Analogy: a restaurant. You (client) ask the waiter (request); the kitchen
(server) prepares; the waiter brings the plate (response). You do not enter the
kitchen, and the kitchen does not know your table's conversation.

In netmekan:

- Your browser is the client for the web page.
- Next.js on port 3000 is the server for that page.
- Next.js is simultaneously a **client** of the API on port 4000.
- The API is a **client** of PostgreSQL and Valkey.

This chain is why a page can fail even when "the website is up": the web server
answers, but its downstream dependency does not.

### 2.2 Names, addresses, and DNS

Every machine on a network has an **IP address**. IPv4 looks like
`127.0.0.1`; IPv6 looks like `::1`. `127.0.0.1` and `::1` are special: they mean
"this machine" (loopback). `localhost` is a name that resolves to them.

**DNS** (Domain Name System) is a distributed phone book. It maps a name like
`netmekan.com` to an IP address, plus records for mail (MX), certificates (CAA)
and more. DNS is hierarchical: root servers → top-level domain servers →
authoritative servers for the domain. Your operating system and browser cache
answers for a while (the TTL).

For Phase 0, DNS is intentionally boring: everything is `localhost`. In Phase 8
you will add A/AAAA records pointing `netmekan.com` at a VPS, and CAA records
restricting who may issue certificates.

**Why this matters for the project manager:** DNS is a dependency you do not
control end-to-end. A wrong record can make a deployed, healthy server
unreachable for hours. That is why DNS changes belong in a launch checklist with
a rollback value.

### 2.3 Ports and processes

A **process** is a running program with its own memory. A **port** is a number
that identifies a network service on a machine. The pair `IP:port` is an
endpoint: `127.0.0.1:4000`.

One process can listen on one port; two processes cannot listen on the same
`IP:port` at the same time. This is why the plan maps Docker PostgreSQL to host
port **5433**: your machine may already run a system PostgreSQL on 5432, and we
do not want to fight it.

netmekan's development ports:

|        Port | Process             | Purpose                           |
| ----------: | ------------------- | --------------------------------- |
|        3000 | Next.js (`web`)     | HTML pages, browser assets        |
|        4000 | NestJS (`api`)      | JSON API `/api/v1`, health checks |
|        4001 | NestJS (`realtime`) | Socket.IO WebSocket endpoint      |
| 5433 → 5432 | Docker PostgreSQL   | Main database                     |
|        6379 | Docker Valkey       | Cache, queues, sessions later     |
| 1025 / 8025 | Mailpit             | SMTP in / web UI out              |
|        8333 | SeaweedFS           | S3-compatible object storage      |

Notice that container ports can be **published**: `5433:5432` means "host port
5433 forwards to container port 5432". Inside the container, PostgreSQL still
listens on its normal 5432. This is a common source of confusion.

### 2.4 TCP, TLS, and HTTP

**TCP** gives two programs a reliable, ordered stream of bytes. It handles lost
packets, reordering and flow control. You rarely think about it, but every HTTP
request, database connection and WebSocket starts as a TCP connection.

**TLS** sits on top of TCP and adds encryption and identity verification.
HTTPS is simply HTTP sent inside a TLS session. In production, Caddy obtains a
certificate from Let's Encrypt (via the ACME protocol), proves control of the
domain, and terminates TLS. Inside the private Docker network, services often
speak plain HTTP because the network is not reachable from the internet.

**HTTP** is the request/response language. A request has:

```
GET /healthz HTTP/1.1
Host: localhost:4000
Accept: application/json
User-Agent: curl/8.x
```

A response has:

```
HTTP/1.1 200 OK
content-type: application/json; charset=utf-8
x-request-id: 9a4f...
content-length: 105

{"status":"ok","service":"api",...}
```

Important properties:

- HTTP is **stateless**: each request stands alone. Sessions (Phase 2) are built
  on top of this with cookies.
- Methods carry intent: `GET` reads, `POST` creates, `PUT`/`PATCH` update,
  `DELETE` removes. `GET` must not change state.
- Status codes are grouped: `2xx` success, `3xx` redirect, `4xx` client mistake,
  `5xx` server mistake. `503` in `/readyz` means "alive but not ready".

### 2.5 A real request in netmekan

Start the stack and run:

```bash
curl -i http://localhost:4000/readyz
```

Actual output from the built project (values vary):

```http
HTTP/1.1 200 OK
x-request-id: 0f0f0e6e-...
content-type: application/json; charset=utf-8
content-length: 219
Date: Wed, 02 Dec 2026 09:26:21 GMT

{
  "status": "ready",
  "service": "api",
  "checks": {
    "database": { "status": "up", "latencyMs": 17.22 },
    "valkey":   { "status": "up", "latencyMs": 4.12 }
  },
  "version": "0.1.0",
  "time": "2026-12-02T09:26:21.710Z"
}
```

What each part proves:

- The TCP connection succeeded and a process is listening on 4000.
- The process is the API (`service: "api"`).
- It ran a real `SELECT 1` against PostgreSQL and a `PING` against Valkey.
- The `x-request-id` ties this response to the matching JSON log line.

When the home page loads, the browser requests `/` from Next.js. Next.js, on the
server, calls the API twice (liveness and readiness), renders HTML with the
results, and sends that HTML to the browser. The browser never needs to know the
API's internal address. This is **server-side rendering (SSR)**, covered in depth
in Lesson 01.

### 2.6 Containers versus virtual machines

A **virtual machine** emulates a whole computer, including a kernel. A
hypervisor (KVM, VMware, Hyper-V) runs many VMs on one physical host. Isolation
is strong; the cost is a full OS per VM.

A **container** is a normal Linux process with restricted views: its own
filesystem layer, network namespace, process namespace and resource limits. All
containers share the host kernel. Isolation is weaker than a VM, but startup is
fast and overhead is small.

Analogy: a VM is a separate house with its own foundation. A container is a room
in a shared building with its own lock and furniture. If the building's
foundation cracks (kernel bug), rooms are affected; but rooms are much cheaper
to build.

Docker images are built from layers. `postgres:18-alpine` is a small Alpine
Linux base plus the PostgreSQL binaries. A container is an instance of an image
with a writable layer and, in our case, a named volume for durable data.

In development we run only **data services** in Docker:

```yaml
postgres: host 5433  → container 5432   (volume pgdata)
valkey: host 6379  → container 6379   (volume valkeydata)
mailpit: 1025 SMTP, 8025 web UI
seaweedfs: 8333 S3, 8888 filer, 9333 master (volume seaweeddata)
```

The Node apps run natively so that hot reload is fast and the machine's limited
RAM is not consumed by four more containers.

### 2.7 Monorepo, packages, and task graphs

A **monorepo** keeps several deployable apps and several shared libraries in one
git repository. A **workspace** is one package inside it. pnpm links workspace
packages by name (`@netmekan/contracts`) without publishing them to npm.

Why a monorepo here?

- One pull request can change the API contract and both consumers.
- Shared TypeScript types and Zod schemas cannot drift between web and server.
- One CI configuration, one lockfile, one code review.
- The learning value is high: you see the boundaries in one place.

The cost: tooling complexity, and the temptation to create cyclic dependencies.
Our rule (from `docs/plan/02-architecture.md`) is that modules talk through
service interfaces and domain events, not by importing each other's database
code.

**Turborepo** reads `pnpm-workspace.yaml`, builds a task graph, runs tasks in
dependency order and caches outputs. `pnpm build` builds
`@netmekan/config`? (no build), `@netmekan/contracts`, then `@netmekan/db`, then
the apps. The `^build` syntax means "build my dependencies first".

### 2.8 Git as a project-management tool

Git stores snapshots, not diffs, although it displays diffs. A **commit** has a
unique hash, a parent, an author, a timestamp and a message. A **branch** is just
a pointer to a commit; creating one is cheap. Merging combines histories.

As an AI-assisted project manager, you will mostly review:

- **What changed** (`git diff`): files and intent.
- **Why** (commit message and ADR): the decision behind the change.
- **Proof** (tests and CI): evidence that acceptance criteria hold.

**CI (continuous integration)** is an automated pipeline that runs lint,
typecheck, tests and build on every push or pull request. Our workflow lives in
`.github/workflows/ci.yml`. It is written but not running because there is no
GitHub remote yet (ADR 0002). Until then, `pnpm lint && pnpm typecheck && pnpm
test && pnpm build` is the local CI.

## 3. How it works in netmekan

### 3.1 Startup order

```mermaid
sequenceDiagram
    participant D as Docker
    participant DB as PostgreSQL
    participant V as Valkey
    participant A as api
    participant R as realtime
    participant WK as worker
    participant W as web
    D->>DB: create container, mount volume
    D->>V: create container, AOF on
    W->>A: (render) GET /healthz
    W->>A: (render) GET /readyz
    A->>DB: SELECT 1
    A->>V: PING
    WK->>V: BullMQ connection
    WK->>WK: enqueue + process "hello"
```

The order matters less than the **contracts**: web tolerates an API that is down
(it renders an error state), and the API's liveness does not depend on the
database. Readiness is where dependencies are allowed to make the answer red.

### 3.2 The repository is the architecture

```
apps/web        presentation, routing, SSR, browser assets
apps/server     business logic, three process roles
packages/contracts  shared Zod schemas (the API contract)
packages/db     Prisma schema, migrations, generated client, seed
packages/config shared TypeScript/ESLint/Prettier rules
infra/compose   development data services
docs/plan       the product and engineering plan
docs/adr        decisions made during the build
docs/learning   these lessons
```

The boundary that matters most: **web never talks to PostgreSQL**. All reads and
writes go through the API. This gives one place for authentication,
authorisation, validation and auditing (decision D3). It also means the web app
can be statically cached or replaced without touching data rules.

### 3.3 One codebase, three processes

`apps/server` has three entrypoints:

- `main.api.ts` — HTTP JSON API, Fastify adapter, global prefix `/api/v1`,
  health at `/healthz` and `/readyz`.
- `main.realtime.ts` — Express + Socket.IO, path `/ws/socket.io`.
- `main.worker.ts` — Nest application context (no HTTP), BullMQ worker and the
  outbox relay.

They share `InfrastructureModule` (config, Prisma, Valkey) and the logger
configuration, but they start independently. A crash in the worker must not take
down login; a WebSocket storm must not slow the API.

### 3.4 Configuration is validated before serving

`apps/server/src/core/config/env.schema.ts` defines every variable with Zod and
**fails fast**:

```ts
DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
SESSION_SECRET: z.string().min(32, "SESSION_SECRET must be at least 32 characters"),
APP_ENCRYPTION_KEY: z.string().regex(/^[0-9a-f]{64}$/i, "..."),
```

If a secret is missing, the process exits with a readable error instead of
starting half-broken and failing later in a user request. Secrets live in `.env`
(git-ignored) in development and in the container environment in production;
`.env.example` documents the shape without real values.

### 3.5 Logs you can actually use

Every API request gets a **request ID**. The response header is `x-request-id`;
the pino log line carries the same `reqId`; the RFC 9457 error body carries
`requestId`. A user can send you the ID from an error page and you can find every
line for that request without storing personal data.

```json
{
  "level": 30,
  "time": "2026-12-02T09:26:21.683Z",
  "service": "api",
  "reqId": "0f0f0e6e-...",
  "req": { "method": "GET", "url": "/healthz" },
  "res": { "statusCode": 200 },
  "msg": "request completed"
}
```

Two rules: never log passwords, tokens, cookies or full email addresses; and
health probes are excluded from access logs so they do not drown real traffic.

### 3.6 Data: Prisma 7, migrations, and the outbox

The first migration creates four PostgreSQL extensions and three tables:

- `pg_trgm`, `unaccent` — fuzzy and accent-insensitive search (Phase 4).
- `citext` — case-insensitive email/username columns (Phase 2).
- `pgcrypto` — cryptographic helpers (Phase 2).
- `outbox_events` — domain events waiting to be published.
- `feature_flags` — module switches editable at runtime.
- `site_settings` — small admin-editable key/value settings.

Prisma 7 changed two things that matter: it requires a **driver adapter**
(`@prisma/adapter-pg`) and a `prisma.config.ts`; the generated client is plain
TypeScript inside the repository. That is why `packages/db` exports a
`NetmekanPrismaClient` class instead of relying on a magic `@prisma/client`.

The **transactional outbox** solves a subtle bug: if you write to the database
and then push to a queue, either step can fail independently. Write the event row
in the same transaction as the business row, then a relay reads unpublished rows
and publishes them, marking them published. In Phase 0 the relay only logs; in
Phase 4/5 it will fan out notifications, search indexing and emails.

### 3.7 The web page is a diagnostic instrument

The home page is deliberately not a marketing page. It shows:

- API liveness (version, uptime).
- Readiness and the two dependency checks.
- A reminder that the API call happened on the server.

This is how you learn to debug: a page that tells you which component is down is
worth more than a page that hides failures behind a friendly error.

## 4. Why this design (and not another)

### Next.js + NestJS instead of one full-stack framework

Next.js could own the database and auth. We deliberately do not let it. Reasons:

- One authoritative API layer for rules, validation and auditing.
- Separate scaling: HTML rendering and JSON business logic have different
  bottlenecks.
- Teaching value: the client/server boundary is visible, not hidden in server
  actions.
- Security: fewer framework-specific mutation surfaces; Server Actions are
  disabled by decision D3.

Cost: more code and a network hop between web and API. For a community site that
hop is on a private Docker network and costs single-digit milliseconds.

### Native apps + Docker data services

Running four Node processes and four data containers would exceed the machine's
comfortable RAM. Data services benefit from Docker (versions, volumes, no host
pollution); Node apps benefit from native hot reload. Production runs everything
in containers, so the same images and environment variables are used there.

### Monorepo + Turborepo

A polyrepo would require publishing `@netmekan/contracts` and coordinating
versions across repositories. For a one-person project with shared types, one
repository is simpler. Turborepo adds caching and correct task ordering; without
it, `pnpm -r build` would build apps before the packages they import.

### ESM server

NestJS 12 is ESM-only, and TypeScript 6's NodeNext resolution requires `.js`
extensions in relative imports. This was a real friction point in Phase 0 (see
`docs/learning/_scratch/phase-00.md`). We accepted it because staying on an
older Nest major to preserve CommonJS would create a larger upgrade later. The
lesson: a framework's module system is an architectural constraint, not a style
preference.

### If netmekan had 1,000× more users

The same shape would remain, but each arrow would change:

- Web and API would run several replicas behind Caddy/Cloudflare.
- PostgreSQL would get a managed instance, read replicas and PITR backups.
- Valkey would become a cluster; sessions and rate limits are already designed
  to live there.
- Object storage would move to a managed bucket/CDN.
- The outbox relay would become a dedicated consumer group with idempotent
  handlers.

Nothing in Phase 0 blocks that path; the point of separating processes and using
opaque IDs is to keep the door open.

## 5. What can go wrong

**Port already in use.** Another Postgres or Node process owns 3000/4000/5433.
Symptom: `EADDRINUSE`, or the API connects to the wrong database. Diagnosis:
`ss -ltnp | grep 5433`, `docker ps`, `lsof -i :4000`.

**Docker is up but the app is not.** Containers can be "running" while the
service inside is still initialising. That is why compose has healthchecks and
why `/readyz` exists: "running" is not "ready".

**The health check lies.** A liveness probe that queries the database will fail
during a database outage and cause the orchestrator to restart a perfectly
healthy API, making things worse. Liveness must be cheap; readiness carries
dependency checks.

**Config drift.** A developer runs with `DATABASE_URL` pointing at a staging
database, or a production deploy forgets a new variable. Fail-fast validation
and `.env.example` prevent most of this. Never log the values.

**Committed secrets.** Once a secret is in git history it is compromised, even if
you delete the file later. Rotate it. Our `.gitignore` excludes `.env`; CI uses
its own ephemeral secrets; `.env.example` contains placeholders only.

**ESM/CommonJS mismatch.** `require()` of an ESM package or a missing `.js`
extension produces confusing errors. The fix is structural (package type,
NodeNext resolution), not a random `--experimental` flag.

**Supply-chain risk.** A dependency can run install scripts, be abandoned, or be
compromised. pnpm 12 blocks build scripts unless allow-listed
(`allowBuilds` in `pnpm-workspace.yaml`); the lockfile pins integrity hashes; CI
should run `pnpm audit`/OSV scanning. Review new dependencies, especially ones
with native code.

**Memory pressure.** On a 14 GB machine with other services running, starting
everything at once can trigger the OOM killer. Check `free -h` and
`docker stats`; stop Umami/GlitchTip-like extras when not needed.

**A real incident to learn from:** the 2021 Log4Shell vulnerability showed how a
single widely used logging library can become an internet-wide remote-code
execution vector. The lessons: keep dependencies current, know what is in your
dependency tree, and have a fast way to identify affected services. Our future
Renovate/OSV pipeline exists for exactly this.

## 6. Try it yourself (no coding)

1. **See the request.** Run `curl -v http://localhost:4000/healthz`. Identify the
   request line, `Host` header, response status, `content-type` and
   `x-request-id`. Then run `curl -v http://localhost:4000/readyz` and compare.
2. **Break readiness.** Stop PostgreSQL:
   `docker compose -f infra/compose/compose.dev.yml stop postgres`. Curl
   `/readyz` → `503` with `database: down`. Curl `/healthz` → still `200`. Start
   it again and watch readiness recover. This is the difference between
   liveness and readiness.
3. **Inspect a container.** `docker inspect netmekan-postgres | jq '.[0].State'`
   and `.[0].NetworkSettings.Ports`. Then
   `docker compose -f infra/compose/compose.dev.yml exec postgres psql -U netmekan -d netmekan -c '\dx'`
   to see the four extensions.
4. **Follow a request in the logs.** Open the API terminal, run
   `curl -H 'x-request-id: lesson-00' http://localhost:4000/healthz`, and find
   `lesson-00` in the log and response header. Try without the header and note
   the generated UUID.
5. **Look at the database.** `PGPASSWORD=netmekan psql -h localhost -p 5433 -U netmekan -d netmekan`
   then `\dt`, `select key, enabled from feature_flags;`,
   `select id, type, published_at from outbox_events;`. Quit with `\q`.
6. **Prove the page is server-rendered.** In DevTools → Network, open `/` with
   "Disable cache". View the response body: the health values are already in the
   HTML, before any JavaScript runs.
7. **Break the API on purpose.** Stop the API process, reload the page. It should
   still render, with an unreachable/unhealthy API card. Restart it. Note how the
   web app degrades instead of crashing.
8. **Read a migration.** Open
   `packages/db/prisma/migrations/20261202092551_init/migration.sql`. Find the
   `CREATE EXTENSION` lines and the `CREATE INDEX` line. Ask: what would happen
   if we ran this file twice? (Prisma records applied migrations, so it does not.)

## 7. Project-manager corner

**How to specify this work.** A good Phase 0 brief is not "set up the project".
It is: "A developer can clone the repo, run four commands, and reach a page that
shows API, database and cache health; `pnpm lint/typecheck/test/build` pass; no
secrets are committed; the architecture and versions are documented." That is
testable.

**How to review the output.** Look for:

- `git status` — no `.env`, no `node_modules`, no generated client committed.
- `README.md` — can a stranger run it without asking questions?
- `docker compose config` — valid YAML, no ports exposed that should be private.
- `.env.example` — every variable the app requires, with safe placeholders.
- `docs/adr/` — are the non-obvious choices explained?
- Tests — do they assert _behaviour_ (readiness 200 with real Postgres) or just
  that a function was called?

**Risks to ask about.** "What happens if Postgres is down?" "What happens if two
databases listen on the same port?" "Which secrets exist, where are they stored,
and how are they rotated?" "What is pinned, and what can silently change on the
next install?" "Which parts of this are not covered by tests?"

**Effort.** Phase 0 looks like plumbing but is disproportionately valuable: every
later phase inherits its conventions. In this session it included several real
compatibility problems (NestJS 12 ESM, Prisma 7 adapters, pnpm build-script
allow-listing, SeaweedFS binding). A reasonable estimate for a human team is
2–4 days; an AI agent with a clear plan and a fast machine did it in one session,
but the review and manual testing still belong to the owner.

## 8. Quiz

<details>
<summary>1. Why does `/healthz` not query PostgreSQL?</summary>

Because liveness answers "is the process alive?". If it depended on the database,
a database outage would make the process look dead and cause unnecessary
restarts, making the outage worse. Dependency health belongs in `/readyz`.
</details>

<details>
<summary>2. What is the difference between `localhost:5433` and `postgres:5432`?</summary>

`localhost:5433` is the host side of a published Docker port. `5432` is the port
PostgreSQL listens on inside the container. Docker forwards host 5433 to container 5432. The app running on the host uses 5433; another container on the same Docker
network would use `postgres:5432`.
</details>

<details>
<summary>3. Why does the browser not call the API directly?</summary>

The page is server-rendered: Next.js calls the API from the server and embeds
the result in HTML. This keeps API addresses internal, improves first paint and
SEO, and avoids CORS. Interactive browser calls will still go through the
same-origin `/api` proxy.
</details>

<details>
<summary>4. What does the `__Host-` cookie prefix (Phase 2) have to do with origins?</summary>

`__Host-` forces a cookie to be `Secure`, have `Path=/`, and have no `Domain`
attribute, so it is bound to exactly the origin that set it. It reduces cookie
tossing and subdomain attacks. It only works because production is same-origin
behind Caddy; a separate `api.` subdomain would complicate it.
</details>

<details>
<summary>5. Why is the outbox table needed if BullMQ already retries jobs?</summary>

BullMQ retries jobs that reached the queue. The outbox covers the gap between
the database commit and the queue push: without it, a crash after commit but
before enqueue loses the event forever. The outbox row commits atomically with
the business change.
</details>

<details>
<summary>6. Why did the server have to become an ESM package?</summary>

NestJS 12 ships ESM-only. A CommonJS file cannot `require()` an ESM package
cleanly, so the server declares `"type": "module"` and uses NodeNext resolution.
That in turn requires `.js` extensions in relative imports and SWC for tests so
decorator metadata is emitted.
</details>

<details>
<summary>7. What is the difference between a container and a VM?</summary>

A VM emulates a whole computer, including its own kernel, via a hypervisor. A
container is an isolated process sharing the host kernel, with namespaces and
cgroups for isolation and limits. Containers start faster and cost less; VMs
isolate more strongly.
</details>

<details>
<summary>8. Why is `pnpm-lock.yaml` committed?</summary>

It pins exact versions and integrity hashes so every machine and CI runner
installs the same dependency tree. Without it, a transitive dependency could
change between installs ("works on my machine").
</details>

<details>
<summary>9. What does a request ID let you do that a timestamp does not?</summary>

A timestamp narrows the search; a request ID identifies exactly one request
across logs, error bodies and downstream calls, even when many requests happen in
the same millisecond. It is the join key for debugging.
</details>

<details>
<summary>10. Why does the plan prefer one VPS with Docker Compose over Kubernetes at launch?</summary>

Kubernetes adds control-plane complexity, cost and operational surface that one
person does not need for a low-traffic community site. Compose on one VPS is
understandable end-to-end, cheap (~€12–30/month) and teaches the fundamentals.
Kubernetes can be learned later without changing the application architecture.
</details>

## 9. Glossary additions

Client, server, process, port, IP address, DNS, TCP, TLS, HTTP, status code,
header, JSON, container, image, VM, monorepo, workspace, dependency, lockfile,
Turborepo, commit, branch, diff, CI, liveness, readiness, reverse proxy, API, ORM,
migration, seed, environment variable, secret, Zod, feature flag, outbox, queue,
worker, WebSocket, structured logging, request ID, PostgreSQL, Valkey, S3,
object storage, Mailpit, ESM/CommonJS, TypeScript, pnpm, Docker Compose. All are
defined in [`glossary.md`](glossary.md).

## 10. Go deeper

- MDN, _An overview of HTTP_ — https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview
- Julia Evans, _How DNS works_ (zine) — https://wizardzines.com/zines/dns/
- Docker, _What is a container?_ — https://www.docker.com/resources/what-container/
- PostgreSQL documentation, _Transactions_ — https://www.postgresql.org/docs/current/tutorial-transactions.html
- Martin Fowler, _Transactional outbox_ — https://microservices.io/patterns/data/transactional-outbox.html
- OWASP ASVS 5.0 — https://owasp.org/www-project-application-security-verification-standard/
