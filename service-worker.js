
/* SENTRA AI V2 — Service Worker */

const CACHE_NAME = "sentra-ai-v2-2";

const CORE_FILES = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/style.css",
  "./css/responsive.css",
  "./js/features.js",
  "./js/api.js",
  "./js/app.js"
];

const OPTIONAL_FILES = [
  "./assets/logo/logo.png",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/images/ui-reference.png",
  "./assets/images/sentra-reactor.png",
  "./assets/images/sentra-wave-left.png",
  "./assets/images/sentra-wave-top.png"
];

/* INSTALL */
self.addEventListener("install", event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      // Core files must be available.
      await cache.addAll(CORE_FILES);

      // Optional images should not block installation.
      await Promise.all(
        OPTIONAL_FILES.map(async file => {
          try {
            await cache.add(file);
          } catch (error) {
            console.warn("Optional file not cached:", file);
          }
        })
      );

      await self.skipWaiting();
    })()
  );
});

/* ACTIVATE */
self.addEventListener("activate", event => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();

      await Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      );

      await self.clients.claim();
    })()
  );
});

/* FETCH */
self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);

  // Handle only this website.
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    (async () => {
      try {
        const response = await fetch(event.request);

        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(event.request, response.clone());
        }

        return response;
      } catch (error) {
        const cachedResponse = await caches.match(event.request);

        if (cachedResponse) return cachedResponse;

        // Offline fallback for page navigation.
        if (event.request.mode === "navigate") {
          const offlinePage = await caches.match("./index.html");
          if (offlinePage) return offlinePage;
        }

        return new Response("You are offline. Please reconnect and try again.", {
          status: 503,
          headers: { "Content-Type": "text/plain" }
        });
      }
    })()
  );
});
