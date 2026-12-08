# Phase 13 — Games, score integrity and points

> **What you will understand after this lesson:** why a browser score cannot be
> trusted, how deterministic replay proves a score, what a double-entry ledger
> is, and why a daily seed needs no scheduler.

---

## 1. The cheating problem

A game runs in the browser. The player controls the browser. Anything the client
sends — score, time, moves — can be edited with DevTools or a proxy.

Two broad strategies:

| Strategy             | Example                             | Cost                                 |
| -------------------- | ----------------------------------- | ------------------------------------ |
| Trust + plausibility | score per second, duration bounds   | cheap, weak                          |
| Deterministic replay | server re-runs the game from inputs | strong, only for deterministic games |

netmekan uses replay for **Birleştir** (2048-like) and plausibility for
**Yılan** (snake). The UI labels unverified scores, and only verified scores earn
points.

---

## 2. Deterministic game + seed

The server creates a session with a seed:

```mermaid
sequenceDiagram
    participant Client
    participant API
    participant DB
    Client->>API: POST /games/merge/sessions
    API->>DB: insert session(seed, started_at)
    API-->>Client: seed
    Client->>Client: new MergeGame(seed), play
    Client->>API: score + move log
    API->>API: replay(seed, moves)
    API-->>Client: verified / mismatch
```

`MergeGame` uses a seeded PRNG (`mulberry32`). The first two tiles and every
later spawn come from that stream. Same seed + same moves = same board and
score. The client never sends the board; it sends only directions.

If the client sends a score different from the replay, the API rejects the whole
submission with `game.score_mismatch`. That is the acceptance test.

### Daily challenge

`daily:<UTC date>` is the seed. Every player who starts today gets the same
board. No cron job, no precomputed puzzle table — just a deterministic function
of the date. Streaks would be a separate table.

---

## 3. Why the move log, not the final board?

A board can be fabricated. A move log can be replayed. The log is also compact
(one word per move) and doubles as a replay feature for later.

The log must reject moves that change nothing: if a direction is invalid, the
server stops at that index. A cheater cannot pad a log to inflate the score.

---

## 4. Double-entry points

A normal “balance” column is easy to corrupt: update once too often, or write a
negative by mistake, and the number is wrong forever. A ledger records events:

```text
transaction t1: user:42 +7   reason game:merge
transaction t1: system:mint -7
```

- Balance = `SUM(delta)` for the user.
- Every transaction sums to zero, so points are conserved.
- The unique `(transaction, account, type)` constraint and a source id make
  retries idempotent.
- History is auditable: who earned what, when, for which session.

At scale you cache the balance and rebuild from the ledger; the ledger remains
the source of truth.

---

## 5. Achievements

Achievements reuse `badges` + `user_badges`. The service checks rules after a
finished session (first game, score thresholds, ten games) and inserts the badge
only if missing. Badges are a separate concern from points: the ledger records
currency, badges record milestones.

---

## 6. Leaderboard queries

For each game and period:

1. select finished sessions in the window, ordered by score;
2. skip a user after their first (best) row;
3. take 20.

This is simple and correct. Valkey sorted sets become useful when the query is
hot and the table is large; then the DB remains the durable source and Valkey is
a cache.

---

## 7. What we built

- `packages/games` with `MergeGame`, seeded PRNG, replay and unit tests.
- `game_sessions` and double-entry `points_ledger_entries` migrations.
- Game API: catalog, start session, submit score, leaderboard, points,
  achievements.
- Merge replay verification; snake plausibility checks; verified flag.
- Merge UI with keyboard/touch moves, daily mode, submit result.
- Snake canvas game with keyboard controls.
- Games portal with daily challenge, points balance and leaderboard.
- Game badges and idempotent grants.
- Integration test: valid replay accepted, tampered score rejected, ledger sums
  to zero, leaderboard ranks the player.

**Deferred:** the other six single-player games, multiplayer, Glicko-2, Valkey
leaderboards, streaks/freezes, tournaments, chess anti-cheat, snake replay.

---

## 8. Check yourself

- Why is the seed issued by the server rather than chosen by the client?
- What exactly does the server compare during replay?
- Why does a move log reject “no-op” directions?
- Why does a ledger sum to zero, and what is the system account for?
- Why can the daily challenge work without a scheduled job?
- What is the weakest part of the current anti-cheat model?
