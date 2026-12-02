# Feature 05: Moderation, trust and safety

**Phase:** 6 (must be complete before public launch). **Depends on:** 01–04.

A public site with forums, chat, a marketplace and politics boards **will** attract spam, harassment and illegal content. Moderation is a first-class product, not an afterthought.

## Policies (content written in Phase 6/7, legal review ⚖️)

- **Community rules** (`/rules`): respect, no harassment/hate speech, no doxxing/personal data, no illegal content, no spam/self-promotion beyond allowed places, no explicit sexual content (site is 18+ but not an adult site), politics-board specific rules (no insults, sources for claims, no calls to violence), marketplace prohibited items list, AI-bot rules, impersonation forbidden.
- **Enforcement ladder:** note → warning (points) → temporary mute (24 h) → suspension (3/7/30 days) → permanent ban. Warning points expire after 90 days. Severe violations skip steps.
- **Transparency:** user sees why content was removed and which rule; can **appeal** once per action; public moderation log (anonymised summary counts) optional later; annual transparency report (inspired by Ekşi Sözlük's transparency reports).

## Reporting

- "Report" on every user-generated object (post, entry, comment, message, profile, listing, review, event, bot, dating profile).
- Reason picker (spam, harassment, hate, sexual content, violence/self-harm, illegal, personal data, copyright, impersonation, scam/fraud, other) + optional details.
- Rate limited; reporter reputation (accuracy) weights priority; false-report abuse can be sanctioned.
- Reporter gets an outcome notification.
- Self-harm reports surface help resources (Turkey: 112; links to support organisations) and escalate priority.

## Moderation queue (admin/moderator UI)

- Unified queue with tabs: Reports, Held content (spam filter / TL0 links / word filter flags), Appeals, Legal requests, New users (first posts), Marketplace listings pending, Dating verifications (Phase 21).
- Each item shows: content (rendered + source), context (surrounding posts), author card (TL, age of account, sanctions history, other accounts sharing IP-hash or device signals), report count/reasons, quick actions with keyboard shortcuts (approve `a`, delete `d`, warn `w`, suspend `s`, dismiss `x`), canned reasons (bilingual).
- Claiming items to avoid double work; SLA timers (e.g., illegal content < 24 h, which also matters for Law 5651 takedowns ⚖️).
- Bulk actions: delete all content of a spammer and ban (one click, with confirm).

## Automated defences

- **Word filters:** block / flag / replace; per scope (global, board); Turkish-aware (suffix variants, leetspeak normalisation `@→a`, `3→e`, `ı/i` folding).
- **Spam scoring:** link count, new domain, duplicate text hash across accounts, posting speed, account age, TL0, disposable email domain, Turnstile score; above threshold → hold.
- **Duplicate image hashes:** banned media perceptual hashes.
- **New-user guardrails** via trust levels (feature 01).
- **Rate limits** everywhere (security doc).
- **Optional AI-assisted flagging:** not selected by owner as a feature (no site-paid AI); keep an interface `ModerationClassifier` with a no-op default so it can be added later.

## Sanctions implementation

- `user_sanctions` checked by `PolicyService` on every write.
- Mute = cannot post/react/DM, can read. Suspension = cannot log in (sees reason + end date). Ban = permanent; optionally email-domain/IP-hash flagged for new-account review.
- **Shadow limit** (soft): content visible only to author + mods; used sparingly for spam bots; documented ethically in lesson.
- Sanction notifications (email + in-app) with rule, reason, duration, appeal link.

## Legal requests (Law 5651, KVKK) ⚖️

- `legal_requests` workflow: intake via `/legal/5651` contact form and email; fields: requester identity, URLs, claimed right, documents; deadline timers; actions (remove, geo-restrict not applicable, refuse with reason); evidence retention; export for authorities.
- Court/BTK orders: priority handling, actioned per legal advice.
- Contact information required on site for content/hosting provider identification (see legal doc).

## Moderator roles and safety

- Global moderators, board moderators, room moderators, group moderators with scoped permissions.
- All mod actions in `audit_log`; admins can review mod activity; mods cannot moderate their own content disputes.
- Moderator wellbeing: blur images in report queue by default; limit exposure.

## Acceptance criteria

- Reporting the same content twice by the same user is idempotent.
- A suspended user's existing sessions are rejected immediately (session check includes sanction).
- Deleting a spammer's content in bulk removes posts, entries, listings and messages and recalculates counters.
- All moderation actions appear in the audit log with actor, target, reason.
- Word filter catches `s.a.l.a.k`-style evasions in tests (simple normalisation).
