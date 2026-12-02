# Feature 07: Chat (DMs, group DMs, chatrooms)

**Phase:** 9. **Depends on:** 04 (realtime), 05 (moderation).

## Kinds of conversations

| Kind | Who | Notes |
|---|---|---|
| **DM** | 2 users | Respect "who can DM me" + blocks; TL0 limited new conversations/day; first message from a non-follower goes to a **"Message requests"** inbox (accept/decline/block). |
| **Group DM** | 3–20 users | Creator invites; members can leave; owner can rename/kick. |
| **Chatroom** | Public or invite-only rooms (old IRC/mIRC/Habbo vibe) | Directory `/chat/rooms` with categories (Sohbet, Oyun, Teknoloji, Öğrenci, Gece Kuşları, English); room owner/mods, topic, rules, slow mode, min TL to speak, bot allowance; official rooms created by admins. |

## Features

- Message: Markdown subset (bold/italic/code/links/spoilers/emoji), reply-to (thread-like quote), edit (15 min, "düzenlendi" marker), delete (own; mods any), reactions, image attachments (TL1+), mentions in rooms, link previews (SafeHttpClient, cached), `/me` action messages, `/commands` for bots and room tools (`/topic`, `/slow 10`, `/kick`, `/mute 10m` for mods).
- **Typing indicators**, **read receipts** (DMs only; user can disable), **presence** (online/away/offline; invisible mode).
- **History:** infinite scroll upwards with cursor pagination; jump to message; search within conversation (Postgres FTS).
- **Unread** counts per conversation; mention badge for rooms.
- **Notifications:** DM → in-app + push + email if offline; rooms only on mention or if user opts in.
- **Pop-out mini chat dock** (Facebook-style) on desktop for DMs while browsing.
- **Shoutbox** widget on portal home (Portal 2005 theme) = a special public room with tighter limits.
- **Moderation:** report message, room bans, slow mode, word filters, flood detection (≥ 5 messages in 5 s → temporary mute), link limits for TL0, auto-hide messages with ≥ N reports pending review.
- **Retention:** room messages kept 1 year (configurable); DMs until deleted by both parties (user deletion → "deleted user").
- **Safety:** DMs are not end-to-end encrypted; privacy notice says staff may access reported conversations only. Lesson explains E2E (Signal protocol, key management) and why it's backlog.

## Realtime protocol (Socket.IO events)

| Direction | Event | Payload |
|---|---|---|
| C→S | `chat:join` | `{conversationId}` → ack `{ok, lastMessages, members}` |
| C→S | `chat:send` | `{conversationId, clientMsgId, body, replyToId?, attachmentIds?}` → ack `{id, createdAt}` |
| C→S | `chat:typing` | `{conversationId}` (throttled 3 s) |
| C→S | `chat:read` | `{conversationId, messageId}` |
| S→C | `chat:message` | message DTO |
| S→C | `chat:edited` / `chat:deleted` / `chat:reaction` | … |
| S→C | `chat:typing` | `{conversationId, userId}` |
| S→C | `chat:presence` | `{userId, status}` |

Messages are persisted **before** broadcast; client renders optimistically with `clientMsgId` and reconciles on ack. Missed messages after reconnect fetched via `GET /chat/conversations/:id/messages?after=`.

## API

`GET /chat/conversations`, `POST /chat/dm` `{userId}`, `POST /chat/groups`, `GET /chat/rooms?category=`, `POST /chat/rooms`, `PATCH /chat/rooms/:id`, `POST /chat/conversations/:id/members`, `DELETE /chat/conversations/:id/members/me`, `GET /chat/conversations/:id/messages?before=&after=`, `PATCH /chat/messages/:id`, `DELETE /chat/messages/:id`, `GET /chat/requests`, `POST /chat/requests/:id/accept|decline`.

## Acceptance criteria

- Two users exchange messages with < 300 ms median latency locally; messages survive a page reload and a realtime server restart.
- Blocked user cannot start or continue a DM; existing DM becomes read-only.
- Flooding triggers a temporary mute and a system message.
- Screen reader announces new messages politely; keyboard can navigate message list and composer.
