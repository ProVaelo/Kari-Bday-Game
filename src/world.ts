/**
 * The homestead: Maplewood Cottage. Everything is painted once into a
 * big offscreen canvas at load, then blitted with the camera transform.
 */
import { type Ctx, TAU, blob, ell, mulberry32, rgba, rrect, shade } from "./paint";

export const WORLD_W = 2000;
export const WORLD_H = 1500;
const S = 1.6; // cache supersampling

export type Rect = { x: number; y: number; w: number; h: number };

export const HOUSE: Rect = { x: 90, y: 70, w: 520, h: 360 };
export const PORCH = { x: 100, y: 430, w: 500, h: 82 };
export const CAKE_TABLE: Rect = { x: 452, y: 438, w: 78, h: 46 };
export const CAKE_POS = { x: 491, y: 462 };
export const BENCH: Rect = { x: 142, y: 440, w: 100, h: 32 };
export const FRANK_SPOT = { x: 192, y: 456 };
export const ERIC_SPOT = { x: 412, y: 486 };
export const LASAGNA_SPOT = { x: 466, y: 470 };
export const BELMA_HOUSE = { x: 610, y: 470, w: 92, h: 76 };
export const PORCH_TABLE_TALK = { x: 491, y: 500 };

export const GARDEN_FENCE_X = 646;
export const GARDEN_BEDS: Rect[] = [
  { x: 135, y: 620, w: 190, h: 48 },
  { x: 135, y: 700, w: 190, h: 48 },
  { x: 135, y: 780, w: 190, h: 48 },
];
export const PHEOBY_SPOT = { x: 656, y: 646 };
export const GARFIELD_SPOT = { x: 438, y: 726 };
export const BIRDBATH = { x: 470, y: 610 };
export const WHEELBARROW = { x: 290, y: 868 };

export const ELLA_SPOT = { x: 1070, y: 900 };
export const CHARLES_SPOT = { x: 898, y: 700 };
export const MAX_SPOT = { x: 962, y: 748 };
export const OAK = { x: 1140, y: 610 };

export const BARN: Rect = { x: 1240, y: 830, w: 500, h: 300 };
export const HAY1: Rect = { x: 1286, y: 1156, w: 74, h: 54 };
export const HAY2: Rect = { x: 1384, y: 1180, w: 66, h: 48 };
export const WAND_SPOT = { x: 1416, y: 1184 };
export const BARN_DOOR = { x: 1450, y: 1126 };

export const PADDOCK = { x: 1500, y: 1210, w: 380, h: 240 };
export const GATE = { x: 1488, y: 1300, w: 26, h: 92 };
export const GATE_CENTER = { x: 1501, y: 1346 };
export const HENHOUSE: Rect = { x: 1600, y: 1096, w: 218, h: 124 };
export const PADDOCK_INNER = { x: 1512, y: 1222, w: 356, h: 216 };

export const POND = { cx: 620, cy: 1330, rx: 250, ry: 135 };
export const REEDS = { x: 890, y: 1252 };
export const PREE_SPOT = { x: 893, y: 1258 };

export const START = { x: 360, y: 562 };

/** Collision rectangles, built once. */
export const SOLIDS: Rect[] = [
  HOUSE,
  BARN,
  { x: 100, y: 502, w: 200, h: 12 },
  { x: 390, y: 502, w: 210, h: 12 },
  BENCH,
  CAKE_TABLE,
  BELMA_HOUSE,
  ...GARDEN_BEDS,
  { x: GARDEN_FENCE_X - 4, y: 540, w: 12, h: 180 },
  { x: GARDEN_FENCE_X - 4, y: 800, w: 12, h: 210 },
  { x: BIRDBATH.x - 20, y: BIRDBATH.y - 16, w: 40, h: 30 },
  { x: WHEELBARROW.x - 26, y: WHEELBARROW.y - 30, w: 62, h: 52 },
  { x: 1228, y: 800, w: 26, h: 330 },
  { x: 1600, y: 1096, w: 218, h: 124 },
  // paddock fence
  { x: 1490, y: 1200, w: 400, h: 14 },
  { x: 1876, y: 1200, w: 14, h: 260 },
  { x: 1490, y: 1446, w: 400, h: 14 },
  { x: 1490, y: 1200, w: 14, h: 100 },
  { x: 1490, y: 1392, w: 14, h: 68 },
  // tree trunks
  { x: OAK.x - 22, y: OAK.y - 20, w: 44, h: 44 },
  { x: 752, y: 196, w: 34, h: 36 },
  { x: 1512, y: 236, w: 30, h: 34 },
  { x: 1858, y: 660, w: 38, h: 40 },
  { x: 76, y: 1050, w: 34, h: 36 },
  { x: 1040, y: 1402, w: 36, h: 38 },
  // hay
  HAY1,
  HAY2,
  // mailbox + sign
  { x: 300, y: 512, w: 22, h: 24 },
  { x: 392, y: 1032, w: 26, h: 22 },
];

export const TALL_GRASS = [
  { x: 820, y: 520, r: 120 },
  { x: 1250, y: 760, r: 130 },
  { x: 1090, y: 1080, r: 100 },
  { x: 760, y: 940, r: 90 },
  { x: 880, y: 1380, r: 110 },
  { x: 1760, y: 560, r: 120 },
];

export const FLOWERS = [
  { x: 560, y: 590, c: "#d9a0b4" },
  { x: 590, y: 640, c: "#e8c46b" },
  { x: 420, y: 610, c: "#b7a8d4" },
  { x: 700, y: 860, c: "#e8c46b" },
  { x: 1020, y: 620, c: "#d9a0b4" },
  { x: 960, y: 980, c: "#f0e0b0" },
  { x: 1340, y: 960, c: "#b7a8d4" },
  { x: 820, y: 780, c: "#f0e0b0" },
  { x: 1110, y: 1240, c: "#d9a0b4" },
  { x: 300, y: 980, c: "#e8c46b" },
];

export function isPond(x: number, y: number, pad = 0) {
  const nx = (x - POND.cx) / (POND.rx + pad);
  const ny = (y - POND.cy) / (POND.ry + pad);
  return nx * nx + ny * ny < 1;
}

/* ------------------------------------------------------------------ */

const G = {
  grass: "#94a56a",
  grassLight: "#a8b878",
  grassDark: "#7c8d54",
  gold: "#b7a562",
  dirt: "#c9ac84",
  dirtLight: "#d9c19b",
  dirtDark: "#ae8f68",
  wood: "#a9845c",
  woodDark: "#856545",
  woodLight: "#c2a179",
  cream: "#f1e3c8",
  trim: "#f7eedb",
  roof: "#b06046",
  roofDark: "#8f4934",
  barn: "#a8493a",
  barnDark: "#8a382c",
  coop: "#e3c07a",
  water: "#5f8f8c",
  autumn: ["#c7793d", "#d99a46", "#a8622f", "#e0b155", "#8f7a3c"],
};

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

/* ------------------------------------------------------------------ */
/* Painting kit: the timber, shingle and shadow helpers every prop uses */
/* ------------------------------------------------------------------ */

/** Soft radial contact shadow — buildings sit on the grass, not above it. */
function softShadow(ctx: Ctx, x: number, y: number, rx: number, ry: number, a = 0.26) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, rx);
  g.addColorStop(0, `rgba(38,30,20,${a})`);
  g.addColorStop(0.58, `rgba(38,30,20,${a * 0.5})`);
  g.addColorStop(1, "rgba(38,30,20,0)");
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/**
 * Vertical board siding: every board gets its own tint, a crease on the left,
 * a lit edge on the right and a few grain curves. Call inside a clip.
 */
function boards(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  base: string,
  seed: number,
  step = 18,
) {
  const rnd = mulberry32(seed);
  for (let bx = x; bx < x + w; bx += step) {
    const bw = Math.min(step, x + w - bx);
    ctx.fillStyle = shade(base, (rnd() - 0.5) * 0.09);
    ctx.fillRect(bx, y, bw, h);
    ctx.fillStyle = "rgba(44,22,14,0.18)";
    ctx.fillRect(bx, y, 1.3, h);
    ctx.fillStyle = "rgba(255,228,192,0.09)";
    ctx.fillRect(bx + bw - 2, y, 1.7, h);
    ctx.strokeStyle = "rgba(60,30,20,0.1)";
    ctx.lineWidth = 0.8;
    const lines = Math.max(1, Math.round(bw / 9));
    for (let i = 0; i < lines; i++) {
      const gx = bx + 2.5 + rnd() * Math.max(1, bw - 5);
      const gy = y + rnd() * h * 0.6;
      const gl = h * (0.12 + rnd() * 0.2);
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.bezierCurveTo(gx + 1.6, gy + gl * 0.4, gx - 1.2, gy + gl * 0.7, gx + 0.8, gy + gl);
      ctx.stroke();
    }
    if (rnd() > 0.86) {
      ctx.fillStyle = "rgba(48,26,16,0.22)";
      ctx.beginPath();
      ctx.ellipse(bx + bw * 0.5, y + rnd() * h, 1.5, 2.3, 0.3, 0, TAU);
      ctx.fill();
    }
  }
}

/** A rounded shingle tab, flat top, soft bottom corners. */
function shingleTab(ctx: Ctx, x: number, y: number, w: number, h: number) {
  const r = Math.min(3.2, w * 0.18);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.closePath();
}

/** Staggered shingle courses filling a rect (clip outside if the roof curves). */
function shingles(
  ctx: Ctx,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  base: string,
  seed: number,
  rowH = 12,
  tabW = 26,
) {
  const rnd = mulberry32(seed);
  let row = 0;
  for (let y = y0; y < y1; y += rowH) {
    const offset = row % 2 ? tabW * 0.5 : 0;
    for (let x = x0 - offset; x < x1; x += tabW) {
      ctx.fillStyle = shade(base, (rnd() - 0.5) * 0.12);
      shingleTab(ctx, x, y, tabW - 1.5, rowH - 0.5);
      ctx.fill();
      // bottom lip shadow
      ctx.fillStyle = "rgba(28,18,14,0.22)";
      ctx.fillRect(x, y + rowH - 2.6, tabW - 1.5, 1.6);
      // lit top edge
      ctx.fillStyle = "rgba(255,232,196,0.07)";
      ctx.fillRect(x, y, tabW - 1.5, 1.2);
    }
    row++;
  }
}

/** White-painted trim with a soft bevel instead of a flat stroke. */
function trim(ctx: Ctx, x: number, y: number, w: number, h: number, t: number, color: string, r = 3) {
  ctx.save();
  ctx.strokeStyle = "rgba(40,26,18,0.28)";
  ctx.lineWidth = t + 1.8;
  rrect(ctx, x, y, w, h, r);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = t;
  rrect(ctx, x, y, w, h, r);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = Math.max(1, t * 0.22);
  rrect(ctx, x - t * 0.32, y - t * 0.32, w, h, r);
  ctx.stroke();
  ctx.strokeStyle = "rgba(120,96,70,0.22)";
  rrect(ctx, x + t * 0.3, y + t * 0.3, w, h, r);
  ctx.stroke();
  ctx.restore();
}

/** Weeds and grass tufts that soften where a building meets the ground. */
function weedTuft(ctx: Ctx, x: number, y: number, s: number, seed: number) {
  const rnd = mulberry32(seed);
  for (let i = 0; i < 7; i++) {
    const bx = x + (rnd() - 0.5) * 26 * s;
    const lean = (rnd() - 0.5) * 10 * s;
    const hh = (7 + rnd() * 12) * s;
    ctx.strokeStyle = rnd() > 0.5 ? "rgba(112,134,70,0.9)" : "rgba(146,162,92,0.85)";
    ctx.lineWidth = 1.5 * s;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(bx, y);
    ctx.quadraticCurveTo(bx + lean * 0.4, y - hh * 0.6, bx + lean, y - hh);
    ctx.stroke();
  }
}

/**
 * A fence post: rounded timber body with a side-lit gradient, ring grain and
 * a sun-bleached top. `cy` is the middle of the post, `hh` its half height.
 */
function fencePost(ctx: Ctx, cx: number, cy: number, hh: number, w: number, seed: number) {
  const rnd = mulberry32(seed);
  const top = cy - hh;
  softShadow(ctx, cx + 3, cy + hh + 2, w * 1.7, 3.4, 0.2);
  const g = ctx.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
  g.addColorStop(0, "#7d5c3a");
  g.addColorStop(0.34, G.woodLight);
  g.addColorStop(0.74, G.wood);
  g.addColorStop(1, G.woodDark);
  ctx.fillStyle = g;
  const r = w * 0.3;
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, cy + hh - r);
  ctx.quadraticCurveTo(cx - w / 2, cy + hh, cx - w / 2 + r, cy + hh);
  ctx.lineTo(cx + w / 2 - r, cy + hh);
  ctx.quadraticCurveTo(cx + w / 2, cy + hh, cx + w / 2, cy + hh - r);
  ctx.lineTo(cx + w / 2, top + r);
  ctx.quadraticCurveTo(cx + w / 2, top, cx + w / 2 - r, top);
  ctx.lineTo(cx - w / 2 + r, top);
  ctx.quadraticCurveTo(cx - w / 2, top, cx - w / 2, top + r);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = "rgba(66,44,24,0.3)";
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 3; i++) {
    const gy = top + 5 + rnd() * Math.max(2, hh * 2 - 10);
    ctx.beginPath();
    ctx.moveTo(cx - w / 2 + 0.8, gy);
    ctx.quadraticCurveTo(cx, gy + 2, cx + w / 2 - 0.8, gy - 1.2);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = "rgba(232,206,160,0.42)";
  ell(ctx, cx, top + 1.2, w / 2 - 0.7, 1.5);
  ctx.fill();
}

/**
 * A weathered rail between two points: two-tone timber, a lit top face, a
 * shaded underside and a little ring grain and knotting.
 */
