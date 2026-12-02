# Phase 3 — Profiles, social graphs and files

> **What you will understand after this lesson:** where uploaded files should
> live, how a browser uploads directly to object storage with a presigned URL,
> why every image is re-encoded, what EXIF leaks, how MIME sniffing attacks work,
> and how the follower/block/mute graph is modelled in SQL.

Phases 0–2 were mostly about the server and its own memory. Phase 3 is the first
time users bring **bytes and relationships** into the system. Both are untrusted
input and both need a data model that will survive later modules (forum posts,
chat attachments, listings, dating photos).

---

## 1. Where do files live?

Four common choices:

| Option         | How it works                                 | Strengths                             | Weaknesses                                                                               |
| -------------- | -------------------------------------------- | ------------------------------------- | ---------------------------------------------------------------------------------------- |
| Filesystem     | `fs.writeFile("/var/uploads/…")`             | Simplest to start                     | Tied to one machine; backups and permissions are your problem; horizontal scaling breaks |
| Database blobs | `bytea` column                               | Transactional with the row            | Bloats the DB, slow backups, bad at large files, expensive memory                        |
| Object storage | S3-compatible API (SeaweedFS, MinIO, R2, S3) | Cheap, durable, scalable, HTTP-native | Eventually consistent in some systems; needs a client; access control is separate        |
| CDN-only       | Upload to a vendor that also serves          | Fast global reads                     | Vendor lock-in; costs; less control                                                      |

netmekan uses **object storage**: SeaweedFS in development, any S3-compatible
bucket in production. The database stores only metadata and object keys. The
rule of thumb: **the database is for facts, object storage is for bytes.**

An S3 bucket is a flat namespace of keys (`media/2026/12/<id>/128.webp`), not a
real directory tree. The slashes are a convention that makes listing and
lifecycle rules easier to reason about.

---

## 2. The upload flow, step by step

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as API
    participant S as SeaweedFS (S3)
    participant W as Worker
    B->>A: POST /media/uploads {purpose, mime, size}
    A->>A: quota + size + MIME allow-list
    A->>S: presign PUT tmp/{userId}/{mediaId}
    A-->>B: {id, uploadUrl}
    B->>S: PUT file (direct, Content-Type, Content-Length)
    B->>A: POST /media/uploads/:id/complete
    A->>S: HEAD object, verify size/type
    A->>W: enqueue media.process
    W->>S: GET temp object
    W->>W: magic bytes, pixel limit, sharp re-encode
    W->>S: PUT WebP variants, delete temp
    W->>A: media.status = ready
    B->>A: GET /media/uploads/:id (poll)
    B->>A: GET /media/public/:id/128 (image)
```

### Why presigned URLs?

The API does not want to receive a 10 MB body. A presigned URL is a normal S3
URL with a signature in the query string:

```text
http://localhost:8333/netmekan-private/tmp/<user>/<media>?X-Amz-Algorithm=…
  &X-Amz-Credential=…&X-Amz-Date=…&X-Amz-Expires=300
  &X-Amz-SignedHeaders=content-length%3Bcontent-type%3Bhost
  &X-Amz-Signature=…
