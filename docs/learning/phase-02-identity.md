# Phase 2 — Identity on the web

> **What you will understand after this lesson:** how a browser proves who it is
> on every request; why netmekan uses opaque sessions instead of JWTs; how
> passwords, CSRF, rate limits, CAPTCHA and TOTP actually work; how account
> deletion can be reversible for 30 days; and how to review identity work as a
> project manager.

Identity is the first part of netmekan that holds something worth stealing. A
forum can survive a broken theme; it cannot survive leaked passwords or sessions
that never expire. This phase therefore has more security detail than visible
features. That is normal: most of the work is in the failure cases.

---

## 1. The state machine

A login is not one event. It is a small state machine with several valid and
invalid paths.

```mermaid
stateDiagram-v2
    [*] --> Anonymous
    Anonymous --> PendingVerification: register
    PendingVerification --> Verified: click email link
    Verified --> PasswordOK: correct password
    PasswordOK --> Session: no 2FA
    PasswordOK --> MfaPending: 2FA enabled
    MfaPending --> Session: TOTP or recovery code
    MfaPending --> PasswordOK: wrong code (retry)
    Session --> Anonymous: logout / revoke
    Session --> PasswordOK: re-login (rotates token)
    Verified --> ResetPending: forgot password
    ResetPending --> Session: reset link + new password
    Session --> PendingDeletion: delete request
    PendingDeletion --> Session: login within 30 days
    PendingDeletion --> Deleted: 30 days + worker purge
```

Two rules make the diagram safe:

1. **Every transition that increases privilege issues a new token.** Logging in
   while already logged in, finishing 2FA, and resetting a password all revoke
   the old session and create a new one. An attacker who knew the old token gains
   nothing.
2. **Every transition is recorded.** `audit_log` stores who did what, with an IP
   hash and request id, so incidents can be reconstructed.

---

## 2. Cookies in depth

HTTP is stateless. The browser and server need a way to recognise each other
between requests. Cookies are the standard first-party mechanism: the server
sends `Set-Cookie`, the browser stores it, and sends it back on matching
requests.

netmekan uses two cookies:

| Cookie              | HttpOnly | Purpose                                                     |
| ------------------- | -------- | ----------------------------------------------------------- |
| `__Host-nm_session` | yes      | Random session token; the server hashes it and looks it up. |
| `__Host-nm_csrf`    | no       | Proof that a request came from our JavaScript.              |

The actual header from the running API looks like this (values shortened):

```http
set-cookie: __Host-nm_session=uF2T9GA309wQ...; Path=/; HttpOnly; Secure; SameSite=Lax
set-cookie: __Host-nm_csrf=J2AC-PPzUjxy...; Path=/; Secure; SameSite=Lax
```

Why each attribute matters:

- **`Secure`** — the browser never sends the cookie over plain HTTP. On
  `localhost` browsers treat the connection as a secure context, which is why
  development works without TLS.
- **`HttpOnly`** — JavaScript cannot read the session token, so an XSS bug
  cannot simply copy it. It can still _act_ as the user while the page is open,
  which is why XSS is still serious.
- **`SameSite=Lax`** — cross-site form posts do not carry the cookie. Top-level
  navigation still does, so clicking a link to netmekan keeps you logged in.
- **`Path=/`** — the cookie is valid for the whole site, not one directory.
- **`__Host-`** — a naming contract enforced by the browser: the cookie must be
  `Secure`, must have `Path=/`, and must not set `Domain`. This prevents a
  subdomain from overwriting the cookie.

The CSRF cookie is intentionally **not** `HttpOnly`. It is not a secret; it is a
value our own JavaScript must read and copy into a header. The session token
remains hidden.

### Why not JWT?

A JWT is a signed token that carries claims (`sub`, `role`, `exp`). The server
can verify it without a database lookup. That is attractive for APIs used by
many services. For a first-party website it has two problems:

1. **Revocation.** "Log out all devices", "ban this user", "password changed" must
   take effect immediately. With a stateless JWT they do not, unless you add a
   revocation list — which is a session table with extra steps.
2. **Storage.** A browser must put the JWT somewhere. In a cookie it has the same
   theft risk as a session token but leaks more data (claims are readable if not
   encrypted); in `localStorage` it is readable by any XSS.

