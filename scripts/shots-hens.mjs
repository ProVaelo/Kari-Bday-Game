/**
 * Renders the flock close up — one bird at a time, from a life-sim distance.
 * Needs the dev server up.
 *
 *   node scripts/shots-hens.mjs [baseUrl] [suffix]
 */
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const base = process.argv[2] ?? "http://127.0.0.1:3013";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = resolve(root, "artifacts");
const tag = process.argv[3] ?? "";
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 620 }, deviceScaleFactor: 1 });
const errors = [];
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
page.on("pageerror", (e) => errors.push(String(e)));

const shot = async (name) => {
  await page.waitForTimeout(900);
  await page.screenshot({ path: resolve(outDir, `${name}${tag}.png`), timeout: 120000 });
  console.log("shot", name + tag);
};

await page.goto(base, { waitUntil: "networkidle" });
await page.waitForFunction(() => Boolean(window.__game), { timeout: 30000 });
await page.click("#play");
await page.waitForTimeout(1200);
await page.addStyleTag({ content: "#hud3d{display:none !important}" });

// stage the whole flock in a row for the coat check
await page.evaluate(() => {
  window.__game.toast = null;
  const g = window.__game;
  g.player.pos.set(60, 0, -60);
  g.hens.forEach((hen, i) => {
    hen.pos.set(-1.35 + i * 0.34, 0, 0);
    hen.home.copy(hen.pos);
    hen.yaw = 0;
    hen.target = null;
    hen.timer = 999;
    hen.panic = 0;
    hen.fig.root.rotation.y = 0;
  });
  g.debugCam([0, 0.34, 2.4], [0, 0.2, 0]);
});
await shot("hens-lineup");

const solo = async (key, name, cam, look) => {
  await page.evaluate(
    ([k, c, l]) => {
      const g = window.__game;
      g.hens.forEach((h) => {
        if (h.key !== k) h.pos.set(90 + Math.random(), 0, 90);
      });
      const h = g.hens.find((x) => x.key === k);
      h.pos.set(0, 0, 0);
      h.yaw = 0;
      h.target = null;
      h.timer = 999;
      h.panic = 0;
      h.fig.root.rotation.y = 0;
      h.fig.update(0.001, { speed: 0, moving: false, t: 0.35 });
      g.debugCam(c, l);
    },
    [key, cam, look],
  );
  await shot(name);
};

await solo("henrietta", "hen-profile", [1.45, 0.3, 0], [0, 0.21, 0]);
await solo("henrietta", "hen-threequarter", [1.0, 0.36, 1.1], [0, 0.22, 0]);
await solo("henrietta", "hen-head", [0.34, 0.44, 0.42], [0, 0.36, 0.02]);
await solo("rambo", "rooster-profile", [1.6, 0.42, 0], [0, 0.31, 0]);
await solo("nugget", "hen-golden", [1.4, 0.3, 0.35], [0, 0.2, 0]);

// walk strip: four poses through one stride, driven directly because headless
// renders far too slowly to walk a bird into frame
await page.evaluate(() => {
  const g = window.__game;
  g.hens.forEach((h) => h.pos.set(80 + Math.random(), 0, 80));
  const h = g.hens[0];
  h.pos.set(0, 0, 0);
  h.yaw = 0;
  h.fig.root.rotation.y = 0;
  g.debugCam([1.2, 0.28, 0.6], [0, 0.19, 0]);
});
// advance the gait a full stride between frames, or every frame is the same pose
for (let i = 0; i < 4; i++) {
  await page.evaluate(() => {
    const h = window.__game.hens[0];
    for (let k = 0; k < 60; k++) h.fig.update(0.012, { speed: 1, moving: true, t: k * 0.012 });
  });
  await shot(`hen-walk-${i}`);
}

console.log(errors.length ? `console errors:\n${errors.join("\n")}` : "no console errors");
await browser.close();
