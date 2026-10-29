/**
 * Character art.
 *
 * Every creature is built out of smooth, shaded vector paths — tapered tubes
 * for limbs, tails and necks, bezier silhouettes with fur fringes, layered
 * gradients for volume — so nobody is assembled from plain rectangles and
 * stick limbs. All of it animates: gaits, ears, tails, blinks, breathing.
 */
import { type Ctx, TAU, clamp, ell, flame, heart, rgba, shade } from "./paint";

export type Facing = "down" | "up" | "left" | "right";
export type CatKind = "orange" | "tuxedo" | "mackerel" | "piebald" | "brown" | "gray" | "himalayan" | "persian";
export type CarryItem = "lasagna" | "wand" | null;

type P = [number, number];

const INK = "rgba(56,38,28,0.48)";
const SKIN = "#eec19a";

/* ------------------------------------------------------------------ */
/* Shared path helpers                                                 */
/* ------------------------------------------------------------------ */

/** Sample a Catmull-Rom spline through the given points. */
function catmull(pts: P[], steps: number): P[] {
  if (pts.length < 2) return pts.slice();
  const p: P[] = [pts[0], ...pts, pts[pts.length - 1]];
  const out: P[] = [];
  for (let i = 1; i < p.length - 2; i++) {
    const [x0, y0] = p[i - 1];
    const [x1, y1] = p[i];
    const [x2, y2] = p[i + 1];
    const [x3, y3] = p[i + 2];
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push([
        0.5 * (2 * x1 + (-x0 + x2) * t + (2 * x0 - 5 * x1 + 4 * x2 - x3) * t2 + (-x0 + 3 * x1 - 3 * x2 + x3) * t3),
        0.5 * (2 * y1 + (-y0 + y2) * t + (2 * y0 - 5 * y1 + 4 * y2 - y3) * t2 + (-y0 + 3 * y1 - 3 * y2 + y3) * t3),
      ]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

function radiusAt(radii: number[], u: number) {
  if (radii.length === 1) return radii[0];
  const f = clamp(u, 0, 1) * (radii.length - 1);
  const i = Math.min(radii.length - 2, Math.floor(f));
  const k = f - i;
  return radii[i] + (radii[i + 1] - radii[i]) * k;
}

/**
 * Smooth tapered tube along a curve — the building block for legs, necks,
 * tails and feathers. The outline is a continuous curve, never a stroke with
 * a hard round cap, so the silhouette stays organic at any scale.
 */
function tube(ctx: Ctx, pts: P[], radii: number[], steps = 8, capEnd = true) {
  const sp = catmull(pts, steps);
  const n = sp.length;
  const L: P[] = [];
  const R: P[] = [];
  let a0 = 0;
  let a1 = 0;
  for (let i = 0; i < n; i++) {
    const a = sp[Math.max(0, i - 1)];
    const b = sp[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0];
    let dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    const r = radiusAt(radii, i / (n - 1));
    L.push([sp[i][0] - dy * r, sp[i][1] + dx * r]);
    R.push([sp[i][0] + dy * r, sp[i][1] - dx * r]);
    const ang = Math.atan2(dy, dx);
    if (i === 0) a0 = ang;
    if (i === n - 1) a1 = ang;
  }
  ctx.beginPath();
  ctx.moveTo(L[0][0], L[0][1]);
  for (let i = 1; i < n; i++) ctx.lineTo(L[i][0], L[i][1]);
  if (capEnd) ctx.arc(sp[n - 1][0], sp[n - 1][1], radiusAt(radii, 1), a1 + Math.PI / 2, a1 - Math.PI / 2, true);
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
  ctx.arc(sp[0][0], sp[0][1], radiusAt(radii, 0), a0 - Math.PI / 2, a0 + Math.PI / 2, true);
  ctx.closePath();
}

/** A single feather, lock of hair or wisp: wide at the root, pointed at the tip. */
function strand(ctx: Ctx, pts: P[], w: number, tip = 1) {
  tube(ctx, pts, [w, w * 0.94, w * 0.62, tip], 7);
}

function paint(ctx: Ctx, fill: string | CanvasGradient, stroke: string | null = INK, lw = 0.9) {
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.stroke();
  }
}

/** Soft contact shadow that fades out instead of a flat dark ellipse. */
function contact(ctx: Ctx, x: number, y: number, rx: number, ry: number, alpha = 0.3) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, rx);
  g.addColorStop(0, `rgba(38,28,20,${alpha})`);
  g.addColorStop(0.62, `rgba(38,28,20,${alpha * 0.55})`);
  g.addColorStop(1, "rgba(38,28,20,0)");
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Vertical gradient helper. */
function vgrad(ctx: Ctx, y0: number, y1: number, top: string, bottom: string) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  return g;
}

/** Radial light blob used for shading volume on coats and faces. */
function glow(ctx: Ctx, x: number, y: number, r: number, inner: string, outer: string) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  return g;
}

/* ------------------------------------------------------------------ */
/* Kari                                                                */
/* ------------------------------------------------------------------ */

export interface KariOpts {
  x: number;
  y: number;
  facing: Facing;
  phase: number;
  moving: boolean;
  t: number;
  carrying?: CarryItem;
  wave?: boolean;
  blink?: boolean;
  happy?: boolean;
  scale?: number;
}

export function drawKari(ctx: Ctx, o: KariOpts) {
  const s = o.scale ?? 1;
  const side = o.facing === "left" || o.facing === "right";
  const back = o.facing === "up";
  const dirX = o.facing === "left" ? -1 : 1;
  const step = o.moving ? Math.sin(o.phase) : 0;
  const bob = o.moving ? Math.abs(step) * 1.9 : Math.sin(o.t * 1.7) * 0.8;
  const swingA = o.moving ? step * 8 : Math.sin(o.t * 1.4) * 1.3;
  const swingB = -swingA;

  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(s, s);
  contact(ctx, 0, -1, 26, 9, 0.3);

  // ---- legs -------------------------------------------------------
  for (const [lx, swing] of [
    [-4.5, swingB],
    [4.5, swingA],
  ] as Array<[number, number]>) {
    ctx.save();
    ctx.translate(lx, -30 - bob);
    ctx.rotate((swing * Math.PI) / 180);
    tube(
      ctx,
      [
        [0, 0],
        [0.5, 8],
        [-0.4, 17],
        [0, 24],
      ],
      [6.6, 5.4, 4.6, 4.4],
      5,
    );
    paint(ctx, vgrad(ctx, 0, 24, "#55708d", "#465a75"), "rgba(48,60,78,0.4)", 0.8);
    // rolled cuff + boot
    ctx.beginPath();
    ctx.moveTo(-5.4, 15.6);
    ctx.bezierCurveTo(-5.9, 18.4, -3.2, 20.2, 0, 20.3);
    ctx.bezierCurveTo(3.2, 20.2, 5.9, 18.4, 5.4, 15.6);
    ctx.closePath();
    paint(ctx, "#4a5f7c", null);
    ctx.beginPath();
    ctx.moveTo(-5.8, 20.6);
    ctx.bezierCurveTo(-6.8, 24.4, -4.6, 27.6, -0.6, 28);
    ctx.bezierCurveTo(3, 28.3, 6.2, 26.4, 6.2, 23.4);
    ctx.bezierCurveTo(6.2, 21.4, 5.4, 20.4, 4.4, 20.2);
    ctx.closePath();
    paint(ctx, vgrad(ctx, 20, 28, "#7a5038", "#5c3a26"), "rgba(60,36,22,0.45)", 0.8);
    ctx.beginPath();
    ctx.moveTo(-3.4, 26.2);
    ctx.bezierCurveTo(-2, 26.9, 1.6, 26.9, 3.2, 26);
    ctx.strokeStyle = "rgba(255,236,214,0.22)";
    ctx.lineWidth = 1.1;
    ctx.lineCap = "round";
    ctx.stroke();
    ctx.restore();
  }

  // ---- torso ------------------------------------------------------
  ctx.save();
  ctx.translate(0, -bob);
  const lean = o.moving ? Math.sin(o.phase * 2) * 0.6 : 0;

  // blouse: soft, waisted silhouette
  ctx.beginPath();
  ctx.moveTo(-11.2, -56);
  ctx.bezierCurveTo(-13.4, -48, -12.4, -38, -10.6, -32);
  ctx.bezierCurveTo(-7.4, -27.4, -2.4, -25.6, 0, -25.6);
  ctx.bezierCurveTo(2.6, -25.6, 7.6, -27.4, 10.8, -32);
  ctx.bezierCurveTo(12.6, -38, 13.4, -48, 11.2, -56);
  ctx.bezierCurveTo(7.6, -58.6, -7.6, -58.6, -11.2, -56);
  ctx.closePath();
  paint(ctx, vgrad(ctx, -58, -26, "#faeed6", "#e8d3ae"), "rgba(120,92,62,0.3)", 0.9);
  // blouse folds
  ctx.strokeStyle = "rgba(160,126,92,0.24)";
  ctx.lineWidth = 0.9;
  for (const fx of [-4.6, 0.4, 5]) {
    ctx.beginPath();
    ctx.moveTo(fx, -50);
    ctx.quadraticCurveTo(fx + 0.8, -40, fx - 0.4, -31);
    ctx.stroke();
  }
  // jeans waistband, curved not rectangular
  ctx.beginPath();
  ctx.moveTo(-10.7, -31.4);
  ctx.bezierCurveTo(-6.2, -29.8, 6.2, -29.8, 10.7, -31.4);
  ctx.bezierCurveTo(11.2, -28.4, 10.8, -26.6, 10.2, -25.6);
  ctx.bezierCurveTo(4.4, -24.2, -4.4, -24.2, -10.2, -25.6);
  ctx.bezierCurveTo(-10.8, -26.6, -11.2, -28.4, -10.7, -31.4);
  ctx.closePath();
  paint(ctx, "#4a5f7c", "rgba(48,60,78,0.45)", 0.8);

  // cardigan: two open panels with knit texture
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * 11.4 + lean * dir, -57.4);
    ctx.bezierCurveTo(dir * 16.6, -48, dir * 15.6, -35, dir * 13.4, -27.2);
    ctx.bezierCurveTo(dir * 10.6, -26, dir * 8.4, -25.4, dir * 6.2, -25.2);
    ctx.bezierCurveTo(dir * 8.4, -34, dir * 7.8, -46, dir * 5.6, -56.6);
    ctx.closePath();
    paint(ctx, vgrad(ctx, -58, -26, "#d67f5f", "#a9533a"), "rgba(96,46,32,0.35)", 0.9);
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = "rgba(255,220,196,0.2)";
    ctx.lineWidth = 0.9;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(dir * 5, -54 + i * 5.4);
      ctx.quadraticCurveTo(dir * 11, -55 + i * 5.4, dir * 16, -53 + i * 5.4);
      ctx.stroke();
    }
    ctx.restore();
    // ribbed front edge
    ctx.beginPath();
    ctx.moveTo(dir * 6.2, -25.2);
    ctx.bezierCurveTo(dir * 8.4, -34, dir * 7.8, -46, dir * 5.6, -56.6);
    ctx.strokeStyle = "rgba(255,226,204,0.35)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // necklace
  ctx.strokeStyle = "rgba(226,186,96,0.9)";
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(0, -56.4, 5.2, 0.42, Math.PI - 0.42);
  ctx.stroke();
  ctx.fillStyle = "#f2cd72";
  ell(ctx, 0, -50.6, 1.6, 1.7);
  ctx.fill();

  // ---- arms -------------------------------------------------------
  const carry = o.carrying ?? null;
  ctx.save();
  ctx.translate(-11.4, -54.6);
  ctx.rotate(((o.wave ? -150 : swingB * 1.2) * Math.PI) / 180);
  drawArm(ctx, false);
  ctx.restore();

  ctx.save();
  ctx.translate(11.4, -54.6);
  const raise = o.wave ? -152 + Math.sin(o.t * 9) * 15 : swingA * 1.2;
  ctx.rotate((raise * Math.PI) / 180);
  drawArm(ctx, !!o.wave);
  ctx.restore();

  if (carry === "lasagna") drawLasagna(ctx, 16, -37, 1);
  if (carry === "wand") drawWand(ctx, 20, -30, o.t);

  // ---- head -------------------------------------------------------
  const headY = -71 - bob;
  ctx.save();
  ctx.translate(0, headY);
  ctx.rotate(o.moving ? Math.sin(o.phase) * 0.035 : Math.sin(o.t * 1.2) * 0.03);

  if (side) {
    drawKariSideHead(ctx, dirX, o);
  } else if (back) {
    drawKariBackHead(ctx);
  } else {
    drawKariFrontHead(ctx, o);
  }
  ctx.restore();

  ctx.restore(); // torso
  ctx.restore(); // root
}

function drawKariFrontHead(ctx: Ctx, o: KariOpts) {
  const hair = "#c8a05c";
  const hairLight = "#dcb673";
  const hairDark = "#a67f3f";

  // neck
  ctx.beginPath();
  ctx.moveTo(-5.4, 7.4);
  ctx.bezierCurveTo(-5, 12, 5, 12, 5.4, 7.4);
  ctx.closePath();
  paint(ctx, SKIN, null);

  // hair mass behind the face
  ctx.beginPath();
  ctx.moveTo(-11.6, -6.2);
  ctx.bezierCurveTo(-13.6, 2, -12, 10, -8, 12.2);
  ctx.bezierCurveTo(-4, 14, 4, 14, 8, 12.2);
  ctx.bezierCurveTo(12.4, 10, 13.8, 1.6, 11.8, -6.4);
  ctx.bezierCurveTo(9.6, -13.6, -9.4, -13.6, -11.6, -6.2);
  ctx.closePath();
  paint(ctx, vgrad(ctx, -13, 13, hairLight, hairDark), "rgba(120,86,40,0.35)", 0.8);

  // face
  ctx.beginPath();
  ctx.moveTo(-9.4, -3.4);
  ctx.bezierCurveTo(-10.2, 2.6, -7.2, 9.4, 0, 10);
  ctx.bezierCurveTo(7.2, 9.4, 10.2, 2.6, 9.4, -3.4);
  ctx.bezierCurveTo(8.8, -10, -8.8, -10, -9.4, -3.4);
  ctx.closePath();
  paint(ctx, glow(ctx, -1, -1, 15, "#f6d0a8", SKIN), "rgba(160,104,66,0.28)", 0.8);
  // cheeks
  ctx.fillStyle = "rgba(216,122,98,0.2)";
  ell(ctx, -6.2, 4.4, 2.8, 1.7);
  ctx.fill();
  ell(ctx, 6.4, 4.4, 2.8, 1.7);
  ctx.fill();

  // side-swept fringe
  ctx.beginPath();
  ctx.moveTo(-11.6, -2.6);
  ctx.bezierCurveTo(-11.6, -10.6, -4, -13.4, 1.4, -11.8);
  ctx.bezierCurveTo(7.6, -10, 11.8, -6, 11.8, -1.4);
  ctx.bezierCurveTo(8.4, -5.2, 4.4, -6.6, 1.2, -5.2);
  ctx.bezierCurveTo(-2.4, -3.6, -6.4, -1.6, -11.6, -2.6);
  ctx.closePath();
  paint(ctx, vgrad(ctx, -13, -2, hairLight, hair), "rgba(120,86,40,0.3)", 0.8);
  ctx.strokeStyle = "rgba(255,230,180,0.3)";
  ctx.lineWidth = 0.9;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-6 + i * 4.2, -11.2);
    ctx.quadraticCurveTo(-1 + i * 4.2, -9.4, 3 + i * 4.2, -5.6);
    ctx.stroke();
  }

  // eyes
  for (const ex of [-4.1, 4.1]) {
    if (o.blink) {
      ctx.strokeStyle = "#4a3527";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(ex - 2.4, 1);
      ctx.quadraticCurveTo(ex, 2.8, ex + 2.4, 1);
      ctx.stroke();
    } else if (o.happy) {
      ctx.strokeStyle = "#4a3527";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(ex, 2.2, 2.5, Math.PI * 1.14, Math.PI * 1.86);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(ex, 1.2, 1.7, 2.2, 0, 0, TAU);
      paint(ctx, "#463024", null);
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      ctx.beginPath();
      ctx.arc(ex + 0.5, 0.4, 0.6, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "rgba(70,48,34,0.35)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.ellipse(ex, 1.2, 1.9, 2.4, 0, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
    }
  }
  // brows
  ctx.strokeStyle = hairDark;
  ctx.lineWidth = 1;
  for (const ex of [-4.1, 4.1]) {
    ctx.beginPath();
    ctx.moveTo(ex - 2, -2.4);
    ctx.quadraticCurveTo(ex, -3.5, ex + 2.2, -2.6);
    ctx.stroke();
  }

  // nose + smile
  ctx.strokeStyle = "rgba(158,96,68,0.65)";
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(0.2, 3.4);
  ctx.quadraticCurveTo(0.6, 4.6, 0.2, 5.2);
  ctx.stroke();
  ctx.strokeStyle = "#ab5741";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-2.8, 5.6);
  ctx.quadraticCurveTo(-1.2, 7.6, 0.2, 7.5);
  ctx.quadraticCurveTo(1.6, 7.6, 3, 5.6);
  ctx.stroke();

  // earrings
  ctx.fillStyle = "#e8c46b";
  for (const ex of [-10.4, 10.4]) {
    ctx.beginPath();
    ctx.arc(ex, 4.6, 1.1, 0, TAU);
    ctx.fill();
  }

  // bun
  ctx.beginPath();
  ctx.moveTo(-6.4, -12.2);
  ctx.bezierCurveTo(-7.6, -19.6, 4.6, -21, 4.6, -14.4);
  ctx.bezierCurveTo(4.6, -11.6, -5.4, -10.4, -6.4, -12.2);
  ctx.closePath();
  paint(ctx, vgrad(ctx, -21, -11, hairLight, hairDark), "rgba(120,86,40,0.4)", 0.8);
  ctx.strokeStyle = "rgba(150,110,52,0.5)";
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(-1, -15.4, 4.4, 0.4, 2.7);
  ctx.stroke();
}

