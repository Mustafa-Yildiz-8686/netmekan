# 06: UI, UX and design system

## 1. Design direction

- **Base theme "Modern"** (default): clean modern social style, airy cards, a central feed, a left navigation rail, and a right column for context widgets. Comparable in feel to current Discourse/Reddit, with more personality.
- **Second theme "Portal 2005"** (Phase 20): retro-modern portal with dense, information-rich modules (online counter, hot topics, latest entries, poll widget, shoutbox, news ticker), signatures shown, avatars with frames, classic forum table layout for board lists. Modern spacing and typography underneath.
- Every theme has **light and dark** variants and respects `prefers-color-scheme` by default (user override: system / light / dark).
- Themes are **pure token sets + optional layout variants**. No component forks per theme; layout variants switch via `data-layout="portal"` where needed.
- Later themes (backlog): "Pixel" (desktop-OS nostalgia), "Minimal", "High contrast" (accessibility theme; recommended early).

## 2. Design tokens (CSS variables)

Defined in `packages/ui/tokens/<theme>.css`, applied by `<html data-theme="modern" data-mode="dark">`.

| Group | Tokens (examples) |
|---|---|
| Colour (semantic) | `--bg`, `--bg-elevated`, `--surface`, `--surface-2`, `--border`, `--text`, `--text-muted`, `--primary`, `--primary-contrast`, `--accent`, `--success`, `--warning`, `--danger`, `--info`, `--focus-ring`, `--link`, `--link-visited`, `--selection` |
| Typography | `--font-sans` (Inter or system UI; must support Turkish glyphs), `--font-mono`, `--font-display`, sizes `--text-xs…--text-3xl`, line heights |
| Spacing | 4-px scale `--space-1…--space-12` |
| Radius | `--radius-sm/md/lg/full` (Portal 2005 uses small radii) |
| Elevation | `--shadow-1…3` |
| Motion | `--duration-fast/normal`, `--easing`; all set to 0 under `prefers-reduced-motion` |
| Density | `--density` (comfortable / compact), user-selectable |

Colour contrast for every token pair used for text must meet **WCAG AA (4.5:1 normal, 3:1 large/UI)**; a unit test computes contrast for each theme.

## 3. Layout and navigation

```
┌────────────────────────────────────────────────────────────────────┐
│ [logo netmekan]   [ global search……………… ]   [+ Create] 🔔 💬 (avatar)│  ← top bar
├───────────┬──────────────────────────────────────┬─────────────────┤
│ Home      │  page content                        │ context widgets │
│ Forum     │  (feed, board, thread, entry list…)  │ (online users,  │
│ Sözlük    │                                      │  trending, poll,│
│ Chat      │                                      │  events, wiki   │
│ News      │                                      │  panel…)        │
│ Debate    │                                      │                 │
│ Games     │                                      │                 │
│ Cinema    │                                      │                 │
│ Market    │                                      │                 │
│ Learn     │                                      │                 │
│ Events    │                                      │                 │
│ Groups    │                                      │                 │
│ (Dating)  │                                      │                 │
│ ───────── │                                      │                 │
│ TR/EN ☀/☾ │                                      │                 │
├───────────┴──────────────────────────────────────┴─────────────────┤
│ footer: About · Contact · Rules · Privacy (KVKK) · Terms · Cookies ·│
│ Accessibility · Status · Credits (TMDB/JustWatch/Wikipedia) · RSS  │
└────────────────────────────────────────────────────────────────────┘
```

- **Mobile:** bottom tab bar (Home, Forum, Chat, Notifications, Me), left rail becomes a drawer, right column becomes collapsible sections below content.
- Modules hidden by feature flags disappear from navigation automatically.
- "+ Create" menu: new thread, sözlük entry, poll, listing, event, debate, watch party (context-aware).
- Skip link "İçeriğe geç / Skip to content" as first focusable element.

## 4. Page map (information architecture)

Locale prefix `/tr` or `/en` omitted below.

