// Service worker: cache-first app shell (analyzer works offline), network-first GovCon, never cache auth or agents.
const CACHE_VERSION = "dealanalyzer-v2";
const SHELL = [
  "/", "/index.html", "/deals.html", "/how-it-works.html", "/resources.html", "/offline.html", "/agents.html", "/team.json",
  "/css/app.css", "/js/ui.js", "/js/analyzer.js", "/js/scoring.js", "/js/sba.js", "/js/govcon-rating.js", "/js/auth.js", "/js/deals-page.js", "/js/agents-page.js", "/js/diff.js",
  "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/apple-touch-icon.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE_VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // Supabase, CDN: straight to network
  if (url.pathname.startsWith("/api/")) {
    // Only GovCon is cacheable; it is a POST, so the page keeps its own copy in localStorage.
    return;
  }
  if (req.method !== "GET") return;
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((res) => { const copy = res.clone(); caches.open(CACHE_VERSION).then((c) => c.put(req, copy)); return res; })
        .catch(async () => (await caches.match(req, { ignoreSearch: true })) || (await caches.match("/offline.html"))),
    );
    return;
  }
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE_VERSION).then((c) => c.put(req, copy)); }
      return res;
    })),
  );
});
