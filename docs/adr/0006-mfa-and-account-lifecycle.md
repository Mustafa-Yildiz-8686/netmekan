# 0006: Second factors, account lifecycle and abuse controls

Status: accepted
Date: 2026-12-02

## Context

Phase 2 adds the security features that turn a login form into an account
system people can trust: TOTP second factors, recovery codes, email/username
changes, data export, deletion with a grace period, new-device notifications,
breached-password checks and a working contact form. The plan fixes the broad
requirements in `features/01`, `05-security.md` and `07-roadmap.md`; this ADR
records the implementation choices and the few deliberate simplifications.

## Options considered

1. **TOTP library.** `otplib` (RFC 6238, actively maintained, functional API)
   versus hand-rolled HMAC. Hand-rolling was rejected: TOTP has subtle rules for
   time steps, drift and replay. `otplib` v13 ships ESM types and a QR helper.
2. **Storing the TOTP seed.** Plaintext in PostgreSQL, hashed (impossible to
   verify), or encrypted with a key outside the database. We chose AES-256-GCM
   envelope encryption with a 32-byte master key from the environment. A DB leak
   alone cannot mint codes.
3. **Pending 2FA session.** A short-lived separate token table, or a normal
   session row with `mfa_verified = false`. We reused the session table: the
   guard refuses every route except `@MfaPendingAllowed` ones, and a successful
   code rotates the token (fixation defence).
4. **Data export.** Synchronous JSON attachment versus a worker-generated ZIP
   stored in object storage. The full ZIP with media belongs to Phase 3, so
   Phase 2 sends a JSON snapshot as an email attachment after re-authentication.
   It is rate-limited to three per day.
5. **Deletion.** Hard delete immediately, or mark `pending_deletion`, revoke
   sessions and purge after 30 days. We chose the grace period because the plan
   requires it and accidental deletions are expensive. Signing in cancels it.
   The worker anonymises identity fields after the grace period; posts do not
   exist yet, so content anonymisation is revisited in Phase 4.
6. **Breached passwords.** A local top-100k list versus the HIBP Pwned Passwords
   range API. We implemented HIBP k-anonymity behind `HIBP_ENABLED` (default
   off) and fail open when the API is unreachable, so an outage cannot block
   registration. The local list remains a possible offline fallback.
7. **Contact form.** Storing messages in a new table versus emailing the site
   inbox. Phase 2 emails the configured `CONTACT_INBOX` with `Reply-To`; a
   database inbox and admin UI arrive with Phase 6.
8. **Owner seed.** The seeded owner receives `must_change_password = true`.
   The guard blocks every route except session/logout/security while the flag is
   set. Forced 2FA enrolment for admins is deferred until the admin panel exists;
   the seed prints the instruction.

## Decision

- **TOTP:** 30-second period, 6 digits, ±30 seconds tolerance, replay rejected
  with `last_used_step`; 10 recovery codes generated once, shown once, stored as
  SHA-256 hashes, single use. Enabling/disabling sends an email notification.
- **Recovery codes** are accepted in the same `auth/mfa/verify` endpoint as TOTP
  codes; malformed input is treated as a failed TOTP attempt rather than a 500.
- **Sessions:** a 2FA-enabled login creates `mfa_verified = false`; `GET
/auth/session` returns `{ user: null, mfaRequired: true }`; the web shows the
  code form. Verification rotates the session token.
- **Forced password change:** `must_change_password` on the user and
  `@PasswordChangePendingAllowed()` on the handful of routes needed to complete
  the change. Other routes return `auth.password_change_required` (403).
- **Email change:** confirmation token (1 h, hashed) sent to the new address plus
  a notice to the old one; confirmation updates the address, marks it verified,
  revokes all sessions and emails the old address. Username changes are limited
  to one per 30 days; the old name is reserved for 30 days in
  `username_history`, and the availability endpoint respects the reservation.
- **New-device email:** login compares the user-agent summary with previous
  sessions. A first sighting sends a notification after the full factor is
  complete (after TOTP when enabled).
- **Export:** password re-authentication, 3/day, JSON attachment containing
  profile, sessions and consents. Media is added in Phase 3.
- **Deletion:** password + literal `DELETE`; status `pending_deletion`, sessions
  revoked, notification email. Login within 30 days restores `active`. A
  repeatable BullMQ scheduler (`purge-deletions`, every 6 h) anonymises accounts
  whose grace period elapsed.
- **HIBP:** k-anonymity prefix request, in-memory 24 h cache (max 500 prefixes),
  3 s timeout, fail open, flag `HIBP_ENABLED`.
- **Contact:** public endpoint with honeypot, timing heuristic, Turnstile,
  3/hour/IP and email delivery to `CONTACT_INBOX`.
- **Normal HTTP status:** POST endpoints that create no resource return 200, not
  Nest's default 201.

## Consequences

Easier: 2FA can be added to every future sensitive action; account recovery is
explicit; the owner account cannot be left on a printed password; abuse controls
exist before the forum opens. Harder: two encrypted-secret paths (TOTP now, AI
keys later) must share key-rotation discipline; email change logs out every
device, which is safe but slightly annoying; the worker now owns irreversible
deletion, so its monitoring matters. Watch: if `APP_ENCRYPTION_KEY` is lost,
TOTP seeds cannot be decrypted (users fall back to recovery or reset);
`Pwned Passwords` failures silently allow passwords by design, so monitor logs.

**Deliberately deferred:** passkeys (Phase 2b), real Turnstile widget and CAPTCHA
UI (owner keys, Phase 7/8), a database-backed contact inbox and admin UI (Phase
6), media in exports (Phase 3), and ZAP baseline automation (owner tooling
decision; the auth integration suite covers CSRF, fixation, enumeration,
brute-force and replay in the meantime).

## Learning note

Two-factor authentication is not "a second password". It changes the session
state machine: password verification now produces a limited session that can
only finish the second factor, and the real session is issued afterwards with a
new token. Recovery codes are a second door with one-use keys, so they are
stored hashed like passwords. Account deletion is the same idea in reverse: the
dangerous operation is split into a request (reversible) and a delayed purge
(irreversible), which gives the user a window to notice a mistake or an attack.
