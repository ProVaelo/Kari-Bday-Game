/**
 * The on-screen layer: everything drawn over the 3D frame.
 *
 * It stays a 2D canvas (the same drawing helpers the old build used) because
 * crisp type and soft shadows are far easier to control there than in the
 * scene, and the overlay must never be occluded by a fence post.
 */
import { type Ctx, TAU, clamp, rrect, text, wrapText, rgba } from "../paint";

export type Phase = "title" | "play" | "finale" | "wish" | "end";

export interface HudTag {
  x: number;
  y: number;
  label: string;
  tone: "wild" | "met" | "found" | "friend";
}

export interface HudModel {
  phase: Phase;
  paused: boolean;
  clock: string;
  late: boolean;
  catsFound: number;
  catsTotal: number;
  hensFound: number;
  hensTotal: number;
  verb: string | null;
  verbKind: "none" | "take" | "pet" | "feed" | "wave" | "shoo" | "blow" | "hint";
  callReady: boolean;
  callCool: number;
  dialogue: { who: string; text: string; shown: number } | null;
  toast: { text: string; age: number } | null;
  tags: HudTag[];
  breath: number;
  holding: boolean;
  candlesLeft: number;
  joy: { active: boolean; ox: number; oy: number; kx: number; ky: number };
  albumPulse: number;
  hint: { x: number; y: number } | null;
  fade: number;
}

const INK = "#2a1a14";
const CREAM = "#f7e9cf";
const RUST = "#c4694a";
const RUST_DARK = "#a04f35";
const GOLD = "#e8c46b";
const UI_FONT = 'Nunito, "Trebuchet MS", system-ui, sans-serif';

export interface Hit {
  do: { x: number; y: number; r: number };
  call: { x: number; y: number; r: number };
  album: { x: number; y: number; w: number; h: number };
  pause: { x: number; y: number; w: number; h: number };
}