```

The server signs the HTTP method, key, expiry, and selected headers with its S3
secret. The browser can PUT exactly one object to exactly one key for five
minutes. The secret never reaches the browser. The URL is a **capability**: if it
leaks before it expires, an attacker can overwrite that one temp object (not read
the bucket, not list it, not touch other keys).

Two details matter in practice:

1. **Signed headers.** We sign `content-type` and `content-length`, so the
   browser cannot upload a different size/type than declared. The API also
   HEADs the object and re-checks at complete time: defence in depth, because a
   presigned URL alone should not be trusted forever.
2. **Checksums.** AWS SDK v3 historically added a CRC32 checksum to presigned
   PUTs for empty bodies, which breaks real uploads. netmekan sets
   `requestChecksumCalculation: "WHEN_REQUIRED"` so the URL works with a browser
   PUT.

> **Hands-on:** open SeaweedFS Filer at http://localhost:8888 after an avatar
> upload. You will see `netmekan-private/tmp/...` disappear and
> `netmekan-public/media/2026/12/<id>/…webp` appear.

---

## 3. The image is an attack surface

A file extension is a name, not a type. An attacker can rename `shell.php` to
`avatar.jpg`; if a server later executes it or serves it as PHP, the game is
over. The defence is to **never trust the declared type**:

1. **Magic bytes.** The first bytes of a file identify the format. `file-type`
   reads them (`FF D8 FF` → JPEG, `89 50 4E 47` → PNG, `RIFF…WEBP` → WebP).
   netmekan requires the detected type to equal the declared `mimeType` and to
   be one of JPEG/PNG/WebP/AVIF.
2. **Decode with limits.** `sharp` (libvips) gets a 40-megapixel limit and
   `failOn: "error"`. A "decompression bomb" — a tiny file that expands to a
   gigantic bitmap — is rejected before it eats memory.
3. **Re-encode.** The worker does not copy the original. It decodes pixels and
   writes new WebP files. Any embedded script, polyglot payload or malformed
   chunk in the original is not carried over.
4. **Serve with the right headers.** `Content-Type: image/webp`,
   `X-Content-Type-Options: nosniff`, and a filename-independent URL. Browsers
   will not sniff it into HTML or execute it.

### EXIF and GPS

Cameras and phones embed metadata: make/model, timestamps, orientation, and
often **GPS coordinates**. Uploading a photo of your home can publish its
address. netmekan's worker never calls `withMetadata()`; sharp writes clean WebP
variants, so EXIF/GPS/ICC disappear. The test reads the output with sharp and
asserts `metadata.exif` is `undefined`. Orientation is applied first (`.rotate()`)
so the image is not sideways after the metadata is removed.

### Formats

- **JPEG** — universal, lossy, no alpha.
- **PNG** — lossless, alpha, larger.
- **WebP** — good compression with alpha, supported everywhere relevant.
- **AVIF** — better compression, slower encode/decode, newer tooling.

netmekan stores WebP for all variants in Phase 3 and counts AVIF as an optional
future variant. Storing one canonical format keeps the serving path simple and
cacheable.

---

## 4. Variants, quotas and cleanup

One upload produces several sizes:

| Purpose | Variants                                        |
| ------- | ----------------------------------------------- |
| avatar  | 64, 128, 256, 512 square (cover crop)           |
| banner  | 800×250, 1600×500 (cover crop)                  |
| post    | thumb 320, md 960, lg 1600 (inside, no upscale) |

The browser asks for the size it needs; a profile page does not download a
1600px image for a 40px avatar. Variants are immutable and content-addressed by
media id, so they can be cached for a year:

```http
cache-control: public, max-age=31536000, immutable
```

**Quotas** are per trust level and per UTC day. TL0 gets 10 MB/day, enough for an
avatar and a couple of post images; higher trust levels get more. Quotas are
checked before presigning, using the sum of non-failed media created today.
Without a quota, one account can fill the disk.

**Orphans:** a user may request an upload and never complete it. A repeatable
worker job deletes `pending` uploads older than 24 hours. This is the same
idempotency pattern as the deletion purge: the job selects a narrow set and can
run twice safely.

---

## 5. Serving public and private media

- **Public** (avatars, banners, post images): `GET /api/v1/media/public/:id/:variant`
  only serves a variant named in the media row, and only if the row is `ready`,
  public and not deleted. The variant name alone cannot escape the map.
- **Private** (messages, verification selfies): `GET /api/v1/media/:id` checks the
  owner for now. Future modules will issue short-lived signed URLs to authorised
  recipients instead of making the bucket public.

In production, Caddy sits in front of the public bucket and serves those bytes
directly. In development, the API streams them so the URL stays same-origin and
the browser has no extra CORS setup for reads.

---

## 6. The social graph in SQL

Three small tables model most of the social behaviour:

```sql
-- follows: asymmetric, like Twitter/Discourse
CREATE TABLE follows (
  follower_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  following_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  notify boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (follower_id, following_id)
);
CREATE INDEX follows_following_id_idx ON follows(following_id);