Opaque sessions cost one database lookup per request (later cached in Valkey)
and buy simple, instant revocation. For netmekan that is the right trade.

```mermaid
sequenceDiagram
    participant B as Browser
    participant W as Next.js web
    participant A as NestJS API
    participant P as PostgreSQL
    B->>W: GET /tr/me/security (cookie)
    W->>A: GET /api/v1/me/mfa (cookie forwarded)
    A->>A: AuthGuard hashes token
    A->>P: SELECT session JOIN user
    P-->>A: session + role + must_change_password
    A->>A: CSRF / permission / MFA checks
    A-->>W: JSON
    W-->>B: HTML
```

The web app never touches PostgreSQL. It forwards the cookie and renders what
the API returns. That boundary is deliberate: one place enforces identity, and
the rendering layer cannot accidentally become a second security authority.

---

## 3. Passwords: slow on purpose

Passwords are stored with **Argon2id**, not SHA-256. A general-purpose hash is
designed to be fast; a password hash is designed to be slow and memory-hungry so
that guessing millions of candidates costs real money.

netmekan's parameters are 19 MiB of memory, 2 iterations and parallelism 1. That
is roughly 100–250 ms per hash on the target VPS. Login feels instant; an
attacker with a stolen database can try far fewer passwords per second than with
SHA-256.

Three details are easy to get wrong:

1. **Salt.** Argon2id generates a random salt per password and stores it inside
   the hash string. Two users with the same password get different hashes.
2. **Timing.** If an unknown email returns in 2 ms and a known email with a wrong
   password returns in 150 ms, an attacker can enumerate accounts by timing.
   `verifyOrBurn()` hashes a dummy password when the user does not exist, so both
   paths take similar time.
3. **Enumeration through messages.** Registration with an existing email returns
   the same "check your email" page as a new registration. The existing account
   receives an "account exists" email instead. The attacker learns nothing from
   the HTTP response, but the legitimate owner is warned.

### Breached passwords

`HIBP_ENABLED=true` turns on a Have I Been Pwned check. The server computes
SHA-1(password), sends only the **first five hex characters** to
`api.pwnedpasswords.com/range/XXXXX`, and compares the returned suffixes
locally. The password and the full hash never leave the server. The check fails
open if the API is down: availability of registration is more important than a
best-effort advisory check.

> **Hands-on:** run `printf 'password' | sha1sum`, take the first five
> characters, and open `https://api.pwnedpasswords.com/range/5BAA6` in a browser.
> You will see thousands of suffixes. Your browser sent the same prefix the
> server sends; nobody can tell which password you were checking.

---

## 4. CSRF: the attack and the defence

Cookies are sent automatically. That convenience is also the attack surface.

Imagine netmekan had a GET endpoint that changed the account email:

```html
<!-- evil.example page -->
<img src="https://netmekan.example/api/v1/me/email/change?to=attacker@evil.example" />
```

If the user is logged in, the browser attaches the session cookie to the image
request. The server sees a valid session and changes the email. That is
**Cross-Site Request Forgery**.

netmekan uses three layers:

1. **Unsafe methods only.** State changes use POST/PUT/PATCH/DELETE; the API
   rejects CSRF for GET/HEAD/OPTIONS.
2. **Double-submit cookie.** The `__Host-nm_csrf` cookie contains
   `HMAC(CSRF_SECRET, "csrf:" + sessionToken)`. Every unsafe request must send the
   same value in `X-CSRF-Token`. An attacker on another origin cannot read the
   cookie (same-origin policy), so cannot set the header. The HMAC ties the token
   to the session; a stolen CSRF cookie alone is useless without the session.
3. **Origin and `Sec-Fetch-Site`.** Unsafe requests with an `Origin` other than
   `APP_URL`, or with `Sec-Fetch-Site: cross-site`/`same-site`, are rejected
   before the handler runs.

The subtle case is a **login while already logged in**: the request is "public"
in the sense that it does not require a session, but the browser may still send
an existing session cookie. The guard therefore requires CSRF whenever a session
is present, and the web client sends the token whenever the cookie exists. This
also blocks login CSRF, where an attacker logs the victim into the attacker's
account to observe their activity.

### Try it yourself

With a logged-in browser, open DevTools → Console:

