# 04: Data model

This is the **logical** model. The Prisma schema in `packages/db/prisma/schema.prisma` is the physical truth; keep this file in sync when it changes. Tables are introduced in the phase that needs them; do not create all tables in Phase 0.

## Conventions

- **Primary keys:** `id uuid` (UUIDv7, generated in app). Public short IDs where URLs need them: `public_id text unique` (8–10 chars, base36, random).
- **Timestamps:** `created_at timestamptz default now()`, `updated_at timestamptz`. Soft delete: `deleted_at timestamptz null` where moderation needs history.
- **Naming:** `snake_case` tables (plural) and columns; Prisma models in PascalCase mapped with `@@map`.
- **Text:** `citext` for case-insensitive unique values (email, username); usernames additionally normalised with Turkish-aware lowercasing (`İ→i`, `I→ı`) into `username_normalized`.
- **Enums:** PostgreSQL enums for stable sets (role, status); lookup tables for admin-editable sets.
- **Money/points:** `bigint` minor units.
- **Foreign keys:** always declared; `ON DELETE` chosen deliberately (`RESTRICT` default; `CASCADE` only for pure children like `post_reactions`).
- **Indexes:** every FK; every column used in `WHERE`/`ORDER BY` of hot queries; partial indexes for `deleted_at IS NULL`; GIN for `tsvector` and trigram.
- **Content rendering:** content tables store `body_md` (source) and `body_html` (sanitised, rendered) + `render_version int` so a renderer upgrade can re-render lazily.
- **Search:** `search_vector tsvector` generated column (weighted: title A, body B) with GIN index, using `turkish` or `english` config per row `lang`.
- **Auditing:** important changes write `audit_log` rows (actor, action, target, diff, ip_hash, at).

## 1. Identity and access

| Table | Key columns | Notes |
|---|---|---|
| `users` | id, public_id, email (citext unique), email_verified_at, username (citext unique), username_normalized, display_name, password_hash (null if passkey-only), birth_date (date), locale, timezone, theme, role_id, status (`active`,`suspended`,`banned`,`deleted`,`pending_deletion`), must_change_password bool, deletion_requested_at, trust_level (0–4), reputation int, is_bot bool, bot_owner_id, last_seen_at, terms_version_accepted, privacy_version_accepted, created_at | Birth date kept to prove 18+; consider storing only `is_adult_confirmed_at` + year (decide with legal, ⚖️). `must_change_password` is set for the seeded owner. |
| `sessions` | id, user_id, token_hash (sha256, unique), created_at, last_used_at, expires_at, idle_expires_at, idle_seconds, ip_hash, user_agent_summary, revoked_at, mfa_verified bool | Token never stored raw; `idle_seconds` lets sliding expiry know the policy without a second lookup. |
| `auth_tokens` | id, user_id, type (`email_verify`,`password_reset`,`email_change`,`magic_login`), token_hash, expires_at, used_at, meta jsonb | Single-use. |
| `mfa_totp` | user_id PK, secret_encrypted, enabled_at, last_used_step | Prevent TOTP replay with last step. |
| `mfa_recovery_codes` | id, user_id, code_hash, used_at | 10 codes. |
| `webauthn_credentials` | id, user_id, credential_id (bytea unique), public_key, counter, transports, name, created_at, last_used_at | Passkeys. |
| `oauth_accounts` (backlog) | provider, provider_user_id, user_id | Google/GitHub login later. |
| `roles` | id, key (`member`,`moderator`,`admin`,`owner`), name | |
| `permissions` | key (`post:create`, `user:ban`…) | Seeded from code; Phase 2 adds `session:read/revoke`, `user:*`, `admin:access`. |
| `role_permissions` | role_id, permission_key | Composite primary key; cached in Valkey by `PolicyService`. |
| `scoped_roles` | user_id, scope_type (`board`,`group`,`room`), scope_id, role (`moderator`,`owner`) | Board moderators etc. |
| `login_attempts` | id, user_id null, identifier_hash, ip_hash, success, reason, at | Brute-force detection, security page "recent activity". |
| `user_consents` | user_id, kind (`terms`,`privacy`,`newsletter`,`dating_special_data`), version, granted_at, withdrawn_at, ip_hash | KVKK evidence. |
| `invites` | code_hash, created_by, max_uses, uses, expires_at | Optional invite mode. |

