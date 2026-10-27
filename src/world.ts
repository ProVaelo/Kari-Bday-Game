/**
 * The homestead: Maplewood Cottage. Everything is painted once into a
 * big offscreen canvas at load, then blitted with the camera transform.
 */
import { type Ctx, TAU, blob, ell, mulberry32, rgba, rrect } from "./paint";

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

export function buildWorldBase(): HTMLCanvasElement {
  const c = canvas(Math.floor(WORLD_W * S), Math.floor(WORLD_H * S));
  const ctx = c.getContext("2d")!;
  ctx.scale(S, S);
  const rnd = mulberry32(4112);

  drawGround(ctx, rnd);
  drawPaths(ctx, rnd);
  drawPond(ctx, rnd);
  drawGarden(ctx, rnd);
  drawHouse(ctx, rnd);
  drawBarn(ctx, rnd);
  drawCoop(ctx, rnd);
  drawFences(ctx, rnd);
  drawTrees(ctx, rnd);
  drawDetails(ctx, rnd);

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

  // veggie beds
  for (const [bi, bed] of GARDEN_BEDS.entries()) {
    ctx.fillStyle = "rgba(60,45,30,0.16)";
    rrect(ctx, bed.x + 4, bed.y + 6, bed.w, bed.h, 6);
    ctx.fill();
    ctx.fillStyle = "#8a6a45";
    rrect(ctx, bed.x, bed.y, bed.w, bed.h, 6);
    ctx.fill();
    ctx.fillStyle = "#6d5233";
    rrect(ctx, bed.x + 4, bed.y + 4, bed.w - 8, bed.h - 8, 4);
    ctx.fill();
    // soil texture
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = i % 2 ? "rgba(50,38,24,0.35)" : "rgba(140,110,78,0.35)";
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
  }

  // wooden garden fence on the east side, gap for the path
  for (const [y0, y1] of [
    [540, 720],
    [800, 1010],
  ] as Array<[number, number]>) {
    for (let y = y0; y <= y1; y += 26) {
      ctx.fillStyle = G.woodDark;
      rrect(ctx, GARDEN_FENCE_X - 3, y, 7, 30, 2);
      ctx.fill();
      ctx.fillStyle = G.woodLight;
      rrect(ctx, GARDEN_FENCE_X - 3, y + 1, 3, 26, 1.5);
      ctx.fill();
    }
    ctx.fillStyle = G.wood;
    rrect(ctx, GARDEN_FENCE_X - 5, y0 + 8, 11, 6, 2);
    ctx.fill();
    rrect(ctx, GARDEN_FENCE_X - 5, y1 - 22, 11, 6, 2);
    ctx.fill();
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

  // ---- roof -------------------------------------------------------
  const roofY = y + 30;
  const rg = ctx.createLinearGradient(0, roofY, 0, roofY + 190);
  rg.addColorStop(0, "#c06b4d");
  rg.addColorStop(1, G.roof);
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.moveTo(x - 26, y + 196);
  ctx.quadraticCurveTo(x + 22, y + 66, x + 130, y + 34);
  ctx.lineTo(x + w - 130, y + 34);
  ctx.quadraticCurveTo(x + w - 22, y + 66, x + w + 26, y + 196);
  ctx.closePath();
  ctx.fill();
  // ridge
  ctx.fillStyle = G.roofDark;
  ctx.beginPath();
  ctx.moveTo(x + 120, y + 22);
  ctx.lineTo(x + w - 120, y + 22);
  ctx.lineTo(x + w - 134, y + 44);
  ctx.lineTo(x + 134, y + 44);
  ctx.closePath();
  ctx.fill();
  // shingle rows
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x - 26, y + 196);
  ctx.quadraticCurveTo(x + 22, y + 66, x + 130, y + 34);
  ctx.lineTo(x + w - 130, y + 34);
  ctx.quadraticCurveTo(x + w - 22, y + 66, x + w + 26, y + 196);
  ctx.closePath();
  ctx.clip();
  for (let ry = y + 46; ry < y + 200; ry += 17) {
    ctx.strokeStyle = "rgba(90,45,32,0.22)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x - 20, ry);
    ctx.quadraticCurveTo(x + w / 2, ry + 10, x + w + 20, ry);
    ctx.stroke();
    for (let sx = x - 10; sx < x + w; sx += 26) {
      ctx.beginPath();
      ctx.moveTo(sx + ((ry / 17) % 2) * 13, ry);
      ctx.lineTo(sx + ((ry / 17) % 2) * 13, ry + 15);
      ctx.stroke();
    }
  }
  ctx.fillStyle = "rgba(255,210,180,0.14)";
  ctx.beginPath();
  ctx.moveTo(x - 26, y + 196);
  ctx.quadraticCurveTo(x + 22, y + 66, x + 130, y + 34);
  ctx.lineTo(x + 220, y + 34);
  ctx.quadraticCurveTo(x + 100, y + 90, x + 60, y + 196);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // eave shadow
  ctx.fillStyle = "rgba(60,40,28,0.18)";
  ctx.fillRect(x + 8, y + 194, w - 16, 10);

  // chimney
  ctx.fillStyle = "#a8775d";
  rrect(ctx, x + 392, y + 16, 57, 92, 5);
  ctx.fill();
  ctx.fillStyle = "#8f6049";
  rrect(ctx, x + 384, y + 12, 73, 20, 4);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    ctx.strokeStyle = "rgba(70,48,34,0.22)";
    ctx.beginPath();
    ctx.moveTo(x + 392, y + 40 + i * 13);
    ctx.lineTo(x + 449, y + 40 + i * 13);
    ctx.stroke();
  }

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
  ctx.fillStyle = "rgba(48,40,28,0.24)";
  ell(ctx, x + w / 2 + 14, y + h + 14, w * 0.54, 40);
  ctx.fill();

  // walls
  const g = ctx.createLinearGradient(0, y + 80, 0, y + h);
  g.addColorStop(0, "#b0523f");
  g.addColorStop(1, G.barnDark);
  ctx.fillStyle = g;
  rrect(ctx, x + 20, y + 70, w - 40, h - 70, 4);
  ctx.fill();
  // board lines
  for (let bx = x + 30; bx < x + w - 30; bx += 20) {
    ctx.strokeStyle = "rgba(70,28,20,0.22)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(bx, y + 74);
    ctx.lineTo(bx, y + h);
    ctx.stroke();
  }
  // foundation
  ctx.fillStyle = "#8d867c";
  ctx.fillRect(x + 16, y + h - 14, w - 32, 14);

  // roof
  ctx.fillStyle = "#6d5a51";
  ctx.beginPath();
  ctx.moveTo(x - 14, y + 92);
  ctx.quadraticCurveTo(x + 60, y + 10, x + 150, y + 4);
  ctx.lineTo(x + w - 150, y + 4);
  ctx.quadraticCurveTo(x + w - 60, y + 10, x + w + 14, y + 92);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#5b4a43";
  for (let ry = y + 20; ry < y + 92; ry += 13) {
    ctx.beginPath();
    ctx.moveTo(x - 6, ry);
    ctx.quadraticCurveTo(x + w / 2, ry + 8, x + w + 6, ry);
    ctx.strokeStyle = "rgba(40,32,28,0.25)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(255,220,180,0.07)";
  ctx.beginPath();
  ctx.moveTo(x - 14, y + 92);
  ctx.quadraticCurveTo(x + 60, y + 10, x + 150, y + 4);
  ctx.lineTo(x + 230, y + 4);
  ctx.quadraticCurveTo(x + 100, y + 30, x + 70, y + 92);
  ctx.closePath();
  ctx.fill();

  // hayloft window
  ctx.fillStyle = "#f1e3c8";
  rrect(ctx, x + 210, y + 56, 66, 56, 3);
  ctx.fill();
  ctx.fillStyle = "#4b3a30";
  rrect(ctx, x + 214, y + 60, 58, 48, 2);
  ctx.fill();
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = "#d9b45c";
    ctx.fillRect(x + 220 + i * 18, y + 84, 12, 20);
  }

  // white trim
  ctx.strokeStyle = "#f4e8d0";
  ctx.lineWidth = 7;
  ctx.strokeRect(x + 34, y + 118, w - 68, h - 132);

  // big doors
  const dx = x + 150;
  const dy = y + 140;
  ctx.fillStyle = "#6f2f24";
  rrect(ctx, dx, dy, 200, 158, 4);
  ctx.fill();
  ctx.strokeStyle = "#f4e8d0";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(dx + 100, dy);
  ctx.lineTo(dx + 100, dy + 158);
  ctx.stroke();
  // X braces
  ctx.strokeStyle = "rgba(244,232,208,0.85)";
  ctx.lineWidth = 6;
  for (const ox of [0, 100]) {
    ctx.beginPath();
    ctx.moveTo(dx + ox + 6, dy + 6);
    ctx.lineTo(dx + ox + 94, dy + 152);
    ctx.moveTo(dx + ox + 94, dy + 6);
    ctx.lineTo(dx + ox + 6, dy + 152);
    ctx.stroke();
  }
  // door crack light
  ctx.fillStyle = "rgba(20,14,10,0.5)";
  ctx.fillRect(dx + 97, dy + 4, 6, 150);
  // hand-painted sign
  ctx.fillStyle = "#f1e3c8";
  rrect(ctx, x + 232, y + 120, 118, 24, 3);
  ctx.fill();
  ctx.fillStyle = "#6b3a2c";
  ctx.font = "600 11px Fraunces, Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("THE BARN", x + 291, y + 137);

  // side hay door
  ctx.fillStyle = "#f4e8d0";
  rrect(ctx, x + 40, y + 176, 74, 88, 3);
  ctx.fill();
  ctx.fillStyle = "#6f2f24";
  rrect(ctx, x + 45, y + 181, 64, 78, 2);
  ctx.fill();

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
  for (const bale of [HAY1, HAY2]) {
    ctx.fillStyle = "rgba(50,40,28,0.18)";
    ell(ctx, bale.x + bale.w / 2 + 3, bale.y + bale.h + 2, bale.w * 0.55, 8);
    ctx.fill();
    ctx.fillStyle = "#d6b26a";
    rrect(ctx, bale.x, bale.y, bale.w, bale.h, 10);
    ctx.fill();
    ctx.fillStyle = "#c19b54";
    rrect(ctx, bale.x + 4, bale.y + 4, bale.w - 8, bale.h - 8, 8);
    ctx.fill();
    ctx.strokeStyle = "rgba(150,116,54,0.7)";
    ctx.lineWidth = 2;
    rrect(ctx, bale.x + 8, bale.y + 6, bale.w - 16, bale.h - 12, 5);
    ctx.stroke();
    for (let i = 0; i < 16; i++) {
      ctx.strokeStyle = "rgba(240,214,150,0.55)";
      ctx.lineWidth = 1;
      const sx = bale.x + 8 + rnd() * (bale.w - 16);
      const sy = bale.y + 8 + rnd() * (bale.h - 16);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 5 + rnd() * 6, sy + (rnd() - 0.5) * 4);
      ctx.stroke();
    }
  }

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

  ctx.fillStyle = "rgba(48,40,28,0.22)";
  ell(ctx, x + w / 2 + 6, y + h + 8, w * 0.55, 16);
  ctx.fill();
  // walls
  ctx.fillStyle = G.coop;
  rrect(ctx, x + 10, y + 30, w - 20, h - 30, 4);
  ctx.fill();
  ctx.strokeStyle = "rgba(150,110,50,0.28)";
  ctx.lineWidth = 1.1;
  for (let sy = y + 42; sy < y + h; sy += 11) {
    ctx.beginPath();
    ctx.moveTo(x + 12, sy);
    ctx.lineTo(x + w - 12, sy);
    ctx.stroke();
  }
  // roof
  ctx.fillStyle = "#b5573f";
  ctx.beginPath();
  ctx.moveTo(x - 6, y + 36);
  ctx.quadraticCurveTo(x + w / 2, y - 18, x + w + 6, y + 36);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(90,40,28,0.25)";
  ctx.lineWidth = 1.2;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(x - 2 + i * 4, y + 8 + i * 8);
    ctx.quadraticCurveTo(x + w / 2, y - 4, x + w + 2 - i * 4, y + 8 + i * 8);
    ctx.stroke();
  }
  // little round window
  ctx.fillStyle = "#f4e8d0";
  ctx.beginPath();
  ctx.arc(x + 108, y + 66, 17, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#f3cd8a";
  ctx.beginPath();
  ctx.arc(x + 108, y + 66, 12, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#f4e8d0";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + 96, y + 66);
  ctx.lineTo(x + 120, y + 66);
  ctx.moveTo(x + 108, y + 54);
  ctx.lineTo(x + 108, y + 78);
  ctx.stroke();
  // hen door + ramp
  ctx.fillStyle = "#6f4a32";
  rrect(ctx, x + 38, y + 82, 42, 38, 3);
  ctx.fill();
  ctx.fillStyle = "#a8825a";
  ctx.beginPath();
  ctx.moveTo(x + 34, y + 118);
  ctx.lineTo(x + 84, y + 118);
  ctx.lineTo(x + 96, y + h + 16);
  ctx.lineTo(x + 22, y + h + 16);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 4; i++) {
    ctx.strokeStyle = "rgba(120,88,56,0.5)";
    ctx.beginPath();
    ctx.moveTo(x + 30 + i * 2, y + 124 + i * 8);
    ctx.lineTo(x + 90 - i * 2, y + 124 + i * 8);
    ctx.stroke();
  }
  // sign over the door
  ctx.fillStyle = "#f4e8d0";
  rrect(ctx, x + 96, y + 86, 82, 26, 4);
  ctx.fill();
  ctx.fillStyle = "#6b4a33";
  ctx.font = "600 11px Fraunces, Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("9 HENS", x + 137, y + 103);

  // feeder + waterer
  ctx.fillStyle = "#b9b3a6";
  ell(ctx, 1560, 1300, 17, 7);
  ctx.fill();
  ctx.fillStyle = "#d6b26a";
  ell(ctx, 1560, 1298, 13, 5);
  ctx.fill();
  ctx.fillStyle = "#8fa3a6";
  ell(ctx, 1830, 1260, 14, 6);
  ctx.fill();
  ctx.fillStyle = "#7fa8ad";
  ell(ctx, 1830, 1259, 10, 4);
  ctx.fill();

  // straw nests
  for (const [nx, ny] of [
    [1660, 1140],
    [1710, 1140],
  ] as Array<[number, number]>) {
    ctx.fillStyle = "#d6b26a";
    ell(ctx, nx, ny, 16, 8);
    ctx.fill();
    ctx.fillStyle = "#f2e4c8";
    ell(ctx, nx, ny - 2, 6, 4.4);
    ctx.fill();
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
  // rails
  ctx.strokeStyle = "rgba(120,92,62,0.85)";
  ctx.lineWidth = 7;
  for (const yy of [top, bottom]) {
    ctx.beginPath();
    ctx.moveTo(left, yy);
    ctx.lineTo(right, yy);
    ctx.stroke();
  }
  for (const xx of [left, right]) {
    ctx.beginPath();
    ctx.moveTo(xx, top);
    ctx.lineTo(xx, bottom);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(190,155,112,0.5)";
  ctx.lineWidth = 2.4;
  for (const yy of [top - 2, bottom - 2]) {
    ctx.beginPath();
    ctx.moveTo(left, yy);
    ctx.lineTo(right, yy);
    ctx.stroke();
  }
  for (const xx of [left - 2, right - 2]) {
    ctx.beginPath();
    ctx.moveTo(xx, top);
    ctx.lineTo(xx, bottom);
    ctx.stroke();
  }
  for (const [px, py] of posts) {
    ctx.fillStyle = "rgba(50,40,28,0.16)";
    ell(ctx, px + 3, py + 12, 6, 3);
    ctx.fill();
    ctx.fillStyle = G.woodDark;
    rrect(ctx, px - 4, py - 14, 8, 28, 2);
    ctx.fill();
    ctx.fillStyle = G.woodLight;
    rrect(ctx, px - 3, py - 13, 3, 24, 1.5);
    ctx.fill();
  }

  // paddock fence
  const paddockPosts: Array<[number, number]> = [];
  for (let px = PADDOCK.x; px <= PADDOCK.x + PADDOCK.w; px += 38) {
    paddockPosts.push([px, PADDOCK.y], [px, PADDOCK.y + PADDOCK.h]);
  }
  for (let py = PADDOCK.y; py <= PADDOCK.y + PADDOCK.h; py += 38) {
    paddockPosts.push([PADDOCK.x, py], [PADDOCK.x + PADDOCK.w, py]);
  }
  // skip posts in the gate gap
  ctx.fillStyle = G.wood;
  for (const [px, py] of paddockPosts) {
    if (px < PADDOCK.x + 20 && py > GATE.y && py < GATE.y + GATE.h) continue;
    ctx.fillStyle = G.woodDark;
    rrect(ctx, px - 3.5, py - 8, 7, 18, 2);
    ctx.fill();
    ctx.fillStyle = G.woodLight;
    rrect(ctx, px - 2.5, py - 7, 2.6, 15, 1.2);
    ctx.fill();
  }
  // paddock rails, west side split by the gate
  const rail = (x1: number, y1: number, x2: number, y2: number) => {
    ctx.strokeStyle = "#9a7750";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(226,196,148,0.35)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x1, y1 - 1);
    ctx.lineTo(x2, y2 - 1);
    ctx.stroke();
  };
  for (const off of [-4, 6]) {
    rail(PADDOCK.x, PADDOCK.y + off, PADDOCK.x + PADDOCK.w, PADDOCK.y + off);
    rail(PADDOCK.x, PADDOCK.y + PADDOCK.h + off, PADDOCK.x + PADDOCK.w, PADDOCK.y + PADDOCK.h + off);
    rail(PADDOCK.x + PADDOCK.w + off, PADDOCK.y, PADDOCK.x + PADDOCK.w + off, PADDOCK.y + PADDOCK.h);
    rail(PADDOCK.x + off, PADDOCK.y, PADDOCK.x + off, GATE.y);
    rail(PADDOCK.x + off, GATE.y + GATE.h, PADDOCK.x + off, PADDOCK.y + PADDOCK.h);
  }
  // open gate leaning inward
  ctx.save();
  ctx.translate(PADDOCK.x + 2, GATE.y + GATE.h);
  ctx.rotate(-0.5);
  ctx.strokeStyle = "#a8825a";
  ctx.lineWidth = 4;
  ctx.strokeRect(0, 0, 54, 30);
  ctx.strokeRect(4, 4, 46, 22);
  ctx.restore();

  // barnyard cross fence with a gap, for shape
  for (const [x1, y1, x2, y2] of [
    [1010, 1120, 1080, 1120],
    [700, 1040, 700, 980],
  ] as Array<[number, number, number, number]>) {
    rail(x1, y1, x2, y2);
  }
  ctx.fillStyle = G.woodDark;
  for (let i = 0; i < 3; i++) {
    rrect(ctx, 690 + i * 130, 1116, 7, 16, 2);
    ctx.fill();
  }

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

function drawTrees(ctx: Ctx, rnd: () => number) {
  const autumn = ["#c7793d", "#d99a46", "#b06a34", "#e0b155", "#9a8340"];
  tree(ctx, 762, 216, 1.15, autumn, rnd);
  tree(ctx, 1524, 252, 0.95, ["#d99a46", "#e0b155", "#c7793d", "#b0863a"], rnd);
  tree(ctx, 1878, 684, 1.05, ["#b06a34", "#c7793d", "#a8622f", "#9a8340"], rnd);
  tree(ctx, 1038, 1424, 0.9, ["#d99a46", "#c7793d", "#e0b155"], rnd);
  // oak with swing
  {
    const { x, y } = OAK;
    tree(ctx, x, y, 1.3, ["#d99a46", "#c7793d", "#b0863a", "#e0b155"], rnd);
    // rope swing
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
  // far tree line at edges
  for (let i = 0; i < 26; i++) {
    const onLeft = i % 2 === 0;
    const x = onLeft ? 24 + rnd() * 46 : WORLD_W - 26 - rnd() * 46;
    const y = 120 + rnd() * (WORLD_H - 240);
    ctx.fillStyle = `rgba(96,110,66,${0.4 + rnd() * 0.25})`;
    blob(ctx, x, y, 20 + rnd() * 26, 0.3, rnd() * 5);
    ctx.fill();
  }
  bush(ctx, 700, 1000, 1.1, rnd);
  bush(ctx, 1190, 470, 0.9, rnd);
  bush(ctx, 1420, 1100, 0.8, rnd);
  bush(ctx, 960, 420, 0.75, rnd);
  bush(ctx, 300, 1010, 0.8, rnd);
  bush(ctx, 1740, 480, 1, rnd);
  bush(ctx, 520, 1120, 0.7, rnd);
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

  // log with mushrooms near the meadow
  ctx.save();
  ctx.translate(1110, 1060);
  ctx.rotate(-0.18);
  ctx.fillStyle = "#8a6845";
  rrect(ctx, -46, -12, 92, 24, 12);
  ctx.fill();
  ctx.fillStyle = "#a8825a";
  rrect(ctx, -44, -10, 88, 12, 8);
  ctx.fill();
  ctx.strokeStyle = "rgba(90,66,44,0.4)";
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-30 + i * 22, -8);
    ctx.lineTo(-26 + i * 22, 0);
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
    ctx.fillStyle = col;
    rrect(ctx, cx - 8, cy, 16, 22, 3);
    ctx.fill();
    ctx.strokeStyle = "rgba(90,70,50,0.35)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.fillStyle = "#8a6845";
  rrect(ctx, 694, 510, 5, 60, 2);
  ctx.fill();
  rrect(ctx, 808, 510, 5, 60, 2);
  ctx.fill();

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
