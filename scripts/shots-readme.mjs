/**
 * Regenerates every screenshot the README embeds.
 *
 *   npm run dev        # in one shell (http://localhost:3000)
 *   npm run shots      # in another
 *
 * Writes straight into artifacts/: title, gameplay, controls, paused, herding,
 * album, album-flock, belma, finale, finale-wish and portrait. The in-game
 * shots use a 412x839 CSS
 * viewport at 2x, which is what the existing 824x1678 images were captured at.
 *
 * The game paints everything at runtime, so the captures are deterministic
 * apart from animation phase: each shot waits a fixed time and the porch shot
 * walks the intro dialogue until the panel closes rather than counting clicks.
 */
import { chromium, devices } from "playwright";
import { mkdirSync } from "node:fs";

const base = process.env.BASE_URL || "http://127.0.0.1:3000";
const OUT = "artifacts";
const PHONE = { width: 412, height: 839 };

mkdirSync(OUT, { recursive: true });

const reachable = await fetch(base)
  .then((r) => r.ok)
  .catch(() => false);
if (!reachable) {
  console.error(`No dev server at ${base}. Run "npm run dev" first, or set BASE_URL.`);
  process.exit(1);
}

const browser = await chromium.launch();
const errors = [];
const ctx = await browser.newContext({
  ...devices["Pixel 7"],
  viewport: PHONE,
  deviceScaleFactor: 2,
});
const page = await ctx.newPage();
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => {
  if (m.type() === "error" && !m.text().includes("vibrate")) errors.push(m.text());
});

const shot = async (name) => {
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log("wrote", `${OUT}/${name}.png`);
};

const hold = async (key, ms) => {
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
  await page.waitForTimeout(200);
};

/** True while the bottom dialogue panel is up (probes dark pixels over the bright path). */
const dialogueOpen = () =>
  page.evaluate(() => {
    const c = document.getElementById("game");
    const g = c.getContext("2d");
    const r = c.getBoundingClientRect();
    const lum = (x, y) => {
      const sx = Math.round(((x - r.left) * c.width) / r.width);
      const sy = Math.round(((y - r.top) * c.height) / r.height);
      const d = g.getImageData(sx, sy, 1, 1).data;
      return (d[0] + d[1] + d[2]) / 3;
    };
    return [
      [200, 700],
      [200, 736],
      [280, 784],
    ].every(([x, y]) => lum(x, y) < 110);
  });

// ---- title screen -------------------------------------------------------
await page.goto(`${base}/?scene=title`, { waitUntil: "networkidle" });
await page.waitForTimeout(1600);
await shot("title");

// ---- porch at the start of a round --------------------------------------
await page.goto(base, { waitUntil: "networkidle" });
await page.waitForTimeout(1500);
await page.mouse.click(PHONE.width / 2, PHONE.height * 0.72); // TAP TO BEGIN
await page.waitForTimeout(700);
for (let i = 0; i < 120 && (await dialogueOpen()); i++) {
  await page.mouse.click(PHONE.width / 2, PHONE.height * 0.5); // advance the intro
  await page.waitForTimeout(200);
}
await page.waitForTimeout(500);
await shot("gameplay");

// ---- Phase 5 chrome: the control panel, then the pause card ------------
// Tab reveals the DOM mirror. These are the real controls a keyboard or
// screen-reader player uses, so the shot is taken from that exact state.
await page.keyboard.press("Tab");
await page.waitForTimeout(350);
const panel = await page.evaluate(() => {
  const p = document.getElementById("a11y");
  const r = p.getBoundingClientRect();
  return { focused: p.matches(":focus-within"), w: Math.round(r.width) };
});
if (!panel.focused || panel.w < 200) {
  console.error("the control panel did not open for the README shot:", panel);
  process.exit(1);
}
await shot("controls");
// Leave the panel before asking the game for its pause card: the page-level
// shortcuts deliberately stand down while focus is inside the DOM mirror.
await page.evaluate(() => {
  const el = document.activeElement;
  if (el instanceof HTMLElement) el.blur();
});
await page.waitForTimeout(200);
await page.keyboard.press("Escape");
await page.waitForTimeout(400);
await shot("paused");
await page.keyboard.press("Escape");
await page.waitForTimeout(250);

// ---- barnyard: the assembled crew at the coop gate ----------------------
// The cats scene starts with the whole crew collected, so this shot shows
// the roundup rather than an empty homestead. Walking east stops against
// the paddock fence, so the framing does not depend on exactly how long the
// key is held; the pause afterwards lets the crew fan out around Kari and
// the camera settle before the shutter.
await page.goto(`${base}/?scene=cats`, { waitUntil: "networkidle" });
await page.waitForTimeout(1400);
await hold("ArrowDown", 2400);
await hold("ArrowRight", 4000);
await page.waitForTimeout(3000);
await shot("herding");

