/** Reusable HUD pieces: pills, round touch buttons, dialogue box, icons. */
import { type Ctx, TAU, ell, flame, rrect, rgba, text, wrapText } from "./paint";

export const UI = {
  ink: "#2a1a14",
  cream: "#f7e9cf",
  creamDark: "#e6d2b2",
  rust: "#c4694a",
  rustDark: "#a04f35",
  sage: "#7f9166",
  gold: "#e8c46b",
  panel: "rgba(43, 29, 22, 0.74)",
  panelSolid: "rgba(41, 28, 21, 0.92)",
};

export interface Btn {
  x: number;
  y: number;
  r: number;
  label: string;
  icon: (ctx: Ctx, x: number, y: number, s: number, color: string) => void;
  enabled?: boolean;
  pressed?: boolean;
  cooldown?: number; // 0..1
  primary?: boolean;
}

export function drawRoundButton(ctx: Ctx, b: Btn) {
  const scale = b.pressed ? 0.93 : 1;
  const alpha = b.enabled === false ? 0.45 : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(b.x, b.y);
  ctx.scale(scale, scale);
  // shadow
  ctx.fillStyle = "rgba(20,12,8,0.35)";
  ell(ctx, 2, b.r * 0.62, b.r * 1.02, b.r * 0.34);
  ctx.fill();
  // rim
  const g = ctx.createLinearGradient(0, -b.r, 0, b.r);
  if (b.primary) {
    g.addColorStop(0, "#d07a58");
    g.addColorStop(1, "#a04f35");
  } else {
    g.addColorStop(0, "rgba(247,233,207,0.96)");
    g.addColorStop(1, "rgba(226,207,175,0.92)");
  }
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, b.r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = b.primary ? "rgba(255,229,200,0.8)" : "rgba(60,40,30,0.5)";
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, b.r - 4, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();
  b.icon(ctx, 0, -2, b.r * 0.52, b.primary ? "#fdf1dd" : UI.ink);
  if (b.cooldown && b.cooldown > 0) {
    ctx.strokeStyle = "rgba(42,26,20,0.6)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, b.r + 4, -Math.PI / 2, -Math.PI / 2 + TAU * b.cooldown);
    ctx.stroke();
  }
  ctx.restore();

  if (b.label) {
    const ly = b.y + b.r + 16;
    ctx.save();
    ctx.font = '700 11px ui-rounded, "Trebuchet MS", sans-serif';
    const w = ctx.measureText(b.label.toUpperCase()).width;
    ctx.fillStyle = "rgba(30,18,12,0.55)";
    rrect(ctx, b.x - w / 2 - 7, ly - 9, w + 14, 18, 9);
    ctx.fill();
    text(ctx, b.label.toUpperCase(), b.x, ly, 11, UI.cream, { align: "center", weight: 700, alpha });
    ctx.restore();
  }
}