-- blocks: symmetric effect, stored once
CREATE TABLE blocks (
  blocker_id uuid NOT NULL,
  blocked_id uuid NOT NULL,
  PRIMARY KEY (blocker_id, blocked_id)
);

-- mutes: one-way, optional expiry
CREATE TABLE mutes (
  muter_id uuid NOT NULL,
  muted_id uuid NOT NULL,
  until timestamptz,
  PRIMARY KEY (muter_id, muted_id)
);
```

The composite primary key prevents duplicate follows and makes "does A follow B?"
an index lookup. The extra index on `following_id` answers "who follows me?" and
"count my followers" efficiently. This is the same B-tree idea as Phase 4's
forum indexes; the direction of the index is chosen by the query you expect.

Enforcement lives in the API, not the UI:

- Following yourself → 400.
- Following someone who blocked you, or whom you blocked → 403.
- Blocking removes follows in both directions and hides the profile with a 404
  (not "you are blocked", which would leak the block).
- `canDm` is computed from the target's DM policy, the follow direction and both
  blocks. Future DM endpoints call the same helper.

> **Hands-on:** follow someone, then run
> `EXPLAIN ANALYZE SELECT count(*) FROM follows WHERE following_id = '<uuid>';`
> It should use `follows_following_id_idx`, not a sequential scan.

---

## 7. Profiles and privacy

Profile fields live on `users` for now (a 1:1 table adds joins for little gain).
Every field is optional except display name. Privacy switches:

| Switch               | Effect                                                     |
| -------------------- | ---------------------------------------------------------- |
| `show_online_status` | Hides the green dot.                                       |
| `show_last_seen`     | Returns `lastSeenAt: null` to others.                      |
| `show_followers`     | Future follower list visibility; counts stay.              |
| `profile_visible`    | Logged-out visitors get 404; logged-in users still see it. |
| `hide_from_search`   | Excluded from `/members`.                                  |
| `dm_policy`          | Everyone / people I follow / nobody.                       |

The API returns a `viewer` object so the UI does not guess:
`isSelf`, `isFollowing`, `isMuted`, `isBlockedByMe`, `hasBlockedMe`, `canDm`.
That last one is the only place DM permission is decided; the button and the
future endpoint share it.

The dashboard (`/me`) computes a completeness score from bio, avatar, pronouns,
location, website, signature and verified email. It is deliberately non-blocking:
a profile is usable at 0%, but the hint nudges people to fill it in.

---

## 8. Operating it

```bash
# Media rows and statuses
docker exec netmekan-postgres psql -U netmekan -d netmekan \
  -c "select id, owner_id, purpose, status, size_bytes, width, height from media order by created_at desc limit 10;"

# Queue depth (BullMQ keys under the netmekan prefix)
docker exec netmekan-valkey valkey-cli --scan --pattern 'netmekan:media:*' | head

# Worker log
# (development) look for "Media <id> processed" / "failed"

