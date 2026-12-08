# Phase 22 — Scale and operations, measured

> **What you will understand after this lesson:** what “stateless” buys you, why
> a load test beats guessing, which component breaks first, and why dating is a
> legal decision rather than a schema.

## 1. Stateless vs stateful

A process is stateless when a restart loses nothing that matters. The API keeps
sessions in Postgres, the realtime gateway keeps rooms in Socket.IO + Redis, and
the worker writes to Postgres. Restart any of them and users reconnect.

Postgres, Valkey and object storage are stateful. You do not “scale” them by
starting a second container; you replicate, back up and fail over deliberately.

## 2. Measure first

```bash
node infra/scripts/load-test.mjs http://localhost:4000 20 10
```

It probes health, forum categories and a sözlük list and prints p50/p95/p99 and
errors. On the local API, 10 concurrent readers for 5 s produced **9,420
requests, 0 errors, p50 5 ms, p95 10 ms, p99 13 ms (~1,884 req/s)**. That is a
read-only localhost baseline, not a capacity promise; it tells you the code is
not obviously serialising requests.

## 3. The usual bottlenecks

1. **Database connections.** Each replica opens a pool. 4 replicas × 20 = 80
   connections; add PgBouncer before adding more.
2. **Realtime fan-out.** Rooms are cheap until thousands of sockets × messages.
   Watch Redis clients and network, not CPU alone.
3. **External I/O.** Feeds, Wikipedia, link checks, email and AI calls need
   queues and per-host concurrency limits.
4. **CPU-bound media.** Sharp/image work belongs in the worker with a concurrency
   cap.
5. **Search.** A GIN `tsvector` index is fine for tens of thousands of posts;
   measure `EXPLAIN ANALYZE` before adding a search cluster.

## 4. Rollout that can be rolled back

Build once by SHA → run `migrate deploy` as a one-shot → roll one replica → watch
errors/latency → roll the rest. Migrations must be expand/contract so the old
image can still run during the transition.

## 5. The dating gate

Dating involves special-category personal data, safety risks, moderation load and
retention rules. The plan marks it ⚖️. The correct engineering move is **not** to
ship a schema and hope; it is to stop and get an owner decision on:

- age verification and 18+ enforcement;
- visibility, blocking and reporting;
- data minimisation, retention and deletion;
- moderator staffing and illegal-content handling.

The `dating` flag exists, disabled, so the decision is visible.

## 6. What we built

- Load probe script, scaling runbook, graceful shutdown.
- Feature flag for dating, disabled.
- Baseline measurement recorded.

**Deferred:** PgBouncer, multi-host deployment, autoscaling, central
logs/metrics/alerts, queueing every background job, dating module.