## 2. Profiles and social

| Table | Key columns |
|---|---|
| `profiles` | Phase 3 keeps profile fields on `users` (bio, pronouns, location, website, links jsonb, signature, privacy flags, `dm_policy`, `avatar_media_id`, `banner_media_id`) instead of a 1:1 table. A separate table can come with profile themes. |
| `follows` | follower_id, following_id, notify bool, created_at (PK follower+following) | Asymmetric; block deletes follows in both directions. |
| `blocks` | blocker_id, blocked_id, created_at (PK both) | Silent; blocked viewer gets a 404 on the profile. |
| `mutes` | muter_id, muted_id, until nullable, created_at (PK both) | Expiry optional. |
| `user_settings` | user_id PK, privacy jsonb (who can DM, show online, show in search), notification prefs jsonb, content prefs (hide sensitive, language filters) |
| `badges` | id, key, name_tr, name_en, description_tr/en, icon, tier, is_hidden |
| `user_badges` | user_id, badge_id, granted_at, granted_by (null = automatic), reason |
| `reputation_events` | id, user_id, delta, reason (`post_liked`,`answer_accepted`,`warning`…), source_type, source_id, created_at | Reputation = sum, cached on users. |
| `username_history` | id, user_id, username, username_normalized (unique), reserved_until, changed_at | Old names are reserved for 30 days; one row per normalised name is reused if a name returns to the pool. |

## 3. Media

| Table | Key columns |
|---|---|
| `media` | id, owner_id, purpose (`avatar`,`banner`,`post`,`message`,`verification`), status (`pending`,`processing`,`ready`,`failed`), base_key, mime_type, size_bytes, width, height, sha256, perceptual_hash, alt_text, variants jsonb, error, is_public, created_at, deleted_at | Phase 3: temp upload in private bucket, WebP variants in public bucket; orphan cleanup after 24 h. |
| `media_attachments` | media_id, target_type, target_id |

## 4. Forum

| Table | Key columns |
|---|---|
| `categories` | id, slug, name_tr/en, description_tr/en, position |
| `boards` | id, category_id, slug, name_tr/en, description_tr/en, type (`discussion`,`qa`,`debate`,`news`,`announcement`), rules_md, position, is_archived, thread_count, post_count, last_post_at | Phase 4; visibility/min-trust/prefixes are later additions. |
| `threads` | id, public_id, board_id, author_id, title, excerpt, status (`open`,`locked`,`archived`), is_pinned, is_featured, is_held, reply_count, post_count, view_count, last_post_at, last_post_id, created_at, updated_at, deleted_at, search_vector (generated) | First post lives in `posts`. |
| `posts` | id, public_id, thread_id, author_id, post_number, body_md, body_html, plain_text, reply_to_post_id, reaction_count, is_held, created_at, updated_at, edited_at, deleted_at, deleted_by_id, search_vector (generated) | Unique `(thread_id, post_number)`. |
| `post_revisions` | id, post_id, editor_id, body_md/body_html/plain_text, edited_at | Created for edits after 5 minutes. |
| `reactions` | user_id, target_type (`post`,`thread`), target_id, kind (`like`,`thanks`,`funny`,`informative`,`disagree`), created_at; PK (user,target_type,target_id) | One reaction kind per user/target; count on posts. |
| `tags`, `thread_tags` | tag id/slug/name/usage_count, thread_id | New tags TL2+. |
| `bookmarks` | user_id, target_type, target_id, created_at; PK all three |
| `subscriptions` | user_id, thread_id, level (`watching`,`tracking`,`normal`,`muted`), created_at; PK (user,thread) |
| `read_states` | user_id, thread_id, last_read_post_number, updated_at | Unread tracking. |
| `drafts` | id, user_id, board_id?, thread_id?, title, body_md, updated_at | Schema ready; autosave UI later. |

## 5. Polls

`polls` (id, thread_id unique, question, is_multiple, is_anonymous, closes_at, created_at), `poll_options` (id, poll_id, label, position, vote_count), `poll_votes` (poll_id, option_id, user_id, created_at; PK all three). Phase 4 uses thread-attached polls; ranked polls and other contexts are later.

## 6. Notifications

