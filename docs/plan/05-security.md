# 05: Security requirements

Target: **OWASP ASVS 5.0 Level 2** for implemented features, **OWASP Top 10** covered, **OWASP Cheat Sheet Series** as the implementation reference. Each item below has: requirement → implementation → how it is tested. The lesson for each phase explains the *attack* the control prevents.

## 1. Transport security (HTTPS / TLS)

| Requirement | Implementation | Test |
|---|---|---|
| All traffic over HTTPS; HTTP redirects to HTTPS | Caddy automatic HTTPS (Let's Encrypt, auto-renew) | `curl -I http://…` → 308 to https |
| HSTS | `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload` (enable `preload` only after a month of stability) | Header check in E2E |
| Modern TLS only | Caddy defaults (TLS 1.2+ with strong ciphers, TLS 1.3, HTTP/3) | SSL Labs grade A+ |
| Internal traffic | Docker private network; only Caddy publishes ports 80/443; Postgres/Valkey **never** exposed publicly | `nmap` from outside shows only 22/80/443 |

## 2. Authentication

| Requirement | Implementation |
|---|---|
| Password storage | **Argon2id**, memory 19–64 MiB, iterations 2–3, parallelism 1 (tune so hashing ≈ 100–250 ms on prod CPU); per-hash salt; pepper optional (env) ; rehash on login when params change |
| Password policy | Minimum 10 chars, max 128; no composition rules; reject top-100k common passwords and (optional) **HIBP k-anonymity** breached passwords; strength meter (zxcvbn-ts) |
| Login | Generic error "e-posta veya şifre hatalı / invalid email or password" (no user enumeration); equal-time response for unknown users (hash a dummy) |
| Brute force | Rate limit per IP (e.g., 10/min) and per account (e.g., 5 failures → exponential delay, 20 → temporary lock + email to user); Turnstile challenge after 3 failures |
| Registration | Turnstile + honeypot field + time-to-submit check + disposable email domain blocklist + 18+ birth date + terms/privacy consent checkboxes (not pre-ticked); email verification required before posting |
| Email verification / password reset tokens | 32 bytes random, stored hashed, single-use, expiry 24 h (verify) / 30 min (reset); reset invalidates all sessions; responses don't reveal whether email exists |
| 2FA | TOTP (RFC 6238) with QR, 10 hashed recovery codes; replay protection; step-up re-auth for sensitive actions (change email/password, disable 2FA, delete account, create AI credential) |
| Passkeys | WebAuthn via SimpleWebAuthn; usable as 2nd factor or passwordless (Phase 2b) |
| Account changes | Email change requires confirming new address + notifying old address with revert link |
| Notifications | Email on new-device login, password change, 2FA change |

## 3. Session management

| Requirement | Implementation |
|---|---|
| Session token | 256-bit random (`crypto.randomBytes(32)`), base64url, sent only in cookie; DB stores SHA-256 hash |
| Cookie | `__Host-nm_session`; `Secure; HttpOnly; SameSite=Lax; Path=/`; no `Domain` (the `__Host-` prefix enforces this) |
| Lifetimes | Idle timeout 14 days ("remember me") or 12 h (not remembered, session cookie); absolute 60 days; sliding refresh at most once per hour |
| Rotation | New token on login, privilege change, 2FA verification (prevents session fixation) |
| Revocation | Logout deletes server-side; "Log out other devices"; sessions list with device/approx location (city from IP, IP itself not stored raw) |
| Admin sessions | Admin/moderator role requires 2FA; admin area sessions re-auth after 30 min idle |

## 4. CSRF (Cross-Site Request Forgery)

Defence in depth:
1. `SameSite=Lax` session cookie (blocks cross-site POSTs carrying the cookie in modern browsers).
2. **Synchronizer token**: server issues a CSRF token bound to the session (HMAC of session id), delivered via `__Host-nm_csrf` cookie (not HttpOnly, readable by our JS) and required in `X-CSRF-Token` header on all state-changing requests (POST/PUT/PATCH/DELETE).
3. **Origin/Sec-Fetch-Site check**: reject state-changing requests whose `Origin` is not our origin or whose `Sec-Fetch-Site` is `cross-site`.
4. No state changes on GET.
5. WebSocket handshake checks `Origin`.

Test: E2E posts from a page on another origin fail with 403; API integration tests without header → 403.

## 5. XSS (Cross-Site Scripting)

- React escapes by default; `dangerouslySetInnerHTML` allowed **only** for HTML from `packages/markdown` (lint rule restricts it to one `SafeHtml` component).
- Markdown pipeline: remark (parse) → custom plugins (mentions, spoilers, sözlük `(bkz: x)`, wiki links) → rehype → **rehype-sanitize** with explicit allowlist (no `style`, no `on*`, no `iframe` except our own embed nodes rendered from structured data, `a[href]` protocols `http|https|mailto` only, `rel="nofollow ugc noopener noreferrer"` and `target` added) → output.
- Embeds (YouTube etc.) are **not** raw HTML; they are structured nodes (`{type:'embed', provider:'youtube', id:'…'}`) rendered by trusted components.
- User-controlled URLs in attributes validated (`javascript:` etc. rejected).
- SVG uploads rejected (or rasterised). Images served with `Content-Type` from detection, `X-Content-Type-Options: nosniff`, `Content-Disposition: inline` only for images; served from a path with a restrictive CSP (`default-src 'none'`).
- **CSP** (section 9) as second layer.
- Test: XSS payload corpus (OWASP cheat sheet vectors) unit-tested against the sanitiser; E2E checks payloads render inert.

## 6. SQL injection

- Prisma parameterises queries. Raw SQL only via `Prisma.sql` tagged templates (parameterised). ESLint rule bans `$queryRawUnsafe` / `$executeRawUnsafe`.
- Dynamic sort/filter fields mapped through allowlists, never interpolated.
- DB user for the app has no superuser rights; `audit_log` has INSERT/SELECT only.
- Test: integration tests with injection payloads in every search/filter parameter.

## 7. Input validation and output encoding

- Every request body, query, param, header used, and WebSocket payload validated by Zod (types, lengths, ranges, enums, formats). Unknown keys stripped.
- Limits: JSON body 1 MB (uploads separate), post body 50k chars, title 150, username `^[a-zA-Z0-9_.çğıöşüÇĞİÖŞÜ]{3,24}$` with confusable/homoglyph and reserved-name checks (`admin`, `moderator`, `netmekan`, …).
- Normalise Unicode (NFC) and strip control/bidi override characters from user text.
- File uploads: size limits (images 10 MB, avatars 5 MB), magic-byte detection, re-encode with sharp (destroys polyglots and strips EXIF/GPS), random storage keys, max dimensions, decompression-bomb guard (pixel limit).

## 8. Authorisation

- **RBAC + scoped roles + ownership + trust level + sanctions**, evaluated in a central `PolicyService` (`can(user, action, resource)`).
- Every controller method has a `@RequirePermission()` or `@Public()` decorator; a test asserts no route lacks one.
- **IDOR** prevented: every resource lookup scoped by permission check; public IDs random; tests for accessing others' drafts, DMs, orders.
- Blocks enforced everywhere (DMs, mentions, replies, dating, games invites).

## 9. Security headers and Content Security Policy

Set by Next.js middleware (pages, with per-request **nonce**) and NestJS (API JSON responses):

```
Content-Security-Policy:
  default-src 'self';
  script-src 'self' 'nonce-{random}' 'strict-dynamic' https://challenges.cloudflare.com;
  style-src 'self' 'unsafe-inline';            # tighten to nonces if feasible
  img-src 'self' data: blob: https://image.tmdb.org https://upload.wikimedia.org https://i.ytimg.com;
  media-src 'self' blob: https://<licensed-video-hosts>;
  connect-src 'self' wss://<domain> https://challenges.cloudflare.com;
  frame-src https://www.youtube-nocookie.com https://challenges.cloudflare.com https://archive.org;
  font-src 'self';
  object-src 'none';
  base-uri 'self';
  form-action 'self';
  frame-ancestors 'none';
  upgrade-insecure-requests;
  report-to csp-endpoint;
Referrer-Policy: strict-origin-when-cross-origin
X-Content-Type-Options: nosniff
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(self), fullscreen=(self "https://www.youtube-nocookie.com")
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Resource-Policy: same-site
```

- Start in `Content-Security-Policy-Report-Only` for one week in production, collect reports at `/api/v1/csp-report`, then enforce.
- Host lists are generated from config so enabling a video provider adds its host.
- Test: header snapshot tests; securityheaders.com A+, Mozilla Observatory A+.

## 10. Rate limiting and abuse prevention

- Valkey-backed sliding-window limiter, keys by IP (/64 for IPv6), user id, and route group.
- Defaults (tune with data): anonymous GET 120/min/IP; authenticated writes 30/min/user; post creation by trust level (TL0: 3 per 10 min, first post needs no links); DMs to new conversations TL0: 5/day; registration 5/hour/IP; password reset 3/hour/account; search 30/min; uploads 30/hour; AI bot triggers per bot and per thread.
- **Trust levels** (Discourse-inspired) gate links, images, DMs, creating rooms, marketplace listings.
- Spam heuristics: link density, duplicate content hash across users, new-account velocity, known spam domains; outcome → hold for moderation.
- Caddy request body size limit; Fastify timeouts; slowloris protection via Caddy.
- Provider-level DDoS: optionally put Cloudflare in front (Phase 22).

## 11. SSRF protection (`SafeHttpClient`)

Used for RSS feeds, link previews, AI provider base URLs (OpenAI-compatible custom endpoints), image proxying:
- Only `http`/`https`; resolve DNS and block private, loopback, link-local, multicast, CGNAT, metadata ranges (`10/8, 172.16/12, 192.168/16, 127/8, 169.254/16, 100.64/10, ::1, fc00::/7, fe80::/10`), re-checked after redirects (max 3), connect to the resolved IP (prevents DNS rebinding).
- Timeouts (connect 3 s, total 10 s), max response size (feeds 5 MB, images 10 MB), allowed content types.
- Custom `User-Agent: netmekan-bot/1.0 (+https://<domain>/bot)`.

## 12. Secrets and cryptography

- Secrets in `.env` on server (permissions 600, owned by deploy user), never in git; `.env.example` documents them. Consider SOPS/age-encrypted env files in repo (Phase 8 lesson).
- Application master key (`APP_ENCRYPTION_KEY`, 32 bytes) for envelope encryption of TOTP secrets and AI API keys: per-record data key (AES-256-GCM) encrypted by master key; key rotation procedure documented.
- IP addresses stored as **keyed hashes** (HMAC with rotating monthly salt) for abuse correlation, except where law requires raw logs (traffic logs, see legal doc ⚖️), which live in a separate, access-restricted log store with retention policy.

## 13. Logging, auditing, monitoring

- Security events logged: logins (success/fail), 2FA changes, password resets, role changes, moderation actions, admin setting changes, API key creation, data exports.
- `audit_log` append-only; admin UI read-only.
- Alerts: spike in failed logins, 5xx rate, queue backlog, disk > 80 %, certificate expiry < 14 days, backup failure.

## 14. Dependency and supply-chain security

- Lockfile committed; `pnpm install --frozen-lockfile` in CI; `pnpm audit`/OSV-Scanner in CI (fail on high/critical); Renovate PRs; review new dependencies (popularity, maintenance, install scripts); pnpm `onlyBuiltDependencies` allowlist to block unexpected install scripts.
- Docker: minimal base images (distroless or `node:<lts>-slim`), non-root user, read-only filesystem where possible, Trivy scan in CI.
- GitHub: branch protection, required checks, secret scanning, 2FA on owner account.

## 15. Privacy and data protection (security side)

- Data minimisation; per-field retention policy (see legal doc).
- Account deletion: soft-delete immediately (profile hidden), hard-delete/anonymise after 30-day grace; posts kept as "deleted user" unless user requests removal (policy ⚖️).
- Data export: JSON + media ZIP generated by worker, download link valid 7 days, requires re-auth.
- Backups encrypted (restic).

## 16. AI-specific security (Phase 16)

- API keys: envelope-encrypted; never returned to client; shown as `sk-…abcd`; validated by a cheap call; usage capped by owner's budget; deletable instantly.
- **Prompt injection:** bots treat thread/room content as untrusted data; they have **no tools** except "post a reply" in the triggering context; output passes through the normal Markdown sanitiser, word filters and rate limits; bot posts labelled "AI".
- No bot may DM users unsolicited, mention @everyone, or post links unless owner's trust level allows.
- Bot content is moderated like human content; owner is accountable (terms).

## 17. Security testing schedule

- Every PR: lint (security plugin), unit/integration tests incl. authz matrix, dependency audit.
- Every phase gate: OWASP ZAP baseline scan against local stack; manual checklist for the phase.
- Before launch (Phase 7/8): full ASVS L2 self-assessment checklist (`docs/security/asvs-checklist.md`), ZAP full scan, header grades, restore drill, secrets review.
- Quarterly after launch: dependency review, access review (who has admin), backup restore drill, incident tabletop exercise.
- `/.well-known/security.txt` with contact and policy; responsible disclosure page.
