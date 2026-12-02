# Feature 12: Cinema and TV catalogue, provider-neutral video, watch parties

**Phase:** 15. **Depends on:** 03, 04, 07 (chat for parties).

**Owner directive:** build the streaming part *as well as possible* so that **any video/streaming API the owner obtains later (possibly paid/licensed) can plug in**. Never integrate unlicensed sources. Where a provider is complex, define the adapter and mark it "to be implemented" rather than blocking.

## 1. Catalogue (TMDB)

- Data: movies, TV series, seasons, episodes, people, genres, images, videos (trailers on YouTube), credits, recommendations, **watch providers** (per region, default TR; data supplied by JustWatch → must credit JustWatch).
- Pages: title page (poster, backdrop, year, runtime, genres, overview tr/en, cast/crew, trailers, where to watch in TR (stream/rent/buy logos with links), community rating, reviews, lists containing it, discussion thread (auto-linked forum thread in Film/Dizi boards), related sözlük topic), season/episode pages with per-episode discussion (spoiler-tagged), person pages (TMDB bio + Wikipedia fallback).
- Discovery: trending (TMDB + site activity), popular, upcoming in Turkey, genre browse, search (TMDB search proxied + local cache), "netmekan'da popüler".
- **Caching:** `titles` table stores normalised data refreshed every 24–72 h by worker; images via `image.tmdb.org` CDN (allowed in CSP) with proper sizes.
- **Terms:** non-commercial use only; attribution + required disclaimer on `/credits` and in footer; TMDB logo per their brand guidelines. If the site ever becomes commercial (ads, real sales), a commercial TMDB agreement is required ⚖️.

## 2. Community features (Letterboxd/IMDb-inspired)

- **Ratings** (1–10 or half-stars 0.5–5; choose 10-point for TR familiarity), **reviews** (Markdown, spoiler flag, helpful votes), **diary** (watched on date, rewatch), **watchlist** (want/watching/watched/dropped), **custom lists** (ranked or unranked, public/private, collaborative later), **episode tracker** for series, **stats** on profile (films this year, top genres, hours watched).
- Activity feed items for follows ("Emre 'X' filmini 8/10 puanladı").

## 3. Video playback layer (provider-neutral)

```mermaid
classDiagram
    class VideoSource {
      id
      provider : string
      kind : trailer|full|clip|live
      externalId / url
      drm? : DrmConfig
      subtitles? : Track[]
      regionAllow? : string[]
    }
    class VideoProviderAdapter {
      <<interface>>
      key
      resolve(source, viewer) PlaybackDescriptor
      supportsSync() bool
      validate(sourceInput) Result
      cspHosts() string[]
      attribution() Attribution
    }
    class PlaybackDescriptor {
      playerType : youtube|hls|dash|iframe
      url/embedId
      drm? : {widevine, playready, fairplay license URLs, headers}
      tokens? (short-lived signed)
      captions
      expiresAt
    }
    VideoProviderAdapter <|.. YouTubeAdapter
    VideoProviderAdapter <|.. HlsUrlAdapter
    VideoProviderAdapter <|.. DashDrmAdapter
    VideoProviderAdapter <|.. ArchiveOrgAdapter
    VideoProviderAdapter <|.. AllowlistedIframeAdapter
    VideoProviderAdapter <|.. LicensedProviderAdapter_TBD
```

