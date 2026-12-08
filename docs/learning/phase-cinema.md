# Cinema and watch parties — architecture note

> **What you will understand:** why a catalogue cache is safer than live API
> calls, how a provider adapter keeps unlicensed sources out, and why a watch
> party synchronises timelines rather than video.

---

## 1. Cache the metadata, not the video

A title page must render even when TMDB is down or rate-limited. netmekan stores
normalised metadata in `cinema_titles` and refreshes it later. No video bytes
pass through the server; the browser plays from the provider.

## 2. Sources are allow-listed

```text
video_sources: provider + external_id + licence + enabled
```

The server builds the embed URL. A user cannot paste an arbitrary iframe URL:
only parsed IDs for known providers are accepted. This is both a security rule
(no XSS/iframe injection) and a legal rule (no unlicensed streams).

Public-domain films (Internet Archive) are the safe launch catalogue. TMDB
metadata and JustWatch provider logos need attribution and a terms review.

## 3. Party timeline

```text
state = { playing, position, rate, updatedAt }
```

Everyone receives the same state. A viewer computes the target position as
`position + (now − updatedAt) × rate` using a clock offset measured with
`party:ping`. Host-only control prevents remote pausing by guests.

The server never re-streams the video: each viewer must be able to play the
source themselves. That is why parties are a synchronisation feature, not a
streaming feature.

**Implemented:** schema, catalogue, allow-listed sources, parties, host-only
control, Socket.IO `party:sync`/`party:ping`, host UI, integration test (guest
gets `403`).

**Deferred:** actual player control/drift correction, party chat, TMDB adapter,
HLS/DASH/DRM adapters, reviews/watchlists/diary, episode tracking, JustWatch
provider display.
