# Lesson 01: Rendering, design systems, accessibility and two languages

> Phase 1 · Reading time ~40 min · Prerequisites: Lesson 00
>
> Phase 0 made the system exist. Phase 1 made it feel like netmekan: a real
> shell, a tested design system, light/dark themes, Turkish and English, static
> pages, error pages and a component gallery.

## 1. The big picture

A modern web page is assembled in at least two places. The **server** produces
HTML, the **browser** parses it, downloads CSS and JavaScript, and then
**hydrates** the page so it becomes interactive. If the two disagree, users see
a flash, a broken layout, or a button that does nothing.

Phase 1 is about that handshake. The `/tr` page is rendered on the server with
Turkish messages and the current health data. The browser receives HTML that
already contains the heading and cards. Then React attaches event handlers to
the theme switcher and language switcher. A tiny script in `<head>` has already
set `data-mode="dark"` from a cookie before the first paint, so dark-mode users
never see a white flash.

Two additional concerns ride along:

- **Accessibility** is not a later polish step. Semantic HTML, heading order,
  labels, focus rings and contrast are cheaper to build in than to retrofit.
- **Internationalisation** is not just translation. It changes routing
  (`/tr/...` vs `/en/...`), metadata, date/number formatting, the `lang`
  attribute, and even letter casing (the Turkish `İ` problem).

## 2. Concepts from zero

### 2.1 HTML, CSS and JavaScript

- **HTML** describes structure and meaning: headings, navigation, forms,
  articles. Its elements carry semantics that screen readers and search engines
  use.
- **CSS** describes presentation: colours, spacing, layout, motion.
- **JavaScript** describes behaviour: event handlers, client-side state,
  network requests, animations.

A page that works without JavaScript is more robust. netmekan's home page and
static pages render their content on the server; JavaScript is needed only for
interactive controls. Try disabling JavaScript in DevTools and reloading `/tr`:
the content is still there.

### 2.2 Rendering strategies

| Strategy                                  | Where HTML is produced               | When it is fresh | Example in netmekan                     |
| ----------------------------------------- | ------------------------------------ | ---------------- | --------------------------------------- |
| **SSR** (server-side rendering)           | Server, per request                  | Every request    | Home page with live health cards        |
| **SSG** (static site generation)          | Build time                           | Until rebuild    | Static page skeletons could be prebuilt |
| **ISR** (incremental static regeneration) | Build time + background revalidation | After a TTL      | Future board lists                      |
| **CSR** (client-side rendering)           | Browser, after JS loads              | On demand        | Future chat panel, notifications        |

The App Router can mix these per route. A page is **dynamic** when it reads
request-specific data such as `headers()` or calls `fetch` with `no-store`. Our
locale layout reads `x-nonce`/`x-locale` headers and the home page fetches health,
so those routes are dynamic.

**Hydration** is the process where React takes the server-produced HTML and
attaches behaviour. React expects the first client render to match the server
HTML. A mismatch produces a hydration error and sometimes a visible re-render.
That is why the theme script sets `data-mode` before React starts: if the server
rendered `data-mode="light"` and the browser immediately changed it after
hydration, dark-mode users would see a flash.

### 2.3 React Server Components (the idea)

Next.js App Router distinguishes:

- **Server Components**: run only on the server; can read databases, headers and
  secrets; their code is not sent to the browser.
- **Client Components**: marked `"use client"`; run in the browser, can use
  state, effects and event handlers.

Our `SiteHeader` is a Server Component that fetches translations. `ThemeSwitcher`
and `LocaleSwitcher` are Client Components because they need clicks and browser
cookies. The `ToastProvider` is a Client Component because it holds a list of
open toasts.

Rule of thumb: push `"use client"` to the leaves. A page should not become a
client bundle just because one button is interactive.

### 2.4 Design systems and tokens

A **design system** is the shared vocabulary of a product: colours, spacing,
type, radii, shadows, motion, and the components built from them. It prevents
each page from inventing its own button.

A **design token** is a named value, usually a CSS variable:

```css
--bg: #f4f6f8;
--surface: #ffffff;
--text: #101828;
--primary: #0f766e;
--primary-contrast: #ffffff;
--focus-ring: #0f766e;
```

Components never hard-code `#0f766e`; they use `var(--primary)`. A theme is then
just another set of values for the same names. Dark mode is not a separate
component tree; it is `[data-mode="dark"] { --bg: #0b1220; ... }`.

`packages/ui/src/tokens.ts` mirrors the CSS values so a test can compute contrast
ratios. The CSS and TS files must stay in sync; the test catches colour changes
that break accessibility, not file drift. A future improvement is generating the
CSS from the TS source.

**Tailwind CSS v4** turns tokens into utility classes through `@theme inline`:

```css
@theme inline {
  --color-surface: var(--surface);
  --color-foreground: var(--text);
  --color-primary: var(--primary);
}
```

Now `bg-surface`, `text-foreground` and `bg-primary` work, and switching
`data-mode` changes them without recompiling CSS.

### 2.5 Accessible components

**WCAG 2.2 AA** is the target. Four principles (POUR):

- **Perceivable**: text alternatives, contrast, captions.
- **Operable**: keyboard, focus, enough time, no seizure-inducing flashing.
- **Understandable**: labels, consistent navigation, error messages.
- **Robust**: valid HTML, correct roles, works with assistive technology.

The **accessibility tree** is what the browser exposes to screen readers: roles
(button, heading, navigation), names ("Close", "Search"), states (expanded,
disabled), and relationships. A `<div onClick>` looks clickable to a mouse but is
not a button in the accessibility tree. We use real `<button>`, `<a>`, `<nav>`,
`<main>`, `<label>` and Radix primitives that implement the WAI-ARIA patterns.

Examples from `packages/ui`:

- `Button` is a real `<button>` with `type`, disabled and focus styles.
- `Input` uses `useId()` to link `<label>`, hint and error through `htmlFor` and
  `aria-describedby`; errors get `role="alert"` and `aria-invalid`.
- `Dialog` uses Radix Dialog: focus trap, Escape to close, focus restore, and a
  required `DialogTitle`.
- `Pagination` uses `<nav>`, `<ul>`, `aria-current="page"` and accessible
  previous/next labels.
- `Toast` uses a live region so screen readers announce it without stealing
  focus.

**Automated tests are necessary, not sufficient.** axe catches maybe 30–50 % of
real issues. It cannot tell whether the reading order makes sense or whether a
keyboard user can complete a task. That is why the phase gate also requires a
manual keyboard walk-through.

### 2.6 Internationalisation

**i18n** is making software able to adapt to languages and regions. **l10n** is
the actual adaptation for one locale. A **locale** is a language plus regional
conventions: `tr`, `en`, `tr-TR`, `en-GB`.

netmekan uses:

- Locale-prefixed URLs: `/tr/...`, `/en/...`. The prefix is explicit, cacheable
  and crawlable; `/` redirects based on cookie, browser language, then default
  `tr`.
- `next-intl` for message lookup, ICU formatting and navigation helpers.
- Messages in `packages/i18n/src/messages/{tr,en}.json`, grouped by namespace
  (`Common`, `Nav`, `Home`, `Errors`…).
- A completeness test that flattens both JSON trees and fails if a key exists in
  one locale but not the other. This is the cheapest way to stop "translation
  drift".
- `hreflang` alternates in metadata: search engines learn that `/tr/about` and
  `/en/about` are the same page in different languages.

**ICU MessageFormat** handles plurals and selects:

```json
{ "replies": "{count, plural, =0 {yanıt yok} one {# yanıt} other {# yanıt}}" }
```

Turkish often uses the singular after a number ("3 yanıt"), but the plural rule
still matters for other languages and for `=0` special cases.

**The Turkish I problem.** In Unicode, `i` uppercases to `I` in English but to
`İ` in Turkish; `I` lowercases to `i` in English but to `ı` in Turkish. Code that
does `username.toUpperCase()` produces wrong Turkish identifiers and search
keys. Use `toLocaleUpperCase("tr-TR")` / `toLocaleLowerCase("tr-TR")`; netmekan
exports `toLocaleUpperCase` / `toLocaleLowerCase` from `@netmekan/i18n` and tests
them.

