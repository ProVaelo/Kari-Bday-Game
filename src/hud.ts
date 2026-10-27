/**
 * The Quiet Ribbon HUD.
 *
 * Phase 1 of the revamp: the five stacked pills are gone. What is left is one
 * ribbon in the top-left (progress pips, the goal, the clock), one contextual
 * verb button under the thumb, an edge marker that only appears when its target
 * is off-screen, and a single notification line that borrows the ribbon's
 * second row instead of stacking a toast underneath it.
 *
 * Everything here is drawn in CSS pixels; `hudScale` is the one place that
 * decides how big the chrome gets, so a phone and a desktop agree on the
 * layout and disagree only on the size.
 */
import { type Ctx, TAU, clamp, ell, rrect, rgba, text, wrapText } from "./paint";
import { iconClock, iconPaw, type Btn } from "./ui";

/* ------------------------------------------------------------------ */
/* Tokens                                                              */
/* ------------------------------------------------------------------ */

/** "Late afternoon, beeswax and barn red." Named so no panel invents a grey. */
export const TOK = {
  ink: "#2a1a14",
  parchment: "#f7e9cf",
  crumb: "#e6d2b2",
  hearth: "#c4694a",
  hearthDark: "#a04f35",
  beeswax: "#e8c46b",
  sage: "#7f9166",
  barnred: "#9e4436",
  ribbon: "#6e8ca8",
  panel: "rgba(43,29,22,0.76)",
  panelSolid: "rgba(41,28,21,0.94)",
} as const;

/**
 * Type scale, in CSS px before `hudScale`. 17 is the floor for anything the
 * player has to read; nothing functional goes below it.
 */
export const TYPE = { display: 34, title: 24, ui: 17 } as const;

/** `quick` is press states and fades; the rest arrive in later phases. */
export const MOTION = { quick: 0.12, settle: 0.26, ceremony: 0.9 } as const;

export interface Pad {
  top: number;
  right: number;
  bottom: number;
  left: number;
}
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const SANS = 'Nunito, "Trebuchet MS", system-ui, sans-serif';
const SERIF = "Fraunces, Georgia, serif";

/**
 * One scale for all chrome. The floor is 1 so phone text never drops under the
 * 17px readable minimum; the ceiling keeps a desktop from looking empty.
 */
export function hudScale(w: number, h: number) {
  return clamp(Math.min(w / 430, h / 820), 1, 1.6);
}

/** Width of a string in the given face; the HUD measures before it draws. */
export function textWidth(ctx: Ctx, str: string, size: number, weight = 700, font = SANS) {
  ctx.save();
  ctx.font = `${weight} ${size}px ${font}`;
  const w = ctx.measureText(str).width;
  ctx.restore();
  return w;
}

/* ------------------------------------------------------------------ */
/* Notifications                                                       */
/* ------------------------------------------------------------------ */

export type NoteKind = "info" | "hint" | "milestone";

const RANK: Record<NoteKind, number> = { info: 0, hint: 1, milestone: 2 };
const NOTE_DUR: Record<NoteKind, number> = { info: 3.5, hint: 4.6, milestone: 4.6 };

export interface Note {
  text: string;
  kind: NoteKind;
  t: number;
  dur: number;
}

/**
 * One line at a time, at most two more waiting. A milestone can never swallow a
 * cat's hint: hints and milestones jump the queue of ordinary remarks, and the
 * queue is short enough that nothing sits for long.
 */
export class Notifications {
  private current: Note | null = null;
  private waiting: Note[] = [];
  /** Reduced motion: swap instantly instead of fading. */
  instant = false;

  get active(): Note | null {
    return this.current;
  }

  get alpha(): number {
    const n = this.current;
    if (!n) return 0;
    if (this.instant) return 1;
    return clamp(Math.min(n.t / MOTION.quick, (n.dur - n.t) / 0.4), 0, 1);
  }

  push(line: string, kind: NoteKind = "info") {
    const note: Note = { text: line, kind, t: 0, dur: NOTE_DUR[kind] };
    if (!this.current) {
      this.current = note;
      return;
    }
    const at = this.waiting.findIndex((n) => RANK[n.kind] < RANK[kind]);
    if (at < 0) this.waiting.push(note);
    else this.waiting.splice(at, 0, note);
    if (this.waiting.length > 2) this.waiting.shift();
  }

