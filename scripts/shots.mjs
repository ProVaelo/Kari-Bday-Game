import { chromium, devices } from "playwright";
import { mkdirSync } from "node:fs";

const base = process.env.BASE_URL || "http://127.0.0.1:3000";
mkdirSync("artifacts", { recursive: true });

const browser = await chromium.launch();
const phone = devices["Pixel 7"];
const ctx = await browser.newContext({ ...phone, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
page.on("pageerror", (e) => errors.push(String(e)));

async function shot(url, name, wait = 1400, action) {
  await page.goto(`${base}${url}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(wait);
  if (action) await action();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `artifacts/${name}.png` });
  console.log("shot", name);
}

await shot("/", "01-title-phone", 1600);
await shot("/?scene=garden", "02-garden", 1400);
await shot("/?scene=hens", "03-hens", 1400);
await shot("/?scene=cats", "04-cats", 1400);
await shot("/?scene=finale", "05-finale", 1400);
await shot("/?scene=end", "06-end", 1600);

// desktop title
const dctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const dpage = await dctx.newPage();
await dpage.goto(base, { waitUntil: "networkidle" });
await dpage.waitForTimeout(1500);
await dpage.screenshot({ path: "artifacts/07-title-desktop.png" });
console.log("shot 07-title-desktop");

// play through intro on phone
await page.goto(base, { waitUntil: "networkidle" });
await page.waitForTimeout(900);
await page.mouse.click(195, 500);
await page.waitForTimeout(700);
await page.screenshot({ path: "artifacts/08-intro.png" });
for (let i = 0; i < 6; i++) {
  await page.mouse.click(195, 700);
  await page.waitForTimeout(500);
}
await page.screenshot({ path: "artifacts/09-play-start.png" });
// walk down into the garden
await page.keyboard.down("ArrowDown");
await page.waitForTimeout(1800);
await page.keyboard.up("ArrowDown");
await page.keyboard.down("ArrowRight");
await page.waitForTimeout(900);
await page.keyboard.up("ArrowRight");
await page.waitForTimeout(400);
await page.screenshot({ path: "artifacts/10-walk.png" });

// open help
await page.mouse.click(329, 28);
await page.waitForTimeout(600);
await page.screenshot({ path: "artifacts/11-help.png" });

console.log("ERRORS:", errors.length ? errors : "none");
await browser.close();
