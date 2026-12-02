# Glossary

Terms are defined the first time they appear in a lesson, then listed here.
Format: **term** — plain-language definition · where it appears in netmekan ·
lesson.

## Foundations (Phase 0)

| Term                            | Definition                                                                                                                                                                    | In netmekan                                                   | Lesson |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | ------ |
| **Client**                      | A program that asks another program for data or actions. The browser is the client; so is a mobile app or `curl`.                                                             | Next.js in the browser, Playwright tests                      | 00     |
| **Server**                      | A program (and the machine running it) that waits for requests and answers them.                                                                                              | `apps/web`, `apps/api`, `apps/realtime`                       | 00     |
| **Process**                     | A running copy of a program with its own memory and file descriptors. One binary can run as several processes.                                                                | api, realtime and worker are three Node processes             | 00     |
| **Port**                        | A 16-bit number (0–65535) that identifies a network service on a host.                                                                                                        | web 3000, api 4000, realtime 4001, Postgres 5433, Valkey 6379 | 00     |
| **IP address**                  | The numeric address of a machine on a network (IPv4 like `127.0.0.1`, IPv6 like `::1`).                                                                                       | `localhost` resolves to `127.0.0.1`/`::1`                     | 00     |
| **DNS**                         | The Domain Name System: a distributed phone book mapping names to IP addresses and other records.                                                                             | Later `netmekan.com`; locally `localhost`                     | 00     |
| **TCP**                         | Transmission Control Protocol: a reliable, ordered byte stream between two hosts, with retransmission for lost packets.                                                       | Every HTTP and database connection                            | 00     |
| **TLS**                         | Transport Layer Security: encryption and identity verification on top of TCP. HTTPS is HTTP inside TLS.                                                                       | Caddy terminates TLS in production                            | 00     |
| **HTTP**                        | HyperText Transfer Protocol: a text-based request/response protocol. A request has a method, path, headers and optional body; a response has a status code, headers and body. | `GET /healthz` → `200` + JSON                                 | 00     |
| **Request / response**          | One round trip: the client sends a request; the server sends exactly one response.                                                                                            | Every API call                                                | 00     |
| **Status code**                 | A three-digit HTTP result class: `2xx` success, `3xx` redirect, `4xx` client error, `5xx` server error.                                                                       | `200` ready, `404` not found, `503` degraded                  | 00     |
| **Header**                      | Key/value metadata on a request or response.                                                                                                                                  | `content-type`, `x-request-id`, `set-cookie`                  | 00     |
| **JSON**                        | JavaScript Object Notation: a text format for objects, arrays, strings, numbers, booleans and null.                                                                           | API responses and structured logs                             | 00     |
| **Container**                   | An isolated process (or group) sharing the host kernel, with its own filesystem view, network namespace and limits. Lighter than a VM.                                        | Postgres, Valkey, Mailpit, SeaweedFS run in containers        | 00     |
| **Image**                       | A read-only template from which containers are created. Identified by a repository name and tag/digest.                                                                       | `postgres:18-alpine`                                          | 00     |
| **Virtual machine (VM)**        | A full emulated computer with its own kernel, managed by a hypervisor. Stronger isolation, more overhead.                                                                     | The future VPS is a VM                                        | 00     |
| **Monorepo**                    | One version-control repository containing several applications and shared packages.                                                                                           | This repository                                               | 00     |
| **Workspace**                   | A package inside a monorepo that the package manager links together.                                                                                                          | `apps/*`, `packages/*` in `pnpm-workspace.yaml`               | 00     |
| **Dependency**                  | An external package (or internal workspace package) that code relies on.                                                                                                      | `next`, `@nestjs/core`, `zod`, `@netmekan/contracts`          | 00     |
| **Lockfile**                    | A generated file pinning the exact version and integrity hash of every installed dependency.                                                                                  | `pnpm-lock.yaml`                                              | 00     |
| **Turborepo**                   | A task runner that understands the package graph, runs tasks in order and caches outputs locally or remotely.                                                                 | `turbo.json`, `pnpm build`                                    | 00     |
| **Git commit**                  | An immutable snapshot of the repository plus metadata (author, message, parent).                                                                                              | `feat(web): add health page`                                  | 00     |
| **Git branch**                  | A movable name pointing at a commit; used to isolate work.                                                                                                                    | `phase-00-foundations`                                        | 00     |
| **Git diff**                    | A line-by-line comparison between two versions of files.                                                                                                                      | Reviewing AI output                                           | 00     |
| **CI (continuous integration)** | A server that runs checks (lint, tests, build) on every push/PR.                                                                                                              | `.github/workflows/ci.yml` (ready, no remote yet)             | 00     |
| **Liveness**                    | A cheap check answering "is this process alive?" It must not depend on databases.                                                                                             | `GET /healthz`                                                | 00     |
| **Readiness**                   | A check answering "can this process serve traffic?" It verifies required dependencies.                                                                                        | `GET /readyz` checks Postgres + Valkey                        | 00     |
| **Reverse proxy**               | A server that accepts public requests and forwards them to internal services, adding TLS, routing and headers.                                                                | Caddy in production; Next rewrites in development             | 00     |
| **API**                         | Application Programming Interface: the contract by which one program calls another. Here: JSON over HTTP under `/api/v1`.                                                     | NestJS API                                                    | 00     |
| **ORM**                         | Object-Relational Mapper: a library that maps database tables to typed objects and generates SQL.                                                                             | Prisma 7                                                      | 00     |
| **Migration**                   | A versioned, ordered SQL change to the database schema, applied exactly once per environment.                                                                                 | `packages/db/prisma/migrations`                               | 00     |
| **Seed**                        | Deterministic development data inserted by a script.                                                                                                                          | `packages/db/prisma/seed.ts`                                  | 00     |
| **Environment variable**        | A key/value string supplied by the operating system or container runtime, used for configuration and secrets.                                                                 | `.env`, `DATABASE_URL`                                        | 00     |
| **Secret**                      | A credential that grants access (password, API key, encryption key). Never committed; loaded from the environment.                                                            | `SESSION_SECRET`, `APP_ENCRYPTION_KEY`                        | 00     |
| **Zod**                         | A TypeScript schema library that validates data at runtime and infers static types.                                                                                           | `packages/contracts`, env validation                          | 00     |
| **Feature flag**                | A database/config switch that enables or disables a module without redeploying.                                                                                               | `feature_flags` table, `core` flag on                         | 00     |
| **Outbox pattern**              | Writing a domain event into the same database transaction as the business change, then relaying it to a queue. Prevents lost or phantom events.                               | `outbox_events` + `OutboxRelay`                               | 00     |
| **Queue**                       | A durable list of jobs processed asynchronously by workers.                                                                                                                   | BullMQ `maintenance` queue                                    | 00     |
| **Worker**                      | A process that consumes jobs or performs scheduled work, separate from user requests.                                                                                         | `apps/server/src/main.worker.ts`                              | 00     |
| **WebSocket**                   | A long-lived, bidirectional connection over TCP, used when the server must push data.                                                                                         | Socket.IO on `/ws/socket.io`                                  | 00     |
| **Structured logging**          | Emitting logs as machine-readable objects (usually JSON) with consistent fields instead of free text.                                                                         | pino, `service`, `reqId`                                      | 00     |
| **Request ID**                  | A unique identifier attached to one request and included in every log line and error body, so a user report can be traced through services.                                   | `x-request-id` header, pino `reqId`                           | 00     |
| **PostgreSQL**                  | A mature open-source relational database with ACID transactions, constraints, indexes and full-text search.                                                                   | Main database on host port 5433                               | 00     |
| **Valkey**                      | An open-source, Redis-compatible in-memory data store (forked from Redis after its licence change).                                                                           | Cache, sessions, rate limits, queues later                    | 00     |
| **S3 API**                      | Amazon's object-storage HTTP API, now a de-facto standard implemented by many products.                                                                                       | SeaweedFS locally                                             | 00     |
| **Object storage**              | Storage for whole files ("objects") addressed by key, not a filesystem or database rows.                                                                                      | Avatars and attachments later                                 | 00     |
| **Mailpit**                     | A local SMTP server and web UI that captures every development email instead of delivering it.                                                                                | http://localhost:8025                                         | 00     |
| **ESM / CommonJS**              | JavaScript's two module systems. ESM uses `import`/`export`; CommonJS uses `require`/`module.exports`. Node can run both, but mixing needs care.                              | NestJS 12 forced the server to ESM                            | 00     |
| **TypeScript**                  | JavaScript plus static types, checked at build time and erased at runtime.                                                                                                    | Strict mode everywhere                                        | 00     |
| **pnpm**                        | A fast, disk-efficient package manager with strict dependency isolation and workspaces.                                                                                       | `pnpm install`, `pnpm dev`                                    | 00     |
| **Docker Compose**              | A tool that describes and runs a group of related containers from one YAML file.                                                                                              | `infra/compose/compose.dev.yml`                               | 00     |