  update(dt: number) {
    if (!this.current) {
      this.current = this.waiting.shift() ?? null;
      return;
    }
    this.current.t += dt;
    if (this.current.t >= this.current.dur) this.current = this.waiting.shift() ?? null;
  }

  clear() {
    this.current = null;
    this.waiting = [];
  }
}

/* ------------------------------------------------------------------ */
/* Ribbon                                                              */
/* ------------------------------------------------------------------ */

const PIP_W = 6;
const PIP_GAP = 3;
const PADX = 14;
const PADY = 9;
const ROW1 = 22;
const LINE = 22;

export interface RibbonOpts {
  w: number;
  h: number;
  scale: number;
  pad: Pad;
  cats: number;
  birds: number;
  catsTotal: number;
  birdsTotal: number;
  objective: string;
  clock: string;
  note: { text: string; kind: NoteKind; alpha: number } | null;
  open: boolean;
  /** 0..1 bump when a pip fills. */
  pulse: number;
  t: number;
  inHand: string[];
  sound: boolean;
}

export interface RibbonResult {
  box: Rect;
  card: Rect | null;
  chips: Array<Rect & { kind: "help" | "sound" }>;
}

/** Text shown in the ribbon's second row: a notification borrows it from the goal. */
function rowText(o: RibbonOpts) {
  if (o.note) return { str: o.note.text, color: noteColor(o.note.kind), alpha: o.note.alpha };
  return { str: o.objective, color: rgba(TOK.parchment, 0.92), alpha: 1 };
}

function noteColor(kind: NoteKind) {
  if (kind === "milestone") return TOK.beeswax;
  if (kind === "hint") return "#fff3d6";
  return rgba(TOK.parchment, 0.9);
}

/** The one place the ribbon's geometry is decided, so drawing and hit tests agree. */
export function ribbonBox(ctx: Ctx, o: RibbonOpts): Rect {
  const s = o.scale;
  const w = Math.min(o.w - 24 * s - o.pad.left - o.pad.right, 340 * s);
  const inner = w - PADX * 2 * s;
  const shown = rowText(o);
  const lines = Math.max(
    1,
    Math.min(2, wrapText(ctx, o.objective, inner, TYPE.ui * s, 600).length),
    shown.str ? Math.min(2, wrapText(ctx, shown.str, inner, TYPE.ui * s, 600).length) : 1,
  );
  const h = (PADY * 2 + ROW1 + 3 + LINE * lines) * s;
  return { x: 12 * s + o.pad.left, y: 12 * s + o.pad.top, w, h };
}

