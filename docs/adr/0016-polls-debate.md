# 0016: Standalone polls and formal debates

Status: accepted
Date: 2026-12-08

## Context

Phase 12 adds standalone polls (single, multiple, ranked) and a formal debate
format with sides, rounds, audience votes and a persuasion-shift winner. The
forum already has a simple thread poll (single/multiple) from Phase 4; the new
tables must not break it.

## Decision

- **Separate tables.** `standalone_polls` + options + per-option vote rows are
  independent of the thread `Poll` model. The forum poll keeps its API; `/polls`
  uses the new one. Duplicating a little schema is cheaper than a risky rewrite
  of a working moderation path.
- **Ranked ballots** are stored as one row per option with a `rank`. The same
  unique `(poll, user, option)` constraint prevents duplicates. The instant
  runoff runs over full ballots and returns every round for transparency;
  ties eliminate the option that appears later in the poll order. The
  pure function lives in `instant-runoff.ts` and has unit tests, including
  elimination and transfer cases.
- **Result visibility** is enforced server-side: `always`, `after_vote` or
  `after_close`. Hidden results return zero counts rather than leaking totals.
- **Vote changes** require `allow_change`; otherwise the second ballot is
  `409`. Closing time is compared to the server clock, never the client.
- **Debates** have `scheduled → live → voting → finished`. Starting sets round 1
  and a `round_deadline` from `round_seconds`. Submissions after that deadline
  are rejected. Both sides submitting advances the round; after the format's
  round count the debate moves to voting.
- **Eligibility snapshot:** only accounts created before `starts_at` may vote.
  This is the anti-brigading rule from the spec and is re-checked on every vote.
- **Winner:** compare pre- and post-debate vote shares; the side with the larger
  positive shift wins. Equal shifts mean no winner. The calculation is
  deterministic and returns `null` when there are no pre or post votes.
- **Realtime:** state changes publish `debate:state`, `debate:round_submitted`
  and `debate:vote_update` to a room keyed by the debate id. The UI currently
  needs a refresh for state events; live subscriptions are a polish item.

## Consequences

Easier: polls and debates are isolated from forum code; ranked results are
auditable; deadline and eligibility rules are testable. Harder: two poll models
exist (thread vs standalone) and could be unified later; debates support one
speaker per side, not teams of two; the UI has no live timer subscription or
argument maps yet. Debate rounds have no edit history; late rounds are simply
rejected.