### 2.7 Cookies, first look

A **cookie** is a small key/value string the server asks the browser to store and
send back on subsequent requests to the same scope. Attributes matter:

- `Path=/` — sent to all paths.
- `Max-Age` / `Expires` — lifetime.
- `SameSite=Lax` — not sent on most cross-site POSTs; good default for CSRF
  defence.
- `Secure` — HTTPS only (required in production).
- `HttpOnly` — JavaScript cannot read it; used for session tokens, **not** for
  theme preferences.
- `__Host-` prefix — forces `Secure`, `Path=/`, no `Domain`; used for session
  cookies in Phase 2.

netmekan stores appearance preferences in `nm_theme` (`modern`) and `nm_mode`
(`system|light|dark`). They are readable by JavaScript because the pre-paint
script needs them. They are not secrets. The language preference is
`nm_locale`, managed by the next-intl middleware.

Storing the theme in `localStorage` would also work, but the server could not see
it, and a synchronous script would still be needed to avoid a flash. A cookie is
sent to the server automatically, is easy to inspect in DevTools, and is the
format the plan already chose.

### 2.8 CSP nonces and Report-Only

A **Content Security Policy** tells the browser which sources may load scripts,
styles, images, frames and connections. A **nonce** is a random value generated
per request and added to both the CSP header and the `<script>` tag. Only scripts
carrying the current nonce run, which blocks injected scripts that do not know
it.

During Phase 1 the policy is **Report-Only**: the browser sends violation reports
but does not block. This lets us find code that would break before enforcing in
Phase 7. The proxy generates the nonce, forwards it in `x-nonce`, and sets the
request CSP header so Next.js can nonce its own scripts. The inline theme script
uses the same nonce. Reports go to `/api/v1/csp-report`.

## 3. How it works in netmekan

### 3.1 A request to `/tr`

```mermaid
sequenceDiagram
    participant B as Browser
    participant P as proxy.ts
    participant R as Root layout
    participant L as [locale] layout
    participant Page as Home page
    B->>P: GET /tr (Accept-Language: tr)
    P->>P: next-intl middleware checks locale/cookie/header
    P->>P: generate nonce + CSP, set x-nonce, x-locale
    P->>R: render
    R->>R: <html lang="tr">, theme script, globals.css
    R->>L: children
    L->>L: validate locale, load messages, providers
    L->>Page: children
    Page->>Page: fetch API health on the server
    Page-->>B: HTML with heading, cards, locale links, nonce-tagged scripts
```

The actual response headers from the dev proxy include:

```http
content-security-policy-report-only: default-src 'self'; script-src 'self' 'nonce-…' 'strict-dynamic' 'unsafe-eval'; …
x-nonce: NGI0NTMzMGYt…
x-locale: tr
x-content-type-options: nosniff
referrer-policy: strict-origin-when-cross-origin
permissions-policy: camera=(), microphone=(), geolocation=()
cross-origin-opener-policy: same-origin
x-frame-options: DENY
```

In development the CSP includes `'unsafe-eval'` and `ws:` because Next's HMR and
React refresh need them. Production omits both (ADR 0004).

### 3.2 Root layout and locale layout

`app/layout.tsx` owns `<html>`, `<body>`, global CSS and the pre-paint theme
script. It reads `x-locale` so even the 404 shell has `lang="tr"` or `lang="en"`.

`app/[locale]/layout.tsx` validates the locale, loads messages, and mounts:

- `NextIntlClientProvider` (only the namespaces client components need).
- `ToastProvider`.
- Skip link, header, left rail, main content, right rail, footer, mobile nav.

The 404 is `app/global-not-found.tsx` — a complete HTML document. Next 16 renders
`notFound()` inside an internal `__next_error__` shell that bypasses the root
layout; returning a full document is the only way to keep the language attribute
and theme. This was a real debugging finding in Phase 1.

