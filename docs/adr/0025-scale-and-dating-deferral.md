# 0025: Scale posture and the dating legal gate

Status: accepted
Date: 2026-12-08

## Context

The last roadmap phase is scale/operations. The dating module (“Tanışma”) carries
a ⚖️ legal gate in the plan: special-category data, moderation, safety and
retention require an owner decision before any code.

## Decision

- **Dating is not built.** The feature flag `dating` exists and is disabled.
  Building it needs explicit owner approval of the legal/policy text, age
  verification approach, retention, reporting and moderation staffing.
- **Scale is measured first.** A dependency-free load probe measures p50/p95/p99
  and error rate. Baseline on the local API: 10 concurrent readers, 5 s, 9,420
  requests, 0 errors, p95 10 ms, ~1,884 req/s (warm/read-only, localhost).
- **Stateless services replicate; stateful ones do not.** API/web/realtime can
  scale horizontally (Socket.IO with the Redis adapter). Postgres, Valkey and
  SeaweedFS need their own replication/backup strategy.
- **Operational docs over premature clustering:** PgBouncer before more API
  replicas, queue external calls, cache hot reads, alerts for 5xx/latency/outbox
  lag/backup age.
- **Graceful shutdown** is enabled so rolling deploys can drain connections.

## Consequences

Easier: a real load probe and a written scaling path exist; the legal risk of
dating is not taken silently. Harder: the site is not yet multi-host; no
autoscaling, no PgBouncer, no queue for every job, no central log/metric stack.
These are owner/infrastructure decisions, not missing code.