function fenceRail(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, w: number, seed: number) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 2) return;
  const rnd = mulberry32(seed);
  ctx.save();
  ctx.translate(x1, y1);
  ctx.rotate(Math.atan2(y2 - y1, x2 - x1));
  const g = ctx.createLinearGradient(0, -w / 2, 0, w / 2);
  g.addColorStop(0, "#cba776");
  g.addColorStop(0.4, "#a07c52");
  g.addColorStop(1, "#6a4c31");
  ctx.fillStyle = g;
  const r = w * 0.34;
  ctx.beginPath();
  ctx.moveTo(r, -w / 2);
  ctx.lineTo(len - r, -w / 2);
  ctx.quadraticCurveTo(len, -w / 2, len, -w / 2 + r);
  ctx.lineTo(len, w / 2 - r);
  ctx.quadraticCurveTo(len, w / 2, len - r, w / 2);
  ctx.lineTo(r, w / 2);
  ctx.quadraticCurveTo(0, w / 2, 0, w / 2 - r);
  ctx.lineTo(0, -w / 2 + r);
  ctx.quadraticCurveTo(0, -w / 2, r, -w / 2);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = "rgba(68,46,26,0.26)";
  ctx.lineWidth = 0.8;
  const lines = Math.max(2, Math.round(len / 46));
  for (let i = 0; i < lines; i++) {
    const gx = rnd() * len;
    ctx.beginPath();
    ctx.moveTo(gx, -w / 2 + 0.8);
    ctx.quadraticCurveTo(gx + 7, 0, gx - 3, w / 2 - 0.8);
    ctx.stroke();
  }
  if (len > 70) {
    ctx.fillStyle = "rgba(58,38,20,0.3)";
    ell(ctx, len * (0.3 + rnd() * 0.4), (rnd() - 0.5) * w * 0.4, 2.6, 1.7);
    ctx.fill();
  }
  const lig = ctx.createLinearGradient(0, -w / 2, 0, 0);
  lig.addColorStop(0, "rgba(255,240,208,0.44)");
  lig.addColorStop(1, "rgba(255,240,208,0)");
  ctx.fillStyle = lig;
  ctx.fillRect(0, -w / 2, len, w / 2);
  const shd = ctx.createLinearGradient(0, 0, 0, w / 2);
  shd.addColorStop(0, "rgba(20,12,6,0)");
  shd.addColorStop(1, "rgba(20,12,6,0.3)");
  ctx.fillStyle = shd;
  ctx.fillRect(0, 0, len, w / 2);
  ctx.restore();
  ctx.restore();
}

/** A hay bale: straw body, twine bands, lit top and thick shadow. */
function hayBale(ctx: Ctx, bx: number, by: number, bw: number, bh: number, seed: number) {
  const rnd = mulberry32(seed);
  softShadow(ctx, bx + bw / 2 + 3, by + bh + 1, bw * 0.72, bh * 0.34, 0.3);
  // sides
  ctx.beginPath();
  ctx.moveTo(bx + 5, by);
  ctx.bezierCurveTo(bx, by + bh * 0.4, bx + 1, by + bh - 4, bx + 6, by + bh);
  ctx.lineTo(bx + bw - 6, by + bh);
  ctx.bezierCurveTo(bx + bw - 1, by + bh - 4, bx + bw, by + bh * 0.4, bx + bw - 5, by);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, by, 0, by + bh);
  g.addColorStop(0, "#e3c179");
  g.addColorStop(0.5, "#d3ab61");
  g.addColorStop(1, "#b98f47");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = "rgba(96,70,34,0.35)";
  ctx.lineWidth = 1;
  ctx.stroke();
  // straw strands
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(bx + 5, by);
  ctx.bezierCurveTo(bx, by + bh * 0.4, bx + 1, by + bh - 4, bx + 6, by + bh);
  ctx.lineTo(bx + bw - 6, by + bh);
  ctx.bezierCurveTo(bx + bw - 1, by + bh - 4, bx + bw, by + bh * 0.4, bx + bw - 5, by);
  ctx.closePath();
  ctx.clip();
  for (let i = 0; i < 46; i++) {
    const sx = bx + 3 + rnd() * (bw - 6);
    const sy = by + 2 + rnd() * (bh - 4);
    ctx.strokeStyle = rnd() > 0.45 ? "rgba(246,222,160,0.5)" : "rgba(150,112,52,0.35)";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + (rnd() - 0.5) * 7, sy + (rnd() - 0.5) * 4);
    ctx.stroke();
  }
  // twine
  ctx.strokeStyle = "rgba(120,88,44,0.55)";
  ctx.lineWidth = 1.6;
  for (const tx of [bx + bw * 0.3, bx + bw * 0.7]) {
    ctx.beginPath();
    ctx.moveTo(tx, by + 1);
    ctx.lineTo(tx - 1, by + bh - 1);
    ctx.stroke();
  }
  // lit top face
  const tg = ctx.createLinearGradient(0, by - 2, 0, by + 7);
  tg.addColorStop(0, "rgba(255,238,186,0.95)");
  tg.addColorStop(1, "rgba(226,190,120,0.2)");
  ctx.fillStyle = tg;
  ctx.fillRect(bx + 2, by - 1, bw - 4, 8);
  ctx.restore();
}

export function buildWorldBase(): HTMLCanvasElement {
  const c = canvas(Math.floor(WORLD_W * S), Math.floor(WORLD_H * S));
  const ctx = c.getContext("2d")!;
  ctx.scale(S, S);
  const rnd = mulberry32(4112);

  // Vegetation has its own stream so the building textures keep the exact
  // random sequence they were painted with, even though the draw order now
  // depends on where each plant stands.
  const rndVeg = mulberry32(7717);

  drawGround(ctx, rnd);
  drawPaths(ctx, rnd);
  drawPond(ctx, rnd);
  drawGarden(ctx, rnd);
  drawTreeLine(ctx, rndVeg);
  for (const v of VEGETATION) if (isBehindBuilding(v)) drawVeg(ctx, v, rndVeg);
  drawHouse(ctx, rnd);
  drawBarn(ctx, rnd);
  drawCoop(ctx, rnd);
  drawSignMounts(ctx);
  drawFences(ctx, rnd);
  for (const v of VEGETATION) if (!isBehindBuilding(v)) drawVeg(ctx, v, rndVeg);
  drawDetails(ctx, rnd);

  if (import.meta.env.DEV) {
    for (const v of VEGETATION) {
      for (const b of BUILDING_RECTS) {
        if (v.x > b.x - 8 && v.x < b.x + b.w + 8 && v.y > b.y && v.y < b.y + b.h) {
          console.warn(
            `world.ts: ${v.kind} at ${v.x},${v.y} stands inside a building footprint — move it clear so foliage never paints over a wall`,
          );
        }
      }
    }
  }

  return c;
}

/* ------------------------------------------------------------------ */

function drawGround(ctx: Ctx, rnd: () => number) {
  const g = ctx.createLinearGradient(0, 0, WORLD_W * 0.4, WORLD_H);
  g.addColorStop(0, "#9aab6f");
  g.addColorStop(0.5, G.grass);
  g.addColorStop(1, "#8b9c60");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // broad mottled patches
  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = i % 3 === 0 ? rgba(G.grassDark, 0.16) : rgba(G.grassLight, 0.14);
    blob(ctx, rnd() * WORLD_W, rnd() * WORLD_H, 40 + rnd() * 120, 0.22, rnd() * 9);
    ctx.fill();
  }

  // grass blades
  for (let i = 0; i < 5200; i++) {
    const x = rnd() * WORLD_W;
    const y = rnd() * WORLD_H;
    const h = 3 + rnd() * 5;
    ctx.strokeStyle = rnd() > 0.6 ? rgba(G.grassLight, 0.5) : rgba(G.grassDark, 0.36);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + (rnd() - 0.5) * 2, y - h * 0.6, x + (rnd() - 0.5) * 3.4, y - h);
    ctx.stroke();
  }

  // fallen autumn leaves
  for (let i = 0; i < 460; i++) {
    const x = rnd() * WORLD_W;
    const y = rnd() * WORLD_H;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rnd() * TAU);
    ctx.fillStyle = rgba(G.autumn[Math.floor(rnd() * G.autumn.length)], 0.5);
    ell(ctx, 0, 0, 1.6 + rnd() * 2, 0.8 + rnd() * 1);
    ctx.fill();
    ctx.restore();
  }

  // clover + tiny wildflowers
  for (let i = 0; i < 260; i++) {
    const x = rnd() * WORLD_W;
    const y = rnd() * WORLD_H;
    ctx.fillStyle = rnd() > 0.5 ? "rgba(240,230,190,0.5)" : "rgba(216,178,190,0.4)";
    ctx.beginPath();
    ctx.arc(x, y, 1.1, 0, TAU);
    ctx.fill();
  }

  // darker edges beyond the fence for depth
  const edge = ctx.createLinearGradient(0, 0, 0, 90);
  edge.addColorStop(0, "rgba(40,52,30,0.34)");
  edge.addColorStop(1, "rgba(40,52,30,0)");
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, WORLD_W, 90);
  ctx.save();
  ctx.translate(WORLD_W, 0);
  ctx.scale(-1, 1);
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, WORLD_W, 90);
  ctx.restore();
}

function fringe(ctx: Ctx, pts: Array<[number, number]>, width: number, color: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();
}

function drawPaths(ctx: Ctx, rnd: () => number) {
  const main: Array<[number, number]> = [
    [352, 540],
    [352, 700],
    [356, 880],
    [364, 1010],
    [410, 1104],
    [540, 1148],
    [720, 1162],
    [880, 1180],
    [1030, 1210],
    [1160, 1246],
    [1300, 1290],
    [1420, 1326],
    [1512, 1346],
  ];
  const branch: Array<[number, number]> = [
    [352, 762],
    [470, 758],
    [600, 760],
    [670, 768],
    [820, 792],
    [930, 806],
  ];
  const pondSpur: Array<[number, number]> = [
    [352, 1020],
    [300, 1090],
    [290, 1130],
  ];
  for (const [pts, w] of [
    [main, 78],
    [branch, 58],
    [pondSpur, 52],
  ] as Array<[Array<[number, number]>, number]>) {
    fringe(ctx, pts, w + 12, rgba(G.dirtDark, 0.55));
    fringe(ctx, pts, w, G.dirt);
    fringe(ctx, pts, w - 16, G.dirtLight);
  }

  // wheel ruts
  ctx.strokeStyle = rgba("#a98a63", 0.35);
  ctx.lineWidth = 2.4;
  ctx.setLineDash([16, 22]);
  for (const off of [-18, 18]) {
    ctx.beginPath();
    main.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x + off, y) : ctx.lineTo(x + off, y)));
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // pebbles and path edges
  for (let i = 0; i < 240; i++) {
    const [x, y] = main[Math.floor(rnd() * main.length)];
    const px = x + (rnd() - 0.5) * 70;
    const py = y + (rnd() - 0.5) * 44;
    ctx.fillStyle = rnd() > 0.4 ? "rgba(160,140,112,0.55)" : "rgba(240,228,200,0.4)";
    ell(ctx, px, py, 1.4 + rnd() * 2.4, 1 + rnd() * 1.6, rnd() * 3);
    ctx.fill();
  }
}