```js
// This works: the cookie and header match.
await fetch("/api/v1/auth/logout", {
  method: "POST",
  headers: { "x-csrf-token": document.cookie.match(/__Host-nm_csrf=([^;]+)/)[1] },
  body: "{}",
});

// This fails with 403: no header.
await fetch("/api/v1/auth/logout", { method: "POST", body: "{}" });
```

In the terminal, the same request without `X-CSRF-Token` returns
`auth.csrf_failed`. The browser cannot be tricked into adding a custom header
from another origin, which is the whole point.

---

## 5. Rate limits, CAPTCHA and bot economics

A password can be guessed. The defence is to make guessing expensive in time.

netmekan uses a **Valkey sliding window**. Every attempt adds a member to a
sorted set keyed by identity (IP hash, account hash, etc.); old members are
removed on every check. A Lua script makes the check-and-add atomic, so two
parallel requests cannot both slip under the limit.

| Action                     | Limit         |
| -------------------------- | ------------- |
| Login per IP               | 10 / minute   |
| Login per account          | 5 / 5 minutes |
| Registration per IP        | 5 / hour      |
| Password reset per account | 3 / hour      |
| Username availability      | 30 / minute   |
| Contact form               | 3 / hour      |

After **3 failed logins** for an identifier, the API requires a Turnstile token.
Turnstile is Cloudflare's mostly invisible CAPTCHA: the browser solves a
challenge, receives a token, and the server verifies it with Cloudflare's
Siteverify endpoint. Development uses Cloudflare's public test keys; the API
accepts the `dev-bypass` sentinel only when `APP_ENV=development`. A real widget
and production keys are an owner action before launch.

Rate limiting is not a wall; it is a cost curve. A determined attacker with many
IPs can still try passwords. That is why breached-password checks, 2FA and
new-device emails exist: they reduce the value of a successful guess.

---

## 6. TOTP: six digits from a shared secret

TOTP (RFC 6238) is the codes in an authenticator app. The math is small enough
to understand completely:

```text
timeStep = floor(unixSeconds / 30)
hmac     = HMAC-SHA1(secret, timeStep as 8-byte big-endian)
offset   = low 4 bits of hmac[19]
code     = (hmac[offset..offset+3] as uint32) mod 1_000_000
```

The server and the app share a secret (delivered once via a QR code) and a clock.
No network call is needed to verify a code. The server accepts the current step
and one step either side (±30 s) to tolerate clock drift. It stores
`last_used_step` and refuses a code from a step that was already used — that is
the **replay** defence.

netmekan encrypts the TOTP seed at rest with AES-256-GCM. The key is
`APP_ENCRYPTION_KEY`, 32 bytes of hex, loaded at startup and never stored in the
database. A database dump without the key does not let an attacker generate
codes.

### Recovery codes

Phones get lost. Ten recovery codes are generated when 2FA is enabled, shown
once, and stored as SHA-256 hashes. Each works once. The API accepts either a
6-digit TOTP code or a recovery code in the same endpoint; malformed input is
treated as a failed attempt, not a server error.

### The pending-session trick

When 2FA is enabled, the password step does **not** create a full session. It
creates a session row with `mfa_verified = false`. The auth guard refuses every
route except the few marked `@MfaPendingAllowed` (verify, logout, session). After
a valid code, the server revokes that token and issues a new full session. This
means a stolen password alone cannot read anything, and a stolen pending cookie
cannot be escalated without the second factor.

```mermaid
sequenceDiagram
    participant U as User
    participant A as API
    U->>A: POST /auth/login (password)
    A->>A: verify Argon2id
    A-->>U: Set-Cookie pending session + mfaRequired
    U->>A: POST /auth/mfa/verify (code)
    A->>A: decrypt seed, check step + replay
    A->>A: revoke pending, create full session
    A-->>U: Set-Cookie full session
```

### Passkeys (Phase 2b)

A passkey replaces the shared secret with a public/private key pair. The private
key stays in the device's secure hardware; the server stores only the public key.
Login is a challenge signed by the device. There is no password to phish or
reuse, which is why passkeys are the long-term direction. They are not built yet;
the plan schedules them as 2b so the core session model is stable first.

---

## 7. Account lifecycle

Two features look administrative but are privacy obligations (KVKK/GDPR):

### Export