export class Hud {
  readonly canvas: HTMLCanvasElement;
  private ctx: Ctx;
  private w = 1;
  private h = 1;
  private dpr = 1;
  hit: Hit = {
    do: { x: 0, y: 0, r: 46 },
    call: { x: 0, y: 0, r: 34 },
    album: { x: 0, y: 0, w: 0, h: 0 },
    pause: { x: 0, y: 0, w: 0, h: 0 },
  };
  private stick: { active: boolean; id: number; ox: number; oy: number; kx: number; ky: number } = {
    active: false,
    id: -1,
    ox: 0,
    oy: 0,
    kx: 0,
    ky: 0,
  };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Missing 2D context for the HUD");
    this.ctx = ctx;
  }

  resize(w: number, h: number, dpr: number) {
    this.w = w;
    this.h = h;
    this.dpr = Math.min(dpr, 2.5);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    const compact = w < 520;
    const r = compact ? 42 : 48;
    this.hit.do = { x: w - (compact ? 58 : 76), y: h - (compact ? 86 : 98), r };
    this.hit.call = {
      x: w - (compact ? 152 : 178),
      y: h - (compact ? 62 : 74),
      r: compact ? 30 : 34,
    };
    const ribbonW = compact ? 150 : 186;
    this.hit.album = { x: 14, y: 12, w: ribbonW, h: 46 };
    this.hit.pause = { x: w - 14 - 118 - 50, y: 12, w: 44, h: 44 };
    if (!this.stick.active) {
      this.stick.ox = compact ? 78 : 96;
      this.stick.oy = h - (compact ? 78 : 92);
      this.stick.kx = this.stick.ox;
      this.stick.ky = this.stick.oy;
    }
  }

  get width() {
    return this.w;
  }

  get height() {
    return this.h;
  }

  get stickState(): { active: boolean; ox: number; oy: number; kx: number; ky: number } {
    return { ...this.stick };
  }

  get stickVector(): { x: number; z: number } | null {
    if (!this.stick.active) return null;
    const r = 56;
    const dx = (this.stick.kx - this.stick.ox) / r;
    const dy = (this.stick.ky - this.stick.oy) / r;
    const len = Math.hypot(dx, dy);
    if (len < 0.08) return null;
    const k = Math.min(1, len);
    return { x: (dx / len) * k, z: (dy / len) * k };
  }

  /** Begin a stick drag if the touch landed in the lower-left quadrant. */
  stickDown(x: number, y: number, id: number): boolean {
    const zone = this.w < 520 ? 0.52 : 0.42;
    if (x > this.w * zone || y < this.h * 0.42) return false;
    this.stick.active = true;
    this.stick.id = id;
    this.stick.ox = x;
    this.stick.oy = y;
    this.stick.kx = x;
    this.stick.ky = y;
    return true;
  }

  stickMove(x: number, y: number, id: number) {
    if (!this.stick.active || this.stick.id !== id) return;
    const r = 56;
    const dx = x - this.stick.ox;
    const dy = y - this.stick.oy;
    const len = Math.hypot(dx, dy);
    const k = len > r ? r / len : 1;
    this.stick.kx = this.stick.ox + dx * k;
    this.stick.ky = this.stick.oy + dy * k;
  }

  stickUp(id: number) {
    if (this.stick.id !== id) return;
    this.stick.active = false;
    this.stick.id = -1;
  }

  cancelStick() {
    this.stick.active = false;
    this.stick.id = -1;
  }

  hitTest(x: number, y: number): "do" | "call" | "album" | "pause" | null {
    const d = this.hit.do;
    if (Math.hypot(x - d.x, y - d.y) <= d.r + 14) return "do";
    const c = this.hit.call;
    if (Math.hypot(x - c.x, y - c.y) <= c.r + 12) return "call";
    const a = this.hit.album;
    if (x >= a.x - 6 && x <= a.x + a.w + 6 && y >= a.y - 6 && y <= a.y + a.h + 6) return "album";
    const p = this.hit.pause;
    if (x >= p.x - 6 && x <= p.x + p.w + 6 && y >= p.y - 6 && y <= p.y + p.h + 6) return "pause";
    return null;
  }

  private clear() {
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.ctx.clearRect(0, 0, this.w, this.h);
  }

  draw(m: HudModel) {
    this.clear();
    const ctx = this.ctx;
    const compact = this.w < 520;

    /* floating names, behind the chrome so buttons stay readable */
    for (const t of m.tags) this.drawTag(t, compact);

    if (m.hint && m.phase === "play") this.drawHint(m.hint.x, m.hint.y);

    if (m.phase === "play" || m.phase === "finale") {
      this.drawRibbon(m, compact);
      this.drawClock(m, compact);
      this.drawStick(m);
      this.drawCall(m, compact);
      this.drawDo(m, compact);
      this.drawDialogue(m, compact);
      this.drawToast(m, compact);
      if (m.phase === "finale" && m.holding) this.drawBreath(m);
    }

    if (m.fade > 0) {
      ctx.save();
      ctx.globalAlpha = clamp(m.fade, 0, 1);
      ctx.fillStyle = "#1b120e";
      ctx.fillRect(0, 0, this.w, this.h);
      ctx.restore();
    }
  }

  private drawTag(t: HudTag, compact: boolean) {
    const ctx = this.ctx;
    const size = compact ? 11 : 12;
    const padX = 8;
    const label = t.label;
    ctx.save();
    ctx.font = `700 ${size}px ${UI_FONT}`;
    const w = ctx.measureText(label).width + padX * 2 + (t.tone === "found" ? 13 : 9);
    const h = size + 11;
    const x = t.x - w / 2;
    const y = t.y - h;
    const alpha = clamp(1.1 - Math.hypot(t.x - this.w / 2, t.y - this.h / 2) / (this.w * 1.15), 0.25, 1);
    ctx.globalAlpha = alpha;
    rrect(ctx, x, y, w, h, h / 2);
    ctx.fillStyle = t.tone === "found" ? "rgba(52,72,44,0.82)" : t.tone === "friend" ? "rgba(43,29,22,0.8)" : "rgba(43,29,22,0.66)";
    ctx.fill();
    ctx.strokeStyle = t.tone === "found" ? "rgba(190,220,160,0.5)" : "rgba(247,233,207,0.28)";
    ctx.lineWidth = 1;
    ctx.stroke();
    if (t.tone === "found") {
      text(ctx, "✓", x + padX - 1, y + h / 2 + 0.5, size + 1, "#cfe6ad", { weight: 700 });
      text(ctx, label, x + padX + 11, y + h / 2 + 0.5, size, CREAM, { weight: 700 });
    } else {
      text(ctx, label, x + padX, y + h / 2 + 0.5, size, CREAM, { weight: 700 });
      const dotX = x + w - padX - 1;
      ctx.beginPath();
      ctx.arc(dotX, y + h / 2, 2.6, 0, TAU);
      ctx.fillStyle = t.tone === "met" ? GOLD : "rgba(247,233,207,0.45)";
      ctx.fill();
    }
    ctx.restore();
  }

  private drawHint(x: number, y: number) {
    const ctx = this.ctx;
    const t = performance.now() / 1000;
    const bob = Math.sin(t * 3) * 4;
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.translate(x, y - 18 + bob);
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(-7, -2);
    ctx.lineTo(7, -2);
    ctx.closePath();
    ctx.fillStyle = GOLD;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -9, 3.4, 0, TAU);
    ctx.fillStyle = "rgba(232,196,107,0.5)";
    ctx.fill();
    ctx.restore();
  }

  private drawRibbon(m: HudModel, compact: boolean) {
    const ctx = this.ctx;
    const { x, y, w, h } = this.hit.album;
    const pulse = clamp(m.albumPulse, 0, 1);
    ctx.save();
    rrect(ctx, x, y, w, h, 12);
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, "#f9eed8");
    g.addColorStop(1, "#e6d2b2");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = pulse > 0 ? rgba(RUST, 0.4 + pulse * 0.6) : "rgba(60,40,30,0.35)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // little book glyph
    ctx.fillStyle = "#b08355";
    rrect(ctx, x + 10, y + 11, 9, 23, 2);
    ctx.fill();
    rrect(ctx, x + 20, y + 11, 9, 23, 2);
    ctx.fill();
    text(ctx, "The album", x + 38, y + 19, compact ? 12.5 : 13.5, INK, { weight: 800 });
    text(ctx, `${m.catsFound + m.hensFound}/${m.catsTotal + m.hensTotal} found`, x + 38, y + 33, compact ? 10.5 : 11, "rgba(42,26,20,0.62)", { weight: 700 });
    // a mini tally
    ctx.restore();
  }

  private drawClock(m: HudModel, compact: boolean) {
    const ctx = this.ctx;
    const w = 118;
    const h = 46;
    const x = this.w - 14 - w;
    const y = 12;
    ctx.save();
    rrect(ctx, x, y, w, h, 12);
    ctx.fillStyle = "rgba(43,29,22,0.78)";
    ctx.fill();
    ctx.strokeStyle = "rgba(247,233,207,0.22)";
    ctx.lineWidth = 1;
    ctx.stroke();
    text(ctx, m.clock, x + w / 2, y + 19, compact ? 16 : 17, m.late ? "#ffca8a" : CREAM, { align: "center", weight: 800 });
    text(ctx, m.late ? "cake's waiting" : "cake at six", x + w / 2, y + 34, 10, m.late ? "rgba(255,202,138,0.8)" : "rgba(247,233,207,0.6)", { align: "center", weight: 700 });

    // pause
    const p = this.hit.pause;
    rrect(ctx, p.x, p.y, p.w, p.h, 12);
    ctx.fillStyle = "rgba(43,29,22,0.78)";
    ctx.fill();
    ctx.strokeStyle = "rgba(247,233,207,0.22)";
    ctx.stroke();
    ctx.fillStyle = CREAM;
    if (m.paused) {
      ctx.beginPath();
      ctx.moveTo(p.x + 17, p.y + 14);
      ctx.lineTo(p.x + 30, p.y + 22);
      ctx.lineTo(p.x + 17, p.y + 30);
      ctx.closePath();
      ctx.fill();
    } else {
      rrect(ctx, p.x + 16, p.y + 14, 4.5, 16, 2);
      ctx.fill();
      rrect(ctx, p.x + 24, p.y + 14, 4.5, 16, 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawStick(m: HudModel) {
    const ctx = this.ctx;
    const j = m.joy;
    const r = 54;
    ctx.save();
    ctx.globalAlpha = j.active ? 0.92 : 0.46;
    ctx.beginPath();
    ctx.arc(j.ox, j.oy, r, 0, TAU);
    ctx.fillStyle = "rgba(247,233,207,0.16)";
    ctx.fill();
    ctx.strokeStyle = "rgba(247,233,207,0.55)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // four little direction ticks
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU;
      ctx.beginPath();
      ctx.moveTo(j.ox + Math.cos(a) * (r - 9), j.oy + Math.sin(a) * (r - 9));
      ctx.lineTo(j.ox + Math.cos(a) * (r - 2), j.oy + Math.sin(a) * (r - 2));
      ctx.strokeStyle = "rgba(247,233,207,0.5)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    const knobX = j.active ? j.kx : j.ox;
    const knobY = j.active ? j.ky : j.oy;
    const g = ctx.createRadialGradient(knobX - 8, knobY - 10, 4, knobX, knobY, 26);
    g.addColorStop(0, "#fff6e4");
    g.addColorStop(1, "#dcc6a4");
    ctx.beginPath();
    ctx.arc(knobX, knobY, j.active ? 25 : 22, 0, TAU);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = "rgba(90,60,42,0.35)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  private drawCall(m: HudModel, compact: boolean) {
    const ctx = this.ctx;
    const b = this.hit.call;
    ctx.save();
    const dim = m.callReady ? 1 : 0.42;
    ctx.globalAlpha = dim;
    const g = ctx.createLinearGradient(b.x, b.y - b.r, b.x, b.y + b.r);
    g.addColorStop(0, "#fdf4e3");
    g.addColorStop(1, "#e0cbaa");
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, TAU);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = "rgba(70,45,32,0.45)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // little sound waves: pspsps
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(b.x - 4, b.y + 1, 5 + i * 6, -0.9, 0.9);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(b.x - 10, b.y, 2.3, 0, TAU);
    ctx.fillStyle = INK;
    ctx.fill();
    text(ctx, "CALL", b.x, b.y + b.r + 9, compact ? 10 : 11, CREAM, { align: "center", weight: 800, alpha: m.callReady ? 1 : 0.55 });
    if (!m.callReady) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r + 3, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - m.callCool));
      ctx.strokeStyle = "rgba(232,196,107,0.9)";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawDo(m: HudModel, compact: boolean) {
    const ctx = this.ctx;
    const b = this.hit.do;
    const enabled = m.phase === "finale" ? m.candlesLeft > 0 : m.verb !== null;
    ctx.save();
    ctx.globalAlpha = enabled ? 1 : 0.5;
    // shadow
    ctx.beginPath();
    ctx.ellipse(b.x + 2, b.y + b.r * 0.72, b.r * 0.92, b.r * 0.3, 0, 0, TAU);
    ctx.fillStyle = "rgba(20,12,8,0.34)";
    ctx.fill();
    const scale = m.holding ? 0.94 : 1;
    ctx.translate(b.x, b.y);
    ctx.scale(scale, scale);
    const g = ctx.createLinearGradient(0, -b.r, 0, b.r);
    g.addColorStop(0, "#d5805d");
    g.addColorStop(1, RUST_DARK);
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, TAU);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = "rgba(255,229,200,0.85)";
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, b.r - 5, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();

    if (m.phase === "finale") {
      if (m.holding) {
        // the breath ring fills while the finger is down
        ctx.beginPath();
        ctx.arc(0, 0, b.r - 1.5, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(m.breath, 0, 1));
        ctx.strokeStyle = "rgba(255,240,200,0.95)";
        ctx.lineWidth = 5;
        ctx.stroke();
      }
      text(ctx, m.holding ? "breath" : "blow", 0, -6, compact ? 15 : 16, "#fdf1dd", { align: "center", weight: 800 });
      text(ctx, `${m.candlesLeft} left`, 0, 14, compact ? 10 : 11, "rgba(255,241,221,0.85)", { align: "center", weight: 700 });
    } else {
      this.drawPaw(0, -7, b.r * 0.4);
      text(ctx, m.verb ?? "do", 0, b.r * 0.52, compact ? 13 : 14, "#fdf1dd", { align: "center", weight: 800 });
    }
    ctx.restore();
  }

  private drawPaw(x: number, y: number, s: number) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "#fdf1dd";
    ctx.beginPath();
    ctx.ellipse(0, s * 0.28, s * 0.62, s * 0.52, 0, 0, TAU);
    ctx.fill();
    for (const [dx, dy, r] of [[-0.66, -0.28, 0.24], [-0.24, -0.62, 0.26], [0.24, -0.62, 0.26], [0.66, -0.28, 0.24]] as const) {
      ctx.beginPath();
      ctx.arc(dx * s, dy * s, r * s, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawDialogue(m: HudModel, compact: boolean) {
    const d = m.dialogue;
    if (!d) return;
    const ctx = this.ctx;
    const maxW = Math.min(this.w - 32, 620);
    const x = (this.w - maxW) / 2;
    const size = compact ? 14 : 15;
    const lines = wrapText(ctx, d.text, maxW - 40, size, 600, UI_FONT);
    const h = 34 + lines.length * (size + 7);
    const y = Math.min(this.h - 250, this.h - 96 - h);
    const reveal = clamp(d.shown / Math.max(1, d.text.length), 0, 1);
    let budget = Math.ceil(d.text.length * reveal);

    ctx.save();
    rrect(ctx, x, y, maxW, h, 16);
    ctx.fillStyle = "rgba(41,28,21,0.9)";
    ctx.fill();
    ctx.strokeStyle = "rgba(247,233,207,0.24)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    text(ctx, d.who.toUpperCase(), x + 20, y + 19, 10.5, GOLD, { weight: 800 });
    let lineY = y + 36;
    for (const line of lines) {
      const chunk = line.slice(0, Math.max(0, budget));
      budget -= line.length + 1;
      text(ctx, chunk, x + 20, lineY, size, CREAM, { weight: 600 });
      lineY += size + 7;
    }
    // tap-to-continue chevron
    const blink = 0.45 + Math.sin(performance.now() / 320) * 0.3;
    ctx.globalAlpha = reveal >= 1 ? blink : 0.25;
    ctx.beginPath();
    ctx.moveTo(x + maxW - 26, y + h - 20);
    ctx.lineTo(x + maxW - 18, y + h - 27);
    ctx.lineTo(x + maxW - 10, y + h - 20);
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.stroke();
    ctx.restore();
  }

  private drawToast(m: HudModel, compact: boolean) {
    const t = m.toast;
    if (!t) return;
    const ctx = this.ctx;
    const fade = clamp(Math.min(t.age * 4, 1) * Math.min((4.6 - t.age) * 1.4, 1), 0, 1);
    if (fade <= 0) return;
    ctx.save();
    ctx.globalAlpha = fade;
    const maxW = Math.min(this.w - 40, 520);
    const lines = wrapText(ctx, t.text, maxW - 34, compact ? 12.5 : 13, 700, UI_FONT);
    const h = 20 + lines.length * 18;
    const x = (this.w - maxW) / 2;
    const y = 74;
    rrect(ctx, x, y, maxW, h, 13);
    ctx.fillStyle = "rgba(232,196,107,0.94)";
    ctx.fill();
    let ly = y + 16;
    for (const line of lines) {
      text(ctx, line, this.w / 2, ly, compact ? 12.5 : 13, INK, { align: "center", weight: 700 });
      ly += 18;
    }
    ctx.restore();
  }

  private drawBreath(m: HudModel) {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = 0.16 + clamp(m.breath, 0, 1) * 0.12;
    const g = ctx.createRadialGradient(this.w / 2, this.h / 2, 10, this.w / 2, this.h / 2, this.w * 0.7);
    g.addColorStop(0, "rgba(255,220,160,0.7)");
    g.addColorStop(1, "rgba(255,180,110,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.w, this.h);
    ctx.restore();
  }

  /** A one-off radial burst, used when the candles go out. */
  aura(x: number, y: number, r: number, colour: string, alpha: number) {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = alpha;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, colour);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}
