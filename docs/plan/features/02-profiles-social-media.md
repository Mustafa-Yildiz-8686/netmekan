# Feature 02: Profiles, social graph, reputation and media uploads

**Phase:** 3 (profiles, media, follow/block), 6 (reputation, badges, trust levels automation). **Depends on:** 01.

## Profiles

- Public profile `/u/:username`: avatar (with optional cosmetic frame from shop), banner, display name, username, pronouns (optional), bio (Markdown, limited: no headings/images), location text (free text, optional), website + up to 5 links (rel=me, nofollow), join date, last seen (privacy-controlled), reputation, trust level badge, badges grid, stats (posts, entries, reviews, games rating), **signature** (old-forum feature: shown under forum posts, max 300 chars, 1 line image allowed for TL2+; user can hide all signatures in settings).
- Tabs: Activity (mixed timeline), Forum posts, Sözlük entries, Reviews, Games, Events, Listings, About.
- **Hover card** on any username: avatar, name, TL, reputation, follow button, DM button.
- Privacy settings: show online status, show last seen, who can DM (everyone / people I follow / nobody), who can see my followers list, show my profile to logged-out visitors (default yes), hide from member search.
- Profile completeness hint (gamified, non-blocking).

## Social graph

- **Follow** (asymmetric, like Twitter/Discourse): followed users' new threads/entries appear in your Home feed; optional notifications per followed user.
- **Block**: blocked user cannot see your profile details, DM you, mention you (mention renders as plain text and no notification), reply-quote you, invite you to games/events, see you in dating; their content is collapsed for you ("Engellediğin kullanıcının içeriği / Content from a user you blocked"). Block is silent.
- **Mute**: hide someone's content/notifications without them knowing; optional time limit.
- Member directory `/members` with search and filters (TL, joined, active recently), excludes users who opted out.

## Reputation and badges

- Reputation events: +2 like received on post/entry, +5 "insightful", +15 accepted answer, +10 debate win, +1 per review helpful vote; −10 warning, −50 suspension; daily cap on reputation from likes (e.g., +200) to limit farming; likes from the same user to the same author count with diminishing returns.
- Badges (automatic, via event rules): First Post, First Entry, Welcome (verified email), Autobiographer (completed profile), Nice Post (10 likes), Great Post (50 likes), Debater (5 debates), Chess Rookie/Master, Night Owl, Anniversary (1 year), Bug Hunter (manual), Founding Member (registered first 30 days after launch), Helpful (5 accepted answers), Cinephile (50 reviews), Sözlük Yazarı (100 entries), Organizer (3 events). Bronze/silver/gold tiers.
- Levels/XP displayed as fun ranks (Turkish forum-style: "Çaylak", "Müdavim", "Kıdemli", "Efsane") derived from activity, separate from trust levels (which are about permissions).

## Media upload pipeline (shared by all modules)

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as api
    participant S as Object storage
    participant Q as worker (media queue)
    B->>A: POST /media/uploads {purpose, size, mime}
    A->>A: check quota, trust level, size
    A->>S: create presigned PUT URL (temp/ prefix, 5 min, exact size & type)
    A-->>B: {uploadId, url}
    B->>S: PUT file (direct, not through api)
    B->>A: POST /media/uploads/:id/complete
    A->>Q: enqueue media.process
    Q->>S: GET temp file
    Q->>Q: detect type (magic bytes), check pixel limits, re-encode (sharp): strip EXIF/GPS, auto-orient, variants thumb/md/lg as WebP (+AVIF), compute sha256 + perceptual hash
    Q->>Q: check hash against banned-hash list
    Q->>S: PUT variants under media/{yyyy}/{mm}/{id}/{variant}.webp, delete temp
    Q->>A: media.ready (status update, realtime event to uploader)
```

- Public images served through Caddy under `/media/…` with long cache, `nosniff`, restrictive CSP. Private images (DM attachments, dating, verification selfies) served via short-lived signed URLs after authorisation check.
- Quotas by trust level (e.g., TL0 10 MB/day, TL2 200 MB/day).
- Alt text field prompted for post images.
- Avatar: square crop UI (client side), 512×512 max output, plus 64/128/256 variants.
- Orphan cleanup job: uploads not attached within 24 h deleted.
- Optional (backlog): NSFW classifier, CSAM hash matching via an industry service when available (⚖️ note in legal doc).

## User dashboard (`/me`), first version in Phase 3

Widgets: profile completeness, my recent activity, unread notifications summary, bookmarks, drafts, subscriptions, security status (2FA on? sessions), quick links to settings. Later phases add: wallet/points, games stats, watchlist, courses progress, upcoming events, my listings, my bots.

## API (examples)

`GET /users/:username`, `PATCH /me/profile`, `GET /users/:username/activity?cursor=`, `POST /users/:id/follow`, `DELETE /users/:id/follow`, `POST /users/:id/block`, `DELETE …/block`, `POST /users/:id/mute`, `GET /members?q=&sort=`, `POST /media/uploads`, `POST /media/uploads/:id/complete`, `GET /media/:id`, `DELETE /media/:id`, `GET /me/dashboard`.

## Acceptance criteria (excerpt)

- Uploaded JPEG with GPS EXIF → stored variants contain no EXIF (test reads metadata).
- Upload of a PHP file renamed `.jpg` is rejected.
- Blocked user cannot DM, mention-notify, or view blocker's hidden profile fields (API-level tests).
- Reputation cannot be gained by a user liking their own content or by a pair of accounts exceeding the cap.
