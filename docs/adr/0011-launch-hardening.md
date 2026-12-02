# 0011: Launch hardening, SEO, analytics and PWA scope

Status: accepted
Date: 2026-12-03

## Context

Phase 7 is the launch-readiness pass: enforce the browser security policy, prove
headers and dependencies are clean, make public pages discoverable, add
privacy-friendly metrics, fill legal drafts, add a minimal PWA, and prove backups
restore. Several items depend on owner decisions (domain, legal review, Umami,
error tracker, production Turnstile), so the code must leave clean seams instead
of guessing.

## Options considered

1. **Keep CSP Report-Only** until deployment. Rejected: Phases 1–6 produced
   reports, the app works under enforcement in E2E, and the longer a policy stays
   report-only the less likely it is to be enforced. We enforce now and keep the
   report endpoint.
2. **Umami now vs later.** Umami is self-hosted, needs a service/subdomain and an
   owner decision on hosting. We implemented the internal `daily_metrics` layer
   and `/metrics`; the Umami adapter is a Phase 8/22 add-on.
3. **Sentry/GlitchTip now vs a no-op seam.** Error tracking needs an account and
   DSN. Structured logs + request IDs exist; the SDK integration is documented as
   an owner-blocked item.
4. **Full service worker caching vs offline-only.** Caching authenticated pages
   or API responses risks stale/private data. The worker caches only static
   assets and the offline page, with network-first navigation.
5. **Legal text written as final vs draft.** Legal wording is ⚖️ owner/lawyer
   work. We provide structured drafts with explicit DRAFT notices and a working
   5651 intake form; the owner must review before launch.
6. **Lighthouse CI vs manual run.** Lighthouse CI needs a stable production-like
   environment; Phase 7 documents the manual command and Phase 8 adds CI on the
   deployed environment.

## Decision

- **CSP:** enforce `Content-Security-Policy` with per-request nonce and
  `strict-dynamic`; keep `report-uri`; `style-src` keeps `'unsafe-inline'` for
  React/Tailwind. JSON-LD scripts carry the nonce.
- **Headers:** `nosniff`, `DENY` frames, strict referrer policy, permissions
  policy, COOP; HSTS only in production. E2E asserts the headers.
- **Dependencies:** root `pnpm-workspace.yaml` overrides `ws` and `effect` to
  patched versions; `pnpm audit --audit-level high` is the gate. Moderate
  findings are tracked.
- **SEO:** `robots.ts` is environment-aware; `sitemap.ts` includes static pages,
  boards and recent threads with hreflang; private routes are `noindex`.
  JSON-LD: WebSite/SearchAction on home, ProfilePage/Person on profiles,
  DiscussionForumPosting on threads; default OG image route.
- **Metrics:** `/api/v1/metrics` exposes Prometheus text (optional
  `METRICS_TOKEN`); `daily_metrics` is computed by a daily worker job and shown
  in the admin dashboard.
- **PWA:** manifest + 192/512/maskable icons + apple touch icon; service worker
  caches the offline pages and static assets, network-first for navigations.
  Registration only in production.
- **Legal:** privacy, terms, rules, cookies, security, accessibility and 5651
  pages have structured drafts and a public 5651 form. They remain marked DRAFT
  until ⚖️ review.
- **Backups:** `infra/scripts/backup.sh` (custom-format dump, 7-day retention)
  and `restore-drill.sh` (throwaway database). The drill was run successfully in
  development; the runbook documents the production restore.
- **ASVS:** `docs/security/asvs-l2-checklist.md` records status and known gaps.

## Consequences

Easier: launch checks are executable or documented; search engines get a clean
sitemap/robots/JSON-LD; metrics and backups have owners; the PWA is small and
safe. Harder: enforcing CSP means any new third-party script must be added
deliberately; a single-device service worker cache can confuse development if
registered (we only register in production); legal drafts still need human
review.

**Owner-blocked / deferred:** domain and VPS, legal approval ⚖️, Umami and error
tracker accounts, production Turnstile keys, ZAP full scan after deployment,
Lighthouse CI, admin 2FA enforcement, external uptime monitoring, and the
production Caddy/S3 media path.

## Learning note

Launch readiness is mostly **proof**: a header test proves CSP, a restore drill
proves the backup, an audit proves dependencies, a sitemap proves discoverability,
and a legal draft proves the team knows what needs review. The code is the easy
part; the proof is what makes a launch responsible.