## Rendering, design systems and i18n (Phase 1)

| Term                                      | Definition                                                                                               | In netmekan                                                              | Lesson |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ------ |
| **SSR** (server-side rendering)           | Producing HTML on the server for each request.                                                           | Home page renders live health data per request.                          | 01     |
| **SSG** (static site generation)          | Producing HTML at build time and serving the same file until a rebuild.                                  | Public static pages can be prerendered; 34 pages are generated at build. | 01     |
| **ISR** (incremental static regeneration) | SSG with background revalidation after a time-to-live.                                                   | Future board/thread lists.                                               | 01     |
| **CSR** (client-side rendering)           | Building the page in the browser with JavaScript after load.                                             | Future chat/notification panels.                                         | 01     |
| **Hydration**                             | Attaching React behaviour to server-rendered HTML; the first client render must match the server output. | Theme script prevents a hydration-visible flash.                         | 01     |
| **React Server Component (RSC)**          | A component that runs only on the server and is not shipped to the browser.                              | `SiteHeader`, `RightRail`, static pages.                                 | 01     |
| **Client Component**                      | A component marked `"use client"` that can use state, effects and events in the browser.                 | `ThemeSwitcher`, `LocaleSwitcher`, `ToastProvider`.                      | 01     |
| **Design system**                         | Shared tokens and components that keep a product visually and behaviourally consistent.                  | `packages/ui`.                                                           | 01     |
| **Design token**                          | A named design value (colour, spacing, radius) exposed as a CSS variable.                                | `--bg`, `--surface`, `--primary`, `--focus-ring`.                        | 01     |
| **Tailwind CSS**                          | A utility-first CSS framework that generates classes from source scanning and theme variables.           | `apps/web/app/globals.css`, `@source` for the UI package.                | 01     |
| **Radix UI**                              | Unstyled, accessible React primitives for dialogs, menus, tabs, toasts, etc.                             | `packages/ui/src/components`.                                            | 01     |
| **WCAG 2.2 AA**                           | Web Content Accessibility Guidelines, level AA: the legal/quality target for the site.                   | Contrast tests, semantic HTML, keyboard focus.                           | 01     |
| **Accessibility tree**                    | The browser's model of roles, names, states and relationships exposed to assistive technology.           | Inspect in DevTools → Accessibility pane.                                | 01     |
| **axe**                                   | An automated accessibility testing engine; catches a subset of issues, not all.                          | `@axe-core/playwright` in E2E.                                           | 01     |
| **i18n**                                  | Internationalisation: designing software so it can support multiple languages and regions.               | `next-intl`, `packages/i18n`.                                            | 01     |
| **l10n**                                  | Localisation: the actual adaptation of a product for one locale.                                         | Turkish and English message files.                                       | 01     |
| **Locale**                                | A language plus regional conventions (`tr`, `en`, `tr-TR`).                                              | URL prefix and `<html lang>`.                                            | 01     |
| **ICU MessageFormat**                     | A message syntax for plurals, selects and interpolation.                                                 | `next-intl` messages.                                                    | 01     |
| **Turkish I problem**                     | Locale-sensitive casing: `i` → `İ` and `I` → `ı` in Turkish.                                             | `toLocaleUpperCase("tr-TR")` helpers.                                    | 01     |
| **hreflang**                              | Link metadata telling search engines which URL is the same page in another language.                     | `alternates.languages` in page metadata.                                 | 01     |
| **Cookie**                                | A small key/value pair stored by the browser and sent back on matching requests.                         | `nm_locale`, `nm_theme`, `nm_mode`.                                      | 01     |
| **`SameSite`**                            | Cookie attribute controlling whether it is sent on cross-site requests.                                  | Theme and locale cookies use `Lax`.                                      | 01     |
| **`HttpOnly`**                            | Cookie attribute hiding it from JavaScript.                                                              | Future session cookie `__Host-nm_session`.                               | 01     |
| **CSP** (Content Security Policy)         | Browser policy restricting which scripts, styles, images, frames and connections may load.               | `proxy.ts`, Report-Only in Phase 1.                                      | 01     |
| **Nonce**                                 | A random per-request value that authorises specific script tags under CSP.                               | `x-nonce`, theme script, Next scripts.                                   | 01     |
| **Report-Only**                           | A CSP mode that reports violations without blocking them.                                                | Phase 1 policy; enforcement in Phase 7.                                  | 01     |
| **Theme flash**                           | A visible wrong-theme frame before JavaScript applies the saved preference.                              | Prevented by the pre-paint script.                                       | 01     |
| **Progressive enhancement**               | Building a working baseline (HTML) and adding behaviour (JS) in layers.                                  | Content pages work with JavaScript disabled.                             | 01     |

