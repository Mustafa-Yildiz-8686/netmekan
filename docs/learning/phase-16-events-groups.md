# Phase 16 — Events, calendars and groups

> **What you will understand after this lesson:** how to store a time that
> happens in one place and is read everywhere, why a meeting link needs a
> server-side gate, and why a secret group should answer `404`, not `403`.

---

## 1. One instant, many clocks

An event at 20:00 in Istanbul is the same instant as 17:00 UTC and 18:00 in
Berlin (winter). Store the **instant** (`timestamptz`) and the organizer's IANA
timezone for display/confirmation:

```text
starts_at = 2027-01-15T17:00:00Z
timezone  = Europe/Istanbul
```

The browser renders with `Intl.DateTimeFormat` in the viewer's zone. The `.ics`
file uses UTC (`DTSTART:20270115T170000Z`), so calendar apps do not need a
timezone database to read it. If you instead stored “20:00” as a naked local
time, every viewer would see the wrong instant.

Turkey has used UTC+3 year-round since 2016, but the code should not hard-code
that assumption for future events; the `timezone` column is the source.

---

## 2. Gating a meeting link

Requirements:

1. only `going` users may see the link;
2. only within 15 minutes of the start.

The check lives in `EventsService.detail`. Summary payloads never contain the
URL at all. Hiding it in the client with CSS or `display:none` would still ship
the secret to DevTools.

The same pattern applies to exam addresses, private group content and unlisted
videos: **do not send what the viewer may not see**.

---

## 3. RSVP and capacity

```mermaid
stateDiagram-v2
    [*] --> going
    going --> waitlist: capacity full
    waitlist --> going: someone cancels
    going --> not_going
    maybe --> going
```

RSVP is an upsert keyed by `(event, user)`. When a `going` user cancels, the
oldest `waitlist` row is promoted. This is a small queue in the database; at
scale it becomes a job with notifications.

---

## 4. Secret groups and 404

| Visibility | Listed? | Non-member sees     |
| ---------- | ------- | ------------------- |
| public     | yes     | content             |
| private    | yes     | name + join request |
| secret     | no      | `404`               |

`403` would confirm the group exists. `404` makes a secret group
indistinguishable from a wrong URL. The API filters secret groups out of lists
and checks membership before returning detail.

Group roles are `owner`, `mod`, `member`; join policies are open, request and
invite. A group board/chat is a later module; this slice owns identity and
membership.

---

## 5. What we built

- Event, RSVP, Group, GroupMember, GroupJoinRequest tables.
- Event list/detail/create/RSVP, online-link gate, capacity waitlist promotion.
- `.ics` generation with UTC instants.
- Group list/create/detail/join, secret 404, join requests.
- `/events` and `/groups` UI with create forms and RSVP/join actions.
- Integration test: secret group 404, link hidden before RSVP and before the
  15-minute window, visible after both, ICS contains a UTC DTSTART.

**Deferred:** recurrence expansion and “this/future” edits, reminders, personal
calendar feed, group boards/chat/events, approval UI, waitlist notifications,
event covers, post-event feedback and JSON-LD.

---

## 6. Check yourself

- Why store UTC plus a timezone instead of a local time?
- What two conditions gate the online link?
- Why does the list endpoint omit the URL entirely?
- Why is `404` safer than `403` for a secret group?
- What happens when a `going` user cancels and the event is full?
- Which parts break if the server clock is wrong?