export function drawRibbon(ctx: Ctx, o: RibbonOpts): RibbonResult {
  const s = o.scale;
  const box = ribbonBox(ctx, o);
  const inner = box.w - PADX * 2 * s;
  const shown = rowText(o);

  ctx.save();
  // the pulse is a bump about the ribbon's own top-left, never a jitter
  if (o.pulse > 0) {
    const p = o.pulse;
    ctx.translate(box.x, box.y + box.h / 2);
    ctx.scale(1 + 0.035 * p, 1 + 0.035 * p);
    ctx.translate(-box.x, -(box.y + box.h / 2));
  }

  ctx.fillStyle = "rgba(18,11,8,0.3)";
  rrect(ctx, box.x + 1.5 * s, box.y + 2.5 * s, box.w, box.h, 16 * s);
  ctx.fill();
  ctx.fillStyle = TOK.panel;
  rrect(ctx, box.x, box.y, box.w, box.h, 16 * s);
  ctx.fill();
  ctx.strokeStyle = "rgba(247,233,207,0.24)";
  ctx.lineWidth = 1.4 * s;
  ctx.stroke();

  // ---- row one: pips left, the clock right -------------------------
  const cy = box.y + PADY * s + (ROW1 * s) / 2;
  const px0 = box.x + PADX * s;
  const pipH = 15 * s;
  let px = px0;
  const total = o.catsTotal + o.birdsTotal;
  for (let i = 0; i < total; i++) {
    const isCat = i < o.catsTotal;
    const filled = isCat ? i < o.cats : i - o.catsTotal < o.birds;
    ctx.beginPath();
    if (filled) {
      // a bar standing up: sixteen of these is a shape you can read at a glance
      rrect(ctx, px, cy - pipH / 2, PIP_W * s, pipH, 3 * s);
      ctx.fillStyle = TOK.beeswax;
      ctx.fill();
    } else {
      // unfilled marks are beads, not empty boxes, so an empty ribbon never
      // reads as a row of zeroes
      ctx.arc(px + (PIP_W * s) / 2, cy, 3.1 * s, 0, TAU);
      ctx.fillStyle = "rgba(230,210,178,0.32)";
      ctx.fill();
    }
    px += PIP_W * s + PIP_GAP * s;
    if (i === o.catsTotal - 1) {
      // a gap between the cat pips and the bird pips reads the two counts apart
      ctx.fillStyle = "rgba(247,233,207,0.35)";
      ctx.beginPath();
      ctx.arc(px + 2.6 * s, cy, 1.5 * s, 0, TAU);
      ctx.fill();
      px += 5.2 * s + PIP_GAP * s;
    }
  }

  const clockW = textWidth(ctx, o.clock, TYPE.ui * s, 700, SERIF);
  iconClock(ctx, box.x + box.w - PADX * s - clockW - 11 * s, cy, 8 * s, rgba(TOK.parchment, 0.7));
  text(ctx, o.clock, box.x + box.w - PADX * s, cy, TYPE.ui * s, rgba(TOK.parchment, 0.88), {
    align: "right",
    weight: 700,
    font: SERIF,
  });

  // ---- row two: the goal, or whatever just happened ----------------
  const lines = wrapText(ctx, shown.str, inner, TYPE.ui * s, 600);
  let ty = box.y + PADY * s + ROW1 * s + 3 * s + (LINE * s) / 2;
  for (const ln of lines.slice(0, 2)) {
    text(ctx, ln, px0, ty, TYPE.ui * s, shown.color, { weight: 600, alpha: shown.alpha });
    ty += LINE * s;
  }
  ctx.restore();

  let card: Rect | null = null;
  const chips: RibbonResult["chips"] = [];
  if (o.open) {
    const r = drawCard(ctx, o, box);
    card = r.card;
    chips.push(...r.chips);
  }
  return { box, card, chips };
}

