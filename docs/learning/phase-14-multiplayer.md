# Phase 14 — Server-authoritative multiplayer

> **What you will understand after this lesson:** why the server, not the
> browser, must own a match, how a Socket.IO room maps to a game, how REST and
> realtime share one service, and what changes when games get clocks.

---

## 1. One source of truth

```mermaid
sequenceDiagram
    participant A as Player A
    participant API as MatchesService
    participant DB
    participant B as Player B
    A->>API: move(cell)
    API->>API: validate turn/cell/win
    API->>DB: update state
    API-->>A: new state
    API-->>B: match:state (room)
```

If the browser decided the winner, a modified client could declare victory. The
server receives an **intent** (`cell = 2`), validates it against the stored
state, computes the result and persists before broadcasting.

The JSON state is small (`cells`, `turn`, `winner`, `draw`), so the whole state
is broadcast. For chess, sending the full move list is still small; for a
drawing game, stroke diffs are the right payload.

---

## 2. One service, two transports

REST and Socket.IO both call `MatchesService.move`:

- REST: lobby, joining, tests, clients without WebSocket.
- Socket: low-latency moves, room broadcast.

Duplicating validation in the gateway would eventually diverge. The gateway is a
transport adapter: parse, authorise, call the service, emit.

Rooms are named `match:{id}`. A user can join only after the service confirms
the match exists; spectators are allowed to watch but the service rejects their
moves.

---

## 3. Reconnect and reload

The client joins the room and also fetches `GET /matches/:id`. A reload or a
dropped socket therefore restores the full state. The server keeps no session
state that would be lost on restart; the database is authoritative.

For real games, reconnection also needs a clock and an abandonment rule. “The
socket dropped” is not a loss by itself: the player may reconnect before the
clock runs out.

---

## 4. Ordering and races

Two moves arriving at the same time can both read the same state. Without a
version check, the second write can overwrite the first. This slice accepts that
risk for casual play. The fix is a monotonically increasing `moveCount` (or a
`version` column) in the `WHERE` clause, rejecting stale writes.

The client should also send a `clientSeq` so retries are idempotent. Neither is
implemented yet; both are listed as follow-ups. Naming the gap is part of the
architecture, not an omission to hide.

---

## 5. What we built

- XOX and Connect Four rules in `packages/games`, with unit tests for win,
  draw, out-of-turn, taken cell and full column.
- `game_matches` table and migration.
- REST: list, create, join, get, move.
- Socket: `match:join`, `match:move`, `match:state` room broadcast, spectator
  read-only.
- Lobby and board UI at `/games/multiplayer` and `/games/multiplayer/[id]`.
- Integration test: join, legal moves, out-of-turn rejected, taken cell rejected,
  winner detected and persisted.

**Deferred:** chess, drawing/guessing, trivia, clocks, Glicko-2, tournaments,
match chat, `clientSeq`/version checks, rematch and ratings.

---

## 6. Check yourself

- Why does the client send a cell instead of the resulting board?
- What would go wrong if the gateway validated moves itself?
- How does a reload restore a match if the room membership is gone?
- What race can two simultaneous moves cause, and what column would fix it?
- Why are spectators allowed in the room but not in the move path?
- Which extra state does chess need that XOX does not?