## Identity, sessions and abuse controls (Phase 2)

| Term                                  | Definition                                                                                 | In netmekan                                           | Lesson |
| ------------------------------------- | ------------------------------------------------------------------------------------------ | ----------------------------------------------------- | ------ |
| **Authentication**                    | Proving who you are (password, passkey, code).                                             | Login form.                                           | 02     |
| **Authorisation**                     | Deciding what an authenticated identity may do.                                            | Roles, permissions, `@RequirePermission`.             | 02     |
| **Session**                           | Server-side record of a logged-in browser, referenced by a cookie token.                   | `sessions` table + `__Host-nm_session`.               | 02     |
| **Opaque token**                      | A random identifier with no embedded data; the server must look it up.                     | 32 random bytes, SHA-256 stored.                      | 02     |
| **JWT** (JSON Web Token)              | A signed token carrying claims; verification needs no database, revocation is hard.        | Not used for browser sessions (D5).                   | 02     |
| **Session fixation**                  | Attacking a login by forcing a known session ID, then reusing it after the victim logs in. | New token on login and after 2FA; old token revoked.  | 02     |
| **`__Host-` prefix**                  | Cookie name prefix requiring `Secure`, `Path=/` and no `Domain`.                           | Both auth cookies.                                    | 02     |
| **`SameSite=Lax`**                    | Cookie is sent on top-level navigations but not cross-site subrequests.                    | Session and CSRF cookies.                             | 02     |
| **CSRF** (Cross-Site Request Forgery) | Making a logged-in browser send an unwanted state-changing request.                        | HMAC double-submit + Origin checks.                   | 02     |
| **Double-submit cookie**              | CSRF defence comparing a token in a cookie with one in a request header.                   | `__Host-nm_csrf` + `X-CSRF-Token`.                    | 02     |
| **Origin header**                     | Browser-provided scheme+host+port of the page making the request.                          | Checked against `APP_URL`.                            | 02     |
| **`Sec-Fetch-Site`**                  | Browser metadata saying whether a request is same-origin, same-site or cross-site.         | Rejected when cross-site/same-site on unsafe methods. | 02     |
| **Password hash**                     | One-way transformation; the server stores the hash, never the password.                    | Argon2id via `@node-rs/argon2`.                       | 02     |
| **Salt**                              | Random per-password input that makes identical passwords hash differently.                 | Built into Argon2id.                                  | 02     |
| **Argon2id**                          | Memory-hard password hashing function; resists GPU cracking better than SHA-256.           | 19 MiB, 2 iterations, parallelism 1.                  | 02     |
| **Timing attack**                     | Learning secrets from how long an operation takes.                                         | `verifyOrBurn` hashes even for unknown users.         | 02     |
| **User enumeration**                  | Discovering which emails/usernames have accounts.                                          | Neutral registration response + fake hashing.         | 02     |
| **Rate limiting**                     | Restricting how many actions an identity/IP may perform in a window.                       | Valkey sliding window.                                | 02     |
| **Sliding window**                    | Rate-limit algorithm counting events in the last N seconds, not fixed clock buckets.       | Sorted set + Lua script.                              | 02     |
| **CAPTCHA**                           | A challenge that is hard for bots and easy for humans.                                     | Cloudflare Turnstile.                                 | 02     |
| **Turnstile**                         | Cloudflare's mostly invisible CAPTCHA; server verifies a token.                            | Test keys in dev, real widget before launch.          | 02     |
| **TOTP**                              | Time-based one-time password: HMAC(secret, time step) truncated to 6 digits.               | RFC 6238, 30-second period.                           | 02     |
| **HOTP**                              | Counter-based one-time password; TOTP is HOTP with time as the counter.                    | Foundation of TOTP.                                   | 02     |
| **Recovery code**                     | Single-use backup code for when the authenticator is unavailable.                          | 10 hashed codes, shown once.                          | 02     |
| **MFA**                               | Multi-factor authentication: something you know + something you have.                      | Password + TOTP.                                      | 02     |
| **Replay attack**                     | Reusing a captured valid code/request.                                                     | `last_used_step` rejects a reused TOTP code.          | 02     |
| **Step-up authentication**            | Asking for a fresh proof before a sensitive action.                                        | Password re-entry for email change/export/delete.     | 02     |
| **Passkey / WebAuthn**                | Public-key credential stored by the device/authenticator; no shared secret.                | Phase 2b, not built yet.                              | 02     |
| **HIBP k-anonymity**                  | Checking a password against a breach corpus without sending the password or full hash.     | First 5 SHA-1 chars sent; flag `HIBP_ENABLED`.        | 02     |
| **Audit log**                         | Append-only record of security-relevant actions.                                           | `audit_log`, hashed IPs.                              | 02     |
| **Idempotent job**                    | A job safe to run twice with the same result.                                              | Deletion purge, outbox jobs.                          | 02     |
| **Grace period**                      | A reversible waiting window before an irreversible action.                                 | 30-day account deletion.                              | 02     |
| **Email deliverability**              | Whether mail reaches the inbox: SPF, DKIM, DMARC, reputation.                              | Mailpit in dev; real domain in Phase 8.               | 02     |

