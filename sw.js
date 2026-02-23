const CACHE_NAME = "offline-game-shell-v1";
const OFFLINE_URL = "/offline-game.html";

const CORE_ASSETS = [
  "/",
  "/index.html",
  OFFLINE_URL,
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

async function fetchWithFallback(event) {
  const { request } = event;

  if (request.mode === "navigate") {
    try {
      const preload = await event.preloadResponse;
      if (preload) {
        return preload;
      }
      const networkResponse = await fetch(request);
      return networkResponse;
    } catch {
      const dest = encodeURIComponent(request.url);
      const offlineUrlWithDest = `${OFFLINE_URL}?dest=${dest}`;

      const cachedResponse = await caches.match(offlineUrlWithDest);
      if (cachedResponse) {
        return cachedResponse;
      }

      const offlineResponse = await caches.match(OFFLINE_URL);
      if (offlineResponse) {
        const headers = new Headers(offlineResponse.headers);
        headers.set("X-Offline-Destination", request.url);

        const body = await offlineResponse.clone().arrayBuffer();
        return new Response(body, {
          status: 200,
          statusText: "OK",
          headers,
        });
      }

      return new Response("You are offline and the offline page is not cached.", {
        status: 503,
        statusText: "Service Unavailable",
        headers: { "Content-Type": "text/plain" },
      });
    }
  }

  const cached = await caches.match(request);
  if (cached) {
    return cached;
  }

  try {
    const networkResponse = await fetch(request);
    return networkResponse;
  } catch {
    return new Response("", { status: 500, statusText: "Offline" });
  }
}

self.addEventListener("fetch", (event) => {
  event.respondWith(fetchWithFallback(event));
});

