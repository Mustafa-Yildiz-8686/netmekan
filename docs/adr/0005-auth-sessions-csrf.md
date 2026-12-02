# 0005: Authentication core, sessions and CSRF

Status: accepted (2FA, passkeys and account lifecycle still pending)
Date: 2026-12-02

## Context

Phase 2 needs accounts that are safe to expose to the internet: password
storage, session lifetime, CSRF, brute-force resistance, email verification,
password reset, permissions and an audit trail. The plan settles the big
choices (D5 sessions, D6 in-house auth, D20 Turnstile, D31 tests); this ADR
records the implementation decisions made while building the core.

## Options considered

1. **JWT access/refresh tokens.** Stateless, but revocation is hard and the
   browser must store refresh tokens somewhere. Rejected by D5.
2. **Third-party auth (Better Auth/Auth.js/Keycloak).** Faster, but hides the
   concepts and adds a service or a framework-specific dependency. Rejected by
   D6 in favour of learning and control.
3. **Opaque server-side sessions in PostgreSQL, cached in Valkey** (chosen).
   Revocation is a database update; the cookie holds only a random token.

For CSRF, the alternatives were a synchroniser token stored server-side or a
double-submit cookie. We use the cookie + HMAC pattern because it survives
horizontal scaling without a session lookup for the token itself, and we add
Origin/`Sec-Fetch-Site` checks as defence in depth.

## Decision

- **Session token:** 32 random bytes, base64url, only in the
  `__Host-nm_session` cookie (`Secure; HttpOnly; SameSite=Lax; Path=/`). The DB
  stores SHA-256(token), so a database leak does not hand over live sessions.
- **Lifetimes:** 14 days idle with "remember me", 12 hours without, 60 days
  absolute. Sliding idle refresh at most once every five minutes. New token on
  login and on password reset (session fixation defence).
- **CSRF:** `__Host-nm_csrf` is readable by our JS; its value is
  HMAC-SHA256(`csrf:<session token>`). Every unsafe request must send the same
  value in `X-CSRF-Token`. The cookie alone is not enough. Origin and
  `Sec-Fetch-Site` are checked for all unsafe requests.
- **Passwords:** Argon2id via `@node-rs/argon2`, memory 19 MiB, 2 iterations,
  parallelism 1. Unknown accounts still spend hashing time. Minimum 10
  characters; registration blocks disposable domains and checks a honeypot.
- **Rate limiting:** Valkey sorted-set sliding window (Lua script) for login,
  registration, reset and username checks. A separate failure counter triggers
  Turnstile after 3 failed logins and blocks after repeated failures.
- **Registration:** 18+ check server-side, terms/privacy consent rows, email
  verification token (single-use, hashed, 24 h), neutral response and an
  "account exists" email for an existing address. The account is not
  auto-logged-in; the user verifies then logs in. This differs from the plan's
  "create session" sentence and is recorded as a deliberate simplification.
- **Email:** Nodemailer over SMTP (Mailpit in development). Sending is
  synchronous for now; Phase 5 moves it to the `email` BullMQ queue. A failed
  send never rolls back the account.
- **Authorisation:** global `AuthGuard` loads the session and attaches the user;
  `@Public()` or `@RequirePermission("key")` is mandatory. A metadata test
  fails if a route has neither. Roles/permissions are seeded in the database and
  cached in Valkey for 60 seconds.
- **Audit:** append-only `audit_log` rows for registration, login success and
  failure, logout, email verification/resend, password reset and session
  revocation. IP addresses are keyed hashes, never raw.
- **Turnstile:** server verification through Cloudflare Siteverify. Development
  uses Cloudflare's public test keys and accepts the `dev-bypass` sentinel only
  when `APP_ENV=development`. A real widget is still required before launch.

## Consequences

Easier: sessions can be revoked instantly; CSRF and origin checks are explicit;
the permission matrix has one enforcement point; auth failures are auditable.
Harder: every authenticated request costs a DB lookup unless cached; the CSRF
cookie must be readable, so it is not `HttpOnly` (it is not a secret); the email
path is synchronous until Phase 5. Watch: the session cache is not implemented
yet, so high traffic will hit PostgreSQL; add it when realtime/notifications
increase request volume.

**Not yet implemented (Phase 2 remainder):** TOTP 2FA and recovery codes,
passkeys (2b), email/username change, account export/deletion, new-device login
email, HIBP check, contact form delivery, real Turnstile widget, and the full
authz matrix/security test suite.

## Learning note

A session is a trade: the cookie is a bearer token, so theft means account
access. Hashing the token in the DB, rotating it on privilege changes, using
`__Host-`, and keeping lifetimes finite reduce the blast radius. CSRF is a
different problem: the browser sends cookies automatically, so the server must
also demand proof that the request came from our own page. A double-submit
cookie plus Origin checks gives that proof without a second server-side store.