function drawPond(ctx: Ctx, rnd: () => number) {
  const { cx, cy, rx, ry } = POND;
  // muddy rim
  ctx.fillStyle = "#b8a179";
  ell(ctx, cx, cy + 4, rx + 22, ry + 16);
  ctx.fill();
  ctx.fillStyle = "#a98f66";
  ell(ctx, cx, cy + 2, rx + 12, ry + 8);
  ctx.fill();
  // water
  const wg = ctx.createRadialGradient(cx - 60, cy - 50, 20, cx, cy, rx);
  wg.addColorStop(0, "#7fae9f");
  wg.addColorStop(0.55, G.water);
  wg.addColorStop(1, "#416b6c");
  ctx.fillStyle = wg;
  ell(ctx, cx, cy, rx, ry);
  ctx.fill();

  // reflections
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
  ctx.clip();
  ctx.fillStyle = "rgba(210,230,210,0.2)";
  for (let i = 0; i < 16; i++) {
    const yy = cy - ry + rnd() * ry * 2;
    const xx = cx - rx + rnd() * rx * 2;
    ell(ctx, xx, yy, 14 + rnd() * 34, 2 + rnd() * 2.4);
    ctx.fill();
  }
  ctx.fillStyle = "rgba(40,70,60,0.18)";
  for (let i = 0; i < 8; i++) {
    ell(ctx, cx - rx * 0.5 + rnd() * rx, cy + ry * 0.2 + rnd() * ry * 0.5, 30, 8);
    ctx.fill();
  }
  ctx.restore();

  // lily pads
  for (const [lx, ly, r] of [
    [-110, 40, 17],
    [-70, 66, 12],
    [60, -30, 15],
    [120, 20, 11],
    [-20, 74, 9],
    [30, 52, 13],
  ] as Array<[number, number, number]>) {
    const px = cx + lx;
    const py = cy + ly;
    ctx.fillStyle = "#5d7f45";
    ctx.beginPath();
    ctx.arc(px, py, r, 0.2, TAU - 0.2);
    ctx.lineTo(px + 2, py);
    ctx.fill();
    ctx.fillStyle = "rgba(160,190,130,0.35)";
    ctx.beginPath();
    ctx.arc(px - r * 0.2, py - r * 0.2, r * 0.55, 0, TAU);
    ctx.fill();
    if (r > 13) {
      ctx.fillStyle = "#e8b6c4";
      ctx.beginPath();
      ctx.arc(px + 3, py - 4, 3, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#f6dfa8";
      ctx.beginPath();
      ctx.arc(px + 3, py - 4, 1.2, 0, TAU);
      ctx.fill();
    }
  }

  // reeds on the east shore
  for (let i = 0; i < 46; i++) {
    const a = -0.7 + rnd() * 1.1;
    const px = cx + Math.cos(a) * (rx + 6);
    const py = cy + Math.sin(a) * (ry + 6);
    ctx.strokeStyle = rnd() > 0.5 ? "#7d8c4d" : "#98a35c";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(px, py + 8);
    ctx.quadraticCurveTo(px + (rnd() - 0.5) * 6, py - 12, px + (rnd() - 0.5) * 12, py - 26 - rnd() * 16);
    ctx.stroke();
    if (rnd() > 0.62) {
      ctx.fillStyle = "#7a5a3a";
      ell(ctx, px + 2, py - 28 - rnd() * 12, 2.2, 5.2, 0.2);
      ctx.fill();
    }
  }

  // rocks at the shore
  for (let i = 0; i < 14; i++) {
    const a = rnd() * TAU;
    const px = cx + Math.cos(a) * (rx + 14);
    const py = cy + Math.sin(a) * (ry + 12);
    ctx.fillStyle = rnd() > 0.5 ? "#9a968c" : "#b3ada0";
    ell(ctx, px, py, 6 + rnd() * 9, 3 + rnd() * 5);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ell(ctx, px - 2, py - 3, 3, 1.6);
    ctx.fill();
  }

  // little frog on a rock
  ctx.fillStyle = "#7d9a4e";
  ell(ctx, cx + 150, cy - 88, 6, 4.6, 0.1);
  ctx.fill();
  ctx.fillStyle = "#5d7a38";
  ell(ctx, cx + 146, cy - 90, 3, 2.6);
  ctx.fill();
  ctx.fillStyle = "#241f18";
  ctx.beginPath();
  ctx.arc(cx + 151, cy - 92, 0.8, 0, TAU);
  ctx.arc(cx + 155, cy - 92, 0.8, 0, TAU);
  ctx.fill();
}

function flowerClump(ctx: Ctx, x: number, y: number, color: string, seed: number) {
  const rnd = mulberry32(seed);
  for (let i = 0; i < 9; i++) {
    const px = x + (rnd() - 0.5) * 30;
    const py = y + (rnd() - 0.5) * 16;
    ctx.strokeStyle = "rgba(90,110,60,0.7)";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(px, py + 4);
    ctx.lineTo(px + (rnd() - 0.5) * 3, py - 4 - rnd() * 4);
    ctx.stroke();
    ctx.fillStyle = color;
    for (let p = 0; p < 4; p++) {
      const a = (p / 4) * TAU;
      ctx.beginPath();
      ctx.arc(px + Math.cos(a) * 1.6, py - 6 + Math.sin(a) * 1.6, 1.3, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = "#f3d98b";
    ctx.beginPath();
    ctx.arc(px, py - 6, 0.9, 0, TAU);
    ctx.fill();
  }
}

function drawGarden(ctx: Ctx, rnd: () => number) {
  // flower bed along the porch step
  ctx.fillStyle = "#c3a97e";
  rrect(ctx, 118, 520, 180, 26, 6);
  ctx.fill();
  for (let i = 0; i < 7; i++) flowerClump(ctx, 130 + i * 24, 528, i % 2 ? "#d98da0" : "#e9b45c", 70 + i);

  // veggie beds — planked box planters, not flat rectangles
  for (const [bi, bed] of GARDEN_BEDS.entries()) {
    softShadow(ctx, bed.x + bed.w / 2 + 4, bed.y + bed.h + 6, bed.w * 0.54, 13, 0.26);
    const bedBox = () => {
      const r = 6;
      ctx.beginPath();
      ctx.moveTo(bed.x + r, bed.y);
      ctx.lineTo(bed.x + bed.w - r, bed.y);
      ctx.quadraticCurveTo(bed.x + bed.w, bed.y, bed.x + bed.w, bed.y + r);
      ctx.lineTo(bed.x + bed.w, bed.y + bed.h - r);
      ctx.quadraticCurveTo(bed.x + bed.w, bed.y + bed.h, bed.x + bed.w - r, bed.y + bed.h);
      ctx.lineTo(bed.x + r, bed.y + bed.h);
      ctx.quadraticCurveTo(bed.x, bed.y + bed.h, bed.x, bed.y + bed.h - r);
      ctx.lineTo(bed.x, bed.y + r);
      ctx.quadraticCurveTo(bed.x, bed.y, bed.x + r, bed.y);
      ctx.closePath();
    };
    bedBox();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = "#8a6a45";
    ctx.fillRect(bed.x - 1, bed.y - 1, bed.w + 2, bed.h + 2);
    boards(ctx, bed.x, bed.y, bed.w, bed.h, "#8a6a45", 900 + bi * 31, 24);
    // sun-lit rim, shaded base and one dark weather stain
    const btg = ctx.createLinearGradient(0, bed.y, 0, bed.y + bed.h);
    btg.addColorStop(0, "rgba(255,234,194,0.34)");
    btg.addColorStop(0.3, "rgba(255,234,194,0.05)");
    btg.addColorStop(1, "rgba(30,18,10,0.3)");
    ctx.fillStyle = btg;
    ctx.fillRect(bed.x - 1, bed.y - 1, bed.w + 2, bed.h + 2);
    ctx.fillStyle = "rgba(48,30,16,0.2)";
    ell(ctx, bed.x + bed.w * (0.2 + (bi % 3) * 0.3), bed.y + bed.h - 6, 26, 6);
    ctx.fill();
    ctx.restore();
    // corner posts
    for (const [cpx, cpy] of [
      [bed.x + 5, bed.y + 4],
      [bed.x + bed.w - 5, bed.y + 4],
      [bed.x + 5, bed.y + bed.h - 4],
      [bed.x + bed.w - 5, bed.y + bed.h - 4],
    ] as Array<[number, number]>) {
      const pg = ctx.createLinearGradient(cpx - 4, 0, cpx + 4, 0);
      pg.addColorStop(0, "#7a5a38");
      pg.addColorStop(0.4, "#b28c5e");
      pg.addColorStop(1, "#66472a");
      ctx.fillStyle = pg;
      rrect(ctx, cpx - 3.4, cpy - 4, 6.8, 8, 1.6);
      ctx.fill();
      ctx.fillStyle = "rgba(255,238,200,0.3)";
      rrect(ctx, cpx - 3.4, cpy - 4, 6.8, 1.5, 0.7);
      ctx.fill();
    }
    // soil inside the rim, then the crops
    ctx.save();
    bedBox();
    ctx.clip();
    ctx.fillStyle = "#6d5233";
    rrect(ctx, bed.x + 4, bed.y + 4, bed.w - 8, bed.h - 8, 4);
    ctx.fill();
    const sg2 = ctx.createLinearGradient(0, bed.y + 2, 0, bed.y + bed.h);
    sg2.addColorStop(0, "rgba(22,13,7,0.44)");
    sg2.addColorStop(0.55, "rgba(22,13,7,0.06)");
    sg2.addColorStop(1, "rgba(255,236,196,0.06)");
    ctx.fillStyle = sg2;
    rrect(ctx, bed.x + 4, bed.y + 4, bed.w - 8, bed.h - 8, 4);
    ctx.fill();
    // soil texture
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = i % 2 ? "rgba(46,34,22,0.35)" : "rgba(146,116,82,0.32)";
      ell(ctx, bed.x + 8 + rnd() * (bed.w - 16), bed.y + 8 + rnd() * (bed.h - 16), 1.2 + rnd() * 2, 0.8 + rnd());
      ctx.fill();
    }
    // crops
    for (let i = 0; i < 6; i++) {
      const px = bed.x + 18 + i * 30;
      const py = bed.y + 24;
      if (bi === 0) {
        // cabbages
        ctx.fillStyle = "#7f9a56";
        ell(ctx, px, py, 11, 9);
        ctx.fill();
        ctx.fillStyle = "#93ae63";
        ell(ctx, px - 2, py - 2, 7, 5);
        ctx.fill();
        ctx.strokeStyle = "rgba(70,90,50,0.5)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(px, py, 5, 0.3, 2.4);
        ctx.stroke();
      } else if (bi === 1) {
        // carrots
        ctx.strokeStyle = "#6f8f4c";
        ctx.lineWidth = 1.6;
        for (let k = 0; k < 3; k++) {
          ctx.beginPath();
          ctx.moveTo(px + k * 2 - 2, py + 4);
          ctx.lineTo(px + (k - 1) * 5, py - 10);
          ctx.stroke();
        }
        ctx.fillStyle = "#d88a49";
        ctx.beginPath();
        ctx.moveTo(px - 4, py + 2);
        ctx.lineTo(px + 4, py + 2);
        ctx.lineTo(px, py + 12);
        ctx.closePath();
        ctx.fill();
      } else {
        // pumpkins
        ctx.fillStyle = "#de8c3f";
        ell(ctx, px, py + 2, 12, 9);
        ctx.fill();
        ctx.strokeStyle = "rgba(160,84,30,0.6)";
        ctx.lineWidth = 1.2;
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath();
          ctx.arc(px + k * 4, py + 2, 6, -1.2, 1.2);
          ctx.stroke();
        }
        ctx.fillStyle = "#6b7f42";
        ctx.beginPath();
        ctx.moveTo(px, py - 6);
        ctx.lineTo(px + 2, py - 11);
        ctx.lineTo(px + 4, py - 6);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // wooden garden fence on the east side, gap for the path
  for (const [y0, y1] of [
    [540, 720],
    [800, 1010],
  ] as Array<[number, number]>) {
    // rails run behind the palings
    fenceRail(ctx, GARDEN_FENCE_X + 2.4, y0 + 3, GARDEN_FENCE_X + 2.4, y1 - 3, 5, y0 + 11);
    fenceRail(ctx, GARDEN_FENCE_X - 2.4, y0 + 3, GARDEN_FENCE_X - 2.4, y1 - 3, 5, y0 + 12);
    for (let y = y0; y <= y1; y += 26) {
      fencePost(ctx, GARDEN_FENCE_X, y + 14, 15, 8, y * 1.7 + y0);
    }
  }

  // birdbath
  {
    const { x, y } = BIRDBATH;
    ctx.fillStyle = "rgba(50,40,30,0.2)";
    ell(ctx, x, y + 8, 22, 8);
    ctx.fill();
    ctx.fillStyle = "#b5b0a3";
    rrect(ctx, x - 5, y - 16, 10, 26, 4);
    ctx.fill();
    ctx.fillStyle = "#c9c4b6";
    ell(ctx, x, y - 18, 22, 9);
    ctx.fill();
    ctx.fillStyle = "#8fb4b2";
    ell(ctx, x, y - 19, 17, 6);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.4)";
    ell(ctx, x - 5, y - 21, 6, 2);
    ctx.fill();
    // little bird
    ctx.fillStyle = "#7d9ac0";
    ell(ctx, x + 12, y - 24, 4.4, 3.4, -0.2);
    ctx.fill();
    ctx.fillStyle = "#5e7a9c";
    ell(ctx, x + 10, y - 27, 2.8, 2.4);
    ctx.fill();
    ctx.fillStyle = "#e8a23f";
    ctx.beginPath();
    ctx.moveTo(x + 7.6, y - 26.6);
    ctx.lineTo(x + 5, y - 25.6);
    ctx.lineTo(x + 7.6, y - 24.8);
    ctx.closePath();
    ctx.fill();
  }

  // wheelbarrow
  {
    const { x, y } = WHEELBARROW;
    ctx.fillStyle = "rgba(50,40,30,0.2)";
    ell(ctx, x + 2, y + 12, 26, 8);
    ctx.fill();
    ctx.fillStyle = "#7d8f5e";
    rrect(ctx, x - 24, y - 12, 46, 20, 8);
    ctx.fill();
    ctx.fillStyle = "#6a7a50";
    rrect(ctx, x - 20, y - 6, 38, 10, 5);
    ctx.fill();
    ctx.strokeStyle = "#8a6845";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + 22, y + 2);
    ctx.lineTo(x + 40, y - 16);
    ctx.stroke();
    ctx.fillStyle = "#6d5233";
    for (let i = 0; i < 3; i++) {
      ell(ctx, x - 12 + i * 11, y + 4, 7, 4);
      ctx.fill();
    }
    ctx.fillStyle = "#4b443c";
    ctx.beginPath();
    ctx.arc(x - 16, y + 12, 8, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#8a7b6a";
    ctx.beginPath();
    ctx.arc(x - 16, y + 12, 3, 0, TAU);
    ctx.fill();
  }

  // stepping stones toward the porch
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = "rgba(190,182,166,0.85)";
    ell(ctx, 336 + i * 44, 552 + i * 12, 13, 7, -0.2);
    ctx.fill();
    ctx.strokeStyle = "rgba(120,110,96,0.4)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawHouse(ctx: Ctx, _rnd: () => number) {
  const { x, y, w, h } = HOUSE;
  // shadow
  ctx.fillStyle = "rgba(48,40,28,0.22)";
  ell(ctx, x + w / 2 + 18, y + h + 18, w * 0.56, 46);
  ctx.fill();

  // ---- porch deck -------------------------------------------------
  ctx.fillStyle = G.woodDark;
  rrect(ctx, PORCH.x, PORCH.y, PORCH.w, PORCH.h, 6);
  ctx.fill();
  for (let py = PORCH.y + 6; py < PORCH.y + PORCH.h; py += 14) {
    ctx.fillStyle = (py / 14) % 2 < 1 ? G.wood : G.woodLight;
    ctx.fillRect(PORCH.x + 4, py, PORCH.w - 8, 12);
    ctx.strokeStyle = "rgba(90,66,44,0.25)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(PORCH.x + 4, py + 12);
    ctx.lineTo(PORCH.x + PORCH.w - 4, py + 12);
    ctx.stroke();
  }
  // steps
  ctx.fillStyle = G.woodDark;
  rrect(ctx, 300, 508, 92, 30, 4);
  ctx.fill();
  ctx.fillStyle = G.wood;
  rrect(ctx, 300, 508, 92, 12, 4);
  ctx.fill();
  ctx.fillStyle = "#8a6845";
  rrect(ctx, 306, 522, 80, 8, 3);
  ctx.fill();

  // ---- walls ------------------------------------------------------
  const wallG = ctx.createLinearGradient(0, y + 170, 0, y + h);
  wallG.addColorStop(0, "#f3e6cd");
  wallG.addColorStop(1, "#e3d2b4");
  ctx.fillStyle = wallG;
  rrect(ctx, x + 10, y + 168, w - 20, h - 168, 4);
  ctx.fill();
  ctx.strokeStyle = "rgba(120,92,64,0.25)";
  ctx.lineWidth = 1;
  for (let sy = y + 182; sy < y + h; sy += 14) {
    ctx.beginPath();
    ctx.moveTo(x + 12, sy);
    ctx.lineTo(x + w - 12, sy);
    ctx.stroke();
  }
  // foundation stones
  ctx.fillStyle = "#9a948a";
  rrect(ctx, x + 8, y + h - 26, w - 16, 26, 3);
  ctx.fill();
  ctx.strokeStyle = "rgba(70,64,58,0.25)";
  for (let i = 0; i < 14; i++) {
    ctx.beginPath();
    ctx.moveTo(x + 12 + i * 36, y + h - 26);
    ctx.lineTo(x + 12 + i * 36, y + h);
    ctx.stroke();
  }

  // ---- windows ----------------------------------------------------
  for (const wx of [x + 74, x + 366]) {
    const wy = y + 236;
    ctx.fillStyle = "#f7eedb";
    rrect(ctx, wx - 6, wy - 6, 96, 104, 4);
    ctx.fill();
    const wg = ctx.createLinearGradient(0, wy, 0, wy + 92);
    wg.addColorStop(0, "#f7d79a");
    wg.addColorStop(1, "#e8b96e");
    ctx.fillStyle = wg;
    rrect(ctx, wx, wy, 84, 92, 3);
    ctx.fill();
    ctx.strokeStyle = "#f7eedb";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(wx + 42, wy);
    ctx.lineTo(wx + 42, wy + 92);
    ctx.moveTo(wx, wy + 46);
    ctx.lineTo(wx + 84, wy + 46);
    ctx.stroke();
    // curtains + a warm lamp glow
    ctx.fillStyle = "rgba(255,244,214,0.55)";
    ell(ctx, wx + 20, wy + 60, 22, 30);
    ctx.fill();
    ctx.strokeStyle = "rgba(196,105,74,0.55)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(wx + 2, wy + 2);
    ctx.quadraticCurveTo(wx + 14, wy + 30, wx + 8, wy + 66);
    ctx.moveTo(wx + 82, wy + 2);
    ctx.quadraticCurveTo(wx + 70, wy + 30, wx + 76, wy + 66);
    ctx.stroke();
    // flower box
    ctx.fillStyle = "#8a6845";
    rrect(ctx, wx - 8, wy + 88, 100, 16, 3);
    ctx.fill();
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? "#d98da0" : "#e8b45c";
      ctx.beginPath();
      ctx.arc(wx + 4 + i * 22, wy + 86, 5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#7f9a56";
      ctx.beginPath();
      ctx.ellipse(wx + 10 + i * 22, wy + 92, 7, 3, 0.4, 0, TAU);
      ctx.fill();
    }
  }

  // ---- door -------------------------------------------------------
  const dx = x + 230;
  const dy = y + 268;
  ctx.fillStyle = "#f7eedb";
  rrect(ctx, dx - 8, dy - 8, 88, 120, 4);
  ctx.fill();
  ctx.fillStyle = "#7d4f37";
  rrect(ctx, dx, dy, 72, 112, 4);
  ctx.fill();
  ctx.strokeStyle = "rgba(60,36,24,0.4)";
  ctx.lineWidth = 1.6;
  for (const off of [18, 36, 54]) {
    ctx.beginPath();
    ctx.moveTo(dx + off, dy + 4);
    ctx.lineTo(dx + off, dy + 108);
    ctx.stroke();
  }
  ctx.fillStyle = "#e8c46b";
  ctx.beginPath();
  ctx.arc(dx + 58, dy + 60, 3.4, 0, TAU);
  ctx.fill();
  // wreath
  ctx.strokeStyle = "#6d8a4e";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(dx + 36, dy + 44, 15, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = "#c4694a";
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(dx + 36 + Math.cos(i * 1.6) * 15, dy + 44 + Math.sin(i * 1.6) * 15, 2.6, 0, TAU);
    ctx.fill();
  }
  // welcome mat
  ctx.fillStyle = "#a98a62";
  rrect(ctx, dx + 12, dy + 104, 50, 12, 3);
  ctx.fill();

  // plaque
  ctx.fillStyle = "#8a6845";
  rrect(ctx, dx + 208, y + 200, 78, 34, 4);
  ctx.fill();
  ctx.strokeStyle = "rgba(240,226,200,0.8)";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = "#f7eedb";
  ctx.font = '600 13px Fraunces, Georgia, serif';
  ctx.textAlign = "center";
  ctx.fillText("KARI + ERIC", dx + 247, y + 221);

  // ---- roof: shingled, catching the low sun on the west slope --------
  const houseRoof = () => {
    ctx.beginPath();
    ctx.moveTo(x - 26, y + 196);
    ctx.quadraticCurveTo(x + 22, y + 66, x + 130, y + 34);
    ctx.lineTo(x + w - 130, y + 34);
    ctx.quadraticCurveTo(x + w - 22, y + 66, x + w + 26, y + 196);
    ctx.closePath();
  };
  houseRoof();
  const rg = ctx.createLinearGradient(0, y + 30, 0, y + 200);
  rg.addColorStop(0, "#c06b4d");
  rg.addColorStop(1, G.roof);
  ctx.fillStyle = rg;
  ctx.fill();
  ctx.save();
  houseRoof();
  ctx.clip();
  shingles(ctx, x - 30, x + w + 30, y + 34, y + 198, G.roof, 881, 17, 30);
  // west slope in the sun, east slope falling away into shade
  const rsg = ctx.createLinearGradient(x - 26, 0, x + w + 26, 0);
  rsg.addColorStop(0, "rgba(255,216,178,0.18)");
  rsg.addColorStop(0.34, "rgba(255,216,178,0.03)");
  rsg.addColorStop(0.68, "rgba(28,16,10,0.07)");
  rsg.addColorStop(1, "rgba(28,16,10,0.28)");
  ctx.fillStyle = rsg;
  ctx.fillRect(x - 30, y + 30, w + 60, 172);
  // the eave throws the bottom of the pitch into shadow
  const resh = ctx.createLinearGradient(0, y + 148, 0, y + 198);
  resh.addColorStop(0, "rgba(24,14,10,0)");
  resh.addColorStop(1, "rgba(24,14,10,0.34)");
  ctx.fillStyle = resh;
  ctx.fillRect(x - 30, y + 148, w + 60, 50);
  ctx.restore();
  // ridge
  ctx.fillStyle = G.roofDark;
  ctx.beginPath();
  ctx.moveTo(x + 120, y + 22);
  ctx.lineTo(x + w - 120, y + 22);
  ctx.lineTo(x + w - 134, y + 44);
  ctx.lineTo(x + 134, y + 44);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255,222,188,0.24)";
  ctx.fillRect(x + 126, y + 22.6, w - 252, 2.4);
  ctx.fillStyle = "rgba(40,22,14,0.3)";
  ctx.fillRect(x + 134, y + 41, w - 268, 3);
  // eave shadow cast down the wall below
  const esh = ctx.createLinearGradient(0, y + 194, 0, y + 216);
  esh.addColorStop(0, "rgba(60,40,28,0.26)");
  esh.addColorStop(1, "rgba(60,40,28,0)");
  ctx.fillStyle = esh;
  ctx.fillRect(x + 8, y + 194, w - 16, 22);

  // chimney: laid stone with a shaded core and a lit cap
  const cyx = x + 392;
  const cyy = y + 16;
  ctx.fillStyle = "rgba(30,18,12,0.28)";
  rrect(ctx, cyx + 5, cyy + 4, 57, 92, 5);
  ctx.fill();
  const chg = ctx.createLinearGradient(cyx, 0, cyx + 57, 0);
  chg.addColorStop(0, "#b98a6c");
  chg.addColorStop(0.4, "#a8775d");
  chg.addColorStop(1, "#8b5c46");
  ctx.fillStyle = chg;
  rrect(ctx, cyx, cyy, 57, 92, 5);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  rrect(ctx, cyx, cyy, 57, 92, 5);
  ctx.clip();
  const rndC = mulberry32(307);
  for (let row = 0; row < 9; row++) {
    const yy = cyy + 2 + row * 10.4;
    const off = row % 2 ? 0 : 13;
    for (let bx2 = cyx - 14 + off; bx2 < cyx + 57; bx2 += 26) {
      const sw = 24;
      const sh = shade("#a8775d", (rndC() - 0.5) * 0.26);
      ctx.fillStyle = sh;
      rrect(ctx, bx2 + 1, yy, sw - 2, 8.8, 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,238,206,0.16)";
      ctx.fillRect(bx2 + 2, yy + 0.8, sw - 4, 1.4);
      ctx.fillStyle = "rgba(40,24,16,0.28)";
      ctx.fillRect(bx2 + 2, yy + 7.4, sw - 4, 1.4);
    }
  }
  const csh = ctx.createLinearGradient(cyx, 0, cyx + 57, 0);
  csh.addColorStop(0, "rgba(255,226,186,0.16)");
  csh.addColorStop(0.55, "rgba(255,226,186,0)");
  csh.addColorStop(1, "rgba(24,12,8,0.3)");
  ctx.fillStyle = csh;
  ctx.fillRect(cyx, cyy, 57, 92);
  ctx.restore();
  // cap
  ctx.fillStyle = "rgba(30,18,12,0.3)";
  rrect(ctx, cyx - 8, cyy - 3, 73, 20, 4);
  ctx.fill();
  const capg = ctx.createLinearGradient(0, cyy - 4, 0, cyy + 16);
  capg.addColorStop(0, "#a97a62");
  capg.addColorStop(1, "#7f5240");
  ctx.fillStyle = capg;
  rrect(ctx, cyx - 8, cyy - 4, 73, 20, 4);
  ctx.fill();
  ctx.fillStyle = "rgba(255,232,196,0.34)";
  ctx.fillRect(cyx - 6, cyy - 3.2, 69, 2.2);
  ctx.fillStyle = "rgba(22,12,8,0.34)";
  ctx.fillRect(cyx - 6, cyy + 13.6, 69, 2);
  // soot stain at the mouth
  ctx.fillStyle = "rgba(34,24,20,0.5)";
  ell(ctx, cyx + 28, cyy + 4, 16, 4);
  ctx.fill();

  // ---- porch railing + bunting -----------------------------------
  for (const [rx, rw] of [
    [PORCH.x, 200],
    [390, 210],
  ] as Array<[number, number]>) {
    ctx.fillStyle = G.woodDark;
    rrect(ctx, rx, 490, rw, 8, 3);
    ctx.fill();
    for (let px = rx + 10; px < rx + rw; px += 26) {
      ctx.fillStyle = G.wood;
      rrect(ctx, px, 470, 8, 34, 3);
      ctx.fill();
      ctx.fillStyle = "rgba(255,240,210,0.25)";
      rrect(ctx, px + 1, 472, 2.6, 30, 1.5);
      ctx.fill();
    }
  }
  // porch posts
  for (const px of [104, 592]) {
    ctx.fillStyle = G.woodDark;
    rrect(ctx, px - 5, 380, 12, 118, 3);
    ctx.fill();
  }
  // bunting
  ctx.strokeStyle = "rgba(110,84,60,0.6)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(108, 384);
  ctx.quadraticCurveTo(350, 404, 592, 384);
  ctx.stroke();
  for (let i = 0; i < 15; i++) {
    const tt = i / 14;
    const bx = 108 + tt * 484;
    const by = 384 + Math.sin(tt * Math.PI) * 18;
    ctx.fillStyle = ["#c4694a", "#e8c46b", "#8fa387", "#d9a0b4"][i % 4];
    ctx.beginPath();
    ctx.moveTo(bx - 7, by);
    ctx.lineTo(bx + 7, by);
    ctx.lineTo(bx, by + 14);
    ctx.closePath();
    ctx.fill();
  }

  // pumpkins & mums by the steps
  for (const [px, py, s] of [
    [270, 512, 1],
    [424, 516, 0.85],
    [430, 500, 0.6],
  ] as Array<[number, number, number]>) {
    ctx.fillStyle = "rgba(50,40,28,0.2)";
    ell(ctx, px + 2, py + 4, 15 * s, 5 * s);
    ctx.fill();
    ctx.fillStyle = "#d9863a";
    ell(ctx, px, py, 13 * s, 10 * s);
    ctx.fill();
    ctx.strokeStyle = "rgba(150,78,26,0.55)";
    ctx.lineWidth = 1.2;
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.arc(px + k * 4 * s, py, 6 * s, -1.2, 1.2);
      ctx.stroke();
    }
    ctx.fillStyle = "#6d7f42";
    ctx.beginPath();
    ctx.moveTo(px, py - 9 * s);
    ctx.lineTo(px + 2, py - 14 * s);
    ctx.lineTo(px + 4, py - 9 * s);
    ctx.closePath();
    ctx.fill();
  }
  // potted mums
  ctx.fillStyle = "#a9705a";
  rrect(ctx, 480, 500, 26, 22, 4);
  ctx.fill();
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = i % 2 ? "#d9a0b4" : "#c98ba0";
    ctx.beginPath();
    ctx.arc(485 + (i % 3) * 8, 496 + Math.floor(i / 3) * 5, 4, 0, TAU);
    ctx.fill();
  }

  // mailbox at the path
  ctx.fillStyle = "#8a6845";
  rrect(ctx, 309, 500, 5, 30, 2);
  ctx.fill();
  ctx.fillStyle = "#b9b3a6";
  rrect(ctx, 298, 496, 28, 16, 4);
  ctx.fill();
  ctx.fillStyle = "#c4694a";
  rrect(ctx, 324, 496, 4, 12, 1);
  ctx.fill();
  ctx.fillStyle = "#6d5f4c";
  ctx.font = "600 7px Fraunces, Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("41", 311, 505);

  // porch rug
  ctx.fillStyle = "rgba(120,84,70,0.55)";
  rrect(ctx, 330, 512, 210, 26, 4);
  ctx.fill();
  ctx.fillStyle = "rgba(196,105,74,0.35)";
  rrect(ctx, 336, 516, 198, 18, 3);
  ctx.fill();

  // bench where Frank rules from
  {
    const b = BENCH;
    ctx.fillStyle = "rgba(50,40,28,0.2)";
    ell(ctx, b.x + b.w / 2 + 3, b.y + b.h + 2, b.w * 0.56, 6);
    ctx.fill();
    ctx.fillStyle = G.woodDark;
    rrect(ctx, b.x + 8, b.y - 22, b.w - 16, 12, 3);
    ctx.fill();
    ctx.fillStyle = G.wood;
    rrect(ctx, b.x + 10, b.y - 20, b.w - 20, 7, 2);
    ctx.fill();
    for (const bx of [b.x + 10, b.x + b.w - 16]) {
      ctx.fillStyle = G.woodDark;
      rrect(ctx, bx, b.y - 10, 7, b.h + 12, 2);
      ctx.fill();
    }
    ctx.fillStyle = G.wood;
    rrect(ctx, b.x + 2, b.y + 2, b.w - 4, 10, 3);
    ctx.fill();
    ctx.fillStyle = G.woodLight;
    rrect(ctx, b.x + 4, b.y + 2, b.w - 8, 3, 1.5);
    ctx.fill();
  }

  // cake table (the cake itself is drawn live, under a cover)
  {
    const tb = CAKE_TABLE;
    ctx.fillStyle = "rgba(50,40,28,0.22)";
    ell(ctx, tb.x + tb.w / 2 + 4, tb.y + tb.h + 2, tb.w * 0.54, 7);
    ctx.fill();
    for (const lx of [tb.x + 8, tb.x + tb.w - 12]) {
      ctx.fillStyle = G.woodDark;
      rrect(ctx, lx, tb.y + 6, 5, tb.h + 6, 2);
      ctx.fill();
    }
    ctx.fillStyle = G.woodDark;
    rrect(ctx, tb.x, tb.y, tb.w, tb.h, 4);
    ctx.fill();
    ctx.fillStyle = "#e8dcc6";
    rrect(ctx, tb.x + 2, tb.y + 2, tb.w - 4, tb.h - 10, 3);
    ctx.fill();
    ctx.fillStyle = "rgba(196,105,74,0.5)";
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(tb.x + 8 + i * 14, tb.y + 4, 3, tb.h - 14);
    }
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    rrect(ctx, tb.x + 4, tb.y + 2, tb.w - 8, 3, 1.5);
    ctx.fill();
  }

  // Belma's doghouse
  {
    const { x: bx, y: by, w: bw, h: bh } = BELMA_HOUSE;
    ctx.fillStyle = "rgba(50,40,28,0.2)";
    ell(ctx, bx + bw / 2 + 4, by + bh + 2, bw * 0.58, 12);
    ctx.fill();
    ctx.fillStyle = "#b9a06f";
    rrect(ctx, bx + 6, by + 34, bw - 12, bh - 34, 3);
    ctx.fill();
    ctx.strokeStyle = "rgba(90,70,45,0.3)";
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(bx + 8, by + 42 + i * 8);
      ctx.lineTo(bx + bw - 10, by + 42 + i * 8);
      ctx.stroke();
    }
    ctx.fillStyle = "#7d5b3c";
    ctx.beginPath();
    ctx.arc(bx + bw / 2, by + 52, 15, Math.PI, TAU);
    ctx.lineTo(bx + bw / 2 + 15, by + bh - 6);
    ctx.lineTo(bx + bw / 2 - 15, by + bh - 6);
    ctx.closePath();
    ctx.fill();
    // roof
    ctx.fillStyle = "#a8493a";
    ctx.beginPath();
    ctx.moveTo(bx - 6, by + 38);
    ctx.lineTo(bx + bw / 2, by + 2);
    ctx.lineTo(bx + bw + 6, by + 38);
    ctx.lineTo(bx + bw + 2, by + 44);
    ctx.lineTo(bx + bw / 2, by + 12);
    ctx.lineTo(bx - 2, by + 44);
    ctx.closePath();
    ctx.fill();
    // sign
    ctx.fillStyle = "#f1e3c8";
    rrect(ctx, bx + 20, by + 40, bw - 40, 16, 3);
    ctx.fill();
    ctx.fillStyle = "#6b4a33";
    ctx.font = "600 8px Fraunces, Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("BELMA", bx + bw / 2, by + 52);
    // water bowl
    ctx.fillStyle = "#8fa3a6";
    ell(ctx, bx + bw + 14, by + bh - 2, 12, 5);
    ctx.fill();
    ctx.fillStyle = "#6e8d8f";
    ell(ctx, bx + bw + 14, by + bh - 3, 9, 3.4);
    ctx.fill();
  }
}

