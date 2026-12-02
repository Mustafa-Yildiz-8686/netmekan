# 12: Research notes: comparable sites and what we borrowed

Research done on 2026-12-02 (web searches plus the planner's knowledge). The goal was to find standard features and good patterns, **not** to copy any site's branding, design or content.

## Comparables

| Site / software | What it is known for | Borrowed into netmekan |
|---|---|---|
| **Discourse** | Modern forum software; **trust levels** that grant abilities progressively; likes, bookmarks, badges, keyboard shortcuts, "N new replies" banner, quote-selection, summary/"top replies" mode, chat plugin | Trust levels TL0–TL4 (features/01), badges, shortcuts, live reply banner, selected-text quoting, "best of" thread filter |
| **NodeBB** | Realtime-first forum (WebSockets), API-first | Realtime thread updates, API-first separation (D3) |
| **Flarum** | Lightweight, extension-based | Feature-flag-per-module and small core philosophy |
| **XenForo / vBulletin / phpBB** | Classic board/category tables, postbit with user info, signatures, reputation, "who's online", social groups, alerts | Portal 2005 theme, signatures, online counter, groups, classic board list |
| **DonanımHaber / Technopat** (Turkish tech forums) | Large Turkish boards, alım-satım (buy/sell) sections, strong moderation | Board taxonomy, marketplace with forum roots, Turkish community tone |
| **Ekşi Sözlük** (1999, Sedat Kapanoğlu) | Collaborative "dictionary": başlık/entry, (bkz:), debe, gündem, çaylak system; publishes **transparency reports** | Sözlük module (original implementation), novice queue, debe/gündem, transparency report idea |
| **Reddit** | Communities, voting, karma, flairs, AutoModerator, hot ranking | Trending score with time decay, thread prefixes (flair-like), automated word/spam filters |
| **Hacker News** | Simple ranking formula `points / (age+2)^gravity` | Hot score formula |
| **Stack Overflow** | Reputation, accepted answers, privileges by reputation | `qa` boards, accepted answers, privilege-by-trust |
| **Something Awful** | Paid account upgrades, probation, famously strict moderation | Enforcement ladder with probation-like mute; cosmetics (via points, not money) |
| **Newgrounds / Kongregate** | Web game portals: ratings, high scores, badges/achievements, user-submitted games | Games portal, leaderboards, achievements, daily challenge |
| **Lichess** (open source, AGPL) | Free chess, Glicko-2-style instant rating updates, lobbies, arena/swiss tournaments, spectating | Chess design, Glicko-2, arena + swiss tournaments, seeks/lobby |
| **Drawing & guessing games** (genre) | Turn-based drawing with chat guesses | Çiz-Bil game |
| **Letterboxd / IMDb** | Diary, ratings, reviews, lists, watchlists | Cinema community features |
| **Teleparty-style watch parties** (genre) | Synced playback + chat | Watch party sync protocol |
| **Kialo** | Pro/con argument trees with impact voting | Argument maps |
| **Intelligence Squared debates** | Pre/post audience vote, winner = biggest shift | Debate scoring |
| **Discord** | Channels, roles, presence, slow mode, bots | Chatrooms, slow mode, room roles, bots in rooms |
| **mIRC / Habbo / old chatrooms** | Room directories, /commands, nostalgia | Room directory, `/me` and mod commands, shoutbox |
| **MySpace / SpaceHey** | Profile customisation, top friends, nostalgia | Backlog (custom profiles); cosmetics + themes now |
| **Neopets / Habbo** | Virtual economies, cosmetics | Points + cosmetic shop (double-entry ledger) |
| **Duolingo / Anki** | Streaks, XP; spaced repetition | Streaks in games/learning, SM-2 flashcards |
| **Meetup** | Events, RSVP, groups | Events + groups |
| **sahibinden / letgo-style classifieds** | Categories, filters, city, messaging, safety tips | Marketplace design + safety centre |
| **Tinder / Bumble** | Photo verification, block/report, safety centre, snooze, unmatch, explicit-image blurring | Dating safety features (features/17) |

## Market observations relevant to decisions

- **Forum software landscape 2026:** Discourse leads in features (and trust levels); Flarum lightest; NodeBB realtime-first. Building our own is justified here by the learning goal and the breadth of modules beyond forums.
- **MinIO Community Edition** went into maintenance mode (Dec 2025), then unmaintained and archived in 2026, with no official CE images → we chose **SeaweedFS**/managed S3 (D12).
- **Next.js** had several security releases in 2026, including critical issues involving Cache Components and Server Actions → pin latest patch, disable Server Actions (D3), keep Renovate active.
- **Auth libraries:** Better Auth is very active (1.5 in Feb 2026, 1.7.x by Oct 2026); Auth.js v5 still in beta for years. We build auth in-house for learning, with vetted primitives (D6). Better Auth is a valid fallback if in-house auth proves too costly.
- **Prisma 7** removed the Rust engine; Drizzle remains a strong alternative. We chose Prisma for readability for a beginner (D7).
- **Umami v3** is PostgreSQL-only, MIT licensed, cookieless → fits our stack (D19).
- **Hetzner** raised cloud prices in June 2026 (CX23 ≈ €5.49, CAX11 ≈ €5.99 per month excluding IPv4; CX22 name retired; some plans have intermittent availability) → budget €10–15 for 8 GB class.
- **Turkey 2026 law changes:** 5651 amended by Law 7578 (published 1 May 2026; under-15 ban effective 1 Nov 2026; implementing regulation 10 Oct 2026) → 18+ policy and age-verification hook.
- **TMDB:** free for non-commercial use with attribution and disclaimer; JustWatch credit for provider data.
- **Urban Dictionary:** only an unofficial undocumented endpoint exists → feature-flagged, cached, safe-rendered.
- **Wikimedia:** API rate limits being deployed through 2026; a policy-compliant User-Agent is required.
- **Stripe in Turkey:** sources conflict on availability; **iyzico** is the common local gateway with sandbox → support both via adapters plus a built-in FakePay.

## Sources (from planning searches)

- Discourse vs Flarum vs NodeBB 2026: https://blog.elest.io/discourse-vs-flarum-vs-nodebb-which-self-hosted-forum-platform-in-2026/ ; https://dev.to/selfhostingsh/discourse-vs-flarum-5dda
- Newgrounds: https://en.wikipedia.org/wiki/Newgrounds ; Something Awful: https://en.wikipedia.org/wiki/Something_Awful ; Ekşi Sözlük: https://en.wikipedia.org/wiki/Ek%C5%9Fi_S%C3%B6zl%C3%BCk ; Lichess: https://en.wikipedia.com/wiki/Lichess
- Next.js security releases 2026: https://nextjs.org/blog/nextjs-security-update-october-14-2026 ; https://nextjs.org/blog/september-2026-security-release ; https://no7software.co.uk/blog/nextjs-rce-vulnerability
- Better Auth: https://better-auth.com/blog/1-5 ; https://better-auth.com/changelog
- Prisma vs Drizzle: https://www.prisma.io/docs/orm/v7/more/comparisons/prisma-and-drizzle ; https://encore.dev/articles/drizzle-vs-prisma
- MinIO status: https://itsfoss.com/news/minio-moves-away-from-open-source/ ; https://www.infoq.com/news/2025/12/minio-s3-api-alternatives ; https://glukhov.org/data-infrastructure/object-storage/minio-dead/
- Umami v3: https://docs.umami.is/docs/install ; https://github.com/umami-software/umami/releases/tag/v3.0.0
- Hetzner pricing 2026: https://trackvps.com/hetzner-price-increase ; https://vpsdex.com/en/activity/hetzner-cloud-pricing-2026/
- TMDB terms: https://themoviedb.org/api-terms-of-use ; https://developer.themoviedb.org/docs/faq ; JustWatch: https://apis.justwatch.com/docs/widget/terms_and_conditions
- YouTube API RMF: https://developers.google.com/youtube/terms/required-minimum-functionality
- Wikimedia access policy: https://www.mediawiki.org/wiki/Wikimedia_APIs/Access_policy
- Urban Dictionary unofficial endpoint (community libraries): https://github.com/kashyap010/unofficial-urban-dictionary-api
- Socket.IO Redis adapter: https://socket.io/docs/v4/redis-adapter/ ; NestJS adapters: https://docs.nestjs.com/websockets/adapter
- Node.js release schedule: https://endoflife.date/nodejs
- Turkish law (5651 / 7578 / 15-age rule): https://www.mondaq.com/turkey/social-media/1788824/ ; https://www.elci.av.tr/makale/15-yas-alti-sosyal-medya-yasagi-e-devlet-yas-dogrulama-1-kasim-2026-217 ; https://gun.av.tr/media/rm3ic2qs/5651-degisiklikleri-tr.pdf
- Traffic log retention discussion: https://www.kazimceylan.av.tr/hts-kayitlari-kac-yil-saklanir
- İYS / ETK: https://bilalalyar.av.tr/verbis-kaydi-ve-ticari-elektronik-ileti-uyum-rehberi-2026/
- Stripe/iyzico in Turkey: https://dev.to/mahmut_gndzalp_c736ac4b/turkish-e-commerce-why-local-pos-integration-beats-stripe-most-of-the-time-e60 ; https://www.cs-cart.com/blog/iyzico-vs-paytr/
- Dating safety: https://safety.bumble.com/ ; https://policies.tinder.com/community-resources/safety-features

Several of these are secondary sources (blogs, law-firm articles). The implementer must re-verify versions and the legal team must verify law texts against primary sources.