`notifications` (id, user_id, type (`reply`,`quote`,`mention`,`reaction`,`follow`,`watched_thread`,`watched_board`,`mod`,`system`), actor_id, target_type, target_id, data jsonb, group_key, read_at, created_at; index (user_id, read_at, created_at desc)), `notification_preferences` (user_id, type, in_app, email, push; PK user+type), `notification_deliveries` (notification_id, channel `email|push`, status, sent_at), `push_subscriptions` (id, user_id, endpoint, p256dh, auth, user_agent, created_at). Phase 5 implements notifications and preferences; email/push delivery and grouping come later.

## 7. Moderation and admin

| Table | Key columns |
|---|---|
| `reports` | id, reporter_id, target_type, target_id, reason (`spam`,`harassment`,`hate`,`sexual`,`violence`,`illegal`,`personal_data`,`copyright`,`impersonation`,`scam`,`other`), details, status (`open`,`triaged`,`actioned`,`dismissed`), assignee_id, resolution, created_at, resolved_at; unique reporter+target | Idempotent per reporter. |
| `sanctions` | id, user_id, type (`note`,`warning`,`mute`,`suspension`,`ban`), reason, rule, points, starts_at, ends_at, created_by_id, revoked_at, revoked_by_id, created_at | Phase 6; suspension/ban also updates `users.status` and revokes sessions. |
| `word_filters` | id, pattern, action (`block`,`flag`,`replace`), scope (`global`,`board`), board_id, replacement, created_by_id | Normalised matching. |
| `legal_requests` | id, requester_name/email, organization, url, claim, details, status (`open`,`in_review`,`actioned`,`refused`), deadline, resolution, created_at, resolved_at | ⚖️ Evidence; policy/legal review. |
| `reputation_events` | id, user_id, delta, reason, source_type, source_id, created_at | Ledger; `users.reputation` is the cached total. |
| `badges` | id, key, name_tr/en, description, tier (`bronze`,`silver`,`gold`) | Seeded definitions. |
| `user_badges` | user_id, badge_id, granted_at, granted_by_id, reason | PK user+badge. |
| `email_domain_blocks` | domain (PK), reason | Phase 2 seeds common disposable providers. |
| `audit_log` | id, actor_id, actor_type, action, target_type, target_id, before jsonb, after jsonb, ip_hash, request_id, created_at | Append-only (no UPDATE/DELETE grants for app role). |
| `feature_flags` | key, enabled, rollout jsonb (roles, percentage, user list), updated_by, updated_at | Forum enforcement in Phase 6. |
| `site_settings` | key, value jsonb |
| `announcements` | id, body_md, level, starts_at, ends_at, audience | Later |
| `static_pages` | slug, lang, title, body_md, body_html, version, published_at | About, rules, legal texts (versioned). Later |
| `contact_messages` | id, name, email, subject, body, category, status, created_at, ip_hash | Contact is email-only in Phase 2; DB inbox later. |

## 8. Outbox and jobs

`outbox_events` (id, type, aggregate_type, aggregate_id, payload jsonb, created_at, published_at null, attempts). Index on `published_at IS NULL`.

## 9. Chat

`conversations` (id, kind `dm|group|room`, title, slug (rooms), topic, owner_id, is_public, slow_mode_seconds, min_trust_to_speak, allow_bots, context_type null (`listing`,`dating_match`,`party`,`debate`), context_id null, created_at, last_message_at), `conversation_members` (conversation_id, user_id, role `owner|mod|member`, joined_at, last_read_message_id, muted_until, notifications), `messages` (id, conversation_id, author_id, client_msg_id, body_md, body_html, reply_to_id, edited_at, deleted_at, is_bot, created_at; index (conversation_id, id desc)), `message_attachments`.

## 10. News and newsletter

`feed_sources` (id, name, url, site_url, lang, category, is_active, fetch_interval_min, etag, last_modified, last_fetched_at, error_count, last_error), `news_items` (id, public_id, source_id, guid_hash unique, url, title, summary (≤ 500 chars, plain text), image_url, published_at, lang, category, comment_count, score, search_vector), `news_comments` → reuse generic `comments` table (`comments`: id, target_type, target_id, author_id, parent_id, body_md, body_html, depth, deleted_at…), `articles` (staff-written: id, slug, author_id, title, lang, body_md/html, cover_media_id, status, published_at), `newsletter_subscribers` (id, email, user_id null, lang, status `pending|confirmed|unsubscribed`, confirm_token_hash, confirmed_at, unsubscribed_at, consent_ip_hash), `newsletter_issues` (id, subject, body, status, scheduled_at, sent_count), `newsletter_sends` (issue_id, subscriber_id, status, sent_at).

