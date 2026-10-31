/**
 * Drives the shipped service worker through its real lifecycle in Chromium:
 * install, activate, an offline launch, a stalled navigation, a missing asset,
 * and publishes that hand the page to a new worker — one that installs cleanly
 * into a cache of its own name, and one that cannot fill its cache at all.
 *
 * Nothing here mocks Cache Storage or fetch. The built app is served from a
 * local HTTPS origin — the worker only registers on https: — and the server in
 * this file does the unpleasant things a real host does: hold a response back,
 * drop connections, 404 a file, and change the worker's bytes mid-run.
 *
 *   npm run test:sw
 *
 * Needs Playwright's chromium (npx playwright install chromium). On a bare
 * container chromium may also need its system libraries; `npx playwright
 * install-deps chromium` wants root, so failing that, unpack the .deb files
 * somewhere and point LD_LIBRARY_PATH at their usr/lib/x86_64-linux-gnu.
 */
import { chromium } from "playwright";
import https from "node:https";
import { execFileSync } from "node:child_process";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const CACHE = "forty-one-candles-v3";
const SHELL = ["/", "/index.html", "/manifest.webmanifest", "/icon-192.png", "/icon-512.png"];
// The cache names a publish would ship: one whose precache fails, then one that
// installs cleanly. A worker that reuses the old name would hide both paths,
// because a failed addAll writes into the cache the old worker is serving from.
const BROKEN_CACHE = "forty-one-candles-v4";
const NEXT_CACHE = "forty-one-candles-v5";
// Mirrors PAGE_TIMEOUT in public/sw.js: the shell must take over around here.
const PAGE_TIMEOUT = 2500;

if (!existsSync(join(dist, "index.html"))) {
  console.error("dist/index.html is missing — run `npm run build` first.");
  process.exit(2);
}

const TYPES = new Map([
  [".html", "text/html; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".png", "image/png"],
  [".webmanifest", "application/manifest+json"],
  [".woff2", "font/woff2"],
  [".svg", "image/svg+xml"],
]);
const NEVER_CACHED = new Set(["/", "/index.html", "/sw.js", "/manifest.webmanifest"]);

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full)));
    else out.push(full);
  }
  return out;
}

const files = new Map();
for (const full of await walk(dist)) {
  files.set("/" + relative(dist, full).split(sep).join("/"), await readFile(full));
}

// --- the origin ------------------------------------------------------------
// A throwaway certificate: Playwright ignores certificate errors, which still
// leaves the page a secure context, so the app registers its worker as usual.
const keys = await mkdtemp(join(tmpdir(), "sw-lifecycle-"));
try {
  execFileSync(
    "openssl",
    [
      "req",
      "-x509",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-keyout",
      join(keys, "key.pem"),
      "-out",
      join(keys, "cert.pem"),
      "-days",
      "2",
      "-subj",
      "/CN=127.0.0.1",
      "-addext",
      "subjectAltName=IP:127.0.0.1,DNS:localhost",
    ],
    { stdio: "ignore" },
  );
} catch (err) {
  console.error("could not create a test certificate with openssl:", err.message);
  process.exit(2);
}

/** Set by the test to play the parts of a bad network and a fresh publish. */
const net = {
  // true: every request has its socket destroyed, which is offline for both the
  // page and the worker (Playwright's own offline mode does not reach a worker).
  down: false,
  // ms to hold back the next shell responses; 0 serves normally.
  stallMs: 0,
  // appended to sw.js, so bumping it makes the browser install a new worker.
  variant: 0,
  // appended to the served shell, standing in for a build published mid-stall.
  htmlVariant: 0,
  // published workers usually rename the cache they own; null serves sw.js as built.
  workerCache: null,
  // paths to answer with 404, so the next worker's precache can fail.
  broken: new Set(),
  stalls: [],
  hits: [],
};

