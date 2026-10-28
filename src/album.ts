/**
 * The Album (Phase 2).
 *
 * Every cat and every bird gets a card. A card you have not found is an ink
 * silhouette with its quirk line hidden, so the gaps in the page are the quest
 * log rather than a wall of instructions: you learn what a cat wants out in the
 * world (hint bubbles, the ribbon's notification line, Eric), and the album is
 * where it becomes a keepsake afterwards.
 *
 * Portraits are baked into small offscreen canvases and cached per state, so an
 * open album costs a handful of drawImage calls rather than sixteen characters
 * drawn every frame. Nothing here reads game state: the caller hands in cards.
 */
import { drawCat, drawChicken, type CatKind, type ChickenCoat } from "./cast";
import { type Ctx, TAU, clamp, easeOutBack, rrect, rgba, text, wrapText } from "./paint";
import { MOTION, TOK, TYPE, textWidth, type Pad, type Rect } from "./hud";

export type CardState = "unknown" | "met" | "found";

export interface CardSpec {
  key: string;
  name: string;
  subtitle: string;
  /** The quirk, written as a memory. Hidden until the card is found. */
  line: string;
  state: CardState;
  /** Bird rows are one line tall; cats and Rambo get the full card. */
  compact: boolean;
  /** Pree Pree and Rambo get the loudest discovery card. */
  loud: boolean;
  /** Height of the figure in its own units, for fitting the portrait. */
  tall: number;
  /** Draws the character at scale 1 with its feet at the origin. */
  figure: (ctx: Ctx, s: number) => void;
}

const LINE = 22;
const CACHE = new Map<string, HTMLCanvasElement>();

/* ------------------------------------------------------------------ */
/* Portraits                                                           */
/* ------------------------------------------------------------------ */

/**
 * A sticker the size of `size`, with the character drawn over a warm backdrop.
 * A card nobody has met gets the figure flattened to ink on its own layer, so
 * the silhouette is a silhouette rather than a dimmed drawing; met cards keep
 * their colours and are only missing their line of writing.
 */
function portraitOf(spec: CardSpec, state: CardState, size: number): HTMLCanvasElement {
  const ck = `${spec.key}:${state}:${size}`;
  const hit = CACHE.get(ck);
  if (hit) return hit;

  const dpr = 2;
  const c = document.createElement("canvas");
  c.width = Math.round(size * dpr);
  c.height = Math.round(size * dpr);
  const g = c.getContext("2d");
  if (!g) return c;
  g.scale(dpr, dpr);
  const radius = size * 0.24;
  const bg = g.createLinearGradient(0, 0, 0, size);
  const lit = state !== "unknown";
  bg.addColorStop(0, lit ? "#f3e6cb" : "#dbd0bb");
  bg.addColorStop(1, lit ? "#dcc79f" : "#c3b8a2");
  g.fillStyle = bg;
  rrect(g, 0, 0, size, size, radius);
  g.fill();

  const fig = document.createElement("canvas");
  fig.width = c.width;
  fig.height = c.height;
  const fg = fig.getContext("2d");
  if (fg) {
    fg.scale(dpr, dpr);
    fg.save();
    rrect(fg, 0, 0, size, size, radius);
    fg.clip();
    const fit = (size * 0.78) / spec.tall;
    fg.translate(size / 2, size * 0.93);
    fg.scale(fit, fit);
    spec.figure(fg, fit);
    fg.restore();
    if (state === "unknown") {
      fg.setTransform(1, 0, 0, 1, 0, 0);
      fg.globalCompositeOperation = "source-atop";
      fg.fillStyle = "rgba(42,26,20,0.92)";
      fg.fillRect(0, 0, fig.width, fig.height);
      fg.globalCompositeOperation = "source-over";
    }
    g.drawImage(fig, 0, 0, size, size);
  }

  g.strokeStyle = "rgba(90,60,40,0.4)";
  g.lineWidth = 1.4;
  rrect(g, 0.7, 0.7, size - 1.4, size - 1.4, radius);
  g.stroke();
  CACHE.set(ck, c);
  return c;
}