## 11. Sözlük and knowledge

`sozluk_topics` (id, public_id, title, title_normalized unique, slug, lang, entry_count, last_entry_at, is_locked, search_vector), `sozluk_entries` (id, public_id, topic_id, author_id, body_md, body_html, favorites_count, score, status (`published`,`novice_pending`,`deleted`), edited_at, search_vector), `sozluk_favorites` (entry_id, user_id), `sozluk_daily_best` (date, entry_id, rank), `knowledge_cache` (source `wikipedia|urban`, lang, term_normalized, payload jsonb, fetched_at, expires_at).

## 12. Debate

`debates` (id, public_id, motion, description_md, format `oxford|lincoln_douglas|freeform|async_rounds`, status `scheduled|live|voting|closed`, pro_user_id, con_user_id, moderator_id, judge_bot_id null, rounds int, round_seconds, starts_at, pre_vote_open, created_by), `debate_rounds` (debate_id, number, side, author_id, body_md/html, submitted_at), `debate_votes` (debate_id, user_id, phase `pre|post`, choice `pro|con|undecided`), `arguments` (argument map: id, debate_id or thread_id, parent_id, stance `pro|con`, author_id, body, score), `argument_votes`.

## 13. Games

`games` (key, name_tr/en, kind `single|multi`, is_active, config jsonb), `game_scores` (id, game_key, user_id, score, duration_ms, seed, replay jsonb null, verified bool, created_at; index (game_key, score desc)), `achievements` (key, game_key null, name_tr/en, description, points, icon), `user_achievements`, `matches` (id, public_id, game_key, status `waiting|active|finished|aborted`, mode `casual|rated`, time_control, state jsonb, moves jsonb (PGN for chess), result, winner_id, started_at, ended_at), `match_players` (match_id, user_id, seat, rating_before, rating_after), `ratings` (user_id, game_key, rating, rd, volatility, games_played, updated_at), `tournaments` (id, game_key, format `swiss|arena|round_robin`, starts_at, status, settings), `tournament_entries`, `daily_challenges` (date, game_key, seed).

## 14. Cinema and video

`titles` (id, tmdb_id, kind `movie|tv`, title_tr, title_en, original_title, year, poster_path, backdrop_path, overview_tr/en, genres, runtime, data jsonb, refreshed_at), `seasons`, `episodes` (lazily cached), `title_reviews` (id, title_id, user_id, rating 1–10, body_md/html, contains_spoilers, watched_on, created_at), `watchlist_items` (user_id, title_id, status `want|watching|watched|dropped`, added_at), `user_lists` (id, user_id, name, description, is_public), `user_list_items`, `video_sources` (id, title_id null, episode_id null, provider (`youtube`,`hls`,`dash`,`embed`,`archive_org`,`licensed:<name>`), external_id/url, drm jsonb null, kind `trailer|full|clip`, lang, subtitles jsonb, region_allow, added_by, status), `video_progress` (user_id, video_source_id, position_seconds, duration_seconds, completed, updated_at), `watch_parties` (id, public_id, host_id, video_source_id, title_id null, state `scheduled|live|ended`, is_public, starts_at, playback jsonb (position, paused, updated_at), chat_conversation_id).

## 15. AI bots

`ai_credentials` (id, user_id, provider `anthropic|openai_compatible`, base_url null, label, key_ciphertext, key_iv, key_tag, data_key_encrypted, key_last4, status `valid|invalid|revoked`, monthly_budget_tokens, used_tokens_this_month, created_at, last_validated_at), `ai_bots` (id, bot_user_id, owner_id, credential_id, name, handle, persona_md, system_prompt, model, temperature, max_output_tokens, allowed_scopes jsonb (boards/rooms), reply_policy `mention_only`, is_active, cooldown_seconds), `ai_bot_runs` (id, bot_id, trigger_type, trigger_id, status, input_tokens, output_tokens, latency_ms, error, created_at).

