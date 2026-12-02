# Phase 6 — Trust, safety and administration

> **What you will understand after this lesson:** how a report becomes a
> decision, why sanctions are stateful, how RBAC and scoped roles differ, how to
> design a moderation queue and an audit trail, and what "trust levels" actually
> buy a community.

A community is not defined by its happy path. It is defined by what happens when
someone spams, harasses, posts illegal content or appeals a decision. Moderation
is a product surface with its own data model, permissions and failure modes.

---

## 1. The moderation lifecycle

```mermaid
flowchart LR
    A[User sees content] --> B[Report]
    B --> C{Queue}
    C --> D[Claim]
    D --> E{Decision}
    E -->|No violation| F[Dismiss]
    E -->|Violation| G[Remove / hold]
    G --> H[Sanction]
    H --> I[Notify + appeal]
    F --> J[Notify reporter]
```

Each arrow is a row somewhere: `reports`, `sanctions`, `audit_log`,
`notifications`. The content itself is soft-deleted or held. Nothing is
"just deleted" without a trace.

### Why reports are separate from content

Content can be reported by many people for different reasons. A report has a
reporter, a reason, details, a status, an assignee and a resolution. If you put
`is_reported` on a post, you lose all of that. netmekan keeps one report per
(reporter, target) so a double click is idempotent, while different reporters
create separate rows.

---

## 2. Sanctions are state, not a button

The ladder from the plan: note → warning → mute (24 h) → suspension (3/7/30 d) →
ban. Implementation details matter:

- **Mute** keeps the session but blocks writes (`assertCanPost`) — the user can
  still read.
- **Suspension** sets `users.status = suspended` and revokes every session. The
  session guard already rejects non-active users, so the effect is immediate on
  the next request.
- **Ban** is the same but permanent and `banned`.
- **Revocation** restores `active` only if no other active suspension/ban
  remains. Otherwise a user with two sanctions would be un-suspended by revoking
  one.
- **Warnings** add a negative reputation event and points; points expire later
  (a scheduled job).

```text
sanctions(id, user_id, type, reason, rule, points, starts_at, ends_at,
          created_by_id, revoked_at, revoked_by_id, created_at)
```

A sanction without a reason is not a moderation action; it is an unexplained
punishment. The API requires a minimum length and stores the rule reference.

---

## 3. RBAC versus ABAC and scoped roles

**RBAC** (role-based access control) says "moderators may delete posts".
**ABAC** (attribute-based) says "a moderator may delete a post in a board they
moderate, if the post is not their own dispute". Most communities need both.

netmekan's phase 6 model:

| Role      | Capabilities                                             |
| --------- | -------------------------------------------------------- |
| member    | create content, report, own profile                      |
| moderator | `post:moderate`, `user:ban`, `admin:access` (queue only) |
| admin     | everything, users, flags, audit                          |
| owner     | everything, including other owners                       |

The API checks permissions; the service checks finer rules (`owner` cannot be
sanctioned by a non-owner, moderators cannot moderate their own dispute — the
latter is a Phase 6b refinement). Scoped board moderators are a later addition;
the schema already has `board_moderator` as a future role.

The admin API returns **404** to non-staff, not 403. A 403 confirms the panel
exists and invites probing; a 404 is indistinguishable from a wrong URL. The
attempt is still written to `audit_log` (`admin.forbidden`) so operators can see
probing.

---

## 4. Word filters and evasion

A naive filter blocks the exact string `salak`. Users write `s.a.l.a.k`,
`s@l@k`, `s4l4k`, `SALAK`. Normalisation is the defence:

```text
lowercase (tr-TR) → fold diacritics → map @/4→a, 3→e, 1/!→i, 0→o, $/5→s, 7→t
→ strip everything that is not a-z0-9 → substring match
```

This catches `s.a.l.a.k`. It also creates false positives (`s4l4k` could be a
product name), which is why `flag` (hold for review) is often better than
`block` (reject). Filters are **advisory**: determined attackers will always find
a variant. They reduce casual abuse and give moderators a queue.