export function drawPortrait(ctx: Ctx, spec: CardSpec, x: number, y: number, size: number) {
  ctx.drawImage(portraitOf(spec, spec.state, size), x, y, size, size);
}

/** Card builders so callers describe a cat or bird, never a draw call. */
export function catCard(
  o: { key: string; name: string; kind: CatKind; subtitle: string; line: string; state: CardState; loud?: boolean },
): CardSpec {
  return {
    key: o.key,
    name: o.name,
    subtitle: o.subtitle,
    line: o.line,
    state: o.state,
    compact: false,
    loud: !!o.loud,
    tall: 54,
    figure: (ctx) =>
      drawCat(ctx, {
        x: 0,
        y: 0,
        t: 0.7,
        kind: o.kind,
        name: o.name,
        facing: "left",
        sitting: true,
        scale: 1,
        purr: 0.5,
      }),
  };
}

export function birdCard(
  o: { key: string; name: string; color: ChickenCoat; subtitle: string; line: string; state: CardState; compact?: boolean; loud?: boolean },
): CardSpec {
  const rooster = !!o.color.rooster;
  return {
    key: o.key,
    name: o.name,
    subtitle: o.subtitle,
    line: o.line,
    state: o.state,
    compact: o.compact ?? !rooster,
    loud: !!o.loud,
    tall: rooster ? 42 : 28,
    figure: (ctx) =>
      drawChicken(ctx, {
        x: 0,
        y: 0,
        t: 0.7,
        color: o.color,
        phase: 0.4,
        facing: "left",
        scale: 1,
      }),
  };
}

/* ------------------------------------------------------------------ */
/* Colour and badges                                                   */
/* ------------------------------------------------------------------ */

function noteColor(state: CardState) {
  if (state === "found") return TOK.beeswax;
  if (state === "met") return TOK.sage;
  return "rgba(120,86,54,0.6)";
}

// short badges: the name line and a badge share one 17px line on a phone
function badgeOf(state: CardState) {
  if (state === "found") return "found";
  if (state === "met") return "met";
  return "not yet";
}

function bodyOf(spec: CardSpec) {
  if (spec.state === "found") return spec.line;
  if (spec.state === "met") return "Still out there somewhere.";
  return "Not found yet. The page is waiting.";
}

/* ------------------------------------------------------------------ */
/* The album overlay                                                   */
/* ------------------------------------------------------------------ */

export interface AlbumView {
  crew: CardSpec[];
  flock: CardSpec[];
  tab: 0 | 1;
  inHand: string[];
  sound: boolean;
  /** The wish Kari made. The page keeps it, the way a keepsake would. */
  wish?: string | null;
}

export interface AlbumLayout {
  box: Rect;
  close: Rect;
  tabs: Rect[];
  rows: Rect[];
  chips: Array<Rect & { kind: "help" | "sound" | "settings" }>;
  /** The clipped page the rows scroll inside, and how far they can go. */
  view: Rect;
  contentH: number;
  maxScroll: number;
}

interface RowPlan {
  spec: CardSpec;
  head: string[];
  body: string[];
  badge: string;
  h: number;
  /** The size this row's portrait is drawn at, and the padding it was sized with. */
  portrait: number;
  padY: number;
}

/**
 * Wraps to at most `lines`, and marks the cut with an ellipsis by dropping
 * whole words — a shortened line should read as shortened, not broken.
 */
function wrapClamp(ctx: Ctx, str: string, w: number, size: number, weight: number, lines: number): string[] {
  const all = wrapText(ctx, str, w, size, weight);
  if (all.length <= lines) return all;
  const kept = all.slice(0, Math.max(1, lines));
  let cut = kept[kept.length - 1].replace(/\s+\S*$/, "");
  while (cut.length > 6 && textWidth(ctx, `${cut}…`, size, weight) > w) cut = cut.replace(/\s+\S*$/, "");
  kept[kept.length - 1] = cut.length > 0 ? `${cut}…` : "…";
  return kept;
}

