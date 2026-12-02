# 00: Vision and scope

## Vision

**netmekan** is a Turkish-first, English-friendly **internet hangout**: one place where adults talk in forums and a sözlük, chat live, debate, read and discuss the news, play games together, watch trailers and films together, trade in a marketplace, learn, meet people, and attend events. It recreates the feeling of the big 2000s–2010s portals (DonanımHaber, Ekşi Sözlük, Newgrounds, phpBB/vBulletin communities) with today's expectations: realtime, mobile-friendly, installable, accessible, secure, private.

It is also a **learning lab**: every standard practice of a professional website (auth, sessions, CSRF, CSP, caching, queues, search, CI/CD, backups, monitoring, analytics, legal compliance) is implemented properly and explained.

## Success criteria

1. **Public launch** at the end of Phase 8 with accounts, profiles, forum, notifications, moderation, admin panel, legal pages, and production operations (HTTPS, backups, monitoring) working.
2. Security baseline: OWASP ASVS 5.0 Level 2 for implemented features; securityheaders.com grade A+; Mozilla Observatory A+; no known high/critical vulnerabilities in dependencies.
3. Quality: Lighthouse ≥ 90 for Performance, Accessibility, Best Practices and SEO on key pages (mobile); WCAG 2.2 AA.
4. Operability: restore-from-backup drill completed successfully; uptime monitoring and error tracking in place; a runbook for each common incident.
5. Learning: a lesson file and quiz for every phase; the owner can explain the architecture diagram end-to-end.

## Audience

- **Adults (18+)**, primarily in Turkey, Turkish-speaking; secondarily English speakers.
- Personas:
  - **Ayşe, 24, university grad student:** student boards, learning hub, debates, events.
  - **Emre, 31, developer and gamer:** tech boards, chess, sözlük, AI bots with his own API key.
  - **Deniz, 27:** cinema catalogue, watch parties with friends, marketplace for second-hand items, dating module.
  - **Moderator Selin:** needs fast queues, good context, audit logs, keyboard shortcuts.
  - **Owner/Admin (you):** needs dashboards, analytics, feature flags, safe operations.
- Anonymous visitors can read public content (SEO matters), but must register to participate.

## Modules in scope

| # | Module | Short description | Roadmap phase |
|---|---|---|---|
| 1 | Identity and accounts | Register, verify email, login, sessions, password reset, 2FA, passkeys, account deletion/export | 2 |
| 2 | Profiles and social graph | Profiles, avatars, follow/block/mute, reputation, badges, trust levels | 3, 6 |
| 3 | Forum (boards) | Categories, boards, threads, posts, reactions, embedded polls, tags, bookmarks, unread | 4 |
| 4 | Notifications and realtime | In-app live notifications, email, web push, preferences | 5, 20 |
| 5 | Moderation and trust | Reports, queues, filters, spam defence, bans, legal takedown flow | 6 |
| 6 | Admin panel, dashboards, analytics | Admin console, user dashboard, metrics, Umami analytics | 6, 7 |
| 7 | Site pages, SEO, PWA, i18n, theming | About, contact, legal pages, sitemap, robots, dark/light, tr/en, themes | 1, 7, 20 |
| 8 | Search and filtering | Global and per-module search with filters | 4, later per module |
| 9 | Chat | Direct messages, group DMs, public chatrooms | 9 |
| 10 | News and newsletter | RSS/Atom aggregation, comments, staff articles, newsletter | 10 |
| 11 | Sözlük and knowledge links | Ekşi-style topics and entries; Wikipedia and Urban Dictionary panels | 11 |
| 12 | Polls and debate hub | Standalone polls; structured debates, argument maps, live debate rooms | 12 |
| 13 | Games | Single-player arcade, leaderboards, achievements; multiplayer chess and more with ratings | 13, 14 |
| 14 | Cinema, video and watch parties | TMDB catalogue, reviews, watchlists, provider-neutral player, watch parties | 15 |
| 15 | AI bots (bring your own key) | User-owned bots in threads, chatrooms and debates | 16 |
| 16 | Marketplace, points and payments | Classifieds, site points and cosmetics shop, sandbox checkout | 17 |
| 17 | Learning hub and student hub | Course directory, mini-courses, quizzes, flashcards; university boards | 18 |
| 18 | Events and calendar; groups | Events, RSVP, reminders, iCal; user-created groups/clubs | 19 |
| 19 | Dating (Tanışma) | Opt-in, safety-first matching module | 21 (after legal review) |

Each module has a detailed spec in `docs/plan/features/`.

## Explicitly out of scope (for now): see backlog in roadmap

- **User video uploads and transcoding.** Parked by owner decision; designed for later.
- **Any unlicensed video source.** The video layer is provider-neutral; content sources are added only when licensed/legal.
- Native mobile apps (the PWA covers mobile).
- Public developer API and webhooks for third parties (internal API is documented with OpenAPI; public access later).
- Voice/video rooms (WebRTC), personal blogs, Q&A-site mode, MySpace-style custom profile pages: backlog.
- Real-money sales. Payments run in **sandbox/test mode** only; site points have no cash value.
- End-to-end encrypted chat (explained in the chat lesson why it is hard; backlog).
- Users under 18.

## Product principles

1. **Safety before features.** Every social feature ships with block, report, rate limit and moderation hooks from day one.
2. **Privacy by default.** Collect the minimum, cookieless analytics, no third-party trackers, no ads.
3. **Read for free, write with an account.** Public content is indexable and fast.
4. **Everything degrades gracefully.** If TMDB, Wikipedia, an AI provider or the realtime server is down, pages still render.
5. **Turkish-first quality.** Correct Turkish casing, sorting, search, dates and tone; English is equally complete.
6. **Feature flags for everything.** Modules can be turned off independently.
7. **Explainable.** Each part should be understandable by reading its lesson.
