import { chromium } from "playwright";

const base = "http://127.0.0.1:3000";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 900, height: 520 } });
page.on("pageerror", (e) => console.log("ERR", String(e)));
await page.goto(base, { waitUntil: "networkidle" });
await page.evaluate(async () => {
  const cast = await import("/src/cast.ts");
  document.getElementById("game").style.display = "none";
  const c = document.createElement("canvas");
  c.width = 900;
  c.height = 520;
  c.style.cssText = "position:fixed;left:0;top:0;width:900px;height:520px;z-index:9999";
  document.body.appendChild(c);
  const ctx = c.getContext("2d");
  window.__render = (t, walking, sitting, herding) => {
    ctx.fillStyle = "#cddcae";
    ctx.fillRect(0, 0, 900, 520);
    cast.drawDog(ctx, { x: 300, y: 400, t, facing: "left", walking, phase: t * 9, scale: 4, sitting, herding, panting: !sitting });
    cast.drawDog(ctx, { x: 650, y: 400, t, facing: "right", walking, phase: t * 9 + 1.2, scale: 4, sitting, herding, barking: herding });
  };
  window.__render(0.6, false, false, false);
});
await page.waitForTimeout(400);
await page.screenshot({ path: "artifacts/30-belma-idle.png" });
await page.evaluate(() => window.__render(0.6, true, false, false));
await page.screenshot({ path: "artifacts/31-belma-walk.png" });
await page.evaluate(() => window.__render(0.6, false, true, false));
await page.screenshot({ path: "artifacts/32-belma-sit.png" });
await browser.close();
