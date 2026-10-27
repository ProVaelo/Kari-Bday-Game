/**
 * Character rendering. Everything is drawn with canvas paths so each
 * character can squash, blink, swish and walk — no sprite sheets.
 */
import { type Ctx, TAU, ell, flame, heart, rgba, rrect, shade, shadow, clamp } from "./paint";

export type Facing = "down" | "up" | "left" | "right";
export type CatKind = "orange" | "tuxedo" | "calico" | "gray" | "persian";
export type CarryItem = "lasagna" | "wand" | null;

const OUTLINE = "rgba(58,38,28,0.55)";
const INK = "#3a2a22";
const SKIN = "#eec19a";
const SKIN_DARK = "#d79f74";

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
  const step = o.moving ? Math.sin(o.phase) : 0;
  const bob = o.moving ? Math.abs(Math.sin(o.phase)) * 1.8 : Math.sin(o.t * 1.7) * 0.8;
  const swingA = o.moving ? step * 7 : Math.sin(o.t * 1.4) * 1.2;
  const swingB = o.moving ? -step * 7 : -Math.sin(o.t * 1.4) * 1.2;

  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(s, s);
  shadow(ctx, 0, 0, 20, 7.5, 0.25);

  const dirX = o.facing === "left" ? -1 : o.facing === "right" ? 1 : 0;

  // ---- legs -------------------------------------------------------
  ctx.lineCap = "round";
  for (const [i, swing] of [swingB, swingA].entries()) {
    ctx.save();
    ctx.translate(i === 0 ? -4.5 : 4.5, -26 - bob);
    ctx.rotate((swing * Math.PI) / 180);
    ctx.fillStyle = "#4b5f7a";
    rrect(ctx, -3.6, 0, 7.2, 24, 3.4);
    ctx.fill();
    ctx.fillStyle = "#3c4c62";
    rrect(ctx, -3.6, 16, 7.2, 8, 3);
    ctx.fill();
    ctx.fillStyle = "#6b4630";
    rrect(ctx, -4.2, 22, 8.8, 5.4, 2.6);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    rrect(ctx, -3.4, 24.6, 6.4, 2, 1);
    ctx.fill();
    ctx.restore();
  }

  // ---- torso ------------------------------------------------------
  ctx.save();
  ctx.translate(0, -bob);
  // cream blouse
  ctx.fillStyle = "#f7e7c9";
  rrect(ctx, -11, -58, 22, 34, 9);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // jeans waistband
  ctx.fillStyle = "#4b5f7a";
  rrect(ctx, -10, -31, 20, 7, 3);
  ctx.fill();

  // open cardigan
  const cg = ctx.createLinearGradient(0, -60, 0, -24);
  cg.addColorStop(0, "#d1785a");
  cg.addColorStop(1, "#b25a3f");
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.moveTo(-12, -59);
  ctx.quadraticCurveTo(-17, -46, -14, -28);
  ctx.lineTo(-6, -27);
  ctx.quadraticCurveTo(-8, -44, -6, -58);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(12, -59);
  ctx.quadraticCurveTo(17, -46, 14, -28);
  ctx.lineTo(6, -27);
  ctx.quadraticCurveTo(8, -44, 6, -58);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(90,48,34,0.35)";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // little knit texture
  ctx.strokeStyle = "rgba(255,220,195,0.22)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(-13 + i * 0.4, -50 + i * 5);
    ctx.lineTo(-7, -50 + i * 5);
    ctx.stroke();
  }

  // necklace
  ctx.strokeStyle = "#e3b85c";
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(0, -56, 5.4, 0.35, Math.PI - 0.35);
  ctx.stroke();
  ctx.fillStyle = "#f0c96b";
  ctx.beginPath();
  ctx.arc(0, -50.4, 1.5, 0, TAU);
  ctx.fill();

  // ---- arms -------------------------------------------------------
  const carry = o.carrying ?? null;
  // back arm
  ctx.save();
  ctx.translate(-11, -55);
  ctx.rotate(((o.wave ? -150 : swingB * 1.2) * Math.PI) / 180);
  drawArm(ctx, false);
  ctx.restore();
  // front arm
  ctx.save();
  ctx.translate(11, -55);
  const raise = o.wave ? -152 + Math.sin(o.t * 9) * 16 : swingA * 1.2;
  ctx.rotate((raise * Math.PI) / 180);
  drawArm(ctx, false);
  if (o.wave) {
    ctx.save();
    ctx.translate(0, 17);
    ctx.fillStyle = SKIN;
    ctx.beginPath();
    ctx.arc(0, 0, 4.4, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  if (carry === "lasagna") drawLasagna(ctx, 15, -38, 1);
  if (carry === "wand") drawWand(ctx, 19, -30, o.t);

  // ---- head -------------------------------------------------------
  const headY = -72 - bob;
  ctx.save();
  ctx.translate(0, headY);
  const tilt = o.moving ? Math.sin(o.phase) * 0.035 : Math.sin(o.t * 1.2) * 0.03;
  ctx.rotate(tilt);

  if (side) {
    drawKariSideHead(ctx, dirX, o);
    ctx.restore(); // head
    ctx.restore(); // torso
    ctx.restore(); // root
    return;
  }

  if (back) {
    // back of the head: hair only, with bun
    ctx.fillStyle = "#c9a25f";
    ctx.beginPath();
    ctx.arc(0, 0, 12.4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#b8904e";
    ctx.beginPath();
    ctx.arc(0, 1.5, 11.2, 0.2, Math.PI - 0.2);
    ctx.fill();
    ctx.fillStyle = "#a9813f";
    ctx.beginPath();
    ctx.arc(-1, -10.5, 5.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#d8b273";
    ctx.beginPath();
    ctx.arc(1, -11.5, 4.2, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "#8d6a35";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, -10.5, 5.2, 0.4, 2.6);
    ctx.stroke();
    ctx.fillStyle = "#b25a3f"; // cardigan collar peeking
    rrect(ctx, -9, 8, 18, 4, 2);
    ctx.fill();
  } else {
    // ears + face
    ctx.fillStyle = SKIN;
    ctx.beginPath();
    ctx.ellipse(0, 0.8, 9.6, 10.6, 0, 0, TAU);
    ctx.fill();
    if (side) {
      ctx.beginPath();
      ctx.ellipse(dirX * 4.2, 2.6, 5, 6.4, 0, 0, TAU);
      ctx.fill();
    }
    // hair back mass
    ctx.fillStyle = "#c9a25f";
    ctx.beginPath();
    ctx.arc(0, -1.2, 11.6, Math.PI * 0.98, Math.PI * 2.02);
    ctx.fill();
    ctx.fillStyle = "#c9a25f";
    ctx.beginPath();
    ctx.ellipse(-dirX * 2, 2, 11.4, 9.4, 0, Math.PI * 0.95, Math.PI * 1.98);
    ctx.fill();

    // side-swept fringe
    ctx.fillStyle = "#d4ae6b";
    ctx.beginPath();
    if (side) {
      ctx.ellipse(dirX * 4.6, -4.2, 8.4, 6.2, dirX * -0.25, 0, TAU);
    } else {
      ctx.ellipse(-3.2, -5.6, 8.6, 6.2, -0.28, 0, TAU);
    }
    ctx.fill();
    ctx.fillStyle = "#be9754";
    ctx.beginPath();
    if (side) {
      ctx.ellipse(dirX * 8.4, 0.5, 3.4, 7.4, 0.1, 0, TAU);
    } else {
      ctx.ellipse(8.2, 0.2, 3.2, 7.6, 0.05, 0, TAU);
    }
    ctx.fill();

    // eyes
    const eyeY = side ? -0.4 : 1.2;
    const eyeXs = side ? [dirX * 4.6] : [-4.2, 4.2];
    for (const ex of eyeXs) {
      if (o.blink) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(ex - 2.4, eyeY);
        ctx.quadraticCurveTo(ex, eyeY + 1.8, ex + 2.4, eyeY);
        ctx.stroke();
      } else if (o.happy) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(ex, eyeY + 1.4, 2.6, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      } else {
        ctx.fillStyle = "#3c3026";
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, 1.55, 2.05, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.85)";
        ctx.beginPath();
        ctx.arc(ex + 0.5, eyeY - 0.8, 0.55, 0, TAU);
        ctx.fill();
      }
    }
    // brows
    ctx.strokeStyle = "#a9813f";
    ctx.lineWidth = 1.1;
    for (const ex of eyeXs) {
      ctx.beginPath();
      ctx.moveTo(ex - 2, eyeY - 3.4);
      ctx.quadraticCurveTo(ex, eyeY - 4.6, ex + 2.2, eyeY - 3.6);
      ctx.stroke();
    }

    // nose + smile
    ctx.strokeStyle = "rgba(150,92,66,0.7)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(side ? dirX * 7.4 : 0.4, eyeY + 2.2);
    ctx.lineTo(side ? dirX * 7.8 : 0.4, eyeY + 4.4);
    ctx.stroke();
    ctx.strokeStyle = "#a2533f";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (side) {
      ctx.arc(dirX * 5.4, eyeY + 5.4, 2.6, Math.PI * 1.15, Math.PI * 1.9);
    } else {
      ctx.arc(0.4, eyeY + 4.6, 2.8, 0.2, Math.PI - 0.2);
    }
    ctx.stroke();
    // blush
    ctx.fillStyle = "rgba(214,120,96,0.24)";
    for (const bx of side ? [dirX * 5.4] : [-6.4, 6.6]) {
      ell(ctx, bx, eyeY + 4.2, 2.6, 1.6);
      ctx.fill();
    }
    // earrings
    ctx.fillStyle = "#e8c46b";
    ctx.beginPath();
    ctx.arc(side ? -dirX * 8.2 : -10.2, 4.4, 1.1, 0, TAU);
    ctx.fill();
    if (!side) {
      ctx.beginPath();
      ctx.arc(10.2, 4.4, 1.1, 0, TAU);
      ctx.fill();
    }

    // bun peeking behind
    ctx.fillStyle = "#b8904e";
    ctx.beginPath();
    ctx.arc(-dirX * 2 - (side ? dirX * 7 : 0), -9.6, 4.8, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#d6b071";
    ctx.beginPath();
    ctx.arc(-dirX * 2 - (side ? dirX * 7.4 : 0.6), -10.4, 3.8, 0, TAU);
    ctx.fill();
  }
  ctx.restore(); // head
  ctx.restore(); // torso/body
  ctx.restore(); // kari root
}

/** Clean right-facing profile, mirrored with scale(-1, 1) for left. */
function drawKariSideHead(ctx: Ctx, dirX: number, o: KariOpts) {
  const hair = "#c9a25f";
  const hairLight = "#d8b273";
  const hairDark = "#a9813f";
  ctx.save();
  ctx.scale(dirX, 1);

  // bun behind the crown
  ctx.fillStyle = hairDark;
  ctx.beginPath();
  ctx.arc(-9.4, -9.2, 5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = hairLight;
  ctx.beginPath();
  ctx.arc(-9, -9.8, 3.9, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#8d6a35";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(-9.4, -9.2, 5, 0.4, 2.6);
  ctx.stroke();

  // hair mass, then the face over the front half
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.ellipse(-2.2, -1.2, 11.6, 11, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = SKIN;
  ctx.beginPath();
  ctx.ellipse(3.6, 1.6, 8.4, 9.2, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(11.2, 3.2, 2.2, 1.8, 0.1, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "rgba(200,150,110,0.18)";
  ctx.beginPath();
  ctx.ellipse(4.4, 8.6, 5, 2.2, 0, 0, TAU);
  ctx.fill();

  // fringe sweeping from the part
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.moveTo(-10.6, -4.4);
  ctx.quadraticCurveTo(-8, -12.4, 0.4, -11.6);
  ctx.quadraticCurveTo(7.6, -11, 9.6, -4);
  ctx.quadraticCurveTo(5, -7.6, 1.8, -6.6);
  ctx.quadraticCurveTo(-4, -4.8, -10.6, -4.4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255,226,170,0.28)";
  ctx.beginPath();
  ctx.ellipse(3.4, -8.4, 5.4, 2.2, -0.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = hairLight;
  ctx.beginPath();
  ctx.moveTo(8.6, -6.2);
  ctx.quadraticCurveTo(10.4, -1, 8.8, 4.2);
  ctx.quadraticCurveTo(7.4, -2, 6.2, -6.6);
  ctx.closePath();
  ctx.fill();

  // ear + earring
  ctx.fillStyle = SKIN;
  ctx.beginPath();
  ctx.ellipse(-4.2, 2.4, 2.6, 3.4, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba(SKIN_DARK, 0.35);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(-4.4, 2.4, 1.6, -0.4, 2.4);
  ctx.stroke();
  ctx.fillStyle = "#e8c46b";
  ctx.beginPath();
  ctx.arc(-4.4, 6.6, 1.2, 0, TAU);
  ctx.fill();

  // eye
  const ex = 6.2;
  const ey = 0.4;
  if (o.blink) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ex - 2.2, ey);
    ctx.quadraticCurveTo(ex, ey + 1.6, ex + 2.2, ey);
    ctx.stroke();
  } else if (o.happy) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(ex, ey + 1.2, 2.4, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else {
    ctx.fillStyle = "#3c3026";
    ctx.beginPath();
    ctx.ellipse(ex, ey, 1.5, 2, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.beginPath();
    ctx.arc(ex + 0.5, ey - 0.8, 0.55, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = "#a9813f";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(ex - 2.4, ey - 3.6);
  ctx.quadraticCurveTo(ex - 0.4, ey - 4.8, ex + 2.2, ey - 3.8);
  ctx.stroke();

  // cheek blush + lips
  ctx.fillStyle = "rgba(214,120,96,0.25)";
  ell(ctx, 7.2, 5.4, 2.6, 1.6);
  ctx.fill();
  ctx.strokeStyle = "#a2533f";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(8.2, 5.5);
  ctx.quadraticCurveTo(9.4, 6.6, 10.6, 5.7);
  ctx.stroke();
  ctx.strokeStyle = "rgba(150,92,66,0.5)";
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(11.9, 3.7);
  ctx.lineTo(11.4, 5.3);
  ctx.stroke();

  // flyaway strands
  ctx.strokeStyle = hairDark;
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-8 + i * 3, -10.4);
    ctx.quadraticCurveTo(-10 + i * 3, -14, -6 + i * 3, -15.4);
    ctx.stroke();
  }
  ctx.restore();
}

function drawArm(ctx: Ctx, waving: boolean) {
  ctx.fillStyle = "#c4694a";
  rrect(ctx, -3.6, 0, 7.2, 15, 3.2);
  ctx.fill();
  ctx.strokeStyle = "rgba(90,48,34,0.3)";
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.fillStyle = SKIN;
  ctx.beginPath();
  ctx.arc(0, 16.4, 4.3, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = rgba(SKIN_DARK, 0.35);
  ctx.lineWidth = 1;
  ctx.stroke();
  if (waving) {
    ctx.fillStyle = SKIN;
    ctx.beginPath();
    ctx.arc(0, 16.4, 4.3, 0, TAU);
    ctx.fill();
  }
}

export function drawLasagna(ctx: Ctx, x: number, y: number, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = "#d9cbb4";
  rrect(ctx, -9, -4, 18, 8, 2.4);
  ctx.fill();
  ctx.fillStyle = "#c06a45";
  rrect(ctx, -7.6, -6.4, 15.2, 4.4, 1.8);
  ctx.fill();
  ctx.fillStyle = "#f3dfa8";
  rrect(ctx, -6.6, -8.2, 13.2, 3, 1.4);
  ctx.fill();
  ctx.fillStyle = "#f7efd8";
  ctx.beginPath();
  ctx.arc(-3, -8, 2.2, 0, TAU);
  ctx.arc(2.4, -7.6, 1.9, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "rgba(80,55,40,0.35)";
  ctx.lineWidth = 1;
  rrect(ctx, -9, -4, 18, 8, 2.4);
  ctx.stroke();
  ctx.restore();
}

export function drawWand(ctx: Ctx, x: number, y: number, t: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.35 + Math.sin(t * 2.4) * 0.12);
  ctx.strokeStyle = "#9a7145";
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.quadraticCurveTo(2, -6, 0, -16);
  ctx.stroke();
  const cols = ["#e08a3c", "#efe2c8", "#6a7f8f", "#c4694a"];
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i - 2) * 0.44 + Math.sin(t * 5 + i) * 0.12;
    ctx.save();
    ctx.translate(0, -16);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillStyle = cols[i % cols.length];
    ctx.beginPath();
    ctx.ellipse(0, -7, 2.4, 7, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = "#c8a45c";
  ctx.beginPath();
  ctx.arc(0, -15, 2, 0, TAU);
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
  shadow(ctx, 0, 0, 23, 8, 0.25);

  // legs
  for (const [i, sw] of [step, -step].entries()) {
    ctx.save();
    ctx.translate(i === 0 ? -5.5 : 5.5, -34 - bob);
    ctx.rotate((sw * 7 * Math.PI) / 180);
    ctx.fillStyle = "#45505e";
    rrect(ctx, -4, 0, 8, 32, 4);
    ctx.fill();
    ctx.fillStyle = "#3a3630";
    rrect(ctx, -5, 28, 10, 6, 2.6);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(0, -bob);
  ctx.rotate(sway * 0.01);

  // torso
  const g = ctx.createLinearGradient(0, -74, 0, -32);
  g.addColorStop(0, "#6d7b52");
  g.addColorStop(1, "#535f3d");
  ctx.fillStyle = g;
  rrect(ctx, -14, -72, 28, 43, 10);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  if (o.apron !== false) {
    ctx.fillStyle = "#f2e6cd";
    ctx.beginPath();
    ctx.moveTo(-8, -64);
    ctx.lineTo(8, -64);
    ctx.lineTo(11, -36);
    ctx.quadraticCurveTo(0, -31, -11, -36);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(120,96,70,0.35)";
    ctx.lineWidth = 1;
    ctx.stroke();
    // flour handprint + pocket
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ell(ctx, -3, -47, 3.2, 4.4);
    ctx.fill();
    ctx.fillStyle = "rgba(150,120,90,0.25)";
    rrect(ctx, -6.6, -42, 13.2, 5, 1.6);
    ctx.fill();
    ctx.strokeStyle = "#cbb492";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-6, -64.6);
    ctx.lineTo(-9.6, -79);
    ctx.moveTo(6, -64.6);
    ctx.lineTo(9.6, -79);
    ctx.stroke();
  }

  // arms
  ctx.lineCap = "round";
  const arms: Array<[number, number]> = [
    [-14, o.wave ? -2 : -step * 8],
    [14, o.wave ? -150 : step * 8],
  ];
  for (const [ax, ang] of arms) {
    ctx.save();
    ctx.translate(ax, -66);
    ctx.rotate((ang * Math.PI) / 180);
    ctx.strokeStyle = "#5b6844";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 24);
    ctx.stroke();
    ctx.fillStyle = SKIN;
    ctx.beginPath();
    ctx.arc(0, 27, 4.6, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  if (o.wave) {
    ctx.save();
    ctx.translate(14, -92);
    ctx.rotate(Math.sin(t * 8) * 0.4);
    ctx.fillStyle = SKIN;
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // head
  const headY = -86;
  ctx.save();
  ctx.translate(0, headY);
  ctx.rotate(Math.sin(t * 1.1) * 0.02);

  // hair back
  ctx.fillStyle = "#5a3a26";
  ctx.beginPath();
  ctx.arc(0, -1, 13.4, 0, TAU);
  ctx.fill();
  // face
  ctx.fillStyle = SKIN;
  ctx.beginPath();
  ctx.ellipse(0, 1.6, 11.6, 11.8, 0, 0, TAU);
  ctx.fill();
  // jaw shadow
  ctx.fillStyle = "rgba(200,150,110,0.22)";
  ctx.beginPath();
  ctx.ellipse(0, 7, 8.4, 4.4, 0, 0, Math.PI);
  ctx.fill();
  // fringe
  ctx.fillStyle = "#5f3f2a";
  ctx.beginPath();
  ctx.moveTo(-12.4, -2.4);
  ctx.quadraticCurveTo(-12, -13, 0, -13.4);
  ctx.quadraticCurveTo(12, -13, 12.4, -2.4);
  ctx.quadraticCurveTo(9, -7.6, 4.2, -6.2);
  ctx.quadraticCurveTo(0.6, -4.8, -2.4, -6.6);
  ctx.quadraticCurveTo(-7.4, -8.2, -12.4, -2.4);
  ctx.fill();
  ctx.fillStyle = "#6d4a30";
  ctx.beginPath();
  ctx.ellipse(-6.6, -8.4, 4.4, 2.8, -0.3, 0, TAU);
  ctx.fill();
  // brows
  ctx.strokeStyle = "#4a3020";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-6.8, -0.6);
  ctx.lineTo(-2.8, -1.4);
  ctx.moveTo(2.8, -1.4);
  ctx.lineTo(6.8, -0.6);
  ctx.stroke();
  // eyes
  for (const ex of [-4.4, 4.4]) {
    ctx.fillStyle = "#3c3026";
    ctx.beginPath();
    ctx.ellipse(ex, 2.2, 1.7, 2.1, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.beginPath();
    ctx.arc(ex + 0.6, 1.4, 0.55, 0, TAU);
    ctx.fill();
  }
  // nose + smile
  ctx.strokeStyle = "rgba(150,92,66,0.6)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 4);
  ctx.lineTo(-0.4, 6.2);
  ctx.stroke();
  ctx.strokeStyle = "#9a5138";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  if (o.talk) {
    ctx.ellipse(0, 8.6, 3.2, 2.4 + Math.sin(t * 18) * 0.8, 0, 0, TAU);
    ctx.fillStyle = "#7d3c2c";
    ctx.fill();
  } else {
    ctx.arc(0, 7, 3.4, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }
  // scruff of beard
  ctx.fillStyle = "rgba(90,58,38,0.22)";
  ell(ctx, 0, 11.4, 5.4, 2.2);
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

const CAT_PALETTES: Record<CatKind, { base: string; dark: string; light: string; eye: string; nose: string }> = {
  orange: { base: "#e08a3c", dark: "#c26a25", light: "#f6d9b0", eye: "#8bb04a", nose: "#d8846f" },
  tuxedo: { base: "#33333c", dark: "#23232b", light: "#f6efe2", eye: "#8fbf5a", nose: "#d89a90" },
  calico: { base: "#f2e6d2", dark: "#4a3b35", light: "#fbf4e6", eye: "#c9a33f", nose: "#e0a091" },
  gray: { base: "#8d949c", dark: "#71787f", light: "#e6e1d8", eye: "#a8c46a", nose: "#d4948a" },
  persian: { base: "#e9dcc4", dark: "#cdb794", light: "#faf3e4", eye: "#94a9c0", nose: "#d79a8f" },
};

export function drawCat(ctx: Ctx, o: CatOpts) {
  const pal = CAT_PALETTES[o.kind];
  const s = o.scale ?? 1;
  const walking = !!o.walking;
  const step = walking ? Math.sin(o.phase ?? 0) : 0;
  const breathe = o.sitting ? Math.sin(o.t * 1.9) * 0.9 : Math.sin(o.t * 1.4) * 0.5;
  const tailSway = Math.sin(o.t * (walking ? 4.2 : 1.5) + 0.7) * (walking ? 0.35 : 0.22);
  const look = clamp(Math.sin(o.t * 0.7) * 3, -2.4, 2.4);

  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(o.facing === "right" ? -s : s, s);

  shadow(ctx, 0, 0, 17, 5.6, 0.24);

  if (o.sitting) {
    drawSittingCat(ctx, o, pal, breathe, tailSway, look);
    ctx.restore();
    return;
  }

  const bobY = walking ? Math.abs(step) * 1.8 : breathe * 0.5;
  // tail (behind body)
  ctx.save();
  ctx.strokeStyle = o.kind === "tuxedo" ? pal.base : pal.dark;
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(15, -18 - bobY);
  ctx.bezierCurveTo(26, -24 - bobY, 25, -36 - bobY, 19 + tailSway * 9, -38 - bobY + tailSway * 3);
  ctx.stroke();
  if (o.kind === "calico") {
    ctx.strokeStyle = pal.base;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(18, -30 - bobY);
    ctx.lineTo(19 + tailSway * 9, -38 - bobY + tailSway * 3);
    ctx.stroke();
  }
  ctx.restore();

  // legs
  const legA = walking ? step * 3.2 : 0;
  const legs: Array<[number, number, string]> = [
    [11, legA, pal.base],
    [-9, -legA, pal.base],
    [-13, legA * 0.9, shade(pal.base, -0.03)],
    [7, -legA * 0.9, shade(pal.base, -0.03)],
  ];
  for (const [lx, off, col] of legs) {
    ctx.fillStyle = o.kind === "tuxedo" ? (lx > 8 || lx < -10 ? pal.light : pal.base) : col;
    rrect(ctx, lx - 2.1 + off * 0.35, -10 + Math.abs(off) * 0.2, 4.4, 10 - Math.abs(off) * 0.2, 2.2);
    ctx.fill();
    ctx.fillStyle = o.kind === "gray" ? pal.light : pal.light;
    if (o.kind === "gray" || o.kind === "tuxedo") {
      ctx.beginPath();
      ctx.arc(lx + off * 0.35, -1.2, 2.2, 0, TAU);
      ctx.fill();
    }
  }

  // body
  const bodyGrad = ctx.createLinearGradient(0, -30, 0, -8);
  bodyGrad.addColorStop(0, pal.base);
  bodyGrad.addColorStop(1, shade(pal.base, -0.07));
  ctx.fillStyle = bodyGrad;
  ell(ctx, 0, -18 - bobY, 16.5, 10.6, walking ? -0.04 : 0);
  ctx.fill();
  ctx.strokeStyle = "rgba(70,48,36,0.28)";
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // chest / belly
  ctx.fillStyle = pal.light;
  ell(ctx, -6, -14.5 - bobY, 8.6, 5.4, -0.12);
  ctx.fill();
  if (o.kind === "persian") {
    ctx.fillStyle = pal.light;
    ell(ctx, -3, -16 - bobY, 12, 8.4, 0);
    ctx.fill();
  }

  // back haunch
  ctx.fillStyle = shade(pal.base, 0.03);
  ctx.beginPath();
  ctx.arc(9, -18 - bobY, 6.4, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "rgba(70,48,36,0.14)";
  ctx.stroke();

  // pattern detail
  drawCatPattern(ctx, o.kind, pal, -18 - bobY, o.name);

  // head
  const headX = -17.5;
  const headY = -28 - bobY + (walking ? Math.sin((o.phase ?? 0) * 2) * 1.1 : 0);
  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate(walking ? Math.sin((o.phase ?? 0) * 2) * 0.05 : 0);
  ctx.scale(-1, 1); // cats face left by default
  const headR = o.kind === "persian" ? 11.6 : 9.6;

  // ears
  ctx.fillStyle = o.kind === "tuxedo" ? pal.base : pal.base;
  for (const [ex, tilt] of [
    [-6.2, -0.24],
    [6.4, 0.18],
  ]) {
    ctx.save();
    ctx.translate(ex, -headR * 0.72);
    ctx.rotate(tilt);
    ctx.beginPath();
    ctx.moveTo(-4.6, 1.6);
    ctx.lineTo(0, -7.4);
    ctx.lineTo(4.6, 1.6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = o.kind === "tuxedo" ? "#c28c86" : pal.nose;
    ctx.beginPath();
    ctx.moveTo(-2.2, 0.8);
    ctx.lineTo(0, -4.4);
    ctx.lineTo(2.2, 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = pal.base;
    ctx.restore();
  }

  // head shape
  ctx.fillStyle = pal.base;
  ell(ctx, 0, 0, headR + 0.6, headR * 0.94);
  ctx.fill();
  ctx.strokeStyle = "rgba(70,48,36,0.3)";
  ctx.lineWidth = 1.1;
  ctx.stroke();

  if (o.kind === "persian") {
    // fluffy mane + flat face
    ctx.fillStyle = pal.light;
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 9.4, Math.sin(a) * 8.4 + 1, 4.6, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = "#dccbb0";
    ell(ctx, 3.4, 2.6, 6.2, 5.4);
    ctx.fill();
    ctx.fillStyle = "#c9b394";
    ctx.beginPath();
    ctx.moveTo(7.4, 2.2);
    ctx.lineTo(10.8, 3.4);
    ctx.lineTo(7.4, 4.6);
    ctx.closePath();
    ctx.fill();
  } else {
    // muzzle
    ctx.fillStyle = pal.light;
    ell(ctx, -3.4, 4.2, 6.4, 4.6);
    ctx.fill();
    if (o.kind === "tuxedo") {
      ctx.fillStyle = pal.light;
      ctx.beginPath();
      ctx.moveTo(-8.5, -1);
      ctx.quadraticCurveTo(-4, 3.4, 0, -0.4);
      ctx.quadraticCurveTo(-3, -6, -8.5, -1);
      ctx.fill();
    }
    // nose
    ctx.fillStyle = pal.nose;
    ctx.beginPath();
    ctx.moveTo(-7.6, 2.4);
    ctx.lineTo(-4.6, 2.4);
    ctx.lineTo(-6.1, 4.2);
    ctx.closePath();
    ctx.fill();
    // mouth
    ctx.strokeStyle = "rgba(80,55,45,0.6)";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-6.1, 4.4);
    ctx.quadraticCurveTo(-7.6, 6.2, -8.6, 4.6);
    ctx.moveTo(-6.1, 4.4);
    ctx.quadraticCurveTo(-4.6, 6.2, -3.6, 4.6);
    ctx.stroke();
    // whiskers
    ctx.strokeStyle = "rgba(250,240,225,0.6)";
    ctx.lineWidth = 0.7;
    for (const wy of [2.6, 4.4]) {
      ctx.beginPath();
      ctx.moveTo(-8.4, wy);
      ctx.lineTo(-15, wy - 1 + (wy - 2.6) * 0.9);
      ctx.stroke();
    }
  }

  // eyes
  const eyeY = o.kind === "persian" ? -0.6 : -0.8;
  const eyeOpen = !o.blink;
  for (const ex of o.kind === "persian" ? [-3.4, 2.6] : [-4.2, 2.2]) {
    if (eyeOpen) {
      ctx.fillStyle = pal.eye;
      ell(ctx, ex, eyeY, 2.5, 2.9);
      ctx.fill();
      ctx.fillStyle = "#20180f";
      ell(ctx, ex, eyeY, 1.1, 2.3);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.beginPath();
      ctx.arc(ex - 0.6, eyeY - 1, 0.75, 0, TAU);
      ctx.fill();
      if (o.mood === "grumpy" || o.kind === "persian") {
        ctx.strokeStyle = shade(pal.dark, -0.1);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(ex - 3, eyeY - 3.6);
        ctx.lineTo(ex + 3, eyeY - 2.4);
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = "#3a2a22";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(ex - 2.6, eyeY);
      ctx.quadraticCurveTo(ex, eyeY + 1.6, ex + 2.6, eyeY);
      ctx.stroke();
    }
  }

  // forehead markings
  if (o.kind === "orange") {
    ctx.strokeStyle = pal.dark;
    ctx.lineWidth = 1.5;
    for (const fx of [-1, 3]) {
      ctx.beginPath();
      ctx.moveTo(fx, -headR + 1);
      ctx.lineTo(fx - 0.8, -headR + 5);
      ctx.stroke();
    }
  }
  if (o.kind === "calico") {
    ctx.fillStyle = "rgba(74,59,53,0.85)";
    ctx.beginPath();
    ctx.ellipse(4, -5, 4.6, 3.6, 0.4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "rgba(221,138,63,0.9)";
    ctx.beginPath();
    ctx.ellipse(-5.4, -6, 3.4, 2.8, -0.3, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  ctx.restore();
}

function drawCatPattern(ctx: Ctx, kind: CatKind, pal: { base: string; dark: string; light: string }, y: number, name: string) {
  if (kind === "orange") {
    ctx.strokeStyle = pal.dark;
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(-4 + i * 8, y - 2, 7, -1.2, 0.5);
      ctx.stroke();
    }
  } else if (kind === "tuxedo") {
    ctx.fillStyle = pal.light;
    ell(ctx, 2, y - 3, 6.4, 5);
    ctx.fill();
    ctx.fillStyle = pal.base;
    ell(ctx, -3, y + 1, 8, 6, -0.1);
    ctx.fill();
  } else if (kind === "calico") {
    const seed = name.length + (name === "Pheoby" ? 3 : 0);
    ctx.fillStyle = "#dd8a3f";
    ell(ctx, 5, y - 2, 5.6, 4.2, 0.2);
    ctx.fill();
    ctx.fillStyle = "#4a3b35";
    ell(ctx, -6, y + 1, 4.6, 3.8, -0.3);
    ctx.fill();
    ctx.fillStyle = "#dd8a3f";
    ell(ctx, -8 + seed, y - 4, 3.4, 2.8);
    ctx.fill();
  } else if (kind === "gray") {
    ctx.strokeStyle = "rgba(90,96,104,0.5)";
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(2 + i * 4, y - 3, 5, -1.1, 0.4);
      ctx.stroke();
    }
  } else if (kind === "persian") {
    ctx.strokeStyle = "rgba(205,183,148,0.7)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(-6 + i * 5, y - 3, 6, -1.2, 0.3);
      ctx.stroke();
    }
  }
}

function drawSittingCat(
  ctx: Ctx,
  o: CatOpts,
  pal: { base: string; dark: string; light: string; eye: string; nose: string },
  breathe: number,
  tailSway: number,
  look: number,
) {
  const s = 1;
  ctx.save();
  ctx.scale(s, s);
  // tail curling round the paws
  ctx.strokeStyle = o.kind === "tuxedo" ? pal.base : pal.dark;
  ctx.lineWidth = 4.8;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(11, -6);
  ctx.quadraticCurveTo(20, -2, 12 + tailSway * 6, 1.4);
  ctx.stroke();

  // upright body
  const g = ctx.createLinearGradient(0, -30, 0, -4);
  g.addColorStop(0, pal.base);
  g.addColorStop(1, shade(pal.base, -0.08));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-9, -4);
  ctx.quadraticCurveTo(-12, -26, -3, -30 + breathe * 0.3);
  ctx.quadraticCurveTo(8, -27, 9, -4);
  ctx.quadraticCurveTo(0, -1, -9, -4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(70,48,36,0.28)";
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // chest fluff
  ctx.fillStyle = pal.light;
  ell(ctx, -1.5, -15, 6.4, 9.4, 0.05);
  ctx.fill();
  // front paws
  ctx.fillStyle = o.kind === "tuxedo" || o.kind === "gray" ? pal.light : shade(pal.base, 0.02);
  ell(ctx, -6.4, -3.4, 3.6, 2.6);
  ctx.fill();
  ell(ctx, 4.4, -3.4, 3.6, 2.6);
  ctx.fill();

  if (o.kind === "persian") {
    ctx.fillStyle = pal.light;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 7, -22 + Math.sin(a) * 6, 4.2, 0, TAU);
      ctx.fill();
    }
  }

  // head
  const headY = -34 + breathe * 0.35;
  ctx.save();
  ctx.translate(0 + look * 0.5, headY);
  ctx.rotate(look * 0.012);
  const headR = o.kind === "persian" ? 11.4 : 9.6;
  // ears
  for (const [ex, tilt] of [
    [-6.4, -0.26],
    [6.2, 0.2],
  ]) {
    ctx.save();
    ctx.translate(ex, -headR * 0.7);
    ctx.rotate(tilt);
    ctx.fillStyle = pal.base;
    ctx.beginPath();
    ctx.moveTo(-4.4, 1.8);
    ctx.lineTo(0, -7.2);
    ctx.lineTo(4.4, 1.8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = pal.nose;
    ctx.beginPath();
    ctx.moveTo(-2.1, 1);
    ctx.lineTo(0, -4.2);
    ctx.lineTo(2.1, 1);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = pal.base;
  ell(ctx, 0, 0, headR + 0.6, headR * 0.95);
  ctx.fill();
  ctx.strokeStyle = "rgba(70,48,36,0.3)";
  ctx.lineWidth = 1.1;
  ctx.stroke();

  if (o.kind === "persian") {
    ctx.fillStyle = pal.light;
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 9, Math.sin(a) * 8.4 + 1.4, 4.4, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = "#dccbb0";
    ell(ctx, 0, 3.4, 5.6, 4.6);
    ctx.fill();
    ctx.fillStyle = "#c9b394";
    ctx.beginPath();
    ctx.moveTo(-1.8, 3.2);
    ctx.lineTo(1.8, 3.2);
    ctx.lineTo(0, 4.8);
    ctx.closePath();
    ctx.fill();
    // grumpy eyes
    ctx.fillStyle = pal.eye;
    ell(ctx, -3.8, -0.8, 1.9, 2.1);
    ctx.fill();
    ell(ctx, 3.6, -0.8, 1.9, 2.1);
    ctx.fill();
    ctx.fillStyle = "#20180f";
    ell(ctx, -3.8, -0.8, 0.8, 1.7);
    ctx.fill();
    ell(ctx, 3.6, -0.8, 0.8, 1.7);
    ctx.fill();
    ctx.strokeStyle = "#a9906d";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-6, -3.4);
    ctx.lineTo(-1.6, -2.6);
    ctx.moveTo(6, -3.4);
    ctx.lineTo(1.8, -2.6);
    ctx.stroke();
  } else {
    ctx.fillStyle = pal.light;
    ell(ctx, 0, 4, 6.2, 4.4);
    ctx.fill();
    ctx.fillStyle = pal.nose;
    ctx.beginPath();
    ctx.moveTo(-1.4, 2.2);
    ctx.lineTo(1.4, 2.2);
    ctx.lineTo(0, 3.8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(80,55,45,0.55)";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(0, 3.9);
    ctx.quadraticCurveTo(-2, 5.6, -3.4, 4.2);
    ctx.moveTo(0, 3.9);
    ctx.quadraticCurveTo(2, 5.6, 3.4, 4.2);
    ctx.stroke();
    // eyes
    for (const ex of [-4, 4]) {
      if (o.blink) {
        ctx.strokeStyle = "#3a2a22";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(ex - 2.2, 0);
        ctx.quadraticCurveTo(ex, 1.4, ex + 2.2, 0);
        ctx.stroke();
      } else {
        ctx.fillStyle = pal.eye;
        ell(ctx, ex, 0, 2.4, 2.8);
        ctx.fill();
        ctx.fillStyle = "#20180f";
        ell(ctx, ex, 0, 1, 2.2);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.9)";
        ctx.beginPath();
        ctx.arc(ex - 0.6, -0.9, 0.7, 0, TAU);
        ctx.fill();
      }
    }
  }
  // forehead markings
  if (o.kind === "orange") {
    ctx.strokeStyle = pal.dark;
    ctx.lineWidth = 1.5;
    for (const fx of [-2, 1.6, 4.6]) {
      ctx.beginPath();
      ctx.moveTo(fx, -headR + 1.4);
      ctx.lineTo(fx - 0.6, -headR + 5);
      ctx.stroke();
    }
  }
  if (o.kind === "calico") {
    ctx.fillStyle = "#dd8a3f";
    ell(ctx, -3, -5.4, 4.4, 3.2, -0.3);
    ctx.fill();
    ctx.fillStyle = "#4a3b35";
    ell(ctx, 4.4, -3.4, 3.2, 2.6, 0.3);
    ctx.fill();
  }
  if (o.kind === "tuxedo") {
    ctx.fillStyle = pal.light;
    ctx.beginPath();
    ctx.moveTo(-8, -2);
    ctx.quadraticCurveTo(-3.4, 1.8, 0.4, -2.4);
    ctx.quadraticCurveTo(-3, -7, -8, -2);
    ctx.fill();
  }
  ctx.restore();
  ctx.restore();
}

/** Tiny heart burst when a cat is petted. */
export function purrHearts(ctx: Ctx, x: number, y: number, t: number) {
  for (let i = 0; i < 3; i++) {
    const p = ((t * 0.7 + i * 0.33) % 1);
    ctx.globalAlpha = 1 - p;
    heart(ctx, x + Math.sin(p * 5 + i) * 8, y - 34 - p * 22, 5 + p * 3, i % 2 ? "#e58c8c" : "#f0b3a8");
  }
  ctx.globalAlpha = 1;
}

/* ------------------------------------------------------------------ */
/* Chickens                                                            */
/* ------------------------------------------------------------------ */

export interface ChickenOpts {
  x: number;
  y: number;
  t: number;
  color: { body: string; wing: string; comb: string; beak?: string };
  phase: number;
  facing: "left" | "right";
  walking?: boolean;
  fleeing?: boolean;
  pecking?: boolean;
  scale?: number;
}

export const CHICKEN_COLORS = [
  { body: "#f1e2c6", wing: "#e0cba4", comb: "#d0563f" },
  { body: "#e7b264", wing: "#cf9446", comb: "#cf4a3a" },
  { body: "#6b5a4d", wing: "#54463c", comb: "#d0563f" },
  { body: "#f5ecd9", wing: "#dfd0b4", comb: "#d84a3f" },
  { body: "#c98c5f", wing: "#ad7047", comb: "#d04a36" },
  { body: "#8d7a6b", wing: "#75655a", comb: "#d6573f" },
  { body: "#efe0bd", wing: "#d8c39a", comb: "#d0563f" },
  { body: "#b06a45", wing: "#8f5133", comb: "#d64f3a" },
  { body: "#f3e9d6", wing: "#d9cbb2", comb: "#d85440" },
];

export function drawChicken(ctx: Ctx, o: ChickenOpts) {
  const s = o.scale ?? 1;
  const bob = o.walking ? Math.abs(Math.sin(o.phase)) * 1.8 : Math.sin(o.t * 2.2) * 0.7;
  const headBob = o.pecking ? 0.55 + Math.sin(o.t * 11) * 0.4 : 0;
  const flap = o.fleeing ? Math.sin(o.t * 22) * 0.55 : o.walking ? Math.sin(o.phase) * 0.12 : Math.sin(o.t * 2) * 0.05;

  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(o.facing === "right" ? -s : s, s);
  shadow(ctx, 0, 0, 10, 3.4, 0.22);

  // legs
  ctx.strokeStyle = "#c98a3f";
  ctx.lineWidth = 1.8;
  ctx.lineCap = "round";
  const step = o.walking || o.fleeing ? Math.sin(o.phase) * 3.2 : 0;
  for (const [lx, off] of [
    [-2.4, step],
    [2.6, -step],
  ] as Array<[number, number]>) {
    ctx.beginPath();
    ctx.moveTo(lx, -10 - bob);
    ctx.lineTo(lx + off, -2);
    ctx.lineTo(lx + off + 2.6, -0.4);
    ctx.moveTo(lx + off, -2);
    ctx.lineTo(lx + off - 2, -0.4);
    ctx.stroke();
  }

  // tail feathers
  ctx.fillStyle = o.color.wing;
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.translate(9, -22 - bob);
    ctx.rotate(-0.55 + i * 0.24 + Math.sin(o.t * 3 + i) * 0.05);
    ell(ctx, 4.4, 0, 6.6, 2.4, 0.1);
    ctx.fill();
    ctx.restore();
  }

  // body
  const g = ctx.createLinearGradient(0, -28, 0, -10);
  g.addColorStop(0, o.color.body);
  g.addColorStop(1, shade(o.color.body, -0.08));
  ctx.fillStyle = g;
  ell(ctx, 0, -18 - bob, 13.4, 10.4, 0.06);
  ctx.fill();
  ctx.strokeStyle = "rgba(70,48,36,0.25)";
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // wing (flaps when fleeing)
  ctx.save();
  ctx.translate(1, -19 - bob);
  ctx.rotate(flap);
  ctx.fillStyle = o.color.wing;
  ctx.beginPath();
  ctx.moveTo(-7, 0);
  ctx.quadraticCurveTo(2, -6.6, 8.4, -1.6);
  ctx.quadraticCurveTo(2, 5.4, -7, 3.4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(70,48,36,0.22)";
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.strokeStyle = "rgba(90,62,40,0.25)";
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-4 + i * 3.4, 0);
    ctx.lineTo(-2.6 + i * 3.4, 3);
    ctx.stroke();
  }
  ctx.restore();

  // neck + head
  const headX = -11.4 - headBob * 3;
  const headY = -28 - bob + headBob * 8;
  ctx.fillStyle = o.color.body;
  ctx.beginPath();
  ctx.moveTo(-4, -24 - bob);
  ctx.quadraticCurveTo(headX + 2, headY + 5, headX + 1, headY);
  ctx.quadraticCurveTo(headX - 5, headY + 2, headX - 3, headY + 8);
  ctx.quadraticCurveTo(-7, -18 - bob, -1, -22 - bob);
  ctx.fill();

  // head
  ctx.fillStyle = o.color.body;
  ctx.beginPath();
  ctx.arc(headX, headY, 6.6, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "rgba(70,48,36,0.22)";
  ctx.lineWidth = 1;
  ctx.stroke();

  // comb
  ctx.fillStyle = o.color.comb;
  ctx.beginPath();
  ctx.arc(headX - 1.4, headY - 7.4, 2.5, 0, TAU);
  ctx.arc(headX + 1.8, headY - 7.8, 2.7, 0, TAU);
  ctx.arc(headX + 4.6, headY - 6.2, 2.1, 0, TAU);
  ctx.fill();
  // wattle
  ctx.beginPath();
  ctx.ellipse(headX - 5.6, headY + 5, 1.7, 2.6, 0.2, 0, TAU);
  ctx.fill();
  // beak
  ctx.fillStyle = o.color.beak ?? "#e8a23f";
  ctx.beginPath();
  ctx.moveTo(headX - 6, headY + 0.4);
  ctx.lineTo(headX - 12.4, headY + 2.4);
  ctx.lineTo(headX - 5.8, headY + 4);
  ctx.closePath();
  ctx.fill();
  // eye
  ctx.fillStyle = "#2a1f18";
  ctx.beginPath();
  ctx.arc(headX - 2.6, headY - 1, 1.25, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.beginPath();
  ctx.arc(headX - 3, headY - 1.5, 0.42, 0, TAU);
  ctx.fill();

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

export function cake(ctx: Ctx, x: number, y: number, s: number, t: number, candlesLit: number, totalCandles: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  // plate
  ctx.fillStyle = "rgba(60,40,30,0.18)";
  ell(ctx, 0, 14, 46, 8);
  ctx.fill();
  ctx.fillStyle = "#f6efdf";
  ell(ctx, 0, 11, 42, 10);
  ctx.fill();
  ctx.strokeStyle = "rgba(150,120,95,0.4)";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // bottom tier
  const g = ctx.createLinearGradient(0, -10, 0, 10);
  g.addColorStop(0, "#f5d9b8");
  g.addColorStop(1, "#e2b184");
  ctx.fillStyle = g;
  rrect(ctx, -36, -8, 72, 18, 6);
  ctx.fill();
  // frosting drips
  ctx.fillStyle = "#fdf1e0";
  ctx.beginPath();
  ctx.moveTo(-36, -8);
  ctx.lineTo(36, -8);
  ctx.lineTo(36, -2);
  for (let i = 0; i < 7; i++) {
    const px = 34 - i * 10.4;
    ctx.quadraticCurveTo(px - 4.4, 7 + (i % 3) * 2.4, px - 8.8, -2);
  }
  ctx.closePath();
  ctx.fill();
  // top tier
  const g2 = ctx.createLinearGradient(0, -26, 0, -6);
  g2.addColorStop(0, "#f7dfc2");
  g2.addColorStop(1, "#e9c09a");
  ctx.fillStyle = g2;
  rrect(ctx, -24, -26, 48, 20, 5);
  ctx.fill();
  ctx.fillStyle = "#fdf1e0";
  rrect(ctx, -24, -26, 48, 7, 4);
  ctx.fill();
  ctx.fillStyle = "rgba(196,105,74,0.55)";
  for (let i = 0; i < 5; i++) {
    ell(ctx, -17 + i * 8.6, -12, 1.8, 1.3);
    ctx.fill();
  }
  // sprinkles
  const cols = ["#e58c8c", "#8fb4a2", "#e8c46b", "#a98bb5"];
  for (let i = 0; i < 12; i++) {
    const px = -22 + ((i * 37) % 44);
    const py = -22 + ((i * 17) % 10);
    ctx.fillStyle = cols[i % cols.length];
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(i * 0.7);
    rrect(ctx, -1.4, -0.6, 2.8, 1.2, 0.6);
    ctx.fill();
    ctx.restore();
  }

  // 41 candles arranged in three arcs on the top tier
  const shown = Math.min(totalCandles, 41);
  for (let i = 0; i < shown; i++) {
    const ring = i < 14 ? 0 : i < 28 ? 1 : 2;
    const idx = i - (ring === 0 ? 0 : ring === 1 ? 14 : 28);
    const count = ring === 0 ? 14 : ring === 1 ? 14 : 13;
    const ang = (idx / count) * TAU + ring * 0.3;
    const rad = 7 + ring * 6.4;
    const cx = Math.cos(ang) * rad * 1.35;
    const cy = -26 + Math.sin(ang) * rad * 0.34;
    const lit = i < candlesLit;
    ctx.strokeStyle = colorsFor(i);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx, cy - 8);
    ctx.stroke();
    if (lit) {
      flame(ctx, cx, cy - 8, 6 + Math.sin(t * 10 + i) * 1.2, t, i);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.14;
      const gr = ctx.createRadialGradient(cx, cy - 11, 0, cx, cy - 11, 13);
      gr.addColorStop(0, "rgba(255,210,120,0.9)");
      gr.addColorStop(1, "rgba(255,180,90,0)");
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(cx, cy - 11, 13, 0, TAU);
      ctx.fill();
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
/* Belma — brindle Mountain Cur with floppy ears                      */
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
  dark: "#8d6039",
  deeper: "#6a4529",
  stripe: "#3d2b1f",
  tan: "#c79c63",
  tanDark: "#a97d4b",
  white: "#f7f1e3",
  nose: "#2b2420",
  eye: "#5b3a1f",
  bandana: "#b04a44",
};

export function drawDog(ctx: Ctx, o: DogOpts) {
  const s = o.scale ?? 1;
  const walking = !!o.walking;
  const step = walking ? Math.sin(o.phase ?? 0) : 0;
  const bob = walking ? Math.abs(step) * 2 : Math.sin(o.t * 1.5) * 0.8;
  const wagSpeed = o.herding ? 14 : o.barking ? 10 : 5.5;
  const wag = Math.sin(o.t * wagSpeed) * (o.sitting ? 0.28 : 0.5);
  const headDip = o.sniffing ? 7 + Math.sin(o.t * 6) * 2 : 0;
  const earsBack = !!o.herding;

  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(o.facing === "right" ? -s : s, s);
  shadow(ctx, 0, 0, 21, 6.4, 0.25);

  if (o.sitting) {
    drawSittingDog(ctx, o, bob, wag, headDip, earsBack);
    ctx.restore();
    return;
  }

  // ---- far legs ---------------------------------------------------
  for (const [lx, off] of [
    [-13, -step * 4],
    [15, step * 4],
  ] as Array<[number, number]>) {
    ctx.strokeStyle = DOG.tanDark;
    ctx.lineWidth = 4.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(lx, -24 - bob);
    ctx.lineTo(lx + off * 0.6, -3);
    ctx.stroke();
    ctx.fillStyle = DOG.white;
    ell(ctx, lx + off * 0.6, -1.8, 3.4, 2.2);
    ctx.fill();
  }

  // ---- tail (white tip, fast wag) ---------------------------------
  ctx.save();
  ctx.strokeStyle = DOG.dark;
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  const tailUp = o.herding ? -4 : 10;
  ctx.beginPath();
  ctx.moveTo(18, -32 - bob);
  ctx.bezierCurveTo(30, -34 - bob + tailUp * 0.3, 31 + wag * 8, -44 - bob + tailUp, 26 + wag * 12, -50 - bob + tailUp);
  ctx.stroke();
  ctx.strokeStyle = DOG.white;
  ctx.lineWidth = 4.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(29.6 + wag * 8, -47 - bob + tailUp);
  ctx.lineTo(26 + wag * 12, -50 - bob + tailUp);
  ctx.stroke();
  ctx.restore();

  // ---- body -------------------------------------------------------
  const g = ctx.createLinearGradient(0, -42, 0, -16);
  g.addColorStop(0, "#7a5230");
  g.addColorStop(0.58, DOG.dark);
  g.addColorStop(1, DOG.tan);
  ctx.fillStyle = g;
  ell(ctx, 0, -29 - bob, 21, 14.4, -0.03);
  ctx.fill();
  // deep chest, Mountain Cur build
  ctx.fillStyle = "rgba(189,143,96,0.35)";
  ell(ctx, -13, -25 - bob, 10.6, 8.6, 0.2);
  ctx.fill();
  ctx.strokeStyle = "rgba(50,38,28,0.3)";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // brindle: tiger stripes wrapping the whole coat
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, -29 - bob, 21, 14.4, -0.03, 0, TAU);
  ctx.clip();
  ctx.strokeStyle = "rgba(48,34,24,0.52)";
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";
  for (let i = 0; i < 9; i++) {
    const sx = -17 + i * 4.4;
    ctx.beginPath();
    ctx.moveTo(sx, -45 - bob);
    ctx.quadraticCurveTo(sx + 3.8, -30 - bob, sx - 1.6, -14 - bob);
    ctx.stroke();
  }
  // softer highlights between the stripes
  ctx.strokeStyle = "rgba(214,168,116,0.22)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const sx = -15 + i * 4.4;
    ctx.beginPath();
    ctx.moveTo(sx, -43 - bob);
    ctx.quadraticCurveTo(sx + 3.4, -30 - bob, sx - 1.4, -16 - bob);
    ctx.stroke();
  }
  ctx.restore();

  // white chest and tan shoulder
  ctx.fillStyle = DOG.white;
  ell(ctx, -14, -26 - bob, 9.6, 9.6, 0.15);
  ctx.fill();
  ctx.fillStyle = "rgba(189,143,96,0.55)";
  ell(ctx, 6, -22 - bob, 12, 6.4, 0.1);
  ctx.fill();

  // ---- near legs --------------------------------------------------
  for (const [lx, off] of [
    [-17, step * 4.4],
    [12, -step * 4.4],
  ] as Array<[number, number]>) {
    ctx.strokeStyle = DOG.tan;
    ctx.lineWidth = 5.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(lx, -23 - bob);
    ctx.lineTo(lx + off, -2.4);
    ctx.stroke();
    // tiger-striped sock + white paw
    ctx.strokeStyle = "rgba(90,64,42,0.45)";
    ctx.lineWidth = 5.4;
    ctx.beginPath();
    ctx.moveTo(lx + off * 0.55, -9 - bob * 0.3);
    ctx.lineTo(lx + off * 0.8, -5);
    ctx.stroke();
    ctx.fillStyle = DOG.white;
    ell(ctx, lx + off, -1.8, 3.8, 2.4);
    ctx.fill();
  }

  // ---- head -------------------------------------------------------
  const headX = -23 + (o.sniffing ? -2 : 0);
  const headY = -42 - bob + headDip;
  ctx.save();
  ctx.translate(headX, headY);
  const headTilt = o.barking ? -0.12 : o.sniffing ? 0.34 : Math.sin(o.t * 1.3) * 0.03;
  ctx.rotate(headTilt);

  // ear (far) — floppy, poking out behind the skull
  ctx.save();
  ctx.translate(7.6, -8.4);
  ctx.rotate(earsBack ? -0.45 : 0.2 + Math.sin(o.t * 2.1) * 0.06);
  ctx.fillStyle = DOG.deeper;
  ctx.beginPath();
  ctx.moveTo(-4, -2);
  ctx.quadraticCurveTo(3.4, -3.4, 5.4, 3.4);
  ctx.quadraticCurveTo(5.8, 10.6, 2, 14.6);
  ctx.quadraticCurveTo(-2.2, 13.4, -3.2, 6.4);
  ctx.quadraticCurveTo(-4.4, 1.6, -4, -2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // skull
  ctx.fillStyle = DOG.dark;
  ell(ctx, 0, 0, 10.6, 9.8);
  ctx.fill();
  // mask shading around the eyes keeps the brindle head from reading flat
  ctx.fillStyle = "rgba(61,43,31,0.28)";
  ctx.beginPath();
  ctx.ellipse(-3.4, -2.2, 7.4, 5.4, -0.1, 0, TAU);
  ctx.fill();
  // tan cheeks + brow dots
  ctx.fillStyle = DOG.tan;
  ell(ctx, -4.6, 5.2, 6.4, 4.8, 0.12);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-4.4, -4.4, 1.7, 0, TAU);
  ctx.arc(3.4, -4.6, 1.4, 0, TAU);
  ctx.fill();
  // white blaze
  ctx.fillStyle = DOG.white;
  ctx.beginPath();
  ctx.moveTo(-1.6, -9);
  ctx.quadraticCurveTo(-3.4, -3, -1.4, 3.4);
  ctx.quadraticCurveTo(1.6, 1, 1.8, -8);
  ctx.closePath();
  ctx.fill();

  // muzzle — longer and tapered, the Mountain Cur profile
  ctx.fillStyle = DOG.tan;
  ctx.beginPath();
  ctx.moveTo(-4.6, 1.4);
  ctx.quadraticCurveTo(-14, 2.2, -20.6, 5.4);
  ctx.quadraticCurveTo(-21.4, 8.4, -18.4, 10.2);
  ctx.quadraticCurveTo(-10, 11.2, -3.4, 8.2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = DOG.white;
  ctx.beginPath();
  ctx.ellipse(-15.4, 7.2, 5.2, 3.2, 0.12, 0, TAU);
  ctx.fill();
  // nose
  ctx.fillStyle = DOG.nose;
  ctx.beginPath();
  ctx.ellipse(-20.6, 5.2, 3.1, 2.4, 0.12, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.4)";
  ctx.beginPath();
  ctx.arc(-21.4, 4.3, 0.75, 0, TAU);
  ctx.fill();
  // mouth / tongue
  ctx.strokeStyle = "rgba(60,40,30,0.6)";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-19.4, 8.6);
  ctx.quadraticCurveTo(-16, 12, -10.6, 9.8);
  ctx.stroke();
  if (o.panting || o.barking) {
    ctx.fillStyle = "#e08c8c";
    if (o.barking) {
      ctx.beginPath();
      ctx.ellipse(-16.2, 12.4, 3, 3.8, 0.2, 0, TAU);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(-15.2, 12.4, 2.6, 4, 0.25, 0, TAU);
      ctx.fill();
    }
  }

  // eye
  ctx.fillStyle = DOG.eye;
  ell(ctx, -5.4, -1.4, 2.1, 2.4);
  ctx.fill();
  ctx.fillStyle = "#201710";
  ell(ctx, -5.4, -1.4, 1, 1.9);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.beginPath();
  ctx.arc(-6.1, -2.2, 0.65, 0, TAU);
  ctx.fill();
  // brow
  ctx.strokeStyle = "rgba(60,40,28,0.55)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-9, -5.6);
  ctx.quadraticCurveTo(-6, -7, -3.2, -5.8);
  ctx.stroke();

  // near ear — long floppy flap swinging beside the cheek
  ctx.save();
  ctx.translate(3.4, -8);
  ctx.rotate(earsBack ? -0.65 : -0.06 + Math.sin(o.t * 2.5) * 0.08);
  ctx.fillStyle = DOG.dark;
  ctx.beginPath();
  ctx.moveTo(-4.2, -2);
  ctx.quadraticCurveTo(4, -3.6, 6, 3.6);
  ctx.quadraticCurveTo(6.2, 11.4, 2, 16);
  ctx.quadraticCurveTo(-2.6, 15, -3.6, 7.4);
  ctx.quadraticCurveTo(-4.8, 1.8, -4.2, -2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(199,156,99,0.45)";
  ctx.beginPath();
  ctx.moveTo(-1.4, -0.4);
  ctx.quadraticCurveTo(2.8, 1, 3.4, 7.4);
  ctx.quadraticCurveTo(2.4, 11.4, 0.2, 10.6);
  ctx.quadraticCurveTo(-1.8, 5.6, -1.4, -0.4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // collar + bandana
  ctx.strokeStyle = "#5a4433";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-4, 9.6);
  ctx.lineTo(7.4, 7.4);
  ctx.stroke();
  ctx.fillStyle = DOG.bandana;
  ctx.beginPath();
  ctx.moveTo(0, 9.6);
  ctx.lineTo(10.6, 7.6);
  ctx.quadraticCurveTo(8.4, 17.4, 3.4, 18.2);
  ctx.quadraticCurveTo(0.6, 14.4, 0, 9.6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(247,233,207,0.7)";
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(2.4 + (i % 2) * 4.6, 11.4 + Math.floor(i / 2) * 3.6, 0.85, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  if (o.partyHat) drawPartyHat(ctx, headX, headY - 12, 0.62, o.t);

  ctx.restore();
}

function drawSittingDog(ctx: Ctx, o: DogOpts, breathe: number, wag: number, headDip: number, earsBack: boolean) {
  // haunches
  ctx.fillStyle = DOG.dark;
  ell(ctx, 13, -11, 10.6, 8.4);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(13, -11, 10.6, 8.4, 0, 0, TAU);
  ctx.clip();
  ctx.strokeStyle = "rgba(48,34,24,0.5)";
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  for (let i = 0; i < 5; i++) {
    const sx = 5 + i * 4.2;
    ctx.beginPath();
    ctx.moveTo(sx, -21);
    ctx.quadraticCurveTo(sx + 3.6, -11, sx - 1.2, 0);
    ctx.stroke();
  }
  ctx.restore();
  // tail sweeping out from behind the haunch
  ctx.strokeStyle = DOG.dark;
  ctx.lineWidth = 5.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(16, -12);
  ctx.quadraticCurveTo(29, -14 + wag * 5, 31 + wag * 9, -3);
  ctx.stroke();
  ctx.strokeStyle = DOG.white;
  ctx.lineWidth = 4.8;
  ctx.beginPath();
  ctx.moveTo(29.6 + wag * 8, -6.4 + wag * 2);
  ctx.lineTo(31 + wag * 9, -3);
  ctx.stroke();

  // upright chest
  const g = ctx.createLinearGradient(0, -38, 0, -6);
  g.addColorStop(0, "#7a5230");
  g.addColorStop(1, DOG.dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-9, -4);
  ctx.quadraticCurveTo(-14, -26, -6, -34 + breathe * 0.3);
  ctx.quadraticCurveTo(6, -30, 10, -6);
  ctx.quadraticCurveTo(0, -1, -9, -4);
  ctx.closePath();
  ctx.fill();
  // brindle stripes on the shoulder
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = "rgba(48,34,24,0.42)";
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  for (let i = 0; i < 4; i++) {
    const sx = -2 + i * 3.6;
    ctx.beginPath();
    ctx.moveTo(sx, -32);
    ctx.quadraticCurveTo(sx + 3, -20, sx - 1, -8);
    ctx.stroke();
  }
  ctx.restore();
  // white bib
  ctx.fillStyle = DOG.white;
  ctx.beginPath();
  ctx.moveTo(-6, -30);
  ctx.quadraticCurveTo(-12, -18, -7, -7);
  ctx.quadraticCurveTo(-1, -4, 2, -7);
  ctx.quadraticCurveTo(4, -20, -1, -29);
  ctx.closePath();
  ctx.fill();

  // front paws
  ctx.strokeStyle = DOG.tan;
  ctx.lineWidth = 5.4;
  for (const px of [-8, 2]) {
    ctx.beginPath();
    ctx.moveTo(px, -18);
    ctx.lineTo(px - 1.4, -2.4);
    ctx.stroke();
    ctx.fillStyle = DOG.white;
    ell(ctx, px - 2.6, -1.6, 4, 2.4);
    ctx.fill();
  }

  const headY = -40 + breathe * 0.35 + headDip;
  ctx.save();
  ctx.translate(-5, headY);
  ctx.rotate(o.barking ? -0.22 : headDip * 0.03);
  // ears — floppy flaps hanging beside the skull
  ctx.fillStyle = DOG.deeper;
  ctx.beginPath();
  ctx.moveTo(3.4, -9.4);
  ctx.quadraticCurveTo(12.4, -8.6, 12.4, 1.4);
  ctx.quadraticCurveTo(12, 8.6, 7.6, 10.4);
  ctx.quadraticCurveTo(3.4, 6.4, 3.4, -9.4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = DOG.dark;
  ctx.beginPath();
  ctx.moveTo(0.4, -10.4);
  ctx.quadraticCurveTo(7.4, -10, 7.6, -1);
  ctx.quadraticCurveTo(7.6, 8.4, 4.6, 13.6);
  ctx.quadraticCurveTo(1, 12, 0, 4.4);
  ctx.quadraticCurveTo(-0.8, -3.6, 0.4, -10.4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(199,156,99,0.42)";
  ctx.beginPath();
  ctx.moveTo(2, -7);
  ctx.quadraticCurveTo(5.6, -6, 5.6, 0.4);
  ctx.quadraticCurveTo(5.6, 6, 4, 9.4);
  ctx.quadraticCurveTo(2.2, 7, 2, -7);
  ctx.closePath();
  ctx.fill();
  if (earsBack) {
    ctx.fillStyle = "rgba(74,66,58,0.9)";
    ctx.beginPath();
    ctx.moveTo(-9, -3.4);
    ctx.lineTo(-14, -11);
    ctx.lineTo(-5, -11);
    ctx.fill();
  }
  // head
  ctx.fillStyle = DOG.dark;
  ell(ctx, 0, 0, 10.6, 9.8);
  ctx.fill();
  ctx.fillStyle = DOG.tan;
  ell(ctx, -6, 4.6, 5.6, 4.4, 0.12);
  ctx.fill();
  // blaze
  ctx.fillStyle = DOG.white;
  ctx.beginPath();
  ctx.moveTo(-1.4, -8.6);
  ctx.quadraticCurveTo(-3, -2.6, -1, 3.2);
  ctx.quadraticCurveTo(1.6, 0.4, 1.8, -7.6);
  ctx.closePath();
  ctx.fill();
  // muzzle
  ctx.fillStyle = DOG.tan;
  ell(ctx, -9.4, 5.4, 7.4, 4.8, 0.06);
  ctx.fill();
  ctx.fillStyle = DOG.white;
  ell(ctx, -11, 6.8, 5, 3);
  ctx.fill();
  ctx.fillStyle = DOG.nose;
  ell(ctx, -15.4, 4, 2.6, 2.1, 0.1);
  ctx.fill();
  // eye
  ctx.fillStyle = DOG.eye;
  ell(ctx, -4.4, -0.8, 2, 2.3);
  ctx.fill();
  ctx.fillStyle = "#201710";
  ell(ctx, -4.4, -0.8, 0.95, 1.8);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.beginPath();
  ctx.arc(-5, -1.6, 0.6, 0, TAU);
  ctx.fill();
  // mouth
  ctx.strokeStyle = "rgba(60,40,30,0.6)";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-14, 7.4);
  ctx.quadraticCurveTo(-11, 10.2, -7.4, 8.4);
  ctx.stroke();
  if (o.panting || o.barking) {
    ctx.fillStyle = "#e08c8c";
    ctx.beginPath();
    ctx.ellipse(-10.6, 11, 2.6, 3.6, 0.2, 0, TAU);
    ctx.fill();
  }
  // bandana
  ctx.fillStyle = DOG.bandana;
  ctx.beginPath();
  ctx.moveTo(-6, 8);
  ctx.lineTo(5, 7.4);
  ctx.quadraticCurveTo(3.4, 17, -1.4, 18);
  ctx.quadraticCurveTo(-4.4, 13.6, -6, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(247,233,207,0.7)";
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(-3 + i * 3.4, 12 + (i % 2) * 2, 0.8, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  if (o.partyHat) drawPartyHat(ctx, -5, headY - 12, 0.6, o.t);
}

function drawPartyHat(ctx: Ctx, x: number, y: number, s: number, t: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.rotate(-0.16 + Math.sin(t * 1.6) * 0.03);
  ctx.fillStyle = "#e0a33f";
  ctx.beginPath();
  ctx.moveTo(-9, 0);
  ctx.lineTo(9, 0);
  ctx.lineTo(0, -22);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(196,105,74,0.85)";
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.translate(-5 + i * 5, -4 - i * 6);
    ctx.rotate(-0.5);
    rrect(ctx, -3, -1, 6, 2, 1);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = "#f6e3c2";
  ctx.beginPath();
  ctx.arc(0, -23, 2.6, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Loop used by the finale to know how wide the cake glow should be. */
export function clampCandles(v: number) {
  return Math.max(0, Math.min(41, v));
}
