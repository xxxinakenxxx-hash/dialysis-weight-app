const cacheName = "dialysis-weight-app-v3";
const assets = [
  "./",
  "./index.html",
  "./drink.html",
  "./styles.css?v=7",
  "./quick-fluid.css?v=2",
  "./sheet-sync.css?v=1",
  "./app.js?v=7",
  "./quick-fluid.js?v=1",
  "./fix-next-date.js?v=2",
  "./sheet-sync.js?v=1",
  "./fluid-shortcuts.js?v=1",
  "./manifest-v2.webmanifest",
  "./icon.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(assets)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys
      .filter((key) => key !== cacheName)
      .map((key) => caches.delete(key))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const copy = response.clone();
        caches.open(cacheName).then((cache) => cache.put(event.request, copy));
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
