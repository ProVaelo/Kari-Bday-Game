/** Small drawing/math helpers shared by the world, cast and UI renderers. */

export type Ctx = CanvasRenderingContext2D;
export const TAU = Math.PI * 2;

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (t: number) => {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
};
export const easeOutBack = (t: number) => {
  const c = 1.70158;
  const x = clamp(t, 0, 1) - 1;
  return 1 + (c + 1) * x * x * x + c * x * x;
};
export const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);

/** Deterministic PRNG so the homestead looks the same every run. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rrect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export function ell(ctx: Ctx, x: number, y: number, rx: number, ry: number, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, TAU);
}

export function shadow(ctx: Ctx, x: number, y: number, rx: number, ry: number, alpha = 0.22) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "#241a12";
  ell(ctx, x, y, rx, ry);
  ctx.fill();
  ctx.restore();
}

/** "#rrggbb" + alpha -> css rgba */
export function rgba(hex: string, a: number) {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${a})`;
}

/** Lighten (amt > 0) or darken (amt < 0) a hex colour. */
export function shade(hex: string, amt: number) {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  const f = (v: number) => clamp(Math.round(v + 255 * amt), 0, 255);
  const r = f((n >> 16) & 255);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

export function heart(ctx: Ctx, x: number, y: number, s: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 10, s / 10);
  ctx.beginPath();
  ctx.moveTo(0, 3.2);
  ctx.bezierCurveTo(-6, -2.2, -4.6, -8.4, 0, -4.6);
  ctx.bezierCurveTo(4.6, -8.4, 6, -2.2, 0, 3.2);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

export function star(ctx: Ctx, x: number, y: number, r: number, color: string, points = 5, inner = 0.44) {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * TAU - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * inner;
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

export function flame(ctx: Ctx, x: number, y: number, h: number, t: number, seed = 0) {
  const wob = Math.sin(t * 9 + seed) * 0.16;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(wob * 0.35);
  const g = ctx.createLinearGradient(0, 0, 0, -h);
  g.addColorStop(0, "rgba(255,196,92,0.95)");
  g.addColorStop(0.55, "rgba(255,224,150,1)");
  g.addColorStop(1, "rgba(255,252,226,0.9)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-h * 0.42, -h * 0.34, -h * 0.2, -h * 0.78, -wob * h * 0.1, -h);
  ctx.bezierCurveTo(h * 0.22, -h * 0.8, h * 0.44, -h * 0.33, 0, 0);
  ctx.fill();
  ctx.globalAlpha = 0.7;
  ctx.fillStyle = "#fff8db";
  ell(ctx, 0, -h * 0.3, h * 0.12, h * 0.22);
  ctx.fill();
  ctx.restore();
}

/** Cached paper-grain canvas used as a soft texture overlay. */
export function makeGrain(w: number, h: number, seed = 7) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  const rnd = mulberry32(seed);
  const img = g.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const v = 110 + rnd() * 90;
    img.data[i * 4] = v;
    img.data[i * 4 + 1] = v;
    img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 16 + rnd() * 18;
  }
  g.putImageData(img, 0, 0);
  return c;
}

/**
 * Draws a soft organic blob (leaves, bushes, clouds, canopies).
 * The outline is a closed curve through the wobbled samples rather than a
 * polygon, so foliage never shows hard flat edges.
 */
export function blob(ctx: Ctx, x: number, y: number, r: number, wobble: number, seed: number, steps = 12) {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * TAU;
    const rr = r * (1 + Math.sin(a * 3 + seed) * wobble + Math.cos(a * 2 - seed) * wobble * 0.6);
    pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.86]);
  }
  const n = pts.length;
  ctx.beginPath();
  ctx.moveTo((pts[0][0] + pts[n - 1][0]) / 2, (pts[0][1] + pts[n - 1][1]) / 2);
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const nx = pts[(i + 1) % n];
    ctx.quadraticCurveTo(p[0], p[1], (p[0] + nx[0]) / 2, (p[1] + nx[1]) / 2);
  }
  ctx.closePath();
}

export function text(
  ctx: Ctx,
  str: string,
  x: number,
  y: number,
  size: number,
  color: string,
  opts: { align?: CanvasTextAlign; weight?: number; font?: string; alpha?: number; stroke?: string; strokeWidth?: number } = {},
) {
  const font = opts.font ?? 'Nunito, "Trebuchet MS", system-ui, sans-serif';
  ctx.save();
  ctx.font = `${opts.weight ?? 600} ${size}px ${font}`;
  ctx.textAlign = opts.align ?? "left";
  ctx.textBaseline = "middle";
  ctx.globalAlpha = opts.alpha ?? 1;
  if (opts.stroke) {
    ctx.lineWidth = opts.strokeWidth ?? Math.max(2, size / 6);
    ctx.strokeStyle = opts.stroke;
    ctx.lineJoin = "round";
    ctx.strokeText(str, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}

export function wrapText(ctx: Ctx, str: string, maxWidth: number, size: number, weight = 500, font?: string) {
  ctx.save();
  ctx.font = `${weight} ${size}px ${font ?? 'Nunito, "Trebuchet MS", system-ui, sans-serif'}`;
  const words = str.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  ctx.restore();
  return lines;
}
