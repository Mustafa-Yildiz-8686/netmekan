# 0018: Server-authoritative multiplayer matches

Status: accepted
Date: 2026-12-08

## Context

Phase 14 needs realtime two-player games. The first slice is tic-tac-toe (XOX)
and Connect Four, both simple enough to validate the architecture before chess,
drawing and trivia.

## Decision

- **Rules in `packages/games`.** `applyMatchMove` validates turn, cell, column
  occupancy and win/draw for both games. The client never decides the outcome.
- **`game_matches` table** stores players, status (`waiting`, `live`, `finished`),
  the full JSON state, move count, winner and timestamps. No in-memory game state
  is required for correctness; a restart loses nothing.
- **REST for lobby and fallback.** Create, join, list and a `moves` endpoint
  work over HTTP. This makes integration tests and non-Socket clients possible.
- **Socket.IO for live play.** `match:join` checks the match and joins a
  `match:{id}` room; `match:move` calls the same service and broadcasts
  `match:state` to the room. Both the REST response and socket event carry the
  same view.
- **Spectators** can join the room and receive state but `move` rejects anyone
  who is not player one or two.
- **State replacement, not diffs.** The whole small state is sent. Diff protocols
  are an optimisation for chess-sized payloads; they add ordering bugs early.
- **No ratings or clocks yet.** Matches are casual. Glicko-2, time controls,
  reconnect deadlines and tournaments remain for the scale/multiplayer polish
  phase.

## Consequences

Easier: rules are reusable and testable; the same shape supports more board
games; a reconnect just fetches the match. Harder: every move writes the whole
JSON state; there is no `clientSeq`/version check yet, so two simultaneous
clients could race (last write wins). Chess needs move history, clocks and
server-side legal-move generation before it can reuse this table.
