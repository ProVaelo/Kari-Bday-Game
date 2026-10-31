/* Offline support for the installed Android app. */
const CACHE = "forty-one-candles-v3";
const SHELL = ["/", "/index.html", "/manifest.webmanifest", "/icon-192.png", "/icon-512.png"];
// How long a launch waits for the network before the cached shell takes over.
// The shell is about 2 kB, so on any working connection it beats this easily;
// on a stalled mobile connection the app starts instead of hanging on a blank
// screen. The slow response is dropped: only a shell the page actually ran is
// ever cached, so the cache never points at a bundle nobody fetched.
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

// Keeps the worker alive until the shell is written, so a launch that already
// got its page cannot have the write cancelled underneath it.
function remember(event, cache, res) {
  const write = cache.put("/index.html", res.clone()).catch(() => undefined);
  try {
    event.waitUntil(write);
  } catch {
    /* the event is already finishing; the write still runs */
  }
}

async function networkFirstPage(req, event) {
  const cache = await caches.open(CACHE);
  const cached = (await cache.match("/index.html")) ?? (await cache.match("/"));

  // Nothing cached: there is no shell to fall back to, so the network decides.
  if (!cached) {
    const res = await fetch(req);
    if (res && res.ok) remember(event, cache, res);
    return res;
  }

  const control = new AbortController();
  const network = fetch(req, { signal: control.signal });
  const fresh = await new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), PAGE_TIMEOUT);
    network.then(
      (res) => {
        clearTimeout(timer);
        resolve(res);
      },
      // A failure after the timeout is not an unhandled rejection here.
      () => {
        clearTimeout(timer);
        resolve(null);
      },
    );
  });

  if (fresh) {
    if (fresh.ok) remember(event, cache, fresh);
    return fresh;
  }

  // Stalled or failed: hand over the cached shell and stop the request rather
  // than leave it downloading a build this launch will never run.
  control.abort();
  return cached;
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;

  // The page itself asks the network first. Serving the shell from the cache
  // meant a published build only reached the app on its second launch — the
  // first launch loaded the old HTML, which pointed at the old bundle. Only a
  // failed request falls back to the cache, so the app still works offline.
  if (req.mode === "navigate" || req.destination === "document") {
    event.respondWith(networkFirstPage(req, event));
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
        // A missing asset is a missing asset. Handing back the shell made the
        // browser read HTML as a script (a MIME error) instead of a load that
        // simply failed, so the page gets a network error it can cope with.
        .catch(() => Response.error());
    }),
  );
});
