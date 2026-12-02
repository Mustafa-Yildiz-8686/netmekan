# Phase 5 — Realtime, notifications and background work

> **What you will understand after this lesson:** how a browser keeps a live
> connection, why one Socket.IO process is not enough, how Redis pub/sub and
> adapters make events cross processes, and how notifications are stored,
> delivered and filtered.

Polling is the default way a web page stays fresh: ask the server every few
seconds. It works, but it is wasteful and slow. Realtime is the move from
"ask repeatedly" to "the server tells me when something changes". The trade-off
is that the server must now keep state per connection and coordinate across
processes.

---

## 1. Four ways to get updates

| Technique          | How it works                     | Cost                                    | Use when                     |
| ------------------ | -------------------------------- | --------------------------------------- | ---------------------------- |
| Polling            | `setInterval(fetch)`             | Many empty requests; latency = interval | Low-frequency, simple        |
| Long polling       | Request held open until an event | One request per event; proxy timeouts   | No WebSocket support         |
| Server-Sent Events | One-way stream over HTTP         | Simple, auto-reconnect                  | Server → client only         |
| WebSocket          | Full-duplex TCP connection       | Stateful connections, scaling work      | Chat, presence, live replies |

Socket.IO is a WebSocket library with a long-polling fallback, rooms,
reconnection and acknowledgements. netmekan mounts it at `/ws` so Caddy can
route the upgrade in production.

```mermaid
sequenceDiagram
    participant B as Browser
    participant R as Realtime process
    participant V as Valkey
    participant A as API
    B->>R: WS /ws (cookie)
    R->>R: validate session, join user:{id}
    B->>R: thread:join {threadId}
    A->>V: publish thread:post
    V-->>R: adapter message
    R-->>B: thread:post
```

---

## 2. Authentication on a WebSocket

A WebSocket handshake is an HTTP request, so it carries cookies. The gateway
reads `__Host-nm_session`, hashes the token and loads the session through the
same `SessionService` as the API. If the session is invalid, the socket is
allowed to connect **anonymously** (public thread rooms are readable) but cannot
join `user:{id}` rooms or see held content.

Origin checking matters because WebSockets are not covered by the same-origin
policy in the same way as `fetch`. The gateway compares `Origin` with `APP_URL`
and rejects mismatches in production. Cookies alone are not enough: a malicious
page could otherwise open a socket with the victim's cookies.

Rooms are authorisation boundaries:

- `user:{id}` — private notifications; only the session owner's socket joins.
- `thread:{id}` — public thread events; `thread:join` checks the thread exists
  and is not held/deleted.
- `presence` — broadcast count, no private data.

---

## 3. Why one realtime process is not enough

A socket lives in one Node process. If user A is connected to instance 1 and user
B posts through instance 2, instance 2 cannot call `io.to(room).emit` and reach
A. The fix is a **Redis adapter**: every realtime instance subscribes to a
channel, and an emit is published to all instances, each of which delivers to
its local sockets.

```mermaid
flowchart LR
    A1[API] -->|publish| R[(Redis)]
    W[Worker] -->|publish| R
    R --> S1[Realtime 1]
    R --> S2[Realtime 2]
    S1 --> B1[Browser A]
    S2 --> B2[Browser B]
```

The API never talks to a socket directly; it publishes to Redis with
`@socket.io/redis-emitter`. This is also why the adapter clients cannot use
`enableOfflineQueue: false`: at startup they subscribe before the connection is
fully ready, and a fail-fast client would crash the process.

---

## 4. Presence

Presence is "who is online right now". netmekan uses a sorted set:

```text
ZADD presence:online <timestamp> <userId>
ZREMRANGEBYSCORE presence:online 0 now-120s
ZCARD presence:online
```

Score is the last heartbeat. A socket sends `presence:ping` every 30 seconds; a
stale entry is removed when anyone connects or disconnects. `ZCARD` gives the
count. This is **approximate**: a tab killed without a close event lingers until
the window expires. For a precise list you would keep per-socket keys and union
them; the count is enough for the portal.

---

## 5. Notifications are data first, events second

A notification must survive a closed tab, so it is a database row:

```text
notifications(id, user_id, type, actor_id, target_type, target_id, data, read_at, created_at)
notification_preferences(user_id, type, in_app, email, push)
```

The flow:

1. A domain event happens (reply, mention, reaction, follow).
2. The service resolves recipients (thread author, reply-to author, subscribers,
   mentioned usernames).
3. It filters: self, blocks either way, mutes, preferences.
4. It inserts rows.
5. It publishes `notif:new` with the unread count to `user:{id}`.
6. The bell updates; the full page fetches the list.

Storing and delivering are separate. If Redis or the socket is down, the row is
still there and the bell catches up on the next page load or poll. That is the
key reliability property.

### Grouping and batching

The schema has `group_key` ready for "Ali and 4 others liked your post". Phase 5
does not collapse rows yet; it is a UX optimisation, not a correctness one. The
same applies to email digests: collect events, send one message, cancel if the
user reads first.

### Blocks and mutes

A notification is a social interaction. If A blocks B, B's mentions must not
reach A. netmekan checks `blocks` in both directions and `mutes` from recipient
to actor before inserting. Silent blocks stay silent: no "you were blocked"
notification.

---

## 6. Queues, background jobs and the outbox

Some work should not happen inside a request: sending email, generating a
digest, deleting old rows, processing images. A queue (BullMQ on Redis) stores
jobs and a worker processes them. Jobs must be **idempotent**: retries are
normal, so running twice must not double-send.