function drawKariBackHead(ctx: Ctx) {
  const hair = "#c8a05c";
  ctx.beginPath();
  ctx.moveTo(-11.8, -4.6);
  ctx.bezierCurveTo(-13.6, 4, -9.6, 11.4, 0, 11.8);
  ctx.bezierCurveTo(9.6, 11.4, 13.6, 4, 11.8, -4.6);
  ctx.bezierCurveTo(10, -12.8, -10, -12.8, -11.8, -4.6);
  ctx.closePath();
  paint(ctx, vgrad(ctx, -13, 12, "#d6b06b", hair), "rgba(120,86,40,0.35)", 0.8);
  ctx.strokeStyle = "rgba(150,110,52,0.35)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(-8 + i * 4, -8.4);
    ctx.quadraticCurveTo(-7.4 + i * 4, 2, -8.6 + i * 4, 10.4);
    ctx.stroke();
  }
  // bun
  ctx.beginPath();
  ctx.moveTo(-6.6, -10.6);
  ctx.bezierCurveTo(-8.6, -20, 5.6, -21.4, 5, -12.6);
  ctx.bezierCurveTo(4.6, -9.6, -5.6, -8.8, -6.6, -10.6);
  ctx.closePath();
  paint(ctx, vgrad(ctx, -21, -10, "#dcb673", "#a67f3f"), "rgba(120,86,40,0.4)", 0.8);
  // cardigan collar
  ctx.beginPath();
  ctx.moveTo(-9.2, 8.4);
  ctx.bezierCurveTo(-4.4, 6.8, 4.4, 6.8, 9.2, 8.4);
  ctx.bezierCurveTo(8.8, 12.4, 4.6, 13.6, 0, 13.6);
  ctx.bezierCurveTo(-4.6, 13.6, -8.8, 12.4, -9.2, 8.4);
  ctx.closePath();
  paint(ctx, "#c06a4c", "rgba(96,46,32,0.4)", 0.8);
}

/** Clean right-facing profile, mirrored with scale(-1, 1) for left. */
function drawKariSideHead(ctx: Ctx, dirX: number, o: KariOpts) {
  const hair = "#c8a05c";
  const hairLight = "#dcb673";
  const hairDark = "#a67f3f";
  ctx.save();
  ctx.scale(dirX, 1);

  // neck
  ctx.beginPath();
  ctx.moveTo(-4.4, 5.4);
  ctx.bezierCurveTo(-3, 11.4, 6.4, 11.8, 7.4, 6.4);
  ctx.closePath();
  paint(ctx, SKIN, null);

  // bun behind the crown
  ctx.beginPath();
  ctx.moveTo(-6.6, -9.4);
  ctx.bezierCurveTo(-10.6, -17.8, 0.6, -20.6, 2.4, -13.4);
  ctx.bezierCurveTo(3.4, -9.6, -5.2, -7.2, -6.6, -9.4);
  ctx.closePath();
  paint(ctx, vgrad(ctx, -21, -8, hairLight, hairDark), "rgba(120,86,40,0.4)", 0.8);

  // hair mass
  ctx.beginPath();
  ctx.moveTo(-10.4, -4.2);
  ctx.bezierCurveTo(-12.6, 3.4, -8.4, 10.6, 0.6, 11);
  ctx.bezierCurveTo(9, 11, 12.6, 4.4, 11.4, -3.6);
  ctx.bezierCurveTo(10.2, -11.4, -8.4, -11.4, -10.4, -4.2);
  ctx.closePath();
  paint(ctx, vgrad(ctx, -12, 11, hair, "#b08a48"), "rgba(120,86,40,0.3)", 0.8);

  // face in profile: forehead, nose, lips, chin
  ctx.beginPath();
  ctx.moveTo(-1.6, -10);
  ctx.bezierCurveTo(5, -10.6, 8.6, -5.4, 8.8, 0);
  ctx.bezierCurveTo(8.9, 2.6, 10.4, 3.6, 11.2, 4.2);
  ctx.bezierCurveTo(10.4, 5.4, 9.2, 5.6, 8.6, 6);
  ctx.bezierCurveTo(8.6, 8.2, 7.2, 9.8, 5, 10);
  ctx.bezierCurveTo(1.6, 10.2, -0.6, 6.6, -0.8, 2.4);
  ctx.bezierCurveTo(-1.2, -2, -2.4, -6.4, -1.6, -10);
  ctx.closePath();
  paint(ctx, glow(ctx, 5, 1, 12, "#f7d3ab", SKIN), "rgba(160,104,66,0.25)", 0.8);
  // cheek shading
  ctx.fillStyle = "rgba(196,140,100,0.2)";
  ell(ctx, 3.4, 6.6, 4.4, 2.4);
  ctx.fill();

  // fringe sweeping from the part
  ctx.beginPath();
  ctx.moveTo(-11, -3.4);
  ctx.bezierCurveTo(-11.6, -11.6, -3.4, -13.8, 2.6, -11.6);
  ctx.bezierCurveTo(8, -9.6, 11, -5.6, 10.6, -1);
  ctx.bezierCurveTo(7.6, -5.4, 4, -6.8, 0.6, -5.6);
  ctx.bezierCurveTo(-3.4, -4.2, -6.8, -2.4, -11, -3.4);
  ctx.closePath();
  paint(ctx, vgrad(ctx, -14, -1, hairLight, hair), "rgba(120,86,40,0.3)", 0.8);
  // long lock in front of the ear
  ctx.beginPath();
  ctx.moveTo(9.4, -5);
  ctx.bezierCurveTo(11.4, 0, 11, 6, 9.6, 9);
  ctx.bezierCurveTo(8.4, 6, 8.4, 0.6, 7, -4.4);
  ctx.closePath();
  paint(ctx, hairLight, null);

  // ear
  ctx.beginPath();
  ctx.moveTo(-4.6, 0.2);
  ctx.bezierCurveTo(-6.2, 1.8, -5.6, 5, -4.2, 5.6);
  ctx.bezierCurveTo(-2.8, 5, -2.4, 2, -3.4, 0.2);
  ctx.closePath();
  paint(ctx, SKIN, "rgba(160,104,66,0.25)", 0.8);
  ctx.fillStyle = "#e8c46b";
  ctx.beginPath();
  ctx.arc(-4.4, 6.8, 1.2, 0, TAU);
  ctx.fill();

  // eye
  const ex = 5.6;
  const ey = 0.6;
  if (o.blink) {
    ctx.strokeStyle = "#4a3527";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(ex - 2.3, ey);
    ctx.quadraticCurveTo(ex, ey + 1.8, ex + 2.3, ey);
    ctx.stroke();
  } else if (o.happy) {
    ctx.strokeStyle = "#4a3527";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ex, ey + 1.4, 2.4, Math.PI * 1.14, Math.PI * 1.86);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.ellipse(ex, ey, 1.6, 2.1, 0.06, 0, TAU);
    paint(ctx, "#463024", null);
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.beginPath();
    ctx.arc(ex + 0.5, ey - 0.8, 0.55, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "rgba(70,48,34,0.32)";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 1.8, 2.3, 0.06, Math.PI * 1.02, Math.PI * 1.98);
    ctx.stroke();
  }
  ctx.strokeStyle = hairDark;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(ex - 2.2, ey - 2.8);
  ctx.quadraticCurveTo(ex - 0.4, ey - 3.8, ex + 2, ey - 3);
  ctx.stroke();

  // blush + lips
  ctx.fillStyle = "rgba(216,122,98,0.22)";
  ell(ctx, 7.2, 4.4, 2.4, 1.5);
  ctx.fill();
  ctx.strokeStyle = "#ab5741";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(8.4, 6);
  ctx.quadraticCurveTo(9.4, 7.2, 10.4, 6.4);
  ctx.stroke();

  // flyaway strands
  ctx.strokeStyle = hairDark;
  ctx.lineWidth = 0.9;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-8 + i * 3, -10.6);
    ctx.quadraticCurveTo(-10.4 + i * 3, -15, -6 + i * 3, -16.6);
    ctx.stroke();
  }
  ctx.restore();
}

function drawArm(ctx: Ctx, waving: boolean) {
  tube(
    ctx,
    [
      [0, 0],
      [0.4, 6],
      [0, 12],
    ],
    [3.8, 3.4, 3.1],
    5,
  );
  paint(ctx, vgrad(ctx, 0, 12, "#c86e4e", "#a9533a"), "rgba(96,46,32,0.32)", 0.8);
  ctx.beginPath();
  ctx.moveTo(-2.8, 10.4);
  ctx.bezierCurveTo(-3.2, 12.6, -1.8, 13.8, 0, 13.8);
  ctx.bezierCurveTo(1.8, 13.8, 3.2, 12.6, 2.8, 10.4);
  ctx.closePath();
  paint(ctx, "#b25a3f", null);
  ctx.beginPath();
  ctx.moveTo(-4.2, 15.4);
  ctx.bezierCurveTo(-4.6, 18.4, -2.6, 20, 0.2, 20);
  ctx.bezierCurveTo(3, 20, 4.6, 18.4, 4.3, 15.4);
  ctx.bezierCurveTo(2, 14.4, -2, 14.4, -4.2, 15.4);
  ctx.closePath();
  paint(ctx, glow(ctx, -1, 16.4, 7, "#f4cca4", SKIN), "rgba(160,104,66,0.28)", 0.8);
  if (waving) {
    ctx.strokeStyle = "rgba(200,146,104,0.5)";
    ctx.lineWidth = 0.8;
    for (const fx of [-1.6, 0.4, 2.4]) {
      ctx.beginPath();
      ctx.moveTo(fx, 16.4);
      ctx.quadraticCurveTo(fx + 0.6, 18, fx + 0.2, 18.8);
      ctx.stroke();
    }
  }
}

export function drawLasagna(ctx: Ctx, x: number, y: number, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  // dish
  ctx.beginPath();
  ctx.moveTo(-9.4, -3.2);
  ctx.bezierCurveTo(-9.8, 2.4, -6, 4.6, 0, 4.6);
  ctx.bezierCurveTo(6, 4.6, 9.8, 2.4, 9.4, -3.2);
  ctx.closePath();
  paint(ctx, vgrad(ctx, -4, 5, "#e3d5bd", "#c1ad90"), "rgba(90,66,44,0.35)", 0.8);
  // pasta layers
  ctx.beginPath();
  ctx.moveTo(-8.6, -3.4);
  ctx.bezierCurveTo(-8.8, -6.6, -4.4, -6.4, -2.2, -8.2);
  ctx.bezierCurveTo(0.4, -10.2, 5.4, -9.4, 8.2, -6.4);
  ctx.bezierCurveTo(9, -4.8, 9.4, -3.2, 8.6, -2.6);
  ctx.bezierCurveTo(3.4, -1.4, -4, -1.8, -8.6, -3.4);
  ctx.closePath();
  paint(ctx, vgrad(ctx, -10, -2, "#d4784f", "#b25737"), "rgba(96,50,32,0.32)", 0.7);
  ctx.beginPath();
  ctx.moveTo(-8.2, -6.2);
  ctx.bezierCurveTo(-6.4, -9.6, -1.6, -10.4, 2.4, -9.4);
  ctx.bezierCurveTo(5.4, -8.6, 7.8, -7.4, 8.2, -6.4);
  ctx.bezierCurveTo(3, -5, -3.8, -5.2, -8.2, -6.2);
  ctx.closePath();
  paint(ctx, "#f6dfa6", null);
  // béchamel blobs
  ctx.fillStyle = "#fdf7e4";
  ctx.beginPath();
  ctx.ellipse(-3.4, -8.4, 2.6, 1.9, -0.2, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(2.6, -8.6, 2.3, 1.7, 0.2, 0, TAU);
  ctx.fill();
  // steam
  ctx.strokeStyle = "rgba(255,255,255,0.34)";
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.moveTo(-2 + i * 4.4, -10.4);
    ctx.quadraticCurveTo(-4 + i * 4.4, -13.4, -1.4 + i * 4.4, -16);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawWand(ctx: Ctx, x: number, y: number, t: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.35 + Math.sin(t * 2.4) * 0.12);
  ctx.beginPath();
  ctx.moveTo(-1.1, 7);
  ctx.bezierCurveTo(2, -1, 1.4, -9, -0.4, -17);
  ctx.bezierCurveTo(2.2, -9, 3.4, -1, 1.3, 7);
  ctx.closePath();
  paint(ctx, "#9d7447", "rgba(80,58,34,0.3)", 0.6);
  const cols = ["#e08a3c", "#f2e6cd", "#6a7f8f", "#c4694a"];
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i - 2) * 0.44 + Math.sin(t * 5 + i) * 0.12;
    ctx.save();
    ctx.translate(0, -17);
    ctx.rotate(a + Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, 1.6);
    ctx.bezierCurveTo(-2.8, -1.4, -2.2, -6.4, 0, -8.6);
    ctx.bezierCurveTo(2.2, -6.4, 2.8, -1.4, 0, 1.6);
    ctx.closePath();
    paint(ctx, cols[i % cols.length], "rgba(70,50,36,0.25)", 0.5);
    ctx.restore();
  }
  ctx.fillStyle = "#c8a45c";
  ctx.beginPath();
  ctx.arc(0, -16.4, 2, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Eric                                                                */
/* ------------------------------------------------------------------ */

export interface EricOpts {
  x: number;
  y: number;
  t: number;
  facing?: "down" | "left" | "right";
  moving?: boolean;
  phase?: number;
  wave?: boolean;
  talk?: boolean;
  apron?: boolean;
  scale?: number;
}

export function drawEric(ctx: Ctx, o: EricOpts) {
  const s = o.scale ?? 1;
  const t = o.t;
  const step = o.moving ? Math.sin(o.phase ?? 0) : 0;
  const bob = o.moving ? Math.abs(step) * 2 : Math.sin(t * 1.3) * 1;
  const sway = o.moving ? step * 1.2 : Math.sin(t * 1.1) * 0.8;

  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(s, s);
  contact(ctx, 0, -1, 28, 9, 0.28);

  for (const [i, sw] of [step, -step].entries()) {
    ctx.save();
    ctx.translate(i === 0 ? -5.5 : 5.5, -40 - bob);
    ctx.rotate((sw * 7 * Math.PI) / 180);
    tube(
      ctx,
      [
        [0, 0],
        [0.4, 12],
        [-0.3, 24],
        [0, 33],
      ],
      [7, 5.8, 4.9, 4.6],
      5,
    );
    paint(ctx, vgrad(ctx, 0, 33, "#4c5766", "#3d4753"), "rgba(44,50,58,0.4)", 0.8);
    ctx.beginPath();
    ctx.moveTo(-5.4, 28.4);
    ctx.bezierCurveTo(-6.4, 33.4, -3.6, 36.4, 0.2, 36.6);
    ctx.bezierCurveTo(4.2, 36.4, 6.4, 33.6, 5.6, 29);
    ctx.bezierCurveTo(3, 27.4, -3, 27.4, -5.4, 28.4);
    ctx.closePath();
    paint(ctx, vgrad(ctx, 28, 37, "#46403a", "#2f2b26"), "rgba(40,34,28,0.4)", 0.8);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(0, -bob);
  ctx.rotate(sway * 0.01);

  // shirt: broad shoulders tapering to the waist
  ctx.beginPath();
  ctx.moveTo(-13.6, -64.4);
  ctx.bezierCurveTo(-16.4, -54, -15, -42, -11.4, -34.4);
  ctx.bezierCurveTo(-6.4, -30.6, 6.4, -30.6, 11.4, -34.4);
  ctx.bezierCurveTo(15, -42, 16.4, -54, 13.6, -64.4);
  ctx.bezierCurveTo(8, -68.4, -8, -68.4, -13.6, -64.4);
  ctx.closePath();
  paint(ctx, vgrad(ctx, -68, -31, "#77855c", "#4f5b3a"), "rgba(52,62,40,0.4)", 0.9);

  if (o.apron !== false) {
    // apron bib + skirt
    ctx.beginPath();
    ctx.moveTo(-7.6, -62.4);
    ctx.bezierCurveTo(-1.4, -63.6, 1.4, -63.6, 7.6, -62.4);
    ctx.bezierCurveTo(9.4, -50, 10.4, -42, 11.6, -35.4);
    ctx.bezierCurveTo(4.6, -31.4, -4.6, -31.4, -11.6, -35.4);
    ctx.bezierCurveTo(-10.4, -42, -9.4, -50, -7.6, -62.4);
    ctx.closePath();
    paint(ctx, vgrad(ctx, -63, -31, "#f7eed8", "#e4d5b6"), "rgba(130,104,72,0.32)", 0.8);
    // flour handprint
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.beginPath();
    ctx.ellipse(-3.4, -48, 3.4, 4.6, 0.12, 0, TAU);
    ctx.fill();
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(-5.4 + i * 1.6, -52.4 - i * 1.2, 0.9, 1.6, 0.3, 0, TAU);
      ctx.fill();
    }
    // pocket
    ctx.beginPath();
    ctx.moveTo(-6.2, -43);
    ctx.bezierCurveTo(-2.4, -44, 2.4, -44, 6.2, -43);
    ctx.bezierCurveTo(6.6, -39.4, 6.2, -37.4, 5.8, -36.6);
    ctx.bezierCurveTo(2, -35.6, -2, -35.6, -5.8, -36.6);
    ctx.bezierCurveTo(-6.2, -37.4, -6.6, -39.4, -6.2, -43);
    ctx.closePath();
    paint(ctx, "rgba(150,120,90,0.16)", "rgba(150,120,90,0.3)", 0.7);
    // apron strings
    ctx.strokeStyle = "rgba(226,210,182,0.85)";
    ctx.lineWidth = 1.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-7.2, -62.8);
    ctx.quadraticCurveTo(-9.4, -70, -12, -74);
    ctx.moveTo(7.2, -62.8);
    ctx.quadraticCurveTo(9.4, -70, 12, -74);
    ctx.stroke();
  }

  // arms
  const arms: Array<[number, number]> = [
    [-14.4, o.wave ? -4 : -step * 8],
    [14.4, o.wave ? -148 : step * 8],
  ];
  for (const [ax, ang] of arms) {
    ctx.save();
    ctx.translate(ax, -62);
    ctx.rotate((ang * Math.PI) / 180);
    tube(
      ctx,
      [
        [0, 0],
        [1.2, 12],
        [0.4, 23],
      ],
      [4.6, 3.9, 3.6],
      5,
    );
    paint(ctx, vgrad(ctx, 0, 23, "#6b7950", "#4f5b3a"), "rgba(52,62,40,0.35)", 0.8);
    ctx.beginPath();
    ctx.moveTo(-3.6, 23.4);
    ctx.bezierCurveTo(-4.2, 27.6, -2.2, 30, 0.2, 30);
    ctx.bezierCurveTo(2.8, 30, 4.6, 27.6, 4, 23.4);
    ctx.bezierCurveTo(1.6, 22.4, -1.4, 22.4, -3.6, 23.4);
    ctx.closePath();
    paint(ctx, glow(ctx, -1, 25, 7, "#f4cca4", SKIN), "rgba(160,104,66,0.28)", 0.8);
    ctx.restore();
  }

  // head
  const headY = -84;
  ctx.save();
  ctx.translate(0, headY);
  ctx.rotate(Math.sin(t * 1.1) * 0.02);

  // neck
  ctx.beginPath();
  ctx.moveTo(-5.4, 6);
  ctx.bezierCurveTo(-4.6, 12.4, 4.6, 12.4, 5.4, 6);
  ctx.closePath();
  paint(ctx, SKIN, null);
  // hair back
  ctx.beginPath();
  ctx.moveTo(-12.6, -2);
  ctx.bezierCurveTo(-14.6, 6, -10, 13, 0, 13.4);
  ctx.bezierCurveTo(10, 13, 14.6, 6, 12.6, -2);
  ctx.bezierCurveTo(11, -11, -11, -11, -12.6, -2);
  ctx.closePath();
  paint(ctx, vgrad(ctx, -11, 13, "#6b4830", "#4a2f1f"), "rgba(70,42,26,0.35)", 0.8);
  // face
  ctx.beginPath();
  ctx.moveTo(-10.4, -2.6);
  ctx.bezierCurveTo(-11.4, 3.6, -8, 10.4, 0, 11);
  ctx.bezierCurveTo(8, 10.4, 11.4, 3.6, 10.4, -2.6);
  ctx.bezierCurveTo(9.6, -9.6, -9.6, -9.6, -10.4, -2.6);
  ctx.closePath();
  paint(ctx, glow(ctx, -1, 0, 16, "#f6d0a8", SKIN), "rgba(160,104,66,0.25)", 0.8);
  ctx.fillStyle = "rgba(196,146,104,0.22)";
  ctx.beginPath();
  ctx.ellipse(0, 7.4, 8.2, 4.2, 0, 0, Math.PI);
  ctx.fill();

  // fringe
  ctx.beginPath();
  ctx.moveTo(-12.6, -2.4);
  ctx.bezierCurveTo(-12.8, -12, -4.4, -14.6, 0.6, -13.4);
  ctx.bezierCurveTo(7.4, -12, 12.6, -7.4, 12.6, -2.4);
  ctx.bezierCurveTo(10, -7, 6, -8.4, 2.6, -7);
  ctx.bezierCurveTo(-0.8, -5.6, -4.6, -6.4, -7, -8.2);
  ctx.bezierCurveTo(-9.2, -6.6, -11, -4.4, -12.6, -2.4);
  ctx.closePath();
  paint(ctx, vgrad(ctx, -15, -2, "#6b4830", "#573823"), "rgba(70,42,26,0.3)", 0.8);
  ctx.strokeStyle = "rgba(255,220,170,0.22)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-6 + i * 5, -12.4);
    ctx.quadraticCurveTo(-2 + i * 5, -10.4, 2 + i * 5, -7);
    ctx.stroke();
  }

  // brows
  ctx.strokeStyle = "#4a3020";
  ctx.lineWidth = 1.3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-7, -1.4);
  ctx.quadraticCurveTo(-5, -2.6, -3, -1.8);
  ctx.moveTo(3, -1.8);
  ctx.quadraticCurveTo(5, -2.6, 7, -1.4);
  ctx.stroke();

  // eyes
  for (const ex of [-4.6, 4.6]) {
    ctx.beginPath();
    ctx.ellipse(ex, 1.4, 1.8, 2.2, 0, 0, TAU);
    paint(ctx, "#463024", null);
    ctx.fillStyle = "rgba(255,255,255,0.78)";
    ctx.beginPath();
    ctx.arc(ex + 0.6, 0.6, 0.6, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "rgba(70,48,34,0.32)";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(ex, 1.4, 2, 2.4, 0, Math.PI * 1.04, Math.PI * 1.96);
    ctx.stroke();
  }

  // nose + mouth
  ctx.strokeStyle = "rgba(158,96,68,0.6)";
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(0, 3.4);
  ctx.quadraticCurveTo(0.4, 5, 0, 5.8);
  ctx.stroke();
  if (o.talk) {
    ctx.beginPath();
    ctx.ellipse(0, 8.4, 3.1, 2.2 + Math.sin(t * 18) * 0.9, 0, 0, TAU);
    paint(ctx, "#8d4432", "rgba(80,40,28,0.4)", 0.7);
  } else {
    ctx.strokeStyle = "#9c5238";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-3, 6.4);
    ctx.quadraticCurveTo(-1.2, 8.4, 0, 8.4);
    ctx.quadraticCurveTo(1.4, 8.4, 3.2, 6.4);
    ctx.stroke();
  }
  // stubble
  ctx.fillStyle = "rgba(90,58,38,0.18)";
  ctx.beginPath();
  ctx.ellipse(0, 10.6, 5.6, 2.4, 0, 0, TAU);
  ctx.fill();
  ctx.restore();

  ctx.restore();
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Cats                                                                */
/* ------------------------------------------------------------------ */

