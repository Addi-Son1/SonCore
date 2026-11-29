const CACHE = "sonworks-v10-logo-background";
const FILES = ["./", "index.html", "style.css", "app.js", "api.js", "manifest.webmanifest", "sonworks-logo.png", "icon-192.png", "icon-512.png", "apple-touch-icon.png", "splash.mp4", "qr-scanner.min.js", "qr-scanner-worker.min.js"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request)));
});
