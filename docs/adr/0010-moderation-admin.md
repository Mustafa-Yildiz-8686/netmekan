# 0010: Moderation, sanctions, reputation and admin v1

Status: accepted
Date: 2026-12-03

## Context

A public forum needs a way to handle spam, harassment, illegal content and
appeals. Phase 6 adds reports, a moderation queue, sanctions, word filters,
reputation, badges, trust levels and an admin surface. The plan also requires
that every moderation action is audited, that suspended users lose sessions
immediately, and that non-admins cannot discover `/admin` (404, not 403).

## Options considered

1. **Moderation as a flag on content** versus a separate report/queue model.
   A report is a user-supplied claim with a lifecycle (open, triaged, resolved,
   dismissed), so it needs its own table. Content keeps `is_held`/`deleted_at`.
2. **Sanctions as user status only** versus a sanction table. Status alone loses
   history, duration and appeal context. We keep rows and also update
   `users.status` for suspension/ban so the session guard rejects instantly.
3. **Word filters in code** versus database rows. Database rows let moderators
   tune filters without a deploy and scope them to boards. Code constants remain
   for reserved names.
4. **Normalisation for filter evasion.** Simple lowercase only misses
   `s.a.l.a.k`, leetspeak and Turkish casing. We fold case, diacritics and common
   substitutions, strip non-alphanumerics, then substring-match.
5. **Admin UI separate app** versus a `/admin` section in the same Next app.
   Same app, separate layout, server-side guard and `noindex`; API permissions
   remain the source of truth.
6. **Reputation as a mutable counter** versus an event ledger plus cached total.
   The ledger makes disputes and caps explainable; `users.reputation` is the
   fast read.
7. **Badges as code** versus seeded definitions + user grants. Seeded rows let
   admins grant manually and keep names in both languages.

## Decision

- **Reports:** one row per reporter/target (idempotent). Reasons are a fixed
  enum; details optional. Rate limit 10/day. Moderators claim, resolve or
  dismiss; resolution is stored; reporter gets a system notification.
- **Held content:** `is_held` on threads/posts; TL0 link/image posts and word
  filter `flag` matches are held. The queue lists threads and replies; approve
  clears the flag, delete soft-deletes and audits.
- **Sanctions:** `note`, `warning`, `mute`, `suspension`, `ban` with reason,
  optional rule, points and end date. Suspension/ban sets `users.status` and
  revokes all sessions (the session guard then rejects them). Mute leaves the
  session but blocks posting/reacting via `assertCanPost`. Revoking restores
  `active` only when no other active suspension/ban remains. Warnings create a
  negative reputation event.
- **Word filters:** global or board-scoped; actions block/flag/replace (replace
  currently behaves as flag until the editor applies replacements). Normalisation
  handles Turkish case, diacritics, separators, `@/4`, `3`, `1/!`, `0`, `$5`, `7`.
- **Admin API:** `/api/v1/admin/*` is decorated with a normal authenticated
  permission and the service returns 404 for non-staff, so the existence of the
  panel is not revealed. Dashboard is visible to moderators; user management and
  flags require admin/owner. Every mutation writes `audit_log`.
- **Admin UI:** `/admin` layout fetches the dashboard server-side with the
  session cookie and calls `notFound()` on failure; `robots: noindex`. Sections:
  dashboard KPIs, reports, held content, word filters, users, flags, audit,
  legal requests.
- **Users:** search by email/username/display name, detail with sessions, MFA,
  sanctions and badges; role/trust/verify-email updates; manual badge grant.
- **Feature flags:** toggled through `FeatureFlagsService` (cache invalidated);
  the forum API returns 404 when `forum` is off. Navigation hiding is a UI
  follow-up; the API is authoritative.
- **Reputation/badges:** ledger + cached total; automatic badges `welcome`
  (email verified), `first-post` (thread created), `autobiographer` (bio set);
  seed also defines `founding-member`. Likes give +2, other reactions +1 (daily
  caps are a later tuning step).
- **Legal requests:** public intake `POST /legal/5651`, staff list/actions with
  statuses and a 24 h default deadline. Legal wording and actual takedown
  decisions remain ⚖️ owner/lawyer work.
- **Admin 2FA:** the plan requires it. Phase 6 does not hard-block admins
  without MFA yet; the admin detail shows MFA status and the launch checklist
  makes enabling it mandatory. This is recorded as a known gap.

## Consequences

Easier: moderators get one queue and one sanction model; filters are editable;
sanctions take effect immediately through the session guard; reputation and
badges have an audit trail. Harder: `users.status` and sanction rows must stay
consistent; word filtering is advisory (it cannot catch every evasion); the
admin UI is another surface that must be tested for authorisation; reputation
caps and badge rules will grow.

**Deferred:** admin 2FA enforcement, CSV exports, bulk delete-and-ban, appeals
workflow, public moderation log, shadow limits, IP/device correlation, contact
inbox, site settings editor, Bull Board, Umami/internal analytics (Phase 7), and
the full Law 5651 workflow (⚖️).

## Learning note

Moderation is **state plus authority**. The state is the report, sanction and
audit row; the authority is the role and permission check. Keeping them separate
means you can answer "who did what, when, and why" months later, which is the
difference between a moderation system and a delete button. The 404-for-non-admin
choice is also deliberate: a 403 confirms the panel exists, while a 404 leaks
nothing.
