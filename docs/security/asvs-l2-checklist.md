# ASVS L2 self-assessment — Phase 7

This is a working checklist, not a certification. Each row names the control,
where it lives, and its status. ⚖️ marks a policy/legal decision the owner or a
lawyer must make.

| Area           | Control                                                      | Where                             | Status                    |
| -------------- | ------------------------------------------------------------ | --------------------------------- | ------------------------- |
| Authentication | Passwords hashed with a memory-hard function                 | Argon2id, `password.service.ts`   | ✅                        |
| Authentication | Password policy ≥ 10 chars, breached-password option         | `PasswordSchema`, HIBP flag       | ✅                        |
| Authentication | MFA available; replay protected                              | TOTP + recovery codes             | ✅                        |
| Authentication | Admin MFA required                                           | admin detail only                 | ❌ owner/later            |
| Sessions       | Opaque session tokens, hashed at rest                        | `sessions.token_hash`             | ✅                        |
| Sessions       | `Secure; HttpOnly; SameSite=Lax; Path=/` + `__Host-`         | `session.service.ts`              | ✅                        |
| Sessions       | Rotation on login, password reset, 2FA                       | `rotateSession`                   | ✅                        |
| Sessions       | Revocation on suspension/ban                                 | sanction service + session guard  | ✅                        |
| Access control | API-level permission checks                                  | `AuthGuard`, `@RequirePermission` | ✅                        |
| Access control | Admin API hidden with 404                                    | `AdminService`                    | ✅                        |
| Access control | Scoped board moderation                                      | —                                 | ❌ planned                |
| Input          | Zod validation at boundaries                                 | `packages/contracts`              | ✅                        |
| Input          | Markdown allow-list sanitiser + XSS corpus                   | `packages/markdown`               | ✅                        |
| Input          | No raw SQL concatenation                                     | Prisma / `Prisma.sql`             | ✅                        |
| Output         | CSP enforced with nonces                                     | `proxy.ts`                        | ✅                        |
| Output         | `nosniff`, frame denial, referrer policy, permissions policy | `proxy.ts`                        | ✅                        |
| Output         | JSON-LD/headline escaping                                    | thread/home/profile               | ✅                        |
| CSRF           | Double-submit + Origin/Sec-Fetch-Site                        | `csrf.guard.ts`                   | ✅                        |
| CSRF           | Login-CSRF covered when a session exists                     | `auth-client` + guard             | ✅                        |
| Rate limiting  | Login/register/reset/report/contact/forum                    | `RateLimitService`                | ✅                        |
| Rate limiting  | Cross-instance limits                                        | Valkey                            | ✅                        |
| SSRF           | Outbound URLs through a safe client                          | `SafeHttpClient` (Phase 10)       | ⏳                        |
| File upload    | Magic bytes, pixel limit, re-encode, EXIF strip              | media worker                      | ✅                        |
| File upload    | Quotas, orphan cleanup, private access                       | media service                     | ✅                        |
| Secrets        | Env-only, validated at startup                               | `env.schema.ts`                   | ✅                        |
| Logging        | Structured JSON, request IDs, no secrets/PII                 | pino                              | ✅                        |
| Logging        | Audit log append-only                                        | `audit_log`                       | ✅ (DB grants later)      |
| Errors         | RFC 9457 problem details, no stack traces                    | `ProblemDetailsFilter`            | ✅                        |
| Dependencies   | High/critical audit clean                                    | `pnpm audit`                      | ✅ (see below)            |
| Backups        | Nightly dump + restore drill                                 | `infra/scripts`                   | ✅ tested locally         |
| Legal          | Terms/privacy/cookies/5651 drafts                            | static pages                      | ⚖️ owner/lawyer           |
| Analytics      | Cookieless, aggregate                                        | —                                 | ⏳ owner decision (Umami) |
| PWA            | Manifest, icons, offline fallback                            | `manifest.ts`, `sw.js`            | ✅                        |
| Monitoring     | `/metrics`, health endpoints                                 | API                               | ✅                        |
| Monitoring     | Error tracker                                                | —                                 | ⏳ owner account          |

## Dependency audit (2026-12-03)

`pnpm audit --audit-level high` is run as part of the hardening pass. Any
high/critical finding must be fixed or explicitly accepted with a note here
before launch. Deprecation warnings (glob/node-abort-controller) come from
transitive dev tooling and do not ship in the runtime bundle.

## Known gaps before launch

1. Admin 2FA enforcement + recovery procedure.
2. Real Turnstile widget and production keys.
3. ZAP full scan / external security headers test after deployment.
4. Error tracker account and Umami/legal decisions.
5. Scoped board moderation and appeals workflow.
