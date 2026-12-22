/*
 * Keeps the site openable on a poor connection.
 * Pages always come from the network first, so an update is never held back.
 * It also replaces the service worker of the old site and clears what that one stored.
 */
const CACHE = "ybfi-v2";

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      const old = names.filter((name) => name !== CACHE);
      await Promise.all(old.map((name) => caches.delete(name)));
      await self.clients.claim();
      // People with the old site open would keep seeing it, so load the new one for them.
      if (old.some((name) => name.startsWith("workbox-"))) {
        const windows = await self.clients.matchAll({ type: "window" });
        await Promise.all(windows.map((client) => client.navigate(client.url).catch(() => {})));
      }
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/audio/")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(
        () =>
          new Response(
            '<!doctype html><meta name="viewport" content="width=device-width"><title>YBFI</title><body style="font-family:sans-serif;display:grid;place-content:center;min-height:90vh;text-align:center"><h1>You are offline</h1><p>Check your connection, then try again.</p><p><a href="">Try again</a></p>',
            { headers: { "Content-Type": "text/html; charset=utf-8" } },
          ),
      ),
    );
    return;
  }

  // Built files have a new name whenever they change and the Bible never changes, so a stored copy is always right.
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/images/") || url.pathname.startsWith("/bible/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        const stored = await cache.match(request);
        if (stored) return stored;
        const response = await fetch(request);
        if (response.ok) event.waitUntil(cache.put(request, response.clone()));
        return response;
      })(),
    );
  }
});
