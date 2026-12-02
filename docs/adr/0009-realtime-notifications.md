# 0009: Realtime foundation and notifications

Status: accepted
Date: 2026-12-03

## Context

Phase 5 needs two related things: a browser connection that can receive live
events without polling, and a notification system that records events, respects
preferences and blocks, and reaches the right tab. The plan fixes Socket.IO at
`/ws`, Valkey fan-out, in-app + email channels, grouping and a notifications
queue. This ADR records what Phase 5 implements and what is deferred.

## Options considered

1. **Polling every few seconds** versus WebSockets. Polling is simpler but wastes
   requests and adds latency; Socket.IO gives rooms, reconnection and a
   long-polling fallback. Chosen.
2. **Local-only gateway** versus a Redis adapter. A single realtime process works
   in development but breaks as soon as two instances run. The production plan
   already calls for horizontal scaling, so the adapter and Redis emitter are in
   from the start.
3. **Emit from the API directly** versus publish through Redis. The API cannot
   reach sockets connected to another realtime process; `@socket.io/redis-emitter`
   publishes to the adapter channel instead. Chosen.
4. **Notifications synchronously in the request** versus an outbox → worker
   queue. The request already commits the content; blocking it on N notification
   inserts adds latency. Phase 5 awaits recipient resolution (small, and needed
   for test determinism), while email delivery and batching are deferred to the
   worker. This is a deliberate middle ground; Phase 6 can move fan-out to the
   outbox without changing the API shape.
5. **Per-type preference tables** versus a JSON blob. A row per type makes
   defaults and upserts explicit and queryable. Chosen.
6. **Anonymous sockets.** Allowed, because thread rooms are public. A socket
   without a session cannot join `user:*` rooms and cannot see held content.

## Decision

- **Gateway:** Socket.IO at path `/ws`, WebSocket first with polling fallback,
  CORS origin from `APP_URL`, Redis adapter attached in `afterInit`. The
  handshake reads the `__Host-nm_session` cookie and loads the session through
  the same `SessionService` as the API. Invalid/expired sessions become
  anonymous sockets; in production a missing Origin is rejected.
- **Rooms:** `user:{id}` for notifications, `thread:{id}` for live replies,
  implicit broadcast for presence. `thread:join` validates the thread, hides
  held threads from non-authors/non-moderators, and is rate-limited per socket.
- **Presence:** a Valkey sorted set `presence:online` scored by last heartbeat;
  heartbeat every 30 s, stale entries removed on connect/disconnect and count
  broadcast as `presence:count`. The right rail shows the live count.
- **Publishing:** `RealtimePublisher` wraps the Redis emitter. API/worker call
  `toUser`, `toThread` or `toAll`; failures are best-effort and never roll back
  the database write.
- **Notifications:** `notifications` (type, actor, target, JSON data, read_at)
  and `notification_preferences` (type × in_app/email/push). In-app defaults are
  on; email defaults on for reply/mention/watched/mod/system; push off until
  Phase 20.
- **Triggers:** replies (thread author), quotes (reply-to author), mentions
  (extracted from Markdown, username-normalised), reactions (post/thread author),
  follows, and watched-thread subscribers. Self-notifications are skipped.
  Blocks and mutes suppress notifications in both directions/one direction.
- **API/UI:** list with cursor and unread filter, unread count, mark read
  (selected/all), preference matrix; bell with live count and latest five;
  `/notifications` page; `/me/notifications` preferences. Thread pages join the
  room and show a "N new replies" banner with a jump-to-latest action.
- **Retention:** a daily worker job deletes notifications older than 90 days.

## Consequences

Easier: the same gateway will carry chat, games and debate events; notification
rows are durable and preferences are explicit; realtime is optional (the UI
still works without a socket). Harder: there are now three processes sharing
Valkey channels, and debugging requires checking both API and realtime logs;
presence is approximate when a tab is killed without a clean disconnect; fan-out
is still in the request path.

**Deferred:** email digests and immediate email (cancellation-on-read, signed
unsubscribe links, `List-Unsubscribe` headers), notification grouping/batching
beyond the schema fields, push subscriptions, outbox-driven fan-out, per-room
presence lists, typing indicators, and realtime rate limits shared across
instances. These belong to Phase 5b/6 or the email operations work in Phase 7/8.

## Learning note

A WebSocket is a long-lived conversation between one browser tab and one server
process. The moment you have more than one process, "broadcast" is no longer a
function call: it becomes a message on a shared bus. Redis pub/sub is that bus.
Notifications add a second layer: the event must be **stored** (so it survives a
closed tab) and **delivered** (so the bell updates). Storing and delivering are
separate concerns; doing the store in the request and the delivery through an
emitter keeps the database as the source of truth.