The **transactional outbox** solves a subtle bug: if you commit the database and
then enqueue, a crash between the two loses the job; if you enqueue then commit,
the job may run before the row exists. The outbox writes the event in the same
transaction as the business change; a relay reads it and pushes to the queue.
netmekan has the outbox table and relay skeleton; Phase 5 notifications are
written synchronously (small fan-out), and email/jobs are the next step.

```mermaid
sequenceDiagram
    participant API
    participant DB
    participant Relay
    participant Queue
    participant Worker
    API->>DB: BEGIN business row + outbox row
    API->>DB: COMMIT
    Relay->>DB: read unpublished outbox
    Relay->>Queue: add job
    Relay->>DB: mark published
    Worker->>Queue: consume (retry on failure)
```

---

## 7. Email and deliverability (deferred, but design now)

Email is a queue problem plus a reputation problem. The plan wants:

- Send only if the user has no active socket for N minutes.
- Respect per-type preferences.
- One-click unsubscribe without login (signed token).
- `List-Unsubscribe` and `List-Unsubscribe-Post` headers.
- Cancel a scheduled email if the notification is read first.

SPF, DKIM and DMARC belong to the domain setup in Phase 8. In development,
Mailpit captures everything; no real email leaves the machine.

---

## 8. Operating realtime

```bash
# Is the realtime process up?
curl -s http://localhost:4001/healthz

# Presence keys
docker exec netmekan-valkey valkey-cli zrange presence:online 0 -1 withscores

# Notification queue/retention (manual check)
docker exec netmekan-postgres psql -U netmekan -d netmekan \
  -c "select type, count(*) from notifications group by type order by 2 desc;"

# Recent unread per user
docker exec netmekan-postgres psql -U netmekan -d netmekan \
  -c "select user_id, count(*) from notifications where read_at is null group by user_id;"
```

Common failures:

| Symptom                       | Likely cause                                                               |
| ----------------------------- | -------------------------------------------------------------------------- |
| Socket connects but no events | Redis adapter not attached, or API publisher connection closed             |
| `notif:new` missing           | User socket not in `user:{id}` (invalid session), or notification filtered |
| Presence stuck                | Heartbeat stopped; stale window not elapsed                                |
| Bell count wrong              | Unread count fetched before the event; reconnect/resync fixes              |
| Duplicate notifications       | A retry re-ran fan-out; deduplicate by `group_key`/outbox id               |

---

## 9. Project Manager corner

### Acceptance criteria

- Two browsers, A and B: B replies, A's bell count increases within 2 s without
  reload.
- If A blocks B, B's mention creates no notification for A.
- Disabling a type in preferences stops in-app rows for that type.
- Mark-all-read resets the count; the page survives reload.
- A socket without a valid cookie cannot join a private user room.
- Presence count drops after a tab closes (within the heartbeat window).

### Questions for review

1. What happens if Redis is down? (Notifications still stored; realtime
   degrades.)
2. Can a blocked user still trigger an email? (No, the same filter must run in
   the worker.)
3. Are notifications idempotent under retry?
4. How is the unread count kept consistent across tabs? (Event carries count;
   refetch on reconnect.)
5. What is the retention policy? (90 days, daily job.)
6. Is any private content put in a socket payload? (Keep payloads minimal.)

### Risks

| Risk                           | Mitigation                                                 |
| ------------------------------ | ---------------------------------------------------------- |
| Socket exhaustion              | Connection limits, reverse-proxy limits, heartbeat cleanup |
| Cross-site WebSocket hijacking | Origin check + cookie auth                                 |
| Notification spam              | Preferences, blocks/mutes, grouping, rate limits           |
| Duplicate emails               | Outbox + idempotent jobs + read cancellation               |
| Missed events                  | Durable rows, refetch on reconnect, unread count endpoint  |

---

## 10. What we built and deferred

**Built:** authenticated Socket.IO gateway at `/ws`, Redis adapter and emitter,
origin checks, thread rooms, live `thread:post` events, new-reply banner,
presence count + right-rail widget, notification schema and preferences,
triggers for reply/quote/mention/reaction/follow/watched-thread, block/mute
filtering, bell with unread count, notifications page, preference matrix, mark
read, 90-day retention job, integration tests and manual socket verification.

**Deferred:** email delivery and digests, signed unsubscribe links, push
subscriptions (Phase 20), notification grouping/batching, outbox-driven fan-out,
per-room presence lists, typing indicators, and multi-instance rate limits.

**The trade-off:** realtime makes the product feel alive and makes the system
harder to operate. Every live feature needs a non-live fallback (refresh,
refetch on reconnect) so a Redis or socket outage is an inconvenience, not a
broken page.

---

## 11. Hands-on experiments

1. Open two browsers (normal + private), log in as two users, open the same
   thread. Reply from one and watch the banner in the other.
2. Open DevTools → Network → WS. Inspect `thread:join` and `thread:post` frames.
3. Kill the realtime process (`Ctrl+C` in its terminal) and reply. The banner
   does not appear; restart it and confirm reconnection. Notifications are still
   in the database.
4. Block the other user, mention them, and check that no notification row is
   created.
5. Disable “replies” in `/tr/me/notifications`, reply from the other user, and
   confirm the bell does not change.
6. Run `ZRANGE presence:online 0 -1 WITHSCORES`; close a tab and watch the
   score disappear after the window.
7. Mark all read and reload; the count stays zero.

---

## 12. Check yourself

- Why can't the API call `io.to(room).emit` directly in a multi-instance setup?
- What does the Redis adapter actually distribute?
- Why are notifications stored before they are emitted?
- Where do blocks/mutes get enforced, and why must the worker repeat it?
- What makes a job idempotent, and why does the outbox help?
- What is the difference between presence count and a presence list?
- Why is a WebSocket handshake an authorisation boundary?