| Area | Routes |
|---|---|
| Home | `/` (personalised feed for members; portal overview for visitors) |
| Auth | `/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`, `/2fa`, `/logout` |
| Users | `/u/:username` (tabs: activity, posts, entries, reviews, games, badges, about), `/u/:username/followers`, `/following` |
| Settings / dashboard | `/me` (dashboard), `/settings/profile`, `/settings/account`, `/settings/security` (password, 2FA, passkeys, sessions), `/settings/privacy`, `/settings/notifications`, `/settings/appearance` (theme, mode, density, language), `/settings/ai` (keys, bots), `/settings/data` (export, delete), `/me/bookmarks`, `/me/drafts`, `/me/subscriptions`, `/me/wallet`, `/me/orders` |
| Forum | `/forum`, `/forum/c/:category`, `/forum/b/:board`, `/forum/t/:publicId-:slug?page=N`, `/forum/new`, `/forum/tags/:tag`, `/forum/latest`, `/forum/unread`, `/forum/top?period=week` |
| Sözlük | `/sozluk`, `/sozluk/:topicSlug--:publicId`, `/sozluk/entry/:publicId`, `/sozluk/gundem` (trending), `/sozluk/debe` (best of yesterday), `/sozluk/random` |
| Chat | `/chat`, `/chat/dm/:id`, `/chat/r/:roomSlug`, `/chat/rooms` (directory) |
| News | `/news`, `/news/:category`, `/news/item/:publicId`, `/news/articles/:slug`, `/newsletter`, `/newsletter/confirm`, `/newsletter/unsubscribe` |
| Polls | `/polls`, `/polls/:id` |
| Debate | `/debate`, `/debate/:publicId`, `/debate/new`, `/debate/live` |
| Games | `/games`, `/games/:key` (play), `/games/:key/leaderboard`, `/games/chess`, `/games/chess/lobby`, `/games/match/:publicId`, `/games/tournaments`, `/games/tournaments/:id`, `/u/:username/games` |
| Cinema | `/cinema`, `/cinema/movie/:tmdbId-:slug`, `/cinema/tv/:tmdbId-:slug`, `/cinema/tv/:id/season/:n`, `/cinema/person/:id`, `/cinema/watch/:sourceId` (player), `/cinema/parties`, `/cinema/party/:publicId`, `/cinema/lists/:id`, `/u/:username/watchlist`, `/cinema/public-domain` |
| Market | `/market`, `/market/c/:category`, `/market/l/:publicId-:slug`, `/market/new`, `/market/my`, `/shop` (points cosmetics), `/supporter` (sandbox checkout) |
| Learn | `/learn`, `/learn/courses/:slug`, `/learn/courses/:slug/:lesson`, `/learn/flashcards`, `/learn/flashcards/:deckId`, `/learn/student` (student hub), `/learn/student/:university` |
| Events | `/events`, `/events/:publicId`, `/events/calendar`, `/events/new` |
| Groups | `/groups`, `/groups/:slug` |
| Dating | `/tanisma` (`/dating` in en): discover, matches, profile, safety center |
| Search | `/search?q=&type=&board=&author=&from=&to=&sort=` |
| Notifications | `/notifications` |
| Static | `/about`, `/contact`, `/rules`, `/privacy` (KVKK aydınlatma metni), `/terms`, `/cookies`, `/accessibility`, `/credits`, `/security` (disclosure), `/faq`, `/how-its-built` (links to learning docs), `/status` (link to external status page), `/legal/5651` (identification and notice-and-takedown contact) |
| Admin | `/admin` (separate layout; see features/06) |
| System | `/sitemap.xml`, `/robots.txt`, `/manifest.webmanifest`, `/sw.js`, `/rss/*.xml` (public feeds of latest threads, news, entries), `/.well-known/security.txt`, `/offline` |

## 5. Core components (packages/ui)

Button, IconButton, Link, Input, Textarea, Select, Combobox, Checkbox, Radio, Switch, DatePicker, Dialog, Drawer, Popover, Tooltip, DropdownMenu, Tabs, Accordion, Toast, Alert, Badge, Avatar (with frame + online dot), UserCard (hover card), Card, Pagination, InfiniteList, Skeleton, EmptyState, ErrorState, Spinner, ProgressBar, Table (sortable, responsive), Breadcrumbs, MarkdownEditor (toolbar, preview, mention autocomplete, emoji picker, image paste/drag upload, draft autosave), SafeHtml, ReactionBar, PollWidget, ReportDialog, ConfirmDialog, ThemeSwitcher, LocaleSwitcher, NotificationBell, CommandPalette (Ctrl/Cmd-K), KeyboardShortcutsHelp (`?`), VideoPlayer, WikiPanel, CountdownTimer, ChatPanel.

