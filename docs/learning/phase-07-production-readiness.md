# Phase 7 — Production readiness

> **What you will understand after this lesson:** how Content Security Policy
> actually works, what the security headers buy, how search engines discover and
> index pages, what Core Web Vitals measure, how privacy-friendly analytics can
> work without cookies, and what a service worker does.

"Works on my machine" is not launch readiness. Phase 7 is about the properties a
site needs when real people, crawlers and attackers show up: a tight browser
security policy, discoverable pages, measurable performance, privacy-respecting
analytics, legal pages, backups that restore, and a basic offline experience.

---

## 1. Content Security Policy in depth

CSP is an HTTP header that tells the browser which origins may load scripts,
styles, images, fonts, frames and connections. It is the last line of defence
when an XSS payload slips through.

netmekan now sends an **enforcing** policy:

```http
content-security-policy: default-src 'self';
  script-src 'self' 'nonce-…' 'strict-dynamic';
  style-src 'self' 'unsafe-inline';
  img-src 'self' data: blob: https://image.tmdb.org …;
  connect-src 'self' https://challenges.cloudflare.com ws: http://localhost:*;
  frame-src https://www.youtube-nocookie.com https://challenges.cloudflare.com;
  object-src 'none'; base-uri 'self'; form-action 'self';
  frame-ancestors 'none'; upgrade-insecure-requests;
  report-uri /api/v1/csp-report
```

Key ideas:

- **Nonce + strict-dynamic.** Every Next.js script gets a random per-request
  nonce. `strict-dynamic` lets those trusted scripts load their own chunks
  without listing every URL. Inline `<script>` without the nonce is blocked.
  JSON-LD scripts must also carry the nonce; ours do.
- **`object-src 'none'`** kills plugins/Flash-era embeds.
- **`base-uri 'self'`** prevents an injected `<base>` from rewriting relative
  URLs.
- **`frame-ancestors 'none'`** is the modern replacement for `X-Frame-Options`
  (we send both).
- **Report-Only first, then enforce.** We collected reports during Phases 1–6,
  fixed what they showed, then switched the header. If you enforce on day one
  without reports, you break features silently.
- **`style-src 'unsafe-inline'`** is a deliberate compromise because React and
  Tailwind use inline styles; script-src is the dangerous one. Tightening styles
  is a later project.

Debugging: DevTools → Console shows blocked resources with the policy that
blocked them; the `report-uri` endpoint stores reports. A CSP that is too strict
is visible immediately; one that is too loose is invisible until an incident.

---

## 2. Security headers beyond CSP

| Header                         | Value                                      | Why                                               |
| ------------------------------ | ------------------------------------------ | ------------------------------------------------- |
| `X-Content-Type-Options`       | `nosniff`                                  | Stops MIME sniffing turning an image into HTML/JS |
| `X-Frame-Options`              | `DENY`                                     | Clickjacking defence (legacy pair for CSP)        |
| `Referrer-Policy`              | `strict-origin-when-cross-origin`          | Limits URL leakage to other sites                 |
| `Permissions-Policy`           | `camera=(), microphone=(), geolocation=()` | Disables powerful APIs we do not use              |
| `Cross-Origin-Opener-Policy`   | `same-origin`                              | Isolates the browsing context                     |
| `Strict-Transport-Security`    | `max-age=63072000; includeSubDomains`      | Production only; forces HTTPS                     |
| `Cross-Origin-Resource-Policy` | `same-origin` (optional)                   | Blocks cross-origin embedding of responses        |

Test them with:

```bash
curl -sI http://localhost:3000/tr | grep -iE 'content-security|strict-transport|x-frame|x-content|referrer|permissions'
```

Securityheaders.com grades these once the site is public; locally you verify the
headers exist and the E2E test asserts the important ones.

---

## 3. OWASP Top 10, mapped to netmekan

| Risk                          | Where it is handled                                            |
| ----------------------------- | -------------------------------------------------------------- |
| A01 Broken access control     | `@RequirePermission`, service-level checks, admin 404          |
| A02 Cryptographic failures    | Argon2id, AES-GCM for TOTP, hashed sessions, TLS in production |
| A03 Injection                 | Zod, Prisma, `websearch_to_tsquery`, Markdown sanitiser        |
| A04 Insecure design           | ADRs, threat model, rate limits, quotas, grace periods         |
| A05 Security misconfiguration | Validated env, headers, CSP, no default secrets                |
| A06 Vulnerable components     | `pnpm audit`, pinned versions, supply-chain policy             |
| A07 Auth failures             | Sessions, CSRF, MFA, lockout/CAPTCHA, HIBP                     |
| A08 Integrity failures        | CI, lockfile, signed releases later                            |
| A09 Logging failures          | Structured logs, audit log, request IDs, `/metrics`            |
| A10 SSRF                      | `SafeHttpClient` for feed/user URLs (Phase 10)                 |