# Public bucket contents through the filer UI
# http://localhost:8888 → netmekan-public/media/...
```

Common failures:

| Symptom                 | Likely cause                                                    |
| ----------------------- | --------------------------------------------------------------- |
| Upload URL returns 403  | Expired presigned URL (5 min) or size/type mismatch             |
| `media.upload_missing`  | PUT never reached S3 (CORS, wrong URL, network)                 |
| `unsupported file type` | Renamed file or format outside the allow-list                   |
| Stuck in `processing`   | Worker not running, or job crashed; check worker logs           |
| Avatar not updating     | A newer avatar upload exists (attach rule) or processing failed |

---

## 9. Project Manager corner

### Acceptance criteria that catch real bugs

- "A JPEG with GPS EXIF produces variants whose EXIF is empty." (test reads the
  bytes, not a screenshot)
- "A PHP file renamed `.jpg` is rejected and never appears in the public bucket."
- "A blocked user gets 404 on the profile and 403 on follow, from the API."
- "An upload larger than the quota is rejected before a presigned URL is issued."
- "A pending upload is deleted after 24 hours."
- "Private media returns 404/403 without the owner's session."

### Questions for review

1. What is the maximum file size and pixel count, and where are they enforced?
2. What happens if the worker is down for an hour? (Uploads stay `processing`;
   the UI should say so; jobs retry.)
3. Are object keys guessable, and does that matter for this purpose?
4. Can a user delete their own media, and are variants deleted too?
5. What is the retention policy for deleted media and orphaned uploads?
6. Does the CDN cache private data? (It must not.)

### Risks

| Risk                    | Mitigation                                     |
| ----------------------- | ---------------------------------------------- |
| Image decoder exploit   | sharp/libvips, pixel limit, re-encode, updates |
| EXIF privacy leak       | metadata never copied; test asserts it         |
| Storage abuse           | quotas, size limits, orphan cleanup            |
| Malware served as image | magic bytes + nosniff + fixed Content-Type     |
| Block bypass            | API-level checks, not UI-only                  |
| Follower count spam     | rate limits and (later) trust levels           |

---

## 10. What we built and deferred

**Built:** profile fields and privacy flags; public profile page; member
directory with cursor pagination; follow/unfollow, block/unblock, mute/unmute;
dashboard v1; S3 storage wrapper with bucket creation; presigned uploads; media
worker with magic-byte checks, EXIF stripping, WebP variants, hashes, quotas;
public/private serving; avatar/banner upload UI; orphan cleanup; unit test for
EXIF stripping and PHP rejection; integration tests for profile privacy and
blocks.

**Deferred:** hover cards, activity tabs backed by real content (Phase 4), signed
private URLs for recipients (DM/dating phases), AVIF variants, NSFW/CSAM
classifiers, media in exports, cosmetics/frames, and the Caddy public-media path
(Phase 8).

**The trade-off:** direct uploads remove load from the API but add moving parts
(CORS, presigning, worker queue, object lifecycle). The team must be able to
answer "where is this file and who can read it?" at any moment.

---

## 11. Hands-on experiments

1. **Watch the flow.** Upload an avatar in `/tr/me/settings` with DevTools →
   Network open. Find the `POST /media/uploads`, the `PUT` to port 8333, the
   `complete` call and the polling GETs. Note the temporary URL's `X-Amz-Expires`.
2. **Break the type.** Rename a text file to `.jpg`, choose it in the avatar
   input. The browser canvas will fail to decode it before upload; try with
   `curl` against the API instead to see the worker's `unsupported file type`.
3. **Check EXIF.** Take a phone photo with location on, upload it, then download
   the stored WebP and inspect metadata with `exiftool` or Python PIL. GPS should
   be gone.
4. **Quota.** Upload several images until the API returns `media.quota_exceeded`.
   Check the sum in `psql`.
5. **Block semantics.** In two browsers (or one normal + one private window),
   block user B from user A. B's profile request for A returns 404; B's follow
   returns 403.
6. **Follower query plan.** Run `EXPLAIN ANALYZE` on the followers count and
   confirm the index.
7. **Worker down.** Stop the worker, upload an image, watch it stay `processing`,
   then start the worker and see the job complete.

---

## 12. Check yourself

- Why is a presigned URL safer than putting S3 keys in the browser?
- What stops a renamed PHP file from being served?
- Why does re-encoding remove EXIF even if the worker does not explicitly delete
  it?
- Why is there an index on `follows.following_id` in addition to the primary key?
- Why does a block return 404 instead of 403 to the blocked user?
- What happens to an upload that is never completed?
- Where would you put a CDN, and which routes must never be cached publicly?