export function drawJoystick(ctx: Ctx, cx: number, cy: number, dx: number, dy: number, active: boolean) {
  ctx.save();
  ctx.globalAlpha = active ? 0.9 : 0.55;
  ctx.fillStyle = "rgba(30,20,14,0.32)";
  ctx.beginPath();
  ctx.arc(cx, cy, 58, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "rgba(247,233,207,0.5)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = "rgba(247,233,207,0.18)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, 40, 0, TAU);
  ctx.stroke();

  const kx = cx + dx * 40;
  const ky = cy + dy * 40;
  const g = ctx.createRadialGradient(kx - 6, ky - 8, 2, kx, ky, 26);
  g.addColorStop(0, "rgba(253,243,222,0.98)");
  g.addColorStop(1, "rgba(214,190,152,0.95)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(kx, ky, 26, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "rgba(60,40,30,0.4)";
  ctx.lineWidth = 2;
  ctx.stroke();
  // paw print on the stick
  ctx.fillStyle = "rgba(80,56,40,0.55)";
  ell(ctx, kx, ky + 4, 7, 6);
  ctx.fill();
  for (const [ox, oy] of [
    [-8, -5],
    [-3, -9],
    [3, -9],
    [8, -4],
  ] as Array<[number, number]>) {
    ctx.beginPath();
    ctx.arc(kx + ox, ky + oy, 2, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export function drawPill(ctx: Ctx, x: number, y: number, w: number, h: number, fill = UI.panel) {
  ctx.save();
  ctx.fillStyle = fill;
  rrect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(247,233,207,0.22)";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

export function drawDialogue(
  ctx: Ctx,
  w: number,
  h: number,
  speaker: string,
  body: string,
  shown: number,
  portrait: (ctx: Ctx, x: number, y: number, r: number) => void,
  pulse: number,
) {
  const pad = Math.max(14, Math.min(28, w * 0.04));
  const boxH = Math.min(196, 118 + Math.max(0, (w < 420 ? 26 : 0)));
  const bx = pad;
  const by = h - boxH - pad;
  const bw = w - pad * 2;

  ctx.save();
  ctx.fillStyle = "rgba(18,12,9,0.28)";
  rrect(ctx, bx + 3, by + 5, bw, boxH, 20);
  ctx.fill();
  ctx.fillStyle = UI.panelSolid;
  rrect(ctx, bx, by, bw, boxH, 20);
  ctx.fill();
  ctx.strokeStyle = "rgba(247,233,207,0.42)";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // portrait medallion
  const pr = Math.min(38, boxH * 0.26);
  const px = bx + 20 + pr;
  const py = by + 22 + pr;
  ctx.save();
  ctx.beginPath();
  ctx.arc(px, py, pr + 3, 0, TAU);
  ctx.fillStyle = "rgba(247,233,207,0.14)";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(px, py, pr, 0, TAU);
  ctx.clip();
  ctx.fillStyle = "#8fa37a";
  ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  portrait(ctx, px, py, pr);
  ctx.restore();
  ctx.strokeStyle = "rgba(232,196,107,0.85)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(px, py, pr + 3, 0, TAU);
  ctx.stroke();

  const tx = px + pr + 18;
  const tw = bx + bw - 24 - tx;
  text(ctx, speaker.toUpperCase(), tx, by + 24, 11, UI.gold, { weight: 700 });
  const lines = wrapText(ctx, body, tw, 15, 500);
  const visible = body.slice(0, Math.max(0, Math.floor(shown)));
  const visLines = wrapText(ctx, visible, tw, 15, 500);
  let ly = by + 46;
  for (let i = 0; i < lines.length; i++) {
    text(ctx, visLines[i] ?? "", tx, ly, 15, UI.cream, { weight: 500 });
    ly += 21;
  }
  if (visible.length >= body.length) {
    const bob = Math.sin(pulse * 5) * 2;
    text(ctx, "tap to continue", bx + bw - 20, by + boxH - 16 + bob, 10, "rgba(247,233,207,0.6)", {
      align: "right",
      weight: 600,
    });
    // little chevron
    ctx.strokeStyle = "rgba(247,233,207,0.7)";
    ctx.lineWidth = 2;
    const ax = bx + bw - 12;
    const ay = by + boxH - 16 + bob;
    ctx.beginPath();
    ctx.moveTo(ax - 6, ay - 6);
    ctx.lineTo(ax, ay - 1);
    ctx.lineTo(ax - 6, ay + 4);
    ctx.stroke();
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Icons                                                               */
/* ------------------------------------------------------------------ */

export function iconCat(ctx: Ctx, x: number, y: number, s: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0.5, s * 0.62, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-s * 0.62, -s * 0.28);
  ctx.lineTo(-s * 0.5, -s * 0.95);
  ctx.lineTo(-s * 0.12, -s * 0.56);
  ctx.closePath();
  ctx.moveTo(s * 0.62, -s * 0.28);
  ctx.lineTo(s * 0.5, -s * 0.95);
  ctx.lineTo(s * 0.12, -s * 0.56);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(30,18,12,0.7)";
  ctx.beginPath();
  ctx.arc(-s * 0.22, -s * 0.02, s * 0.08, 0, TAU);
  ctx.arc(s * 0.22, -s * 0.02, s * 0.08, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "rgba(30,18,12,0.55)";
  ctx.lineWidth = Math.max(1, s * 0.08);
  ctx.beginPath();
  ctx.moveTo(-s * 0.3, s * 0.22);
  ctx.lineTo(-s * 0.8, s * 0.14);
  ctx.moveTo(s * 0.3, s * 0.22);
  ctx.lineTo(s * 0.8, s * 0.14);
  ctx.stroke();
  ctx.restore();
}

export function iconHen(ctx: Ctx, x: number, y: number, s: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ell(ctx, 0, s * 0.25, s * 0.72, s * 0.55);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(s * 0.52, -s * 0.22, s * 0.34, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-s * 0.6, s * 0.05);
  ctx.lineTo(-s * 1.02, -s * 0.5);
  ctx.lineTo(-s * 0.55, -s * 0.32);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#d0563f";
  ctx.beginPath();
  ctx.arc(s * 0.62, -s * 0.56, s * 0.16, 0, TAU);
  ctx.arc(s * 0.4, -s * 0.6, s * 0.13, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#e8a23f";
  ctx.beginPath();
  ctx.moveTo(s * 0.82, -s * 0.18);
  ctx.lineTo(s * 1.12, -s * 0.06);
  ctx.lineTo(s * 0.82, s * 0.04);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(30,18,12,0.8)";
  ctx.beginPath();
  ctx.arc(s * 0.58, -s * 0.28, s * 0.07, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export function iconClock(ctx: Ctx, x: number, y: number, s: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.4, s * 0.16);
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.78, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.5);
  ctx.lineTo(0, 0);
  ctx.lineTo(s * 0.42, s * 0.2);
  ctx.stroke();
  ctx.restore();
}

export function iconCake(ctx: Ctx, x: number, y: number, s: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  rrect(ctx, -s * 0.85, s * 0.05, s * 1.7, s * 0.72, s * 0.18);
  ctx.fill();
  ctx.fillStyle = "rgba(30,18,12,0.35)";
  rrect(ctx, -s * 0.85, s * 0.05, s * 1.7, s * 0.2, s * 0.1);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.2, s * 0.16);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -s * 0.62);
  ctx.stroke();
  ctx.fillStyle = "#e8c46b";
  ell(ctx, 0, -s * 0.78, s * 0.18, s * 0.3);
  ctx.fill();
  ctx.restore();
}

export function iconPaw(ctx: Ctx, x: number, y: number, s: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ell(ctx, 0, s * 0.36, s * 0.42, s * 0.34);
  ctx.fill();
  for (const [ox, oy] of [
    [-0.64, -0.08],
    [-0.26, -0.46],
    [0.26, -0.46],
    [0.64, -0.08],
  ] as Array<[number, number]>) {
    ctx.beginPath();
    ctx.arc(ox * s, oy * s, s * 0.17, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export function iconWand(ctx: Ctx, x: number, y: number, s: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.5);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.4, s * 0.2);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-s * 0.5, s * 0.7);
  ctx.lineTo(s * 0.3, -s * 0.3);
  ctx.stroke();
  ctx.strokeStyle = "#e8c46b";
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(s * 0.3, -s * 0.45, s * (0.45 + i * 0.14), Math.PI * 1.05, Math.PI * 1.65);
    ctx.stroke();
  }
  ctx.restore();
}

export function iconLasagna(ctx: Ctx, x: number, y: number, s: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  rrect(ctx, -s * 0.8, -s * 0.1, s * 1.6, s * 0.6, s * 0.12);
  ctx.fill();
  ctx.fillStyle = "#d98a5c";
  rrect(ctx, -s * 0.7, -s * 0.38, s * 1.4, s * 0.3, s * 0.1);
  ctx.fill();
  ctx.fillStyle = "#f7e9cf";
  ctx.beginPath();
  ctx.arc(-s * 0.25, -s * 0.4, s * 0.18, 0, TAU);
  ctx.arc(s * 0.2, -s * 0.34, s * 0.14, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export function iconSpeaker(ctx: Ctx, x: number, y: number, s: number, color: string, muted: boolean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-s * 0.7, -s * 0.3);
  ctx.lineTo(-s * 0.25, -s * 0.3);
  ctx.lineTo(s * 0.15, -s * 0.7);
  ctx.lineTo(s * 0.15, s * 0.7);
  ctx.lineTo(-s * 0.25, s * 0.3);
  ctx.lineTo(-s * 0.7, s * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.2, s * 0.14);
  if (muted) {
    ctx.beginPath();
    ctx.moveTo(s * 0.35, -s * 0.4);
    ctx.lineTo(s * 0.85, s * 0.4);
    ctx.moveTo(s * 0.85, -s * 0.4);
    ctx.lineTo(s * 0.35, s * 0.4);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(s * 0.2, 0, s * 0.45, -0.8, 0.8);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(s * 0.2, 0, s * 0.8, -0.7, 0.7);
    ctx.stroke();
  }
  ctx.restore();
}

export function iconHelp(ctx: Ctx, x: number, y: number, s: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.6, s * 0.16);
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.8, 0, TAU);
  ctx.stroke();
  text(ctx, "?", 0, 1, s * 1.55, color, { align: "center", weight: 800 });
  ctx.restore();
}

export function iconDog(ctx: Ctx, x: number, y: number, s: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  const ink = "rgba(38,24,16,0.7)";
  // pendulous ears behind the skull
  ctx.fillStyle = "rgba(58,38,24,0.9)";
  for (const d of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(d * s * 0.3, -s * 0.46);
    ctx.bezierCurveTo(d * s * 0.92, -s * 0.56, d * s * 1.02, s * 0.2, d * s * 0.7, s * 0.62);
    ctx.bezierCurveTo(d * s * 0.44, s * 0.56, d * s * 0.26, s * 0.02, d * s * 0.3, -s * 0.46);
    ctx.closePath();
    ctx.fill();
  }
  // skull, narrowing to a muzzle
  ctx.beginPath();
  ctx.moveTo(-s * 0.58, -s * 0.1);
  ctx.bezierCurveTo(-s * 0.62, -s * 0.62, s * 0.62, -s * 0.62, s * 0.58, -s * 0.1);
  ctx.bezierCurveTo(s * 0.56, s * 0.28, s * 0.34, s * 0.5, 0, s * 0.52);
  ctx.bezierCurveTo(-s * 0.34, s * 0.5, -s * 0.56, s * 0.28, -s * 0.58, -s * 0.1);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  // muzzle + blaze
  ctx.beginPath();
  ctx.moveTo(-s * 0.26, s * 0.1);
  ctx.bezierCurveTo(-s * 0.28, s * 0.46, s * 0.28, s * 0.46, s * 0.26, s * 0.1);
  ctx.bezierCurveTo(s * 0.12, s * 0.02, -s * 0.12, s * 0.02, -s * 0.26, s * 0.1);
  ctx.closePath();
  ctx.fillStyle = "rgba(255,250,240,0.55)";
  ctx.fill();
  // eyes, brow and nose
  ctx.fillStyle = ink;
  for (const d of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(d * s * 0.24, -s * 0.16, s * 0.09, s * 0.11, 0, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = ink;
  ctx.lineWidth = Math.max(1, s * 0.07);
  ctx.lineCap = "round";
  for (const d of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(d * s * 0.36, -s * 0.34);
    ctx.quadraticCurveTo(d * s * 0.22, -s * 0.42, d * s * 0.1, -s * 0.35);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-s * 0.09, s * 0.32);
  ctx.bezierCurveTo(-s * 0.11, s * 0.5, s * 0.11, s * 0.5, s * 0.09, s * 0.32);
  ctx.bezierCurveTo(s * 0.02, s * 0.26, -s * 0.02, s * 0.26, -s * 0.09, s * 0.32);
  ctx.closePath();
  ctx.fillStyle = ink;
  ctx.fill();
  ctx.restore();
}

/** Big birthday wordmark used on the title and ending. */
export function wordmark(ctx: Ctx, cx: number, y: number, line1: string, line2: string, size: number) {
  ctx.save();
  ctx.textAlign = "center";
  const t1 = size;
  const t2 = size * 0.86;
  ctx.font = `700 ${t1}px Fraunces, Georgia, serif`;
  ctx.fillStyle = "rgba(20,12,8,0.45)";
  ctx.fillText(line1, cx + 3, y + 5);
  const g = ctx.createLinearGradient(0, y - t1, 0, y + 6);
  g.addColorStop(0, "#fff3d6");
  g.addColorStop(0.55, "#f4dcae");
  g.addColorStop(1, "#e2b877");
  ctx.fillStyle = g;
  ctx.fillText(line1, cx, y);
  ctx.strokeStyle = "rgba(60,34,20,0.75)";
  ctx.lineWidth = Math.max(1, size * 0.035);
  ctx.strokeText(line1, cx, y);

  ctx.font = `700 ${t2}px Fraunces, Georgia, serif`;
  ctx.fillStyle = "rgba(20,12,8,0.45)";
  ctx.fillText(line2, cx + 3, y + t2 * 1.05 + 5);
  ctx.fillStyle = "#f1cfa2";
  ctx.fillText(line2, cx, y + t2 * 1.05);
  ctx.strokeStyle = "rgba(60,34,20,0.7)";
  ctx.strokeText(line2, cx, y + t2 * 1.05);
  ctx.restore();
}

export function drawCandleSparkle(ctx: Ctx, x: number, y: number, size: number, t: number, i: number) {
  const gl = 0.6 + Math.sin(t * 4 + i) * 0.4;
  ctx.save();
  ctx.globalAlpha = gl * 0.5;
  ctx.fillStyle = "#ffd98a";
  ctx.beginPath();
  ctx.arc(x, y, size, 0, TAU);
  ctx.fill();
  ctx.restore();
  flame(ctx, x, y, size * 2, t, i);
}

export const wrap = wrapText;
export const alpha = rgba;
