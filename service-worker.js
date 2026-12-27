
/* SENTRA AI V1.0 — Service Worker
   Developed by AEQIRO Technologies
*/

"use strict";

const CACHE_NAME = "sentra-ai-v1-1";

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

      // Required application files.
      await cache.addAll(CORE_FILES);

      // Optional assets must not block installation.
      await Promise.all(
        OPTIONAL_FILES.map(async file => {
          try {
            await cache.add(file);
          } catch {
            console.warn("Optional asset unavailable:", file);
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
          .filter(key =>
            key.startsWith("sentra-ai-") &&
            key !== CACHE_NAME
          )
          .map(key => caches.delete(key))
      );

      await self.clients.claim();
    })()
  );
});

/* FETCH */
self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Only handle this website.
  if (url.origin !== self.location.origin) return;

  // Never cache backend API requests.
  if (url.pathname.startsWith("/.netlify/functions/")) {
    return;
  }

  event.respondWith(
    (async () => {
      try {
        const response = await fetch(request);

        // Cache successful same-origin responses.
        if (response.ok && response.type === "basic") {
          const cache = await caches.open(CACHE_NAME);

          await cache.put(
            request,
            response.clone()
          );
        }

        return response;

      } catch (error) {
        const cachedResponse = await caches.match(request);

        if (cachedResponse) {
          return cachedResponse;
        }

        // Offline navigation fallback.
        if (request.mode === "navigate") {
          const offlinePage = await caches.match("./index.html");

          if (offlinePage) {
            return offlinePage;
          }
        }

        return new Response(
          "You are offline. Please reconnect and try again.",
          {
            status: 503,
            headers: {
              "Content-Type": "text/plain; charset=utf-8"
            }
          }
        );
      }
    })()
  );
});