function drawCard(ctx: Ctx, o: RibbonOpts, box: Rect): { card: Rect; chips: RibbonResult["chips"] } {
  const s = o.scale;
  const x = box.x;
  const y = box.y + box.h + 8 * s;
  const w = Math.min(Math.max(box.w, 268 * s), o.w - 24 * s - o.pad.left - o.pad.right);
  const padx = 16 * s;
  const inner = w - padx * 2;
  const rows = 2;
  const h = (PADY * 2 + TYPE.title + 8 + rows * 30 + 12 + LINE + 12 + 44) * s;
  const card: Rect = { x, y, w, h };

  ctx.save();
  ctx.fillStyle = "rgba(18,11,8,0.34)";
  rrect(ctx, x + 2 * s, y + 3 * s, w, h, 18 * s);
  ctx.fill();
  ctx.fillStyle = rgba(TOK.parchment, 0.97);
  rrect(ctx, x, y, w, h, 18 * s);
  ctx.fill();
  ctx.strokeStyle = rgba(TOK.hearth, 0.55);
  ctx.lineWidth = 1.6 * s;
  ctx.stroke();

  text(ctx, "THE ROUNDUP", x + padx, y + PADY * s + (TYPE.title * s) / 2, TYPE.title * s, "#7a3f2b", {
    weight: 700,
    font: SERIF,
  });

  let ry = y + PADY * s + TYPE.title * s + 8 * s;
  for (const row of [
    { label: "CATS", got: o.cats, total: o.catsTotal },
    { label: "BIRDS", got: o.birds, total: o.birdsTotal },
  ]) {
    const mid = ry + 15 * s;
    text(ctx, row.label, x + padx, mid, TYPE.ui * s, rgba(TOK.ink, 0.62), { weight: 700 });
    const labelW = textWidth(ctx, row.label, TYPE.ui * s, 700);
    const need = `${row.got} / ${row.total}`;
    const numW = textWidth(ctx, need, TYPE.title * s, 700, SERIF);
    text(ctx, need, x + w - padx, mid, TYPE.title * s, TOK.ink, { align: "right", weight: 700, font: SERIF });
    // the same pips as the ribbon, at a size you can count
    const available = inner - labelW - numW - 24 * s;
    const pw = clamp((available - (row.total - 1) * 4 * s) / row.total, 4 * s, 10 * s);
    let ppx = x + padx + labelW + 14 * s;
    for (let i = 0; i < row.total; i++) {
      ctx.beginPath();
      rrect(ctx, ppx, mid - 9 * s, pw, 18 * s, 3 * s);
      if (i < row.got) {
        ctx.fillStyle = TOK.beeswax;
        ctx.fill();
      } else {
        ctx.fillStyle = "rgba(230,210,178,0.5)";
        ctx.fill();
        ctx.strokeStyle = "rgba(120,86,54,0.4)";
        ctx.lineWidth = 1.1 * s;
        ctx.stroke();
      }
      ppx += pw + 4 * s;
    }
    ry += 30 * s;
  }

  ry += 4 * s;
  const hand = o.inHand.length ? `IN HAND · ${o.inHand.join(" · ")}` : "IN HAND · nothing yet";
  text(ctx, hand, x + padx, ry + LINE * s * 0.5, TYPE.ui * s, rgba(TOK.ink, 0.78), { weight: 600 });

  const chips: RibbonResult["chips"] = [];
  const chipH = 44 * s;
  const chipY = y + h - PADY * s - chipH;
  let cx2 = x + padx;
  const defs: Array<{ kind: "help" | "sound"; label: string }> = [
    { kind: "help", label: "How to play" },
    { kind: "sound", label: o.sound ? "Sound on" : "Muted" },
  ];
  for (const d of defs) {
    const cw = textWidth(ctx, d.label, TYPE.ui * s, 700) + 26 * s;
    ctx.fillStyle = d.kind === "sound" && !o.sound ? "rgba(42,26,20,0.12)" : rgba(TOK.sage, 0.26);
    rrect(ctx, cx2, chipY, cw, chipH, chipH / 2);
    ctx.fill();
    ctx.strokeStyle = d.kind === "sound" && !o.sound ? "rgba(42,26,20,0.22)" : rgba(TOK.sage, 0.75);
    ctx.lineWidth = 1.4 * s;
    ctx.stroke();
    text(ctx, d.label, cx2 + cw / 2, chipY + chipH / 2, TYPE.ui * s, TOK.ink, { align: "center", weight: 700 });
    chips.push({ x: cx2, y: chipY, w: cw, h: chipH, kind: d.kind });
    cx2 += cw + 10 * s;
  }

  // an up chevron: the ribbon collapses the card again
  ctx.strokeStyle = rgba(TOK.ink, 0.5);
  ctx.lineWidth = 2.2 * s;
  ctx.beginPath();
  ctx.moveTo(x + w - padx - 16 * s, y + PADY * s + 14 * s);
  ctx.lineTo(x + w - padx - 8 * s, y + PADY * s + 6 * s);
  ctx.lineTo(x + w - padx, y + PADY * s + 14 * s);
  ctx.stroke();
  ctx.restore();
  return { card, chips };
}

/* ------------------------------------------------------------------ */
/* Edge marker                                                         */
/* ------------------------------------------------------------------ */