## Files, storage and the social graph (Phase 3)

| Term                              | Definition                                                              | In netmekan                                 | Lesson |
| --------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------- | ------ |
| **Object storage**                | A service storing immutable blobs addressed by key, accessed over HTTP. | SeaweedFS via the S3 API.                   | 03     |
| **Bucket**                        | A namespace of objects in S3.                                           | `netmekan-public`, `netmekan-private`.      | 03     |
| **Key**                           | The unique path/name of an object inside a bucket.                      | `media/2026/12/<id>/128.webp`.              | 03     |
| **S3 API**                        | The de-facto HTTP API for object storage, supported by many vendors.    | `@aws-sdk/client-s3`.                       | 03     |
| **Presigned URL**                 | A time-limited URL carrying a signature that authorises one operation.  | 5-minute PUT for an upload.                 | 03     |
| **Content-Length / Content-Type** | HTTP headers describing body size and media type.                       | Signed in the presigned PUT and re-checked. | 03     |
| **MIME type**                     | A label such as `image/webp`; declarative and untrusted.                | Allow-list on upload.                       | 03     |
| **Magic bytes**                   | The first bytes of a file that identify its real format.                | `file-type` before decoding.                | 03     |
| **MIME sniffing**                 | Guessing a type from content; can turn an image into executable HTML.   | Prevented with `nosniff` + fixed type.      | 03     |
| **libvips / sharp**               | A fast image processing library and its Node binding.                   | Worker re-encode pipeline.                  | 03     |
| **EXIF**                          | Metadata embedded in photos (camera, time, GPS).                        | Stripped by re-encoding.                    | 03     |
| **GPS metadata**                  | Location coordinates inside a photo.                                    | Test asserts variants have none.            | 03     |
| **WebP / AVIF**                   | Modern image formats with better compression than JPEG/PNG.             | WebP variants now; AVIF optional.           | 03     |
| **Cover vs inside resize**        | Crop to fill an exact box vs fit within a box without upscaling.        | Avatars/banners cover; posts inside.        | 03     |
| **Perceptual hash**               | A short fingerprint of image appearance, robust to small changes.       | 64-bit average hash stored.                 | 03     |
| **Quota**                         | A per-user limit over a time window.                                    | Daily bytes by trust level.                 | 03     |
| **Orphan upload**                 | A presigned upload that was never completed/attached.                   | Deleted after 24 h by a job.                | 03     |
| **CDN**                           | A geographically distributed cache in front of storage.                 | Phase 8 for public media.                   | 03     |
| **Signed URL (read)**             | A time-limited URL granting read access to a private object.            | Future DM/dating media.                     | 03     |
| **Social graph**                  | Users as nodes and follow/block/mute edges.                             | `follows`, `blocks`, `mutes`.               | 03     |
| **Asymmetric follow**             | A follows B without B following A.                                      | Twitter/Discourse model.                    | 03     |
| **Block**                         | A one-way action with bidirectional effect: neither sees/interacts.     | Profile 404, follow 403.                    | 03     |
| **Mute**                          | Hiding someone's content without telling them.                          | Optional expiry.                            | 03     |
| **Cursor pagination**             | Paging by a stable key instead of an offset.                            | Members ordered by `(createdAt,id)`.        | 03     |
| **Composite primary key**         | A primary key made of two or more columns.                              | `(follower_id, following_id)`.              | 03     |
| **Worker queue**                  | A background job system that decouples slow work from requests.         | BullMQ `media` queue.                       | 03     |