export interface CatOpts {
  x: number;
  y: number;
  t: number;
  kind: CatKind;
  name: string;
  facing: "left" | "right";
  walking?: boolean;
  phase?: number;
  sitting?: boolean;
  scale?: number;
  blink?: boolean;
  purr?: number;
  mood?: "idle" | "happy" | "grumpy" | "alert";
}

interface CatCoat {
  coat: string;
  coatDark: string;
  coatLight: string;
  point: string;
  pointDeep: string;
  fur: string;
  eye: string;
  eyeDark: string;
  nose: string;
  inner: string;
  pattern: "tabby" | "tuxedo" | "patches" | "points" | "solid";
  /** Denser, darker banding — Pree Pree's mackerel tabby. */
  tiger?: boolean;
  /** Mackerel banding without Pree's oversized ears. */
  mackerel?: boolean;
  /** The rescue tabby's white chin, bib and toes. */
  white?: boolean;
  fluffy?: boolean;
  flat?: boolean;
}

const CATS: Record<CatKind, CatCoat> = {
  orange: {
    coat: "#e08a3c",
    coatDark: "#b9652a",
    coatLight: "#f5cb96",
    point: "#a4551f",
    pointDeep: "#7f3f16",
    fur: "#f9e6c8",
    eye: "#93b44c",
    eyeDark: "#63822c",
    nose: "#dd9284",
    inner: "#e9a597",
    pattern: "tabby",
    mackerel: true,
    white: true,
  },
  // Max: the gray-brown mackerel brother, white bib, chin and paws
  mackerel: {
    coat: "#82735e",
    coatDark: "#615442",
    coatLight: "#a89a84",
    point: "#3a352d",
    pointDeep: "#24211c",
    fur: "#f7f3e8",
    eye: "#a9c06a",
    eyeDark: "#72863e",
    nose: "#cb958b",
    inner: "#d9a9a1",
    pattern: "tabby",
    mackerel: true,
    white: true,
  },
  // Charles: white cat with a gray-brown tabby mantle, cap and tail
  piebald: {
    coat: "#f4efe4",
    coatDark: "#dfd6c5",
    coatLight: "#fffdf7",
    point: "#5e5548",
    pointDeep: "#3a342b",
    fur: "#fffdf7",
    eye: "#b4c86f",
    eyeDark: "#7b913f",
    nose: "#dba49d",
    inner: "#e3b5ae",
    pattern: "patches",
    mackerel: true,
    white: true,
  },
  tuxedo: {
    coat: "#33333d",
    coatDark: "#1e1e26",
    coatLight: "#4b4b58",
    point: "#14141b",
    pointDeep: "#0c0c11",
    fur: "#fbf7ec",
    eye: "#a8c86a",
    eyeDark: "#73963a",
    nose: "#d8a0a0",
    inner: "#c98f92",
    pattern: "tuxedo",
  },
  // Pree Pree: smoke-brown mackerel tabby with a pale chin, bib and toes
  brown: {
    coat: "#7a6a57",
    coatDark: "#5a4a39",
    coatLight: "#a8937b",
    point: "#2c2722",
    pointDeep: "#191512",
    fur: "#f3eee4",
    eye: "#b0c36a",
    eyeDark: "#778e3c",
    nose: "#c9978c",
    inner: "#d8a9a0",
    pattern: "tabby",
    tiger: true,
    white: true,
  },
  gray: {
    coat: "#90979f",
    coatDark: "#727981",
    coatLight: "#b9bec5",
    point: "#5d636b",
    pointDeep: "#474d54",
    fur: "#f0ece4",
    eye: "#a8c46a",
    eyeDark: "#7b9a3f",
    nose: "#d4948a",
    inner: "#dfada6",
    pattern: "tabby",
  },
  himalayan: {
    coat: "#f0e7d7",
    coatDark: "#ddcfba",
    coatLight: "#fdf9f0",
    point: "#43312b",
    pointDeep: "#2c1f1b",
    fur: "#fdf9f0",
    eye: "#8dbad8",
    eyeDark: "#5b8fb4",
    nose: "#c98f8c",
    inner: "#c9a49a",
    pattern: "points",
    fluffy: true,
  },
  persian: {
    coat: "#e9dcc4",
    coatDark: "#cdb794",
    coatLight: "#faf3e4",
    point: "#c0a882",
    pointDeep: "#a78f68",
    fur: "#fdf8ee",
    eye: "#a6bdd6",
    eyeDark: "#7e97b4",
    nose: "#d79a8f",
    inner: "#dcaea3",
    pattern: "solid",
    fluffy: true,
    flat: true,
  },
};

/** Standing cat torso silhouette (head end at -x). */
function catBodyPath(ctx: Ctx, b: number) {
  ctx.beginPath();
  ctx.moveTo(-16.8, -26.4 + b);
  ctx.bezierCurveTo(-20.2, -22.4 + b, -19.8, -14 + b, -15.6, -10.8 + b);
  ctx.bezierCurveTo(-10.4, -7.4 + b, 2.4, -7.6 + b, 9.6, -11 + b);
  ctx.bezierCurveTo(15, -13.4 + b, 18.4, -17 + b, 18.6, -21.4 + b);
  ctx.bezierCurveTo(18.8, -26.4 + b, 12.6, -29.8 + b, 4, -30.4 + b);
  ctx.bezierCurveTo(-5.4, -31 + b, -13.2, -30.2 + b, -16.8, -26.4 + b);
  ctx.closePath();
}

/** Cat skull, drawn facing left, centred on the origin. */
function catHeadPath(ctx: Ctx) {
  ctx.beginPath();
  ctx.moveTo(-8.8, 2.6);
  ctx.bezierCurveTo(-10.6, -3.6, -8.6, -10.2, -2.6, -11.6);
  ctx.bezierCurveTo(3, -13, 8.8, -9.8, 9.6, -3.6);
  ctx.bezierCurveTo(10.4, 2.2, 7.4, 7.4, 2.4, 8.4);
  ctx.bezierCurveTo(-2.2, 9.2, -7.2, 7.6, -8.8, 2.6);
  ctx.closePath();
}

function catEar(ctx: Ctx, x: number, y: number, rot: number, w: number, h: number, outer: string, inner: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.moveTo(-w, 2.8);
  ctx.bezierCurveTo(-w * 0.94, -h * 0.4, -w * 0.34, -h * 1.02, 0.6, -h);
  ctx.bezierCurveTo(w * 0.76, -h * 0.94, w, -h * 0.3, w * 0.92, 2.6);
  ctx.closePath();
  paint(ctx, outer, INK, 0.9);
  ctx.beginPath();
  ctx.moveTo(-w * 0.56, 1.6);
  ctx.bezierCurveTo(-w * 0.48, -h * 0.34, -w * 0.12, -h * 0.76, 0.4, -h * 0.72);
  ctx.bezierCurveTo(w * 0.46, -h * 0.6, w * 0.6, -h * 0.18, w * 0.56, 1.4);
  ctx.closePath();
  paint(ctx, inner, null);
  // fur wisps on the ear rim
  ctx.strokeStyle = rgba("#ffffff", 0.22);
  ctx.lineWidth = 0.6;
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.moveTo(-w * 0.5 + i * w * 0.7, -h * 0.3);
    ctx.quadraticCurveTo(-w * 0.2 + i * w * 0.7, -h * 0.7, w * 0.1 + i * w * 0.6, -h * 0.94);
    ctx.stroke();
  }
  ctx.restore();
}

function catEye(
  ctx: Ctx,
  x: number,
  y: number,
  rx: number,
  ry: number,
  rot: number,
  c: CatCoat,
  blink: boolean,
  narrow: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  if (blink) {
    ctx.strokeStyle = "#3a2a22";
    ctx.lineWidth = 1.3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-rx, 0.2);
    ctx.quadraticCurveTo(0, ry * 0.7, rx, 0.2);
    ctx.stroke();
    ctx.restore();
    return;
  }
  // almond socket
  ctx.beginPath();
  ctx.moveTo(-rx, 0);
  ctx.bezierCurveTo(-rx * 0.7, -ry * (1 - narrow * 0.35), rx * 0.7, -ry * (1 - narrow * 0.35), rx, 0);
  ctx.bezierCurveTo(rx * 0.7, ry, -rx * 0.7, ry, -rx, 0);
  ctx.closePath();
  paint(ctx, c.fur, "rgba(58,40,28,0.35)", 0.6);
  // iris
  ctx.save();
  ctx.clip();
  const ig = ctx.createRadialGradient(0, 0, 0.4, 0, 0, ry);
  ig.addColorStop(0, c.eye);
  ig.addColorStop(1, c.eyeDark);
  ctx.fillStyle = ig;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.92, ry * 0.96, 0, 0, TAU);
  ctx.fill();
  // slit pupil
  ctx.fillStyle = "#1c1610";
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.3, ry * 0.82, 0, 0, TAU);
  ctx.fill();
  // lid shadow
  const lg = ctx.createLinearGradient(0, -ry, 0, ry * 0.2);
  lg.addColorStop(0, "rgba(30,20,14,0.42)");
  lg.addColorStop(1, "rgba(30,20,14,0)");
  ctx.fillStyle = lg;
  ctx.fillRect(-rx, -ry, rx * 2, ry * 1.4);
  ctx.restore();
  // highlights
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.beginPath();
  ctx.arc(-rx * 0.34, -ry * 0.34, rx * 0.26, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.4)";
  ctx.beginPath();
  ctx.arc(rx * 0.3, ry * 0.28, rx * 0.16, 0, TAU);
  ctx.fill();
  // upper lid
  ctx.strokeStyle = "rgba(48,32,22,0.62)";
  ctx.lineWidth = 0.85;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-rx, 0);
  ctx.bezierCurveTo(-rx * 0.7, -ry * (1 - narrow * 0.35), rx * 0.7, -ry * (1 - narrow * 0.35), rx, 0);
  ctx.stroke();
  ctx.restore();
}