### 3.3 The no-flash theme script

The script runs before first paint:

```js
var mode = read("nm_mode") || "system";
var theme = read("nm_theme") || "modern";
var dark =
  mode === "dark" || (mode === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
document.documentElement.dataset.mode = dark ? "dark" : "light";
document.documentElement.dataset.modePreference = mode;
document.documentElement.dataset.theme = theme;
```

`ThemeSwitcher` then updates the cookie and the data attributes when the user
chooses. The cookie is `SameSite=Lax`, one year, path `/`. The server renders
`data-mode="light"`; the script corrects it before paint; React hydrates with
`suppressHydrationWarning` on `<html>` because the attribute differs from the
server value by design.

### 3.4 Messages and the completeness check

`packages/i18n/src/check.ts` flattens both JSON trees and compares keys. In this
phase it reports **217 keys in both locales**. The check runs in `pnpm test`, so
a missing English string fails CI before a user sees a raw key.

Client components receive only the namespaces they need (`Common`, `Nav`,
`Theme`, `A11y`, `Errors`, `DevUi`), not the entire message tree. Server
components still have all messages through the request config. This keeps the
HTML payload smaller and makes the client/server boundary explicit.

### 3.5 Tokens and components

`packages/ui/tokens/modern.css` defines light and dark values. The contrast test
checks:

- text on background and surface ≥ 4.5:1;
- muted text on both ≥ 4.5:1;
- primary text on primary ≥ 4.5:1;
- success, warning, danger and link on surface ≥ 4.5:1;
- focus ring on background ≥ 3:1.

All 22 checks pass in both modes. The components use the tokens, so a theme
change is a data attribute, not a component rewrite.

## 4. Why this design (and not another)

**Next.js SSR/RSC instead of a client-only SPA.** Content pages need fast first
paint, SEO and accessible no-JS fallbacks. Server rendering gives all three. A
client-only React app would ship a large JS bundle and an empty HTML shell.

**next-intl instead of a hand-rolled dictionary.** Routing, negotiation,
alternate links, ICU formatting and client/server integration are easy to get
subtly wrong. next-intl is mature, App-Router-native and keeps translations in
plain JSON. The trade-off is one more framework to learn and a middleware layer.

**Radix primitives instead of custom dialogs/tabs.** Focus management, Escape
handling, ARIA wiring and portal behaviour are hard. Radix is unstyled and
accessible; we own the appearance. The trade-off is more dependencies and a
larger bundle, but only on pages that use those components.

**CSS variables + Tailwind v4 instead of a runtime CSS-in-JS library.** Tokens
are inspectable in DevTools, themes switch without re-rendering React, and there
is no runtime style computation. The trade-off is that class strings are long
and Tailwind must scan the UI package (`@source`).

**Cookie instead of localStorage for theme.** The pre-paint script needs a
synchronous value; cookies are available before paint and visible in DevTools.
The trade-off is that cookies travel with requests (a few bytes) and must be
documented in the cookie policy.

**Report-Only CSP from day one.** Building CSP-compatible code later is painful:
inline scripts, third-party widgets and eval-based tooling all break. Starting
in Report-Only surfaces problems early without blocking users.

**If netmekan had 1,000× more users**, the shell would remain the same but the
delivery would change: static pages prebuilt and served from a CDN, locale
messages loaded per namespace, component CSS split per route, and the CSP report
collector moved to a dedicated log pipeline. The token and component boundaries
make those changes possible.

## 5. What can go wrong

**Hydration mismatch.** Server HTML says one thing, first client render says
another. Symptoms: console errors, flicker, lost focus. Causes: `Date.now()` in
render, random values, reading `localStorage` during render, browser-only APIs.
Fix: read browser state in `useEffect` or before paint, and keep server/client
props identical.

**Theme flash.** The server cannot know a cookie-only preference unless it reads
the cookie. We solve it with a pre-paint script, not with a `useEffect` (which
runs after paint). If the script is blocked by CSP, users see a flash; hence the
nonce.

