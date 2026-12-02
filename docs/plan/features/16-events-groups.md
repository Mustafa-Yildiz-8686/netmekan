# Feature 16: Events and calendar; groups/clubs

**Phase:** 19. **Depends on:** 03, 04, 07. **Owner decision O12:** events and calendar selected. Groups are included because student study groups, game clans and interest clubs need them (old forums had "social groups").

## 1. Events

- **Kinds:** online (link revealed to RSVP'd users only, at start time minus 15 min), in-person (city + venue text; exact address visible only to "going"), hybrid. Site events: tournaments, debates, AMAs ("Bana Her Şeyi Sor" sessions), watch parties, study sessions, meetups.
- **Fields:** title, description (Markdown), cover image, start/end (timezone-aware), recurrence (RRULE: weekly/monthly; editing "this or all future"), capacity + waitlist, visibility (public/members/group/private invite), organiser + co-hosts, linked board/group/thread, tags, age note (all 18+ anyway).
- **RSVP:** going/maybe/not going; waitlist auto-promotes; organiser can approve RSVPs (optional); reminders 24 h and 1 h before (in-app/email/push per preferences); "add to calendar" (`.ics` download, Google Calendar link); personal calendar feed URL (secret tokenised iCal URL, revocable).
- **Calendar views:** month/week/list, filters (kind, topic, online/city, my events), "today/this weekend", city filter for in-person.
- **Post-event:** attendance confirmation by organiser (points + badge "Organizer"/"Katılımcı"), photos thread, feedback poll.
- **Safety:** in-person events show safety tips; organisers TL2+; reports; first-time organisers' public in-person events reviewed by moderators.
- **Integrations:** tournaments (games), debates, watch parties and study sessions create linked events automatically; exam dates (student hub) as read-only events.
- JSON-LD `Event` for SEO on public events.

## 2. Groups / clubs (`/groups`)

- **Group = mini-community:** name, slug, avatar, banner, description, rules, visibility (`public` anyone sees content; `private` content members-only, group listed; `secret` unlisted, invite-only), join policy (open / request / invite), categories (Oyun klanı, Çalışma grubu, Hobi, Şehir, Fan kulübü, Diğer).
- **Group features:** its own board(s) (forum engine with `scope=group`), group chatroom, events, polls, member list with roles (owner, mods, members), pinned announcements, join questions (for request policy), member cap optional.
- **Creation:** TL2+; limit per user (e.g., 3 owned groups); names checked against impersonation/reserved list; inactive groups archived after 180 days of no activity.
- **Moderation:** group mods moderate within the group; site rules always apply; site moderators can act anywhere; groups can be reported as a whole.
- Profile shows groups (respecting visibility).

## API (examples)
`GET /events?from=&to=&kind=&city=&groupId=`, `POST /events`, `GET /events/:publicId`, `PATCH /events/:id`, `POST /events/:id/rsvp` `{status}`, `GET /events/:id/ics`, `GET /me/calendar.ics?token=`, `POST /me/calendar/token/rotate`, `GET /groups?category=&q=`, `POST /groups`, `GET /groups/:slug`, `POST /groups/:id/join`, `POST /groups/:id/requests/:reqId/approve`, `POST /groups/:id/members/:userId/role`, `DELETE /groups/:id/members/me`.

## Acceptance criteria
- An event at 20:00 Europe/Istanbul shows as 18:00 for a user in Europe/Berlin in winter, and the `.ics` has correct `TZID`/UTC.
- Recurring event edit "this and future" splits the series correctly (tests with RRULE).
- Online link is not present in API responses for users who have not RSVP'd "going".
- Secret group content returns 404 to non-members (not 403).
