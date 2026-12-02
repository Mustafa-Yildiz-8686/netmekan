# Feature 11: Games (single-player arcade, multiplayer, ratings, tournaments)

**Phase:** 13 (single-player + leaderboards + achievements + points earning), 14 (multiplayer). **Depends on:** 04 (realtime), features/14 partially (the points ledger core is built in Phase 13; shop and payments follow in Phase 17).

**Originality rule:** all games are original implementations of generic game mechanics (snake, block puzzles, chess…). No names, art, sounds or levels from commercial games. Use our own names and simple original art (or CC0 assets with attribution in `/credits`).

## Games portal (`/games`)

Grid of games with thumbnail, players today, your best, rating; categories (Arcade, Bulmaca/Puzzle, Kelime/Word, Akıl/Board, Çok oyunculu/Multiplayer); "Günün meydan okuması" (daily challenge); "Şu an oynanan" (live matches to spectate); leaderboards; achievements; tournaments.

## Single-player games (Phase 13)

| Game (working name) | Mechanic | Notes |
|---|---|---|
| **Yılan** | Snake | Canvas, keyboard/touch/swipe |
| **2048-benzeri "Birleştir"** | Sliding tile merge | Deterministic with seed for verification |
| **Mayın** | Minesweeper | First click safe; daily seeded board |
| **Blok Yağmuru** | Falling-block puzzle (generic mechanic, original name/visuals) | Avoid any trademarked name/look |
| **Kelime Avı** | Daily 5-letter Turkish word guessing (and English mode) | Original name/UI; own word list (TDK-based list must respect licence ⚖️; use an open word list) |
| **Hızlı Klavye** | Typing speed test (tr/en texts from public-domain sources) | WPM, accuracy; anti-paste |
| **Sudoku** | Generated puzzles with difficulty | Seeded |
| **Bayrak/Başkent Quiz** | Geography quiz | Uses open data |

**Common game SDK** (`packages/games`): game lifecycle (init with seed, input events, tick, end), score submission format, replay recording (input log), pause/resume, sound toggle, reduced-motion support, mobile controls, fullscreen.

**Score integrity (teaching anti-cheat):** client scores are untrusted. Server issues a **session** with seed and start time → client submits score + **input log** → server **re-simulates** the deterministic game (for games where feasible: 2048, minesweeper, sudoku, word game, typing test) to verify; for real-time action games (snake, falling blocks) apply plausibility checks (max score per second, duration bounds, replay validation sampling) and mark `verified=false` → separate "unverified" leaderboard or hidden from top. Rate limit sessions.

**Leaderboards:** per game: all-time, monthly, weekly, daily, friends; Valkey sorted sets for live boards + DB for persistence.

**Achievements:** per game (e.g., "2048'e ulaş", "Mayın: 60 saniyenin altında") and global ("10 farklı oyun oyna"); grant points (ledger) and badges.

**Daily challenge:** same seed for everyone each day; separate leaderboard; streaks (Duolingo-style) with "freeze" via points.

## Multiplayer games (Phase 14)

| Game | Players | Notes |
|---|---|---|
| **Satranç (Chess)** | 2 | chess.js rules on server; time controls (bullet 1+0, blitz 3+2/5+0, rapid 10+5, correspondence 1–3 days/move); draw offers, resign, takeback request (casual), premoves (client), PGN export, analysis board (local Stockfish WASM, client-side, optional), spectators, rematch |
| **XOX (Tic-tac-toe) and 4'lü Bağla (Connect Four)** | 2 | Simple; first multiplayer slice to build the framework |
| **Çiz-Bil (drawing and guessing)** | 3–10 | Turns: one draws (canvas strokes streamed), others guess in chat; Turkish/English word packs; points by speed; custom word packs (moderated) |
| **Tavla (backgammon)** (optional, later) | 2 | Server-side dice (crypto RNG), commit-reveal for transparency lesson |
| **Bilgi Yarışması (trivia)** | 2–20 | Live rounds, questions from community-submitted moderated bank |
| **Okey/101 (later, optional)** | 4 | Complex; backlog |

### Architecture

- **Server-authoritative:** game state lives on the realtime server (in memory + Valkey snapshot every move + DB persistence of moves); clients send intents (`game:move {matchId, move, clientSeq}`), server validates with shared rules (`packages/games/<game>/rules.ts`), applies, broadcasts new state/diff to `game:{id}`.
- **Clocks:** server is the source of truth (timestamps on moves; client shows interpolated countdown; lag compensation: small grace of ~300 ms measured RTT capped).
- **Reconnects:** player can reconnect within the clock; abandonment → loss on time.
- **Lobby/matchmaking:** create open seek (time control, rated/casual, rating range) or challenge a friend (link/invite); quick pairing queue in Valkey matched by rating band widening over time.
- **Ratings:** **Glicko-2** per game and time-control family (rating, RD, volatility); provisional until 10 games; rating history chart; anti-sandbagging basics.
- **Fair play:** chess engine-assistance detection is hard; implement basic signals (move-time uniformity, accuracy vs engine on finished games via offline Stockfish job; flag only, human review) as a learning exercise; report button.
- **Spectating:** public matches; spectators get state with delay for chess (e.g., 0 s casual; tournaments 0 s since no prize; document).
- **Tournaments:** Swiss (pairing algorithm: Dutch system simplified), Arena (continuous pairing, points with streak bonus), round-robin; scheduled via events module (features/16); standings live; badges/points for winners.
- **Game chat:** per match (players), spectator chat separate; can disable.

### Realtime events
`lobby:seek_created/removed`, `lobby:pair`, `game:state`, `game:move`, `game:clock`, `game:offer` (draw/takeback/rematch), `game:end`, `draw:stroke` (batched points), `draw:guess`, `draw:turn`.

## API (examples)
`GET /games`, `POST /games/:key/sessions`, `POST /games/:key/sessions/:id/score`, `GET /games/:key/leaderboard?period=`, `GET /achievements`, `GET /me/achievements`, `POST /matches/seeks`, `DELETE /matches/seeks/:id`, `POST /matches/challenges`, `GET /matches/:publicId`, `GET /matches/:publicId/pgn`, `GET /ratings/:username`, `GET /tournaments`, `POST /tournaments/:id/join`.

## Acceptance criteria
- An illegal chess move sent via a modified client is rejected by the server.
- Clock runs out server-side even if the losing client disconnects.
- Submitted 2048 score that does not match replay is rejected.
- Glicko-2 implementation matches reference values from Glickman's paper example.
- Drawing game works with 6 players across 2 realtime instances (Valkey adapter test).
