# Feature 17: Dating module ("Tanışma")

**Phase:** 21, after a **legal review gate** ⚖️. **Depends on:** 02, 05, 07, 14 (cosmetics not required). **Owner direction (O15):** dating is among the first-wave communities the owner wants.

Dating products carry the highest safety and privacy risks on the site: romance scams, harassment, stalking, non-consensual images, minors, and **special-category personal data** under KVKK Article 6 (data about sexual life/orientation is special category; processing generally requires explicit consent ⚖️). The design is **safety-first and opt-in**.

## Principles
1. **Separate opt-in profile.** Joining the forum does not make you visible in dating. Dating profiles are invisible to logged-out visitors and search engines (`noindex`, not in sitemap, API requires auth + opt-in).
2. **Minimum data, explicit consent.** Gender, interests and orientation-related preferences are optional where possible; consent is collected explicitly and separately, can be withdrawn (deletes dating profile and related data).
3. **Mutual consent to talk.** Messaging only after a mutual match.
4. **No precise location.** City only; no distance numbers from GPS; no "nearby" radar.
5. **Fast exit and strong tools.** Unmatch, block + report in one action, snooze, delete dating profile instantly.

## Features
- **Onboarding:** read dating rules + safety tips → explicit consent screen (separate checkboxes, not bundled) → profile: display name (can differ from username; optional link to main profile, default **off**), age (from verified birth date, shown as number), city, 1–6 photos (processed; first photo must show a face; no nudity), short about, 3 prompts ("En sevdiğim netmekan oyunu…", "Bir pazar günüm…"), looking for (friendship / dating / relationship), gender (optional, free list including "belirtmek istemiyorum"), show me (preferences), age range.
- **Discovery:** card stack (like/pass) and grid view; filters (age range, city, looking for, verified only, shared interests: boards, games, films from watchlist); daily like limit (e.g., 50) to reduce spamming; no "who viewed me" (stalking vector).
- **Match:** mutual like → match → a DM conversation opens (chat module, `kind=dm`, `context_type=dating_match`, `context_id=<match id>`); first message limits (no links/images in first 3 messages from each side; images blurred until tapped).
- **Photo verification (optional):** user takes a selfie matching a random pose (`pose_code`) → moderators compare manually → verified badge; **selfie deleted after review** (store only the outcome). No automated face recognition (avoids biometric processing ⚖️).
- **Safety centre:** tips (meet in public, tell a friend, video call first, never send money), scam patterns, how to report, help lines (Turkey: 112 emergency; KADES app link for women's safety; support organisations), "Share my date" guidance (offline tip, not a feature that shares data).
- **Moderation:** priority queue; dating reports high priority; scam detection heuristics (money/crypto/IBAN keywords, external messaging app push in first messages, copy-pasted openers across many matches); repeat-offender bans extend to whole site.
- **Snooze / hide / delete:** snooze hides profile; delete removes dating profile, likes, matches (conversations closed for both), photos.
- **Teens:** not applicable (18+ site), but reports of suspected minors are escalated and accounts suspended pending verification.

## Data and retention
- Likes/passes deleted after 90 days (only matches persist); dating photos deleted with profile; consent records kept as evidence of lawful processing for the legally required period ⚖️.
- Dating data never used for ads (there are none) or analytics beyond aggregate counts.

## Legal gate before building ⚖️
Before Phase 21 starts, the owner must confirm (with legal advice) the KVKK basis for processing special-category data, the privacy notice text, VERBİS obligations, and whether the site's legal status (individual vs company) is appropriate for operating a dating service. If the gate is not passed, Phase 21 stays in the backlog and the "İlişkiler" forum board remains the dating-adjacent space.

## API (examples)
`POST /dating/profile` (with consent), `PATCH /dating/profile`, `DELETE /dating/profile`, `POST /dating/snooze`, `GET /dating/discover?filters`, `POST /dating/likes` `{toId, kind}`, `GET /dating/matches`, `DELETE /dating/matches/:id` (unmatch), `POST /dating/verification` (selfie upload), admin: `GET /admin/dating/verifications`, `POST /admin/dating/verifications/:id/decide`.

## Acceptance criteria
- A user without an active dating profile gets 404 on all dating endpoints for other users' data.
- Withdrawing dating consent deletes dating profile, photos, likes and matches within one job run (test).
- Messages between unmatched users are impossible via API.
- Blocking from a match blocks site-wide.
- Dating pages carry `noindex, nofollow` and are absent from the sitemap.