Filters are scoped globally or per board. Board scope lets a politics board block
slurs that might be quoted in a linguistics discussion.

---

## 5. Reputation and badges without farming

Reputation is a social signal and a game. Both attract gaming.

- Store an **event ledger** (`reputation_events`) and a cached total on `users`.
  The ledger explains "why do I have 47 points?" and enables caps/rollbacks.
- Cap likes per day and per author pair (later tuning). Without caps, two
  accounts can like each other's posts forever.
- Never award reputation for self-actions. netmekan checks actor ≠ author.
- Badges are seeded definitions + grants (`user_badges`), automatic or manual.
  A badge is a notification, not a permission; never gate security on a badge.

Trust levels (TL0–TL4) are different: they gate **permissions** (links, images,
DMs, listings) and are earned by time and activity. A TL4 user is not
automatically a moderator; a moderator is not automatically trusted by the
community.

---

## 6. The moderation queue as a UX problem

A queue is only useful if a moderator can decide in seconds:

- Show the content, the context (surrounding posts), the author card (age, TL,
  prior sanctions) and report reasons together.
- Keyboard shortcuts and canned reasons reduce clicks.
- Claiming prevents two moderators from working the same item.
- SLA timers (illegal content < 24 h) create urgency; silence is a decision too.
- Blur graphic media by default; moderator wellbeing is a safety requirement.

netmekan's Phase 6 queue is intentionally simple (reports + held content) and
grows with the modules. The API shape (claim/resolve/dismiss, held approve/delete)
is the part that must stay stable.

---

## 7. Legal requests (Law 5651, KVKK) ⚖️

Turkey's Law 5651 and KVKK create obligations around illegal content and personal
data. netmekan provides intake (`POST /legal/5651`), a staff list with statuses
and a 24 h default deadline. It does **not** decide the law: the owner and a
lawyer must approve the policy, the identity/contact text, and what counts as a
valid order. The code is a workflow, not legal advice.

Keep evidence: request text, URLs, timestamps, who acted, what was removed and
why. An audit trail is your defence.

---

## 8. Admin panel design

- **Separate layout, same app.** Cheap to build, shares auth; `noindex` and
  server-side guard.
- **Server-side guard + API guard.** The server layout fetches the dashboard; if
  it fails, `notFound()`. The API independently checks the role. Never rely on a
  hidden link.
- **KPIs from the database, not a third party.** Users, threads, posts, reports,
  held items, active sanctions. Phase 7 adds analytics.
- **Dangerous actions need typed confirmation.** Role changes, bans, bulk
  deletes, flag changes. Audit every mutation.
- **Feature flags are operational tools.** A flag off must hide the module and
  return 404 from its API. netmekan enforces this for the forum; navigation
  hiding is a UI follow-up.

Feature flags are not a substitute for deployment: they buy time during an
incident, they do not fix code.

---

## 9. Operating moderation

```bash
# Open reports
docker exec netmekan-postgres psql -U netmekan -d netmekan \
  -c "select reason, count(*) from reports where status='open' group by reason;"

# Active sanctions
docker exec netmekan-postgres psql -U netmekan -d netmekan \
  -c "select type, count(*) from sanctions where revoked_at is null and (ends_at is null or ends_at > now()) group by type;"

# Audit trail for a moderator
docker exec netmekan-postgres psql -U netmekan -d netmekan \
  -c "select created_at, action, target_type, target_id from audit_log where actor_id='<uuid>' order by created_at desc limit 30;"

# Held content
docker exec netmekan-postgres psql -U netmekan -d netmekan \
  -c "select id, title from threads where is_held=true and deleted_at is null;"
```

Common issues:

| Symptom                         | Likely cause                                             |
| ------------------------------- | -------------------------------------------------------- |
| Sanctioned user still logged in | Status not updated or session not revoked; check both    |
| Filter misses a variant         | Normalisation gap; add a test case                       |
| Admin page 404 for an admin     | Permission cache stale (60 s) or role changed            |
| Flags don't take effect         | Cache key not invalidated; `FeatureFlagsService` does it |
| Counter drift after bulk delete | Recompute counters (documented query)                    |