// The page prints the wish it keeps, so the captures from here on show one:
// `foc_wish` is what a real finale writes (the finale harness proves the real
// pick). Setting it and reloading only means the doc images show the keepsake.
await page.evaluate(() => localStorage.setItem("foc_wish", "photo"));
await page.reload({ waitUntil: "networkidle" });
await page.waitForTimeout(1500);
const kept = await page.evaluate(() => window.__game.wishLine());
if (kept !== "That we get one more photo") {
  console.error("the album capture would not show the wish:", kept);
  process.exit(1);
}

// ---- the album, opened from the ribbon --------------------------------
// The cats scene starts with the whole crew gathered, so this is the crew
// page at its most complete, stamp and all. The tap is asserted rather than
// assumed: a silent miss would quietly ship a screenshot of the homestead.
// The world freezes behind the sheet, so a live join floater would stay there
// forever. Clear both the queue and any floaters before opening the album.
await page.evaluate(() => {
  window.__game.notes.clear();
  window.__game.floats.length = 0;
});
await page.waitForTimeout(300);
await page.mouse.click(120, 40);
await page.waitForTimeout(600);
if (!(await page.evaluate(() => Boolean(window.__game && window.__game.albumOpen)))) {
  console.error("the album did not open from a ribbon tap");
  process.exit(1);
}
await shot("album");
await page.keyboard.press("Escape");
await page.waitForTimeout(300);

// ---- the flock page, mid-round, half the birds still unknown ----------
await page.goto(`${base}/?scene=hens`, { waitUntil: "networkidle" });
await page.waitForTimeout(1600);
await page.mouse.click(120, 40);
await page.waitForTimeout(600);
const tabs = await page.evaluate(() =>
  window.__game.albumLayout ? window.__game.albumLayout.tabs.map((t) => [t.x + t.w / 2, t.y + t.h / 2]) : [],
);
if (tabs.length === 2) {
  await page.mouse.click(tabs[1][0], tabs[1][1]);
  await page.waitForTimeout(500);
}
await shot("album-flock");

// ---- finale: 41 candles lit --------------------------------------------
await page.goto(`${base}/?scene=finale`, { waitUntil: "networkidle" });
await page.waitForTimeout(1500);
await shot("finale");

// ---- finale: the three wishes, once the cake is dark -------------------
await page.goto(`${base}/?scene=wish`, { waitUntil: "networkidle" });
await page.waitForTimeout(1500);
await shot("finale-wish");

// ---- end card ----------------------------------------------------------
await page.goto(`${base}/?scene=end`, { waitUntil: "networkidle" });
await page.waitForTimeout(1800);
await shot("portrait");

// ---- Belma sheet: drawn off the game's own canvas module ----------------
const sheetCtx = await browser.newContext({
  viewport: { width: 900, height: 520 },
  deviceScaleFactor: 1,
});
const sheet = await sheetCtx.newPage();
await sheet.goto(base, { waitUntil: "networkidle" });
await sheet.evaluate(async () => {
  const cast = await import("/src/cast.ts");
  document.getElementById("stage").style.display = "none";
  const c = document.createElement("canvas");
  c.width = 900;
  c.height = 520;
  c.style.cssText = "position:fixed;left:0;top:0;width:900px;height:520px";
  document.body.appendChild(c);
  const ctx = c.getContext("2d");
  const bg = ctx.createLinearGradient(0, 0, 0, 520);
  bg.addColorStop(0, "#d9e4c3");
  bg.addColorStop(1, "#b6cca0");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 900, 520);
  // The poses are ~311px (standing) and ~224px (sitting) wide at 3.8x, so
  // these anchors centre the three of them with even margins.
  const t = 0.7;
  cast.drawDog(ctx, { x: 191, y: 430, t, facing: "left", scale: 3.8, panting: true });
  cast.drawDog(ctx, { x: 511, y: 430, t, facing: "left", walking: true, phase: 1.1, scale: 3.8 });
  cast.drawDog(ctx, { x: 780, y: 430, t, facing: "right", sitting: true, panting: true, scale: 3.8 });
});
await sheet.screenshot({ path: `${OUT}/belma.png` });
console.log("wrote", `${OUT}/belma.png`);

await browser.close();

if (errors.length) {
  console.error("page errors:", errors);
  process.exit(1);
}
console.log("done");
