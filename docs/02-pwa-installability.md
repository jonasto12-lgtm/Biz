# 02 · Making the app installable (PWA) and when a native wrapper is needed

## What the browsers require

From MDN, "Making PWAs installable":

- Served over **HTTPS** (or `localhost` / `127.0.0.1` in development). Netlify gives every site HTTPS by default.
- A web app manifest linked from every page: `<link rel="manifest" href="/manifest.webmanifest">`.
- Required manifest members for Chromium browsers (Chrome, Edge, Samsung Internet on Android):
  - `name` or `short_name`
  - `icons` with at least a **192px and a 512px** icon
  - `start_url`
  - `display` and/or `display_override` (we use `standalone`)
  - `prefer_related_applications` false or absent
- A service worker is **not strictly required** for installability, but "many PWAs use service workers to provide an offline experience". We ship one for the offline fallback.

## iPhone (iOS Safari and others)

- iOS 16.3 and earlier: install only from **Safari** → Share → Add to Home Screen.
- iOS 16.4 and later: install from the Share menu in **Safari, Chrome, Edge, Firefox and Orion**.
- iOS does **not** fire `beforeinstallprompt`, so there is no in-page install button. Show a short "Share → Add to Home Screen" hint on iOS instead.
- Add `<meta name="apple-mobile-web-app-capable" content="yes">`, `<link rel="apple-touch-icon" href="/icons/apple-touch-icon-180.png">` and a `theme-color` meta so the home-screen icon and status bar look right.

## Android (Chrome)

- When the manifest criteria are met, Chrome shows an install option in the menu and fires `beforeinstallprompt`. The app captures it and shows its own "Install app" button.
- Provide a `maskable` icon so the launcher can crop it cleanly.

## Our manifest

```json
{
  "name": "Business Deal Analyzer",
  "short_name": "Deal Analyzer",
  "description": "Buy-side screening for SDVOSB, ROBS and SBA 7(a) acquisitions.",
  "start_url": "/",
  "scope": "/",
  "display": "standalone",
  "background_color": "#0b1220",
  "theme_color": "#0b1220",
  "icons": [
    { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png" },
    { "src": "/icons/icon-512-maskable.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
```

## Offline behaviour

From MDN "Offline and background operation": a service worker controls the pages and handles `fetch` events. Our plan:

- **Precache** the app shell (HTML, CSS, JS, icons, the scoring module) on `install`.
- **Cache-first** for the shell, so the analyzer opens with no signal. The scoring and SBA math run fully in the browser, so a deal can be analyzed offline.
- **Network-first with cache fallback** for `/api/govcon` (USAspending results). Offline, show the last cached rating for that NAICS with its date, or "GovCon data unavailable offline".
- **Never cache** `/api/agents*`, `/api/auth*` or anything behind login.
- Bump a `CACHE_VERSION` constant on each release and delete old caches in `activate`.
- Chrome may stop an idle service worker after about 30 seconds and caps `waitUntil()` at about 5 minutes, so the worker must not do long work.

## When to use a native wrapper such as Capacitor instead

A PWA is enough for this app. A wrapper (Capacitor, or a Trusted Web Activity on Android) is worth it only when you need:

- a listing in the **Apple App Store or Google Play**;
- native APIs the web does not offer on iOS (for example background tasks, rich contacts or file-system access, some Bluetooth);
- reliable background sync or scheduled work on iOS;
- in-app purchases.

None of those apply to a deal analyzer. Push notifications for "really good" deal alerts could be a later reason; web push works on installed iOS 16.4+ PWAs, so even that does not force a wrapper.

## Checklist (used by QA)

- [ ] Lighthouse/DevTools shows the manifest with no errors and both icon sizes.
- [ ] Service worker registered and controlling the page.
- [ ] Airplane mode: the installed app opens and the analyzer computes a score.
- [ ] iPhone: Share → Add to Home Screen opens full-screen with the right icon.
- [ ] Android: Install button appears and the installed app opens standalone.

## Sources

- https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable
- https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Offline_and_background_operation
- https://developer.mozilla.org/en-US/docs/Web/Manifest
- https://capacitorjs.com/docs