/** Small chevron + name pinned to the screen edge in the direction of the target. */
export function drawEdgeMarker(
  ctx: Ctx,
  o: {
    w: number;
    h: number;
    pad: Pad;
    scale: number;
    /** target direction, as a vector from screen centre */
    dx: number;
    dy: number;
    label: string;
    dist: number;
    alpha: number;
    t: number;
    topClear: number;
  },
) {
  const s = o.scale;
  if (o.alpha <= 0.01 || !o.label) return;
  const far = o.dist > 100;
  const label = o.label;
  const dist = far ? `${o.dist} m` : "";
  const tw = textWidth(ctx, label, TYPE.ui * s, 700);
  const dw = dist ? textWidth(ctx, dist, TYPE.ui * s, 600) + 8 * s : 0;
  const pw = 14 * s + 26 * s + tw + dw + 14 * s;
  const ph = 44 * s;

  const margin = 12 * s;
  const minX = margin + o.pad.left;
  const maxX = o.w - margin - o.pad.right;
  const minY = Math.max(margin + o.pad.top, o.topClear);
  const maxY = o.h - margin - o.pad.bottom;
  const cx = o.w / 2;
  const cy = o.h / 2;
  const len = Math.hypot(o.dx, o.dy) || 1;
  const ux = o.dx / len;
  const uy = o.dy / len;
  const tx = Math.abs(ux) > 1e-4 ? ((ux > 0 ? maxX : minX) - cx) / ux : Infinity;
  const ty = Math.abs(uy) > 1e-4 ? ((uy > 0 ? maxY : minY) - cy) / uy : Infinity;
  const hit = Math.max(0, Math.min(tx, ty));
  const mx = clamp(cx + ux * hit, minX + pw / 2, maxX - pw / 2);
  const my = clamp(cy + uy * hit, minY + ph / 2, maxY - ph / 2);
  const ang = Math.atan2(uy, ux);

  ctx.save();
  ctx.globalAlpha = o.alpha;
  ctx.fillStyle = "rgba(28,19,14,0.72)";
  rrect(ctx, mx - pw / 2, my - ph / 2, pw, ph, ph / 2);
  ctx.fill();
  ctx.strokeStyle = rgba(TOK.beeswax, 0.45);
  ctx.lineWidth = 1.4 * s;
  ctx.stroke();

  const bob = Math.sin(o.t * 3.2) * 2 * s;
  ctx.save();
  ctx.translate(mx - pw / 2 + 22 * s + Math.cos(ang) * bob, my + Math.sin(ang) * bob);
  ctx.rotate(ang);
  ctx.fillStyle = TOK.beeswax;
  ctx.beginPath();
  ctx.moveTo(9 * s, 0);
  ctx.lineTo(-6 * s, -7 * s);
  ctx.lineTo(-3 * s, 0);
  ctx.lineTo(-6 * s, 7 * s);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  text(ctx, label, mx - pw / 2 + 36 * s, my, TYPE.ui * s, TOK.parchment, { weight: 700 });
  if (dist) {
    text(ctx, dist, mx + pw / 2 - 14 * s, my, TYPE.ui * s, rgba(TOK.parchment, 0.72), {
      align: "right",
      weight: 600,
    });
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Contextual buttons                                                  */
/* ------------------------------------------------------------------ */

/** Sized from its own label, so the verb and the pill always agree. */
export function verbButtonBox(ctx: Ctx, label: string, o: { w: number; h: number; scale: number; pad: Pad }): Rect {
  const s = o.scale;
  const tw = textWidth(ctx, label, TYPE.ui * s, 700);
  const w = Math.max(166 * s, 18 * s + 26 * s + 12 * s + tw + 18 * s);
  const h = 64 * s;
  return { x: o.w - 16 * s - o.pad.right - w, y: o.h - 30 * s - o.pad.bottom - h, w, h };
}

export function drawVerbButton(
  ctx: Ctx,
  o: { box: Rect; scale: number; label: string; icon: Btn["icon"]; pressed: boolean; appear: number },
) {
  const s = o.scale;
  const { x, y, w, h } = o.box;
  const ease = o.appear * o.appear * (3 - 2 * o.appear);
  ctx.save();
  ctx.globalAlpha = clamp(ease, 0, 1);
  ctx.translate(x + w / 2, y + h / 2 + (1 - ease) * 10 * s);
  ctx.scale(o.pressed ? 0.96 : 1, o.pressed ? 0.96 : 1);
  ctx.translate(-(x + w / 2), -(y + h / 2));

  ctx.fillStyle = "rgba(20,12,8,0.34)";
  ell(ctx, x + w / 2, y + h + 5 * s, w * 0.46, 6 * s);
  ctx.fill();

  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, "#d07a58");
  g.addColorStop(1, TOK.hearthDark);
  ctx.fillStyle = g;
  rrect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,229,200,0.8)";
  ctx.lineWidth = 2.2 * s;
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.2)";
  ctx.lineWidth = 1.2 * s;
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + h * 0.3, w * 0.4, h * 0.22, 0, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();

  o.icon(ctx, x + 18 * s + 13 * s, y + h / 2, 13 * s, "#fdf1dd");
  text(ctx, o.label, x + 18 * s + 26 * s + 12 * s, y + h / 2, TYPE.ui * s, "#fdf1dd", { weight: 700 });
  ctx.restore();
}