**Locale redirect loops.** A matcher that redirects `/api` or `/healthz` to
`/tr/api` can break monitoring. Our proxy matcher excludes `api`, `healthz`,
`_next`, `_vercel` and paths with a dot. Locale cookies and `Accept-Language`
must agree or the redirect can ping-pong; next-intl handles the precedence.

**Translation drift.** A key added to Turkish but not English shows a raw key or
falls back. The completeness check turns this into a failing test.

**Contrast regressions.** A designer changes `--text-muted` to a prettier but
lighter grey; text drops below 4.5:1. The token test catches it before merge.
Automated tests cannot judge whether the design _feels_ right.

**Heading order and landmarks.** Using `<h3>` because it looks smaller breaks
the document outline. Use CSS for size, HTML for structure. One `<h1>` per page;
sections get `<h2>`.

**CSP breaks inline scripts.** If the nonce is missing from an inline script, the
browser blocks it under enforcement. Report-Only hides the breakage until Phase 7. Check reports, not just the console.

**axe is not a certificate.** It cannot detect bad alt text, confusing link text,
keyboard traps in custom widgets, or reading order. Manual keyboard and screen
reader testing remains mandatory.

**A real incident to learn from:** in 2021, a widely used JavaScript library
(`colors`) was sabotaged by its maintainer, breaking builds across the industry.
Design systems and dependency choices are supply-chain decisions. Pin versions,
review new packages, and keep a lockfile.

## 6. Try it yourself (no coding)

1. **Disable JavaScript.** DevTools → Settings → Debugger → Disable JavaScript,
   reload `/tr`. The page content and links still work; the theme switcher and
   language switcher do not. This is progressive enhancement.
2. **Inspect the accessibility tree.** DevTools → Elements → Accessibility pane.
   Select the header: it should be a `banner` landmark, the nav a `navigation`,
   the main content a `main`. Select the search input: it has a name even though
   it is disabled.
3. **Change the theme cookie.** Application → Cookies → `nm_mode=dark`, reload.
   The page is dark before any interaction. Delete the cookie; it follows the OS
   preference.
4. **Watch the language switch.** Go to `/tr/about`, click `EN`. The URL becomes
   `/en/about`, the `<html lang>` changes, and the heading changes. No full page
   reload is required by the design, but the URL is shareable.
5. **Read the CSP header.** `curl -I http://localhost:3000/tr`. Find the nonce
   in `content-security-policy-report-only` and in a `<script nonce="…">` tag in
   the HTML. They must match.
6. **Run axe.** `pnpm test:e2e` runs axe on the shell and static pages. Open the
   Playwright HTML report and read any violation's `helpUrl`.
7. **Break contrast on purpose.** In DevTools, set `--text-muted` to `#bbbbbb` on
   `:root`. The page still renders, but `pnpm --filter @netmekan/ui test` would
   fail. This is the difference between a visual preference and a contract.
8. **Test keyboard focus.** Press Tab from the top of `/tr`. The skip link should
   appear first, then the logo, search, buttons and navigation. Every focus ring
   must be visible.

## 7. Project-manager corner

**How to specify this work.** "The site has a design system with tokens, light
and dark modes, two locales, and accessible static pages" is too vague. A
testable brief: "Given a saved dark-mode cookie, the first paint is dark; `/tr`
and `/en` render the same page in the right language; every page passes axe at
serious/critical; the theme persists across reloads; the language switcher
preserves the route; all keys exist in both locales."

**How to review the output.** Look at:

- The token file and the contrast test — are the numbers real?
- The `proxy.ts` matcher — does it accidentally catch `/api` or `/healthz`?
- The theme script — does it run before paint, and is it nonce-tagged?
- The message files — are keys identical, and is the Turkish natural?
- The component gallery — can you keyboard through dialog, tabs and menu?
- The E2E report — which pages were checked, and with which impact threshold?

**Risks to ask about.** "What happens with JavaScript disabled?" "What if a
translation is missing?" "What if the CSP nonce is missing?" "Does the 404 page
have a language?" "Which parts are only tested by axe, and which need a human?"
"Who owns the visual design once the AI stops?"

