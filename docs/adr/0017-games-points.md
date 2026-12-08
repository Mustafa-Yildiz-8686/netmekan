# 0017: Deterministic games, score verification and the points ledger

Status: accepted
Date: 2026-12-08

## Context

Phase 13 needs a games portal, at least one replay-verifiable single-player game,
leaderboards, achievements and the points economy core that the marketplace will
reuse. Client scores are untrusted; a modified client can submit any number.

## Decision

- **Shared deterministic engine** in `packages/games`. `MergeGame` owns the
  board, score and a seeded PRNG. The client and server instantiate it with the
  same seed; no RNG state crosses the wire.
- **Server-issued sessions.** `POST /games/:key/sessions` records the user, seed,
  mode and start time. The seed is random for solo and `daily:<UTC date>` for the
  daily challenge, so every player gets the same daily board.
- **Replay verification.** The client submits its direction log and score. The
  server replays the log from the server seed and rejects (a) impossible moves
  and (b) any score that differs from the replay. Only verified sessions enter
  the merge leaderboard or earn points.
- **Snake is plausibility-only.** There is no replay yet, so the server applies
  a maximum score rate and stores `verified=false`. Unverified results are
  labelled and do not earn points. A deterministic input-log replay is a later
  improvement.
- **Double-entry points ledger.** `points_ledger_entries` stores a positive user
  entry and a negative `system:mint` entry under one transaction id. Balances
  are derived with `SUM(delta)`, never stored as a mutable counter. The
  `(transaction, accountType, accountId)` unique constraint and the source id
  make awards idempotent.
- **Achievements** reuse the existing badge tables with `game-*` keys: first
  game, 128/512 merge, ten games. Granting is idempotent.
- **Leaderboards** are SQL queries over finished sessions, deduplicated per user
  and filtered by period. Valkey sorted sets are deferred until the query is
  hot; correctness first.
- **Catalog** is code, not a table: `merge` and `snake` for now. More games can
  register without a migration.

## Consequences

Easier: the anti-cheat model is provable for merge; the ledger is reusable by
marketplace and learning rewards; daily seeds need no scheduler. Harder: two
games now, eight planned; snake has no integrity guarantee; leaderboard queries
scan sessions and will need indexes/materialisation at scale; points have no
spending path until Phase 17 (marketplace/payments).