function drawBarn(ctx: Ctx, rnd: () => number) {
  const { x, y, w, h } = BARN;
  softShadow(ctx, x + w / 2 + 12, y + h + 12, w * 0.62, 44, 0.3);

  // ---- walls: individual boards, sun-lit from the left --------------
  const wallTop = y + 70;
  const wallBottom = y + h - 12;
  const wallPath = () => {
    ctx.beginPath();
    ctx.moveTo(x + 26, wallTop);
    ctx.lineTo(x + w - 26, wallTop);
    ctx.quadraticCurveTo(x + w - 20, wallTop, x + w - 20, wallTop + 6);
    ctx.lineTo(x + w - 20, wallBottom - 6);
    ctx.quadraticCurveTo(x + w - 20, wallBottom, x + w - 26, wallBottom);
    ctx.lineTo(x + 26, wallBottom);
    ctx.quadraticCurveTo(x + 20, wallBottom, x + 20, wallBottom - 6);
    ctx.lineTo(x + 20, wallTop + 6);
    ctx.quadraticCurveTo(x + 20, wallTop, x + 26, wallTop);
    ctx.closePath();
  };
  wallPath();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = "#a8493a";
  ctx.fillRect(x + 18, wallTop - 2, w - 36, wallBottom - wallTop + 4);
  boards(ctx, x + 20, wallTop, w - 40, wallBottom - wallTop, "#a8493a", 77, 19);
  const wg = ctx.createLinearGradient(x, 0, x + w, 0);
  wg.addColorStop(0, "rgba(255,214,170,0.22)");
  wg.addColorStop(0.45, "rgba(255,214,170,0.05)");
  wg.addColorStop(0.75, "rgba(40,12,8,0.08)");
  wg.addColorStop(1, "rgba(40,12,8,0.2)");
  ctx.fillStyle = wg;
  ctx.fillRect(x + 18, wallTop - 2, w - 36, wallBottom - wallTop + 4);
  const dg = ctx.createLinearGradient(0, wallBottom - 34, 0, wallBottom);
  dg.addColorStop(0, "rgba(60,34,20,0)");
  dg.addColorStop(1, "rgba(60,34,20,0.24)");
  ctx.fillStyle = dg;
  ctx.fillRect(x + 18, wallBottom - 34, w - 36, 34);
  ctx.restore();

  // corner posts and top plate
  for (const cxp of [x + 22, x + w - 22]) {
    const pg = ctx.createLinearGradient(cxp - 5, 0, cxp + 5, 0);
    pg.addColorStop(0, "#8f3a2c");
    pg.addColorStop(0.45, "#b25a44");
    pg.addColorStop(1, "#6f2c21");
    ctx.fillStyle = pg;
    rrect(ctx, cxp - 5, wallTop, 10, wallBottom - wallTop, 3);
    ctx.fill();
  }
  ctx.fillStyle = "rgba(72,28,20,0.5)";
  ctx.fillRect(x + 20, wallTop, w - 40, 5);
  ctx.fillStyle = "rgba(255,226,190,0.16)";
  ctx.fillRect(x + 20, wallTop, w - 40, 1.6);

  // stone footing
  ctx.beginPath();
  ctx.moveTo(x + 16, wallBottom);
  ctx.bezierCurveTo(x + 60, wallBottom - 4, x + w - 60, wallBottom - 4, x + w - 16, wallBottom);
  ctx.lineTo(x + w - 18, wallBottom + 12);
  ctx.bezierCurveTo(x + w - 70, wallBottom + 17, x + 70, wallBottom + 17, x + 18, wallBottom + 12);
  ctx.closePath();
  ctx.fillStyle = "#8d867c";
  ctx.fill();
  const fg = ctx.createLinearGradient(0, wallBottom - 4, 0, wallBottom + 16);
  fg.addColorStop(0, "rgba(255,252,240,0.18)");
  fg.addColorStop(1, "rgba(50,44,36,0.22)");
  ctx.fillStyle = fg;
  ctx.fill();
  const rndS = mulberry32(9);
  ctx.strokeStyle = "rgba(70,64,56,0.3)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 14; i++) {
    const sx = x + 26 + rndS() * (w - 70);
    const sy = wallBottom + 2 + rndS() * 8;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + 6 + rndS() * 12, sy + 1);
    ctx.stroke();
  }
  for (let i = 0; i < 7; i++) weedTuft(ctx, x + 44 + i * ((w - 88) / 6), wallBottom + 14, 0.9, 31 + i * 7);

  // ---- roof: staggered shingles under a deep eave shadow ------------
  const roofPath = () => {
    ctx.beginPath();
    ctx.moveTo(x - 14, y + 92);
    ctx.quadraticCurveTo(x + 60, y + 10, x + 150, y + 4);
    ctx.lineTo(x + w - 150, y + 4);
    ctx.quadraticCurveTo(x + w - 60, y + 10, x + w + 14, y + 92);
    ctx.closePath();
  };
  roofPath();
  ctx.fillStyle = "#6d5a51";
  ctx.fill();
  ctx.save();
  roofPath();
  ctx.clip();
  shingles(ctx, x - 20, x + w + 20, y + 2, y + 94, "#6f5c53", 311, 12, 27);
  // lit left slope, shaded right slope
  const rg = ctx.createLinearGradient(x - 14, 0, x + w + 14, 0);
  rg.addColorStop(0, "rgba(255,224,186,0.2)");
  rg.addColorStop(0.3, "rgba(255,224,186,0.05)");
  rg.addColorStop(0.62, "rgba(26,16,12,0.06)");
  rg.addColorStop(1, "rgba(26,16,12,0.32)");
  ctx.fillStyle = rg;
  ctx.fillRect(x - 20, y, w + 40, 96);
  // the eave throws a shadow down the top of the wall
  const eg = ctx.createLinearGradient(0, y + 50, 0, y + 96);
  eg.addColorStop(0, "rgba(24,14,10,0)");
  eg.addColorStop(1, "rgba(24,14,10,0.44)");
  ctx.fillStyle = eg;
  ctx.fillRect(x - 20, y + 50, w + 40, 46);
  ctx.restore();
  // ridge cap
  ctx.beginPath();
  ctx.moveTo(x + 146, y + 3);
  ctx.lineTo(x + w - 146, y + 3);
  ctx.lineTo(x + w - 151, y + 11);
  ctx.lineTo(x + 151, y + 11);
  ctx.closePath();
  ctx.fillStyle = shade("#6f5c53", 0.16);
  ctx.fill();
  ctx.fillStyle = "rgba(255,232,196,0.2)";
  ctx.fillRect(x + 152, y + 1.4, w - 304, 2);

  // hayloft window
  ctx.fillStyle = "rgba(30,18,12,0.3)";
  rrect(ctx, x + 212, y + 58, 62, 54, 3);
  ctx.fill();
  ctx.fillStyle = "#f1e3c8";
  rrect(ctx, x + 210, y + 56, 66, 56, 3);
  ctx.fill();
  const hlg = ctx.createLinearGradient(0, y + 60, 0, y + 108);
  hlg.addColorStop(0, "#3d2f27");
  hlg.addColorStop(1, "#221913");
  ctx.fillStyle = hlg;
  rrect(ctx, x + 214, y + 60, 58, 48, 2);
  ctx.fill();
  for (let i = 0; i < 3; i++) {
    const bxx = x + 220 + i * 18;
    const bg2 = ctx.createLinearGradient(0, y + 84, 0, y + 104);
    bg2.addColorStop(0, "#e6c470");
    bg2.addColorStop(1, "#b8934b");
    ctx.fillStyle = bg2;
    ctx.beginPath();
    ctx.moveTo(bxx, y + 104);
    ctx.lineTo(bxx, y + 88);
    ctx.quadraticCurveTo(bxx + 6, y + 83, bxx + 12, y + 88);
    ctx.lineTo(bxx + 12, y + 104);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = "rgba(255,236,190,0.1)";
  ctx.fillRect(x + 214, y + 60, 58, 10);
  ctx.strokeStyle = "rgba(120,96,62,0.4)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x + 243, y + 60);
  ctx.lineTo(x + 243, y + 108);
  ctx.stroke();

  // white trim
  trim(ctx, x + 34, y + 118, w - 68, h - 132, 7, "#f2e6cd", 3);

  // ---- big doors: planked leaves, braces and iron work -------------
  const dx = x + 150;
  const dy = y + 140;
  const dw = 200;
  const dh = 158;
  ctx.fillStyle = "rgba(28,16,11,0.45)";
  rrect(ctx, dx - 6, dy - 6, dw + 12, dh + 12, 5);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  rrect(ctx, dx, dy, dw, dh, 4);
  ctx.clip();
  const brace = (x1: number, y1: number, x2: number, y2: number) => {
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(30,16,10,0.42)";
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(x1 + 1.5, y1 + 2.5);
    ctx.lineTo(x2 + 1.5, y2 + 2.5);
    ctx.stroke();
    const bg = ctx.createLinearGradient(x1, y1, x2, y2);
    bg.addColorStop(0, "#fbf1dd");
    bg.addColorStop(1, "#dbcdb0");
    ctx.strokeStyle = bg;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x1, y1 - 1.7);
    ctx.lineTo(x2, y2 - 1.7);
    ctx.stroke();
  };
  for (const ox of [0, dw / 2]) {
    const dgrad = ctx.createLinearGradient(dx + ox, 0, dx + ox + dw / 2, 0);
    dgrad.addColorStop(0, "#7c3527");
    dgrad.addColorStop(0.5, "#6b2c21");
    dgrad.addColorStop(1, "#571f17");
    ctx.fillStyle = dgrad;
    ctx.fillRect(dx + ox, dy, dw / 2, dh);
    boards(ctx, dx + ox + 2, dy, dw / 2 - 4, dh, "#6f2f24", 401 + ox, 16);
    brace(dx + ox + 7, dy + 8, dx + ox + dw / 2 - 7, dy + dh - 8);
    brace(dx + ox + dw / 2 - 7, dy + 8, dx + ox + 7, dy + dh - 8);
    // iron hinges
    for (const hy of [dy + 24, dy + dh - 30]) {
      ctx.fillStyle = "#3b3630";
      rrect(ctx, dx + ox + 4, hy, dw / 2 - 14, 6, 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(dx + ox + 10, hy + 3, 3.2, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "rgba(255,236,200,0.24)";
      ctx.fillRect(dx + ox + 6, hy + 0.6, dw / 2 - 18, 1.4);
    }
  }
  ctx.restore();
  // seam between the leaves, with dark barn interior behind
  ctx.fillStyle = "rgba(20,12,8,0.65)";
  ctx.fillRect(dx + dw / 2 - 3.5, dy + 3, 7, dh - 6);
  ctx.fillStyle = "#e8dcc0";
  rrect(ctx, dx + dw / 2 - 5, dy, 10, dh, 2);
  ctx.fill();
  ctx.fillStyle = "rgba(96,74,48,0.3)";
  ctx.fillRect(dx + dw / 2 + 2.4, dy, 2.6, dh);
  // handles
  for (const hx of [dx + dw / 2 - 17, dx + dw / 2 + 17]) {
    ctx.fillStyle = "#4a443c";
    ctx.beginPath();
    ctx.arc(hx, dy + dh * 0.52, 4.4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "rgba(255,240,208,0.42)";
    ctx.beginPath();
    ctx.arc(hx - 1.3, dy + dh * 0.52 - 1.3, 1.6, 0, TAU);
    ctx.fill();
  }
  // lintel shadow above the doors
  const lg = ctx.createLinearGradient(0, dy - 6, 0, dy + 9);
  lg.addColorStop(0, "rgba(24,14,10,0.42)");
  lg.addColorStop(1, "rgba(24,14,10,0)");
  ctx.fillStyle = lg;
  ctx.fillRect(dx - 6, dy - 6, dw + 12, 15);

  // side hay door
  ctx.fillStyle = "rgba(30,18,12,0.3)";
  rrect(ctx, x + 42, y + 178, 74, 88, 3);
  ctx.fill();
  ctx.fillStyle = "#f4e8d0";
  rrect(ctx, x + 40, y + 176, 74, 88, 3);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  rrect(ctx, x + 45, y + 181, 64, 78, 2);
  ctx.clip();
  boards(ctx, x + 45, y + 181, 64, 78, "#6f2f24", 512, 15);
  const hdg = ctx.createLinearGradient(x + 45, 0, x + 109, 0);
  hdg.addColorStop(0, "rgba(255,224,186,0.16)");
  hdg.addColorStop(1, "rgba(26,16,12,0.22)");
  ctx.fillStyle = hdg;
  ctx.fillRect(x + 45, y + 181, 64, 78);
  ctx.restore();
  ctx.strokeStyle = "rgba(30,16,10,0.35)";
  ctx.lineWidth = 2;
  rrect(ctx, x + 45, y + 181, 64, 78, 2);
  ctx.stroke();

  // weathervane
  ctx.strokeStyle = "#4e423a";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x + 320, y + 6);
  ctx.lineTo(x + 320, y - 34);
  ctx.stroke();
  ctx.fillStyle = "#4e423a";
  ctx.beginPath();
  ctx.arc(x + 320, y - 36, 3.4, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#4e423a";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + 300, y - 28);
  ctx.lineTo(x + 340, y - 28);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 300, y - 28);
  ctx.lineTo(x + 308, y - 34);
  ctx.lineTo(x + 308, y - 22);
  ctx.closePath();
  ctx.fill();

  // hay bales
  for (const bale of [HAY1, HAY2]) hayBale(ctx, bale.x, bale.y, bale.w, bale.h, 41);

  // scattered straw
  for (let i = 0; i < 70; i++) {
    const sx = x + 30 + rnd() * (w + 90);
    const sy = y + h + 4 + rnd() * 130;
    ctx.strokeStyle = "rgba(214,178,106,0.55)";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + 4 + rnd() * 5, sy - 1 + rnd() * 2);
    ctx.stroke();
  }
}