A user can request a JSON copy of their data. netmekan requires the password
again (step-up authentication), limits the request to three per day, and emails
the file. The Phase 2 export contains the profile, sessions and consents. Media
and content are added when those modules exist (Phase 3/4). The plan's full ZIP
with media is a later extension; the important part — a user can obtain their
data without asking an admin — is already true.

### Deletion with a grace period

Deleting immediately is dangerous: a mistaken click or a hijacked session could
destroy years of content. netmekan sets `status = pending_deletion`, revokes all
sessions and sends an email. The account is hidden but recoverable for 30 days.
Logging in during that window restores it. After 30 days a repeatable BullMQ job
anonymises the identity fields (`deleted+<publicId>@deleted.invalid`, a
`deleted_<publicId>` username, no password hash) and removes sessions, tokens and
2FA rows. The audit trail keeps the user id, so moderation history survives
without personal data.

The job is **idempotent**: it selects only accounts whose `deletion_requested_at`
is older than the cutoff and whose status is still `pending_deletion`. Running it
twice is harmless.

> **Policy question for the owner (⚖️):** what happens to forum posts after
> deletion — keep them attributed to "deleted user", anonymise them, or remove
> them? The plan marks this as a legal/policy decision. The current code
> anonymises the identity; content handling waits for the forum.

---

## 8. Email is part of the security boundary

Verification, reset, new-device alerts and deletion notices all depend on email.
In development everything goes to **Mailpit** at http://localhost:8025, which
captures messages instead of sending them. In production, deliverability depends
on DNS:

- **SPF** authorises sending servers.
- **DKIM** signs messages so receivers can verify the domain.
- **DMARC** tells receivers what to do when SPF/DKIM fail.
- A dedicated subdomain and a warmed-up IP improve reputation.

None of that is configured yet; it is a Phase 8 owner action with the domain.
The code already sends plain-text alternatives and avoids tracking pixels, which
helps both privacy and spam scores.

---

## 9. Operating it: commands worth knowing

```bash
# Are the data services healthy?
docker compose -f infra/compose/compose.dev.yml ps

# Which sessions does a user have? (never print tokens)
docker exec netmekan-postgres psql -U netmekan -d netmekan \
  -c "select id, user_id, created_at, last_used_at, revoked_at, mfa_verified from sessions order by created_at desc limit 20;"

# Rate-limit keys currently in Valkey
docker exec netmekan-valkey valkey-cli --scan --pattern 'rl:*' | head

# Clear rate limits in development only
docker exec netmekan-valkey sh -c "valkey-cli --scan --pattern 'rl:*' | xargs -r valkey-cli del"

# Audit trail for one user
docker exec netmekan-postgres psql -U netmekan -d netmekan \
  -c "select created_at, action, ip_hash from audit_log where actor_id = '<uuid>' order by created_at desc limit 30;"

# Pending deletions
docker exec netmekan-postgres psql -U netmekan -d netmekan \
  -c "select public_id, deletion_requested_at from users where status = 'pending_deletion';"
```

`EXPLAIN` is not needed yet, but the session lookup is the query to watch:

```sql
EXPLAIN ANALYZE
SELECT * FROM sessions WHERE token_hash = '…';
```

It should use the unique index on `token_hash`; a sequential scan would mean the
index is missing or the query changed.

---

## 10. Project Manager corner

### How to specify identity work

Bad: "add login". Good acceptance criteria name the failure cases:

- Registering an existing email returns the same response as a new one, and the
  owner receives an "account exists" email.
- A user under 18 cannot create an account; no birth date is stored.
- The session cookie has exactly `Secure; HttpOnly; SameSite=Lax; Path=/` and the
  `__Host-` prefix.
- A password reset logs out every other browser.
- The 11th failed login within the window requires CAPTCHA.
- With 2FA on, a correct password alone shows no account data; a reused TOTP code
  is rejected; a recovery code works once.
- After deletion, logging in within 30 days restores the account; after 30 days
  the identity is anonymised.

### Questions to ask in review

1. Where is the permission check? It must be in the API, not only in the UI.
2. What happens when the email provider is down? (Account creation must still
   succeed; the user can resend.)
3. What is logged, and does it contain personal data or secrets?
4. Can a support person impersonate a user? (Not without an explicit, audited
   admin feature.)
