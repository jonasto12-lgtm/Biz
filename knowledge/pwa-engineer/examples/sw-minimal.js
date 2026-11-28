// Example: minimal service worker with versioned app-shell cache.
const CACHE_VERSION = "v1";
const SHELL = ["/", "/index.html", "/css/app.css", "/js/app.js", "/js/scoring.js", "/js/sba.js", "/manifest.webmanifest"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE_VERSION).then((c) => c.addAll(SHELL))));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))))));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (url.pathname.startsWith("/api/agent") || e.request.method !== "GET") return; // never cache
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request)));
});
