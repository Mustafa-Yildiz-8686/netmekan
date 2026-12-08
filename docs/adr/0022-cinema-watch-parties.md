# 0022: Provider-neutral cinema catalogue and watch-party timeline

Status: accepted
Date: 2026-12-08

## Context

Phase 15 adds a film/TV catalogue and watch parties. TMDB requires an API key and
commercial-use review; the owner directive is to design adapters so any licensed
catalogue can plug in later, without using unlicensed sources.

## Decision

- **Catalogue rows are cached metadata** (`cinema_titles`), not live API calls.
  A worker/TMDB adapter can fill them later; this slice seeds public-domain
  entries. Pages render from the database, so a TMDB outage cannot break them.
- **Sources are explicit and allow-listed** (`video_sources`: provider
  youtube/archive_org/hls, external id, licence, enabled). There is no
  user-pasted arbitrary iframe URL. The playback descriptor is built server-side
  from the stored provider/id.
- **Watch parties** store a server timeline `{playing, position, rate,
updatedAt}`. Only the host may control it (`403` for guests). Socket.IO rooms
  `party:{id}` broadcast `party:sync`; `party:ping` returns server time for a
  future clock-offset implementation.
- **Seed** is _Nosferatu_ (1922, public domain) via Internet Archive, with
  licence metadata. No copyrighted stream is proxied or embedded.
- **TMDB/JustWatch attribution** is required when those adapters are enabled;
  the seed page carries a generic attribution line. A commercial deployment must
  review TMDB terms ⚖️.

## Consequences

Easier: adding a provider means adding an adapter/allow-list entry, not changing
the party model. Harder: no TMDB search/trending/people/providers yet; the iframe
player is not yet driven by the party timeline (the UI shows the server state
and host controls, but YouTube/HLS drift correction is deferred). Reviews,
watchlists, diary, episode tracking and party chat are not built.