---

## 10. Project Manager corner

### Acceptance criteria

- Reporting the same content twice by the same user creates one report.
- A suspended user's existing sessions stop working on the next request.
- Bulk-deleting a spammer removes posts and recalculates counters.
- Every moderation mutation has an audit row with actor, target and reason.
- A filter catches `s.a.l.a.k` but not an innocent word without a warning.
- Non-admin `/admin` and `/api/v1/admin/*` return 404 and log the attempt.
- Flag off makes the module's API 404.

### Questions for review

1. What is the difference between a report, a sanction and an audit row?
2. Can a moderator sanction an owner? (Should be no.)
3. What happens to content when a user is deleted vs suspended?
4. How are moderators protected from reviewing their own disputes?
5. What is the appeal path and SLA?
6. Which legal decisions are ⚖️ owner/lawyer, not engineering?
7. Are admin actions reversible, and is the reversal audited?

### Risks

| Risk                     | Mitigation                                       |
| ------------------------ | ------------------------------------------------ |
| Moderation burnout       | Queue UX, blurring, rotation, SLAs               |
| Abuse of power           | Audit log, role limits, appeals, owner oversight |
| Filter false positives   | Flag instead of block, human review              |
| Reputation farming       | Ledger, caps, self-action checks                 |
| Legal exposure           | 5651 workflow, evidence retention, lawyer review |
| Admin account compromise | 2FA requirement (known gap), least privilege     |

---

## 11. What we built and deferred

**Built:** report intake with idempotency and rate limit; moderator queue with
claim/resolve/dismiss; held content queue and approve/delete; sanctions
(note/warning/mute/suspension/ban) with immediate session revocation for
suspension/ban and mute enforcement; word filters with Turkish/leet
normalisation; reputation ledger and automatic badges; admin dashboard, users,
flags, audit log and legal request workflow; admin UI with server-side 404
guard; feature-flag enforcement for the forum; integration tests for filters,
reports, sanctions and admin 404.

**Deferred:** admin 2FA enforcement (known gap), bulk delete-and-ban, appeals
workflow, public moderation log, shadow limits, IP/device correlation, contact
inbox, site settings editor, CSV exports, Bull Board, and the full legal 5651
process (⚖️).

**The trade-off:** every moderation feature adds power and therefore risk. The
audit log, least-privilege roles and 404-for-non-admin are not optional
hardening; they are the cost of giving humans the ability to remove content.

---

## 12. Hands-on experiments

1. Report a post twice as the same user; confirm one report row.
2. As a member, open `/tr/admin` and `/api/v1/admin/dashboard`; both 404.
3. Promote yourself to moderator in `psql`, clear the policy cache, and open the
   queue. Resolve a report; check `audit_log`.
4. Create a word filter `salak` → block. Post `s.a.l.a.k`; it must be rejected.
   Change the filter to `flag`; the post should be held, not published.
5. Mute a user; try to post/reply (403). Suspend them; reload the session (user
   null). Revoke and log in again.
6. Toggle the `forum` flag off in `/tr/admin/flags`; `/tr/forum` and the API
   return 404. Turn it back on.
7. Like a post from another account and watch `reputation_events` and the cached
   total move together.
8. Submit a legal request via `POST /api/v1/legal/5651`; see it in
   `/tr/admin/legal`.

---

## 13. Check yourself

- Why is a report a row rather than a boolean on content?
- Why does suspension update both a sanction row and `users.status`?
- What is the difference between RBAC and scoped moderation?
- Why is 404 better than 403 for a hidden admin panel?
- How does filter normalisation catch `s.a.l.a.k`, and why can it never be
  perfect?
- Why keep a reputation ledger if the total is cached on the user?
- Which decisions in this phase are legal, not technical?