export function drawAlbum(
  ctx: Ctx,
  o: { w: number; h: number; scale: number; pad: Pad; view: AlbumView; t: number; scroll?: number },
): AlbumLayout {
  const s = o.scale;
  const cards = o.view.tab === 0 ? o.view.crew : o.view.flock;
  const found = (list: CardSpec[]) => list.filter((c) => c.state === "found").length;
  const padx = 16 * s;
  const bw = Math.min(o.w - 24 * s - o.pad.left - o.pad.right, 470 * s);
  const bx = o.w / 2 - bw / 2;
  const by = 12 * s + o.pad.top;
  const inner = bw - padx * 2;
  const avail = o.h - 24 * s - o.pad.top - o.pad.bottom;
  const showStamp = o.view.tab === 0 && o.view.crew.length > 0 && found(o.view.crew) === o.view.crew.length;
  // the wish is part of the page, measured before the rows so nothing overlaps
  const wishLines = o.view.wish
    ? wrapClamp(ctx, `the wish · ${o.view.wish.toLowerCase()}`, inner, TYPE.ui * s, 700, 2)
    : [];
  const wishH = wishLines.length ? wishLines.length * LINE * s + 8 * s : 0;
  const headH = 30 * s + LINE * s + 24 * s + wishH;
  const tabH = 48 * s + 10 * s;
  const chipH = 44 * s;
  const stampH = showStamp ? LINE * s + 10 * s : 0;
  // the footer holds the chips, and — when the page is complete — a line of
  // gold above them, so the stamp can never land on top of a button
  const footH = chipH + 16 * s + stampH;

  /**
   * The page tightens until it fits: roomy, dense, then tight. A row is
   * measured with the very numbers that draw it, and a bird's row is shorter
   * than a cat's, because birds carry no line of writing.
   */
  const TIERS = [
    { cat: 54, bird: 40, padY: 16, head: 2, body: 2 },
    { cat: 44, bird: 32, padY: 10, head: 1, body: 1 },
    { cat: 34, bird: 26, padY: 6, head: 1, body: 1 },
  ];
  const plan = (t: (typeof TIERS)[number]): { rows: RowPlan[]; total: number } => {
    const padY = t.padY * s;
    const rows: RowPlan[] = [];
    let total = 0;
    for (const spec of cards) {
      const portrait = (spec.compact ? t.bird : t.cat) * s;
      // the insets the row is drawn with: 10 in, the portrait, 14 out, 12 back
      const textW = inner - portrait - 36 * s;
      const badge = badgeOf(spec.state);
      const badgeW = textWidth(ctx, badge, TYPE.ui * s, 700);
      const head = wrapClamp(
        ctx,
        spec.state === "unknown" ? "? ? ?" : `${spec.name} · ${spec.subtitle}`,
        textW - badgeW - 12 * s,
        TYPE.ui * s,
        700,
        t.head,
      );
      const body =
        spec.compact || spec.state === "unknown" ? [] : wrapClamp(ctx, bodyOf(spec), textW, TYPE.ui * s, 500, t.body);
      const lines = head.length + body.length;
      const h = padY * 2 + Math.max(portrait, lines * LINE * s);
      rows.push({ spec, head, body, badge, h, portrait, padY });
      total += h + 6 * s;
    }
    return { rows, total };
  };

  let tier = 0;
  let p = plan(TIERS[0]);
  while (tier < TIERS.length - 1 && headH + tabH + footH + p.total > avail) {
    tier += 1;
    p = plan(TIERS[tier]);
  }
  const boxH = Math.min(avail, headH + tabH + footH + p.total);
  const box: Rect = { x: bx, y: by, w: bw, h: boxH };
  const chipY = by + boxH - 16 * s - chipH;
  const viewY = by + headH + tabH;
  // both are measured off the same rows, so a page that fits scrolls by zero
  const contentH = Math.max(0, p.total - 6 * s);
  const viewH = Math.max(60 * s, chipY - stampH - 6 * s - viewY);
  const maxScroll = Math.max(0, contentH - viewH);
  const scroll = clamp(o.scroll ?? 0, 0, maxScroll);
  const view: Rect = { x: bx + padx, y: viewY, w: inner, h: viewH };

  ctx.save();
  ctx.fillStyle = "rgba(18,11,8,0.36)";
  rrect(ctx, bx + 2 * s, by + 3 * s, bw, boxH, 22 * s);
  ctx.fill();
  ctx.fillStyle = rgba(TOK.parchment, 0.98);
  rrect(ctx, bx, by, bw, boxH, 22 * s);
  ctx.fill();
  ctx.strokeStyle = rgba(TOK.hearth, 0.5);
  ctx.lineWidth = 1.6 * s;
  ctx.stroke();

  // ---- header -------------------------------------------------------
  text(ctx, "THE ALBUM", bx + padx, by + 16 * s + 15 * s, TYPE.title * s, "#7a3f2b", {
    weight: 700,
    font: "Fraunces, Georgia, serif",
  });
  const close: Rect = { x: bx + bw - padx - 40 * s, y: by + 12 * s, w: 40 * s, h: 40 * s };
  ctx.strokeStyle = rgba(TOK.ink, 0.55);
  ctx.lineWidth = 2.4 * s;
  ctx.beginPath();
  ctx.moveTo(close.x + 12 * s, close.y + 17 * s);
  ctx.lineTo(close.x + 20 * s, close.y + 9 * s);
  ctx.lineTo(close.x + 28 * s, close.y + 17 * s);
  ctx.stroke();

  const hand = o.view.inHand.length ? `in hand: ${o.view.inHand.join(", ")}` : "empty handed";
  const info = `${found(o.view.crew)} of ${o.view.crew.length} cats  ·  ${found(o.view.flock)} of ${o.view.flock.length} birds  ·  ${hand}`;
  text(ctx, info, bx + padx, by + 16 * s + 30 * s + 13 * s, TYPE.ui * s, rgba(TOK.ink, 0.72), { weight: 600 });
  if (wishLines.length) {
    let wy = by + 16 * s + 30 * s + 13 * s + LINE * s + 4 * s;
    for (const ln of wishLines) {
      text(ctx, ln, bx + padx, wy, TYPE.ui * s, "#7a3f2b", { weight: 700 });
      wy += LINE * s;
    }
  }

  // ---- tabs ---------------------------------------------------------
  const tabs: Rect[] = [];
  const tabY = by + headH;
  const tabW = (inner - 10 * s) / 2;
  const labels = [
    `The crew · ${found(o.view.crew)}/${o.view.crew.length}`,
    `The flock · ${found(o.view.flock)}/${o.view.flock.length}`,
  ];
  labels.forEach((label, i) => {
    const tx = bx + padx + i * (tabW + 10 * s);
    const on = o.view.tab === i;
    ctx.fillStyle = on ? rgba(TOK.hearth, 0.9) : rgba(TOK.sage, 0.2);
    rrect(ctx, tx, tabY, tabW, 48 * s, 24 * s);
    ctx.fill();
    ctx.strokeStyle = on ? "rgba(255,229,200,0.8)" : rgba(TOK.sage, 0.65);
    ctx.lineWidth = 1.6 * s;
    ctx.stroke();
    text(ctx, label, tx + tabW / 2, tabY + 24 * s, TYPE.ui * s, on ? "#fdf1dd" : TOK.ink, {
      align: "center",
      weight: 700,
    });
    tabs.push({ x: tx, y: tabY, w: tabW, h: 48 * s });
  });

  // ---- rows: clipped to the page, and scrolled inside it --------------
  const rows: Rect[] = [];
  let ry = view.y - scroll;
  ctx.save();
  rrect(ctx, view.x, view.y, view.w, view.h, 14 * s);
  ctx.clip();
  for (const rp of p.rows) {
    const rh = rp.h;
    if (ry + rh < view.y || ry > view.y + view.h) {
      ry += rh + 6 * s;
      continue;
    }
    const rect: Rect = { x: bx + padx, y: ry, w: inner, h: rh };
    const state = rp.spec.state;
    ctx.fillStyle = state === "found" ? rgba(TOK.beeswax, 0.16) : "rgba(42,26,20,0.05)";
    rrect(ctx, rect.x, rect.y, rect.w, rect.h, 14 * s);
    ctx.fill();
    if (state === "found") {
      ctx.strokeStyle = rgba(TOK.beeswax, 0.5);
      ctx.lineWidth = 1.2 * s;
      ctx.stroke();
    }

    const portrait = rp.portrait;
    const padY = rp.padY;
    drawPortrait(ctx, rp.spec, rect.x + 10 * s, rect.y + (rh - portrait) / 2, portrait);

    const tx = rect.x + 10 * s + portrait + 14 * s;
    let ty = rect.y + padY + (LINE * s) / 2;
    let first = true;
    for (const line of rp.head) {
      text(ctx, line, tx, ty, TYPE.ui * s, state === "unknown" ? rgba(TOK.ink, 0.5) : TOK.ink, { weight: 700 });
      if (first) {
        text(ctx, rp.badge, rect.x + rect.w - 12 * s, ty, TYPE.ui * s, noteColor(state), { align: "right", weight: 700 });
        first = false;
      }
      ty += LINE * s;
    }
    for (const b of rp.body) {
      text(ctx, b, tx, ty, TYPE.ui * s, rgba(TOK.ink, 0.78), { weight: 500 });
      ty += LINE * s;
    }
    rows.push(rect);
    ry += rh + 6 * s;
  }
  ctx.restore();

  // a thumb, when the page is taller than the frame it is in
  if (maxScroll > 0) {
    const trackY = view.y + 8 * s;
    const trackH = view.h - 16 * s;
    const thumbH = Math.max(30 * s, (trackH * viewH) / contentH);
    const thumbY = trackY + (trackH - thumbH) * (scroll / maxScroll);
    ctx.fillStyle = "rgba(42,26,20,0.12)";
    rrect(ctx, view.x + view.w - 5 * s, trackY, 3.4 * s, trackH, 1.7 * s);
    ctx.fill();
    ctx.fillStyle = rgba(TOK.hearth, 0.5);
    rrect(ctx, view.x + view.w - 5 * s, thumbY, 3.4 * s, thumbH, 1.7 * s);
    ctx.fill();
  }

  // ---- footer -------------------------------------------------------
  const chips: AlbumLayout["chips"] = [];
  let cx2 = bx + padx;
  const defs: Array<{ kind: "help" | "sound" | "settings"; label: string }> = [
    { kind: "help", label: "Help" },
    { kind: "settings", label: "Settings" },
    { kind: "sound", label: o.view.sound ? "Sound on" : "Muted" },
  ];
  for (const d of defs) {
    const cw = textWidth(ctx, d.label, TYPE.ui * s, 700) + 26 * s;
    ctx.fillStyle = d.kind === "sound" && !o.view.sound ? "rgba(42,26,20,0.12)" : rgba(TOK.sage, 0.26);
    rrect(ctx, cx2, chipY, cw, chipH, chipH / 2);
    ctx.fill();
    ctx.strokeStyle = d.kind === "sound" && !o.view.sound ? "rgba(42,26,20,0.22)" : rgba(TOK.sage, 0.75);
    ctx.lineWidth = 1.4 * s;
    ctx.stroke();
    text(ctx, d.label, cx2 + cw / 2, chipY + chipH / 2, TYPE.ui * s, TOK.ink, { align: "center", weight: 700 });
    chips.push({ x: cx2, y: chipY, w: cw, h: chipH, kind: d.kind });
    cx2 += cw + 10 * s;
  }

  // the set payoff: seven of seven gets a line of gold above the buttons
  if (showStamp) {
    text(ctx, "the crew, all home", bx + bw - padx, chipY - (stampH - LINE * s) / 2 - LINE * s * 0.5, TYPE.ui * s, "#7a3f2b", {
      align: "right",
      weight: 700,
    });
  }
  ctx.restore();
  return { box, close, tabs, rows, chips, view, contentH, maxScroll };
}

