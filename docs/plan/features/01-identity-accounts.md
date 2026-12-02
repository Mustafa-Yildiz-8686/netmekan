# Feature 01: Identity and accounts

**Phase:** 2 (core), 2b (passkeys). **Depends on:** Phase 0–1. **Security reference:** `05-security.md` §2–4.

## User stories

- As a visitor, I can register with email, username, password, and birth date, confirm I am 18+, accept the terms and privacy notice, and solve an (almost invisible) bot check.
- As a new user, I receive a verification email (tr/en per my locale) and must verify before posting, messaging or listing.
- As a user, I can log in with email **or** username + password, optionally "remember me".
- As a user, I can reset a forgotten password via email.
- As a user, I can enable TOTP 2FA with an authenticator app and download recovery codes; later add passkeys.
- As a user, I can see and revoke my active sessions; I get an email on new-device login.
- As a user, I can change email (with confirmation on both addresses), password (re-auth), username (limited to once per 30 days, history kept, old name reserved for 30 days).
- As a user, I can export my data and delete my account (30-day grace, cancel by logging in).
- As an admin, I can toggle "invite-only registration" and "registration closed" modes in settings (emergency brake during spam waves).

## Flows

### Registration
1. Form: email, username (live availability check, debounced, rate-limited), password (strength meter), birth date (day/month/year selects), checkboxes: "18 yaşından büyüğüm / I am 18 or older" (implicit by birth date but explicit is clearer), "Kullanım Koşulları'nı okudum ve kabul ediyorum" (link), "Aydınlatma Metni'ni okudum" (acknowledgement, **not consent**: KVKK distinguishes them ⚖️), optional newsletter opt-in (separate, unticked), hidden honeypot, Turnstile token.
2. Server: validate; reject if under 18 (generic message, no account created, log aggregate metric only); check disposable email domains; hash password; create user `status=active`, `email_verified_at=null`, `trust_level=0`; create `user_consents` rows; send verification email (queued); create session; redirect to "check your email" page with resend button (rate-limited).
3. Unverified users can browse and edit their profile, but cannot post, DM, react, vote, or list.

### Login
- Identifier + password → if 2FA enabled: issue a short-lived "mfa pending" session (5 min, limited scope) → TOTP/recovery/passkey → full session (rotated token).
- Throttling as in security doc; after N failures, Turnstile shown.
- "Login with passkey" button (Phase 2b): conditional UI (autofill).

### Password reset
- Request form (email) → always the same response → email with link `/reset-password?token=…` (30 min) → new password form → all sessions revoked → notification email → auto login.

### Account deletion
- Settings → Data → Delete account → re-auth → explanation of what happens (profile removed, content anonymised to "silinmiş kullanıcı / deleted user" or deleted according to policy ⚖️, marketplace listings removed, DMs remain for the other party but show deleted user) → status `pending_deletion` → worker purges after 30 days unless user logs in and cancels.

### Data export (KVKK right of access)
- Request → worker builds ZIP (JSON per domain + media) → email with link (7 days) → requires login + re-auth to download.

## API (examples)

`POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `POST /auth/mfa/verify`, `POST /auth/email/verify`, `POST /auth/email/resend`, `POST /auth/password/forgot`, `POST /auth/password/reset`, `GET /auth/session` (current user + csrf), `GET /me/sessions`, `DELETE /me/sessions/:id`, `DELETE /me/sessions` (others), `POST /me/mfa/totp/setup`, `POST /me/mfa/totp/enable`, `DELETE /me/mfa/totp`, `POST /me/mfa/recovery-codes`, `POST /me/passkeys/register/options`, `POST /me/passkeys/register/verify`, `POST /auth/passkey/options`, `POST /auth/passkey/verify`, `POST /me/email/change`, `POST /me/password/change`, `POST /me/username/change`, `POST /me/export`, `POST /me/delete`, `POST /me/delete/cancel`, `GET /users/check-username?u=`.

## Emails (bilingual templates)

Verify email, welcome (after verify), password reset, password changed, new-device login, email change (to new + old), 2FA enabled/disabled, account deletion scheduled/cancelled/completed, data export ready.

Each email: plain-text alternative, no tracking pixels, `List-Unsubscribe` only on non-transactional, footer with site identity.

## Roles and trust levels (also used everywhere else)

| Trust level | How to reach (initial values, admin-tunable) | Unlocks |
|---|---|---|
| TL0 New | Registered + verified | Post with limits, no links/images in first 3 posts, 5 new DMs/day, no listings |
| TL1 Basic | 1 day + read 20 posts + 3 posts, no sanctions | Links, images, reactions full, polls, chat room creation (private) |
| TL2 Member | 15 days + 30 posts or entries + 10 likes received | Marketplace listings, public chat rooms, events, create debates, AI bots |
| TL3 Regular | 60 days + steady activity + low report rate | Flag weight ×2, can recategorise own threads, wiki edits |
| TL4 Leader | Manually granted | Light moderation tools (hide pending review) |

Roles: `member`, `moderator` (global), `admin`, `owner`; scoped `board_moderator`, `group_owner/mod`, `room_owner/mod`.

## Acceptance criteria (excerpt; E2E tests must cover)

- Registering with an existing email shows a neutral message and sends an "account exists" email instead (no enumeration).
- Under-18 birth date cannot register; no PII stored.
- Verification link works once; expired link shows resend option.
- Session cookie flags are exactly `Secure; HttpOnly; SameSite=Lax; Path=/` with `__Host-` prefix.
- After password reset, other browsers are logged out.
- 2FA: wrong code rejected; recovery code works once; replay of same TOTP code rejected.
- 11th failed login within window shows CAPTCHA; account owner gets an email after lock.
- Every page in the flow passes axe and works with keyboard only.