## Databases, Markdown and search (Phase 4)

| Term                         | Definition                                                             | In netmekan                                    | Lesson |
| ---------------------------- | ---------------------------------------------------------------------- | ---------------------------------------------- | ------ |
| **Relational model**         | Data as tables with rows, columns and relationships.                   | Categories → boards → threads → posts.         | 04     |
| **Primary key**              | A column or pair that uniquely identifies a row.                       | `(thread_id, post_number)`.                    | 04     |
| **Foreign key**              | A constraint that a value must exist in another table.                 | `posts.thread_id → threads.id`.                | 04     |
| **Index**                    | A sorted structure that speeds up lookups at the cost of writes/space. | `(board_id, is_pinned, last_post_at)`.         | 04     |
| **B-tree**                   | The default PostgreSQL index for equality/range queries.               | Most forum indexes.                            | 04     |
| **Query plan**               | The database's chosen strategy for a query.                            | `EXPLAIN ANALYZE`.                             | 04     |
| **Sequential scan**          | Reading every row; fine for small/selective-poor queries.              | Seen on 4k posts.                              | 04     |
| **N+1 query**                | One query per row instead of a join/batch.                             | Avoided with `include`/batched queries.        | 04     |
| **Transaction**              | A group of writes that commit or roll back together.                   | Thread + post #1 + counters.                   | 04     |
| **ACID**                     | Atomicity, consistency, isolation, durability.                         | PostgreSQL guarantees.                         | 04     |
| **Isolation level**          | How much concurrent transactions see each other.                       | Read Committed default.                        | 04     |
| **Denormalisation**          | Storing a derived value for read speed.                                | `post_count`, `reply_count`, `reaction_count`. | 04     |
| **Counter drift**            | A cached count disagreeing with the rows.                              | Repair with a reconciliation query.            | 04     |
| **Offset pagination**        | `LIMIT/OFFSET`; slow at deep pages.                                    | Search cursor.                                 | 04     |
| **Keyset/cursor pagination** | Paging by the last seen key.                                           | Members, later feeds.                          | 04     |
| **Soft delete**              | Marking a row deleted instead of removing it.                          | `deleted_at`, quote placeholder.               | 04     |
| **Markdown**                 | A plain-text syntax that renders to HTML.                              | `body_md`.                                     | 04     |
| **CommonMark / GFM**         | The Markdown standard and GitHub's extensions.                         | Tables, task lists, strikethrough.             | 04     |
| **Sanitiser**                | A filter that removes unsafe HTML from rendered output.                | `sanitize-html` allow-list.                    | 04     |
| **Allow-list**               | Permitting only known-safe values; the opposite of a deny-list.        | Tags, attributes, URL schemes.                 | 04     |
| **XSS**                      | Injecting script into a page viewed by others.                         | XSS corpus tests.                              | 04     |
| **Stored XSS**               | A payload persisted in the database and served later.                  | Sanitised before storage.                      | 04     |
| **`rel="nofollow"`**         | Tells search engines not to endorse a link.                            | User links.                                    | 04     |
| **`tsvector`**               | PostgreSQL's normalised search document.                               | Generated columns.                             | 04     |
| **`tsquery`**                | A parsed search query.                                                 | `websearch_to_tsquery`.                        | 04     |
| **GIN index**                | An inverted index for arrays/documents.                                | `search_vector`, trigram title.                | 04     |
| **Stemming**                 | Reducing words to a root (`kitaplar` → `kitap`).                       | Turkish text search config.                    | 04     |
| **`unaccent`**               | Folding diacritics for matching.                                       | `tr_unaccent`.                                 | 04     |
| **`ts_headline`**            | Building a highlighted snippet.                                        | Escaped, only `<mark>` allowed.                | 04     |
| **JSON-LD**                  | Structured data embedded in a script tag for search engines.           | `DiscussionForumPosting`.                      | 04     |
| **Held content**             | Stored but not published until moderation.                             | `is_held` for TL0 links.                       | 04     |