/* ------------------------------------------------------------------ */
/* The discovery card                                                  */
/* ------------------------------------------------------------------ */

/**
 * The card a gathered character flips in: scaleX from nothing, an overshoot
 * from `easeOutBack` on the way in, a held beat, then a fade. Reduced motion
 * skips the flip rather than shortening it.
 */
export function drawFlip(
  ctx: Ctx,
  o: { w: number; h: number; scale: number; spec: CardSpec; progress: number; reduceMotion: boolean },
) {
  const s = o.scale;
  const pw = Math.min(o.w - 48 * s, 380 * s);
  const ph = 168 * s;
  const cx = o.w / 2;
  const cy = o.h * 0.36;
  const p = clamp(o.progress, 0, 1);
  const flipIn = clamp(p / 0.26, 0, 1);
  const out = clamp((p - 0.8) / 0.2, 0, 1);
  const sx = o.reduceMotion ? 1 : Math.max(0.04, easeOutBack(flipIn));
  const alpha = o.reduceMotion ? 1 - out : Math.min(1, flipIn * 1.6) * (1 - out);

  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.translate(cx, cy + out * 14 * s);
  ctx.scale(sx, 1);
  ctx.translate(-cx, -cy);

  ctx.fillStyle = "rgba(18,11,8,0.4)";
  rrect(ctx, cx - pw / 2 + 2 * s, cy - ph / 2 + 4 * s, pw, ph, 20 * s);
  ctx.fill();
  const g = ctx.createLinearGradient(0, cy - ph / 2, 0, cy + ph / 2);
  g.addColorStop(0, "#fbf1dc");
  g.addColorStop(1, "#e6d0a8");
  ctx.fillStyle = g;
  rrect(ctx, cx - pw / 2, cy - ph / 2, pw, ph, 20 * s);
  ctx.fill();
  ctx.strokeStyle = rgba(TOK.hearth, 0.75);
  ctx.lineWidth = 2.2 * s;
  ctx.stroke();

  const px = cx - pw / 2 + 18 * s;
  drawPortrait(ctx, { ...o.spec, state: "found" }, px, cy - 44 * s, 88 * s);
  const tx = px + 88 * s + 18 * s;
  text(ctx, "JOINED THE PARADE", tx, cy - 58 * s, TYPE.ui * s, "#a04f35", { weight: 700 });
  text(ctx, o.spec.name, tx, cy - 28 * s, TYPE.title * s, TOK.ink, { weight: 700, font: "Fraunces, Georgia, serif" });
  text(ctx, o.spec.subtitle, tx, cy - 2 * s, TYPE.ui * s, rgba(TOK.ink, 0.65), { weight: 600 });
  const lines = wrapText(ctx, o.spec.line, pw - 36 * s, TYPE.ui * s, 500).slice(0, 2);
  lines.forEach((ln, i) => text(ctx, ln, cx - pw / 2 + 18 * s, cy + 26 * s + i * LINE * s, TYPE.ui * s, rgba(TOK.ink, 0.85), { weight: 500 }));

  // a beeswax seal, and a louder one for the two characters who deserve it.
  // The mark inside is drawn rather than typed: a missing glyph would land in
  // the seal as an empty box on a phone whose fonts have no check mark.
  const seal = o.spec.loud ? 30 * s : 24 * s;
  const sx0 = cx + pw / 2 - seal - 8 * s;
  const sy0 = cy + ph / 2 - seal - 8 * s;
  ctx.fillStyle = TOK.beeswax;
  ctx.beginPath();
  ctx.arc(sx0, sy0, seal, 0, TAU);
  ctx.fill();
  if (o.spec.loud) {
    ctx.strokeStyle = "rgba(90,52,24,0.4)";
    ctx.lineWidth = 1.6 * s;
    ctx.beginPath();
    ctx.arc(sx0, sy0, seal - 4 * s, 0, TAU);
    ctx.stroke();
  }
  ctx.strokeStyle = "#5a3418";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = (o.spec.loud ? 4.2 : 3.4) * s;
  ctx.beginPath();
  ctx.moveTo(sx0 - seal * 0.44, sy0 + seal * 0.02);
  ctx.lineTo(sx0 - seal * 0.12, sy0 + seal * 0.34);
  ctx.lineTo(sx0 + seal * 0.44, sy0 - seal * 0.36);
  ctx.stroke();
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* The end-screen spread                                               */
/* ------------------------------------------------------------------ */

/**
 * Height `drawSpread` will take for this many cards, so a caller can decide
 * whether the spread fits above the photo before committing to the layout.
 */
export function spreadHeight(w: number, scale: number, crew: number) {
  const s = scale;
  const inner = Math.min(w, 460 * s) - 16 * s * 2;
  const cell = inner / 4;
  const medallion = Math.min(cell * 0.6, 46 * s);
  return 30 * s + Math.ceil(crew / 4) * (medallion + 26 * s) + 26 * s + 26 * s;
}

/** Returns the height it used, so the caller can lay the photo out below it. */
export function drawSpread(
  ctx: Ctx,
  o: { x: number; y: number; w: number; scale: number; crew: CardSpec[]; flock: CardSpec[]; alpha: number },
) {
  const s = o.scale;
  const padx = 16 * s;
  const pw = Math.min(o.w, 460 * s);
  const inner = pw - padx * 2;
  const perRow = 4;
  const cell = inner / perRow;
  const medallion = Math.min(cell * 0.6, 46 * s);
  const h = spreadHeight(o.w, s, o.crew.length);

  ctx.save();
  ctx.globalAlpha = clamp(o.alpha, 0, 1);
  ctx.fillStyle = "rgba(18,11,8,0.34)";
  rrect(ctx, o.x - pw / 2 + 2 * s, o.y + 3 * s, pw, h, 20 * s);
  ctx.fill();
  ctx.fillStyle = rgba(TOK.parchment, 0.97);
  rrect(ctx, o.x - pw / 2, o.y, pw, h, 20 * s);
  ctx.fill();
  ctx.strokeStyle = rgba(TOK.beeswax, 0.6);
  ctx.lineWidth = 1.6 * s;
  ctx.stroke();

  text(ctx, "EVERYONE, IN ONE PHOTO", o.x, o.y + 22 * s, TYPE.ui * s, "#7a3f2b", { align: "center", weight: 700 });

  o.crew.forEach((spec, i) => {
    const col = i % perRow;
    const row = Math.floor(i / perRow);
    const cellX = o.x - pw / 2 + padx + col * cell + cell / 2;
    const cellY = o.y + 38 * s + row * (medallion + 26 * s);
    drawPortrait(ctx, spec, cellX - medallion / 2, cellY, medallion);
    text(ctx, spec.name, cellX, cellY + medallion + 12 * s, TYPE.ui * s, TOK.ink, { align: "center", weight: 700 });
  });

  const r = o.flock.find((f) => !f.compact);
  const birds = `nine birds home, including ${r ? r.name : "Rambo"} the rooster`;
  text(ctx, birds, o.x, o.y + h - 32 * s, TYPE.ui * s, rgba(TOK.ink, 0.78), { align: "center", weight: 600 });
  text(ctx, "Maplewood Cottage · November 2", o.x, o.y + h - 13 * s, TYPE.ui * s, rgba(TOK.ink, 0.55), {
    align: "center",
    weight: 600,
  });
  ctx.restore();
  return h;
}

export { MOTION };