function drawCoop(ctx: Ctx, rnd: () => number) {
  const { x, y, w, h } = HENHOUSE;
  // paddock dirt
  ctx.fillStyle = "rgba(201,172,132,0.5)";
  rrect(ctx, PADDOCK.x + 8, PADDOCK.y + 8, PADDOCK.w - 16, PADDOCK.h - 16, 10);
  ctx.fill();
  for (let i = 0; i < 200; i++) {
    const px = PADDOCK.x + 14 + rnd() * (PADDOCK.w - 28);
    const py = PADDOCK.y + 14 + rnd() * (PADDOCK.h - 28);
    ctx.strokeStyle = "rgba(214,178,106,0.5)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + 3 + rnd() * 4, py + (rnd() - 0.5) * 3);
    ctx.stroke();
  }

  softShadow(ctx, x + w / 2 + 6, y + h + 10, w * 0.6, 30, 0.28);

  // ---- walls: clapboard boards, weathered and shaded ------------------
  const wallTop = y + 30;
  const wallBottom = y + h;
  const coopWall = () => {
    ctx.beginPath();
    ctx.moveTo(x + 16, wallTop);
    ctx.lineTo(x + w - 16, wallTop);
    ctx.quadraticCurveTo(x + w - 10, wallTop, x + w - 10, wallTop + 6);
    ctx.lineTo(x + w - 10, wallBottom - 6);
    ctx.quadraticCurveTo(x + w - 10, wallBottom, x + w - 16, wallBottom);
    ctx.lineTo(x + 16, wallBottom);
    ctx.quadraticCurveTo(x + 10, wallBottom, x + 10, wallBottom - 6);
    ctx.lineTo(x + 10, wallTop + 6);
    ctx.quadraticCurveTo(x + 10, wallTop, x + 16, wallTop);
    ctx.closePath();
  };
  coopWall();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = G.coop;
  ctx.fillRect(x + 8, wallTop - 2, w - 16, wallBottom - wallTop + 4);
  boards(ctx, x + 10, wallTop, w - 20, wallBottom - wallTop, G.coop, 63, 15);
  for (let sy = y + 40; sy < wallBottom; sy += 11) {
    ctx.strokeStyle = "rgba(138,98,42,0.26)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x + 8, sy);
    ctx.lineTo(x + w - 8, sy);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,242,208,0.28)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 8, sy + 1.8);
    ctx.lineTo(x + w - 8, sy + 1.8);
    ctx.stroke();
  }
  const cwg = ctx.createLinearGradient(x, 0, x + w, 0);
  cwg.addColorStop(0, "rgba(255,232,178,0.26)");
  cwg.addColorStop(0.5, "rgba(255,232,178,0.04)");
  cwg.addColorStop(1, "rgba(66,42,16,0.2)");
  ctx.fillStyle = cwg;
  ctx.fillRect(x + 8, wallTop - 2, w - 16, wallBottom - wallTop + 4);
  const cbg = ctx.createLinearGradient(0, wallBottom - 22, 0, wallBottom);
  cbg.addColorStop(0, "rgba(60,40,18,0)");
  cbg.addColorStop(1, "rgba(60,40,18,0.22)");
  ctx.fillStyle = cbg;
  ctx.fillRect(x + 8, wallBottom - 22, w - 16, 22);
  ctx.restore();
  // corner battens
  for (const cxp of [x + 12, x + w - 12]) {
    const pg = ctx.createLinearGradient(cxp - 4, 0, cxp + 4, 0);
    pg.addColorStop(0, "#a9793d");
    pg.addColorStop(0.45, "#d3a85c");
    pg.addColorStop(1, "#8f652f");
    ctx.fillStyle = pg;
    rrect(ctx, cxp - 4, wallTop, 8, wallBottom - wallTop, 2);
    ctx.fill();
  }
  for (let i = 0; i < 5; i++) weedTuft(ctx, x + 30 + i * ((w - 60) / 4), wallBottom + 2, 0.85, 61 + i * 13);

  // ---- roof: shingles over the top of the wall -----------------------
  const coopRoof = () => {
    ctx.beginPath();
    ctx.moveTo(x - 6, y + 36);
    ctx.quadraticCurveTo(x + w / 2, y - 18, x + w + 6, y + 36);
    ctx.closePath();
  };
  coopRoof();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = "#b5573f";
  ctx.fillRect(x - 8, y - 20, w + 16, 58);
  shingles(ctx, x - 10, x + w + 10, y - 16, y + 38, "#b5573f", 733, 10, 22);
  const crg = ctx.createLinearGradient(x, 0, x + w, 0);
  crg.addColorStop(0, "rgba(255,214,170,0.2)");
  crg.addColorStop(0.45, "rgba(255,214,170,0.03)");
  crg.addColorStop(1, "rgba(30,16,10,0.26)");
  ctx.fillStyle = crg;
  ctx.fillRect(x - 8, y - 20, w + 16, 58);
  const crs = ctx.createLinearGradient(0, y + 4, 0, y + 38);
  crs.addColorStop(0, "rgba(24,14,10,0)");
  crs.addColorStop(1, "rgba(24,14,10,0.42)");
  ctx.fillStyle = crs;
  ctx.fillRect(x - 8, y + 4, w + 16, 34);
  ctx.restore();
  // fascia board along the eave
  ctx.strokeStyle = "#8f5c33";
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(x - 6, y + 35);
  ctx.quadraticCurveTo(x + w / 2, y - 19, x + w + 6, y + 35);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,232,190,0.26)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x - 5, y + 33.4);
  ctx.quadraticCurveTo(x + w / 2, y - 20.4, x + w + 5, y + 33.4);
  ctx.stroke();

  // little round window
  ctx.fillStyle = "rgba(30,18,12,0.35)";
  ctx.beginPath();
  ctx.arc(x + 109, y + 68, 18, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#f4e8d0";
  ctx.beginPath();
  ctx.arc(x + 108, y + 66, 17, 0, TAU);
  ctx.fill();
  const wgl = ctx.createRadialGradient(x + 104, y + 62, 2, x + 108, y + 66, 13);
  wgl.addColorStop(0, "#fbe3ac");
  wgl.addColorStop(0.7, "#eec27c");
  wgl.addColorStop(1, "#cf9a56");
  ctx.fillStyle = wgl;
  ctx.beginPath();
  ctx.arc(x + 108, y + 66, 12, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.42)";
  ctx.beginPath();
  ctx.ellipse(x + 104, y + 62, 4.6, 2.8, -0.6, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#f4e8d0";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + 96, y + 66);
  ctx.lineTo(x + 120, y + 66);
  ctx.moveTo(x + 108, y + 54);
  ctx.lineTo(x + 108, y + 78);
  ctx.stroke();

  // hen door: white frame around a dark, glowing opening
  ctx.fillStyle = "rgba(28,16,11,0.4)";
  rrect(ctx, x + 36, y + 80, 46, 42, 4);
  ctx.fill();
  ctx.fillStyle = "#f4e8d0";
  rrect(ctx, x + 38, y + 82, 42, 38, 3);
  ctx.fill();
  const hdw = ctx.createLinearGradient(0, y + 85, 0, y + 117);
  hdw.addColorStop(0, "#3a2a20");
  hdw.addColorStop(0.62, "#241a13");
  hdw.addColorStop(1, "#3d2c1f");
  ctx.fillStyle = hdw;
  rrect(ctx, x + 41, y + 85, 36, 32, 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,208,130,0.16)";
  rrect(ctx, x + 41, y + 85, 36, 10, 2);
  ctx.fill();
  // ramp
  const rampPath = () => {
    ctx.beginPath();
    ctx.moveTo(x + 34, y + 118);
    ctx.lineTo(x + 84, y + 118);
    ctx.lineTo(x + 96, y + h + 16);
    ctx.lineTo(x + 22, y + h + 16);
    ctx.closePath();
  };
  const rgd = ctx.createLinearGradient(x + 22, 0, x + 96, 0);
  rgd.addColorStop(0, "#bd9463");
  rgd.addColorStop(1, "#8a6740");
  rampPath();
  ctx.fillStyle = rgd;
  ctx.fill();
  ctx.save();
  rampPath();
  ctx.clip();
  for (let i = 0; i < 5; i++) {
    ctx.strokeStyle = "rgba(118,86,54,0.5)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x + 30, y + 122 + i * 8);
    ctx.lineTo(x + 90, y + 122 + i * 8);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,234,192,0.24)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 30, y + 123.6 + i * 8);
    ctx.lineTo(x + 90, y + 123.6 + i * 8);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = "rgba(70,48,28,0.38)";
  ctx.lineWidth = 1.4;
  rampPath();
  ctx.stroke();

  // feeder: a shallow pan of scratch
  softShadow(ctx, 1561, 1305, 20, 7, 0.24);
  const fpan = ctx.createLinearGradient(0, 1292, 0, 1307);
  fpan.addColorStop(0, "#b6afa3");
  fpan.addColorStop(1, "#8b8479");
  ctx.fillStyle = fpan;
  ell(ctx, 1560, 1300, 17, 7.5);
  ctx.fill();
  ctx.fillStyle = "#a69f93";
  ell(ctx, 1560, 1298.5, 14, 5.6);
  ctx.fill();
  const grd = ctx.createLinearGradient(0, 1294, 0, 1302);
  grd.addColorStop(0, "#e2be77");
  grd.addColorStop(1, "#b6904b");
  ctx.fillStyle = grd;
  ell(ctx, 1560, 1298, 12.4, 4.6);
  ctx.fill();
  const rndF = mulberry32(23);
  for (let i = 0; i < 18; i++) {
    const a = rndF() * TAU;
    const r = Math.sqrt(rndF()) * 11;
    ctx.fillStyle = rndF() > 0.5 ? "rgba(248,226,166,0.8)" : "rgba(146,110,52,0.55)";
    ell(ctx, 1560 + Math.cos(a) * r, 1298 + Math.sin(a) * r * 0.38, 1.3, 0.85);
    ctx.fill();
  }
  ctx.fillStyle = "rgba(255,244,214,0.4)";
  ell(ctx, 1554, 1296.6, 4.6, 1.5, -0.35);
  ctx.fill();

  // waterer: a glazed dish of water
  softShadow(ctx, 1831, 1265, 17, 6, 0.22);
  const wpan = ctx.createLinearGradient(0, 1253, 0, 1267);
  wpan.addColorStop(0, "#a2b4b7");
  wpan.addColorStop(1, "#7b9093");
  ctx.fillStyle = wpan;
  ell(ctx, 1830, 1260, 14, 6.4);
  ctx.fill();
  ctx.fillStyle = "#90a4a7";
  ell(ctx, 1830, 1259, 11.6, 5);
  ctx.fill();
  const wq = ctx.createLinearGradient(0, 1255, 0, 1263);
  wq.addColorStop(0, "#a4d4da");
  wq.addColorStop(1, "#6398a3");
  ctx.fillStyle = wq;
  ell(ctx, 1830, 1258.6, 9.6, 4);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ell(ctx, 1826.5, 1257.2, 2.6, 1, -0.3);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.26)";
  ell(ctx, 1833.5, 1259.6, 1.7, 0.8, 0.4);
  ctx.fill();

  // straw nests
  for (const [nx, ny] of [
    [1660, 1140],
    [1710, 1140],
  ] as Array<[number, number]>) {
    softShadow(ctx, nx + 3, ny + 6, 19, 6, 0.2);
    const ng = ctx.createRadialGradient(nx, ny - 3, 2, nx, ny, 17);
    ng.addColorStop(0, "#ecc985");
    ng.addColorStop(1, "#b48c48");
    ctx.fillStyle = ng;
    ell(ctx, nx, ny, 16, 8);
    ctx.fill();
    const rndN = mulberry32(nx + ny);
    for (let i = 0; i < 22; i++) {
      const a = rndN() * TAU;
      const r = 7 + rndN() * 9;
      const sx = nx + Math.cos(a) * r;
      const sy = ny + Math.sin(a) * r * 0.5;
      ctx.strokeStyle = rndN() > 0.5 ? "rgba(250,228,168,0.6)" : "rgba(140,104,48,0.4)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 3, sy + (rndN() - 0.5) * 3);
      ctx.stroke();
    }
    ctx.fillStyle = "#fdf6e6";
    ell(ctx, nx, ny - 2, 6, 4.4);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.65)";
    ell(ctx, nx - 1.6, ny - 3.4, 2.2, 1.4, -0.4);
    ctx.fill();
  }
}