/** Tabby / tuxedo / point markings, painted inside the current clip. */
function catMarkings(ctx: Ctx, c: CatCoat, y: number, name: string) {
  const seed = (name.length * 7) % 5;
  if (c.pattern === "tabby") {
    const dense = c.tiger || c.mackerel;
    const bands = dense ? 6 : 4;
    const start = dense ? -15 : -13;
    const stepX = dense ? 6 : 7.4;
    ctx.strokeStyle = rgba(c.point, c.tiger ? 0.78 : c.mackerel ? 0.64 : 0.42);
    ctx.lineWidth = dense ? 2.2 : 2.5;
    ctx.lineCap = "round";
    for (let i = 0; i < bands; i++) {
      const sx = start + i * stepX + seed * 0.5;
      ctx.beginPath();
      ctx.moveTo(sx, y - 12);
      ctx.quadraticCurveTo(sx + 4.4, y, sx - 1.4, y + 11.6);
      ctx.stroke();
    }
    ctx.strokeStyle = rgba(c.coatLight, dense ? 0.42 : 0.5);
    ctx.lineWidth = dense ? 2.6 : 3.4;
    for (let i = 0; i < bands - 1; i++) {
      const sx = start + (i + 0.55) * stepX;
      ctx.beginPath();
      ctx.moveTo(sx, y - 11);
      ctx.quadraticCurveTo(sx + 3.8, y, sx - 1, y + 10.4);
      ctx.stroke();
    }
    // pale belly
    ctx.fillStyle = rgba(c.fur, c.white ? 0.46 : dense ? 0.2 : 0.32);
    ctx.beginPath();
    ctx.ellipse(-4, y + 8.6, 15, 4.4, 0.06, 0, TAU);
    ctx.fill();
    // a soft white bib under the chin, where the rescue tabby is pale
    if (c.white) {
      ctx.fillStyle = rgba(c.fur, 0.72);
      ctx.beginPath();
      ctx.ellipse(-13.2, y + 0.8, 4.8, 6.2, -0.18, 0, TAU);
      ctx.fill();
    }
  } else if (c.pattern === "tuxedo") {
    // white bib wrapping the chest and belly
    ctx.beginPath();
    ctx.moveTo(-19.6, y - 4);
    ctx.bezierCurveTo(-16.6, y + 6, -9.6, y + 9.4, -1.6, y + 7.8);
    ctx.bezierCurveTo(4.4, y + 6.4, 7.2, y + 2, 6.6, y - 2.6);
    ctx.bezierCurveTo(2, y - 1, -6, y - 1, -12, y - 3.6);
    ctx.closePath();
    paint(ctx, c.fur, null);
    // soft edge
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-16, y + 4);
    ctx.bezierCurveTo(-9, y + 8.6, 0.4, y + 7, 5.6, y + 1.6);
    ctx.stroke();
  } else if (c.pattern === "patches") {
    // a tabby mantle over the back half of a mostly-white cat
    ctx.beginPath();
    ctx.moveTo(0.4, y - 14);
    ctx.bezierCurveTo(6, y - 12, 12.6, y - 10, 21, y - 9.6);
    ctx.lineTo(21, y + 12);
    ctx.bezierCurveTo(12, y + 9, 5, y + 6, 0.4, y - 14);
    ctx.closePath();
    paint(ctx, c.point, null);
    // the mantle is tabby, not a flat black plate: band it inside its own edge
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0.4, y - 14);
    ctx.bezierCurveTo(6, y - 12, 12.6, y - 10, 21, y - 9.6);
    ctx.lineTo(21, y + 12);
    ctx.bezierCurveTo(12, y + 9, 5, y + 6, 0.4, y - 14);
    ctx.closePath();
    ctx.clip();
    ctx.strokeStyle = rgba(c.pointDeep, 0.5);
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      const sx = 1.2 + i * 5.6;
      ctx.beginPath();
      ctx.moveTo(sx, y - 14);
      ctx.quadraticCurveTo(sx + 3.8, y - 4, sx - 0.6, y + 10);
      ctx.stroke();
    }
    ctx.strokeStyle = rgba(c.coatLight, 0.18);
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 2; i++) {
      const sx = 4 + i * 6.2;
      ctx.beginPath();
      ctx.moveTo(sx, y - 12);
      ctx.quadraticCurveTo(sx + 2.8, y - 3, sx - 0.6, y + 8);
      ctx.stroke();
    }
    ctx.restore();
    // shoulder patch, with a band of its own
    ctx.beginPath();
    ctx.ellipse(-14.6, y - 4.4, 5.2, 4.2, 0.3, 0, TAU);
    paint(ctx, c.point, null);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(-14.6, y - 4.4, 5.2, 4.2, 0.3, 0, TAU);
    ctx.clip();
    ctx.strokeStyle = rgba(c.pointDeep, 0.45);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-16.8, y - 8.4);
    ctx.quadraticCurveTo(-14.2, y - 3.4, -15.8, y + 0.8);
    ctx.stroke();
    ctx.restore();
  } else if (c.pattern === "points") {
    // soft seal mask over the back and flanks
    ctx.fillStyle = glow(ctx, 6, y - 6, 24, rgba(c.point, 0.5), rgba(c.point, 0));
    ctx.fillRect(-24, y - 20, 48, 40);
  } else {
    ctx.strokeStyle = rgba(c.point, 0.3);
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(-8 + i * 7, y - 4, 7, -1.2, 0.4);
      ctx.stroke();
    }
  }
}

export function drawCat(ctx: Ctx, o: CatOpts) {
  const c = CATS[o.kind];
  const s = o.scale ?? 1;
  const walking = !!o.walking;
  const step = walking ? Math.sin(o.phase ?? 0) : 0;
  const breathe = o.sitting ? Math.sin(o.t * 1.9) * 0.9 : Math.sin(o.t * 1.4) * 0.5;
  const tailSway = Math.sin(o.t * (walking ? 4.2 : 1.5) + 0.7) * (walking ? 1 : 0.6);
  const look = clamp(Math.sin(o.t * 0.7) * 3, -2.4, 2.4);
  const narrow = o.mood === "grumpy" || c.flat ? 0.55 : o.mood === "alert" ? 0.2 : 0;

  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(o.facing === "right" ? -s : s, s);
  contact(ctx, 0, -1, 20, 6.4, 0.26);

  if (o.sitting) {
    drawSittingCat(ctx, o, c, breathe, tailSway, look, narrow);
    ctx.restore();
    return;
  }

  const b = walking ? Math.abs(step) * 1.6 : breathe * 0.5;

  // ---- far legs ---------------------------------------------------
  for (const [lx, off] of [
    [-12.4, -step * 3.2],
    [12.4, step * 3.2],
  ] as Array<[number, number]>) {
    tube(
      ctx,
      [
        [lx, -17 + b],
        [lx - 0.6 + off * 0.3, -10 + b],
        [lx + off * 0.5, -2.4],
      ],
      [3.6, 2.9, 2.6],
      5,
    );
    paint(ctx, shade(c.coatDark, -0.03), "rgba(48,32,22,0.3)", 0.7);
    ctx.beginPath();
    ctx.ellipse(lx + off * 0.5, -1.4, 2.6, 1.8, 0, 0, TAU);
    paint(ctx, c.pattern === "tuxedo" || c.pattern === "patches" || c.pattern === "points" || c.white ? c.fur : shade(c.coat, -0.02), null);
  }

  // ---- tail -------------------------------------------------------
  const tailCol = c.pattern === "tuxedo" ? c.coat : c.pattern === "patches" ? c.point : c.coat;
  tube(
    ctx,
    [
      [15.4, -22 + b],
      [23.6, -25 + b],
      [26.4 + tailSway * 1.6, -34 + b],
      [21.4 + tailSway * 4.4, -41.6 + b],
    ],
    [4.6, 3.9, 3.2, 1.5],
    6,
  );
  paint(ctx, vgrad(ctx, -42, -20, shade(tailCol, 0.06), shade(tailCol, -0.06)), "rgba(48,32,22,0.28)", 0.8);
  if (c.pattern === "tuxedo") {
    ctx.save();
    tube(ctx, [[21, -31.4 + b], [24, -36 + b], [22, -41 + b]], [3.4, 3, 1.5], 5);
    paint(ctx, c.fur, null);
    ctx.restore();
  } else if (c.pattern === "points") {
    ctx.save();
    tube(ctx, [[18, -26 + b], [24, -30 + b], [23, -39 + b]], [3.6, 3.2, 1.6], 5);
    paint(ctx, rgba(c.pointDeep, 0.92), null);
    ctx.restore();
  } else if (c.pattern === "tabby") {
    const dense = c.tiger || c.mackerel;
    ctx.strokeStyle = rgba(c.point, c.tiger ? 0.5 : c.mackerel ? 0.42 : 0.3);
    ctx.lineWidth = dense ? 1.8 : 1.6;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(20 + i * 0.4, -30 - i * 3.4 + b, 3.6, -0.4, 1.8);
      ctx.stroke();
    }
  } else if (c.pattern === "patches") {
    ctx.strokeStyle = rgba(c.fur, 0.75);
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(23.4, -29 + b);
    ctx.quadraticCurveTo(25.4, -33 + b, 22, -38 + b);
    ctx.stroke();
  }

  // ---- body -------------------------------------------------------
  const bg = ctx.createLinearGradient(0, -32 + b, 0, -8 + b);
  bg.addColorStop(0, c.coatLight);
  bg.addColorStop(0.42, c.coat);
  bg.addColorStop(1, c.coatDark);
  catBodyPath(ctx, b);
  paint(ctx, bg, "rgba(48,32,22,0.32)", 1);

  ctx.save();
  catBodyPath(ctx, b);
  ctx.clip();
  catMarkings(ctx, c, -19 + b, o.name);
  // shoulder + haunch volume
  ctx.fillStyle = glow(ctx, -11, -25 + b, 12, "rgba(255,246,228,0.3)", "rgba(255,246,228,0)");
  ctx.fillRect(-24, -34 + b, 24, 22);
  ctx.fillStyle = glow(ctx, 12, -19 + b, 12, "rgba(255,246,228,0.22)", "rgba(255,246,228,0)");
  ctx.fillRect(0, -30 + b, 22, 20);
  ctx.fillStyle = "rgba(40,26,18,0.18)";
  ctx.beginPath();
  ctx.ellipse(2, -8.4 + b, 15, 3.4, 0, 0, TAU);
  ctx.fill();
  // fur fringe along the belly
  if (c.fluffy) {
    ctx.strokeStyle = rgba(c.fur, 0.7);
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.moveTo(-14 + i * 4.4, -8.6 + b);
      ctx.quadraticCurveTo(-13 + i * 4.4, -5.6 + b, -11.4 + i * 4.4, -4.4 + b);
      ctx.stroke();
    }
  }
  ctx.restore();

  // chest ruff
  ctx.beginPath();
  ctx.moveTo(-18.4, -26.4 + b);
  ctx.bezierCurveTo(-21.6, -20 + b, -19.6, -13.6 + b, -14.4, -11.6 + b);
  ctx.bezierCurveTo(-16.6, -16.4 + b, -17.4, -21.4 + b, -16, -26.4 + b);
  ctx.closePath();
  paint(ctx, rgba(c.fur, c.pattern === "tuxedo" || c.pattern === "patches" || c.pattern === "points" ? 0.9 : c.white ? 0.7 : 0.4), null);

  // ---- near legs --------------------------------------------------
  const nearLeg = c.pattern === "tuxedo" || c.pattern === "patches" ? c.fur : c.coat;
  for (const [lx, off] of [
    [-9.4, step * 3.2],
    [9.6, -step * 3.2],
  ] as Array<[number, number]>) {
    tube(
      ctx,
      [
        [lx, -18 + b],
        [lx + 0.8, -10 + b],
        [lx - off * 0.5, -2.2],
      ],
      [4, 3.1, 2.8],
      5,
    );
    paint(ctx, vgrad(ctx, -18 + b, -2, shade(nearLeg, 0.05), shade(nearLeg, -0.07)), "rgba(48,32,22,0.3)", 0.8);
    // paw with toes
    ctx.beginPath();
    ctx.moveTo(lx - off * 0.5 - 3.2, -1.4);
    ctx.bezierCurveTo(lx - off * 0.5 - 3.4, 1.2, lx - off * 0.5 + 2.4, 1.4, lx - off * 0.5 + 3.2, -0.6);
    ctx.bezierCurveTo(lx - off * 0.5 + 2, -2.6, lx - off * 0.5 - 2, -2.8, lx - off * 0.5 - 3.2, -1.4);
    ctx.closePath();
    paint(ctx, c.pattern === "tuxedo" || c.pattern === "patches" || c.pattern === "points" || c.white ? c.fur : shade(nearLeg, 0.06), "rgba(48,32,22,0.28)", 0.7);
    ctx.strokeStyle = "rgba(48,32,22,0.22)";
    ctx.lineWidth = 0.6;
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      ctx.moveTo(lx - off * 0.5 - 1.4 + i * 2.4, -1.8);
      ctx.lineTo(lx - off * 0.5 - 1 + i * 2.4, 0.4);
      ctx.stroke();
    }
    // sock on the hind/tabby cats
    if (c.pattern === "patches" || c.pattern === "points") {
      ctx.beginPath();
      ctx.moveTo(lx - 2.4, -9.6 + b);
      ctx.bezierCurveTo(lx - 2.2, -6.4 + b, lx + 1, -5.6 + b, lx + 2.6, -8.6 + b);
      ctx.bezierCurveTo(lx + 0.4, -9.4 + b, lx - 1.2, -9.8 + b, lx - 2.4, -9.6 + b);
      ctx.closePath();
      paint(ctx, c.pattern === "points" ? rgba(c.pointDeep, 0.88) : c.point, null);
    }
  }

  // ---- head -------------------------------------------------------
  const hx = -17.4;
  const hy = -33.4 + b + (walking ? Math.sin((o.phase ?? 0) * 2) * 1.1 : 0);
  ctx.save();
  ctx.translate(hx + look * 0.6, hy);
  ctx.rotate(walking ? Math.sin((o.phase ?? 0) * 2) * 0.05 : look * 0.008);

  drawCatHead(ctx, o, c, narrow);
  ctx.restore();

  ctx.restore();
}

function drawCatHead(ctx: Ctx, o: CatOpts, c: CatCoat, narrow: number) {
  const huge = c.flat;
  // Pree Pree's ears are the biggest thing on her: keep that in the profile
  const earScale = c.tiger ? 1.16 : 1;

  // ears behind the skull — dark capped on pointed and patched cats
  const earDark = c.pattern === "points";
  catEar(
    ctx,
    5.2,
    -9.4,
    0.24,
    (huge ? 5 : 4.6) * earScale,
    (huge ? 9.4 : 9) * earScale,
    earDark || c.pattern === "patches" ? c.point : c.coat,
    earDark ? rgba(c.pointDeep, 0.9) : c.inner,
  );
  catEar(
    ctx,
    -4.6,
    -10.2,
    -0.3,
    (huge ? 5.2 : 4.8) * earScale,
    (huge ? 9.6 : 9.2) * earScale,
    earDark || c.pattern === "patches" ? c.point : c.coat,
    earDark ? rgba(c.pointDeep, 0.9) : c.inner,
  );

  // skull
  const hg = ctx.createRadialGradient(-3.4, -2.6, 1.5, 0, 0, 15);
  hg.addColorStop(0, c.coatLight);
  hg.addColorStop(0.6, c.coat);
  hg.addColorStop(1, c.coatDark);
  catHeadPath(ctx);
  paint(ctx, hg, "rgba(48,32,22,0.34)", 1);

  ctx.save();
  catHeadPath(ctx);
  ctx.clip();
  // markings on the skull
  if (c.pattern === "points") {
    ctx.fillStyle = glow(ctx, -6, 0, 17, rgba(c.point, 0.9), rgba(c.point, 0));
    ctx.fillRect(-18, -16, 34, 30);
    ctx.fillStyle = glow(ctx, 6.4, -8, 10, rgba(c.pointDeep, 0.9), rgba(c.pointDeep, 0));
    ctx.fillRect(-4, -18, 18, 16);
  } else if (c.pattern === "tabby") {
    if (c.white) {
      // the dark mask around the eyes and the pale muzzle beneath it
      ctx.fillStyle = glow(ctx, -2.4, -2.6, 11, rgba(c.point, 0.36), rgba(c.point, 0));
      ctx.fillRect(-16, -15, 24, 20);
    }
    ctx.strokeStyle = rgba(c.point, c.tiger ? 0.78 : c.mackerel ? 0.62 : 0.5);
    ctx.lineWidth = c.tiger || c.mackerel ? 2.3 : 2;
    ctx.lineCap = "round";
    for (const fx of c.tiger
      ? [-5.2, -2, 1.4, 4.8, 7]
      : c.mackerel
        ? [-4.6, -1.4, 2.4, 5.4]
        : [-1.4, 2.4]) {
      ctx.beginPath();
      ctx.moveTo(fx, -11.6);
      ctx.quadraticCurveTo(fx - 1.2, -7.6, fx - 0.6, -5);
      ctx.stroke();
    }
    ctx.strokeStyle = rgba(c.point, c.tiger ? 0.5 : 0.3);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(2.4, -6);
    ctx.quadraticCurveTo(5.6, -4.6, 7.4, -5.4);
    ctx.stroke();
  } else if (c.pattern === "patches") {
    // black cap over the far ear and one eye
    ctx.beginPath();
    ctx.moveTo(2.4, -14);
    ctx.bezierCurveTo(7.6, -13, 11.6, -8, 11, -1.4);
    ctx.bezierCurveTo(8.4, -3.4, 6.4, -5.6, 3.4, -6.6);
    ctx.bezierCurveTo(1.4, -8.4, 1.2, -11, 2.4, -14);
    ctx.closePath();
    paint(ctx, c.point, null);
    ctx.strokeStyle = rgba(c.point, 0.8);
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-3, -11.6);
    ctx.quadraticCurveTo(-4.4, -7.4, -3.4, -4.6);
    ctx.stroke();
  } else if (c.pattern === "tuxedo") {
    // white blaze down the bridge of the nose
    ctx.beginPath();
    ctx.moveTo(-4.6, -12.4);
    ctx.bezierCurveTo(-6.6, -7.4, -6.2, -1.4, -5, 3.4);
    ctx.bezierCurveTo(-2.2, 2.4, 0.2, -0.6, 0.4, -4.6);
    ctx.bezierCurveTo(0.6, -8.4, -1.4, -11.4, -4.6, -12.4);
    ctx.closePath();
    paint(ctx, c.fur, null);
  }
  // cheek shading
  ctx.fillStyle = "rgba(40,26,18,0.14)";
  ctx.beginPath();
  ctx.ellipse(6.4, 4.6, 6, 5, 0.2, 0, TAU);
  ctx.fill();
  ctx.restore();

  // cheek fur tufts
  ctx.strokeStyle = rgba(c.coatLight, 0.85);
  ctx.lineWidth = 1.5;
  ctx.lineCap = "round";
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-8.4 + i * 0.6, 2.4 + i * 2.4);
    ctx.quadraticCurveTo(-12.6 + i * 0.4, 3.4 + i * 2.6, -14 + i * 0.6, 2.2 + i * 2.8);
    ctx.stroke();
  }

  // muzzle — tinted from the coat so it never reads as a white beard
  const muzzle =
    c.pattern === "tuxedo" || c.pattern === "patches" || c.white
      ? c.fur
      : c.pattern === "points"
        ? shade(c.coat, 0.16)
        : shade(c.coat, 0.22);
  ctx.beginPath();
  ctx.moveTo(-7.4, 0.4);
  ctx.bezierCurveTo(-12.8, 0.2, -15.6, 3, -14.8, 6);
  ctx.bezierCurveTo(-14.2, 8.8, -10.6, 9.8, -7.4, 8.6);
  ctx.bezierCurveTo(-4.6, 7.6, -3.4, 4.4, -4.4, 1.8);
  ctx.closePath();
  paint(ctx, muzzle, "rgba(48,32,22,0.22)", 0.8);
  // whisker pads
  ctx.fillStyle = rgba(muzzle, 0.9);
  ctx.beginPath();
  ctx.ellipse(-11.4, 5, 3.6, 2.9, 0.1, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-8, 6.2, 3, 2.4, -0.12, 0, TAU);
  ctx.fill();

  // chin
  ctx.beginPath();
  ctx.moveTo(-12.6, 8.4);
  ctx.bezierCurveTo(-11.4, 10.4, -8, 10.6, -6, 9.2);
  ctx.bezierCurveTo(-8, 8.4, -10.4, 8, -12.6, 8.4);
  ctx.closePath();
  paint(ctx, c.pattern === "tuxedo" || c.pattern === "patches" || c.white ? c.fur : shade(c.coat, 0.34), null);

  // seal-point mask: dark muzzle, eye patch and forehead wash
  if (c.pattern === "points") {
    ctx.save();
    catHeadPath(ctx);
    ctx.clip();
    ctx.fillStyle = glow(ctx, -11, 3.6, 12, rgba(c.pointDeep, 0.96), rgba(c.pointDeep, 0));
    ctx.fillRect(-24, -8, 26, 20);
    ctx.fillStyle = glow(ctx, -3.4, -1.6, 12, rgba(c.point, 0.7), rgba(c.point, 0));
    ctx.fillRect(-16, -14, 24, 22);
    ctx.fillStyle = glow(ctx, -8, -9, 9, rgba(c.point, 0.55), rgba(c.point, 0));
    ctx.fillRect(-18, -16, 22, 14);
    ctx.restore();
  }

  // nose
  ctx.beginPath();
  ctx.moveTo(-14.8, 2.4);
  ctx.bezierCurveTo(-13.4, 1.6, -12, 2.2, -12.2, 3.4);
  ctx.bezierCurveTo(-12.4, 4.6, -13.6, 5.2, -14.4, 4.6);
  ctx.closePath();
  paint(ctx, glow(ctx, -13.6, 2.6, 3.2, shade(c.nose, 0.12), shade(c.nose, -0.08)), "rgba(80,50,44,0.3)", 0.5);

  // mouth
  ctx.strokeStyle = "rgba(74,50,42,0.6)";
  ctx.lineWidth = 0.85;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-13.4, 4.8);
  ctx.quadraticCurveTo(-12.4, 6.6, -10.8, 6.4);
  ctx.moveTo(-13.4, 4.8);
  ctx.quadraticCurveTo(-14.4, 6.8, -15.4, 6.2);
  ctx.stroke();

  // eyes
  catEye(ctx, -6.6, -1.6, 2.7, 3.1, -0.12, c, !!o.blink, narrow);
  catEye(ctx, 0.4, -2.4, 2.4, 2.9, 0.12, c, !!o.blink, narrow);
  // brows
  ctx.strokeStyle = rgba(c.point, 0.55);
  ctx.lineWidth = 0.9;
  for (const [ex, ey, r] of [
    [-6.6, -1.6, -0.12],
    [0.4, -2.4, 0.12],
  ] as Array<[number, number, number]>) {
    ctx.beginPath();
    ctx.moveTo(ex - 2.6, ey - 3.6 + r * 4);
    ctx.quadraticCurveTo(ex, ey - 4.8 + r * 4, ex + 2.6, ey - 3.4 + r * 4);
    ctx.stroke();
  }

  // whiskers
  ctx.strokeStyle = "rgba(255,253,244,0.42)";
  ctx.lineWidth = 0.5;
  ctx.lineCap = "round";
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-12.8 + i * 0.3, 4.6 + i * 1.2);
    ctx.quadraticCurveTo(-15.6 + i * 0.5, 3.6 + i * 2.2, -18 + i * 0.7, 2.8 + i * 3);
    ctx.stroke();
  }
}