const server = https.createServer(
  { key: await readFile(join(keys, "key.pem")), cert: await readFile(join(keys, "cert.pem")) },
  (req, res) => {
    const path = new URL(req.url ?? "/", "https://test").pathname;
    const hit = { path, status: 0, aborted: false };
    net.hits.push(hit);

    if (net.down) {
      hit.status = -1;
      hit.aborted = true;
      req.socket.destroy();
      return;
    }

    // "/" is index.html, but it keeps its own cache key and its own URL.
    const file = path === "/" ? "/index.html" : path;
    const entry = files.get(file);
    const reply = () => {
      if (!entry || net.broken.has(file)) {
        hit.status = 404;
        res.writeHead(404, {
          "content-type": "text/plain; charset=utf-8",
          "cache-control": "no-store",
        });
        res.end("not found");
        return;
      }
      let body = entry;
      // Bumping either variant stands in for a publish: new worker bytes, or a
      // shell that points at a new bundle.
      if (path === "/sw.js" && net.variant > 0) {
        body = Buffer.concat([entry, Buffer.from(`\n// publish ${net.variant}\n`)]);
      } else if (file === "/index.html" && net.htmlVariant > 0) {
        body = Buffer.concat([entry, Buffer.from(`<!-- publish ${net.htmlVariant} -->\n`)]);
      }
      if (path === "/sw.js" && net.workerCache) {
        body = Buffer.from(body.toString("utf8").split(CACHE).join(net.workerCache));
      }
      hit.status = 200;
      res.writeHead(200, {
        "content-type": TYPES.get(extname(file)) ?? "application/octet-stream",
        "content-length": body.length,
        "cache-control": NEVER_CACHED.has(path) ? "no-cache" : "public, max-age=31536000, immutable",
        "service-worker-allowed": "/",
      });
      res.end(body);
    };

    // Hold a launch request just past the worker's patience.
    if ((path === "/" || path === "/index.html") && net.stallMs > 0) {
      const stall = { path, ms: net.stallMs, aborted: false, answered: false };
      net.stalls.push(stall);
      const timer = setTimeout(() => {
        stall.answered = true;
        reply();
      }, stall.ms);
      res.on("close", () => {
        if (res.writableEnded) return;
        stall.aborted = true;
        hit.aborted = true;
        clearTimeout(timer);
      });
      return;
    }

    reply();
  },
);

await new Promise((ok, fail) => {
  server.once("error", fail);
  server.listen(0, "127.0.0.1", ok);
});
const origin = `https://127.0.0.1:${server.address().port}`;

// --- the run ---------------------------------------------------------------
const results = [];
const check = (name, pass, detail = "") => {
  results.push({ name, pass, detail });
  console.log(`${pass ? "ok  " : "FAIL"}  ${name}${detail ? `  — ${detail}` : ""}`);
};

const browser = await chromium.launch({
  // The worker's own script fetch is not covered by the context's
  // ignoreHTTPSErrors, so the certificate has to be ignored browser-wide.
  args: [
    "--ignore-certificate-errors",
    "--enable-unsafe-swiftshader",
    "--use-gl=angle",
    "--use-angle=swiftshader",
  ],
});
const context = await browser.newContext({
  ignoreHTTPSErrors: true,
  viewport: { width: 900, height: 640 },
});
/** Every launch gets a fresh page, so a busy renderer never stalls the next one. */
const pages = new Map();
const failures = [];
let page = null;

async function openPage() {
  const fresh = await context.newPage();
  const state = { navigations: 0, errors: [] };
  pages.set(fresh, state);
  fresh.on("framenavigated", (frame) => {
    if (frame === fresh.mainFrame()) state.navigations++;
  });
  fresh.on("pageerror", (err) => state.errors.push(String(err)));
  fresh.on("requestfailed", (req) => failures.push(`${req.url()} ${req.failure()?.errorText ?? ""}`));
  return fresh;
}

// The album grid is filled by the bundle after boot, so it is proof the page is
// running the build rather than the shell HTML. `load` is far too late to wait
// for under software WebGL — it takes ~17s — so nothing here waits on it.
async function booted(target = page) {
  await target.waitForFunction(() => (document.getElementById("album-grid")?.childElementCount ?? 0) > 0, undefined, {
    timeout: 90000,
  });
}

/** A launch: a fresh page navigates and the bundle runs. */
async function launch() {
  if (page) await page.close().catch(() => undefined);
  page = await openPage();
  await page.goto(origin + "/", { waitUntil: "commit" });
  await booted(page);
  return page;
}

// A worker that hands over mid-inspection reloads the page underneath it, which
// kills the evaluate; that is a finding to report, not a reason to stop.
async function evaluateAt(target, fn, arg, tries = 8) {
  for (let attempt = 0; attempt < tries; attempt++) {
    try {
      return await target.evaluate(fn, arg);
    } catch (err) {
      if (!/context was destroyed|navigat/i.test(String(err))) throw err;
      await new Promise((ok) => setTimeout(ok, 500));
    }
  }
  throw new Error("the page kept navigating while it was being inspected");
}

const cachedShell = () =>
  evaluateAt(page, async (name) => {
    const cache = await caches.open(name);
    const hit = (await cache.match("/index.html")) ?? (await cache.match("/"));
    return hit ? await hit.text() : null;
  }, CACHE);

const shellIn = (name = CACHE) =>
  evaluateAt(page, async (name) => {
    const cache = await caches.open(name);
    const got = [];
    for (const url of ["/", "/index.html", "/manifest.webmanifest", "/icon-192.png", "/icon-512.png"]) {
      if (await cache.match(url)) got.push(url);
    }
    return { keys: await caches.keys(), got };
  }, name);

