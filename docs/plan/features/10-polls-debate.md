# Feature 10: Polls and debate hub

**Phase:** 4 (poll engine embedded in threads), 12 (standalone polls + debate hub). **Depends on:** 03, 04, 07 (chat for live debates).

## Polls

- **Poll engine** (shared): question, 2–20 options (text + optional image), kinds `single`, `multiple` (max choices), `ranked` (drag/drop with button alternatives; instant-runoff result), closing time, results visibility (`always`, `after_vote`, `after_close`), anonymous or public voters, allow changing vote until close, min TL to vote.
- **Contexts:** embedded in forum threads, chatrooms (`/poll` command → compact widget), news comments (staff), events (date polls: "which day works?"), standalone polls `/polls` (feed of community polls, trending, by category), portal home widget ("Günün anketi").
- Results: bar chart (accessible table alternative), percentages, vote count, breakdown "since you voted"; live updates via realtime for open polls.
- Anti-abuse: one vote per account; verified + TL0 minimum; rate limited creation; polls by TL0 held if containing links.

## Debate hub (Münazara Salonu)

Three complementary formats, each teaching different system design ideas:

### 1. Argument maps (asynchronous, structured)
Inspired by Kialo-style pro/con trees: a **claim** (thesis) at the root; users add **pro** and **con** arguments as children; each argument can have its own pros/cons (depth ≤ 4). Users rate impact (1–5) of each argument; sort by impact. Duplicates merged by moderators. Lives as a `debate`-type forum thread with a tree view + linear view. Great for politics/society topics: forces structure over insults.

### 2. Formal debates (scheduled, two sides, rounds)
- Creator sets: motion ("Bu meclis … inanıyor ki"), format (`oxford`: opening/rebuttal/closing; `lincoln_douglas`; `async_rounds`: each side has 24–48 h per round; `freeform`), number of rounds, round time, sides (pro user, con user, or teams of 2), optional moderator, optional **AI judge** (a bot from features/13, using the creator's or moderator's key).
- **Audience voting:** pre-debate vote (pro/con/undecided) and post-debate vote; **winner = largest shift** (Oxford-style "Intelligence Squared" scoring) to reward persuasion, not popularity. Voting requires being registered before the debate started (anti-brigading) and viewing at least the opening rounds.
- Rounds are submitted as rich text with sources (links); character limits per round; late submission = forfeit round.
- **Live mode:** synchronous debate page with timer (server-authoritative clock), turn indicator, live audience chat (separate side channel, slow mode), reactions, and the round text appearing as each side submits. Spectators count. Recording = the debate transcript (persisted rounds).
- After close: summary card, vote shift chart, AI judge's written assessment (if enabled; clearly labelled as AI, non-binding), reputation/badges for winners and participants.
- **Debate rooms** list: upcoming, live now, voting, archive; filters by topic (politics, technology, philosophy, fun/"saçma münazaralar").

### 3. Open debate rooms (casual, live)
Chatrooms with debate tooling: speaker queue ("söz iste" raise hand), moderator grants floor for N minutes, timer, side-tagging of participants (pro/con colour), quick polls. Built on chat + realtime.

## Politics board integration
Politics threads can be "converted to argument map" by moderators; politics board rules emphasise sources; inflammatory posts auto-held by stricter word filters.

## Realtime events
`debate:state` (phase, round, side to speak, deadline), `debate:round_submitted`, `debate:vote_update` (throttled, aggregated), `debate:chat`, `room:floor_granted`, `room:queue_update`.

## API (examples)
`POST /polls`, `GET /polls/:id`, `POST /polls/:id/votes`, `DELETE /polls/:id/votes`, `GET /polls?sort=`, `GET /debates?status=`, `POST /debates`, `GET /debates/:publicId`, `POST /debates/:id/join` (as side), `POST /debates/:id/rounds`, `POST /debates/:id/votes` `{phase, choice}`, `POST /debates/:id/start|close` (moderator), `GET /threads/:id/arguments`, `POST /arguments`, `POST /arguments/:id/impact`.

## Acceptance criteria
- Ranked poll computes instant-runoff correctly (unit tests with known cases).
- Debate timer is enforced server-side: submissions after deadline rejected even if the client clock is changed.
- Accounts created after a debate started cannot vote in it.
- Vote-shift winner computation is deterministic and covered by tests.