Each component: keyboard accessible, ARIA per WAI-ARIA Authoring Practices, Storybook-like visual catalogue page at `/dev/ui` (dev only) or Ladle.

## 6. Interaction patterns

- **Optimistic updates** for reactions, bookmarks, follows; rollback on error with toast.
- **Live updates** without jumping: "3 new replies, click to load" banners rather than auto-inserting content that shifts layout.
- **Keyboard shortcuts** (Discourse-style): `j/k` next/previous post, `r` reply, `l` like, `/` search, `g h` home, `?` help; disable-able in settings.
- **Infinite scroll** only for feeds/chat; numbered pagination for forum threads and sözlük topics (SEO + old-forum feel); always with "back to position" restore.
- **Empty states** that invite action and explain the module.
- **Destructive actions** need confirm dialogs; undo for soft actions (delete own post within 10 s).
- **Content warnings:** spoilers (`>! text`), NSFW-ish/offensive (Urban Dictionary) collapsed.

## 7. Accessibility (WCAG 2.2 AA)

- Semantic landmarks (`header`, `nav`, `main`, `aside`, `footer`), one `h1` per page, logical heading order.
- All interactive elements reachable and operable by keyboard; visible focus (`:focus-visible` ring with 3:1 contrast); focus trapped in dialogs and restored after close.
- Target size ≥ 24×24 px (2.5.8); no reliance on drag alone (2.5.7): drag-to-reorder has button alternatives.
- Live regions for chat messages, notifications, game moves (`aria-live="polite"`, throttled).
- Forms: labels, descriptions, error messages linked with `aria-describedby`, errors summarised at top; no CAPTCHA puzzle (Turnstile is mostly invisible; provide fallback contact).
- Media: trailers have captions when the provider supplies them; images require alt text prompt on upload (optional but encouraged, AI-free).
- Games: accessible alternatives where possible (chess move input by text `e2e4`; screen-reader announcements); arcade games marked as not screen-reader accessible with explanation.
- `lang` attribute per page and per user-content block when language differs.
- Accessibility statement page with contact for issues.
- Testing: axe in Playwright for each page, manual keyboard walkthrough per phase, screen-reader smoke test (Orca on Ubuntu / NVDA) before launch.

## 8. Internationalisation and localisation

- Messages in `packages/i18n/messages/{tr,en}/*.json` per module namespace; ICU MessageFormat for plurals (`{count, plural, one {# yanıt} other {# yanıt}}`).
- Dates: relative ("3 dakika önce") with absolute in `title`/`<time datetime>`; timezone from user setting, default `Europe/Istanbul`.
- Numbers/currency: `Intl.NumberFormat('tr-TR', {style:'currency', currency:'TRY'})`.
- Turkish casing/sorting: `localeCompare(…, 'tr')`, `toLocaleLowerCase('tr-TR')`; search normalises `ı/i`, diacritics via `unaccent` for fuzzy matching while keeping exact matches higher.
- User content has a `lang` field (auto-detected with `franc`/`cld`, user-correctable) used for search config and `lang` attributes; feeds can filter by language.
- Translation workflow: English and Turkish keys added together; CI check fails on missing keys; glossary of product terms (`entry`, `başlık`, `sözlük`, `pano`/`board`) in `packages/i18n/GLOSSARY.md` for consistent tone (friendly, informal "sen" in Turkish UI).

## 9. SEO (see also features/19)

- `generateMetadata` per page: title template `%s · netmekan`, description, canonical, `alternates.languages` (hreflang tr/en/x-default), Open Graph + Twitter cards (generated OG images for threads/entries/titles with `next/og`), JSON-LD (`DiscussionForumPosting`, `Comment`, `Person`, `Event`, `Movie`/`TVSeries` (reviews), `Course`, `Product`/`Offer` for listings, `BreadcrumbList`, `WebSite` with `SearchAction`).
- Semantic HTML, fast LCP (< 2.5 s), CLS < 0.1, INP < 200 ms.
- `noindex` for search results pages, user settings, chat, dating, thin pages (empty boards), and private content.
