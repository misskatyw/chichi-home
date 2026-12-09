const CACHE_NAME = "chichi-home-v13";

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE_NAME).catch(() => undefined));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)));
    } catch {
      // Ignore iOS WebKit storage cleanup failures
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = request.url;
  if (!url.startsWith(self.location.origin)) return;

  // Never intercept large binary GLB/MP3 streams through CacheStorage — avoids iOS Safari / WKWebView 206 & quota errors!
  if (/\.(glb|mp3)(\?|$)/i.test(url)) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() => caches.match(request).then((c) => c || Response.error())),
    );
    return;
  }

  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if (response.status === 200 && response.type === "basic") {
        const clone = response.clone();
        event.waitUntil(
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => undefined),
        );
      }
      return response;
    } catch {
      const cached = await caches.match(request);
      return cached || Response.error();
    }
  })());
});
