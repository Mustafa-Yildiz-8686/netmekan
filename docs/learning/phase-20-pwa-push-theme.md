# PWA push and themes

> **What you will understand:** how a browser push subscription works, why VAPID
> keys are a server secret, and how a second theme can reuse every component.

## 1. Push is a three-party flow

```mermaid
sequenceDiagram
    participant Browser
    participant API
    participant PushService as Browser push service
    Browser->>API: subscribe(endpoint, p256dh, auth)
    API->>PushService: encrypted push (VAPID signed)
    PushService-->>Browser: push event
    Browser->>Browser: service worker shows notification
```

The API never talks to the device directly. It sends an encrypted payload to the
endpoint the browser obtained from its push service. VAPID identifies the site
to that service; the private key stays on the server.

A subscription is per **browser profile/device**, not per person. A phone and a
laptop are two rows. Dead endpoints return 404/410 and are removed.

## 2. Permission is a user gesture

`Notification.requestPermission()` must run from a click. The page asks only
after the user presses “Bildirimleri aç”. If permission is denied, the UI says
so; it cannot ask again automatically.

Without VAPID keys the feature is disabled, not broken: `/me/push/key` reports
`enabled=false`, and the UI explains that an admin must configure it.

## 3. Service worker responsibilities

- cache the offline pages and static assets;
- receive `push` events and show a notification;
- handle `notificationclick` by focusing an existing tab or opening the URL.

The service worker is not a place for secrets or business rules. It runs on the
user's machine and can be inspected.

## 4. Themes are tokens, not forks

`modern` and `portal` share components. A theme switches CSS variables
(`--bg`, `--surface`, `--primary`, radii, shadows). The cookie is read by an
inline script before first paint to avoid a flash.

Rules:

- both light and dark variants;
- AA contrast for text and focus rings;
- no layout changes that break keyboard order;
- no copied branding/art from a commercial product.

## 5. What we built

- Push subscription table, subscribe/unsubscribe/test endpoints, web-push
  sending with dead-endpoint cleanup.
- Service worker push/notification click handlers.
- `/me/push` page with permission, subscribe and test.
- Portal theme tokens plus switcher entry, light/dark variants.
- VAPID env placeholders documented in `.env.example`.

**Deferred:** automatic push on notifications, device management UI, key
rotation runbook, cross-theme automated contrast checks, per-type push prefs.

## 6. Check yourself

- Why is a push subscription per device rather than per account?
- What happens if the VAPID private key leaks?
- Why must permission be requested from a click?
- What should happen to a 410 response from a push endpoint?
- Why do themes use tokens instead of separate component copies?
- Which contrast pairs must be checked in a new theme?