/* ------------------------------------------------------------------ */
/* Hanging signs: the boards swing, the ironwork does not.             */
/* ------------------------------------------------------------------ */

export type HangingSign = {
  text: string;
  /** board's top-left corner at rest, in world space */
  x: number;
  y: number;
  w: number;
  h: number;
  /** type size inside the board */
  size: number;
  /** radians of swing either side of level */
  sway: number;
  phase: number;
  /**
   * Where the chains hang from. The barn has flat siding above its doors, so
   * the board swings from a batten. The coop's roof curves away to within a
   * few pixels of the board at its corners, so that board hangs from a clamp
   * over the ridge and its chains splay out to the corners.
   */
  mount: "batten" | "ridge";
};

export const SIGNS: HangingSign[] = [
  {
    text: "KARI'S KABIN",
    x: BARN.x + 232,
    // low enough that the batten clears the barn window above the doors
    y: BARN.y + 142,
    w: 118,
    h: 24,
    size: 11,
    sway: 0.016,
    phase: 0.4,
    mount: "batten",
  },
  {
    text: "CLUCKS CARLTON",
    x: HENHOUSE.x + 53,
    y: HENHOUSE.y + 26,
    w: 112,
    h: 22,
    size: 10,
    sway: 0.03,
    phase: 2.1,
    mount: "ridge",
  },
];