/** Polls until `probe` returns something truthy, so a reload mid-wait is fine. */
async function until(probe, timeout = 60000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const value = await probe().catch(() => null);
    if (value) return value;
    await new Promise((ok) => setTimeout(ok, 250));
  }
  return null;
}

try {
  // 1. A first launch installs the worker and does not reload the page.
  await launch();
  await page
    .waitForFunction(() => Boolean(navigator.serviceWorker.controller), undefined, { timeout: 60000 })
    .catch(async (err) => {
      const regs = await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length);
      throw new Error(
        `the app never registered a worker on ${origin} (registrations: ${regs}): ${err.message.split("\n")[0]}`,
      );
    });
  await page.waitForTimeout(1500);

  const install = await shellIn();
  check(
    "install precaches the shell",
    install.got.length === SHELL.length,
    `${install.got.length}/${SHELL.length} files in ${CACHE}`,
  );
  check("install leaves one cache", install.keys.length === 1, install.keys.join(", "));
  const first = pages.get(page).navigations;
  check("the first claim does not reload the page", first === 1, `${first} document loads`);

  // 2. A controlled launch caches the bundle it ran, which is what makes the
  //    next launch work offline at all.
  await launch();
  const bundle = await page.evaluate(() => {
    const entry = performance
      .getEntriesByType("resource")
      .map((e) => new URL(e.name).pathname)
      .find((p) => p.startsWith("/assets/") && p.endsWith(".js"));
    return entry ?? null;
  });
  const bundleCached =
    Boolean(bundle) &&
    (await page
      .waitForFunction(
        async ({ url, name }) => {
          const cache = await caches.open(name);
          return Boolean(await cache.match(url));
        },
        { url: bundle, name: CACHE },
        { timeout: 30000 },
      )
      .then(() => true)
      .catch(() => false));
  check("a controlled launch caches the bundle it ran", bundleCached, bundle ?? "no /assets/*.js");

  // 3. Offline, a launch comes back from the cache and runs.
  net.down = true;
  await launch();
  check("an offline launch boots from the cache", (await page.title()).includes("Forty-One"));

  // 4. A launch whose network stalls gets the cached shell at the timeout, and
  //    the slow response is dropped instead of moving the cache to a build this
  //    launch never ran.
  net.down = false;
  const beforeStall = await cachedShell();
  // The shell published while this launch is waiting is the one the cache must
  // not be moved onto.
  net.htmlVariant = 1;
  net.stallMs = 8000;
  if (page) await page.close().catch(() => undefined);
  page = await openPage();
  const started = Date.now();
  await page.goto(origin + "/", { waitUntil: "commit" });
  const waited = Date.now() - started;
  net.stallMs = 0;
  const stall = net.stalls.at(-1);
  await booted(page);
  const afterStall = await cachedShell();
  net.htmlVariant = 0;

  check(
    "a stalled launch falls back at the timeout",
    waited >= PAGE_TIMEOUT * 0.9 && waited < PAGE_TIMEOUT * 2.4,
    `${waited}ms for an ${stall?.ms ?? 0}ms stall`,
  );
  check(
    "the stalled response is dropped",
    stall?.aborted === true,
    stall ? (stall.aborted ? "the request was aborted" : "the request was left downloading") : "no stall happened",
  );
  const kept = Boolean(beforeStall) && beforeStall === afterStall;
  check(
    "the cache keeps the build the page ran",
    kept,
    beforeStall
      ? `${beforeStall.length} bytes before, ${afterStall?.length ?? 0} after${kept ? "" : " — the cache moved to the newer shell"}`
      : "nothing cached",
  );

  // 5. That consistency is the point: the launch after a stall still works.
  net.down = true;
  await launch();
  check("the launch after a stalled one still boots offline", true);

  // 6. A missing asset is a failed load, not the shell dressed up as a script.
  const offlineMiss = await page.evaluate(async () => {
    try {
      const res = await fetch("/assets/definitely-not-built.js");
      return { resolved: true, status: res.status, type: res.headers.get("content-type") ?? "" };
    } catch (err) {
      return { resolved: false, name: err.name };
    }
  });
  net.down = false;
  check(
    "a missing asset offline is a network error",
    !offlineMiss.resolved,
    offlineMiss.resolved ? `got ${offlineMiss.status} ${offlineMiss.type}` : `fetch rejected with ${offlineMiss.name}`,
  );

  // 7. Online, the same miss is whatever the server said.
  const onlineMiss = await page.evaluate(async () => {
    try {
      const res = await fetch("/assets/definitely-not-built.js");
      return { resolved: true, status: res.status, type: res.headers.get("content-type") ?? "" };
    } catch (err) {
      return { resolved: false, name: err.name };
    }
  });
  check(
    "a missing asset online keeps the server's response",
    onlineMiss.resolved && onlineMiss.status === 404 && !onlineMiss.type.includes("html"),
    onlineMiss.resolved ? `${onlineMiss.status} ${onlineMiss.type}` : `fetch rejected with ${onlineMiss.name}`,
  );

  // 8. A publish: new worker bytes install, claim, and the page reloads onto
  //    the build it just fetched.
  const publishing = pages.get(page);
  publishing.navigations = 0;
  net.variant = 1;
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    await registration?.update();
  });
  const deadline = Date.now() + 60000;
  while (publishing.navigations === 0 && Date.now() < deadline) await page.waitForTimeout(250);
  await booted(page);
  await page.waitForTimeout(500);
  check(
    "a new worker taking over reloads the page once",
    publishing.navigations === 1,
    `${publishing.navigations} document loads`,
  );

  // 9. After the handoff the app is still one cache with the whole shell.
  const settled = await shellIn();
  check(
    "the handoff leaves the shell in one cache",
    settled.keys.length === 1 && settled.got.length === SHELL.length,
    `${settled.keys.length} cache(s), ${settled.got.length}/${SHELL.length} files`,
  );

  // 10. A publish that renames its cache and cannot fill it. The install must
  //     fail rather than activate on a half-filled cache of its own, which
  //     would leave the device with no offline copy at all.
  const beforeBadInstall = await cachedShell();
  net.workerCache = BROKEN_CACHE;
  net.broken.add("/icon-192.png");
  net.variant += 1;
  const installAttempt = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    if (!registration) return { found: false, why: "no registration" };
    const found = new Promise((resolve) =>
      registration.addEventListener("updatefound", () => resolve(registration.installing), { once: true }),
    );
    await registration.update();
    const worker = await Promise.race([found, new Promise((ok) => setTimeout(() => ok(null), 15000))]);
    if (!worker) return { found: false, why: "no new worker after update()" };
    const state = await new Promise((resolve) => {
      const settle = () => {
        if (worker.state === "installed" || worker.state === "redundant" || worker.state === "activated") {
          resolve(worker.state);
        }
      };
      worker.addEventListener("statechange", settle);
      settle();
      setTimeout(() => resolve(worker.state), 30000);
    });
    return { found: true, state };
  });
  check(
    "a worker that cannot precache does not install",
    installAttempt.found && installAttempt.state === "redundant",
    installAttempt.found ? `worker state: ${installAttempt.state}` : installAttempt.why,
  );
  const afterBadInstall = await shellIn();
  const shellIntact = Boolean(beforeBadInstall) && (await cachedShell()) === beforeBadInstall;
  check(
    "a failed install leaves the offline copy alone",
    afterBadInstall.got.length === SHELL.length && shellIntact,
    `${afterBadInstall.got.length}/${SHELL.length} files in ${CACHE}, shell ${shellIntact ? "unchanged" : "changed"}`,
  );

  // The device that just swallowed a failed update still goes offline happily.
  net.down = true;
  let copyWorks = true;
  try {
    await launch();
  } catch {
    copyWorks = false;
  }
  check("the offline copy still works after a failed install", copyWorks);
  net.down = false;

  // 11. The publish that works: a renamed cache filling cleanly, then activate
  //     dropping every other cache once it can serve the shell itself.
  net.workerCache = NEXT_CACHE;
  net.broken.clear();
  net.variant += 1;
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    await registration?.update();
  });
  const swapped = await until(async () => {
    const keys = await page.evaluate(() => caches.keys());
    return keys.length === 1 && keys[0] === NEXT_CACHE ? keys : null;
  });
  const nextShell = swapped ? await shellIn(NEXT_CACHE) : null;
  check(
    "a publish with a new cache name replaces the old cache",
    Boolean(swapped) && nextShell?.got.length === SHELL.length,
    swapped
      ? `${swapped[0]} kept, ${nextShell?.got.length ?? 0}/${SHELL.length} files`
      : `caches are still ${JSON.stringify(await page.evaluate(() => caches.keys()).catch(() => []))}`,
  );

  const errors = [...pages.values()].flatMap((state) => state.errors);
  check("no uncaught page errors", errors.length === 0, errors.join(" | "));
} catch (err) {
  check("the run reached the end", false, String(err).split("\n")[0]);
} finally {
  await browser.close();
  await new Promise((ok) => server.close(ok));
  await rm(keys, { recursive: true, force: true }).catch(() => undefined);
}

const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
if (failed.length) {
  console.error(`\nfailed:\n${failed.map((f) => `  ${f.name}${f.detail ? ` — ${f.detail}` : ""}`).join("\n")}`);
  process.exit(1);
}
if (failures.length) console.log(`\nrequests that failed (expected while the server was down):\n  ${failures.join("\n  ")}`);
