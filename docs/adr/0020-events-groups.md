# 0020: Events, RSVPs and groups

Status: accepted
Date: 2026-12-08

## Context

Phase 19 (implemented here as Phase 16) adds a calendar of online/in-person
events with RSVPs and private meeting links, plus public/private/secret groups.
Two rules matter: a meeting link must not leak before RSVP + time, and secret
groups must look nonexistent.

## Decision

- **Events store UTC instants** (`starts_at`, `ends_at`) plus an IANA
  `timezone`. The browser formats in the viewer's timezone, so 20:00 Istanbul
  shows as 18:00 Berlin in winter. The `.ics` endpoint emits UTC
  `DTSTART`/`DTEND`; the event is a single instant, not a floating local time.
- **Online link gate:** list/summary payloads never include the URL. Detail
  includes it only when the viewer has `going` **and** now is within 15 minutes
  of start. This is checked server-side, not hidden with CSS.
- **RSVP:** going/maybe/not_going; capacity overflow becomes `waitlist`;
  cancelling promotes the oldest waitlist entry. Status changes are upserts.
- **Groups:** visibility public/private/secret and join policy open/request/
  invite. Secret groups return `404` to non-members and are omitted from lists.
  Owners/mods/members live in `group_members`; join requests are stored.
- **Limits:** event organisers and group owners need TL1; users can own at most
  three groups. Public event creation by TL1 is allowed; a first-time review
  queue is deferred.
- **Calendar feed:** per-user tokenised feeds, recurrence splitting and reminder
  jobs are deferred. The single-event `.ics` is implemented.

## Consequences

Easier: timezone handling is one rule (store UTC, render locally); meeting links
have one gate; secret groups are indistinguishable from missing groups. Harder:
no recurrence expansion yet, so an RRULE is stored but only the first occurrence
is shown; no email/push reminders, waitlist UI, group boards/chat, approval UI
or ICS subscription feed. The test checks the gate and UTC instant, not every
timezone.