/** The secondary control: pspsps, or send Belma. Its cooldown arc lives inside. */
export function drawCallButton(
  ctx: Ctx,
  o: {
    x: number;
    y: number;
    r: number;
    scale: number;
    icon: Btn["icon"];
    cooldown: number;
    appear: number;
    pressed: boolean;
  },
) {
  const r = o.r;
  const ease = o.appear * o.appear * (3 - 2 * o.appear);
  ctx.save();
  ctx.globalAlpha = clamp(ease, 0, 1);
  ctx.translate(o.x, o.y + (1 - ease) * 8 * o.scale);
  ctx.scale(o.pressed ? 0.94 : 1, o.pressed ? 0.94 : 1);
  ctx.fillStyle = "rgba(20,12,8,0.3)";
  ell(ctx, 1.5, r * 0.6, r * 1.02, r * 0.32);
  ctx.fill();
  const g = ctx.createLinearGradient(0, -r, 0, r);
  g.addColorStop(0, "rgba(247,233,207,0.96)");
  g.addColorStop(1, "rgba(226,207,175,0.92)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "rgba(60,40,30,0.5)";
  ctx.lineWidth = 2.2;
  ctx.stroke();
  if (o.cooldown > 0) {
    ctx.strokeStyle = "rgba(42,26,20,0.2)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, r - 6, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = TOK.hearth;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, 0, r - 6, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(o.cooldown, 0, 1));
    ctx.stroke();
  }
  o.icon(ctx, 0, -1, r * 0.5, TOK.ink);
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Touch stick                                                         */
/* ------------------------------------------------------------------ */

/**
 * Nothing sits in the world at rest: the ring fades in under the thumb and
 * fades out when the finger lifts. The inner ring is the deadzone, so the
 * knob's travel reads as intentional.
 */
export function drawTouchStick(
  ctx: Ctx,
  o: { x: number; y: number; dx: number; dy: number; alpha: number; scale: number },
) {
  if (o.alpha <= 0.01) return;
  const s = o.scale;
  const R = 58 * s;
  ctx.save();
  ctx.globalAlpha = clamp(o.alpha, 0, 1);
  ctx.fillStyle = "rgba(30,20,14,0.3)";
  ctx.beginPath();
  ctx.arc(o.x, o.y, R, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "rgba(247,233,207,0.45)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = "rgba(247,233,207,0.22)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(o.x, o.y, 15 * s, 0, TAU);
  ctx.stroke();

  const kx = o.x + o.dx * 40 * s;
  const ky = o.y + o.dy * 40 * s;
  const g = ctx.createRadialGradient(kx - 6, ky - 8, 2, kx, ky, 26 * s);
  g.addColorStop(0, "rgba(253,243,222,0.98)");
  g.addColorStop(1, "rgba(214,190,152,0.95)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(kx, ky, 24 * s, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "rgba(60,40,30,0.4)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "rgba(80,56,40,0.5)";
  iconPaw(ctx, kx, ky, 13 * s, "rgba(80,56,40,0.45)");
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Notification line for screens without a ribbon                       */
/* ------------------------------------------------------------------ */

export function drawNote(
  ctx: Ctx,
  o: { x: number; y: number; w: number; text: string; kind: NoteKind; alpha: number; scale: number },
) {
  if (o.alpha <= 0.01 || !o.text) return;
  const s = o.scale;
  const lines = wrapText(ctx, o.text, o.w - 28 * s, TYPE.ui * s, 600);
  const h = (lines.length * LINE + 14) * s;
  ctx.save();
  ctx.globalAlpha = clamp(o.alpha, 0, 1);
  ctx.fillStyle = "rgba(38,24,18,0.78)";
  rrect(ctx, o.x - o.w / 2, o.y, o.w, h, 14 * s);
  ctx.fill();
  ctx.strokeStyle = rgba(noteColor(o.kind), 0.45);
  ctx.lineWidth = 1.4 * s;
  ctx.stroke();
  lines.forEach((ln, i) =>
    text(ctx, ln, o.x, o.y + 7 * s + (LINE * s) / 2 + i * LINE * s, TYPE.ui * s, noteColor(o.kind), {
      align: "center",
      weight: 600,
    }),
  );
  ctx.restore();
}