## Realtime and notifications (Phase 5)

| Term                         | Definition                                                        | In netmekan                                   | Lesson |
| ---------------------------- | ----------------------------------------------------------------- | --------------------------------------------- | ------ |
| **Polling**                  | Asking the server repeatedly for updates.                         | Fallback only; not the main path.             | 05     |
| **Long polling**             | Holding a request open until an event or timeout.                 | Socket.IO fallback.                           | 05     |
| **SSE** (Server-Sent Events) | One-way server→client streaming over HTTP.                        | Not used; WebSocket chosen.                   | 05     |
| **WebSocket**                | A full-duplex connection upgraded from HTTP.                      | `/ws` Socket.IO gateway.                      | 05     |
| **Socket.IO**                | WebSocket library with fallback, rooms and reconnection.          | Realtime gateway.                             | 05     |
| **Room**                     | A named group of sockets for targeted emits.                      | `user:{id}`, `thread:{id}`.                   | 05     |
| **Handshake**                | The initial HTTP upgrade request carrying cookies and origin.     | Session + Origin checks.                      | 05     |
| **Redis adapter**            | Pub/sub bridge that shares Socket.IO events across processes.     | `@socket.io/redis-adapter`.                   | 05     |
| **Redis emitter**            | Publishes Socket.IO events from non-realtime processes.           | API/worker notifications.                     | 05     |
| **Pub/sub**                  | Publish messages to channels; subscribers receive them.           | Valkey adapter channel.                       | 05     |
| **Presence**                 | Who is online/active right now.                                   | Sorted set + heartbeat.                       | 05     |
| **Heartbeat**                | Periodic signal proving a connection is alive.                    | `presence:ping` every 30 s.                   | 05     |
| **Notification**             | A durable record of an event addressed to a user.                 | `notifications` table.                        | 05     |
| **Preference matrix**        | Per-type × channel opt-in settings.                               | `notification_preferences`.                   | 05     |
| **Grouping/batching**        | Collapsing similar notifications.                                 | `group_key` reserved; later.                  | 05     |
| **Unread count**             | Number of notifications not yet read.                             | Bell badge/API.                               | 05     |
| **Idempotency**              | Repeating an operation has the same effect as once.               | Jobs, reactions, read state.                  | 05     |
| **At-least-once delivery**   | A message may be delivered more than once; consumers deduplicate. | Queue semantics.                              | 05     |
| **Backoff**                  | Waiting longer between retries.                                   | Socket reconnect; BullMQ exponential backoff. | 05     |
| **Outbox pattern**           | Write an event in the same transaction as the data; relay later.  | `outbox_events` + relay.                      | 05     |
| **Digest**                   | A batched email summarising events.                               | Deferred email channel.                       | 05     |
| **`List-Unsubscribe`**       | Email header enabling one-click unsubscribe.                      | Deferred with email.                          | 05     |

