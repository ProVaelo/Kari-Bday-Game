/* Offline support for the installed Android app. */
const CACHE = "forty-one-candles-v3";
const SHELL = ["/", "/index.html", "/manifest.webmanifest", "/icon-192.png", "/icon-512.png"];
// How long a launch waits for the network before the cached shell takes over.
// The shell is about 2 kB, so on any working connection it beats this easily;
// on a stalled mobile connection the app starts instead of hanging on a blank
// screen. The slow response still lands in the cache when it arrives.
const PAGE_TIMEOUT = 2500;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      // A failed precache fails the install on purpose: activating with an empty
      // cache would leave the device with no offline copy at all, and the next
      // launch retries the install instead of living with it.
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      // Only drop the previous version once this one can serve the app, so a
      // half-filled cache never takes the working offline copy down with it.
      .then((cache) => cache.match("/index.html").then((hit) => hit ?? cache.match("/")))
      .then((shell) => {
        if (!shell) return undefined;
        return caches
          .keys()
          .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))));
      })
      .then(() => self.clients.claim()),
  );
});

async function networkFirstPage(req) {
  const cache = await caches.open(CACHE);
  const network = fetch(req).then((res) => {
    if (res && res.ok) cache.put("/index.html", res.clone());
    return res;
  });
  // Handled here so a failure that arrives after the timeout is not unhandled.
  const settled = network.catch(() => null);

  const cached = (await cache.match("/index.html")) ?? (await cache.match("/"));
  if (!cached) return network;

  const fresh = await new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), PAGE_TIMEOUT);
    settled.then((res) => {
      clearTimeout(timer);
      resolve(res);
    });
  });
  return fresh ?? cached;
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;

  // The page itself asks the network first. Serving the shell from the cache
  // meant a published build only reached the app on its second launch — the
  // first launch loaded the old HTML, which pointed at the old bundle. Only a
  // failed request falls back to the cache, so the app still works offline.
  if (req.mode === "navigate" || req.destination === "document") {
    event.respondWith(networkFirstPage(req));
    return;
  }

  // Everything else is content-hashed or an icon, so the cached copy is the
  // right copy; it is refreshed in the background for the next visit.
  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) {
        fetch(req)
          .then((res) => {
            if (res && res.ok) caches.open(CACHE).then((c) => c.put(req, res.clone()));
          })
          .catch(() => undefined);
        return hit;
      }
      return fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match("/index.html"));
    }),
  );
});
