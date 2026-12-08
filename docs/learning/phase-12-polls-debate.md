# Phase 12 — Polls and debates

> **What you will understand after this lesson:** how ranked-choice voting
> actually works, why the server must own the clock, how to design an
> anti-brigading rule, and what “winning a debate” can mean beyond applause.

---

## 1. Three kinds of poll

| Kind     | Ballot               | Counting              |
| -------- | -------------------- | --------------------- |
| Single   | one option           | most votes            |
| Multiple | up to N options      | most votes per option |
| Ranked   | all options in order | instant runoff        |

Single and multiple are straightforward. Ranked is where the interesting
algorithm lives.

---

## 2. Instant-runoff voting (IRV)

Voters rank candidates. Counting repeats:

1. Count first preferences among **active** candidates.
2. If someone has more than 50%, they win.
3. Otherwise eliminate the candidate with the fewest first preferences.
4. Transfer ballots that ranked the eliminated candidate first to their next
   active choice.
5. Repeat.

```mermaid
flowchart TD
    A[Ballots] --> B[Count first preferences]
    B --> C{Majority?}
    C -->|yes| D[Winner]
    C -->|no| E[Eliminate lowest]
    E --> F[Transfer ballots]
    F --> B
```

Example with 7 ballots: `a,a,a,b,b,c→b,c→b`.
Round 1: a=3, b=2, c=2. No majority, c eliminated. Both c ballots transfer to
b. Round 2: a=3, b=4 → b wins.

Tie-breaking is a product decision. netmekan eliminates the candidate that
appears later in the poll’s option order when first-preference counts tie, so
the same ballots always produce the same result. Without a deterministic rule,
two servers could disagree.

The function returns **every round**, not just the winner. Showing the rounds is
what makes the result auditable; a black-box winner invites distrust.

---

## 3. Why the server owns the clock

A client can change its system time, pause JavaScript, or simply send a request
late. Therefore:

- `closes_at` is compared to `new Date()` on the server when a vote arrives.
- `round_deadline` is stored when a debate round starts and re-checked on every
  submission.
- The browser countdown is **display only**. It is not the source of truth.

This is the same principle as session expiry and signed URLs: never trust a
timestamp that travelled through the client.

---

## 4. Anti-brigading with a snapshot

A debate can be raided by accounts created after it started. The rule
“registered before the debate started” is a **snapshot**: `users.created_at <
debates.starts_at`. It is cheap, explainable, and does not require tracking
who viewed what.

The trade-off: a legitimate new user cannot vote in an ongoing debate. That is
acceptable for a debate format; the alternative (device/IP heuristics) is
fragile and privacy-invasive.

---

## 5. Winning by persuasion, not popularity

Oxford-style debates compare **pre** and **post** vote shares:

```text
shift_pro = post_pro_share − pre_pro_share
shift_con = post_con_share − pre_con_share
winner    = side with the larger shift
```

If a side enters with 70% and leaves with 65%, it lost 5 points even though it
still has the majority. The format rewards changing minds. The service returns
`null` when no comparable votes exist, rather than inventing a winner.

---

## 6. State machine

```mermaid
stateDiagram-v2
    [*] --> scheduled
    scheduled --> live: start (moderator)
    live --> live: both sides submit, more rounds
    live --> voting: final round submitted
    live --> voting: close
    voting --> finished: close
```

Each transition is an API call with an authorisation check. The database stores
the state so a restart cannot lose it. Public events are published after the
state change, not before.

---

## 7. What we built

- Standalone poll schema, options and ranked ballots.
- IRV implementation with unit tests (majority, transfer, empty, tie-break).
- Poll API: list, detail, create, vote; server-side close and trust checks.
- Debate schema, rounds and votes; create/start/submit/vote/close endpoints.
- Server-authoritative round deadline and “registered before start” rule.
- Pre/post tallies and deterministic vote-shift winner.
- `/polls` with create and inline voting (bars, ranked ordering, IRV winner).
- `/debate` list/create and `/debate/[id]` with timer, rounds, submit and votes.
- Integration tests for ranked transfer, duplicate ballot, hidden results,
  deadline rejection, late-registration rejection and shift winner.

**Deferred:** argument maps, teams of two, AI judge, live audience chat, debate
room speaker queue, `debate:state` UI subscription, poll comments, poll images,
ranked drag-and-drop (click ordering ships), poll creation from chat.

---

## 8. Check yourself

- Walk through IRV for `a,b,c` with ballots `[a]`, `[b,c]`, `[c,b]`, `[c]`.
- Why is a deterministic tie-break (option order) better than random choice?
- What can a malicious client do if the server trusts `closesAt` from the
  request?
- Why is “account created before start” a better rule than “has viewed the
  debate”?
- Why does a side with the most post-debate votes sometimes lose?
- What happens if every debate voter chooses “undecided”?