function drawSittingCat(
  ctx: Ctx,
  o: CatOpts,
  c: CatCoat,
  breathe: number,
  tailSway: number,
  look: number,
  narrow: number,
) {
  const tailCol = c.pattern === "tuxedo" ? c.coat : c.pattern === "patches" ? c.point : c.coat;

  // tail curled around the paws
  tube(
    ctx,
    [
      [10.6, -12],
      [18.4, -7 + tailSway * 1.4],
      [15 + tailSway * 3, -1.4],
      [6.4 + tailSway * 1.6, -0.8],
    ],
    [4.4, 3.8, 3.1, 1.4],
    6,
  );
  paint(ctx, vgrad(ctx, -12, 0, shade(tailCol, 0.05), shade(tailCol, -0.08)), "rgba(48,32,22,0.28)", 0.8);
  if (c.pattern === "points") {
    ctx.save();
    tube(ctx, [[15, -5 + tailSway], [15.4, -2], [9, -1]], [3.4, 3, 1.5], 5);
    paint(ctx, rgba(c.pointDeep, 0.9), null);
    ctx.restore();
  }

  // haunch
  ctx.beginPath();
  ctx.moveTo(4, -6);
  ctx.bezierCurveTo(2.4, -18, 8.4, -27.4, 13.6, -25.6);
  ctx.bezierCurveTo(20, -23.4, 19.4, -10, 14.4, -3.4);
  ctx.bezierCurveTo(11, -1.4, 6.6, -2.6, 4, -6);
  ctx.closePath();
  paint(ctx, vgrad(ctx, -27, -2, shade(c.coat, 0.04), c.coatDark), "rgba(48,32,22,0.3)", 0.9);

  // upright chest
  ctx.beginPath();
  ctx.moveTo(-9.6, -4.4);
  ctx.bezierCurveTo(-13.4, -14, -12.6, -28 + breathe * 0.4, -3.4, -33 + breathe * 0.4);
  ctx.bezierCurveTo(4.4, -33 + breathe * 0.4, 9.6, -24, 10.4, -6);
  ctx.bezierCurveTo(4, -2.6, -4, -2.4, -9.6, -4.4);
  ctx.closePath();
  paint(ctx, vgrad(ctx, -33, -3, shade(c.coat, 0.06), c.coatDark), "rgba(48,32,22,0.32)", 1);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-9.6, -4.4);
  ctx.bezierCurveTo(-13.4, -14, -12.6, -28 + breathe * 0.4, -3.4, -33 + breathe * 0.4);
  ctx.bezierCurveTo(4.4, -33 + breathe * 0.4, 9.6, -24, 10.4, -6);
  ctx.bezierCurveTo(4, -2.6, -4, -2.4, -9.6, -4.4);
  ctx.closePath();
  ctx.clip();
  catMarkings(ctx, c, -18, o.name);
  ctx.restore();

  // chest fur
  ctx.beginPath();
  ctx.moveTo(-8.4, -30.4 + breathe * 0.4);
  ctx.bezierCurveTo(-12.6, -22, -11.6, -10, -7.4, -5.4);
  ctx.bezierCurveTo(-3.4, -3.6, 1.6, -4.4, 3.6, -6.6);
  ctx.bezierCurveTo(2.4, -18, 0.6, -26, -2.4, -31.4);
  ctx.closePath();
  paint(ctx, rgba(c.fur, c.pattern === "solid" ? 0.55 : c.white ? 0.72 : 0.92), null);

  // front paws
  for (const px of [-6, 3.4]) {
    tube(
      ctx,
      [
        [px, -17],
        [px - 0.4, -9],
        [px - 0.6, -2.4],
      ],
      [3.2, 2.8, 2.6],
      5,
    );
    paint(ctx, vgrad(ctx, -17, -2, c.pattern === "points" ? shade(c.point, -0.04) : shade(c.coat, 0.04), c.coatDark), "rgba(48,32,22,0.28)", 0.8);
    ctx.beginPath();
    ctx.moveTo(px - 3.4, -2.2);
    ctx.bezierCurveTo(px - 3.4, 0.6, px + 2.6, 0.8, px + 3.2, -1.4);
    ctx.bezierCurveTo(px + 2, -2.8, px - 2.2, -3, px - 3.4, -2.2);
    ctx.closePath();
    paint(ctx, c.pattern === "tuxedo" || c.pattern === "patches" || c.pattern === "points" || c.white ? c.fur : shade(c.coat, 0.08), "rgba(48,32,22,0.24)", 0.7);
  }

  if (c.fluffy) {
    ctx.strokeStyle = rgba(c.fur, 0.6);
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      ctx.beginPath();
      ctx.moveTo(-2 + Math.cos(a) * 9, -24 + Math.sin(a) * 9);
      ctx.quadraticCurveTo(-2 + Math.cos(a) * 13, -24 + Math.sin(a) * 12, -2 + Math.cos(a) * 15, -25 + Math.sin(a) * 14);
      ctx.stroke();
    }
  }

  // head
  const headY = -39 + breathe * 0.4;
  ctx.save();
  ctx.translate(-2 + look * 0.5, headY);
  ctx.rotate(look * 0.01);
  drawCatHead(ctx, o, c, narrow);
  ctx.restore();
}

/** Tiny heart burst when a cat is petted. */
export function purrHearts(ctx: Ctx, x: number, y: number, t: number) {
  for (let i = 0; i < 3; i++) {
    const p = (t * 0.7 + i * 0.33) % 1;
    ctx.globalAlpha = 1 - p;
    heart(ctx, x + Math.sin(p * 5 + i) * 8, y - 34 - p * 22, 5 + p * 3, i % 2 ? "#e58c8c" : "#f0b3a8");
  }
  ctx.globalAlpha = 1;
}

/* ------------------------------------------------------------------ */
/* The flock — hens and Rambo the rooster                              */
/* ------------------------------------------------------------------ */

export interface ChickenCoat {
  body: string;
  bodyDark: string;
  bodyLight: string;
  hackle: string;
  wing: string;
  wingDark: string;
  tail: string;
  tailLight: string;
  comb: string;
  beak: string;
  leg: string;
  pattern: "plain" | "speckle" | "lace" | "sheen";
  rooster?: boolean;
}

export interface ChickenOpts {
  x: number;
  y: number;
  t: number;
  color: ChickenCoat;
  phase: number;
  facing: "left" | "right";
  walking?: boolean;
  fleeing?: boolean;
  pecking?: boolean;
  scale?: number;
}

/** Eight hens and Rambo, in the order the coop roster names them. */
export const CHICKEN_COLORS: ChickenCoat[] = [
  {
    // Henrietta — black and white
    body: "#f7f2e7",
    bodyDark: "#ded5c4",
    bodyLight: "#fffdf8",
    hackle: "#2c2c33",
    wing: "#35353d",
    wingDark: "#1e1e25",
    tail: "#2a2a31",
    tailLight: "#4a4a55",
    comb: "#cb4136",
    beak: "#e9a63e",
    leg: "#d9a552",
    pattern: "lace",
  },
  {
    // Nugget — golden
    body: "#dfae5a",
    bodyDark: "#bd8a38",
    bodyLight: "#f2cf8f",
    hackle: "#eec67c",
    wing: "#c6923e",
    wingDark: "#a1722c",
    tail: "#a8782f",
    tailLight: "#d8a95c",
    comb: "#c9402f",
    beak: "#e8a23f",
    leg: "#d29b45",
    pattern: "plain",
  },
  {
    // Biscuit — black
    body: "#2f2e35",
    bodyDark: "#1d1c23",
    bodyLight: "#4b4a55",
    hackle: "#3b3945",
    wing: "#24232b",
    wingDark: "#15141a",
    tail: "#1b1a21",
    tailLight: "#3f3d4a",
    comb: "#bf3a30",
    beak: "#e0a044",
    leg: "#b58a52",
    pattern: "sheen",
  },
  {
    // Pip — black
    body: "#33323a",
    bodyDark: "#1f1e26",
    bodyLight: "#514f5c",
    hackle: "#403e4a",
    wing: "#27262f",
    wingDark: "#17161c",
    tail: "#1d1c24",
    tailLight: "#44424f",
    comb: "#c33d31",
    beak: "#e4a347",
    leg: "#b98d54",
    pattern: "sheen",
  },
  {
    // Dumpling — black
    body: "#2b2a31",
    bodyDark: "#1a1920",
    bodyLight: "#474651",
    hackle: "#383643",
    wing: "#212028",
    wingDark: "#131217",
    tail: "#191820",
    tailLight: "#3c3a47",
    comb: "#bd382f",
    beak: "#de9e42",
    leg: "#b1864e",
    pattern: "sheen",
  },
  {
    // Maple — golden
    body: "#e2b465",
    bodyDark: "#c08f3f",
    bodyLight: "#f6d89c",
    hackle: "#f0cd88",
    wing: "#c99a45",
    wingDark: "#a57a2f",
    tail: "#ad7e34",
    tailLight: "#dbaf63",
    comb: "#cd4432",
    beak: "#eaa540",
    leg: "#d5a04b",
    pattern: "plain",
  },
  {
    // Cheddar — lavender brown
    body: "#a8999f",
    bodyDark: "#86757c",
    bodyLight: "#c2b3b8",
    hackle: "#b2a0a6",
    wing: "#8b7670",
    wingDark: "#6d5a56",
    tail: "#7a6663",
    tailLight: "#a08d8b",
    comb: "#bf4436",
    beak: "#dda24c",
    leg: "#bfa07c",
    pattern: "speckle",
  },
  {
    // Waffles — lavender brown
    body: "#ac9da4",
    bodyDark: "#8a7980",
    bodyLight: "#c7b8bd",
    hackle: "#b6a4ab",
    wing: "#907a72",
    wingDark: "#715d58",
    tail: "#7e6a66",
    tailLight: "#a5928f",
    comb: "#c24638",
    beak: "#dfa44e",
    leg: "#c2a37e",
    pattern: "speckle",
  },
  {
    // Rambo — red and black rooster
    body: "#2e1d1d",
    bodyDark: "#1a1010",
    bodyLight: "#4c2b28",
    hackle: "#c23a2c",
    wing: "#7e2521",
    wingDark: "#4d1414",
    tail: "#191414",
    tailLight: "#38443a",
    comb: "#d24334",
    beak: "#e9a63e",
    leg: "#d8a34c",
    pattern: "sheen",
    rooster: true,
  },
];

function chickenLegs(ctx: Ctx, step: number, bob: number, leg: string, dark: string) {
  for (const [lx, off] of [
    [-2.2, step],
    [2.4, -step],
  ] as Array<[number, number]>) {
    tube(
      ctx,
      [
        [lx, -10 - bob],
        [lx + off * 0.5, -5.4],
        [lx + off, -1.4],
      ],
      [1.9, 1.5, 1.4],
      5,
    );
    paint(ctx, leg, rgba(dark, 0.3), 0.6);
    // three toes forward, one back
    const tx = lx + off;
    for (const [dx, dy] of [
      [-3.4, 0.2],
      [0, 0.4],
      [3, 0.2],
      [-2.4, -0.6],
    ] as Array<[number, number]>) {
      ctx.beginPath();
      ctx.moveTo(tx, -1.2);
      ctx.quadraticCurveTo(tx + dx * 0.6, -0.6, tx + dx, dy);
      ctx.strokeStyle = leg;
      ctx.lineWidth = 1.2;
      ctx.lineCap = "round";
      ctx.stroke();
    }
  }
}

function henComb(ctx: Ctx, x: number, y: number, s: number, color: string, lobes: number) {
  ctx.beginPath();
  for (let i = 0; i < lobes; i++) {
    const a = -1.5 + (i / (lobes - 1)) * 1.5;
    const cx = x + Math.cos(a) * s * 3.4 - s * 0.6;
    const cy = y + Math.sin(a) * s * 3.2 - s * 1.2;
    ctx.moveTo(cx + s * 2.1, cy);
    ctx.arc(cx, cy, s * (1.9 - Math.abs(i - (lobes - 1) / 2) * 0.28), 0, TAU);
  }
  paint(ctx, color, rgba(shade(color, -0.2), 0.65), 0.6);
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(x - s * 2.4, y - s * 1.2);
  ctx.quadraticCurveTo(x, y - s * 4.4, x + s * 3.6, y - s * 1.6);
  ctx.stroke();
}

