/**
 * Drives the 3D build in a headless browser and rewrites the screenshots the
 * README embeds. Needs the dev server up and Playwright's chromium installed.
 *
 *   node scripts/shots3d.mjs [baseUrl]
 */
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const base = process.argv[2] ?? "http://127.0.0.1:3013";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = resolve(root, "artifacts");
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
const errors = [];
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
page.on("pageerror", (e) => errors.push(String(e)));

const shot = async (name) => {
  await page.waitForTimeout(900);
  // software rendering a full frame of this world takes seconds, not milliseconds
  await page.screenshot({ path: resolve(outDir, `${name}.png`), timeout: 180000 });
  console.log("shot", name);
};

await page.goto(base, { waitUntil: "networkidle" });
await page.waitForFunction(() => Boolean(window.__game), { timeout: 30000 });
await page.waitForTimeout(2500);
await shot("title");

await page.click("#play");
await page.waitForTimeout(1600);
await shot("gameplay");

// stand in the middle of the flock (teleported: headless runs far too slowly to walk there)
await page.evaluate(() => {
  const g = window.__game;
  g.player.pos.set(-10.5, 0, 8.6);
  g.player.yaw = Math.PI * 0.92;
});
await page.waitForTimeout(1400);
await shot("herding");

// close-ups: the characters are the whole point of the rebuild
await page.evaluate(() => {
  document.getElementById("hud3d").style.visibility = "hidden";
  window.__game.toast = null;
  const g = window.__game;
  const k = g.player.pos;
  g.debugCam([k.x + 0.18, k.y + 1.44, k.z - 2.25], [k.x, k.y + 1.2, k.z]);
});
await shot("closeup-kari");
await page.evaluate(() => {
  const g = window.__game;
  const b = g.belma.pos;
  g.debugCam([b.x + 1.05, b.y + 0.55, b.z + 1.5], [b.x, b.y + 0.34, b.z]);
});
await shot("closeup-belma");
await page.evaluate(() => {
  const g = window.__game;
  const c = g.cats.find((x) => x.key === "garfield");
  c.yaw = 0;
  c.fig.root.rotation.y = 0;
  g.debugCam([c.pos.x + 0.95, c.pos.y + 0.5, c.pos.z + 1.15], [c.pos.x, c.pos.y + 0.2, c.pos.z]);
});
await shot("closeup-cat");
await page.evaluate(() => {
  document.getElementById("hud3d").style.visibility = "visible";
  window.__game.clearDebugCam();
});

// the album, with the rendered portraits
await page.evaluate(() => window.__game.openAlbum());
await page.waitForTimeout(700);
await shot("album");
await page.evaluate(() => window.__game.closeAlbum());

// pose everyone as found, then stage the finale at the table
await page.evaluate(() => {
  const g = window.__game;
  for (const c of g.cats) {
    c.found = true;
    c.fig.setFound(true);
  }
  for (const h of g.hens) {
    h.found = true;
    h.fig.setFound(true);
  }
  g.foundCats = 7;
  g.foundHens = 9;
  g.readyForCake();
  g.player.pos.set(g.world.spots.finaleKari.x, g.world.spots.finaleKari.y, g.world.spots.finaleKari.z);
  g.finaleStage = "talk";
  g.line = null;
  g.queue.length = 0;
});
await page.waitForTimeout(2400);
await shot("finale");

await page.evaluate(() => {
  const g = window.__game;
  g.extinguished = g.world.flames.length;
  for (const f of g.world.flames) f.visible = false;
  g.phase = "wish";
  g.onPhase("wish");
});
await page.waitForTimeout(1200);
await shot("wish");

await page.evaluate(() => window.__game.chooseWish(1));
await page.waitForTimeout(2000);
await shot("end");

console.log(errors.length ? `console errors:\n${errors.join("\n")}` : "no console errors");
await browser.close();