## Trust, safety and administration (Phase 6)

| Term                    | Definition                                                       | In netmekan                                    | Lesson |
| ----------------------- | ---------------------------------------------------------------- | ---------------------------------------------- | ------ |
| **Moderation**          | Decisions about whether content/behaviour violates rules.        | Reports, held content, sanctions.              | 06     |
| **Report**              | A user's claim that something violates the rules.                | `reports` row, idempotent per reporter/target. | 06     |
| **Queue**               | A work list for moderators.                                      | Reports + held content tabs.                   | 06     |
| **Claim**               | Taking ownership of a queue item to avoid double work.           | `assignee_id` + `triaged`.                     | 06     |
| **Sanction**            | A consequence applied to a user.                                 | note/warning/mute/suspension/ban.              | 06     |
| **Mute**                | Cannot write; can read.                                          | `assertCanPost`.                               | 06     |
| **Suspension**          | Temporary loss of access; sessions revoked.                      | `users.status = suspended`.                    | 06     |
| **Ban**                 | Permanent loss of access.                                        | `users.status = banned`.                       | 06     |
| **Appeal**              | A request to review a moderation decision.                       | Deferred workflow.                             | 06     |
| **Held content**        | Stored but not published until review.                           | `is_held` on threads/posts.                    | 06     |
| **Word filter**         | Pattern matching to block/flag text.                             | Global/board filters.                          | 06     |
| **Normalisation**       | Folding case, accents, separators and leetspeak before matching. | `normalizeFilterText`.                         | 06     |
| **False positive**      | A legitimate item caught by a filter.                            | Why `flag` beats `block` sometimes.            | 06     |
| **RBAC**                | Role-based access control.                                       | member/moderator/admin/owner.                  | 06     |
| **ABAC**                | Attribute-based access control.                                  | Future scoped board moderation.                | 06     |
| **Scoped role**         | A role limited to a board/group/room.                            | Planned `board_moderator`.                     | 06     |
| **Audit log**           | Append-only record of privileged actions.                        | `audit_log`.                                   | 06     |
| **Least privilege**     | Giving only the permissions needed.                              | Moderator cannot manage flags.                 | 06     |
| **404 vs 403**          | Hiding existence vs denying access.                              | Admin returns 404 to non-staff.                | 06     |
| **Reputation**          | A score derived from community actions.                          | Ledger + cached total.                         | 06     |
| **Reputation farming**  | Gaming the score with collusion/self-actions.                    | Self-checks, caps later.                       | 06     |
| **Badge**               | A non-permission achievement marker.                             | `badges`, `user_badges`.                       | 06     |
| **Trust level**         | Earned permission tier (TL0–TL4).                                | Links/images/quotas.                           | 06     |
| **Shadow limit**        | Content visible only to author/mods.                             | Deferred moderation tool.                      | 06     |
| **Law 5651**            | Turkish internet content regulation.                             | Legal request workflow ⚖️.                     | 06     |
| **KVKK**                | Turkish personal data protection law.                            | Data export/deletion/consents.                 | 02/06  |
| **Transparency report** | Public aggregate moderation statistics.                          | Later.                                         | 06     |
| **Feature flag**        | Runtime on/off switch for a module/experiment.                   | `feature_flags`, admin toggle.                 | 06     |

