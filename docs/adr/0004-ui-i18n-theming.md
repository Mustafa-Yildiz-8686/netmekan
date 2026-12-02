# 0004: UI package, locale delivery and no-flash theming

Status: accepted
Date: 2026-12-02

## Context

Phase 1 had to deliver a design system, two locales, theme persistence without
a flash, accessible components and a CSP-compatible shell. The plan already
settles the broad choices (Tailwind v4, Radix-based components, next-intl,
locale-prefixed URLs, token-based theming), but several implementation details
had to be decided.

## Options considered

1. **Build components inside `apps/web`.** Fastest, but the design system would
   be tied to Next.js and impossible to reuse in future admin or Portal layouts.
2. **Publish a compiled UI package.** Clean consumption, but an extra build step
   and harder hot reload for a one-person project.
3. **Workspace source package (`packages/ui`)** (chosen): the package exports
   TypeScript source, Next transpiles it, Tailwind scans it with `@source`.

For locale delivery, the alternatives were a custom proxy that redirects every
request manually, or next-intl's tested middleware. The middleware won, wrapped
with our CSP/security header logic.

## Decision

- `packages/ui` owns design tokens (`tokens/modern.css` + `src/tokens.ts`) and
  accessible primitives built on Radix UI, `class-variance-authority`, `clsx`
  and `tailwind-merge`. Tokens are mirrored in TS so a unit test can compute
  WCAG contrast ratios on every pair.
- Theme state uses two cookies: `nm_theme` (`modern`) and `nm_mode`
  (`system|light|dark`). The proxy does not read them; a tiny
  `beforeInteractive` script applies `data-theme`/`data-mode` before paint. The
  script is nonce-tagged and therefore CSP-compatible.
- Locale routing is `/tr` and `/en` via next-intl's middleware. Messages live in
  `packages/i18n/src/messages/{tr,en}.json`; a key-completeness check runs in
  tests. The proxy forwards the negotiated locale in `x-locale` so root-level
  error pages can pick the right language.
- CSP starts as `Content-Security-Policy-Report-Only`, with a per-request nonce.
  The proxy puts the nonce in `x-nonce`, sets the request CSP header so Next.js
  nonces its own scripts, and sets the response Report-Only header. Reports go
  to `/api/v1/csp-report`.
- The global 404 is `app/global-not-found.tsx`, a full HTML document. Next 16
  renders `notFound()` inside its own `__next_error__` shell that bypasses the
  root layout; returning a complete document is the only way to keep the `<html>`
  language attribute and the theme on the 404 page. Static pages therefore use
  explicit routes (not a catch-all `[slug]`), so an unknown URL is genuinely
  unmatched and reaches `global-not-found`.

## Consequences

Easier: components and translations are reusable; tokens are testable; the shell
has no theme flash; the CSP work starts now rather than after the UI is written.
Harder: the UI package is source-only, so any future non-Next consumer needs a
bundler; `@source` must keep pointing at it; theme cookies must be documented in
the cookie policy (done in the Phase 1 skeleton). Watch: the Report-Only CSP will
produce reports from Next dev tools (`unsafe-eval`); do not enforce until Phase 7
after reviewing them.

## Learning note

A "theme" is not a CSS file; it is a contract between the server, the first
paint and every component. The cookie tells the server nothing here because the
page is rendered dynamically and the script runs before paint; the important
property is that the _first_ HTML and the code that hydrates it agree. The
nonce is the same idea for security: the browser only runs scripts that carry a
value the server generated for this request.