The list is a checklist, not a guarantee. The value is asking "where is this
handled, and what test proves it?"

---

## 4. SEO mechanics

Search engines need three things: **discoverable URLs**, **crawlable HTML**, and
**signals about duplicates/language**.

- **`robots.txt`** — environment-aware. Development disallows everything; a
  production build allows public pages and disallows `/admin`, `/me`,
  `/notifications`, `/search`, `/api`.
- **Sitemap** — a list of canonical URLs with `lastModified` and hreflang
  alternates. netmekan's sitemap includes static pages, board URLs and recent
  threads. It is a snapshot, not a database dump; keep it under ~50k URLs and
  use a sitemap index beyond that.
- **Canonical** — each page declares its preferred URL. `?page=N` canonicals
  should point to the page itself; filtered/sorted variants may canonicalise to
  the clean URL.
- **hreflang** — tells Google that `/tr/x` and `/en/x` are translations, not
  duplicates.
- **Structured data (JSON-LD)** — `DiscussionForumPosting` for threads,
  `ProfilePage`/`Person` for profiles, `WebSite` + `SearchAction` for the site.
  It is machine-readable metadata, not a ranking trick.
- **Server-rendered content** — thread pages and profiles render meaningful HTML
  on the server; client components add interactivity. If a crawler sees an empty
  shell, the content is invisible.
- **Noindex private pages** — `/me`, `/notifications`, `/search`, admin.

Open Graph/Twitter cards control how links look in chat apps. netmekan has a
default OG image route; later each thread can have a generated card.

---

## 5. Core Web Vitals and performance

Google's Core Web Vitals:

- **LCP** (Largest Contentful Paint): when the main content appears. Target
  < 2.5 s.
- **INP** (Interaction to Next Paint): responsiveness to taps/keys. Target
  < 200 ms.
- **CLS** (Cumulative Layout Shift): visual stability. Target < 0.1.

Practical levers:

- Server-render the content; avoid client fetch waterfalls for first paint.
- Optimise images: correct dimensions, modern formats (WebP/AVIF), lazy loading
  below the fold, `sizes`/`srcset`.
- Cache immutable assets for a year; hashed filenames make that safe.
- Keep JS small. Check the build output (`First Load JS`) and the bundle
  analyzer before adding heavy client libraries.
- Avoid layout shift from images without dimensions, fonts without
  `font-display`, and late banners.

`pnpm build` prints route sizes; `npx lighthouse` on a local production build
gives a full report. Run it on home, a thread and a profile with mobile
emulation.

---

## 6. Privacy-friendly analytics

The plan uses **Umami** (cookieless) plus internal metrics:

- **No cookies, no fingerprinting.** A daily-rotating hash of IP + user agent +
  salt counts unique visitors without identifying them across days. The salt
  rotates, so yesterday's hash cannot be linked to today's.
- **Aggregates only.** Page views, referrers, countries, devices, custom events.
  No per-user browsing history.
- **Self-hosted/own-domain script** so ad blockers do not break the site and CSP
  stays tight.
- **Internal `daily_metrics`** from our own database: signups, active users,
  content volume, reports, sanctions. This is product health, not surveillance.
- **Do Not Track / consent.** Cookieless aggregate analytics is usually exempt
  from cookie consent, but the privacy notice still describes it (⚖️ legal
  review).

netmekan Phase 7 implements `daily_metrics` and `/metrics`; Umami is owner
infrastructure (Phase 8/22) because it needs a service and a subdomain.

---

## 7. Observability: logs, metrics, traces

- **Logs** answer "what happened to this request?" Structured JSON + request id.
- **Metrics** answer "how is the system behaving over time?" Counters/gauges,
  low cardinality. `/metrics` exposes users, threads, posts, reports, outbox lag,
  sanctions, uptime.
- **Traces** answer "where did this slow request spend time?" Not implemented;
  OpenTelemetry is a later step.

Alerts should be symptoms (error rate, latency, queue lag), not every log line.
A dashboard nobody reads is decoration.

---

## 8. PWAs and service workers

A PWA is a normal website plus:

- **Manifest** (`/manifest.webmanifest`): name, icons, theme colour, display
  mode. It lets the browser install the site.
- **Service worker** (`/sw.js`): a script that can cache assets and handle
  offline navigation. netmekan caches the offline pages and static assets,
  network-first for documents.
- **Offline page**: a useful message instead of the browser's dinosaur.
- **HTTPS**: required for service workers (localhost is exempt for development).

A service worker is powerful and dangerous: a bad cache can serve stale HTML
forever. Version the cache, clean old caches on activate, and avoid caching
authenticated API responses. The netmekan worker only caches static assets and
the offline page.

---

## 9. Backups and restore drills

A backup is not a backup until you restore it. netmekan's scripts:

```bash
./infra/scripts/backup.sh          # pg_dump custom format, 7-day retention
./infra/scripts/restore-drill.sh   # restore into a throwaway DB, count rows
```

The drill is safe: it creates `netmekan_restore_check`, restores, prints counts,
and drops it. Production must copy dumps off-site and test restores on a
schedule. RPO/RTO targets belong in the runbook.

---

## 10. Operating launch readiness

```bash
# Headers
curl -sI http://localhost:3000/tr | grep -iE 'content-security|x-frame|referrer|permissions'

# Robots/sitemap
curl -s http://localhost:3000/robots.txt
curl -s http://localhost:3000/sitemap.xml | head

# Metrics (optional bearer token in production)
curl -s http://localhost:4000/api/v1/metrics

# Dependency audit
pnpm audit --audit-level high

# Backup drill
./infra/scripts/backup.sh && ./infra/scripts/restore-drill.sh
```

Common failures:

| Symptom                          | Likely cause                                            |
| -------------------------------- | ------------------------------------------------------- |
| Page blank after CSP enforcement | inline script without nonce; check console              |
| Images blocked                   | `img-src` missing the media origin                      |
| CSP reports flood                | third-party script/iframe not allowed; add or remove it |
| Sitemap contains private URLs    | generation forgot the route filters                     |
| Lighthouse low LCP               | large hero image or client-rendered content             |
| Restore drill fails              | dump/version mismatch; check `pg_restore` output        |

---

## 11. Project Manager corner

### Acceptance criteria

- CSP is enforced (not Report-Only) and the app works with keyboard-only flows.
- Headers are asserted by a test, not checked by hand once.
- `robots.txt` disallows private routes in production.
- Sitemap contains canonical public URLs with hreflang.
- `pnpm audit --audit-level high` is clean.
- A restore drill succeeds and the runbook is current.
- Lighthouse ≥ 90 on home/thread/profile (mobile) with no serious axe issues.
- Legal pages are marked draft until ⚖️ approval.

### Questions for review

1. What breaks if CSP is enforced without a nonce?
2. Which URLs must never appear in the sitemap?
3. What is the RPO, and what happens to data written after the last dump?
4. Which analytics data is personal data under KVKK?
5. Who approves the legal text, and when?
6. What is the rollback plan for a bad deploy?
7. Which headers depend on HTTPS, and where is TLS terminated?

### Risks

| Risk                  | Mitigation                                 |
| --------------------- | ------------------------------------------ |
| CSP breaks site       | Report-Only first, nonce, E2E              |
| SEO duplicate content | Canonical + hreflang + robots              |
| Privacy complaint     | Cookieless aggregate analytics + notice ⚖️ |
| Bad backup            | Off-site copy + scheduled restore drill    |
| Stale service worker  | Versioned cache + network-first documents  |
| Admin exposure        | 404 + noindex + 2FA (gap)                  |

---

## 12. What we built and deferred

**Built:** enforced CSP with nonces and report collector; security headers and an
E2E header test; `security.txt`; dependency overrides for high-severity
advisories; `/metrics` Prometheus endpoint; daily metrics table/job and admin
table; robots/sitemap/manifest; OG image; JSON-LD for home/profiles; PWA icons,
offline page and service worker registration; legal draft pages (privacy, terms,
rules, cookies, security, accessibility, 5651) and public legal intake form;
backup/restore scripts and a successful drill; ASVS checklist and runbook.

**Deferred (owner-blocked):** legal text approval ⚖️, domain/VPS, Umami/error
tracker accounts, production Turnstile keys, ZAP full scan after deployment,
Lighthouse CI, admin 2FA enforcement, and external monitoring.

**The trade-off:** every production feature adds an operational dependency. A
service worker can make the site feel instant or serve yesterday forever; a CSP
can stop XSS or break checkout. The discipline is to measure, stage and keep a
rollback path.

---

## 13. Hands-on experiments

1. Open DevTools → Console and look for CSP violations; then inspect the
   `content-security-policy` response header.
2. Run `curl -sI` on a page and identify every security header.
3. Open `/sitemap.xml` and `/robots.txt`; verify private routes are absent.
4. Build and run Lighthouse on `/tr`, a thread and a profile. Compare LCP/CLS.
5. Stop the API and reload a cached page; the service worker shows the offline
   page for navigations.
6. Run the backup script, delete a row in a throwaway DB, restore the drill, and
   verify the row is back in the restored copy.
7. Run `pnpm audit --audit-level high` and read the advisory paths.
8. Check `/metrics` and explain each gauge.

---

## 14. Check yourself

- Why is `script-src` more important than `style-src`?
- What is the difference between CSP Report-Only and enforcing?
- Why does a sitemap need canonical URLs and hreflang?
- What do LCP, INP and CLS measure?
- How can analytics count unique visitors without cookies?
- What is the difference between a log and a metric?
- Why is a service worker a security/operational risk?
- Why is a restore drill required if backups run nightly?
