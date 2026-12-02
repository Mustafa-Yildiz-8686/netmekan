# 0003: Health endpoints and the development same-origin proxy

Status: accepted
Date: 2026-12-02

## Context

The plan requires liveness and readiness probes (`/healthz`, `/readyz`) and a
same-origin deployment behind Caddy (decision D4). In development the browser
talks to `localhost:3000`, while the API is on `localhost:4000`; Caddy is not
running locally. Without a proxy, every browser call would need CORS and a
different cookie/origin model from production.

## Options considered

1. Enable CORS in the API for development. Easy, but dev and production then
   differ in an area (cookies, CSRF, origin checks) where differences are
   dangerous.
2. Run Caddy locally as well. Most faithful, but one more container and a TLS
   certificate to manage on a RAM-constrained machine.
3. **Next.js rewrites in development** (chosen): `/api/*` proxies to the API,
   exactly like Caddy will in production.

## Decision

- Liveness and readiness live at the **API root**: `GET /healthz`, `GET /readyz`.
  They are excluded from the `/api/v1` global prefix. They are cheap and safe to
  expose.
- All business endpoints live under `/api/v1`.
- `apps/web/next.config.ts` rewrites `/api/:path*` to `API_INTERNAL_URL/api/:path*`,
  with explicit rewrites for `/api/healthz` and `/api/readyz` to the API root.
- In production Caddy performs the equivalent routing and terminates TLS.

## Consequences

Easier: browser code always calls same-origin `/api/...`; cookies and CSRF will
behave the same in dev and production. Harder: a misconfigured
`API_INTERNAL_URL` breaks every browser call; the Next rewrite layer must stay
in sync with the Caddy route. Tests should assert the public paths.

## Learning note

"Same-origin" means scheme + host + port are identical. Cookies marked
`SameSite=Lax` and CSRF origin checks are much simpler when everything is one
origin. A development proxy is not cosmetic: it makes the security model you
test locally the same one you deploy.