const SIGN_EYE = 14; // each chain's inset from the board's edge, along the top

/** Chain tops in world space, for a sign whose board runs x..x+w at y. */
function signAnchors(s: HangingSign) {
  const px = s.x + s.w / 2;
  if (s.mount === "batten") {
    return { px, py: s.y, top: s.w / 2 - SIGN_EYE, corner: s.w / 2 - SIGN_EYE, ay: s.y - 19 };
  }
  // a narrow clamp over the ridge, with the chains splaying out to the corners
  return { px, py: s.y, top: 18, corner: s.w / 2 - SIGN_EYE, ay: s.y - 11 };
}

/** Battens, clamps and eye bolts, baked in with the rest of the hardware. */
function signMount(ctx: Ctx, s: HangingSign) {
  const { px, ay } = signAnchors(s);
  const eye = signAnchors(s).top;
  ctx.save();
  if (s.mount === "batten") {
    const top = ay - 7;
    ctx.fillStyle = "rgba(28,18,10,0.26)";
    rrect(ctx, s.x - 4, top + 3, s.w + 8, 7, 2);
    ctx.fill();
    const g = ctx.createLinearGradient(0, top, 0, top + 7);
    g.addColorStop(0, "#b58a58");
    g.addColorStop(0.42, "#8f663c");
    g.addColorStop(1, "#6d4c2b");
    ctx.fillStyle = g;
    rrect(ctx, s.x - 6, top, s.w + 12, 7, 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,236,196,0.24)";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(s.x - 4, top + 1.5);
    ctx.lineTo(s.x + s.w + 4, top + 1.5);
    ctx.stroke();
  } else {
    // iron clamp straddling the ridge
    ctx.fillStyle = "rgba(28,18,10,0.3)";
    rrect(ctx, px - 23, ay - 10, 48, 8, 2);
    ctx.fill();
    const g = ctx.createLinearGradient(0, ay - 11, 0, ay - 3);
    g.addColorStop(0, "#5d564c");
    g.addColorStop(0.5, "#464038");
    g.addColorStop(1, "#332e28");
    ctx.fillStyle = g;
    rrect(ctx, px - 24, ay - 11, 48, 8, 2);
    ctx.fill();
    ctx.fillStyle = "rgba(236,224,200,0.22)";
    ctx.fillRect(px - 21, ay - 10, 42, 1.2);
  }
  for (const ex of [px - eye, px + eye]) {
    ctx.fillStyle = "#3f3a33";
    ctx.beginPath();
    ctx.arc(ex, ay, 2.6, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "rgba(240,226,200,0.35)";
    ctx.beginPath();
    ctx.arc(ex - 0.8, ay - 0.8, 1, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export function drawSignMounts(ctx: Ctx) {
  for (const s of SIGNS) signMount(ctx, s);
}

function signBoard(ctx: Ctx, s: HangingSign) {
  ctx.save();
  ctx.fillStyle = "rgba(30,18,12,0.34)";
  rrect(ctx, -s.w / 2 + 2, 3.5, s.w, s.h, 3);
  ctx.fill();
  const g = ctx.createLinearGradient(0, 0, 0, s.h);
  g.addColorStop(0, "#f9efda");
  g.addColorStop(1, "#e0d1ae");
  ctx.fillStyle = g;
  rrect(ctx, -s.w / 2, 0, s.w, s.h, 3);
  ctx.fill();
  ctx.strokeStyle = "rgba(122,86,52,0.42)";
  ctx.lineWidth = 1;
  rrect(ctx, -s.w / 2 + 2.5, 2.5, s.w - 5, s.h - 5, 2);
  ctx.stroke();
  ctx.fillStyle = "#5b3a25";
  ctx.font = `600 ${s.size}px Fraunces, Georgia, serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(s.text, 0, s.h / 2 + 1);
  ctx.restore();
}

/**
 * Painted every frame instead of into the world cache so the boards can swing
 * on their chains. `calm` drops to 0 when reduced motion is on; `wind` is the
 * 0..1 gust envelope, which widens the swing and adds a faster rattle.
 */
/**
 * Six o'clock: the porch lanterns come on. Drawn live rather than baked,
 * because they are a state the round earns rather than part of the homestead.
 */
export function drawPorchLanterns(ctx: Ctx, t: number, motion: number) {
  for (const [px, i] of [
    [104, 0],
    [592, 1],
  ] as Array<[number, number]>) {
    const x = px + Math.sin(t * 1.1 + i * 2.1) * 1.8 * motion;
    const cy = 402;
    // the pool of light on the siding behind it
    const glow = ctx.createRadialGradient(x, cy, 4, x, cy, 104);
    glow.addColorStop(0, "rgba(255,214,138,0.42)");
    glow.addColorStop(0.45, "rgba(255,188,108,0.16)");
    glow.addColorStop(1, "rgba(255,170,90,0)");
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, cy, 104, 0, TAU);
    ctx.fill();
    ctx.restore();

    // hook, cap, glass, base
    ctx.save();
    ctx.strokeStyle = "rgba(52,36,26,0.85)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, 382);
    ctx.lineTo(x, 390);
    ctx.stroke();
    ctx.fillStyle = "#433025";
    rrect(ctx, x - 13, 388, 26, 7, 3);
    ctx.fill();
    rrect(ctx, x - 11, 416, 22, 6, 2.5);
    ctx.fill();
    const glass = ctx.createLinearGradient(0, 395, 0, 418);
    glass.addColorStop(0, "rgba(255,236,182,0.95)");
    glass.addColorStop(0.5, "rgba(255,208,124,0.9)");
    glass.addColorStop(1, "rgba(226,150,72,0.85)");
    ctx.fillStyle = glass;
    ctx.beginPath();
    ctx.moveTo(x - 10, 395);
    ctx.lineTo(x + 10, 395);
    ctx.lineTo(x + 8, 417);
    ctx.lineTo(x - 8, 417);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(70,48,34,0.7)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = "#fff6d8";
    ell(ctx, x, 406, 2.6, 5.4 + Math.sin(t * 6 + i) * 0.6);
    ctx.fill();
    ctx.restore();
  }
}

export function drawHangingSigns(ctx: Ctx, t: number, calm = 1, wind = 0) {
  for (const s of SIGNS) {
    const swing = Math.sin(t * 0.8 + s.phase) * (1 + wind * 2.2);
    const rattle = Math.sin(t * 3.3 + s.phase * 1.7) * 0.55 * wind;
    const a = (swing + rattle) * s.sway * calm;
    const { px, py, top, corner, ay } = signAnchors(s);
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    ctx.save();
    ctx.strokeStyle = "#403a33";
    ctx.lineWidth = 1.4;
    ctx.lineCap = "round";
    ctx.setLineDash([2.4, 1.5]);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(px + side * top, ay);
      ctx.lineTo(px + side * corner * cos, py + side * corner * sin);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.translate(px, py);
    ctx.rotate(a);
    signBoard(ctx, s);
    ctx.restore();
  }
}

function drawFences(ctx: Ctx, rnd: () => number) {
  // perimeter rail fence
  const top = 34;
  const bottom = WORLD_H - 40;
  const left = 34;
  const right = WORLD_W - 34;
  const posts: Array<[number, number]> = [];
  for (let px = left; px <= right; px += 64) posts.push([px, top], [px, bottom]);
  for (let py = top; py <= bottom; py += 64) posts.push([left, py], [right, py]);
  // rails, then posts standing in front of them
  fenceRail(ctx, left, top + 3, right, top + 3, 9, 501);
  fenceRail(ctx, left, bottom - 3, right, bottom - 3, 9, 502);
  fenceRail(ctx, left + 3, top, left + 3, bottom, 9, 503);
  fenceRail(ctx, right - 3, top, right - 3, bottom, 9, 504);
  for (const [px, py] of posts) fencePost(ctx, px, py, 14, 9, px * 0.7 + py);

  // paddock fence
  const paddockPosts: Array<[number, number]> = [];
  for (let px = PADDOCK.x; px <= PADDOCK.x + PADDOCK.w; px += 38) {
    paddockPosts.push([px, PADDOCK.y], [px, PADDOCK.y + PADDOCK.h]);
  }
  for (let py = PADDOCK.y; py <= PADDOCK.y + PADDOCK.h; py += 38) {
    paddockPosts.push([PADDOCK.x, py], [PADDOCK.x + PADDOCK.w, py]);
  }
  // The coop's hen door opens onto the paddock's north line, so that side
  // gets a gateway in front of the ramp instead of rails running across it.
  // The gap spans the two posts nearest the doorway, so the rails end on a
  // standing post rather than in mid-air.
  const doorFrom = HENHOUSE.x + 22;
  const doorTo = HENHOUSE.x + 96;
  const northXs = paddockPosts.filter(([, py]) => py === PADDOCK.y).map(([px]) => px);
  const gapA = Math.max(...northXs.filter((px) => px < doorFrom));
  const gapB = Math.min(...northXs.filter((px) => px > doorTo));
  // skip posts in the gate gap and in the coop gateway
  for (const [px, py] of paddockPosts) {
    if (px < PADDOCK.x + 20 && py > GATE.y && py < GATE.y + GATE.h) continue;
    if (py === PADDOCK.y && px > gapA && px < gapB) continue;
    fencePost(ctx, px, py + 1, 9, 7.5, px * 1.3 + py * 0.7);
  }
  // paddock rails, west side split by the gate, north side by the coop gateway
  for (const off of [-4.5, 6.5]) {
    fenceRail(ctx, PADDOCK.x, PADDOCK.y + off, gapA, PADDOCK.y + off, 7, 521 + off);
    fenceRail(ctx, gapB, PADDOCK.y + off, PADDOCK.x + PADDOCK.w, PADDOCK.y + off, 7, 571 + off);
    fenceRail(
      ctx,
      PADDOCK.x,
      PADDOCK.y + PADDOCK.h + off,
      PADDOCK.x + PADDOCK.w,
      PADDOCK.y + PADDOCK.h + off,
      7,
      531 + off,
    );
    fenceRail(
      ctx,
      PADDOCK.x + PADDOCK.w + off,
      PADDOCK.y,
      PADDOCK.x + PADDOCK.w + off,
      PADDOCK.y + PADDOCK.h,
      7,
      541 + off,
    );
    fenceRail(ctx, PADDOCK.x + off, PADDOCK.y, PADDOCK.x + off, GATE.y, 7, 551 + off);
    fenceRail(
      ctx,
      PADDOCK.x + off,
      GATE.y + GATE.h,
      PADDOCK.x + off,
      PADDOCK.y + PADDOCK.h,
      7,
      561 + off,
    );
  }
  // open gate leaning inward
  ctx.save();
  ctx.translate(PADDOCK.x + 2, GATE.y + GATE.h);
  ctx.rotate(-0.5);
  fenceRail(ctx, 3, 3, 51, 3, 4.5, 611);
  fenceRail(ctx, 3, 27, 51, 27, 4.5, 612);
  fenceRail(ctx, 6, 5, 48, 25, 3.6, 613);
  fencePost(ctx, 3, 15, 14, 5.5, 614);
  fencePost(ctx, 51, 15, 14, 5.5, 615);
  ctx.restore();

  // barnyard cross fence with a gap, for shape
  for (const [x1, y1, x2, y2] of [
    [1010, 1120, 1080, 1120],
    [700, 1040, 700, 980],
  ] as Array<[number, number, number, number]>) {
    fenceRail(ctx, x1, y1, x2, y2, 8, x1 + y1);
  }
  for (let i = 0; i < 3; i++) fencePost(ctx, 693 + i * 130, 1124, 10, 8, 621 + i);

  // tall grass clumps
  for (const patch of TALL_GRASS) {
    for (let i = 0; i < 26; i++) {
      const a = rnd() * TAU;
      const r = Math.sqrt(rnd()) * patch.r;
      const px = patch.x + Math.cos(a) * r;
      const py = patch.y + Math.sin(a) * r * 0.7;
      if (isPond(px, py, 10)) continue;
      ctx.strokeStyle = rnd() > 0.5 ? "rgba(118,140,74,0.85)" : "rgba(154,168,96,0.8)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.quadraticCurveTo(px + 2, py - 8, px + 5 + rnd() * 4, py - 14 - rnd() * 10);
      ctx.stroke();
      if (rnd() > 0.75) {
        ctx.fillStyle = "rgba(226,206,140,0.8)";
        ell(ctx, px + 6, py - 20, 1.8, 3.6, 0.2);
        ctx.fill();
      }
    }
  }

  for (const f of FLOWERS) flowerClump(ctx, f.x, f.y, f.c, f.x + f.y);
}

function tree(ctx: Ctx, x: number, y: number, scale: number, palette: string[], rnd: () => number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = "rgba(44,38,26,0.2)";
  ell(ctx, 26, 30, 118, 30);
  ctx.fill();
  // trunk + limbs
  ctx.strokeStyle = "#6b4a33";
  ctx.lineCap = "round";
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(0, 26);
  ctx.quadraticCurveTo(4, -24, 0, -66);
  ctx.stroke();
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.quadraticCurveTo(-32, -44, -54, -62);
  ctx.moveTo(2, -38);
  ctx.quadraticCurveTo(34, -56, 52, -74);
  ctx.stroke();
  ctx.strokeStyle = "rgba(160,120,84,0.35)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-2, 22);
  ctx.quadraticCurveTo(2, -30, -2, -60);
  ctx.stroke();

  // canopy
  for (let i = 0; i < 30; i++) {
    const a = rnd() * TAU;
    const r = 20 + rnd() * 78;
    const cx = Math.cos(a) * r * 1.2;
    const cy = -92 + Math.sin(a) * r * 0.72;
    ctx.fillStyle = palette[Math.floor(rnd() * palette.length)];
    blob(ctx, cx, cy, 18 + rnd() * 22, 0.2, rnd() * 6);
    ctx.fill();
  }
  // highlight
  ctx.fillStyle = "rgba(255,228,160,0.18)";
  blob(ctx, -34, -116, 40, 0.18, 2);
  ctx.fill();
  // dapple
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = "rgba(255,226,168,0.14)";
    ell(ctx, -70 + rnd() * 140, -130 + rnd() * 70, 3 + rnd() * 7, 2 + rnd() * 3);
    ctx.fill();
  }
  ctx.restore();
}

function bush(ctx: Ctx, x: number, y: number, s: number, rnd: () => number) {
  ctx.fillStyle = "rgba(44,38,26,0.16)";
  ell(ctx, x + 6, y + 8, 40 * s, 12 * s);
  ctx.fill();
  for (let i = 0; i < 14; i++) {
    const a = rnd() * TAU;
    const r = rnd() * 26 * s;
    ctx.fillStyle = ["#7c9256", "#8fa363", "#a7a462", "#b98a4a"][Math.floor(rnd() * 4)];
    blob(ctx, x + Math.cos(a) * r, y - 14 * s + Math.sin(a) * r * 0.6, (10 + rnd() * 10) * s, 0.22, rnd() * 5);
    ctx.fill();
  }
  if (rnd() > 0.5) {
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = "rgba(216,120,110,0.8)";
      ctx.beginPath();
      ctx.arc(x - 16 + rnd() * 34, y - 14 + rnd() * 18, 1.6, 0, TAU);
      ctx.fill();
    }
  }
}

/**
 * Standing scenery is data, not a fixed call order, so it can be painted in
 * front of or behind the buildings it shares space with. Anything standing
 * inside a building footprint is drawn before that building; everything else
 * is drawn after, on top. Keep origins outside the building rects (the dev
 * build warns when one is not).
 */
type Veg =
  | { kind: "tree"; x: number; y: number; s: number; palette: string[]; swing?: boolean }
  | { kind: "bush"; x: number; y: number; s: number };

const BUILDING_RECTS: Rect[] = [HOUSE, BARN, HENHOUSE];

const VEGETATION: Veg[] = [
  { kind: "tree", x: 762, y: 216, s: 1.15, palette: ["#c7793d", "#d99a46", "#b06a34", "#e0b155", "#9a8340"] },
  { kind: "tree", x: 1524, y: 252, s: 0.95, palette: ["#d99a46", "#e0b155", "#c7793d", "#b0863a"] },
  { kind: "tree", x: 1878, y: 684, s: 1.05, palette: ["#b06a34", "#c7793d", "#a8622f", "#9a8340"] },
  { kind: "tree", x: 1038, y: 1424, s: 0.9, palette: ["#d99a46", "#c7793d", "#e0b155"] },
  { kind: "tree", x: OAK.x, y: OAK.y, s: 1.3, palette: ["#d99a46", "#c7793d", "#b0863a", "#e0b155"], swing: true },
  { kind: "bush", x: 700, y: 1000, s: 1.1 },
  { kind: "bush", x: 1190, y: 470, s: 0.9 },
  // was 1420,1100 — inside the barn, so its leaves painted over the doors
  { kind: "bush", x: 1226, y: 1146, s: 0.8 },
  { kind: "bush", x: 960, y: 420, s: 0.75 },
  { kind: "bush", x: 300, y: 1010, s: 0.8 },
  { kind: "bush", x: 1740, y: 480, s: 1 },
  { kind: "bush", x: 520, y: 1120, s: 0.7 },
];

function isBehindBuilding(v: Veg) {
  return BUILDING_RECTS.some(
    (b) => v.x > b.x - 20 && v.x < b.x + b.w + 20 && v.y >= b.y && v.y < b.y + b.h,
  );
}

function drawVeg(ctx: Ctx, v: Veg, rnd: () => number) {
  if (v.kind === "bush") {
    bush(ctx, v.x, v.y, v.s, rnd);
    return;
  }
  tree(ctx, v.x, v.y, v.s, v.palette, rnd);
  if (!v.swing) return;
  // rope swing on the oak
  const { x, y } = v;
  ctx.strokeStyle = "#9a7a52";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x - 62, y - 108);
  ctx.lineTo(x - 54, y - 24);
  ctx.moveTo(x - 42, y - 108);
  ctx.lineTo(x - 38, y - 26);
  ctx.stroke();
  ctx.fillStyle = "#8a6845";
  rrect(ctx, x - 60, y - 28, 30, 8, 3);
  ctx.fill();
}

/** Distant treeline at the world edges — background, drawn before buildings. */
function drawTreeLine(ctx: Ctx, rnd: () => number) {
  for (let i = 0; i < 26; i++) {
    const onLeft = i % 2 === 0;
    const x = onLeft ? 24 + rnd() * 46 : WORLD_W - 26 - rnd() * 46;
    const y = 120 + rnd() * (WORLD_H - 240);
    ctx.fillStyle = `rgba(96,110,66,${0.4 + rnd() * 0.25})`;
    blob(ctx, x, y, 20 + rnd() * 26, 0.3, rnd() * 5);
    ctx.fill();
  }
}

function drawDetails(ctx: Ctx, rnd: () => number) {
  // signpost at the path fork
  const sx = 396;
  const sy = 1040;
  ctx.fillStyle = "rgba(48,40,28,0.2)";
  ell(ctx, sx + 2, sy + 20, 20, 6);
  ctx.fill();
  ctx.fillStyle = "#8a6845";
  rrect(ctx, sx - 3, sy - 80, 6, 100, 2);
  ctx.fill();
  const sign = (yy: number, txt: string, dir: number) => {
    ctx.fillStyle = "#c9a97a";
    ctx.beginPath();
    ctx.moveTo(sx + dir * 4, yy);
    ctx.lineTo(sx + dir * 88, yy - 2);
    ctx.lineTo(sx + dir * 98, yy + 13);
    ctx.lineTo(sx + dir * 88, yy + 26);
    ctx.lineTo(sx + dir * 4, yy + 26);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(100,74,48,0.5)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = "#5e4330";
    ctx.font = "600 11px Fraunces, Georgia, serif";
    ctx.textAlign = dir > 0 ? "left" : "right";
    ctx.fillText(txt, sx + dir * 14, yy + 14);
  };
  sign(sy - 76, "BARN + HENS  >", 1);
  sign(sy - 42, "POND  v", 1);
  sign(sy - 8, "MEADOW  >", -1);

  // stepping stone path to the pond
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = "rgba(186,178,160,0.55)";
    ell(ctx, 296 + i * 4, 1084 + i * 21, 9.5, 4.5, 0.3);
    ctx.fill();
    ctx.strokeStyle = "rgba(120,110,96,0.25)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // mushrooms in the meadow
  for (const [mx, my] of [
    [880, 880],
    [1240, 1060],
    [760, 430],
    [1500, 800],
  ] as Array<[number, number]>) {
    ctx.fillStyle = "#e3d6bd";
    rrect(ctx, mx - 2, my - 6, 4, 8, 2);
    ctx.fill();
    ctx.fillStyle = "#c4694a";
    ell(ctx, mx, my - 8, 7, 4.4);
    ctx.fill();
    ctx.fillStyle = "rgba(250,240,220,0.85)";
    ctx.beginPath();
    ctx.arc(mx - 2, my - 9, 1.1, 0, TAU);
    ctx.arc(mx + 2.4, my - 8, 0.9, 0, TAU);
    ctx.fill();
  }

  // fallen log near the meadow, bark and cut ends
  ctx.save();
  ctx.translate(1110, 1060);
  ctx.rotate(-0.18);
  ctx.fillStyle = "rgba(44,38,26,0.2)";
  ctx.beginPath();
  ctx.ellipse(0, 13, 47, 8, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-46, 0);
  ctx.bezierCurveTo(-46, -13, -24, -14, 0, -14);
  ctx.bezierCurveTo(26, -14, 46, -12, 46, -1);
  ctx.bezierCurveTo(46, 11, 24, 14, 0, 14);
  ctx.bezierCurveTo(-26, 14, -46, 12, -46, 0);
  ctx.closePath();
  ctx.fillStyle = "#7d5c3d";
  ctx.fill();
  // lit top of the bark
  ctx.beginPath();
  ctx.moveTo(-44, -3);
  ctx.bezierCurveTo(-42, -12, -22, -13, 0, -13);
  ctx.bezierCurveTo(24, -13, 44, -11, 44, -3);
  ctx.bezierCurveTo(22, -6, -22, -6, -44, -3);
  ctx.closePath();
  ctx.fillStyle = "#a8825a";
  ctx.fill();
  // bark grain
  ctx.strokeStyle = "rgba(90,66,44,0.35)";
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 5; i++) {
    const bx = -34 + i * 17;
    ctx.beginPath();
    ctx.moveTo(bx, -9);
    ctx.quadraticCurveTo(bx + 4, -2, bx - 2, 8);
    ctx.stroke();
  }
  // cut end + growth rings
  ctx.beginPath();
  ctx.ellipse(-46, 0, 5, 13, 0, 0, TAU);
  ctx.fillStyle = "#c2a179";
  ctx.fill();
  ctx.strokeStyle = "rgba(120,92,62,0.5)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(-46, 0, 1.4 + i * 1.4, 4 + i * 3.4, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();

  // laundry line with a couple of shirts (very homestead)
  ctx.strokeStyle = "rgba(120,96,70,0.65)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(700, 520);
  ctx.quadraticCurveTo(760, 540, 812, 516);
  ctx.stroke();
  for (const [cx, cy, col] of [
    [730, 530, "#f1e3c8"],
    [770, 534, "#a7b48a"],
  ] as Array<[number, number, string]>) {
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy);
    ctx.bezierCurveTo(cx - 9.4, cy + 9, cx - 8, cy + 18, cx - 5, cy + 22);
    ctx.bezierCurveTo(cx - 1.6, cy + 23.6, cx + 3.2, cy + 22.8, cx + 6, cy + 20);
    ctx.bezierCurveTo(cx + 9.4, cy + 14, cx + 8.6, cy + 5, cx + 8, cy);
    ctx.bezierCurveTo(cx + 4, cy - 2, cx - 4, cy - 2, cx - 8, cy);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
    ctx.strokeStyle = "rgba(90,70,50,0.35)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.strokeStyle = "rgba(120,100,74,0.22)";
    ctx.beginPath();
    ctx.moveTo(cx - 3.4, cy + 2);
    ctx.quadraticCurveTo(cx - 2, cy + 11, cx - 3, cy + 19);
    ctx.moveTo(cx + 3, cy + 2);
    ctx.quadraticCurveTo(cx + 4.4, cy + 11, cx + 3.2, cy + 19);
    ctx.stroke();
  }
  ctx.fillStyle = "#8a6845";
  for (const px of [694, 808]) {
    ctx.beginPath();
    ctx.moveTo(px, 510);
    ctx.bezierCurveTo(px + 4, 530, px + 3.4, 550, px + 1.6, 570);
    ctx.bezierCurveTo(px - 1.6, 551, px - 2, 530, px - 2.4, 511);
    ctx.closePath();
    ctx.fill();
  }

  // scattered stones and texture near the pond
  for (let i = 0; i < 26; i++) {
    const a = rnd() * TAU;
    const px = POND.cx + Math.cos(a) * (POND.rx + 30);
    const py = POND.cy + Math.sin(a) * (POND.ry + 24);
    ctx.fillStyle = "rgba(160,152,140,0.5)";
    ell(ctx, px, py, 2 + rnd() * 4, 1.4 + rnd() * 2.4);
    ctx.fill();
  }

  // cat-sized sunny flagstone in the garden (Garfield's spot)
  ctx.fillStyle = "rgba(196,178,146,0.85)";
  ell(ctx, GARFIELD_SPOT.x, GARFIELD_SPOT.y + 4, 46, 22);
  ctx.fill();
  ctx.fillStyle = "rgba(232,214,178,0.6)";
  ell(ctx, GARFIELD_SPOT.x - 8, GARFIELD_SPOT.y, 26, 11);
  ctx.fill();

  // little paw prints leading from the porch
  for (let i = 0; i < 5; i++) {
    const px = 400 + i * 18;
    const py = 570 + i * 14;
    ctx.fillStyle = "rgba(150,124,92,0.35)";
    ell(ctx, px, py, 3, 2.4);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px - 2, py - 3, 1, 0, TAU);
    ctx.arc(px + 1, py - 3.4, 1, 0, TAU);
    ctx.arc(px + 3.4, py - 1.6, 1, 0, TAU);
    ctx.fill();
  }
}

/** Fireflies + pond shimmer positions used by the renderer. */
export const POND_SPARKS = Array.from({ length: 14 }, (_, i) => ({
  x: POND.cx + Math.cos(i * 2.4) * (60 + i * 11),
  y: POND.cy + Math.sin(i * 1.7) * (30 + i * 5),
  p: i * 0.37,
}));