**Effort.** Phase 1 is deceptively large: tokens, eleven components, layout,
mobile navigation, i18n infrastructure, two locales, fourteen static pages,
error pages, CSP and tests. The AI session delivered it in one pass, but the
owner should still spend 15–20 minutes on the manual checklist and a keyboard
walk-through.

## 8. Quiz

<details>
<summary>1. What is hydration?</summary>

The process where React attaches behaviour to server-rendered HTML in the
browser. The first client render must match the server HTML; otherwise React
reports a hydration mismatch and may re-render.
</details>

<details>
<summary>2. Why does the theme script run in `<head>` rather than `useEffect`?</summary>

`useEffect` runs after paint, so dark-mode users would see a light flash. The
inline head script sets `data-mode` before the first paint.
</details>

<details>
<summary>3. Why is `nm_mode` not `HttpOnly`?</summary>

The pre-paint JavaScript must read it. `HttpOnly` would hide it from JavaScript.
Session tokens, by contrast, should be `HttpOnly` because JavaScript has no
legitimate need to read them.
</details>

<details>
<summary>4. What is the difference between SSR and SSG?</summary>

SSR builds HTML on every request; SSG builds it once at build time and serves the
same HTML until a rebuild. ISR is SSG plus background revalidation after a TTL.
</details>

<details>
<summary>5. Why do we test message-key completeness?</summary>

A missing key in one locale causes raw keys or silent fallbacks. Flattening both
JSON trees and comparing keys makes translation drift a failing test instead of a
production surprise.
</details>

<details>
<summary>6. What is the Turkish I problem?</summary>

Unicode casing is locale-sensitive: `i` uppercases to `İ` in Turkish, `I`
lowercases to `ı`. Using the default `toUpperCase()` produces wrong usernames
and search keys. Use `toLocaleUpperCase("tr-TR")`.
</details>

<details>
<summary>7. What does a CSP nonce do?</summary>

It is a random per-request value placed in the CSP header and on allowed script
tags. The browser runs only scripts with the matching nonce, blocking injected
scripts that do not know it.
</details>

<details>
<summary>8. Why is the CSP Report-Only in Phase 1?</summary>

To collect violations without breaking users while the UI is still being built.
Enforcement comes in Phase 7 after reviewing reports and removing incompatible
code.
</details>

<details>
<summary>9. Why does the 404 page use `global-not-found.tsx`?</summary>

Next 16 renders `notFound()` inside an internal error shell that bypasses the
root layout. A full HTML document in `global-not-found.tsx` keeps `lang`,
theme tokens and the site's 404 content under our control.
</details>

<details>
<summary>10. Why is axe not enough?</summary>

axe catches a subset of mechanical issues (missing labels, contrast, landmarks).
It cannot judge reading order, whether alt text is meaningful, keyboard task
completion, or screen-reader announcements. Manual testing is still required.
</details>

## 9. Glossary additions

SSR, SSG, ISR, CSR, hydration, React Server Component, client component, design
system, design token, Tailwind, Radix UI, WCAG 2.2, accessibility tree, axe,
i18n, l10n, locale, ICU MessageFormat, Turkish I problem, hreflang, cookie,
`SameSite`, `HttpOnly`, CSP, nonce, Report-Only, theme flash, progressive
enhancement. All are in [`glossary.md`](glossary.md).

## 10. Go deeper

- Next.js, _Server and Client Components_ — https://nextjs.org/docs/app/getting-started/server-and-client-components
- web.dev, _Rendering on the Web_ — https://web.dev/articles/rendering-on-the-web
- W3C, _WCAG 2.2 Quick Reference_ — https://www.w3.org/WAI/WCAG22/quickref/
- MDN, _Using HTTP cookies_ — https://developer.mozilla.org/en-US/docs/Web/HTTP/Cookies
- next-intl documentation — https://next-intl.dev/docs
- OWASP, _Content Security Policy Cheat Sheet_ — https://cheatsheetseries.owasp.org/cheatsheets/Content_Security_Policy_Cheat_Sheet.html
