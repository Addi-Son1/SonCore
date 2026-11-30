const CACHE = "sonworks-v17-tour-spotlight";
const FILES = ["./", "index.html", "style.css", "app.js", "api.js", "manifest.webmanifest", "sonworks-logo.png", "icon-192.png", "icon-512.png", "apple-touch-icon.png", "qr-scanner.min.js", "qr-scanner-worker.min.js"];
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

// Push-Hinweise vom SonCore-Host: Vertrag siehe Docs/Push_Benachrichtigungen_2026-11-29.md.
// Payload: {"title":"SonWorks","body":"<Text>","jobId":"<id>"|null}
self.addEventListener("push", e => {
  let data = {title: "SonWorks", body: "Es gibt einen Hinweis.", jobId: null};
  try { if (e.data) data = {...data, ...e.data.json()}; } catch {}
  e.waitUntil(self.registration.showNotification(data.title, {
    body: data.body,
    icon: "icon-192.png",
    badge: "icon-192.png",
    tag: "soncore-" + (data.jobId || "test"),
    data: {jobId: data.jobId}
  }));
});

self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil((async () => {
    const clientsList = await self.clients.matchAll({type: "window", includeUncontrolled: true});
    for (const c of clientsList) { if ("focus" in c) return c.focus(); }
    return self.clients.openWindow("./");
  })());
});