5. What is the rollback plan for a bad migration?
6. Which secrets must be rotated, and what breaks if one is lost?

### Risks to track

| Risk                  | Mitigation                                                              |
| --------------------- | ----------------------------------------------------------------------- |
| Credential stuffing   | Rate limits, breached-password check, 2FA, new-device email             |
| Session theft via XSS | HttpOnly cookies, CSP (Phase 7), sanitised Markdown (Phase 4)           |
| Email enumeration     | Neutral responses, timing-safe login                                    |
| Lost 2FA device       | Recovery codes, support process (policy ⚖️)                             |
| Deletion disputes     | 30-day grace, audit trail, export                                       |
| Key loss              | Back up `APP_ENCRYPTION_KEY` in the password manager; document rotation |

### What "done" means here

Identity is never "done" in the sense of no future work, but this phase is done
when the acceptance tests, axe, keyboard walk-through, both languages, audit
logs and the security checklist all pass. Passkeys and the production CAPTCHA
widget are explicitly scheduled later; they are not hidden gaps.

---

## 11. What we built (and what we deferred)

**Built:** Argon2id passwords; registration with 18+ and consent; neutral
enumeration response; email verification; password reset with session revocation;
opaque sessions and CSRF; rate limiting; Turnstile test keys; TOTP with encrypted
seeds, replay protection and recovery codes; pending 2FA sessions; forced
password change for the seeded owner; email and username changes with
confirmation/reservation; new-device emails; HIBP flag; JSON export; 30-day
deletion with worker purge; contact form; audit log; bilingual UI; integration
tests for CSRF, fixation, enumeration, brute force, replay and lifecycle.

**Deferred:** passkeys (2b); real Turnstile widget and CAPTCHA UI (owner keys,
Phase 7/8); media in exports (Phase 3); database contact inbox and admin UI
(Phase 6); ZAP baseline automation (tooling decision); Valkey session cache
(when traffic justifies it); full authz matrix for future modules (each module
adds its permissions and tests).

**The trade-off to remember:** every security feature adds a failure mode. A
synchronous email send can slow registration; a forced password change can lock
the owner out if the UI is wrong; a 30-day deletion job can delete the wrong
account if the cutoff query is wrong. That is why each one has an explicit test
and an audit row.

---

## 12. Hands-on experiments

1. **Cookie flags.** Log in, open DevTools → Application → Cookies. Confirm the
   session cookie is `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`. Try
   `document.cookie` in the console: the session token is absent, the CSRF token
   is present.
2. **CSRF.** With the console snippet above, send a logout without the header
   (403) and with it (204). Then log in again.
3. **Enumeration.** Register an existing email with a different username. Compare
   the response and timing with a fresh email; both should look the same. Check
   Mailpit for the "account exists" message.
4. **Rate limit.** Fail the password three times, then try the correct password
   without the dev CAPTCHA token (400), then with it (200). Watch the keys appear
   in Valkey.
5. **TOTP math.** In Node:

   ```bash
   node --input-type=module -e "
     import { generate } from 'otplib';
     console.log(await generate({ secret: 'JBSWY3DPEHPK3PXP' }));
   "
   ```

   Run it twice within 30 seconds: the same six digits. Wait 30 seconds: new
   digits. The secret is the only shared state.

6. **Deletion grace.** Request deletion, confirm the session is gone and login
   restores the account. Check `status` and `deletion_requested_at` in `psql`.
7. **Audit trail.** After the experiments, query `audit_log` and find the rows
   for login failures, 2FA changes and deletion. Note that the IP is a hash.
8. **Email.** Open Mailpit, inspect the raw message, and find the plain-text part
   and the `X-netmekan-locale` header.

---

## 13. Check yourself

- Why is a JWT inconvenient for "log out all devices"?
- What does the `__Host-` prefix prevent that `Secure` alone does not?
- Why does the CSRF cookie need to be readable by JavaScript while the session
  cookie must not be?
- Why does the server hash a dummy password for an unknown email?
- What exactly does `last_used_step` prevent?
- Why does a 2FA login create a session before the code is verified?
- What makes the deletion purge job safe to run twice?
- What would break if `APP_ENCRYPTION_KEY` were lost?

If you can answer these without looking, you understand the phase.
