# Pip (pwa-engineer) · reference notes

Sourced notes this agent reads before answering. Add your own PDFs or notes to this folder.

## Sources

- docs/02-pwa-installability.md
- https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable
- https://web.dev/learn/pwa/

## Key rules

- Own public/manifest.webmanifest, public/sw.js, icons and install hints.
- Meet MDN installability: HTTPS, name, 192 and 512 icons, start_url, display standalone.
- Cache-first app shell; network-first for /api/govcon; never cache /api/agents* or auth.
- Show an iOS 'Share -> Add to Home Screen' hint since iOS has no beforeinstallprompt.
