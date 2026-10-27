import { chromium, devices } from "playwright";
import { mkdirSync } from "node:fs";

const base = process.env.BASE_URL || "http://127.0.0.1:3000";
mkdirSync("artifacts", { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices["Pixel 7"], deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on("console", (m) => {
  if (m.type() === "error" && !m.text().includes("vibrate")) errors.push(m.text());
});
page.on("pageerror", (e) => errors.push(String(e)));

// --- herding with Belma -------------------------------------------------
await page.goto(`${base}/?scene=hens`, { waitUntil: "networkidle" });
await page.waitForTimeout(1200);
const size = page.viewportSize();
const w = size.width;
const h = size.height;
await page.mouse.click(w - 178, h - 70);
await page.waitForTimeout(500);
await page.screenshot({ path: "artifacts/12-herd-start.png" });
await page.waitForTimeout(2600);
await page.screenshot({ path: "artifacts/13-herd-later.png" });

// --- finale: wish + blow ------------------------------------------------
await page.goto(`${base}/?scene=finale`, { waitUntil: "networkidle" });
await page.waitForTimeout(1200);
await page.screenshot({ path: "artifacts/14-finale-blow.png" });
for (let i = 0; i < 11; i++) {
  await page.mouse.click(w / 2, h - 92);
  await page.waitForTimeout(180);
}
await page.waitForTimeout(500);
await page.screenshot({ path: "artifacts/15-finale-cheer.png" });
await page.waitForTimeout(3200);
await page.screenshot({ path: "artifacts/16-end-after-blow.png" });

// --- cat hint in the garden --------------------------------------------
await page.goto(`${base}/?scene=garden`, { waitUntil: "networkidle" });
await page.waitForTimeout(1100);
await page.keyboard.down("ArrowUp");
await page.waitForTimeout(600);
await page.keyboard.up("ArrowUp");
await page.waitForTimeout(300);
await page.keyboard.press("KeyE");
await page.waitForTimeout(500);
await page.screenshot({ path: "artifacts/17-garfield-hint.png" });

// --- help card ----------------------------------------------------------
await page.mouse.click(w - 64, 28);
await page.waitForTimeout(500);
await page.screenshot({ path: "artifacts/18-help.png" });

// --- desktop gameplay ---------------------------------------------------
const dctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const dpage = await dctx.newPage();
await dpage.goto(`${base}/?scene=cats`, { waitUntil: "networkidle" });
await dpage.waitForTimeout(1600);
await dpage.screenshot({ path: "artifacts/19-desktop-play.png" });

console.log("ERRORS:", errors.length ? errors : "none");
console.log("viewport", w, h);
await browser.close();
