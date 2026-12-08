# 0024: Web push subscriptions and a second theme

Status: accepted
Date: 2026-12-08

## Context

The PWA shell, manifest, offline page and install icons already exist. Phase 20
adds push notifications and the nostalgic Portal theme.

## Decision

- **Push subscriptions** are per browser endpoint (`push_subscriptions`), not
  per user only: one user can have several devices. Endpoints are unique; a
  re-subscribe upserts. VAPID keys are optional env values. Without them the API
  reports `enabled=false`, the UI explains it and nothing is sent.
- **Sending** uses `web-push` with the stored p256dh/auth keys. A 404/410
  response deletes the dead subscription. Only a test endpoint is wired; generic
  notification fan-out will call the same service.
- **Service worker** keeps the existing offline cache and adds `push` and
  `notificationclick` handlers. Notification payloads carry a URL; clicks focus
  an existing tab or open a new one.
- **Portal theme** is a second token set under `[data-theme="portal"]`, with
  light/dark variants. It changes colours, radii and shadows only; layout and
  components stay shared. The theme cookie is read before first paint.
- **Accessibility:** both themes keep text/background pairs at AA contrast; the
  theme switcher exposes checkmarks and translated labels. Portal is not a copy
  of any commercial UI; it is an original palette.

## Consequences

Easier: push can be enabled per device without code changes; themes are a
cookie + token set. Harder: no automatic push on new notifications yet, no
subscription management UI (list/remove devices), no VAPID key rotation runbook,
and no automated cross-theme contrast test for Portal. Real push requires the
owner to generate VAPID keys and set them in the environment.
