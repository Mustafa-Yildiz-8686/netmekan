# 0007: Profiles, social graph and the media pipeline

Status: accepted
Date: 2026-12-02

## Context

Phase 3 introduces the first user-generated content path. Profiles need a public
identity, privacy switches and a social graph. Images need to arrive from
browsers without routing multi-megabyte bodies through the API, and every image
must be re-encoded before it is shown to anyone: original files carry EXIF/GPS,
malformed files can exploit decoders, and a renamed PHP script must never be
served as an image.

The plan (features/02, 05-security, 07-roadmap) fixes the shape: direct upload to
S3-compatible storage, a worker that normalises images, presigned URLs and
quotas. This ADR records the choices made while implementing that shape.

## Options considered

1. **Upload through the API.** Simple, but every byte crosses the Node process,
   body limits grow, and the API becomes a bandwidth bottleneck. Rejected for
   the direct-to-storage flow the plan describes.
2. **Store images on the local filesystem.** Easy in development, but breaks with
   multiple processes/hosts and loses the S3 learning goal. Rejected.
3. **Use `sharp` for decoding and re-encoding.** It is libvips-backed, fast,
   handles EXIF orientation and strips metadata by default. Chosen over
   ImageMagick shell-outs (harder to sandbox, slower) and browser-side-only
   conversion (cannot be trusted).
4. **Serve public media from Caddy/S3 directly.** Correct for production, but
   development has SeaweedFS on a separate port and the web app needs stable
   same-origin URLs. Phase 3 streams public variants through the API with
   immutable cache headers; Phase 8 puts Caddy in front of the bucket.
5. **Store profile fields in a separate `profiles` table.** Cleaner separation,
   but every query needs a join and the fields are 1:1 with users. Kept on the
   `users` row; revisit if the profile grows large.
6. **Separate media queue vs reusing the maintenance queue.** A dedicated
   `media` BullMQ queue lets image work scale independently and keeps the
   existing worker scheduler clean. Chosen.

## Decision

- **Profile:** fields live on `users` (bio, pronouns, location, website, links,
  signature, privacy flags, DM policy). `PATCH /me/profile` validates with Zod;
  `GET /users/:username` hides blocked viewers with a 404 and hides profiles from
  logged-out visitors when `profile_visible = false`.
- **Social graph:** `follows`, `blocks` and `mutes` are composite-key tables with
  cascade deletes. Follow and block reject self-targets; block removes follows in
  both directions and is silent (the blocked user sees a 404). Mute can have an
  expiry. Counts come from Prisma `_count`.
- **Members:** cursor pagination on `(createdAt, id)`, excludes
  `hide_from_search` and invisible profiles, case-insensitive search on username
  and display name.
- **Upload request:** `POST /media/uploads` validates MIME/size, checks a
  per-trust-level daily quota, creates a `pending` row and returns a 5-minute
  presigned PUT for the **private** bucket under `tmp/{userId}/{mediaId}`. The
  presigned URL signs `content-type` and `content-length`.
- **Complete:** `POST /media/uploads/:id/complete` HEADs the object, verifies the
  exact byte length and content type, marks it `processing` and enqueues a
  `media.process` job. The worker downloads the temp object.
- **Processing:** magic-byte detection (`file-type`) must match the declared
  MIME; `sharp` enforces a 40 MP pixel limit, auto-orients, re-encodes WebP
  variants, and (because no metadata is copied) strips EXIF/GPS. SHA-256 and a
  64-bit average hash are stored. Variants go to
  `media/{yyyy}/{mm}/{id}/{variant}.webp` in the public bucket; the temp object is
  deleted. Failures set `status = failed` with a short reason.
- **Variants:** avatar 64/128/256/512 square, banner 800×250/1600×500, post
  thumb/md/lg. The public profile uses the 128 avatar and 1600 banner.
- **Serving:** `GET /media/public/:id/:variant` only serves `ready`, public,
  non-deleted media from the variant map, with
  `Cache-Control: public, max-age=31536000, immutable` and `nosniff`. Private
  media is owner-only for now (`GET /media/:id`, `Cache-Control: private,
no-store`); DM/dating recipients arrive with those modules.
- **Avatar/banner attach:** when an avatar or banner finishes processing, it is
  attached to the owner unless a newer upload of the same purpose exists.
- **Quotas:** TL0 10 MB/day, TL1 50 MB, TL2 200 MB, TL3 500 MB, TL4 1 GB; avatar
  max 5 MB, banner 8 MB, post 10 MB. Failed uploads do not count.
- **Cleanup:** a repeatable `media.orphans` job deletes pending uploads older
  than 24 h. The queue worker runs only when `SERVICE_NAME=worker`.
- **Dashboard:** completeness score, follower/following/media counts, MFA and
  active-session status, and recent ready media.

## Consequences

Easier: browsers upload directly; the API never buffers large files; every
displayed image is a controlled WebP with no metadata; the queue isolates CPU
work from request latency; profiles and the social graph give later modules
(posts, chat, notifications) reusable block/follow helpers. Harder: there are
now two processes that must agree on the bucket and queue; a stuck worker leaves
uploads in `processing`; public media URLs are guessable UUIDv7s (acceptable for
public images, not for private ones); SeaweedFS must support the S3 operations
used (it does, including browser CORS). Watch: worker lag, failed jobs, quota
abuse across accounts, and the eventual move of public serving to Caddy.

**Deferred:** hover cards, profile banners/frames from the shop, activity tabs
backed by real content, NSFW/CSAM classifiers, signed private URLs for recipients,
AVIF variants, and media in data exports. Reputation/badges remain Phase 6 as the
plan says.

## Learning note

The important idea is that an uploaded file is **untrusted input**, exactly like
a form field. The browser-provided filename and MIME type mean nothing; magic
bytes, pixel limits and a re-encode are the real validation. Re-encoding is also
a privacy feature: EXIF GPS coordinates disappear because the worker writes new
pixels, not the original bytes. Presigned URLs are a capability: whoever holds
the URL can write one object until it expires, so the URL is scoped to one key,
one size and one content type.
