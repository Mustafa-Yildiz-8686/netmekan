# Feature 04: Notifications and realtime foundation

**Phase:** 5 (in-app + email + realtime foundation), 20 (web push). **Depends on:** 03.

## Realtime foundation (built in Phase 5, reused by chat, games, parties, debates)

- `apps/server/src/main.realtime.ts` starts a NestJS app with Socket.IO gateway(s), Valkey adapter, and the shared auth module. Socket.IO is mounted at path `/ws` (not the default `/socket.io`) to match the Caddy route in `02-architecture.md`; transports: WebSocket first, long-polling fallback allowed.
- **Handshake auth:** cookie session read on connection; reject if invalid; anonymous allowed only for `public:*` read rooms.
- **Origin check** in handshake; **rate limits** per socket/event; **Zod validation** per event.
- Client: `RealtimeProvider` in web app; single socket per tab; reconnect with backoff; resubscribe rooms; visibility-aware (reduce activity in background tabs).
- **Cross-process events:** api/worker publish to Valkey (`@socket.io/redis-emitter` style) to reach sockets connected to realtime instances.
- **Presence:** `presence:online` sorted set (score = last heartbeat); per-room presence sets; "N members online" counter on portal.
- Health endpoint for realtime (`/healthz`) and metrics (connected sockets, events/sec).

## Notification types (initial)

| Type | Trigger | Default channels |
|---|---|---|
| `reply` | reply to my thread/post | in-app, email digest |
| `quote` | my post quoted | in-app |
| `mention` | @username | in-app, email (if offline 15 min) |
| `reaction` | reaction on my content (batched hourly) | in-app |
| `follow` | someone followed me | in-app |
| `watched_thread` | new post in watched thread | in-app, email (immediate or digest) |
| `watched_board` | new thread in watched board | in-app |
| `dm` | new DM (Phase 9) | in-app, email if offline 30 min, push |
| `badge` | badge granted | in-app |
| `mod` | moderation action on my content/account | in-app, email (always) |
| `system` | announcements, security notices | in-app, email (security: always) |
| later: `game_invite`, `match_turn`, `event_reminder`, `party_starting`, `debate_turn`, `listing_message`, `match` (dating), `entry_favorited`, `news_reply` | | |

## Behaviour

- Bell icon with unread count (live); dropdown of latest 20; full page `/notifications` with filters (type, unread).
- **Grouping/batching:** same type + same target within a window collapse ("Ayşe ve 3 kişi gönderini beğendi").
- **Mark read** individually, all, or automatically when visiting target.
- **Preferences matrix** (settings): per type × channel (in-app, email, push) with sensible defaults; global "do not disturb" hours; email digest frequency (never/daily/weekly) for non-urgent types.
- **Respect blocks/mutes:** no notifications from blocked/muted users.
- **Email:** only if user is not active (no socket for X minutes) and preference allows; each email has one-click unsubscribe for that type (signed link) plus `List-Unsubscribe` + `List-Unsubscribe-Post` headers.
- **Web push (Phase 20):** VAPID keys; subscription stored; payload minimal (no private content; "Yeni bir mesajın var") then the app fetches details; respects preferences; clean up `410 Gone` endpoints.
- **Retention:** notifications older than 90 days deleted by maintenance job.

## Data flow

Domain event (outbox) → `notifications` queue job → resolve recipients (subscriptions, mentions, followers) → filter (blocks, mutes, preferences, self) → insert rows (batched) → publish realtime `notif:new` to `user:{id}` → schedule email/push jobs with delay (cancel if read before sending).

## API

`GET /notifications?cursor=&filter=`, `GET /notifications/unread-count`, `POST /notifications/read` `{ids|all}`, `GET /me/notification-preferences`, `PUT /me/notification-preferences`, `POST /me/push-subscriptions`, `DELETE /me/push-subscriptions/:id`, `GET /unsubscribe?token=` (signed, no login).

## Acceptance criteria

- With two browser windows logged in as A and B, B replying to A's thread makes A's bell count increase within 2 s without reload.
- If A blocks B, B's mentions do not notify A.
- Mention email is not sent if A reads the notification within the delay window.
- Unsubscribe link disables only that notification type and works without login.