- **Player component** (`VideoPlayer`): chooses implementation by `playerType`:
  - `youtube` → YouTube IFrame Player API (`youtube-nocookie.com`, `origin` param set, controls per YouTube's Required Minimum Functionality; we never hide ads or branding).
  - `hls` → native HLS (Safari) or **hls.js**.
  - `dash` / DRM → **Shaka Player** with EME (Widevine/PlayReady; FairPlay for Safari when a provider supplies certificates).
  - `iframe` → allow-listed provider embeds that expose a postMessage API (sync support depends on provider).
- **Common controller interface** (`play`, `pause`, `seek`, `getTime`, `onState`, `setRate`) so watch parties work across player types that support it.
- Captions/subtitles (WebVTT) with language selection; keyboard shortcuts; accessible controls; picture-in-picture; remember position per user (`video_progress`).
- **Adapters at launch:**
  1. `youtube`: trailers from TMDB + user-submitted YouTube links (for parties).
  2. `archive_org`: **public-domain films** from Internet Archive (only items whose licence/rights metadata is public domain or CC; curated list in admin; streams the MP4/HLS derivative) → `/cinema/public-domain` "Klasikler" section.
  3. `hls_url`: admin-registered HLS streams the owner has rights to (e.g., own content, licensed feeds).
- **Adapters designed, "to be implemented" when owner obtains access:** `licensed:<provider>` for commercial catalogue/streaming APIs (token exchange server-side, DRM license proxying, entitlement checks, regional restrictions, concurrency limits), `vimeo`, `dailymotion`, `twitch` (live). Each needs: auth flow, token signing, CSP hosts, attribution, terms review ⚖️.
- **Security:** provider secrets server-side only; playback tokens short-lived and bound to user; CSP hosts derived from enabled adapters; no arbitrary iframe URLs from users (only parsed IDs for allow-listed providers).

## 4. Watch parties

- **Create:** host picks a video source (YouTube link, public-domain film, trailer, or licensed source if available) or a title page's trailer; sets public/private (invite link), start time (scheduled → event integration), max participants (e.g., 50), chat on/off.
- **Party page:** player + party chat (chat module conversation) + participant list + reactions overlay (emoji bursts) + host controls.
- **Sync protocol (server-authoritative timeline):**
  - Server keeps `{state: playing|paused, position, rate, updatedAt(serverTime)}` for the party.
  - Only host (or co-hosts / "everyone controls" mode) can send `party:control {action, position}`; server validates, updates, broadcasts `party:sync`.
  - Clients compute target position = position + (now − updatedAt) × rate, using a **clock offset** measured by NTP-style ping exchange (`party:ping` → server time) on join and every 30 s.
  - Drift correction: if |drift| > 2 s → hard seek; if 0.3–2 s → adjust playback rate ±5 % briefly (for HLS/DASH; YouTube supports rate changes) else ignore.
  - Buffering: client reports `party:buffering`; optional "wait for everyone" mode pauses when > 20 % buffering.
  - Late joiners receive the current timeline and seek.
- **Constraints:** each viewer must be able to play the source themselves (e.g., YouTube availability in their country; licensed providers require each viewer's own entitlement). Parties never re-stream video; they only synchronise each viewer's own player.
- Events: `party:join`, `party:sync`, `party:control`, `party:ping/pong`, `party:buffering`, `party:reaction`, `party:host_changed`, `party:end`.

## API (examples)
`GET /cinema/trending`, `GET /cinema/search?q=`, `GET /cinema/titles/:kind/:tmdbId`, `GET /cinema/titles/:id/providers?region=TR`, `POST /cinema/titles/:id/reviews`, `PUT /cinema/watchlist/:titleId`, `CRUD /cinema/lists`, `GET /video/sources/:id/playback` (returns PlaybackDescriptor after authz), `POST /video/sources` (admin or validated YouTube link), `POST /parties`, `GET /parties/:publicId`, `POST /parties/:id/join`.

## Acceptance criteria
- Title page renders from cache when TMDB is unreachable; attribution and JustWatch credit present wherever provider logos appear.
- Two browsers in a party stay within 0.5 s of each other during playback on YouTube and HLS sources (measured by test harness logging `getTime()`).
- Non-host cannot control playback unless mode allows.
- A user-pasted non-YouTube URL is rejected for parties (unless an adapter supports it).
- Adding a new adapter requires no changes outside `packages/integrations/video/<adapter>` + registration + CSP host config (verified by a sample `DummyAdapter` in tests).