## 16. Marketplace, economy, payments

| Table | Key columns |
|---|---|
| `listings` | id, public_id, seller_id, category_id, kind (`sell`,`buy`,`trade`,`free`,`service`), title, body_md/html, price_minor bigint null, currency (`TRY`), condition, city, district null, status (`draft`,`active`,`reserved`,`sold`,`expired`,`removed`), expires_at, view_count, search_vector |
| `listing_categories` | id, parent_id, slug, name_tr/en, is_restricted |
| `listing_media`, `listing_favorites` | |
| `seller_ratings` | id, listing_id, rater_id, seller_id, stars, comment, created_at (only after a confirmed deal) |
| `ledger_accounts` | id, owner_type (`user`,`system`), owner_id, kind (`points`), currency (`PTS`) |
| `ledger_entries` | id, transaction_id, account_id, amount bigint (+/-), created_at | Sum per transaction = 0. |
| `ledger_transactions` | id, kind (`earn_post`,`earn_achievement`,`purchase_cosmetic`,`admin_grant`,`refund`, `topup_sandbox`), reference_type, reference_id, idempotency_key unique, created_at |
| `shop_items` | id, kind (`avatar_frame`,`username_color`,`badge`,`theme`,`title`), name_tr/en, price_points, is_active |
| `user_inventory` | user_id, item_id, acquired_at, equipped |
| `orders` | id, user_id, provider, status (`pending`,`paid`,`failed`,`refunded`), amount_minor, currency, product (`supporter_sandbox`,`points_pack_sandbox`), provider_ref, idempotency_key, created_at |
| `payment_events` | id, provider, event_id unique, type, payload jsonb, received_at, processed_at | Webhook dedupe. |

## 17. Learning and student hub

`courses` (id, slug, kind `external|internal`, title, lang, provider_name, url null, level, topics, description_md, author_id null, is_published, rating_avg), `course_reviews`, `lessons` (id, course_id, position, title, body_md/html, est_minutes), `quizzes` (id, lesson_id null, title), `quiz_questions` (id, quiz_id, kind `single|multi|text`, prompt, options jsonb, answer jsonb, explanation), `quiz_attempts`, `enrollments` (user_id, course_id, progress jsonb, completed_at), `flashcard_decks` (id, owner_id, title, is_public), `flashcards` (id, deck_id, front, back), `flashcard_reviews` (card_id, user_id, ease, interval_days, due_at; SM-2), `universities` (id, name, city), `departments`, `user_education` (user_id, university_id, department_id, start_year, visibility).

## 18. Events and groups

`events` (id, public_id, organizer_id, group_id null, board_id null, title, description_md/html, kind `online|in_person|hybrid`, location_text, city, online_url (visible to RSVP'd), starts_at, ends_at, timezone, rrule null, capacity, visibility, status), `event_rsvps` (event_id, user_id, status `going|maybe|not_going|waitlist`, created_at), `event_reminders`. `groups` (id, slug, name, description, visibility `public|private|secret`, join_policy `open|request|invite`, owner_id, member_count, avatar_media_id), `group_members` (group_id, user_id, role, status), `group_boards` (link to boards with scope), `group_join_requests`.

## 19. Dating (Phase 21; special-category data ⚖️)

`dating_profiles` (user_id PK, is_active, display_name, about, photos (media ids, max 6, at least 1 verified-face optional), city, age_visible, gender, interested_in (special data under KVKK → explicit consent stored in `user_consents`), looking_for `friendship|dating|relationship`, age_min, age_max, prompts jsonb, verification_status `none|pending|verified|rejected`, snoozed_until, last_active_at), `dating_likes` (from_id, to_id, kind `like|pass|superlike`, created_at), `dating_matches` (id, user_a, user_b, created_at, unmatched_at, unmatched_by, conversation_id), `dating_verifications` (id, user_id, selfie_media_id (deleted after review), pose_code, status, reviewer_id, reviewed_at).

## 20. Analytics (internal)

`daily_metrics` (date, key, value) computed by worker: DAU/WAU/MAU, signups, posts, messages, reports, retention cohorts. Raw visitor analytics live in **Umami's own database**, not ours.