/** Hen or rooster head: rounded skull, comb, beak, wattle, bright eye. */
function birdHead(
  ctx: Ctx,
  c: ChickenCoat,
  x: number,
  y: number,
  s: number,
  look: number,
  combLobes: number,
) {
  // neck feathers at the base of the skull
  ctx.strokeStyle = rgba(c.hackle, 0.85);
  ctx.lineWidth = 1.1 * s;
  ctx.lineCap = "round";
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(x + (0.4 + i * 1.2) * s, y + (3.2 + i * 0.4) * s);
    ctx.quadraticCurveTo(x + (2.6 + i * 1.6) * s, y + (6.4 + i * 0.6) * s, x + (1.4 + i * 1.8) * s, y + (9.4 + i * 0.6) * s);
    ctx.stroke();
  }

  // skull
  ctx.beginPath();
  ctx.moveTo(x - 5.4 * s, y + 0.6 * s);
  ctx.bezierCurveTo(x - 5.8 * s, y - 4.4 * s, x - 1.6 * s, y - 6.4 * s, x + 2.4 * s, y - 4.8 * s);
  ctx.bezierCurveTo(x + 5.8 * s, y - 3.2 * s, x + 6.2 * s, y + 2.6 * s, x + 2.6 * s, y + 5.2 * s);
  ctx.bezierCurveTo(x - 1.2 * s, y + 7 * s, x - 5 * s, y + 4.6 * s, x - 5.4 * s, y + 0.6 * s);
  ctx.closePath();
  paint(ctx, glow(ctx, x + 1.4 * s, y - 1.8 * s, 8 * s, shade(c.body, 0.1), shade(c.body, -0.14)), rgba(shade(c.body, -0.24), 0.55), 0.8);

  // comb
  henComb(ctx, x + 0.6 * s, y - 4.4 * s, s * (c.rooster ? 1.15 : 0.9), c.comb, combLobes);

  // wattle
  ctx.beginPath();
  ctx.moveTo(x - 3.4 * s, y + 3.2 * s);
  ctx.bezierCurveTo(x - 4.6 * s, y + 6 * s, x - 3.2 * s, y + 8.6 * s, x - 1.8 * s, y + 8.2 * s);
  ctx.bezierCurveTo(x - 1.2 * s, y + 7.2 * s, x - 1.4 * s, y + 5 * s, x - 1.8 * s, y + 3.4 * s);
  ctx.closePath();
  paint(ctx, c.comb, rgba(shade(c.comb, -0.28), 0.6), 0.6);

  // beak — upper and lower mandible
  ctx.beginPath();
  ctx.moveTo(x - 4.8 * s, y - 0.6 * s);
  ctx.bezierCurveTo(x - 8.4 * s, y - 0.4 * s, x - 10.6 * s, y + 0.8 * s, x - 10.4 * s, y + 1.8 * s);
  ctx.bezierCurveTo(x - 9.6 * s, y + 2.4 * s, x - 7 * s, y + 2.4 * s, x - 4.6 * s, y + 2 * s);
  ctx.closePath();
  paint(ctx, vgrad(ctx, y - 1, y + 2.4, shade(c.beak, 0.1), shade(c.beak, -0.12)), rgba(shade(c.beak, -0.3), 0.6), 0.6);
  ctx.beginPath();
  ctx.moveTo(x - 4.8 * s, y + 2 * s);
  ctx.bezierCurveTo(x - 7.4 * s, y + 2.4 * s, x - 9.2 * s, y + 2.6 * s, x - 9 * s, y + 3.4 * s);
  ctx.bezierCurveTo(x - 7.6 * s, y + 4.6 * s, x - 5.4 * s, y + 4.4 * s, x - 4.2 * s, y + 3.4 * s);
  ctx.closePath();
  paint(ctx, shade(c.beak, -0.18), null);

  // eye
  ctx.beginPath();
  ctx.arc(x - 1.6 * s, y - 1.2 * s, 1.5 * s, 0, TAU);
  paint(ctx, "#f3e6cf", rgba(shade(c.body, -0.3), 0.5), 0.5);
  ctx.beginPath();
  ctx.ellipse(x - 1.9 * s + look * 0.4, y - 1.2 * s, 0.9 * s, 1.1 * s, 0, 0, TAU);
  paint(ctx, "#221a15", null);
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath();
  ctx.arc(x - 2.2 * s + look * 0.4, y - 1.7 * s, 0.4 * s, 0, TAU);
  ctx.fill();
}

export function drawChicken(ctx: Ctx, o: ChickenOpts) {
  if (o.color.rooster) {
    drawRooster(ctx, o);
    return;
  }
  const c = o.color;
  const s = o.scale ?? 1;
  const bob = o.walking ? Math.abs(Math.sin(o.phase)) * 1.7 : Math.sin(o.t * 2.2) * 0.7;
  const peck = o.pecking ? 0.7 + Math.sin(o.t * 10) * 0.35 : 0;
  const flap = o.fleeing ? Math.sin(o.t * 22) * 0.5 : o.walking ? Math.sin(o.phase) * 0.1 : Math.sin(o.t * 2) * 0.04;

  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(o.facing === "right" ? -s : s, s);
  contact(ctx, 0, 0, 14, 4.6, 0.26);

  chickenLegs(ctx, o.walking || o.fleeing ? Math.sin(o.phase) * 2.6 : 0, bob, c.leg, c.bodyDark);

  // ---- tail feathers ----------------------------------------------
  for (let i = 0; i < 4; i++) {
    strand(
      ctx,
      [
        [8.6, -22.4 - bob],
        [15.6 + i * 0.9, -26.6 - bob - i * 1.4],
        [19.4 + i * 0.6, -32.4 - bob - i * 2.4 + Math.sin(o.t * 3 + i) * 0.3],
      ],
      4.4 - i * 0.4,
      1.2,
    );
    paint(ctx, i > 1 ? c.tail : c.tailLight, rgba(c.tail, 0.4), 0.6);
  }

  // ---- body -------------------------------------------------------
  const bodyGrad = ctx.createLinearGradient(-14, -30, 4, -8);
  bodyGrad.addColorStop(0, c.bodyLight);
  bodyGrad.addColorStop(0.5, c.body);
  bodyGrad.addColorStop(1, c.bodyDark);
  ctx.beginPath();
  ctx.moveTo(-8.6, -27.4 - bob);
  ctx.bezierCurveTo(-14.4, -24.4 - bob, -14.6, -14 - bob, -8.6, -9.4 - bob);
  ctx.bezierCurveTo(-2.6, -5.4 - bob, 7.4, -6.6 - bob, 12.4, -12 - bob);
  ctx.bezierCurveTo(15.8, -16.2 - bob, 14.6, -22.4 - bob, 9.4, -25.6 - bob);
  ctx.bezierCurveTo(3.2, -29 - bob, -3.4, -29.2 - bob, -8.6, -27.4 - bob);
  ctx.closePath();
  paint(ctx, bodyGrad, rgba(c.bodyDark, 0.5), 1);

  // plumage texture clipped to the body
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-8.6, -27.4 - bob);
  ctx.bezierCurveTo(-14.4, -24.4 - bob, -14.6, -14 - bob, -8.6, -9.4 - bob);
  ctx.bezierCurveTo(-2.6, -5.4 - bob, 7.4, -6.6 - bob, 12.4, -12 - bob);
  ctx.bezierCurveTo(15.8, -16.2 - bob, 14.6, -22.4 - bob, 9.4, -25.6 - bob);
  ctx.bezierCurveTo(3.2, -29 - bob, -3.4, -29.2 - bob, -8.6, -27.4 - bob);
  ctx.closePath();
  ctx.clip();
  // breast highlight
  ctx.fillStyle = glow(ctx, -8, -22 - bob, 12, rgba(c.bodyLight, 0.6), rgba(c.bodyLight, 0));
  ctx.fillRect(-20, -32 - bob, 22, 24);
  if (c.pattern === "lace") {
    ctx.strokeStyle = rgba(c.wing, 0.6);
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(-10 + i * 4.2, -14 - bob - (i % 2) * 5, 4.6, -2.4, -0.4);
      ctx.stroke();
    }
    ctx.fillStyle = rgba(c.wing, 0.9);
    ctx.beginPath();
    ctx.ellipse(9.4, -19 - bob, 5.6, 4.4, 0.3, 0, TAU);
    ctx.fill();
  } else if (c.pattern === "speckle") {
    ctx.fillStyle = "rgba(120,96,88,0.3)";
    for (let i = 0; i < 12; i++) {
      const a = i * 2.1;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 8 - 2, -18 - bob + Math.sin(a) * 6, 0.9 + (i % 3) * 0.35, 0, TAU);
      ctx.fill();
    }
  } else if (c.pattern === "sheen") {
    ctx.fillStyle = glow(ctx, 4, -22 - bob, 14, "rgba(96,156,120,0.26)", "rgba(96,156,120,0)");
    ctx.fillRect(-12, -34 - bob, 30, 26);
    ctx.fillStyle = glow(ctx, -6, -22 - bob, 10, "rgba(70,120,150,0.14)", "rgba(70,120,150,0)");
    ctx.fillRect(-18, -32 - bob, 24, 22);
  }
  ctx.restore();

  // ---- wing -------------------------------------------------------
  ctx.save();
  ctx.translate(0.6, -19.4 - bob);
  ctx.rotate(flap);
  ctx.beginPath();
  ctx.moveTo(-6.4, -1.4);
  ctx.bezierCurveTo(-2, -6.4, 5.6, -6.2, 9.4, -1.8);
  ctx.bezierCurveTo(7, 4.4, 0.6, 6.4, -5.2, 4.4);
  ctx.bezierCurveTo(-7, 3.2, -7.4, 0.6, -6.4, -1.4);
  ctx.closePath();
  paint(ctx, vgrad(ctx, -7, 6, shade(c.wing, 0.12), c.wingDark), rgba(c.wingDark, 0.5), 0.8);
  // layered feather tips
  ctx.strokeStyle = rgba(c.bodyLight, 0.35);
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-4.4 + i * 2.6, -2.6);
    ctx.bezierCurveTo(-3 + i * 2.6, 1.4, -1.4 + i * 2.6, 3.6, 0.6 + i * 2.6, 4.4);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-5.6, -1.6);
  ctx.bezierCurveTo(-1.6, -5.4, 4.6, -5.2, 8.2, -1.8);
  ctx.strokeStyle = rgba(c.bodyLight, 0.28);
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  // ---- neck -------------------------------------------------------
  const headY = -31.4 - bob + peck * 7;
  const headX = -10.2 - peck * 2.4;
  tube(
    ctx,
    [
      [-3.4, -23.6 - bob],
      [-6.6, -27 - bob],
      [headX + 2.2, headY + 3.4],
    ],
    [6.8, 5.4, 4.6],
    5,
  );
  paint(ctx, vgrad(ctx, -32, -20, c.body, c.bodyDark), rgba(c.bodyDark, 0.4), 0.8);
  ctx.strokeStyle = rgba(c.hackle, 0.6);
  ctx.lineWidth = 0.9;
  ctx.lineCap = "round";
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-3.4 + i * 1.2, -25.4 - bob);
    ctx.quadraticCurveTo(-6.4 + i * 1.2, -28 - bob, -5.6 + i * 1.2, -30.4 - bob);
    ctx.stroke();
  }

  birdHead(ctx, c, headX, headY, 1, o.fleeing ? 1 : 0, 3);
  ctx.restore();
}

/** Rambo: tall, chesty, scarlet cape over an oil-black body. */
function drawRooster(ctx: Ctx, o: ChickenOpts) {
  const c = o.color;
  const s = (o.scale ?? 1) * 1.18;
  const bob = o.walking ? Math.abs(Math.sin(o.phase)) * 1.8 : Math.sin(o.t * 1.9) * 0.8;
  const peck = o.pecking ? 0.6 + Math.sin(o.t * 9) * 0.3 : 0;
  const flap = o.fleeing ? Math.sin(o.t * 20) * 0.45 : Math.sin(o.t * 1.6) * 0.05;
  const crow = Math.sin(o.t * 2.6) > 0.85 ? 1 : 0;

  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(o.facing === "right" ? -s : s, s);
  contact(ctx, 0, 0, 17, 5.2, 0.3);

  chickenLegs(ctx, o.walking || o.fleeing ? Math.sin(o.phase) * 3 : 0, bob, c.leg, c.bodyDark);

  // ---- sickle tail — the rooster signature ------------------------
  const tail: Array<[number, number, number, number]> = [
    [30.4, -41, 4, 0.8],
    [27.6, -47.4, 3.8, 0.4],
    [22.6, -52.6, 3.6, 0.1],
  ];
  for (const [tx, ty, w, lean] of tail) {
    strand(
      ctx,
      [
        [7.6, -24 - bob],
        [15.4 + lean, -31 - bob],
        [23 + lean * 2, -38 - bob],
        [tx + Math.sin(o.t * 1.4) * 0.6, ty - bob],
      ],
      w,
      0.9,
    );
    paint(ctx, vgrad(ctx, ty - bob, -24 - bob, c.tailLight, c.tail), rgba(c.tail, 0.45), 0.7);
  }
  // long sickle arcing over the whole tail
  strand(
    ctx,
    [
      [8.6, -23 - bob],
      [18, -27 - bob],
      [27, -34 - bob],
      [29.6, -45 - bob],
    ],
    4.2,
    0.9,
  );
  paint(ctx, vgrad(ctx, -46 - bob, -22 - bob, c.tailLight, c.tail), rgba(c.tail, 0.45), 0.7);
  // draping sickle that curls back down behind the legs
  strand(
    ctx,
    [
      [9, -23 - bob],
      [17.6, -27.4 - bob],
      [24.6, -31 - bob],
      [26 - bob, -24.4],
    ],
    3.4,
    0.9,
  );
  paint(ctx, c.wing, rgba(c.wingDark, 0.5), 0.7);

  // ---- body -------------------------------------------------------
  const bodyGrad = ctx.createLinearGradient(-14, -34, 6, -8);
  bodyGrad.addColorStop(0, c.hackle);
  bodyGrad.addColorStop(0.34, c.wing);
  bodyGrad.addColorStop(1, c.body);
  ctx.beginPath();
  ctx.moveTo(-9.4, -31.4 - bob);
  ctx.bezierCurveTo(-15.6, -28.4 - bob, -16, -16.4 - bob, -9.6, -10.6 - bob);
  ctx.bezierCurveTo(-3.4, -5.4 - bob, 7.6, -6.8 - bob, 12.8, -13 - bob);
  ctx.bezierCurveTo(16.4, -17.4 - bob, 15, -24.4 - bob, 9.4, -28.4 - bob);
  ctx.bezierCurveTo(3, -32.6 - bob, -3.6, -33 - bob, -9.4, -31.4 - bob);
  ctx.closePath();
  paint(ctx, bodyGrad, rgba(c.bodyDark, 0.6), 1);

  ctx.save();
  ctx.clip();
  // oil-sheen on the black breast
  ctx.fillStyle = glow(ctx, -4, -24 - bob, 16, "rgba(120,170,140,0.2)", "rgba(120,170,140,0)");
  ctx.fillRect(-20, -36 - bob, 34, 30);
  ctx.fillStyle = glow(ctx, 8, -18 - bob, 12, "rgba(150,120,160,0.16)", "rgba(150,120,160,0)");
  ctx.fillRect(-4, -26 - bob, 26, 22);
  ctx.restore();

  // ---- scarlet hackle cape ----------------------------------------
  ctx.beginPath();
  ctx.moveTo(-12.4, -30.6 - bob);
  ctx.bezierCurveTo(-8, -36.4 - bob, 0.4, -38.4 - bob, 5.4, -34 - bob);
  ctx.bezierCurveTo(2, -30.4 - bob, -2.4, -27.4 - bob, -5.6, -25.4 - bob);
  ctx.bezierCurveTo(-8.4, -26.6 - bob, -11, -28.2 - bob, -12.4, -30.6 - bob);
  ctx.closePath();
  paint(ctx, vgrad(ctx, -38, -25, shade(c.hackle, 0.12), shade(c.hackle, -0.12)), rgba(shade(c.hackle, -0.3), 0.55), 0.8);
  ctx.strokeStyle = rgba(shade(c.hackle, -0.28), 0.4);
  ctx.lineWidth = 0.9;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(-9 + i * 3.4, -32.4 - bob);
    ctx.quadraticCurveTo(-6.4 + i * 3.4, -28.4 - bob, -6 + i * 3.6, -26 - bob);
    ctx.stroke();
  }

  // ---- wing -------------------------------------------------------
  ctx.save();
  ctx.translate(0.4, -19 - bob);
  ctx.rotate(flap);
  ctx.beginPath();
  ctx.moveTo(-6, -2.4);
  ctx.bezierCurveTo(-1.6, -7.4, 6.4, -7, 10, -2.2);
  ctx.bezierCurveTo(7.4, 4.6, 0.4, 6.8, -5, 4.6);
  ctx.bezierCurveTo(-6.8, 3.2, -7, 0, -6, -2.4);
  ctx.closePath();
  paint(ctx, vgrad(ctx, -8, 6, c.wing, c.wingDark), rgba(c.wingDark, 0.55), 0.8);
  ctx.strokeStyle = rgba(c.hackle, 0.4);
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-4 + i * 2.8, -3.4);
    ctx.bezierCurveTo(-2.6 + i * 2.8, 1, -1 + i * 2.8, 3.4, 1 + i * 2.8, 4.4);
    ctx.stroke();
  }
  ctx.restore();

  // ---- neck -------------------------------------------------------
  const headY = -37.4 - bob + peck * 8;
  const headX = -10.4 - peck * 2.6;
  tube(
    ctx,
    [
      [-3.6, -27.4 - bob],
      [-7, -32 - bob],
      [headX + 2.4, headY + 4],
    ],
    [7.6, 6, 4.8],
    5,
  );
  paint(ctx, vgrad(ctx, -38, -24, shade(c.hackle, 0.06), shade(c.hackle, -0.24)), rgba(c.hackle, 0.5), 0.8);
  ctx.strokeStyle = rgba(shade(c.hackle, -0.3), 0.45);
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(-4 + i * 1.6, -29.4 - bob);
    ctx.quadraticCurveTo(-6.6 + i * 1.6, -32.6 - bob, -6 + i * 1.6, -35.4 - bob);
    ctx.stroke();
  }

  birdHead(ctx, c, headX, headY - crow * 1.6, 1.1, o.fleeing ? 1 : 0, 5);
  ctx.restore();
}

