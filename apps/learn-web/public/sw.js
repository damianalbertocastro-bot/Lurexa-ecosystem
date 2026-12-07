// Lurexa Learn Service Worker - Field Pilot Offline Resiliency
const CACHE_NAME = "lurexa-learn-v3";
const AUDIO_CACHE = "lurexa-audio-cache-v3";
const BACKGROUND_SYNC_TAG = "lurexa-offline-sync";

const STATIC_PRECACHE = [
  "/",
  "/manifest.json",
  "/globe.svg",
  "/window.svg",
  "/file.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_PRECACHE).catch((err) => {
        console.warn("Precache failed during SW install:", err);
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
  // Never intercept non-GET requests (POST/PUT/DELETE mutations) or cross-origin traffic (Firebase, R2, AI providers)
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  // 1. Audio assets & Phonetic audio files -> Cache-First Strategy
  if (
    url.pathname.includes("/audio/") ||
    url.pathname.endsWith(".mp3") ||
    url.pathname.endsWith(".wav") ||
    url.pathname.endsWith(".ogg")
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

  // 2. Next.js Static Chunks & Assets -> Stale-While-Revalidate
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

  // 3. Navigation / HTML pages -> Network-First with Cache Fallback (never cache private/no-store HTML)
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
        return cached || (await cache.match("/")) || new Response("Offline - Please reconnect.", {
          status: 503,
          headers: { "Content-Type": "text/plain" },
        });
      })
    );
    return;
  }
});