## Production readiness (Phase 7)

| Term                     | Definition                                           | In netmekan                            | Lesson |
| ------------------------ | ---------------------------------------------------- | -------------------------------------- | ------ |
| **CSP**                  | Browser policy restricting resource origins.         | Enforced in `proxy.ts`.                | 07     |
| **Nonce**                | Per-request random value authorising inline scripts. | Next scripts + JSON-LD.                | 07     |
| **`strict-dynamic`**     | CSP mode trusting scripts loaded by nonced scripts.  | Script chunks.                         | 07     |
| **Report-Only**          | CSP mode that reports but does not block.            | Used in Phases 1–6.                    | 07     |
| **HSTS**                 | Header forcing HTTPS for a period.                   | Production only.                       | 07     |
| **`nosniff`**            | Stops MIME sniffing.                                 | All responses.                         | 07     |
| **Clickjacking**         | Framing a site to trick clicks.                      | `X-Frame-Options` + `frame-ancestors`. | 07     |
| **Permissions-Policy**   | Disables browser APIs per origin.                    | Camera/mic/geolocation off.            | 07     |
| **ASVS**                 | OWASP Application Security Verification Standard.    | Checklist in docs/security.            | 07     |
| **OWASP Top 10**         | Common web risk categories.                          | Mapped in lesson.                      | 07     |
| **Dependency audit**     | Checking packages for known vulnerabilities.         | `pnpm audit` + overrides.              | 07     |
| **SEO**                  | Making pages discoverable/indexable.                 | Metadata, sitemap, robots.             | 07     |
| **robots.txt**           | Crawler instructions.                                | Environment-aware route.               | 07     |
| **Sitemap**              | List of canonical URLs for crawlers.                 | `app/sitemap.ts`.                      | 07     |
| **Canonical**            | Preferred URL for a page.                            | Metadata alternates.                   | 07     |
| **hreflang**             | Language/region alternates for a URL.                | tr/en pairs.                           | 07     |
| **JSON-LD**              | Structured data in a script tag.                     | Thread/Profile/WebSite.                | 07     |
| **Open Graph**           | Metadata for link previews.                          | OG image route.                        | 07     |
| **LCP**                  | Largest Contentful Paint.                            | Performance target.                    | 07     |
| **INP**                  | Interaction to Next Paint.                           | Performance target.                    | 07     |
| **CLS**                  | Cumulative Layout Shift.                             | Performance target.                    | 07     |
| **Core Web Vitals**      | Google's UX metrics (LCP/INP/CLS).                   | Lighthouse.                            | 07     |
| **Lighthouse**           | Automated performance/a11y/SEO audit.                | Local production build.                | 07     |
| **Cookieless analytics** | Counting visits without persistent identifiers.      | Umami plan + daily_metrics.            | 07     |
| **Daily metric**         | A per-day aggregate row.                             | `daily_metrics`.                       | 07     |
| **Prometheus**           | Metrics format/scraper.                              | `/metrics` text.                       | 07     |
| **RPO / RTO**            | Max data loss / recovery time.                       | Backup runbook.                        | 07     |
| **Restore drill**        | Restoring a backup to prove it works.                | `restore-drill.sh`.                    | 07     |
| **PWA**                  | Installable web app with offline support.            | Manifest + service worker.             | 07     |
| **Manifest**             | JSON describing app name/icons/display.              | `manifest.ts`.                         | 07     |
| **Service worker**       | Background script intercepting fetches.              | `public/sw.js`.                        | 07     |
| **Offline fallback**     | A page shown when the network fails.                 | `/[locale]/offline`.                   | 07     |
| **security.txt**         | Standard vulnerability-contact file.                 | `public/.well-known`.                  | 07     |
| **KVKK**                 | Turkish data protection law.                         | Privacy draft ⚖️.                      | 02/07  |

## Add later

Terms are added at the end of the phase that introduces them: cookies and CSRF
in depth (Phase 2), indexes and query plans (Phase 4), pub/sub (Phase 5), CSP
enforcement (Phase 7), TLS certificates and DNS records (Phase 8), and so on.