/** Soft puff of feathers/dust used when a hen is startled. */
export function dustPuff(ctx: Ctx, x: number, y: number, t: number, color = "rgba(235,220,190,0.7)") {
  for (let i = 0; i < 4; i++) {
    const p = (t + i * 0.25) % 1;
    ctx.globalAlpha = (1 - p) * 0.6;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + Math.cos(i * 2.1 + t * 3) * (6 + p * 12), y - p * 10, 2.6 + p * 4, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/* ------------------------------------------------------------------ */
/* Cake + candles                                                      */
/* ------------------------------------------------------------------ */

export function cake(
  ctx: Ctx,
  x: number,
  y: number,
  s: number,
  t: number,
  candlesLit: number,
  totalCandles: number,
  /** Radians the whole candle cluster tips by — the wind of a puff. */
  lean = 0,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  // plate
  ctx.beginPath();
  ctx.ellipse(0, 11, 42, 10, 0, 0, TAU);
  paint(ctx, glow(ctx, -6, 9, 44, "#fffdf6", "#e6dcc8"), "rgba(150,120,95,0.35)", 1);

  // bottom tier
  ctx.beginPath();
  ctx.moveTo(-36, -8);
  ctx.bezierCurveTo(-36, 4.4, -22, 10.6, 0, 10.6);
  ctx.bezierCurveTo(22, 10.6, 36, 4.4, 36, -8);
  ctx.bezierCurveTo(24, -3, -24, -3, -36, -8);
  ctx.closePath();
  paint(ctx, vgrad(ctx, -8, 10, "#f7dcbc", "#dfae80"), "rgba(150,110,76,0.35)", 1);
  // frosting drips
  ctx.beginPath();
  ctx.moveTo(-36, -8);
  ctx.bezierCurveTo(-24, -3, 24, -3, 36, -8);
  ctx.bezierCurveTo(35, -3, 33, 3, 30, -1);
  ctx.bezierCurveTo(26, 6, 22, -1, 18, 2);
  ctx.bezierCurveTo(14, 8, 9, -1, 4.4, 2);
  ctx.bezierCurveTo(0, 7, -5, 0, -9.4, 2.4);
  ctx.bezierCurveTo(-14, 7, -18, -1, -22, 1.6);
  ctx.bezierCurveTo(-27, 6, -31, -1, -36, -8);
  ctx.closePath();
  paint(ctx, vgrad(ctx, -9, 8, "#fef6e8", "#f1e0c6"), "rgba(170,140,110,0.3)", 0.8);

  // top tier
  ctx.beginPath();
  ctx.moveTo(-24, -26);
  ctx.bezierCurveTo(-24, -14, -14, -8, 0, -8);
  ctx.bezierCurveTo(14, -8, 24, -14, 24, -26);
  ctx.bezierCurveTo(14, -22, -14, -22, -24, -26);
  ctx.closePath();
  paint(ctx, vgrad(ctx, -26, -8, "#f9e3c8", "#e5b992"), "rgba(150,110,76,0.32)", 1);
  ctx.beginPath();
  ctx.moveTo(-24, -26);
  ctx.bezierCurveTo(-14, -22, 14, -22, 24, -26);
  ctx.bezierCurveTo(23, -22, 21, -18, 18, -21);
  ctx.bezierCurveTo(13, -17, 8, -21, 3, -19.4);
  ctx.bezierCurveTo(-2, -17, -8, -21, -13, -19.6);
  ctx.bezierCurveTo(-18, -18, -21, -22, -24, -26);
  ctx.closePath();
  paint(ctx, "#fdf3e4", "rgba(170,140,110,0.25)", 0.7);
  // jam dots
  ctx.fillStyle = "rgba(196,105,74,0.5)";
  for (let i = 0; i < 5; i++) ell(ctx, -17 + i * 8.6, -12, 1.8, 1.3);
  ctx.fill();

  // sprinkles
  const cols = ["#e58c8c", "#8fb4a2", "#e8c46b", "#a98bb5"];
  for (let i = 0; i < 12; i++) {
    const px = -22 + ((i * 37) % 44);
    const py = -22 + ((i * 17) % 10);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(i * 0.7);
    ctx.beginPath();
    ctx.ellipse(0, 0, 1.5, 0.65, 0, 0, TAU);
    paint(ctx, cols[i % cols.length], null);
    ctx.restore();
  }

  // 41 candles in three arcs. A puff tips the whole cluster away: the rotation
  // is taken about the icing, so the little wax bases stay where they are.
  if (lean !== 0) {
    ctx.save();
    ctx.translate(0, -26);
    ctx.rotate(lean);
    ctx.translate(0, 26);
  }
  const shown = Math.min(totalCandles, 41);
  for (let i = 0; i < shown; i++) {
    const ring = i < 14 ? 0 : i < 28 ? 1 : 2;
    const idx = i - (ring === 0 ? 0 : ring === 1 ? 14 : 28);
    const count = ring === 0 ? 14 : ring === 1 ? 14 : 13;
    const ang = (idx / count) * TAU + ring * 0.3;
    const rad = 7 + ring * 6.4;
    const cx = Math.cos(ang) * rad * 1.35;
    const cy = -26 + Math.sin(ang) * rad * 0.34;
    ctx.strokeStyle = colorsFor(i);
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx, cy - 8);
    ctx.stroke();
    if (i < candlesLit) {
      flame(ctx, cx, cy - 8, 6 + Math.sin(t * 10 + i) * 1.2, t, i);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const gr = glow(ctx, cx, cy - 11, 13, "rgba(255,210,120,0.14)", "rgba(255,180,90,0)");
      ctx.fillStyle = gr;
      ctx.fillRect(cx - 13, cy - 24, 26, 26);
      ctx.restore();
    } else {
      ctx.strokeStyle = "rgba(90,70,60,0.5)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 8);
      ctx.quadraticCurveTo(cx + 3, cy - 12, cx + 1, cy - 15);
      ctx.stroke();
    }
  }
  if (lean !== 0) ctx.restore();
  ctx.restore();
}

function colorsFor(i: number) {
  const cols = ["#e2857f", "#8fb4a2", "#e8c46b", "#a98bb5", "#7fa7c9"];
  return cols[i % cols.length];
}

export function candleHalo(ctx: Ctx, x: number, y: number, t: number) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const r = 78 + Math.sin(t * 3) * 6;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, "rgba(255,196,110,0.17)");
  g.addColorStop(1, "rgba(255,180,90,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Belma — brindle Mountain Cur                                       */
/* ------------------------------------------------------------------ */

export interface DogOpts {
  x: number;
  y: number;
  t: number;
  facing: "left" | "right";
  walking?: boolean;
  phase?: number;
  sitting?: boolean;
  sniffing?: boolean;
  barking?: boolean;
  herding?: boolean;
  panting?: boolean;
  partyHat?: boolean;
  scale?: number;
}

const DOG = {
  coat: "#b28658",
  coatLight: "#d3ae7e",
  coatDark: "#7b5636",
  coatDeep: "#3d291b",
  stripe: "#2c1f17",
  tan: "#c99a62",
  tanLight: "#e5c493",
  cream: "#fbf6e9",
  nose: "#2b2320",
  eye: "#5c3d21",
  bandana: "#b64d45",
  bandanaDark: "#8b3733",
};

/** Deep-chested, tucked-up torso with a proper withers and croup. */
function dogBodyPath(ctx: Ctx, b: number) {
  ctx.beginPath();
  ctx.moveTo(-17.4, -42.6 + b);
  ctx.bezierCurveTo(-21.2, -37.4 + b, -20.6, -29.4 + b, -16.2, -26.6 + b);
  ctx.bezierCurveTo(-10.4, -23 + b, -2.4, -25 + b, 5.4, -26.4 + b);
  ctx.bezierCurveTo(10.4, -27.4 + b, 14.2, -28.6 + b, 17.6, -30.2 + b);
  ctx.bezierCurveTo(22.4, -31.6 + b, 24.4, -35.8 + b, 22.8, -40.4 + b);
  ctx.bezierCurveTo(21.8, -44.8 + b, 17.4, -47.6 + b, 10.4, -48.2 + b);
  ctx.bezierCurveTo(1.4, -49 + b, -8.6, -47.6 + b, -14.4, -45.2 + b);
  ctx.bezierCurveTo(-16, -44.4 + b, -17, -43.6 + b, -17.4, -42.6 + b);
  ctx.closePath();
}

function dogBrindle(ctx: Ctx, b: number, alpha = 0.86) {
  // Belma's fawn coat is threaded with fine, broken black brindle. Keep the
  // streaks narrow and irregular: at game size they should read as fur, not
  // as stripes painted over the body.
  ctx.strokeStyle = rgba(DOG.stripe, alpha * 0.58);
  ctx.lineWidth = 2.1;
  ctx.lineCap = "round";
  for (let i = 0; i < 13; i++) {
    const sx = -17 + i * 3.5 + (i % 3) * 0.7;
    const wob = i % 2 === 0 ? 1 : -0.7;
    ctx.beginPath();
    ctx.moveTo(sx, -49 + b);
    ctx.bezierCurveTo(sx + 2.2 * wob, -42 + b, sx + 3 * wob, -32 + b, sx - 1.2 * wob, -19.4 + b);
    ctx.stroke();
  }
  // short broken marks break up the long streaks
  ctx.strokeStyle = rgba(DOG.stripe, alpha * 0.4);
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 9; i++) {
    const sx = -15.4 + i * 4.8;
    const sy = -44 + (i % 4) * 5.2 + b;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + 1.2, sy + 2.4, sx - 0.4, sy + 4.8);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba(DOG.coatLight, 0.22);
  ctx.lineWidth = 1.8;
  for (let i = 0; i < 9; i++) {
    const sx = -14 + i * 4.8;
    ctx.beginPath();
    ctx.moveTo(sx, -47.4 + b);
    ctx.bezierCurveTo(sx + 1.8, -40 + b, sx + 2, -31 + b, sx - 1, -21 + b);
    ctx.stroke();
  }
}

function dogPaw(ctx: Ctx, x: number, y: number, col: string, flip: number) {
  ctx.beginPath();
  ctx.moveTo(x - 4.6, y + 0.4);
  ctx.bezierCurveTo(x - 5.4, y - 2.8, x - 1.4, y - 3.6, x + 2.2, y - 2.8);
  ctx.bezierCurveTo(x + 4.8, y - 2, x + 5.2, y + 0.2, x + 4, y + 1);
  ctx.bezierCurveTo(x + 1.8, y + 2.2, x - 3, y + 2.2, x - 4.6, y + 0.4);
  ctx.closePath();
  paint(ctx, col, "rgba(46,32,22,0.28)", 0.7);
  ctx.strokeStyle = "rgba(46,32,22,0.22)";
  ctx.lineWidth = 0.55;
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.moveTo(x - 1 + i * 2.4 + flip * 0.4, y - 2.6);
    ctx.lineTo(x - 0.4 + i * 2.4 + flip * 0.4, y + 0.6);
    ctx.stroke();
  }
}

function dogLeg(ctx: Ctx, joints: P[], widths: number[], col: string | CanvasGradient, paw: string, flip: number) {
  tube(ctx, joints, widths, 6);
  paint(ctx, col, "rgba(44,30,20,0.32)", 0.9);
  const end = joints[joints.length - 1];
  dogPaw(ctx, end[0], end[1], paw, flip);
}

export function drawDog(ctx: Ctx, o: DogOpts) {
  const s = o.scale ?? 1;
  const walking = !!o.walking;
  const step = walking ? Math.sin(o.phase ?? 0) : 0;
  const b = walking ? Math.abs(step) * 1.4 : Math.sin(o.t * 1.5) * 0.7;
  const wagSpeed = o.herding ? 15 : o.barking ? 11 : 6;
  const wag = Math.sin(o.t * wagSpeed) * (o.sitting ? 0.3 : 0.62);
  const sniff = o.sniffing ? 4.6 + Math.sin(o.t * 6) * 1.6 : 0;
  const earsBack = !!o.herding || !!o.barking;

  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(o.facing === "right" ? -s : s, s);
  contact(ctx, 0, 0, 26, 7.2, 0.32);

  if (o.sitting) {
    drawSittingDog(ctx, o, b, wag, sniff, earsBack);
    ctx.restore();
    return;
  }

  // ---- far legs ---------------------------------------------------
  dogLeg(
    ctx,
    [
      [-15.4, -40 + b],
      [-16 - step * 1.6, -30 + b],
      [-15.6, -17],
      [-16.4 + step * 3, -2],
    ],
    [4.8, 3.3, 2.6, 2.4],
    DOG.coatDark,
    rgba(DOG.cream, 0.72),
    -1,
  );
  dogLeg(
    ctx,
    [
      [16.4, -36 + b],
      [13 + step * 1.4, -28 + b],
      [16.2, -17],
      [14 + step * 3, -2],
    ],
    [7.2, 4.6, 3.1, 2.7],
    shade(DOG.coatDark, -0.03),
    rgba(DOG.cream, 0.66),
    1,
  );

  // ---- tail -------------------------------------------------------
  const tailUp = o.herding ? -2 : 6;
  const tail: P[] = [
    [18.4, -41 + b],
    [25.8, -43 - tailUp * 0.35 + b],
    [32.2 + wag * 2.2, -52 - tailUp * 0.55 + b],
    [30.6 + wag * 5, -62 - tailUp + b],
  ];
  strand(ctx, tail, 3.8, 1);
  paint(ctx, vgrad(ctx, -62 + b, -40 + b, DOG.coatLight, DOG.coatDark), "rgba(44,30,20,0.34)", 0.9);
  // the brindle follows the tail too, clipped to its own silhouette
  ctx.save();
  strand(ctx, tail, 3.8, 1);
  ctx.clip();
  ctx.strokeStyle = rgba(DOG.stripe, 0.34);
  ctx.lineWidth = 1.8;
  for (let i = 0; i < 4; i++) {
    const ty = -47 - i * 4.2 + b;
    ctx.beginPath();
    ctx.moveTo(20.4 + i * 2.4, ty);
    ctx.quadraticCurveTo(26.4 + i * 2, ty - 2.6, 31 + i * 1.2, ty - 4.2);
    ctx.stroke();
  }
  ctx.restore();
  // white tip hugging the last stretch of the tail
  strand(
    ctx,
    [
      [32.6 + wag * 3.4, -56.2 - tailUp * 0.7 + b],
      [31.4 + wag * 4.4, -59.2 - tailUp * 0.86 + b],
      [30.6 + wag * 5, -62 - tailUp + b],
    ],
    2.2,
    1,
  );
  paint(ctx, DOG.cream, null);

  // ---- body -------------------------------------------------------
  const bg = ctx.createLinearGradient(-18, -49 + b, 4, -18 + b);
  bg.addColorStop(0, DOG.coatLight);
  bg.addColorStop(0.42, DOG.coat);
  bg.addColorStop(1, DOG.coatDark);
  dogBodyPath(ctx, b);
  paint(ctx, bg, "rgba(40,26,16,0.4)", 1.1);

  ctx.save();
  dogBodyPath(ctx, b);
  ctx.clip();
  dogBrindle(ctx, b);
  ctx.fillStyle = glow(ctx, -11, -40 + b, 14, "rgba(255,240,214,0.24)", "rgba(255,240,214,0)");
  ctx.fillRect(-26, -52 + b, 30, 30);
  ctx.fillStyle = "rgba(40,26,16,0.26)";
  ctx.beginPath();
  ctx.ellipse(12, -26 + b, 13, 8, 0.12, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "rgba(40,26,16,0.16)";
  ctx.beginPath();
  ctx.ellipse(-2, -21 + b, 17, 5, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba(DOG.cream, 0.24);
  ctx.beginPath();
  ctx.ellipse(4, -22.4 + b, 12, 5.6, 0.1, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba(DOG.cream, 0.22);
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    ctx.moveTo(-14 + i * 4, -20.4 + b);
    ctx.quadraticCurveTo(-13.4 + i * 4, -18.6 + b, -12.6 + i * 4, -17.8 + b);
    ctx.stroke();
  }
  ctx.restore();

  // white chest / bib — the broad front the photo's collar sits against
  ctx.beginPath();
  ctx.moveTo(-18.2, -43.2 + b);
  ctx.bezierCurveTo(-22.2, -36.6 + b, -21.8, -28.8 + b, -17.2, -24.8 + b);
  ctx.bezierCurveTo(-15.2, -28.6 + b, -15.4, -35.6 + b, -14.6, -42.8 + b);
  ctx.closePath();
  paint(ctx, rgba(DOG.cream, 0.97), null);
  ctx.fillStyle = "rgba(255,255,255,0.2)";
  ctx.beginPath();
  ctx.ellipse(-17.8, -37.8 + b, 2.8, 5.2, 0.16, 0, TAU);
  ctx.fill();

  // ---- near legs --------------------------------------------------
  dogLeg(
    ctx,
    [
      [-11.2, -41 + b],
      [-10.4, -30 + b],
      [-11.6, -17],
      [-12.4 - step * 3, -2],
    ],
    [5.4, 3.9, 2.9, 2.6],
    vgrad(ctx, -42, -4, DOG.tan, DOG.coatDark),
    DOG.cream,
    -1,
  );
  dogLeg(
    ctx,
    [
      [13.4, -38 + b],
      [9.8, -28 + b],
      [13.2, -17],
      [11 - step * 3, -2],
    ],
    [7.8, 4.8, 3.2, 2.8],
    vgrad(ctx, -39, -3, DOG.coat, DOG.coatDark),
    DOG.cream,
    1,
  );
  ctx.strokeStyle = rgba(DOG.tanLight, 0.5);
  ctx.lineWidth = 1;
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.moveTo(12.4 + i, -18);
    ctx.quadraticCurveTo(11 + i, -13, 12.2 + i, -9);
    ctx.stroke();
  }

  // ---- neck -------------------------------------------------------
  const headX = -24.2 + (o.sniffing ? -2.4 : 0);
  const headY = -51.4 + b + sniff;
  tube(
    ctx,
    [
      [-12.4, -40 + b],
      [-16.6, -44.4 + b],
      [headX + 4.4, headY + 4.4],
    ],
    [9.2, 7.4, 6.4],
    5,
  );
  paint(ctx, vgrad(ctx, -52 + b, -38 + b, DOG.coat, DOG.coatDark), "rgba(40,26,16,0.35)", 0.9);
  // ruff of longer fur along the throat
  ctx.strokeStyle = rgba(DOG.cream, 0.5);
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(-15.4 + i * 2.2, -38.4 + b);
    ctx.quadraticCurveTo(-17.4 + i * 2.2, -34.6 + b, -15.6 + i * 2.2, -31.6 + b);
    ctx.stroke();
  }

  // ---- head -------------------------------------------------------
  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate(o.barking ? -0.16 : o.sniffing ? 0.3 : Math.sin(o.t * 1.3) * 0.03);
  drawDogHead(ctx, o, earsBack);
  ctx.restore();

  ctx.restore();
}

