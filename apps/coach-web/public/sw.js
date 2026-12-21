// Lurexa Coach Service Worker - Field Pilot & Mobile PWA Offline Resiliency
const CACHE_NAME = "lurexa-coach-v4";
const AUDIO_CACHE = "lurexa-coach-audio-v4";
const BACKGROUND_SYNC_TAG = "lurexa-offline-sync";

const STATIC_PRECACHE = [
  "/",
  "/offline",
  "/manifest.json",
  "/icon-192.png",
  "/icon.svg",
];

function buildOfflineHtmlResponse(title, message) {
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
  <title>${title}</title>
  <style>
    body{margin:0;min-height:100dvh;display:flex;align-items:center;justify-content:center;background:#071d67;color:#f0f4ff;font-family:system-ui,-apple-system,sans-serif;padding:24px;text-align:center}
    main{max-width:360px;background:#0d1836;border:1px solid rgba(255,255,255,.14);border-radius:24px;padding:28px}
    h1{margin:0 0 10px;font-size:20px}
    p{margin:0 0 18px;font-size:14px;line-height:1.5;color:#9cb1db}
    button{border:0;border-radius:12px;background:#592bd6;color:#fff;font-weight:700;padding:12px 20px;font-size:14px;cursor:pointer}
  </style>
</head>
<body>
  <main><h1>${title}</h1><p>${message}</p><button onclick="location.reload()">Retry / Reintentar</button></main>
</body>
</html>`;
  return new Response(html, {
    status: 503,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_PRECACHE).catch((err) => {
        console.warn("Precache failed during Coach SW install:", err);
      });
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME && cacheName !== AUDIO_CACHE) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "CLEAR_USER_CACHE") {
    event.waitUntil(
      Promise.all([caches.delete(CACHE_NAME), caches.delete(AUDIO_CACHE)])
    );
  }
});

self.addEventListener("sync", (event) => {
  if (event.tag === BACKGROUND_SYNC_TAG) {
    event.waitUntil(
      self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
        for (const client of clients) {
          client.postMessage({ type: "LUREXA_OFFLINE_SYNC_TRIGGER" });
        }
      })
    );
  }
});

function isCacheableNavigationResponse(response) {
  if (!response || !response.ok) return false;
  const cacheControl = (response.headers.get("Cache-Control") || "").toLowerCase();
  if (cacheControl.includes("private") || cacheControl.includes("no-store")) {
    return false;
  }
  return true;
}

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  // 1. Audio assets & Speech Models -> Cache-First Strategy
  if (
    url.pathname.includes("/audio/") ||
    url.pathname.endsWith(".mp3") ||
    url.pathname.endsWith(".wav") ||
    url.pathname.endsWith(".ogg") ||
    url.pathname.endsWith(".m4a")
  ) {
    event.respondWith(
      caches.open(AUDIO_CACHE).then(async (cache) => {
        const cached = await cache.match(event.request);
        if (cached) return cached;
        try {
          const response = await fetch(event.request);
          if (response.ok) {
            cache.put(event.request, response.clone());
          }
          return response;
        } catch {
          return new Response(new Blob(), { status: 404, statusText: "Audio offline" });
        }
      })
    );
    return;
  }

  // 2. Next.js Static Chunks & Icons -> Stale-While-Revalidate
  if (url.pathname.startsWith("/_next/static/") || url.pathname.endsWith(".svg") || url.pathname.endsWith(".png")) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(event.request);
        const fetchPromise = fetch(event.request)
          .then((networkResponse) => {
            if (networkResponse.ok) {
              cache.put(event.request, networkResponse.clone());
            }
            return networkResponse;
          })
          .catch(() => cached || new Response("", { status: 503, statusText: "Offline" }));
        return cached || fetchPromise;
      })
    );
    return;
  }

  // 3. Navigation / HTML pages -> Network-First with branded /offline fallback
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).then(async (networkResponse) => {
        if (isCacheableNavigationResponse(networkResponse)) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(event.request, networkResponse.clone());
        }
        return networkResponse;
      }).catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(event.request);
        return (
          cached ||
          (await cache.match("/offline")) ||
          (await cache.match("/")) ||
          buildOfflineHtmlResponse(
            "Lurexa Coach — Offline",
            "Reconnect to start live speaking simulations. Cached audio assets remain available on this device."
          )
        );
      })
    );
    return;
  }
});
