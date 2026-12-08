# Scaling and operating under load

This runbook is for the day localhost is no longer enough.

## 1. What is stateless

| Process  | State                                                             | Scale rule                                                                                                 |
| -------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| web      | none beyond the build                                             | replicate freely behind Caddy                                                                              |
| api      | sessions live in Postgres; CSRF is derived from the session token | replicate freely                                                                                           |
| realtime | Socket.IO rooms + Redis adapter                                   | replicate; sticky sessions not required with the adapter, but keep polling on one instance if not using it |
| worker   | duplicate-safe jobs                                               | **one** worker per scheduled job, or make every job idempotent with a lock                                 |

Postgres, Valkey, SeaweedFS and Mailpit are stateful and must not be scaled by
copying containers without their own replication strategy.

## 2. Budgets and limits already in code

- Rate limits in Valkey for auth, posting, chat, games, polls and newsletter.
- Request bodies, media and feed responses are size-capped.
- `SafeHttpClient` caps redirects, outbound size and time.
- Queries are cursor/offset paginated; the forum search uses a `tsvector`.

## 3. First bottlenecks to measure, not guess

1. **Postgres connections.** One pool per API/realtime replica. With 4 API
   replicas × 20 connections, Postgres sees 80. Use PgBouncer before adding more.
2. **Realtime fan-out.** A room broadcast is cheap; thousands of rooms and a
   Redis adapter are a network cost. Measure with `docker stats` and Redis
   `info clients`.
3. **News/link workers.** External calls are serial per source. Move to a queue
   with concurrency limits and per-host rate limits before adding sources.
4. **Media processing.** Sharp work is CPU-bound; keep it in the worker and
   cap concurrency to `cpus - 1`.
5. **Search.** `tsvector` + GIN is fine for tens of thousands of posts; beyond
   that consider a dedicated search service, but only after measuring.

## 4. Load probe

```bash
node infra/scripts/load-test.mjs http://localhost:4000 20 10
```

It measures p50/p95/p99 and error count for health, forum categories and sözlük
lists. Run it before and after an optimisation; do not tune from anecdotes.

## 5. Vertical first, then horizontal

A 16-core/32 GB VPS with tuned Postgres often beats a premature cluster. Before
horizontal scaling:

- add indexes for the actual slow queries (`EXPLAIN ANALYZE`);
- cache hot public reads (categories, sözlük lists) in Valkey with short TTLs;
- move email/news/media to queues;
- separate the worker from the API host.

## 6. Observability requirements

- `/metrics` scraped every 15 s (Prometheus).
- `/readyz` for load balancer health, `/healthz` for liveness.
- Structured logs with request id; ship to a central store.
- Alerts: 5xx rate, p95 latency, outbox lag, queue depth, disk > 80%, backup
  age > 26 h, certificate expiry.
- Reconcile the points wallet nightly; alert on any mismatch.

## 7. Rollout

1. Build once, tag by git SHA, push to GHCR.
2. Run migrations as a one-shot job (`migrate deploy`).
3. Roll one replica, watch errors/latency, then the rest.
4. Roll back by deploying the previous SHA; migrations must be
   expand/contract-compatible.