function drawDogHead(ctx: Ctx, o: DogOpts, earsBack: boolean) {
  // far ear, tucked behind the skull
  ctx.save();
  ctx.translate(4.4, -6.6);
  ctx.rotate(earsBack ? -0.34 : 0.14 + Math.sin(o.t * 2.1) * 0.05);
  strand(ctx, [[0, 0], [3.2, 3.6], [3, 8.6], [1.4, 12.4]], 3.6, 1.1);
  paint(ctx, DOG.coatDeep, "rgba(40,26,16,0.35)", 0.8);
  ctx.restore();

  // ---- skull: brow, cheek and jaw, with a clear stop at the muzzle ---
  ctx.beginPath();
  ctx.moveTo(6.4, 3.2);
  ctx.bezierCurveTo(9.6, -1.8, 8.2, -7.8, 2.4, -9.6);
  ctx.bezierCurveTo(-1.8, -10.8, -5.8, -9.6, -7.8, -6.8);
  ctx.bezierCurveTo(-9.4, -4.6, -12.4, -2.8, -15.4, -1.6);
  ctx.bezierCurveTo(-18.4, -0.4, -20.2, 1.4, -19.8, 3.4);
  ctx.bezierCurveTo(-19.4, 5.4, -17.2, 6.4, -14.4, 6.4);
  ctx.bezierCurveTo(-10.8, 6.4, -7.4, 7, -4.2, 7.6);
  ctx.bezierCurveTo(-0.4, 8.2, 3.6, 6.6, 6.4, 3.2);
  ctx.closePath();
  paint(ctx, glow(ctx, -2, -4, 12, DOG.coatLight, DOG.coat), "rgba(40,26,16,0.4)", 1);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(6.4, 3.2);
  ctx.bezierCurveTo(9.6, -1.8, 8.2, -7.8, 2.4, -9.6);
  ctx.bezierCurveTo(-1.8, -10.8, -5.8, -9.6, -7.8, -6.8);
  ctx.bezierCurveTo(-9.4, -4.6, -12.4, -2.8, -15.4, -1.6);
  ctx.bezierCurveTo(-18.4, -0.4, -20.2, 1.4, -19.8, 3.4);
  ctx.bezierCurveTo(-19.4, 5.4, -17.2, 6.4, -14.4, 6.4);
  ctx.bezierCurveTo(-10.8, 6.4, -7.4, 7, -4.2, 7.6);
  ctx.bezierCurveTo(-0.4, 8.2, 3.6, 6.6, 6.4, 3.2);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = glow(ctx, -2.4, -4.2, 13, rgba(DOG.stripe, 0.34), rgba(DOG.stripe, 0));
  ctx.fillRect(-16, -16, 28, 22);
  ctx.strokeStyle = rgba(DOG.stripe, 0.46);
  ctx.lineWidth = 1.7;
  ctx.lineCap = "round";
  for (let i = 0; i < 4; i++) {
    const sx = -5.4 + i * 3.2;
    ctx.beginPath();
    ctx.moveTo(sx, -10.6);
    ctx.quadraticCurveTo(sx + 1.6, -3.4, sx - 0.6, 7);
    ctx.stroke();
  }
  // brow / eye socket shading
  ctx.fillStyle = "rgba(60,38,24,0.3)";
  ctx.beginPath();
  ctx.ellipse(-3.4, -2.4, 6.2, 4.4, -0.16, 0, TAU);
  ctx.fill();
  ctx.restore();

  // tan muzzle, masked inside the profile so the wedge stays one shape
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(6.4, 3.2);
  ctx.bezierCurveTo(9.6, -1.8, 8.2, -7.8, 2.4, -9.6);
  ctx.bezierCurveTo(-1.8, -10.8, -5.8, -9.6, -7.8, -6.8);
  ctx.bezierCurveTo(-9.4, -4.6, -12.4, -2.8, -15.4, -1.6);
  ctx.bezierCurveTo(-18.4, -0.4, -20.2, 1.4, -19.8, 3.4);
  ctx.bezierCurveTo(-19.4, 5.4, -17.2, 6.4, -14.4, 6.4);
  ctx.bezierCurveTo(-10.8, 6.4, -7.4, 7, -4.2, 7.6);
  ctx.bezierCurveTo(-0.4, 8.2, 3.6, 6.6, 6.4, 3.2);
  ctx.closePath();
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(-3.6, -1.8);
  ctx.bezierCurveTo(-9.6, -1.4, -16, 0.2, -20.6, 2.6);
  ctx.bezierCurveTo(-20, 5.6, -16.6, 7.2, -13.4, 7.2);
  ctx.bezierCurveTo(-9.6, 7.2, -6.2, 5.8, -3.8, 3.4);
  ctx.closePath();
  paint(ctx, vgrad(ctx, -2, 7, shade(DOG.tan, 0.08), shade(DOG.tan, -0.16)), null);
  ctx.strokeStyle = rgba(DOG.stripe, 0.16);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-4, -1.8);
  ctx.quadraticCurveTo(-11, -0.8, -18.8, 0.8);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-19, 4.8);
  ctx.bezierCurveTo(-16, 7.8, -9.6, 8.8, -4.6, 7.4);
  ctx.bezierCurveTo(-10, 9.8, -16.4, 8.8, -19, 4.8);
  ctx.closePath();
  paint(ctx, rgba(DOG.cream, 0.5), null);
  ctx.restore();

  // brow dots and the white blaze running down the bridge
  ctx.fillStyle = rgba(DOG.tan, 0.8);
  ctx.beginPath();
  ctx.arc(-4.4, -4.4, 1.4, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(1.6, -4.8, 1.1, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-1.2, -9.6);
  ctx.bezierCurveTo(-3, -5.6, -3.8, -1.6, -3.6, 1.2);
  ctx.bezierCurveTo(-2.2, 0.6, -1.2, -1.6, -1, -4.6);
  ctx.bezierCurveTo(-0.8, -7, -0.2, -8.8, -1.2, -9.6);
  ctx.closePath();
  paint(ctx, rgba(DOG.cream, 0.85), null);

  // nose leather at the tip of the wedge
  ctx.beginPath();
  ctx.moveTo(-17.4, 1.4);
  ctx.bezierCurveTo(-20.8, 1.2, -22, 3.4, -21.2, 5.2);
  ctx.bezierCurveTo(-20.4, 6.8, -18.2, 6.6, -17.4, 5.2);
  ctx.bezierCurveTo(-16.6, 4, -16.6, 2.2, -17.4, 1.4);
  ctx.closePath();
  paint(ctx, glow(ctx, -19.4, 3.4, 5, "#4b4038", "#221b18"), "rgba(20,14,10,0.5)", 0.6);
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.beginPath();
  ctx.ellipse(-19.8, 3, 1.25, 0.75, -0.2, 0, TAU);
  ctx.fill();

  // mouth line, lower lip and tongue
  ctx.strokeStyle = "rgba(60,38,26,0.55)";
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-19, 5.6);
  ctx.bezierCurveTo(-15.6, 7.8, -10.4, 8, -5.6, 6.8);
  ctx.stroke();
  if (o.panting || o.barking) {
    ctx.beginPath();
    ctx.moveTo(-16.8, 6.4);
    ctx.bezierCurveTo(-16.4, 10.6, -13.8, 12, -12.4, 9.6);
    ctx.bezierCurveTo(-11.8, 8.2, -12.8, 6.8, -13.8, 6.6);
    ctx.closePath();
    paint(ctx, vgrad(ctx, 6, 12, "#e79a97", "#c76f6f"), "rgba(120,60,58,0.35)", 0.6);
    ctx.strokeStyle = "rgba(150,80,76,0.35)";
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(-15, 7.2);
    ctx.lineTo(-14.8, 9.8);
    ctx.stroke();
  }

  // eye
  ctx.beginPath();
  ctx.moveTo(-6.6, -0.8);
  ctx.bezierCurveTo(-5.6, -2.8, -2.4, -3, -1.2, -0.8);
  ctx.bezierCurveTo(-1.8, 1.2, -5.6, 1.4, -6.6, -0.8);
  ctx.closePath();
  paint(ctx, DOG.cream, "rgba(50,32,20,0.45)", 0.6);
  ctx.save();
  ctx.clip();
  const ig = ctx.createRadialGradient(-3.8, -1.6, 0.3, -3.8, -0.8, 2.8);
  ig.addColorStop(0, "#9a6b3c");
  ig.addColorStop(1, DOG.eye);
  ctx.fillStyle = ig;
  ctx.beginPath();
  ctx.ellipse(-3.8, -0.9, 2, 2.2, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#1d150f";
  ctx.beginPath();
  ctx.ellipse(-3.8, -0.9, 1, 1.6, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.beginPath();
  ctx.arc(-4.5, -1.8, 0.75, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "rgba(50,32,20,0.62)";
  ctx.lineWidth = 1.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-7.4, -3.2);
  ctx.quadraticCurveTo(-4.6, -4.8, -1.4, -3.4);
  ctx.stroke();

  // near ear — a folded triangular flap that hangs beside the cheek
  ctx.save();
  ctx.translate(2.8, -5.2);
  ctx.rotate(earsBack ? -0.62 : 0.06 + Math.sin(o.t * 2.5) * 0.07);
  ctx.beginPath();
  ctx.moveTo(-3.4, -2.4);
  ctx.bezierCurveTo(0.4, -4.4, 4.6, -2.6, 5, 1.6);
  ctx.bezierCurveTo(5.4, 6.4, 4, 11.4, 1.6, 14.2);
  ctx.bezierCurveTo(-1, 12.8, -3, 8.6, -3.4, 4.4);
  ctx.bezierCurveTo(-3.7, 1.6, -3.9, -0.8, -3.4, -2.4);
  ctx.closePath();
  paint(ctx, vgrad(ctx, -4, 14, shade(DOG.coat, 0.04), DOG.coatDeep), "rgba(40,26,16,0.45)", 1);
  ctx.beginPath();
  ctx.moveTo(-1.2, -0.6);
  ctx.bezierCurveTo(1.4, -1.6, 2.8, 0.4, 2.8, 3.6);
  ctx.bezierCurveTo(2.8, 7.2, 1.8, 10.4, 0.8, 11.8);
  ctx.bezierCurveTo(-0.4, 9.2, -1.2, 4.6, -1.2, -0.6);
  ctx.closePath();
  paint(ctx, rgba(DOG.tanLight, 0.34), null);
  ctx.restore();

  // whiskers
  ctx.strokeStyle = "rgba(255,250,240,0.42)";
  ctx.lineWidth = 0.5;
  ctx.lineCap = "round";
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-15 + i * 0.3, 4.6 + i * 0.8);
    ctx.quadraticCurveTo(-18.4 - i * 0.4, 4.2 + i * 1.6, -21.4 - i * 0.2, 3.6 + i * 2.4);
    ctx.stroke();
  }

  // collar
  ctx.beginPath();
  ctx.moveTo(-6.6, 5.4);
  ctx.bezierCurveTo(-3, 7.2, 1.2, 6.8, 4.6, 4.6);
  ctx.bezierCurveTo(5, 7, 1.2, 9, -3, 8.8);
  ctx.bezierCurveTo(-5.8, 8.6, -7.2, 7.4, -6.6, 5.4);
  ctx.closePath();
  paint(ctx, "#4f3a2b", "rgba(30,20,14,0.4)", 0.7);

  // bandana
  ctx.beginPath();
  ctx.moveTo(-4.8, 7.8);
  ctx.bezierCurveTo(-0.8, 9, 3, 8.4, 5.6, 7);
  ctx.bezierCurveTo(6.8, 12.4, 4.8, 17.4, 1.4, 19.4);
  ctx.bezierCurveTo(-1.6, 16.6, -3.8, 12.2, -4.8, 7.8);
  ctx.closePath();
  paint(ctx, vgrad(ctx, 7, 19, DOG.bandana, DOG.bandanaDark), "rgba(80,30,28,0.4)", 0.8);
  ctx.fillStyle = "rgba(250,238,214,0.72)";
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(-2 + (i % 2) * 3.6, 10.8 + Math.floor(i / 2) * 3.2, 0.85, 0, TAU);
    ctx.fill();
  }

  if (o.partyHat) drawPartyHat(ctx, -1, -11, 0.58, o.t);
}

function drawSittingDog(ctx: Ctx, o: DogOpts, b: number, wag: number, sniff: number, earsBack: boolean) {
  // haunches
  ctx.beginPath();
  ctx.moveTo(2.6, -3.4);
  ctx.bezierCurveTo(1.4, -18, 6.4, -29.4, 14, -29);
  ctx.bezierCurveTo(21.4, -28.6, 23.6, -16, 19.4, -4.4);
  ctx.bezierCurveTo(13.4, -1, 6.6, -0.6, 2.6, -3.4);
  ctx.closePath();
  paint(ctx, vgrad(ctx, -29, -1, DOG.coat, DOG.coatDark), "rgba(40,26,16,0.38)", 1);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(2.6, -3.4);
  ctx.bezierCurveTo(1.4, -18, 6.4, -29.4, 14, -29);
  ctx.bezierCurveTo(21.4, -28.6, 23.6, -16, 19.4, -4.4);
  ctx.bezierCurveTo(13.4, -1, 6.6, -0.6, 2.6, -3.4);
  ctx.closePath();
  ctx.clip();
  dogBrindle(ctx, 22, 0.58);
  ctx.restore();

  // tail sweeping out behind
  strand(ctx, [[17.4, -12], [25.4, -13 + wag * 1.6], [28.6 + wag * 3, -5.4], [24.4 + wag * 5, 1.4]], 4.4, 1.2);
  paint(ctx, vgrad(ctx, -13, 1, DOG.coat, DOG.coatDark), "rgba(40,26,16,0.34)", 0.9);
  strand(ctx, [[26 + wag * 4, -1.4], [24.4 + wag * 5, 1.4]], 2.5, 1.2);
  paint(ctx, DOG.cream, null);

  // upright chest
  ctx.beginPath();
  ctx.moveTo(-10.4, -4.4);
  ctx.bezierCurveTo(-14.6, -18, -13.4, -32, -3.4, -37.4);
  ctx.bezierCurveTo(5.6, -38.4, 11.6, -29, 12.4, -6.4);
  ctx.bezierCurveTo(4.6, -1.4, -3.4, -1.6, -10.4, -4.4);
  ctx.closePath();
  paint(ctx, vgrad(ctx, -38, -2, DOG.coat, DOG.coatDark), "rgba(40,26,16,0.4)", 1);
  ctx.save();
  ctx.clip();
  dogBrindle(ctx, 32, 0.62);
  ctx.restore();

  // white bib
  ctx.beginPath();
  ctx.moveTo(-9.4, -33.4);
  ctx.bezierCurveTo(-13.4, -24, -12.4, -12, -8, -6.4);
  ctx.bezierCurveTo(-2.4, -3.4, 2.6, -4, 4.6, -7.4);
  ctx.bezierCurveTo(3, -19, 1.4, -28, -2, -34.4);
  ctx.closePath();
  paint(ctx, rgba(DOG.cream, 0.95), null);

  // front legs
  for (const px of [-8, 2.4]) {
    dogLeg(ctx, [[px, -20], [px - 0.6, -11], [px - 0.4, -2.4]], [4.2, 3.2, 2.8], vgrad(ctx, -20, -2, DOG.tan, DOG.coatDark), DOG.cream, -1);
  }

  const headY = -41 + b * 0.4 + sniff;
  ctx.save();
  ctx.translate(-5.4, headY);
  ctx.rotate(o.barking ? -0.22 : sniff * 0.03);
  drawDogHead(ctx, o, earsBack);
  ctx.restore();
}

function drawPartyHat(ctx: Ctx, x: number, y: number, s: number, t: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.rotate(-0.16 + Math.sin(t * 1.6) * 0.03);
  ctx.beginPath();
  ctx.moveTo(-9, 0);
  ctx.bezierCurveTo(-5, -1.6, 5, -1.6, 9, 0);
  ctx.bezierCurveTo(5.4, -8, 2, -16, 0, -22);
  ctx.bezierCurveTo(-2, -16, -5.4, -8, -9, 0);
  ctx.closePath();
  paint(ctx, vgrad(ctx, -22, 0, "#efb352", "#d1952f"), "rgba(140,96,30,0.4)", 0.8);
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.translate(-4.4 + i * 4.4, -4 - i * 5.4);
    ctx.rotate(-0.5);
    ctx.beginPath();
    ctx.ellipse(0, 0, 3, 1.1, 0, 0, TAU);
    paint(ctx, "#c4694a", null);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, -23, 2.6, 0, TAU);
  paint(ctx, "#f8e9c8", null);
  ctx.restore();
}

/** Loop used by the finale to know how wide the cake glow should be. */
export function clampCandles(v: number) {
  return Math.max(0, Math.min(41, v));
}
