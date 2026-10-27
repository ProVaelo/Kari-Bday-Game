import { chromium, devices } from "playwright";

const base = "http://127.0.0.1:3000";
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices["Pixel 7"], deviceScaleFactor: 2 });
const page = await ctx.newPage();
await page.goto(base, { waitUntil: "networkidle" });
await page.waitForTimeout(1000);
await page.screenshot({ path: "artifacts/40-title.png" });

const size = page.viewportSize();
await page.mouse.click(size.width / 2, size.height * 0.72);
await page.waitForTimeout(500);
for (let i = 0; i < 12; i++) {
  await page.mouse.click(size.width / 2, size.height * 0.55);
  await page.waitForTimeout(220);
}
await page.waitForTimeout(900);
await page.screenshot({ path: "artifacts/41-porch-start.png" });

// walk down the path so Belma trots alongside
await page.keyboard.down("ArrowDown");
await page.waitForTimeout(1100);
await page.keyboard.up("ArrowDown");
await page.keyboard.down("ArrowLeft");
await page.waitForTimeout(700);
await page.keyboard.up("ArrowLeft");
await page.waitForTimeout(600);
await page.screenshot({ path: "artifacts/42-walk-belma.png" });
await browser.close();
