/**
 * Forty-One Candles — the game.
 *
 * Kari's 41st birthday: Eric has a surprise dinner planned for 6 PM, but the
 * cats are scattered and the flock is loose. Round everyone up, then get to
 * the cake. Belma the Mountain Cur is your herding partner.
 */
import { AudioKit } from "./audio";
import {
  CHICKEN_COLORS,
  cake,
  candleHalo,
  drawCat,
  drawChicken,
  drawDog,
  drawEric,
  drawKari,
  drawLasagna,
  drawWand,
  type CatKind,
  type ChickenCoat,
  type Facing,
} from "./cast";
import {
  TAU,
  clamp,
  ell,
  flame,
  heart,
  lerp,
  makeGrain,
  mulberry32,
  rgba,
  rrect,
  star,
  text,
  wrapText,
} from "./paint";
import {
  UI,
  drawRoundButton,
  drawDialogue,
  iconCake,
  iconCat,
  iconDog,
  iconHen,
  iconLasagna,
  iconPaw,
  iconWand,
  wordmark,
  type Btn,
} from "./ui";
import {
  MOTION,
  Notifications,
  TOK,
  TYPE,
  chipWidth,
  drawCallButton,
  drawChip,
  drawEdgeMarker,
  drawNote,
  drawRibbon,
  drawTouchStick,
  drawVerbButton,
  hudScale,
  textWidth,
  verbButtonBox,
  type NoteKind,
  type Rect as HudRect,
} from "./hud";
import {
  birdCard,
  catCard,
  drawAlbum,
  drawFlip,
  drawSpread,
  spreadHeight,
  type AlbumLayout,
  type CardSpec,
} from "./album";
import * as W from "./world";

type Mode = "title" | "play" | "finale" | "end";

/**
 * The wish. Three quiet, specific lines — one tap picks one, and the choice is
 * a keepsake: stored under `foc_wish`, printed on the album page, and waiting
 * on the end card for every round after this one.
 */
type WishKey = "gate" | "cake" | "photo";

const WISHES: Array<{ key: WishKey; line: string; glyph: "gate" | "candle" | "photo" }> = [
  { key: "gate", line: "That the gate stays open", glyph: "gate" },
  { key: "cake", line: "That the cake never changes", glyph: "candle" },
  { key: "photo", line: "That we get one more photo", glyph: "photo" },
];

/** The album's leading, so a wish line sits on the page's own rhythm. */
const WL_LINE = 22;
/** How long a held finger takes to fill up with air. */
const BREATH_TIME = 0.5;
/** Candles a second once the breath is loosed, so the count ticks visibly. */
const EXTINGUISH_RATE = 13;

/** A laid-out wish card: what it says, and where the finger has to land. */
interface WishCard {
  key: WishKey;
  glyph: "gate" | "candle" | "photo";
  rect: HudRect;
  lines: string[];
  glyphH: number;
}
type Vec = { x: number; y: number };

interface CatEnt {
  key: string;
  name: string;
  kind: CatKind;
  scale: number;
  x: number;
  y: number;
  home: Vec;
  facing: "left" | "right";
  state: "wild" | "following" | "eating";
  sitting: boolean;
  hidden: boolean;
  moving: boolean;
  phase: number;
  slot: number;
  purr: number;
  trust: number;
  fleeT: number;
  alertT: number;
  eatT: number;
  blink: number;
  blinkIn: number;
  wanderT: number;
  wx: number;
  wy: number;
  hintT: number;
  stuck: number;
  spot: string;
  quirk: string;
  /** Met out in the world (a hint fired), whether or not they are yours yet. */
  met: boolean;
}

interface HenEnt {
  key: string;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  home: Vec;
  facing: "left" | "right";
  state: "loose" | "cooped";
  moving: boolean;
  fleeing: boolean;
  pecking: boolean;
  phase: number;
  color: ChickenCoat;
  wanderT: number;
  wx: number;
  wy: number;
  settleT: number;
  /** Been close enough to notice, which is what a bird card needs to name her. */
  seen: boolean;
}

interface KariState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: Facing;
  phase: number;
  moving: boolean;
  speed: number;
  blink: number;
  blinkIn: number;
  waveT: number;
}

interface DogState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: "left" | "right";
  phase: number;
  walking: boolean;
  mode: "follow" | "herd";
  herdT: number;
  cool: number;
  barkT: number;
  sit: boolean;
}

interface P {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  kind: "dot" | "heart" | "leaf" | "confetti" | "smoke" | "puff" | "feather" | "spark" | "star" | "z";
  rot: number;
  vr: number;
  grav: number;
  drag: number;
}

interface Floater {
  x: number;
  y: number;
  text: string;
  life: number;
  max: number;
  color: string;
  size: number;
}

interface Ring {
  x: number;
  y: number;
  t: number;
  max: number;
  color: string;
}

interface Line {
  who: string;
  text: string;
  look?: "kari" | "eric" | "belma" | "none";
}

interface Dialog {
  lines: Line[];
  i: number;
  shown: number;
  onDone?: () => void;
}

const CAT_DEFS: Array<{
  key: string;
  name: string;
  kind: CatKind;
  scale: number;
  x: number;
  y: number;
  sitting: boolean;
  spot: string;
  quirk: string;
}> = [
  {
    key: "garfield",
    name: "Garfield",
    kind: "orange",
    scale: 1.18,
    x: W.GARFIELD_SPOT.x,
    y: W.GARFIELD_SPOT.y,
    sitting: true,
    spot: "garden sunspot",
    quirk: "Garfield won't budge without lasagna. There's a slice on the porch table.",
  },
  {
    key: "frank",
    name: "Frank",
    kind: "persian",
    scale: 1.16,
    x: W.FRANK_SPOT.x,
    y: W.FRANK_SPOT.y,
    sitting: true,
    spot: "porch bench",
    quirk: "Frank requires exactly three pets. He is counting.",
  },
  {
    key: "pheoby",
    name: "Pheoby",
    kind: "himalayan",
    scale: 1.1,
    x: W.PHEOBY_SPOT.x,
    y: W.PHEOBY_SPOT.y,
    sitting: true,
    spot: "garden fence",
    quirk: "Pheoby is queen of the fence. She'll follow the feather wand — it's by the barn.",
  },
  {
    key: "charles",
    name: "Charles",
    kind: "piebald",
    scale: 1.02,
    x: W.CHARLES_SPOT.x,
    y: W.CHARLES_SPOT.y,
    sitting: false,
    spot: "meadow",
    quirk: "The brothers bolt when you get close. Press CALL while both are nearby.",
  },
  {
    key: "max",
    name: "Max",
    kind: "mackerel",
    scale: 1.04,
    x: W.MAX_SPOT.x,
    y: W.MAX_SPOT.y,
    sitting: false,
    spot: "meadow",
    quirk: "Charles and Max must be called together. Get them both in the ring.",
  },
  {
    key: "ella",
    name: "Ella",
    kind: "gray",
    scale: 1.02,
    x: W.ELLA_SPOT.x,
    y: W.ELLA_SPOT.y,
    sitting: true,
    spot: "tall grass",
    quirk: "Ella spooks at fast feet. Ease toward her slowly and she'll trust you.",
  },
  {
    key: "pree",
    name: "Pree Pree",
    kind: "brown",
    scale: 0.72,
    x: W.PREE_SPOT.x,
    y: W.PREE_SPOT.y,
    sitting: true,
    spot: "pond reeds",
    quirk: "Pree Pree is hiding in the pond reeds. Stand very still and she'll peek out.",
  },
];

/** Henrietta and seven hens, plus Rambo. Order matches CHICKEN_COLORS. */
const HEN_NAMES = [
  "Henrietta",
  "Nugget",
  "Biscuit",
  "Pip",
  "Dumpling",
  "Maple",
  "Cheddar",
  "Waffles",
  "Rambo",
];
const HEN_SPOTS: Vec[] = [
  { x: 1160, y: 1080 },
  { x: 1252, y: 1150 },
  { x: 1300, y: 1240 },
  { x: 1442, y: 1160 },
  { x: 1468, y: 1252 },
  { x: 1372, y: 1300 },
  { x: 1240, y: 1312 },
  { x: 1298, y: 1400 },
  { x: 1162, y: 1238 },
];

/** What the album prints under each name. */
const CAT_BREED: Record<string, string> = {
  garfield: "orange tabby",
  frank: "persian",
  pheoby: "seal-point",
  charles: "white tabby",
  max: "mackerel tabby",
  ella: "gray tabby",
  pree: "brown tabby",
};

const HEN_COAT: Record<string, string> = {
  henrietta: "black & white",
  nugget: "golden",
  biscuit: "black",
  pip: "black",
  dumpling: "black",
  maple: "golden",
  cheddar: "lavender brown",
  waffles: "lavender brown",
  rambo: "rooster",
};

/** Each bird's card line: a memory, not an instruction. */
const HEN_LINE: Record<string, string> = {
  henrietta: "First to the feeder, every single morning.",
  nugget: "Will follow a dropped crumb anywhere in the world.",
  biscuit: "Naps in the nest box nobody else wanted.",
  pip: "Starts the others clucking, then looks innocent.",
  dumpling: "Round, black, and completely unbothered.",
  maple: "Prefers the sunny corner of the yard, always.",
  cheddar: "Lavender-brown, and quietly sure of it.",
  waffles: "Never works more than a wing's length from Cheddar.",
  rambo: "Rambo opened no gates and regrets nothing. Clucks Carlton is his.",
};

/** Semitone offset per character, so no two motifs are the same phrase. */
const MOTIF: Record<string, number> = {
  garfield: 0,
  frank: 2,
  pheoby: 4,
  charles: 7,
  max: 9,
  ella: 5,
  pree: 11,
  henrietta: 0,
  nugget: 2,
  biscuit: 3,
  pip: 5,
  dumpling: 7,
  maple: 4,
  cheddar: 8,
  waffles: 9,
  rambo: 10,
};

const motifStep = (key: string) => MOTIF[key] ?? 0;

/** How long a discovery card stays on screen. */
const FLIP_LIFE = 1.35;

/** The three buses the settings sheet puts a fader on. */
type FaderKey = "music" | "sfx" | "amb";

export class Game {
  private ctx: CanvasRenderingContext2D;
  private audio: AudioKit;
  private worldBase: HTMLCanvasElement;
  private grain: CanvasPattern | null = null;
  private w = 390;
  private h = 844;
  private dpr = 1;
  /** Safe-area insets in CSS px, supplied by the host page. */
  private inset = { top: 0, right: 0, bottom: 0, left: 0 };
  private reduceMotion = false;
  private haptics = true;
  /** 0..1 wind envelope for the hanging signs. */
  private gust = 0;
  private gustT = 0;
  private gustIn = 4 + Math.random() * 6;
  /** True once the player has touched the page — gates haptics on real input. */
  private interacted = false;
  /** One chrome scale for the whole HUD, so a desktop does not look empty. */
  private hud = 1;
  /** The single notification line, plus the two that may be waiting behind it. */
  private notes = new Notifications();
  private ribbonBox: HudRect | null = null;
  private ribbonPulse = 0;
  /** Where the title screen's prompt chip is drawn (also its tap target). */
  private titlePrompt: HudRect | null = null;
  /** The album, and the card a fresh find flips in. */
  private albumOpen = false;
  private albumTab: 0 | 1 = 0;
  private albumLayout: AlbumLayout | null = null;
  private albumScroll = 0;
  private albumVel = 0;
  private albumDrag: { y0: number; lastY: number; start: number; max: number } | null = null;
  private flip: { spec: CardSpec; t: number } | null = null;
  /** A few frozen frames on a find, and the zoom punch that goes with it. */
  private hitstop = 0;
  private punch = 0;
  private pips = -1;
  private verbAppear = 0;
  private callAppear = 0;
  private joyAlpha = 0;
  private edgeAlpha = 0;
  private compass = { label: "", dist: 0, dx: 0, dy: 0 };
  /** The porch lanterns, lit at six o'clock. */
  private lightsOn = false;

  private mode: Mode = "title";
  private time = 0;
  private titleT = 0;
  private endT = 0;

  private cats: CatEnt[] = [];
  private hens: HenEnt[] = [];
  private kari: KariState = {
    x: W.START.x,
    y: W.START.y,
    vx: 0,
    vy: 0,
    facing: "down",
    phase: 0,
    moving: false,
    speed: 0,
    blink: 0,
    blinkIn: 2,
    waveT: 0,
  };
  private belma: DogState = {
    x: W.START.x - 46,
    y: W.START.y + 18,
    vx: 0,
    vy: 0,
    facing: "left",
    phase: 0,
    walking: false,
    mode: "follow",
    herdT: 0,
    cool: 0,
    barkT: 0,
    sit: false,
  };
  private cam = { x: W.START.x, y: W.START.y - 40, zoom: 1.2 };
  private trail: Vec[] = [];
  private moveX = 0;
  private moveY = 0;
  private keys = new Set<string>();
  private joy = { active: false, id: -1, ox: 0, oy: 0, x: 0, y: 0 };
  private btnFlash = { action: 0, call: 0 };

  private hasLasagna = false;
  private lasagnaTaken = false;
  private hasWand = false;
  private wandTaken = false;
  private catSlots = 0;
  private pets = 0;
  private allGathered = false;
  private cheerT = 0;

  private clock = 16 * 60 + 12;
  private elapsed = 0;
  private finishClock = 0;
  private finishElapsed = 0;
  private best = 0;

  private dialog: Dialog | null = null;
  private helpOpen = false;
  /** The settings sheet: three faders and the two switches. */
  private settingsOpen = false;
  private sliderDrag: FaderKey | null = null;
  private settingRows: Array<{
    x: number;
    y: number;
    w: number;
    h: number;
    key: FaderKey | "haptics" | "motion";
    kind: "slider" | "toggle";
  }> = [];
  private hintShown = new Set<string>();
  /** A real pause: the simulation, the clock and the audio context all stop. */
  private paused = false;
  private pauseFade = 0;
  private pauseRects: { box: HudRect; resume: HudRect; settings: HudRect; help: HudRect } | null = null;

  private parts: P[] = [];
  private sparks: P[] = [];
  private floats: Floater[] = [];
  private rings: Ring[] = [];
  private shake = 0;
  private fireworkT = 0;

  private finale = this.freshFinale();

  /** The wish this round made, and the one kept from `foc_wish` before it. */
  private wish: WishKey | null = null;

  /**
   * A fresh finale. `breath` is the air held in while a finger is down, `lean`
   * is the blow leaving her, and `queue` is how many candles the current puff
   * still has to put out — one every 75ms, so the count is watched, not read.
   */
  private freshFinale() {
    return {
      phase: "approach" as "approach" | "blow" | "wish" | "cheer" | "done",
      candles: 41,
      breath: 0,
      holding: false,
      lean: 0,
      queue: 0,
      extT: 0,
      tick: 0,
      chooseT: 0,
      press: -1,
      pressT: 0,
      t: 0,
      cheerT: 0,
    };
  }

  private loadWish() {
    try {
      const k = localStorage.getItem("foc_wish");
      if (k && WISHES.some((w) => w.key === k)) this.wish = k as WishKey;
    } catch {
      /* private mode */
    }
  }

  /** The keepsake line, or null while no wish has been made yet. */
  private wishLine(): string | null {
    const w = WISHES.find((x) => x.key === this.wish);
    return w ? w.line : null;
  }

  constructor(canvas: HTMLCanvasElement, audio: AudioKit) {
    this.audio = audio;
    const c = canvas.getContext("2d", { alpha: false });
    if (!c) throw new Error("Canvas 2D is unavailable");
    this.ctx = c;
    this.worldBase = W.buildWorldBase();
    this.grain = this.ctx.createPattern(makeGrain(180, 180, 12), "repeat");
    try {
      this.best = Number(localStorage.getItem("foc_best") || "0") || 0;
    } catch {
      this.best = 0;
    }
    this.loadWish();
    let savedMotion: string | null = null;
    let savedHaptics: string | null = null;
    try {
      savedMotion = localStorage.getItem("foc_motion");
      savedHaptics = localStorage.getItem("foc_haptics");
    } catch {
      /* private mode */
    }
    this.reduceMotion =
      savedMotion === null
        ? typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches
        : savedMotion === "1";
    this.haptics = savedHaptics !== "0" && this.hapticsSupported();
    this.resetRun();
  }

  private setMotion(on: boolean) {
    this.reduceMotion = on;
    try {
      localStorage.setItem("foc_motion", on ? "1" : "0");
    } catch {
      /* private mode */
    }
    if (on) this.shake = 0;
  }

  private setHaptics(on: boolean) {
    this.haptics = on;
    try {
      localStorage.setItem("foc_haptics", on ? "1" : "0");
    } catch {
      /* private mode */
    }
  }

  /** Where the browser has no vibration API there is nothing to switch on. */
  private hapticsSupported() {
    return typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
  }

  /** Haptics are progressive enhancement: unsupported or blocked is a no-op. */
  private buzz(pattern: number | number[]) {
    if (!this.haptics || !this.interacted) return;
    if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
    try {
      navigator.vibrate(pattern);
    } catch {
      /* blocked by the browser */
    }
  }

  /* ------------------------------------------------------------------ */
  /* Setup                                                               */
  /* ------------------------------------------------------------------ */

  private resetRun() {
    this.paused = false;
    this.pauseFade = 0;
    this.pauseRects = null;
    const rnd = mulberry32(41);
    this.cats = CAT_DEFS.map((d, i) => ({
      ...d,
      home: { x: d.x, y: d.y },
      state: "wild" as const,
      hidden: d.key === "pree",
      moving: false,
      facing: (i % 2 === 0 ? "left" : "right") as "left" | "right",
      phase: rnd() * TAU,
      slot: -1,
      purr: 0,
      trust: 0,
      fleeT: 0,
      alertT: 0,
      eatT: 0,
      blink: 0,
      blinkIn: 1 + rnd() * 4,
      wanderT: rnd() * 2,
      wx: d.x,
      wy: d.y,
      hintT: 0,
      stuck: 0,
      spot: d.spot,
      quirk: d.quirk,
      met: false,
    }));
    this.hens = HEN_NAMES.map((name, i) => ({
      key: name.toLowerCase(),
      name,
      x: HEN_SPOTS[i].x,
      y: HEN_SPOTS[i].y,
      vx: 0,
      vy: 0,
      home: { ...HEN_SPOTS[i] },
      facing: rnd() > 0.5 ? "left" : "right",
      state: "loose" as const,
      moving: false,
      fleeing: false,
      pecking: false,
      phase: rnd() * TAU,
      color: CHICKEN_COLORS[i % CHICKEN_COLORS.length],
      wanderT: rnd() * 3,
      wx: HEN_SPOTS[i].x,
      wy: HEN_SPOTS[i].y,
      settleT: 0,
      seen: false,
    }));

    this.kari = {
      x: W.START.x,
      y: W.START.y,
      vx: 0,
      vy: 0,
      facing: "down",
      phase: 0,
      moving: false,
      speed: 0,
      blink: 0,
      blinkIn: 2.4,
      waveT: 0,
    };
    this.belma = {
      x: W.START.x - 48,
      y: W.START.y + 26,
      vx: 0,
      vy: 0,
      facing: "left",
      phase: 0,
      walking: false,
      mode: "follow",
      herdT: 0,
      cool: 0,
      barkT: 0,
      sit: false,
    };
    this.trail = [];
    this.hasLasagna = false;
    this.lasagnaTaken = false;
    this.hasWand = false;
    this.wandTaken = false;
    this.catSlots = 0;
    this.pets = 0;
    this.allGathered = false;
    this.cheerT = 0;
    this.clock = 16 * 60 + 12;
    this.elapsed = 0;
    this.dialog = null;
    this.notes.clear();
    this.notes.instant = this.reduceMotion;
    this.pips = -1;
    this.albumOpen = false;
    this.settingsOpen = false;
    this.sliderDrag = null;
    this.albumTab = 0;
    this.albumLayout = null;
    this.albumScroll = 0;
    this.albumVel = 0;
    this.albumDrag = null;
    this.flip = null;
    this.hitstop = 0;
    this.punch = 0;
    this.ribbonPulse = 0;
    this.verbAppear = 0;
    this.callAppear = 0;
    this.joyAlpha = 0;
    this.edgeAlpha = 0;
    this.compass = { label: "", dist: 0, dx: 0, dy: 0 };
    this.lightsOn = false;
    this.hintShown.clear();
    this.parts = [];
    this.sparks = [];
    this.floats = [];
    this.rings = [];
    this.finale = this.freshFinale();
    this.moveX = 0;
    this.moveY = 0;
    this.joy.active = false;
    this.cam = { x: W.START.x, y: W.START.y - 30, zoom: this.cam.zoom };
  }

  resize(w: number, h: number, dpr: number, inset?: { top: number; right: number; bottom: number; left: number }) {
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    if (inset) this.inset = inset;
    this.hud = hudScale(w, h);
    this.notes.instant = this.reduceMotion;
    const canvas = this.ctx.canvas;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    this.cam.zoom = clamp(Math.max(h / 720, w / 1000), 0.9, 1.7);
  }

  /* ------------------------------------------------------------------ */
  /* Frame                                                               */
  /* ------------------------------------------------------------------ */

  update(dt: number) {
    dt = Math.min(dt, 1 / 30);
    if (this.paused) {
      // the clock, the characters and the audio context are all stopped: the
      // only thing still moving is the card arriving over them
      this.pauseFade = this.reduceMotion ? 1 : Math.min(1, this.pauseFade + dt / 0.14);
      return;
    }
    if (this.pauseFade > 0) this.pauseFade = Math.max(0, this.pauseFade - dt / 0.14);
    this.time += dt;
    if (this.mode === "title") this.titleT += dt;
    if (this.mode === "end") this.endT += dt;
    this.notes.update(dt);
    this.notes.instant = this.reduceMotion;
    this.tickChrome(dt);
    this.btnFlash.action = Math.max(0, this.btnFlash.action - dt);
    this.btnFlash.call = Math.max(0, this.btnFlash.call - dt);
    this.shake = Math.max(0, this.shake - dt * 3);
    this.punch = Math.max(0, this.punch - dt / 0.18);
    if (this.flip) {
      this.flip.t += dt;
      if (this.flip.t >= FLIP_LIFE) this.flip = null;
    }
    // a find freezes the world for a few frames: that is the moment
    if (this.hitstop > 0) {
      this.hitstop = Math.max(0, this.hitstop - dt);
      return;
    }
    this.updateParticles(dt);
    this.updateAmbient(dt);
    this.updateWind(dt);
    this.updateSparks(dt);
    if (this.mode !== "title") this.updateScore(dt);

    if (this.dialog) {
      this.dialog.shown = Math.min(this.dialog.lines[this.dialog.i].text.length, this.dialog.shown + dt * 46);
      return;
    }
    if (this.albumOpen) {
      // a flick coasts to a stop, and stops dead at either end of the page
      if (!this.albumDrag && Math.abs(this.albumVel) > 1) {
        const max = this.albumLayout ? this.albumLayout.maxScroll : 0;
        this.albumScroll = clamp(this.albumScroll + this.albumVel * dt, 0, max);
        this.albumVel *= Math.pow(0.02, dt);
        if (this.albumScroll <= 0 || this.albumScroll >= max) this.albumVel = 0;
      }
      return;
    }
    if (this.helpOpen || this.settingsOpen) return;

    if (this.mode === "play") {
      this.elapsed += dt;
      this.clock = Math.min(18 * 60 + 40, this.clock + dt / 3.4);
      if (!this.lightsOn && this.clock >= 18 * 60) {
        this.lightsOn = true;
        this.audio.join();
        this.notify("The porch lanterns come on — six o'clock.", "milestone");
      }
      this.applyKeys();
      this.updateKari(dt);
      this.updateBelma(dt);
      this.updateCats(dt);
      this.updateHens(dt);
      this.updateCamera(dt);
      this.checkProgress(dt);
    } else if (this.mode === "finale") {
      this.updateFinale(dt);
    } else if (this.mode === "end") {
      this.cheerT += dt;
      this.fireworkT -= dt;
      if (this.fireworkT <= 0 && !this.reduceMotion) {
        this.fireworkT = 0.9 + Math.random() * 0.8;
        this.launchFirework();
      }
    }
  }

  render() {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.fillStyle = "#8b9c60";
    ctx.fillRect(0, 0, this.w, this.h);

    if (this.mode === "title") this.drawTitleScreen();
    else if (this.mode === "play") this.drawPlayScene();
    else if (this.mode === "finale") this.drawFinaleScene();
    else this.drawEndScreen();

    if (!this.paused && this.pauseButtonShown()) this.drawPauseButton();

    if (this.albumOpen) this.drawAlbumUI();
    if (this.dialog) this.drawDialogueUI();
    if (this.pauseFade > 0.01 && !this.helpOpen && !this.settingsOpen) this.drawPauseOverlay();
    if (this.helpOpen) this.drawHelpOverlay();
    if (this.settingsOpen) this.drawSettingsOverlay();
    this.drawGrainOverlay();
  }

  /* ------------------------------------------------------------------ */
  /* Input                                                               */
  /* ------------------------------------------------------------------ */

  /** One verb, sized to its own label, sitting where the thumb already is. */
  private verbBox(): HudRect {
    return verbButtonBox(this.ctx, this.contextAction().label, {
      w: this.w,
      h: this.h,
      scale: this.hud,
      pad: this.inset,
    });
  }

  /**
   * The secondary control: it rides beside the verb while there is one, and
   * slides into the thumb corner when the verb has nothing to say.
   */
  private callBtn() {
    const s = this.hud;
    const r = 38 * s;
    const vb = this.verbBox();
    const x = lerp(vb.x - 14 * s - r, this.w - 16 * s - this.inset.right - r, 1 - clamp(this.verbAppear, 0, 1));
    return { x, y: this.h - 30 * s - this.inset.bottom - 32 * s, r };
  }

  /**
   * Chrome fades, never pops: one rule for the verb button, the call button,
   * the touch stick and the edge marker.
   */
  private tickChrome(dt: number) {
    const playing = this.mode === "play" && !this.dialog && !this.helpOpen && !this.settingsOpen;
    const verb = playing && this.contextAction().enabled ? 1 : 0;
    const call = playing && this.callAvailable() ? 1 : 0;
    this.verbAppear = this.lerpChrome(this.verbAppear, verb, MOTION.quick, dt);
    this.callAppear = this.lerpChrome(this.callAppear, call, MOTION.quick, dt);
    this.joyAlpha = this.lerpChrome(this.joyAlpha, this.joy.active ? 1 : 0, this.joy.active ? MOTION.quick : 0.2, dt);
    this.ribbonPulse = Math.max(0, this.ribbonPulse - dt * 5);
    this.trackCompass(dt);
  }

  private lerpChrome(v: number, target: number, dur: number, dt: number) {
    if (this.reduceMotion) return target;
    const step = dt / Math.max(0.01, dur);
    return v < target ? Math.min(target, v + step) : Math.max(target, v - step);
  }

  /**
   * The compass is an edge marker now: it only exists while its target is off
   * screen, so the playfield keeps no permanent centre pill.
   */
  private trackCompass(dt: number) {
    const t = this.compassTarget();
    const s = this.hud;
    this.compass = { label: "", dist: 0, dx: 0, dy: 0 };
    let want = 0;
    if (t.label) {
      const z = this.cam.zoom;
      const sx = this.w / 2 + (t.x - this.cam.x) * z;
      const sy = this.h / 2 + (t.y - this.cam.y) * z;
      const m = 46 * s;
      const off =
        sx < m + this.inset.left ||
        sx > this.w - m - this.inset.right ||
        sy < m + this.inset.top ||
        sy > this.h - m - this.inset.bottom;
      this.compass = {
        label: t.label,
        dist: Math.round(Math.hypot(t.x - this.kari.x, t.y - this.kari.y) / 10),
        dx: sx - this.w / 2,
        dy: sy - this.h / 2,
      };
      if (off) want = 1;
    }
    this.edgeAlpha = this.lerpChrome(this.edgeAlpha, want, want ? MOTION.quick : 0.3, dt);
  }

  private blowBtn() {
    return { x: this.w / 2, y: this.h - 92 - this.inset.bottom, r: 56 };
  }

  /** The end screen's one action: sized from its label, inset from the corner. */
  private endBtnRect(): HudRect {
    const s = this.hud;
    const w = Math.max(168 * s, chipWidth(this.ctx, "Play again", s));
    const h = 54 * s;
    return { x: this.w - 20 * s - this.inset.right - w, y: this.h - 20 * s - this.inset.bottom - h, w, h };
  }

  private hit(x: number, y: number, b: { x: number; y: number; r: number }) {
    return Math.hypot(x - b.x, y - b.y) <= b.r + 10;
  }

  private hitRect(x: number, y: number, r: HudRect | null, grow = 0) {
    if (!r) return false;
    return x >= r.x - grow && x <= r.x + r.w + grow && y >= r.y - grow && y <= r.y + r.h + grow;
  }

  private pressFx(kind: "action" | "call") {
    this.btnFlash[kind] = 0.14;
    this.buzz(kind === "action" ? 12 : 8);
  }

  pointerDown(x: number, y: number, id = 1) {
    this.interacted = true;
    if (this.mode === "title") {
      void this.audio.unlock();
      this.begin();
      return;
    }
    if (this.paused) {
      if (this.helpOpen) {
        this.helpOpen = false;
        this.audio.click();
      } else if (this.settingsOpen) {
        this.settingsPointerDown(x, y);
      } else {
        this.pausePointerDown(x, y);
      }
      return;
    }
    if (this.helpOpen) {
      this.helpOpen = false;
      this.audio.click();
      return;
    }
    if (this.settingsOpen) {
      this.settingsPointerDown(x, y);
      return;
    }
    if (this.dialog) {
      this.advanceDialogue();
      return;
    }
    if (this.mode === "end") {
      if (this.hitRect(x, y, this.endBtnRect())) this.restart();
      return;
    }
    if (this.mode === "finale") {
      if (this.pauseButtonShown() && this.hit(x, y, this.pauseBtn())) {
        this.pause();
        this.audio.click();
        return;
      }
      this.finalePointerDown(x, y);
      return;
    }

    // play mode chrome: the pause, the album's cover, then the buttons
    if (this.pauseButtonShown() && this.hit(x, y, this.pauseBtn())) {
      this.pause();
      this.audio.click();
      return;
    }
    if (this.hitRect(x, y, this.ribbonBox, 6 * this.hud)) {
      this.audio.click();
      this.openAlbum();
      return;
    }
    if (this.albumOpen) {
      // the album swallows its own taps: tabs, chips, and the way out
      const L = this.albumLayout;
      if (L) {
        if (this.hitRect(x, y, L.close, 8 * this.hud)) {
          this.albumOpen = false;
          this.audio.click();
          return;
        }
        for (let i = 0; i < L.tabs.length; i++) {
          if (!this.hitRect(x, y, L.tabs[i], 6 * this.hud)) continue;
          this.albumTab = i === 0 ? 0 : 1;
          this.audio.click();
          return;
        }
        for (const chip of L.chips) {
          if (!this.hitRect(x, y, chip)) continue;
          if (chip.kind === "help") this.helpOpen = true;
          else if (chip.kind === "settings") this.settingsOpen = true;
          else this.audio.toggleMute();
          this.audio.click();
          return;
        }
        if (this.hitRect(x, y, L.view)) {
          // the page itself is draggable; a tap that does not move scrolls nothing
          this.albumDrag = { y0: y, lastY: y, start: this.albumScroll, max: L.maxScroll };
          this.albumVel = 0;
          return;
        }
        if (!this.hitRect(x, y, L.box, 12 * this.hud)) {
          this.albumOpen = false;
          this.audio.click();
        }
      }
      return;
    }
    if (this.verbAppear > 0.5 && this.hitRect(x, y, this.verbBox(), 12 * this.hud)) {
      this.pressFx("action");
      this.doAction();
      return;
    }
    if (this.callAppear > 0.5 && this.hit(x, y, this.callBtn())) {
      this.pressFx("call");
      this.doCall();
      return;
    }
    // dynamic joystick on the lower-left of the screen
    if (x < this.w * 0.58 && !this.joy.active) {
      this.joy = { active: true, id, ox: x, oy: y, x: 0, y: 0 };
      this.moveX = 0;
      this.moveY = 0;
    }
  }

  pointerMove(x: number, y: number, id = 1) {
    if (this.sliderDrag) {
      const r = this.settingRows.find((q) => q.key === this.sliderDrag);
      if (r) this.setSlider(r, x);
      return;
    }
    const drag = this.albumDrag;
    if (this.albumOpen && drag) {
      this.albumScroll = clamp(drag.start - (y - drag.y0), 0, drag.max);
      this.albumVel = this.reduceMotion ? 0 : clamp(-(y - drag.lastY) * 14, -900, 900);
      drag.lastY = y;
      return;
    }
    if (!this.joy.active || this.joy.id !== id) return;
    let dx = (x - this.joy.ox) / 54;
    let dy = (y - this.joy.oy) / 54;
    const m = Math.hypot(dx, dy);
    if (m > 1) {
      dx /= m;
      dy /= m;
    }
    this.joy.x = dx;
    this.joy.y = dy;
    const dead = 0.14;
    const mag = Math.hypot(dx, dy);
    if (mag < dead) {
      this.moveX = 0;
      this.moveY = 0;
    } else {
      const scaled = Math.min(1, (mag - dead) / (1 - dead));
      this.moveX = (dx / mag) * scaled;
      this.moveY = (dy / mag) * scaled;
    }
  }

  pointerUp(_x: number, _y: number, id = 1) {
    // the page keeps whatever the flick gave it; `update` coasts it to a stop
    if (this.sliderDrag) {
      // dragging is the preview; letting go is what the next round keeps
      this.audio.setVol(this.sliderDrag, this.audio.vol(this.sliderDrag));
      this.sliderDrag = null;
    }
    if (this.albumDrag) this.albumDrag = null;
    if (this.joy.active && this.joy.id === id) {
      this.joy.active = false;
      this.joy.id = -1;
      this.joy.x = 0;
      this.joy.y = 0;
      this.moveX = 0;
      this.moveY = 0;
    }
    if (this.finale.phase === "blow" && this.finale.holding) {
      // let go: whatever breath she had is the puff
      this.finale.holding = false;
      this.blowPuff(this.finale.breath);
      this.finale.breath = 0;
    }
  }

  keyDown(code: string) {
    this.interacted = true;
    if (code === "KeyM") {
      this.audio.toggleMute();
      return;
    }
    if (this.mode === "title") {
      if (code === "Space" || code === "Enter" || code === "KeyE") {
        void this.audio.unlock();
        this.begin();
      }
      return;
    }
    if (this.paused) {
      if (this.helpOpen) {
        if (code === "Escape" || code === "Space") this.helpOpen = false;
      } else if (this.settingsOpen) {
        if (code === "Escape" || code === "Space") this.settingsOpen = false;
      } else if (code === "Escape" || code === "Space" || code === "Enter" || code === "KeyP") {
        this.resume();
      }
      return;
    }
    if (this.helpOpen) {
      if (code === "Escape" || code === "Space") this.helpOpen = false;
      return;
    }
    if (this.settingsOpen) {
      if (code === "Escape" || code === "Space") this.settingsOpen = false;
      return;
    }
    if (this.albumOpen) {
      if (code === "Escape") this.albumOpen = false;
      return;
    }
    if (code === "Escape" || code === "KeyP") {
      if (this.canPause()) this.pause();
      return;
    }
    if (code === "KeyH" || code === "Slash") {
      this.helpOpen = true;
      return;
    }
    if (this.mode === "end") {
      if (code === "Space" || code === "Enter" || code === "KeyR") this.restart();
      return;
    }
    if (this.dialog) {
      if (code === "Space" || code === "Enter" || code === "KeyE") this.advanceDialogue();
      return;
    }
    if (this.mode === "finale" && (code === "Digit1" || code === "Digit2" || code === "Digit3")) {
      const cards = this.wishCards();
      const i = Number(code.slice(-1)) - 1;
      if (this.finale.phase === "wish" && cards[i]) this.pickWish(cards[i].key);
      return;
    }
    if (code === "Space" || code === "Enter" || code === "KeyE") {
      if (this.mode === "finale") {
        if (this.finale.phase === "cheer") this.startEnd();
        else this.blowPuff(0.9);
      } else {
        this.pressFx("action");
        this.doAction();
      }
      return;
    }
    if (code === "KeyC" || code === "KeyQ") {
      this.pressFx("call");
      this.doCall();
      return;
    }
    this.keys.add(code);
  }

  keyUp(code: string) {
    this.keys.delete(code);
  }

  private applyKeys() {
    if (this.joy.active) return;
    let x = 0;
    let y = 0;
    if (this.keys.has("ArrowLeft") || this.keys.has("KeyA")) x -= 1;
    if (this.keys.has("ArrowRight") || this.keys.has("KeyD")) x += 1;
    if (this.keys.has("ArrowUp") || this.keys.has("KeyW")) y -= 1;
    if (this.keys.has("ArrowDown") || this.keys.has("KeyS")) y += 1;
    const m = Math.hypot(x, y);
    this.moveX = m > 0 ? x / m : 0;
    this.moveY = m > 0 ? y / m : 0;
  }

  /* ------------------------------------------------------------------ */
  /* Pause & accessible controls                                         */
  /* ------------------------------------------------------------------ */

  /**
   * A pause is real: `update` returns before the clock, the characters, the
   * particles or the finale timers advance, and the audio context is
   * suspended, so the score is not merely turned down while the world keeps
   * turning behind the card.
   */
  private canPause() {
    return this.mode === "play" || this.mode === "finale";
  }

  private pauseButtonShown() {
    if (this.paused || !this.canPause()) return false;
    if (this.helpOpen || this.settingsOpen) return false;
    return this.mode === "finale" || (!this.dialog && !this.albumOpen);
  }

  private pauseBtn() {
    const s = this.hud;
    const y = (this.ribbonBox ? this.ribbonBox.y : 12 * s + this.inset.top) + 22 * s;
    return { x: this.w - 14 * s - this.inset.right - 18 * s, y, r: 18 * s };
  }

  pause() {
    if (this.paused || !this.canPause()) return;
    this.paused = true;
    this.pauseFade = this.reduceMotion ? 1 : 0;
    this.keys.clear();
    this.moveX = 0;
    this.moveY = 0;
    this.joy = { active: false, id: -1, ox: 0, oy: 0, x: 0, y: 0 };
    this.sliderDrag = null;
    this.albumDrag = null;
    void this.audio.pause();
    this.buzz(8);
  }

  resume() {
    if (!this.paused) return;
    this.paused = false;
    this.pauseRects = null;
    void this.audio.resume();
    this.buzz(6);
  }

  /** A hidden tab is a pause, not a round that keeps playing behind a phone call. */
  autoPause() {
    if (this.canPause() && !this.paused && !this.albumOpen) this.pause();
  }

  private drawPauseButton() {
    const ctx = this.ctx;
    const b = this.pauseBtn();
    const s = this.hud;
    ctx.save();
    ctx.fillStyle = "rgba(18,11,8,0.3)";
    ctx.beginPath();
    ctx.arc(b.x + 1.5 * s, b.y + 2.5 * s, b.r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = TOK.panel;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "rgba(247,233,207,0.26)";
    ctx.lineWidth = 1.4 * s;
    ctx.stroke();
    ctx.fillStyle = rgba(TOK.parchment, 0.88);
    rrect(ctx, b.x - 5.4 * s, b.y - 6.6 * s, 3.6 * s, 13.2 * s, 1.8 * s);
    ctx.fill();
    rrect(ctx, b.x + 1.8 * s, b.y - 6.6 * s, 3.6 * s, 13.2 * s, 1.8 * s);
    ctx.fill();
    ctx.restore();
  }

  private drawPauseOverlay() {
    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;
    const s = this.hud;
    const hs = TYPE.ui * s;
    const pad = 26 * s;
    const bw = Math.min(w - 32 - this.inset.left - this.inset.right, 380 * s);
    const bh = 318 * s;
    const bx = w / 2 - bw / 2;
    const by = clamp(
      h / 2 - bh / 2 + (this.inset.top - this.inset.bottom) / 2,
      14 + this.inset.top,
      Math.max(14 + this.inset.top, h - 14 - this.inset.bottom - bh),
    );

    ctx.save();
    ctx.globalAlpha = this.pauseFade;
    ctx.fillStyle = "rgba(20,13,9,0.74)";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(247,233,207,0.98)";
    rrect(ctx, bx, by, bw, bh, 22 * s);
    ctx.fill();
    ctx.strokeStyle = "rgba(196,105,74,0.6)";
    ctx.lineWidth = 2;
    ctx.stroke();

    text(ctx, "PAUSED", w / 2, by + 42 * s, 30 * s, "#7a3f2b", {
      align: "center",
      weight: 700,
      font: "Fraunces, Georgia, serif",
    });
    text(ctx, `${this.clockLabel()} — the clock is stopped`, w / 2, by + 80 * s, hs, "#4a3020", {
      align: "center",
      weight: 600,
    });
    const lines = wrapText(ctx, this.objectiveText(), bw - pad * 2, hs, 600).slice(0, 2);
    lines.forEach((ln, i) => text(ctx, ln, bx + pad, by + 108 * s + i * 22 * s, hs, "#3a2318", { weight: 600 }));

    const rw = Math.min(bw - pad * 2, 250 * s);
    const resume = { x: w / 2 - rw / 2, y: by + 162 * s, w: rw, h: 54 * s };
    drawChip(ctx, { ...resume, label: "Resume", scale: s, tone: "hearth" });
    const sw = (bw - pad * 2 - 10 * s) / 2;
    const settings = { x: bx + pad, y: by + 230 * s, w: sw, h: 46 * s };
    const help = { x: bx + pad + sw + 10 * s, y: settings.y, w: sw, h: 46 * s };
    drawChip(ctx, { ...settings, label: "Settings", scale: s, tone: "parchment" });
    drawChip(ctx, { ...help, label: "How to play", scale: s, tone: "parchment" });
    text(ctx, "Esc or Space to resume", w / 2, by + bh - 22 * s, hs * 0.92, "rgba(90,60,40,0.72)", {
      align: "center",
      weight: 600,
    });

    this.pauseRects = {
      box: { x: bx, y: by, w: bw, h: bh },
      resume,
      settings,
      help,
    };
    ctx.restore();
  }

  private pausePointerDown(x: number, y: number) {
    const r = this.pauseRects;
    if (!r) return;
    if (this.hitRect(x, y, r.resume, 8 * this.hud)) {
      this.audio.click();
      this.resume();
      return;
    }
    if (this.hitRect(x, y, r.settings, 6 * this.hud)) {
      this.audio.click();
      this.settingsOpen = true;
      return;
    }
    if (this.hitRect(x, y, r.help, 6 * this.hud)) {
      this.audio.click();
      this.helpOpen = true;
    }
  }

  /**
   * The DOM mirror reads this; everything else here is private on purpose.
   * The values are plain so a screen reader can be told the state without
   * reaching into the canvas.
   */
  a11ySnapshot() {
    const dialog = this.dialog ? this.dialog.lines[this.dialog.i] : null;
    const note = this.notes.active;
    const verb = this.mode === "play" && !this.dialog ? this.contextAction() : null;
    return {
      mode: this.mode,
      paused: this.paused,
      album: this.albumOpen,
      help: this.helpOpen,
      settings: this.settingsOpen,
      sound: !this.audio.muted,
      verb: verb ? { label: verb.label, enabled: verb.enabled } : null,
      call: this.mode === "play" && !this.dialog && this.callAvailable(),
      walk:
        this.mode === "play" &&
        !this.paused &&
        !this.albumOpen &&
        !this.dialog &&
        !this.helpOpen &&
        !this.settingsOpen,
      clock: this.clockLabel(),
      objective: this.objectiveText(),
      counts: {
        cats: this.cats.filter((c) => c.state === "following").length,
        birds: this.hens.filter((h) => h.state === "cooped").length,
        catsTotal: this.cats.length,
        birdsTotal: this.hens.length,
      },
      note: note ? { text: note.text, kind: note.kind, t: note.t } : null,
      dialog: dialog ? { who: dialog.who, text: dialog.text, line: this.dialog ? this.dialog.i : 0 } : null,
      finale:
        this.mode === "finale"
          ? {
              phase: this.finale.phase,
              candles: this.finale.candles,
              wishes: this.finale.phase === "wish" ? WISHES.map((w) => w.line) : [],
            }
          : null,
      wish: this.wishLine(),
    };
  }

  /** One entry point for the keyboard and screen-reader controls. */
  a11yAct(action: string, value = 0) {
    void this.audio.unlock();
    switch (action) {
      case "start":
        if (this.mode === "title") this.begin();
        else if (this.mode === "end") this.restart();
        else this.resume();
        break;
      case "pause":
        if (this.paused) this.resume();
        else this.pause();
        break;
      case "resume":
        this.resume();
        break;
      case "verb":
        if (this.paused) break;
        if (this.mode === "play") {
          this.pressFx("action");
          this.doAction();
        } else if (this.mode === "finale") {
          if (this.finale.phase === "cheer") this.startEnd();
          else this.blowPuff(0.9);
        }
        break;
      case "call":
        if (!this.paused && this.mode === "play" && !this.dialog) {
          this.pressFx("call");
          this.doCall();
        }
        break;
      case "album":
        if (this.albumOpen) this.albumOpen = false;
        else if (this.mode === "play" && !this.paused) this.openAlbum();
        break;
      case "help":
        this.helpOpen = !this.helpOpen;
        break;
      case "advance":
        this.advanceDialogue();
        break;
      case "sound":
        this.audio.toggleMute();
        break;
      case "wish": {
        const w = WISHES[value];
        if (this.mode === "finale" && this.finale.phase === "wish" && w) this.pickWish(w.key);
        break;
      }
    }
  }

  /** The DOM settings are the same three buses and two switches as the sheet. */
  a11ySettings() {
    return {
      vols: {
        music: this.audio.vol("music"),
        sfx: this.audio.vol("sfx"),
        amb: this.audio.vol("amb"),
      },
      motion: this.reduceMotion,
      haptics: this.haptics,
      hapticsSupported: this.hapticsSupported(),
    };
  }

  a11ySetVolume(key: FaderKey, v: number) {
    this.audio.setVol(key, v);
  }

  a11ySetMotion(on: boolean) {
    this.setMotion(on);
  }

  a11ySetHaptics(on: boolean) {
    this.setHaptics(on);
  }

  /** A single button press is a short walk, not a teleport. */
  a11yWalk(code: string) {
    if (this.mode !== "play" || this.paused) return;
    this.keys.add(code);
    window.setTimeout(() => this.keys.delete(code), 420);
  }

  private advanceDialogue() {
    const d = this.dialog;
    if (!d) return;
    const line = d.lines[d.i];
    if (d.shown < line.text.length - 0.5) {
      d.shown = line.text.length;
      return;
    }
    d.i++;
    d.shown = 0;
    this.audio.click();
    if (d.i >= d.lines.length) {
      const cb = d.onDone;
      this.dialog = null;
      cb?.();
    }
  }

  private say(lines: Line[], onDone?: () => void) {
    this.dialog = { lines, i: 0, shown: 0, onDone };
    this.albumOpen = false;
    // a line steps on the score, not the other way round
    this.audio.duck(800 + lines.length * 900);
  }

  /** One line of news: queued, so nothing important is ever talked over. */
  private notify(text: string, kind: NoteKind = "info") {
    this.notes.push(text, kind);
  }

  /**
   * The discovery card: it flips in, plays that character's own five notes and
   * freezes the world for a few frames. One at a time, so nine hens going home
   * in a row do not queue up a slideshow — the album keeps the record instead.
   */
  private popCard(key: string, loud = false) {
    this.audio.motif(motifStep(key), loud);
    if (this.flip) return;
    const spec = [...this.crewCards(), ...this.flockCards()].find((c) => c.key === key);
    if (spec) this.flip = { spec: { ...spec, state: "found" }, t: 0 };
  }

  /** The album's pages, built from the crew and the flock as they stand now. */
  private crewCards(): CardSpec[] {
    return this.cats.map((c) =>
      catCard({
        key: c.key,
        name: c.name,
        kind: c.kind,
        subtitle: CAT_BREED[c.key] ?? "cat",
        line: c.quirk,
        state: c.state === "following" ? "found" : c.met ? "met" : "unknown",
        loud: c.key === "pree",
      }),
    );
  }

  private flockCards(): CardSpec[] {
    return this.hens.map((h) =>
      birdCard({
        key: h.key,
        name: h.name,
        color: h.color,
        subtitle: HEN_COAT[h.key] ?? "hen",
        line: HEN_LINE[h.key] ?? "",
        state: h.state === "cooped" ? "found" : h.seen ? "met" : "unknown",
        loud: h.key === "rambo",
      }),
    );
  }

  private openAlbum() {
    this.albumOpen = true;
    this.albumTab = 0;
    this.albumScroll = 0;
    this.albumVel = 0;
    this.albumDrag = null;
    this.keys.clear();
    this.moveX = 0;
    this.moveY = 0;
    this.audio.click();
  }

  private drawAlbumUI() {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = "rgba(20,13,9,0.84)";
    ctx.fillRect(0, 0, this.w, this.h);
    ctx.restore();
    this.albumLayout = drawAlbum(ctx, {
      w: this.w,
      h: this.h,
      scale: this.hud,
      pad: this.inset,
      t: this.time,
      scroll: this.albumScroll,
      view: {
        crew: this.crewCards(),
        flock: this.flockCards(),
        tab: this.albumTab,
        inHand: [this.hasLasagna ? "lasagna" : "", this.hasWand ? "feather wand" : ""].filter(
          (x) => x.length > 0,
        ),
        sound: !this.audio.muted,
        wish: this.wishLine(),
      },
    });
  }

  private begin() {
    this.mode = "play";
    this.cam.x = W.PORCH.x + 240;
    this.cam.y = 466;
    this.audio.waltz(0.8);
    this.audio.meow(1.12);
    this.say(
      [
        { who: "Eric", text: "Happy birthday, Kari! You're up early — the party isn't until six.", look: "eric" },
        { who: "Kari", text: "The cats are scattered and the whole flock is out of the coop — even Rambo. Belma is wearing a guilty face.", look: "kari" },
        { who: "Eric", text: "Ah. The gate. She was helping. Anyway — I've got the cake. You get the crew?", look: "eric" },
        { who: "Belma", text: "Woof.", look: "belma" },
        { who: "Eric", text: "Seven cats. Eight hens and a rooster. Forty-one candles. I counted twice.", look: "eric" },
      ],
      () => this.notify("Round up 7 cats and herd the flock back to the coop", "milestone"),
    );
  }

  private restart() {
    this.resetRun();
    this.mode = "play";
    this.cam.x = W.START.x;
    this.cam.y = W.START.y - 30;
    this.notify("One more birthday. Everyone is loose again!", "milestone");
    this.audio.waltz(0.2);
    this.audio.join();
  }

  /* ------------------------------------------------------------------ */
  /* Simulation                                                          */
  /* ------------------------------------------------------------------ */

  private herdTarget: Vec = { x: 0, y: 0 };
  private stepT = 0;
  private smokeT = 0;
  private leafT = 0;

  private updateKari(dt: number) {
    const k = this.kari;
    const mag = Math.hypot(this.moveX, this.moveY);
    const maxSpeed = 214 * (this.hasLasagna ? 0.95 : 1);
    const tvx = mag > 0.02 ? this.moveX * maxSpeed : 0;
    const tvy = mag > 0.02 ? this.moveY * maxSpeed : 0;
    const ease = 1 - Math.exp(-11 * dt);
    k.vx = lerp(k.vx, tvx, ease);
    k.vy = lerp(k.vy, tvy, ease);
    k.x += k.vx * dt;
    k.y += k.vy * dt;
    this.resolve(k, 13);
    for (const cat of this.cats) {
      if (cat.hidden) continue;
      const dx = k.x - cat.x;
      const dy = k.y - cat.y;
      const d = Math.hypot(dx, dy);
      const min = cat.key === "pree" ? 15 : 20;
      if (d < min && d > 0.001) {
        k.x += (dx / d) * (min - d);
        k.y += (dy / d) * (min - d);
      }
    }
    k.speed = Math.hypot(k.vx, k.vy);
    k.moving = k.speed > 16;

    if (k.moving) {
      if (Math.abs(k.vx) > Math.abs(k.vy) * 0.85) k.facing = k.vx > 0 ? "right" : "left";
      else k.facing = k.vy > 0 ? "down" : "up";
      k.phase += k.speed * dt * 0.085;
      this.stepT -= dt;
      if (this.stepT <= 0) {
        this.stepT = 0.3;
        // the dust lands on the beat; the footfall arrives a hair behind it
        this.audio.step(0.03);
        this.pushP({
          x: k.x + (Math.random() - 0.5) * 12,
          y: k.y + 1,
          vx: (Math.random() - 0.5) * 20,
          vy: -8 - Math.random() * 10,
          life: 0.5,
          max: 0.5,
          size: 3 + Math.random() * 2,
          color: "rgba(220,205,170,0.7)",
          kind: "dot",
          rot: 0,
          vr: 0,
          grav: -4,
          drag: 1.6,
        });
      }
    } else {
      k.phase += dt * 1.5;
    }
    k.blinkIn -= dt;
    if (k.blinkIn <= 0) {
      k.blink = 0.12;
      k.blinkIn = 2.2 + Math.random() * 3.4;
    }
    k.blink = Math.max(0, k.blink - dt);
    k.waveT = Math.max(0, k.waveT - dt);
    this.pushTrail();
  }

  private pushTrail() {
    const last = this.trail[this.trail.length - 1];
    if (!last || Math.hypot(this.kari.x - last.x, this.kari.y - last.y) > 13) {
      this.trail.push({ x: this.kari.x, y: this.kari.y });
      if (this.trail.length > 200) this.trail.shift();
    }
  }

  private updateBelma(dt: number) {
    const b = this.belma;
    b.cool = Math.max(0, b.cool - dt);
    b.barkT = Math.max(0, b.barkT - dt);
    let target: Vec;
   
    if (b.mode === "herd") {
      b.herdT -= dt;
      // Belma works from behind the flock and pushes them toward the gate
      const loose = this.hens.filter((h) => h.state === "loose");
      if (loose.length) {
        let cx = 0;
        let cy = 0;
        for (const h of loose) {
          cx += h.x;
          cy += h.y;
        }
        cx /= loose.length;
        cy /= loose.length;
        const gx = W.GATE_CENTER.x - cx;
        const gy = W.GATE_CENTER.y - cy;
        const gd = Math.hypot(gx, gy) || 1;
        this.herdTarget = { x: cx - (gx / gd) * 115, y: cy - (gy / gd) * 95 };
      }
      target = this.herdTarget;
      if (b.herdT <= 0) b.mode = "follow";
    } else {
      const dx = b.x - this.kari.x;
      const dy = b.y - this.kari.y;
      const d = Math.hypot(dx, dy) || 1;
      const want = d > 66 ? 58 : 44;
      target = { x: this.kari.x + (dx / d) * want, y: this.kari.y + (dy / d) * want };
    }

    const dx = target.x - b.x;
    const dy = target.y - b.y;
    const d = Math.hypot(dx, dy);
    const sprint = b.mode === "herd" ? 252 : 250;
    const want = d > 14 ? Math.min(sprint, d * 4.4) : 0;
    const ease = 1 - Math.exp(-9 * dt);
    b.vx = lerp(b.vx, d > 0.01 ? (dx / d) * want : 0, ease);
    b.vy = lerp(b.vy, d > 0.01 ? (dy / d) * want : 0, ease);
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    this.resolve(b, 12);
    const sp = Math.hypot(b.vx, b.vy);
    b.walking = sp > 20;
    b.sit = !b.walking && b.mode === "follow" && Math.hypot(b.x - this.kari.x, b.y - this.kari.y) < 70;
    if (b.walking) {
      b.facing = b.vx > 0 ? "right" : "left";
      b.phase += sp * dt * 0.1;
    }
    if (b.mode === "herd" && b.barkT <= 0 && this.time % 2 < 0.7) {
      b.barkT = 0.6;
      this.audio.bark(1.05);
      this.addDust(b.x, b.y, 6, "rgba(220,200,160,0.6)");
    }
  }

  private updateCats(dt: number) {
    for (const cat of this.cats) {
      cat.blinkIn -= dt;
      if (cat.blinkIn <= 0) {
        cat.blink = 0.14;
        cat.blinkIn = 2 + Math.random() * 4;
      }
      cat.blink = Math.max(0, cat.blink - dt);
      cat.alertT = Math.max(0, cat.alertT - dt);
      cat.hintT = Math.max(0, cat.hintT - dt);

      if (cat.state === "eating") {
        cat.eatT -= dt;
        if (cat.eatT <= 0) this.joinCat(cat);
        continue;
      }
      if (cat.state === "following") {
        this.followCat(cat, dt);
        continue;
      }
      this.updateWildCat(cat, dt);
    }
  }

  private updateWildCat(cat: CatEnt, dt: number) {
    const dx = this.kari.x - cat.x;
    const dy = this.kari.y - cat.y;
    const d = Math.hypot(dx, dy);
    cat.moving = false;

    if (cat.key === "ella") {
      if (cat.fleeT > 0) {
        cat.fleeT -= dt;
        cat.moving = true;
        const away = Math.atan2(cat.y - this.kari.y, cat.x - this.kari.x);
        cat.x += Math.cos(away) * 190 * dt;
        cat.y += Math.sin(away) * 190 * dt;
        cat.facing = Math.cos(away) > 0 ? "right" : "left";
        cat.phase += dt * 14;
        this.resolve(cat, 10);
        cat.alertT = 1;
        return;
      }
      if (d < 300 && this.kari.speed > 135) {
        cat.fleeT = 0.55;
        cat.trust = 0;
        cat.alertT = 1.4;
        this.audio.meow(1.35, true);
        return;
      }
      if (d < 105 && this.kari.speed < 112) {
        cat.trust += dt;
        if (cat.trust > 1.15) this.joinCat(cat);
      } else {
        cat.trust = Math.max(0, cat.trust - dt * 0.7);
      }
    }

    if (cat.key === "pree" && cat.hidden) {
      if (d < 200 && this.kari.speed < 16) {
        cat.trust += dt;
        if (Math.random() < dt * 9) {
          this.pushP({
            x: W.REEDS.x - 6 + Math.random() * 16,
            y: W.REEDS.y - 10 + Math.random() * 10,
            vx: (Math.random() - 0.5) * 10,
            vy: -12 - Math.random() * 12,
            life: 0.9,
            max: 0.9,
            size: 2 + Math.random() * 2,
            color: "rgba(150,170,100,0.85)",
            kind: "leaf",
            rot: Math.random() * TAU,
            vr: 2,
            grav: 6,
            drag: 1.2,
          });
        }
        if (cat.trust > 1.5) this.joinCat(cat);
      } else {
        cat.trust = Math.max(0, cat.trust - dt * 0.9);
      }
      return;
    }

    if (cat.key === "charles" || cat.key === "max") {
      if (d < 74) {
        // they scatter when crowded
        const away = Math.atan2(cat.y - this.kari.y, cat.x - this.kari.x) + (Math.random() - 0.5) * 0.6;
        cat.x += Math.cos(away) * 150 * dt;
        cat.y += Math.sin(away) * 150 * dt;
        cat.moving = true;
        cat.phase += dt * 13;
        cat.alertT = 0.6;
        this.resolve(cat, 10);
        return;
      }
      cat.wanderT -= dt;
      if (cat.wanderT <= 0) {
        cat.wanderT = 1.6 + Math.random() * 2.4;
        cat.wx = cat.home.x + (Math.random() - 0.5) * 130;
        cat.wy = cat.home.y + (Math.random() - 0.5) * 90;
      }
      const tx = cat.wx - cat.x;
      const ty = cat.wy - cat.y;
      const td = Math.hypot(tx, ty);
      if (td > 6) {
        cat.x += (tx / td) * 32 * dt;
        cat.y += (ty / td) * 32 * dt;
        cat.moving = true;
        cat.facing = tx > 0 ? "right" : "left";
        cat.phase += dt * 5;
      }
      this.resolve(cat, 10);
      return;
    }

    // the loungers: slow breathing, an occasional tail flick
    cat.phase += dt * 1.4;
  }

  private followCat(cat: CatEnt, dt: number) {
    const prevX = cat.x;
    const prevY = cat.y;
    const slot = Math.max(0, cat.slot);
    // A seven-cat conga line is longer than the camera can show, so the crew
    // gathers in two loose ranks behind Kari instead: everyone stays on
    // screen and readable, and nobody stands in your way.
    const rank = slot < 4 ? 0 : 1;
    const count = rank === 0 ? 4 : 3;
    const i = rank === 0 ? slot : slot - 4;
    const spread = (i - (count - 1) / 2) * (rank === 0 ? 0.66 : 0.9);
    // alternate depth so neighbours never sit shoulder to shoulder, and fan the
    // back rank wider so it peeks around the front one
    const radius =
      (rank === 0 ? (i % 2 === 0 ? 64 : 84) : 116) + Math.sin(this.time * 1.6 + slot) * 3;
    const f = this.kari.facing;
    const behind = f === "left" ? 0 : f === "right" ? Math.PI : f === "up" ? Math.PI / 2 : -Math.PI / 2;
    const a = behind + spread;
    const tx = this.kari.x + Math.cos(a) * radius;
    const ty = this.kari.y + Math.sin(a) * radius * 0.8;
    let dx = tx - cat.x;
    let dy = ty - cat.y;
    const d = Math.hypot(dx, dy);
    if (d < 2) {
      cat.moving = false;
      cat.facing = this.kari.x > cat.x ? "right" : "left";
      cat.sitting = Math.random() < 0.02 ? true : cat.sitting;
      return;
    }
    const slow = cat.key === "garfield" ? 0.62 : cat.key === "frank" ? 0.58 : 1;
    const far = Math.hypot(this.kari.x - cat.x, this.kari.y - cat.y);
    const speed = (far > 380 ? 360 : 250) * slow;
    const step = Math.min(d, speed * dt);
    cat.x += (dx / d) * step;
    cat.y += (dy / d) * step;
    // keep cats from overlapping
    for (const other of this.cats) {
      if (other === cat || other.state !== "following") continue;
      const ox = cat.x - other.x;
      const oy = cat.y - other.y;
      const od = Math.hypot(ox, oy);
      if (od > 0.01 && od < 32) {
        cat.x += (ox / od) * (32 - od) * 0.75;
        cat.y += (oy / od) * (32 - od) * 0.75;
      }
    }
    this.resolve(cat, 9);
    cat.moving = true;
    // A cat that sat down at its slot stands back up as soon as it has to
    // walk again — otherwise it slides along the ground still sitting.
    cat.sitting = false;
    cat.facing = dx > 0 ? "right" : "left";
    cat.phase += dt * (6 + speed * 0.02);

    // rescues cats that get wedged behind scenery while you run ahead
    const moved = Math.hypot(cat.x - prevX, cat.y - prevY);
    if (far > 180 && moved < 6) cat.stuck += dt;
    else cat.stuck = Math.max(0, cat.stuck - dt * 2);
    if (cat.stuck > 2.2) {
      const t = this.trail[Math.max(0, this.trail.length - 8)] ?? this.kari;
      cat.x = t.x + (Math.random() - 0.5) * 26;
      cat.y = t.y + 22 + (Math.random() - 0.5) * 10;
      cat.stuck = 0;
    }
  }

  private updateHens(dt: number) {
    const belmaHerding = this.belma.mode === "herd";
    for (const hen of this.hens) {
      hen.phase += dt * (hen.fleeing ? 13 : 3);
      hen.moving = false;
      hen.fleeing = false;
      hen.pecking = Math.sin(this.time * 2 + hen.phase) > 0.72 && !hen.moving;

      if (hen.state === "cooped") {
        hen.wanderT -= dt;
        if (hen.wanderT <= 0) {
          hen.wanderT = 2 + Math.random() * 3;
          hen.wx = clamp(hen.x + (Math.random() - 0.5) * 70, W.PADDOCK_INNER.x + 14, W.PADDOCK_INNER.x + W.PADDOCK_INNER.w - 14);
          hen.wy = clamp(hen.y + (Math.random() - 0.5) * 50, W.PADDOCK_INNER.y + 14, W.PADDOCK_INNER.y + W.PADDOCK_INNER.h - 14);
        }
        const tx = hen.wx - hen.x;
        const ty = hen.wy - hen.y;
        const td = Math.hypot(tx, ty);
        if (td > 4) {
          hen.x += (tx / td) * 16 * dt;
          hen.y += (ty / td) * 16 * dt;
          hen.moving = true;
          hen.facing = tx > 0 ? "right" : "left";
        }
        continue;
      }

      let fx = 0;
      let fy = 0;
      const kx = hen.x - this.kari.x;
      const ky = hen.y - this.kari.y;
      const kd = Math.hypot(kx, ky) || 1;
      if (kd < 112) {
        const w = (1 - kd / 112) * 3.4;
        fx += (kx / kd) * w;
        fy += (ky / kd) * w;
      }
      const bx = hen.x - this.belma.x;
      const by = hen.y - this.belma.y;
      const bd = Math.hypot(bx, by) || 1;
      const belmaReach = belmaHerding ? 190 : 130;
      if (bd < belmaReach) {
        const w = (1 - bd / belmaReach) * (belmaHerding ? 4.2 : 2.6);
        fx += (bx / bd) * w;
        fy += (by / bd) * w;
        if (belmaHerding) hen.fleeing = true;
      }
      if (fx || fy) hen.fleeing = true;

      // flock cohesion keeps the nine together and easier to drive
      let cxSum = 0;
      let cySum = 0;
      let n = 0;
      for (const other of this.hens) {
        if (other === hen || other.state !== "loose") continue;
        const dd = Math.hypot(other.x - hen.x, other.y - hen.y);
        if (dd < 190) {
          cxSum += other.x;
          cySum += other.y;
          n++;
        }
      }
      if (n > 0) {
        fx += ((cxSum / n - hen.x) / 120) * 0.55;
        fy += ((cySum / n - hen.y) / 120) * 0.55;
      }

      if (belmaHerding) {
        // drive the flock through the gate: aim past it, and slide the hens
        // into the gap so they cannot pile up on the fence beside it
        const gx = W.GATE_CENTER.x;
        const gy = W.GATE_CENTER.y;
        const aimX = gx + 150 - hen.x;
        const aimY = gy - hen.y;
        const ad = Math.hypot(aimX, aimY) || 1;
        fx += (aimX / ad) * 1.25;
        fy += (aimY / ad) * 1.25;
        if (hen.x > gx - 170) {
          fy += clamp((gy - hen.y) / 45, -1.5, 1.5);
        }
      }

      if (Math.hypot(fx, fy) < 0.2) {
        hen.wanderT -= dt;
        if (hen.wanderT <= 0) {
          hen.wanderT = 2 + Math.random() * 3.5;
          hen.wx = clamp(hen.home.x + (Math.random() - 0.5) * 150, 1080, 1470);
          hen.wy = clamp(hen.home.y + (Math.random() - 0.5) * 150, 940, 1430);
        }
        const tx = hen.wx - hen.x;
        const ty = hen.wy - hen.y;
        const td = Math.hypot(tx, ty);
        if (td > 5) {
          hen.vx = lerp(hen.vx, (tx / td) * 30, 1 - Math.exp(-5 * dt));
          hen.vy = lerp(hen.vy, (ty / td) * 30, 1 - Math.exp(-5 * dt));
        } else {
          hen.vx *= 0.9;
          hen.vy *= 0.9;
        }
      } else {
        const m = Math.hypot(fx, fy) || 1;
        const sp = 126;
        hen.vx = lerp(hen.vx, (fx / m) * sp, 1 - Math.exp(-8 * dt));
        hen.vy = lerp(hen.vy, (fy / m) * sp, 1 - Math.exp(-8 * dt));
      }

      hen.x += hen.vx * dt;
      hen.y += hen.vy * dt;
      this.resolve(hen, 8);
      if (!hen.seen && Math.hypot(hen.x - this.kari.x, hen.y - this.kari.y) < 220) hen.seen = true;
      const sp = Math.hypot(hen.vx, hen.vy);
      hen.moving = sp > 6;
      if (Math.abs(hen.vx) > 4) hen.facing = hen.vx > 0 ? "right" : "left";
      if (hen.fleeing && Math.random() < dt * 2) {
        this.audio.cluck();
        this.addDust(hen.x, hen.y, 3, "rgba(235,225,200,0.55)");
      }

      if (
        hen.x > W.PADDOCK_INNER.x &&
        hen.x < W.PADDOCK_INNER.x + W.PADDOCK_INNER.w &&
        hen.y > W.PADDOCK_INNER.y &&
        hen.y < W.PADDOCK_INNER.y + W.PADDOCK_INNER.h
      ) {
        hen.state = "cooped";
        hen.fleeing = false;
        hen.wanderT = 0.4;
        this.audio.cooped();
        this.addFeathers(hen.x, hen.y, 8);
        this.popCard(hen.key, hen.key === "rambo");
        const count = this.hens.filter((h) => h.state === "cooped").length;
        if (count === 3) this.notify("Three birds home. Six to go.", "milestone");
        else if (count === 6) this.notify("Six in the coop! Belma is very proud.", "milestone");
        else if (count === 9) {
          this.notify("The whole flock is back in the coop!", "milestone");
          this.audio.fanfare();
        }
        this.shake = 0.4;
        this.buzz(18);
      }
    }
  }

  private updateCamera(dt: number) {
    const z = this.cam.zoom;
    const halfW = this.w / (2 * z);
    const halfH = this.h / (2 * z);
    const targetX = W.WORLD_W > halfW * 2 ? clamp(this.kari.x, halfW, W.WORLD_W - halfW) : W.WORLD_W / 2;
    const targetY = W.WORLD_H > halfH * 2 ? clamp(this.kari.y - 18, halfH, W.WORLD_H - halfH) : W.WORLD_H / 2;
    const k = 1 - Math.exp(-5.2 * dt);
    this.cam.x = lerp(this.cam.x, targetX, k);
    this.cam.y = lerp(this.cam.y, targetY, k);
  }

  private resolve(p: Vec, r: number) {
    for (const s of W.SOLIDS) {
      const cx = clamp(p.x, s.x, s.x + s.w);
      const cy = clamp(p.y, s.y, s.y + s.h);
      const dx = p.x - cx;
      const dy = p.y - cy;
      const d = Math.hypot(dx, dy);
      if (d < r) {
        if (d < 0.001) {
          const left = p.x - s.x;
          const right = s.x + s.w - p.x;
          const top = p.y - s.y;
          const bottom = s.y + s.h - p.y;
          const m = Math.min(left, right, top, bottom);
          if (m === left) p.x = s.x - r;
          else if (m === right) p.x = s.x + s.w + r;
          else if (m === top) p.y = s.y - r;
          else p.y = s.y + s.h + r;
        } else {
          p.x = cx + (dx / d) * r;
          p.y = cy + (dy / d) * r;
        }
      }
    }
    const rx = W.POND.rx + r * 0.5;
    const ry = W.POND.ry + r * 0.5;
    const nx = (p.x - W.POND.cx) / rx;
    const ny = (p.y - W.POND.cy) / ry;
    const q = Math.hypot(nx, ny);
    if (q < 1 && q > 0.0001) {
      p.x = W.POND.cx + (nx / q) * rx;
      p.y = W.POND.cy + (ny / q) * ry;
    }
    p.x = clamp(p.x, 56, W.WORLD_W - 56);
    p.y = clamp(p.y, 66, W.WORLD_H - 54);
  }

  private checkProgress(_dt: number) {
    for (const cat of this.cats) {
      if (cat.state !== "wild" || cat.hidden) continue;
      const d = Math.hypot(this.kari.x - cat.x, this.kari.y - cat.y);
      if (d < 240 && !this.hintShown.has(cat.key)) {
        this.hintShown.add(cat.key);
        cat.met = true;
        this.notify(cat.quirk, "hint");
      }
    }
    const done = this.cats.every((c) => c.state === "following") && this.hens.every((h) => h.state === "cooped");
    if (done && !this.allGathered) {
      this.allGathered = true;
      this.notify("Everyone's here! Get to the porch — Eric has the cake.", "milestone");
      this.audio.fanfare();
      this.cheerT = 0;
      for (let i = 0; i < 24; i++) this.addConfetti(this.kari.x, this.kari.y - 40, 1);
    }
    if (this.allGathered && Math.hypot(this.kari.x - W.PORCH_TABLE_TALK.x, this.kari.y - W.PORCH_TABLE_TALK.y) < 76) {
      this.startFinale();
    }
  }

  private looseHensNear(r: number) {
    return this.hens.filter((h) => h.state === "loose" && Math.hypot(h.x - this.kari.x, h.y - this.kari.y) < r);
  }

  private drawWorldParticles(ctx: CanvasRenderingContext2D) {
    for (const p of this.parts) {
      const a = clamp(p.life / p.max, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      switch (p.kind) {
        case "heart":
          heart(ctx, 0, 0, p.size, p.color);
          break;
        case "leaf":
          ctx.fillStyle = p.color;
          ell(ctx, 0, 0, p.size, p.size * 0.45);
          ctx.fill();
          break;
        case "confetti":
          ctx.fillStyle = p.color;
          rrect(ctx, -p.size / 2, -p.size / 4, p.size, p.size / 2, 1.4);
          ctx.fill();
          break;
        case "smoke":
        case "puff":
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, TAU);
          ctx.fill();
          break;
        case "feather":
          ctx.fillStyle = p.color;
          ell(ctx, 0, 0, p.size, p.size * 0.34);
          ctx.fill();
          ctx.strokeStyle = "rgba(120,100,80,0.4)";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(-p.size, 0);
          ctx.lineTo(p.size, 0);
          ctx.stroke();
          break;
        case "spark":
          ctx.globalCompositeOperation = "lighter";
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, TAU);
          ctx.fill();
          break;
        case "star":
          ctx.globalCompositeOperation = "lighter";
          star(ctx, 0, 0, p.size, p.color, 5, 0.4);
          break;
        case "z":
          text(ctx, "z", 0, 0, p.size, p.color, { align: "center", weight: 700 });
          break;
        default:
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, TAU);
          ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawFloaters(ctx: CanvasRenderingContext2D) {
    const halfW = this.w / (2 * this.cam.zoom);
    const halfH = this.h / (2 * this.cam.zoom);
    for (const f of this.floats) {
      const a = clamp(f.life / f.max, 0, 1);
      const halfText = f.text.length * f.size * 0.3;
      const fx = clamp(f.x, this.cam.x - halfW + halfText + 6, this.cam.x + halfW - halfText - 6);
      const fy = clamp(f.y, this.cam.y - halfH + f.size + 6, this.cam.y + halfH - 12);
      ctx.save();
      ctx.globalAlpha = Math.min(1, a * 1.6);
      text(ctx, f.text, fx, fy, f.size, f.color, {
        align: "center",
        weight: 700,
        stroke: "rgba(48,30,20,0.75)",
        strokeWidth: 3,
      });
      ctx.restore();
    }
  }

  private drawRings(ctx: CanvasRenderingContext2D) {
    for (const r of this.rings) {
      const p = clamp(r.t / r.max, 0, 1);
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.8;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 4 * (1 - p) + 1;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 18 + p * 160, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(r.x, r.y, 18 + p * 110, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawLighting(ctx: CanvasRenderingContext2D) {
    const evening = clamp((this.clock - (16 * 60 + 50)) / 95, 0, 1);
    if (evening > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      const g = ctx.createLinearGradient(0, 0, 0, this.h);
      g.addColorStop(0, `rgba(255,218,176,${0.05 + evening * 0.35})`);
      g.addColorStop(0.55, `rgba(238,196,172,${0.04 + evening * 0.3})`);
      g.addColorStop(1, `rgba(158,156,190,${0.03 + evening * 0.34})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, this.w, this.h);
      ctx.restore();
    }
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const sx = this.w * 0.14;
    const sy = -this.h * 0.08;
    const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, this.h * 0.62);
    sg.addColorStop(0, `rgba(255,206,140,${0.045 + evening * 0.03})`);
    sg.addColorStop(0.5, `rgba(255,196,128,${0.02 + evening * 0.02})`);
    sg.addColorStop(1, "rgba(255,190,120,0)");
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, this.w, this.h);
    ctx.restore();

    const vg = ctx.createRadialGradient(
      this.w / 2,
      this.h * 0.44,
      Math.min(this.w, this.h) * 0.34,
      this.w / 2,
      this.h * 0.5,
      Math.max(this.w, this.h) * 0.8,
    );
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, `rgba(28,18,14,${0.2 + evening * 0.16})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, this.w, this.h);
  }

  private drawGrainOverlay() {
    if (!this.grain) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = 0.09;
    ctx.globalCompositeOperation = "overlay";
    ctx.fillStyle = this.grain;
    ctx.fillRect(0, 0, this.w, this.h);
    ctx.restore();
  }

  /* ------------------------------------------------------------------ */
  /* Interaction & quests                                                */
  /* ------------------------------------------------------------------ */

  private cat(key: string) {
    return this.cats.find((c) => c.key === key)!;
  }

  private near(x: number, y: number, r: number) {
    return Math.hypot(this.kari.x - x, this.kari.y - y) < r;
  }

  private contextAction(): { label: string; icon: Btn["icon"]; enabled: boolean } {
    if (!this.lasagnaTaken && this.near(W.LASAGNA_SPOT.x, W.LASAGNA_SPOT.y, 64))
      return { label: "Take", icon: iconLasagna, enabled: true };
    if (!this.wandTaken && this.near(W.WAND_SPOT.x, W.WAND_SPOT.y, 72))
      return { label: "Take", icon: iconWand, enabled: true };

    const gar = this.cat("garfield");
    if (gar.state === "wild" && this.near(gar.x, gar.y, 92))
      return { label: this.hasLasagna ? "Feed" : "Hint", icon: iconLasagna, enabled: true };
    const frank = this.cat("frank");
    if (frank.state === "wild" && this.near(frank.x, frank.y, 88))
      return { label: "Pet", icon: iconPaw, enabled: true };
    const pheoby = this.cat("pheoby");
    if (pheoby.state === "wild" && this.near(pheoby.x, pheoby.y, 104))
      return { label: this.hasWand ? "Lure" : "Hint", icon: iconWand, enabled: true };
    const ella = this.cat("ella");
    if (ella.state === "wild" && this.near(ella.x, ella.y, 120)) return { label: "Pet", icon: iconPaw, enabled: true };
    const pree = this.cat("pree");
    if (pree.state === "wild" && this.near(pree.x, pree.y, 168)) return { label: "Hint", icon: iconCat, enabled: true };
    if (this.near(this.kari.x, this.kari.y, 0)) return { label: "Wave", icon: iconPaw, enabled: true };

    if (this.near(W.ERIC_SPOT.x, W.ERIC_SPOT.y, 108)) return { label: "Talk", icon: iconCake, enabled: true };
    const follower = this.cats.find(
      (c) => c.state === "following" && Math.hypot(c.x - this.kari.x, c.y - this.kari.y) < 54,
    );
    if (follower) return { label: "Pet", icon: iconPaw, enabled: true };
    if (this.near(this.belma.x, this.belma.y, 82)) return { label: "Pet", icon: iconDog, enabled: true };
    if (this.looseHensNear(165).length) return { label: "Shoo", icon: iconHen, enabled: true };
    // nothing within reach: the button leaves the screen rather than saying nothing
    return { label: "Wave", icon: iconPaw, enabled: false };
  }

  /**
   * CALL has something to say when Belma has a flock to move or a cat is inside
   * pspsps range, so the secondary button exists only when it can act.
   */
  private callAvailable() {
    if (this.looseHensNear(520).length) return true;
    return this.cats.some((c) => c.state === "wild" && Math.hypot(c.x - this.kari.x, c.y - this.kari.y) < 280);
  }

  private doAction() {
    if (this.mode !== "play" || this.dialog) return;
    const k = this.kari;

    if (!this.lasagnaTaken && this.near(W.LASAGNA_SPOT.x, W.LASAGNA_SPOT.y, 64)) {
      this.lasagnaTaken = true;
      this.hasLasagna = true;
      this.audio.pickup();
      this.buzz(10);
      this.addFloater(k.x, k.y - 70, "Lasagna acquired", "#ffe7b8", 16);
      this.notify("That's Garfield's favourite. He can smell it already.");
      return;
    }
    if (!this.wandTaken && this.near(W.WAND_SPOT.x, W.WAND_SPOT.y, 72)) {
      this.wandTaken = true;
      this.hasWand = true;
      this.audio.pickup();
      this.buzz(10);
      this.addFloater(k.x, k.y - 70, "Feather wand! ", "#ffe7b8", 16);
      this.notify("Pheoby is going to pretend she doesn't care.");
      return;
    }

    const gar = this.cat("garfield");
    if (gar.state === "wild" && this.near(gar.x, gar.y, 92)) {
      if (this.hasLasagna) {
        this.hasLasagna = false;
        gar.state = "eating";
        gar.eatT = 1.5;
        gar.sitting = true;
        this.audio.pickup();
        this.audio.purr();
        this.addHearts(gar.x, gar.y - 26, 10);
        this.addFloater(gar.x, gar.y - 46, "om nom nom", "#ffe7b8", 15);
        this.notify("Garfield finishes the lasagna. He supposes he'll come along.");
        return;
      }
      this.notify("Garfield sniffs the air. He can smell lasagna on the porch table.", "hint");
      this.audio.meow(0.85);
      return;
    }

    const frank = this.cat("frank");
    if (frank.state === "wild" && this.near(frank.x, frank.y, 88)) {
      frank.purr++;
      this.pets++;
      this.audio.purr();
      this.addHearts(frank.x, frank.y - 30, 5);
      if (frank.purr >= 3) {
        this.addFloater(frank.x, frank.y - 46, "Frank approves", "#ffe7b8", 17);
        this.joinCat(frank);
      } else {
        this.addFloater(frank.x, frank.y - 46, `${frank.purr} / 3 pets`, "#ffe7b8", 14);
        this.notify("Frank purrs. He will not be rushed. Two more pets.", "hint");
      }
      return;
    }

    const pheoby = this.cat("pheoby");
    if (pheoby.state === "wild" && this.near(pheoby.x, pheoby.y, 104)) {
      if (this.hasWand) {
        this.addHearts(pheoby.x, pheoby.y - 24, 6);
        this.addFloater(pheoby.x, pheoby.y - 44, "Pheoby deigns to follow", "#ffe7b8", 15);
        this.joinCat(pheoby);
      } else {
        this.notify("Pheoby stares at you. She wants the feather wand — it's by the barn.", "hint");
        this.audio.meow(1.3);
      }
      return;
    }

    const ella = this.cat("ella");
    if (ella.state === "wild" && this.near(ella.x, ella.y, 120)) {
      if (ella.trust > 0.2) {
        ella.trust += 0.45;
        this.pets++;
        this.audio.pet();
        this.addHearts(ella.x, ella.y - 26, 4);
        this.addFloater(ella.x, ella.y - 44, "Ella leans in", "#ffe7b8", 14);
        if (ella.trust > 1.1) this.joinCat(ella);
      } else {
        this.notify("Ella flinches. Move slowly — don't run near her.", "hint");
        ella.fleeT = 0.4;
      }
      return;
    }

    const pree = this.cat("pree");
    if (pree.state === "wild" && this.near(pree.x, pree.y, 168)) {
      this.notify("Something small is in the reeds. Stand still and be patient.", "hint");
      return;
    }

    for (const key of ["charles", "max"]) {
      const c = this.cat(key);
      if (c.state === "wild" && this.near(c.x, c.y, 130)) {
        this.notify(c.quirk, "hint");
        this.audio.meow(1.1);
        return;
      }
    }

    if (this.near(W.ERIC_SPOT.x, W.ERIC_SPOT.y, 108)) {
      this.talkToEric();
      return;
    }

    const follower = this.cats.find(
      (c) => c.state === "following" && Math.hypot(c.x - k.x, c.y - k.y) < 54,
    );
    if (follower) {
      this.pets++;
      this.audio.purr();
      this.addHearts(follower.x, follower.y - 28, 5);
      this.addFloater(follower.x, follower.y - 46, "purrr", "#ffe7b8", 14);
      return;
    }

    if (this.near(this.belma.x, this.belma.y, 82)) {
      this.pets++;
      this.belma.barkT = 0.5;
      this.audio.bark();
      this.addHearts(this.belma.x, this.belma.y - 40, 5);
      this.addFloater(this.belma.x, this.belma.y - 58, "Belma! ", "#ffe7b8", 14);
      return;
    }

    const hens = this.looseHensNear(165);
    if (hens.length) {
      this.shooHens(hens);
      return;
    }

    k.waveT = 1.2;
    this.audio.click();
  }

  private doCall() {
    if (this.mode !== "play" || this.dialog) return;
    const hens = this.looseHensNear(520);
    if (hens.length) {
      this.sendBelma();
      return;
    }
    this.audio.call();
    this.kari.waveT = 0.4;
    this.rings.push({ x: this.kari.x, y: this.kari.y - 8, t: 0, max: 0.85, color: "rgba(247,233,201,0.75)" });

    const charles = this.cat("charles");
    const max = this.cat("max");
    if (charles.state === "wild" && max.state === "wild") {
      const dc = Math.hypot(charles.x - this.kari.x, charles.y - this.kari.y);
      const dm = Math.hypot(max.x - this.kari.x, max.y - this.kari.y);
      if (dc < 215 && dm < 215) {
        this.joinCat(charles);
        this.joinCat(max);
        this.notify("The brothers come running. Together, always.");
        return;
      }
      if (dc < 265 || dm < 265) {
        this.notify("Only one brother is close. Get them both inside the ring, then call.", "hint");
        return;
      }
    }

    const pheoby = this.cat("pheoby");
    if (pheoby.state === "wild" && Math.hypot(pheoby.x - this.kari.x, pheoby.y - this.kari.y) < 195) {
      if (this.hasWand) {
        this.addHearts(pheoby.x, pheoby.y - 24, 6);
        this.joinCat(pheoby);
        this.notify("Pheoby descends from the fence with tremendous dignity.");
      } else {
        this.notify("Pheoby does not come for pspsps. Try the feather wand.", "hint");
        this.audio.meow(1.32);
      }
      return;
    }

    const ella = this.cat("ella");
    if (ella.state === "wild" && Math.hypot(ella.x - this.kari.x, ella.y - this.kari.y) < 175) {
      ella.fleeT = 0.5;
      ella.trust = 0;
      ella.alertT = 1.2;
      this.notify("Ella startles at the call. Go quietly and slowly.", "hint");
      return;
    }

    const pree = this.cat("pree");
    if (pree.state === "wild" && Math.hypot(pree.x - this.kari.x, pree.y - this.kari.y) < 220) {
      this.notify("The reeds twitch. Pree Pree is watching. Stand still.", "hint");
      return;
    }

    for (const cat of this.cats) {
      if (cat.state === "following" && Math.hypot(cat.x - this.kari.x, cat.y - this.kari.y) < 140) {
        this.audio.meow(1.15);
        this.addHearts(cat.x, cat.y - 26, 3);
      }
    }
  }

  private sendBelma() {
    if (this.belma.mode === "herd") return;
    if (this.belma.cool > 0) {
      this.notify("Belma is catching her breath. One moment.");
      return;
    }
    this.belma.mode = "herd";
    this.belma.herdT = 4.4;
    this.belma.cool = 6;
    this.belma.sit = false;
    this.herdTarget = { x: W.GATE_CENTER.x + 95, y: W.GATE_CENTER.y };
    this.audio.bark(1.1);
    this.shake = 0.45;
    this.addFloater(this.belma.x, this.belma.y - 52, "Go get 'em, Belma!", "#ffe7b8", 15);
    this.notify("Belma is driving the flock toward the gate!");
    this.buzz([10, 30, 10]);
  }

  private shooHens(hens: HenEnt[]) {
    this.kari.waveT = 0.7;
    this.audio.flap();
    this.audio.shoo();
    this.shake = 0.3;
    for (const hen of hens) {
      const dx = hen.x - this.kari.x;
      const dy = hen.y - this.kari.y;
      const d = Math.hypot(dx, dy) || 1;
      hen.vx += (dx / d) * 210;
      hen.vy += (dy / d) * 210;
      hen.fleeing = true;
      this.addDust(hen.x, hen.y, 4);
    }
    this.addFloater(this.kari.x, this.kari.y - 76, "shoo!", "#ffe7b8", 14);
  }

  private joinCat(cat: CatEnt) {
    if (cat.state === "following") return;
    cat.state = "following";
    cat.sitting = false;
    cat.hidden = false;
    cat.slot = this.catSlots++;
    this.addHearts(cat.x, cat.y - 30, 10);
    this.addFloater(cat.x, cat.y - 48, `${cat.name} joins the parade!`, "#ffe7b8", 16);
    this.popCard(cat.key, cat.key === "pree");
    this.hitstop = this.reduceMotion ? 0 : 0.06;
    this.punch = this.reduceMotion ? 0 : 1;
    this.audio.meow(cat.key === "pree" ? 1.6 : 1.05, cat.key === "pree");
    this.buzz(14);
    const all = this.cats.every((c) => c.state === "following");
    if (all) this.notify("All seven cats! Now let's get the flock home.", "milestone");
  }

  private talkToEric() {
    if (this.allGathered) {
      this.startFinale();
      return;
    }
    const catsLeft = this.cats.filter((c) => c.state !== "following").length;
    const hensLeft = this.hens.filter((h) => h.state !== "cooped").length;
    const lines: Line[] = [];
    if (catsLeft > 0) {
      lines.push({
        who: "Eric",
        text: `Still ${catsLeft} cat${catsLeft === 1 ? "" : "s"} out there. Garfield is in the garden, and the quiet ones are by the pond.`,
        look: "eric",
      });
    }
    if (hensLeft > 0) {
      lines.push({
        who: "Eric",
        text: `${hensLeft} bird${hensLeft === 1 ? "" : "s"} loose in the barnyard. Take Belma — she's a natural at this.`,
        look: "eric",
      });
    }
    lines.push({
      who: "Eric",
      text: "Cake's in the oven. Forty-one candles is a lot of candles, by the way.",
      look: "eric",
    });
    this.say(lines);
  }

  private startFinale() {
    if (this.mode !== "play") return;
    this.mode = "finale";
    this.finale = this.freshFinale();
    this.moveX = 0;
    this.moveY = 0;
    this.kari.x = 428;
    this.kari.y = 556;
    this.kari.vx = 0;
    this.kari.vy = 0;
    this.kari.facing = "up";
    this.kari.moving = false;
    this.belma.x = 368;
    this.belma.y = 604;
    this.belma.sit = true;
    this.belma.mode = "follow";
    this.cam.x = 496;
    this.cam.y = 500;
    this.cam.zoom = clamp(Math.min(this.w / 380, this.h / 430), 1, 1.9);
    this.audio.fanfare();
    for (let i = 0; i < 30; i++) this.addConfetti(this.w / 2, -20, 1, true);
    this.say(
      [
        { who: "Eric", text: "Forty-one candles. The fire department sends their regards.", look: "eric" },
        { who: "Kari", text: "You said you counted twice.", look: "kari" },
        { who: "Eric", text: "I did. Twice. Make a wish, birthday girl.", look: "eric" },
      ],
      () => {
        this.finale.phase = "blow";
        this.finale.t = 0;
      },
    );
  }

  /* ------------------------------------------------------------------ */
  /* World rendering                                                     */
  /* ------------------------------------------------------------------ */

  private drawEntities(ctx: CanvasRenderingContext2D) {
    const list: Array<{ y: number; draw: () => void }> = [];
    list.push({
      y: W.ERIC_SPOT.y,
      draw: () =>
        drawEric(ctx, {
          x: W.ERIC_SPOT.x,
          y: W.ERIC_SPOT.y,
          t: this.time,
          facing: "down",
          wave: this.allGathered,
          apron: true,
          talk: false,
        }),
    });
    for (const cat of this.cats) {
      if (cat.hidden) continue;
      list.push({
        y: cat.y,
        draw: () =>
          drawCat(ctx, {
            x: cat.x,
            y: cat.y,
            t: this.time,
            kind: cat.kind,
            name: cat.name,
            facing: cat.facing,
            walking: cat.moving,
            phase: cat.phase,
            // a moving cat is always on its feet, even if it sat down at rest
            sitting: cat.sitting && !cat.moving,
            scale: cat.scale,
            blink: cat.blink > 0,
            purr: cat.purr,
            mood: cat.state === "wild" ? "idle" : "happy",
          }),
      });
    }
    for (const hen of this.hens) {
      list.push({
        y: hen.y,
        draw: () =>
          drawChicken(ctx, {
            x: hen.x,
            y: hen.y,
            t: this.time,
            color: hen.color,
            phase: hen.phase,
            facing: hen.facing,
            walking: hen.moving,
            fleeing: hen.fleeing,
            pecking: hen.pecking,
            scale: 0.95,
          }),
      });
    }
    list.push({
      y: this.belma.y,
      draw: () =>
        drawDog(ctx, {
          x: this.belma.x,
          y: this.belma.y,
          t: this.time,
          facing: this.belma.facing,
          walking: this.belma.walking,
          phase: this.belma.phase,
          sitting: this.belma.sit,
          barking: this.belma.barkT > 0,
          herding: this.belma.mode === "herd",
          panting: this.belma.mode === "herd",
        }),
    });
    list.push({
      y: this.kari.y,
      draw: () =>
        drawKari(ctx, {
          x: this.kari.x,
          y: this.kari.y,
          facing: this.kari.facing,
          phase: this.kari.phase,
          moving: this.kari.moving,
          t: this.time,
          carrying: this.hasLasagna ? "lasagna" : this.hasWand ? "wand" : null,
          wave: this.kari.waveT > 0 || this.allGathered,
          blink: this.kari.blink > 0,
          happy: this.allGathered,
        }),
    });
    list.sort((a, b) => a.y - b.y);
    for (const item of list) item.draw();
  }

  private drawItems(ctx: CanvasRenderingContext2D) {
    if (!this.lasagnaTaken) {
      const bob = Math.sin(this.time * 2.2) * 1.2;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.25 + 0.15 * Math.sin(this.time * 3);
      const g = ctx.createRadialGradient(W.LASAGNA_SPOT.x, W.LASAGNA_SPOT.y, 0, W.LASAGNA_SPOT.x, W.LASAGNA_SPOT.y, 34);
      g.addColorStop(0, "rgba(255,220,150,0.9)");
      g.addColorStop(1, "rgba(255,200,120,0)");
      ctx.fillStyle = g;
      ctx.fillRect(W.LASAGNA_SPOT.x - 40, W.LASAGNA_SPOT.y - 40, 80, 80);
      ctx.restore();
      drawLasagna(ctx, W.LASAGNA_SPOT.x, W.LASAGNA_SPOT.y + bob, 1.1);
    }
    if (!this.wandTaken) {
      const bob = Math.sin(this.time * 2.4 + 1) * 1.4;
      drawWand(ctx, W.WAND_SPOT.x, W.WAND_SPOT.y + bob, this.time);
    }

    if (this.allGathered) {
      cake(ctx, W.CAKE_POS.x, W.CAKE_POS.y - 2, 0.82, this.time, 41, 41);
      candleHalo(ctx, W.CAKE_POS.x, W.CAKE_POS.y - 32, this.time);
    } else {
      const cx = W.CAKE_POS.x;
      const cy = W.CAKE_POS.y - 4;
      ctx.save();
      ctx.fillStyle = "rgba(50,40,30,0.22)";
      ell(ctx, cx + 2, cy + 14, 30, 6);
      ctx.fill();
      const g = ctx.createLinearGradient(cx - 30, cy - 24, cx + 26, cy + 10);
      g.addColorStop(0, "#f3f1ea");
      g.addColorStop(0.5, "#d8d5cc");
      g.addColorStop(1, "#b7b3a8");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 2, 29, 24, 0, Math.PI, TAU);
      ctx.lineTo(cx + 29, cy + 6);
      ctx.ellipse(cx, cy + 6, 29, 5, 0, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(90,80,70,0.3)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ell(ctx, cx - 9, cy - 12, 8, 5, -0.5);
      ctx.fill();
      ctx.fillStyle = "#c9c4b8";
      ctx.beginPath();
      ctx.arc(cx, cy - 28, 3.4, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawPlayScene() {
    const ctx = this.ctx;
    const p = this.punch * this.punch * (3 - 2 * this.punch);
    if (p > 0.002) {
      const k = 1 + p * 0.016;
      ctx.save();
      ctx.translate(this.w / 2, this.h * 0.56);
      ctx.scale(k, k);
      ctx.translate(-this.w / 2, -this.h * 0.56);
    }
    this.drawWorldLayer(ctx);
    this.drawLighting(ctx);
    this.drawHudLayer(ctx);
    if (p > 0.002) ctx.restore();
    if (this.flip) {
      drawFlip(ctx, {
        w: this.w,
        h: this.h,
        scale: this.hud,
        spec: this.flip.spec,
        progress: this.flip.t / FLIP_LIFE,
        reduceMotion: this.reduceMotion,
      });
    }
    if (!this.dialog) this.drawControls(ctx);
  }

  private worldTransform(ctx: CanvasRenderingContext2D) {
    const z = this.cam.zoom;
    const shake = this.reduceMotion ? 0 : this.shake;
    const sx = shake > 0 ? (Math.random() - 0.5) * 10 * shake : 0;
    const sy = shake > 0 ? (Math.random() - 0.5) * 10 * shake : 0;
    ctx.save();
    ctx.translate(this.w / 2, this.h / 2);
    ctx.scale(z, z);
    ctx.translate(-this.cam.x + sx, -this.cam.y + sy);
  }

  private drawWorldLayer(ctx: CanvasRenderingContext2D) {
    this.worldTransform(ctx);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.worldBase, 0, 0, W.WORLD_W, W.WORLD_H);
    W.drawHangingSigns(ctx, this.time, this.reduceMotion ? 0 : 1, this.reduceMotion ? 0 : this.gust);
    if (this.lightsOn) W.drawPorchLanterns(ctx, this.time, this.reduceMotion ? 0 : 1);
    this.drawPondShimmer(ctx);
    this.drawWildRings(ctx);
    this.drawButterflies(ctx);
    this.drawEntities(ctx);
    this.drawItems(ctx);
    this.drawWorldParticles(ctx);
    this.drawFloaters(ctx);
    this.drawRings(ctx);
    this.drawBubbles(ctx);
    ctx.restore();
  }

  private drawPondShimmer(ctx: CanvasRenderingContext2D) {
    const p = W.POND;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 9; i++) {
      const a = (i * 0.7 + this.time * 0.12) % TAU;
      const x = p.cx + Math.cos(a) * (p.rx * 0.66);
      const y = p.cy + Math.sin(a * 1.3) * (p.ry * 0.62);
      ctx.globalAlpha = 0.05 + 0.05 * Math.sin(this.time * 1.4 + i);
      ctx.fillStyle = "#d8f0e0";
      ell(ctx, x, y, 26 + Math.sin(i) * 8, 2.2);
      ctx.fill();
    }
    ctx.restore();
  }

  private bubble(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    icon: (c: CanvasRenderingContext2D, x: number, y: number, s: number, color: string) => void,
    label?: string,
  ) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "rgba(30,20,14,0.28)";
    rrect(ctx, -w / 2 + 2, -h / 2 + 3, w, h, h / 2);
    ctx.fill();
    ctx.fillStyle = "rgba(250,240,218,0.95)";
    rrect(ctx, -w / 2, -h / 2, w, h, h / 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(90,66,44,0.5)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // tail
    ctx.beginPath();
    ctx.moveTo(-4, h / 2 - 1);
    ctx.lineTo(4, h / 2 - 1);
    ctx.lineTo(0, h / 2 + 7);
    ctx.closePath();
    ctx.fill();
    icon(ctx, 0, -1, Math.min(11, h * 0.32), "#5a4230");
    if (label) {
      text(ctx, label, 0, h / 2 - 6, 7, "#8a6040", { align: "center", weight: 700 });
    }
    ctx.restore();
  }

  private drawBubbles(ctx: CanvasRenderingContext2D) {
    for (const cat of this.cats) {
      if (cat.state !== "wild") continue;
      const d = Math.hypot(this.kari.x - cat.x, this.kari.y - cat.y);
      if (d > 340) continue;
      const fade = clamp((340 - d) / 70, 0, 1);
      const py =
        cat.y - (cat.sitting && !cat.moving ? 60 : 46) * cat.scale + Math.sin(this.time * 2 + cat.phase) * 2.5;
      ctx.save();
      ctx.globalAlpha = fade;
      if (cat.key === "pree" && cat.hidden) {
        this.bubble(ctx, W.REEDS.x + 4, W.REEDS.y - 42, 34, 30, (c, x, y, s, col) => {
          text(c, "?", x, y, s * 1.5, col, { align: "center", weight: 700 });
        });
      } else if (cat.key === "frank") {
        this.bubble(ctx, cat.x, py, 44, 30, (c, x, y, s, col) => {
          iconPaw(c, x, y, s, col);
          for (let i = 0; i < 3; i++) {
            c.fillStyle = i < cat.purr ? "#c4694a" : "rgba(90,66,44,0.22)";
            c.beginPath();
            c.arc(x - 7 + i * 7, y + 8, 1.9, 0, TAU);
            c.fill();
          }
        });
      } else if (cat.key === "garfield") {
        this.bubble(ctx, cat.x, py, 42, 30, iconLasagna, this.hasLasagna ? "FEED" : "FOOD");
      } else if (cat.key === "pheoby") {
        this.bubble(ctx, cat.x, py, 42, 30, iconWand, this.hasWand ? "LURE" : "WAND");
      } else if (cat.key === "charles" || cat.key === "max") {
        this.bubble(ctx, cat.x, py, 40, 30, iconCat, "CALL");
      } else if (cat.key === "ella") {
        this.bubble(ctx, cat.x, py, 48, 30, (c, x, y, s, col) => {
          text(c, "shh", x, y, s * 0.95, col, { align: "center", weight: 700 });
        });
      }
      ctx.restore();
    }

    if (this.hens.some((h) => h.state === "loose")) {
      const gateDist = Math.hypot(this.kari.x - W.GATE_CENTER.x, this.kari.y - W.GATE_CENTER.y);
      if (gateDist < 640) {
        const bob = Math.sin(this.time * 2.2) * 2;
        ctx.save();
        ctx.globalAlpha = 0.9;
        this.bubble(ctx, W.GATE_CENTER.x, W.GATE_CENTER.y - 76 + bob, 54, 28, (c, x, y, s, col) => {
          c.strokeStyle = col;
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(x - s * 0.5, y + s * 0.2);
          c.lineTo(x + s * 0.6, y + s * 0.2);
          c.lineTo(x + s * 0.15, y - s * 0.4);
          c.moveTo(x + s * 0.6, y + s * 0.2);
          c.lineTo(x + s * 0.15, y + s * 0.75);
          c.stroke();
        });
        text(ctx, "COOP", W.GATE_CENTER.x, W.GATE_CENTER.y - 84 + bob, 8, "#6b4a33", { align: "center", weight: 700 });
        ctx.restore();
      }
    }

    if (this.allGathered) {
      const bob = Math.sin(this.time * 2) * 3;
      this.bubble(ctx, W.CAKE_TABLE.x + 38, W.CAKE_TABLE.y - 58 + bob, 44, 30, iconCake, "CAKE");
    }

    // sleepy z's over Garfield
    const gar = this.cat("garfield");
    if (gar.state === "wild") {
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const p = (this.time * 0.5 + i * 0.33) % 1;
        ctx.globalAlpha = (1 - p) * 0.6;
        text(ctx, "z", gar.x + 12 + p * 12, gar.y - 46 - p * 22, 8 + p * 5, "#f7e9cf", { align: "center", weight: 700 });
      }
      ctx.restore();
    }
  }

  private drawButterflies(ctx: CanvasRenderingContext2D) {
    if (this.reduceMotion) return;
    for (let i = 0; i < 5; i++) {
      const f = W.FLOWERS[(i * 3) % W.FLOWERS.length];
      const x = f.x + Math.cos(this.time * 0.45 + i * 1.7) * 34;
      const y = f.y - 26 + Math.sin(this.time * 0.9 + i) * 15;
      const flap = Math.abs(Math.sin(this.time * 9 + i));
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = i % 2 ? "#f5e3b0" : "#f3c98f";
      ell(ctx, -4, 0, 4.4 * (0.4 + flap * 0.6), 5.2, -0.5);
      ctx.fill();
      ell(ctx, 4, 0, 4.4 * (0.4 + flap * 0.6), 5.2, 0.5);
      ctx.fill();
      ctx.fillStyle = "#5b4a38";
      ell(ctx, 0, 0, 1.1, 4);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawWildRings(ctx: CanvasRenderingContext2D) {
    for (const cat of this.cats) {
      if (cat.state !== "wild" || cat.hidden) continue;
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 2.4 + cat.phase);
      ctx.save();
      ctx.globalAlpha = 0.16 + pulse * 0.16;
      ctx.strokeStyle = "#ffe3a6";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 7]);
      ctx.lineDashOffset = -this.time * 14;
      ell(ctx, cat.x, cat.y + 2, 26 * cat.scale, 10 * cat.scale);
      ctx.stroke();
      ctx.restore();
    }
    if (this.hens.some((h) => h.state === "loose")) {
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 2);
      ctx.save();
      ctx.globalAlpha = 0.18 + pulse * 0.15;
      ctx.strokeStyle = "#ffe3a6";
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 10]);
      ctx.lineDashOffset = this.time * 16;
      ell(ctx, W.GATE_CENTER.x, W.GATE_CENTER.y, 52, 42);
      ctx.stroke();
      ctx.restore();
    }
  }

  /* ------------------------------------------------------------------ */
  /* HUD                                                                 */
  /* ------------------------------------------------------------------ */

  /**
   * The Quiet Ribbon: pips, the goal and the clock in one element, with the
   * notification line borrowing its second row so nothing ever stacks.
   */
  private drawHudLayer(ctx: CanvasRenderingContext2D) {
    const s = this.hud;
    const found = this.cats.filter((c) => c.state === "following").length;
    const cooped = this.hens.filter((h) => h.state === "cooped").length;
    if (found + cooped !== this.pips) {
      if (this.pips >= 0) this.ribbonPulse = 1;
      this.pips = found + cooped;
    }
    const n = this.notes.active;
    const res = drawRibbon(ctx, {
      w: this.w,
      h: this.h,
      scale: s,
      pad: this.inset,
      cats: found,
      birds: cooped,
      catsTotal: this.cats.length,
      birdsTotal: this.hens.length,
      objective: this.objectiveText(),
      clock: this.clockLabel(),
      note: n ? { text: n.text, kind: n.kind, alpha: this.notes.alpha } : null,
      pulse: this.reduceMotion ? 0 : this.ribbonPulse,
      t: this.time,
    });
    this.ribbonBox = res.box;

    if (this.edgeAlpha > 0.01 && this.compass.label) {
      drawEdgeMarker(ctx, {
        w: this.w,
        h: this.h,
        pad: this.inset,
        scale: s,
        dx: this.compass.dx,
        dy: this.compass.dy,
        label: this.compass.label,
        dist: this.compass.dist,
        alpha: this.edgeAlpha,
        t: this.time,
        topClear: res.box.y + res.box.h + 10 * s,
      });
    }
  }

  private clockLabel() {
    const total = Math.floor(this.clock);
    const h24 = Math.floor(total / 60);
    const mm = total % 60;
    const h12 = h24 > 12 ? h24 - 12 : h24;
    const ap = h24 >= 12 ? "PM" : "AM";
    return `${h12}:${mm.toString().padStart(2, "0")} ${ap}`;
  }

  private objectiveText() {
    const catsLeft = 7 - this.cats.filter((c) => c.state === "following").length;
    const hensLeft = 9 - this.hens.filter((h) => h.state === "cooped").length;
    if (this.allGathered) return "Cake time! Head to the porch.";
    if (catsLeft > 0 && hensLeft > 0)
      return `${catsLeft} cat${catsLeft === 1 ? "" : "s"} and ${hensLeft} bird${hensLeft === 1 ? "" : "s"} to go`;
    if (catsLeft > 0) return `${catsLeft} cat${catsLeft === 1 ? "" : "s"} still out there`;
    if (hensLeft > 0) return `${hensLeft} bird${hensLeft === 1 ? "" : "s"} still loose`;
    return "Everyone's here!";
  }

  private compassTarget(): { x: number; y: number; label: string } {
    if (this.allGathered) return { x: W.CAKE_TABLE.x + 38, y: W.CAKE_TABLE.y, label: "CAKE" };
    let best: { x: number; y: number; label: string; d: number } | null = null;
    for (const cat of this.cats) {
      if (cat.state === "following") continue;
      const d = Math.hypot(cat.x - this.kari.x, cat.y - this.kari.y);
      if (!best || d < best.d) best = { x: cat.x, y: cat.y, label: cat.name.split(" ")[0].toUpperCase(), d };
    }
    if (this.hens.some((h) => h.state === "loose")) {
      const d = Math.hypot(W.GATE_CENTER.x - this.kari.x, W.GATE_CENTER.y - this.kari.y);
      if (!best || d < best.d) best = { x: W.GATE_CENTER.x, y: W.GATE_CENTER.y, label: "COOP", d };
    }
    return best ?? { x: this.kari.x, y: this.kari.y, label: "" };
  }

  private drawControls(ctx: CanvasRenderingContext2D) {
    const s = this.hud;
    if (this.joyAlpha > 0.01) {
      drawTouchStick(ctx, {
        x: this.joy.ox,
        y: this.joy.oy,
        dx: this.joy.x,
        dy: this.joy.y,
        alpha: this.joyAlpha,
        scale: s,
      });
    }
    const c = this.contextAction();
    if (this.verbAppear > 0.01) {
      drawVerbButton(ctx, {
        box: this.verbBox(),
        scale: s,
        label: c.label,
        icon: c.icon,
        pressed: this.btnFlash.action > 0,
        appear: this.verbAppear,
      });
    }
    if (this.callAppear > 0.01) {
      const herding = this.looseHensNear(520).length > 0;
      const b = this.callBtn();
      drawCallButton(ctx, {
        x: b.x,
        y: b.y,
        r: b.r,
        scale: s,
        icon: herding ? iconDog : iconCat,
        cooldown: herding ? clamp(this.belma.cool / 6, 0, 1) : 0,
        appear: this.callAppear,
        pressed: this.btnFlash.call > 0,
      });
    }
  }

  private drawDialogueUI() {
    const d = this.dialog;
    if (!d) return;
    const line = d.lines[d.i];
    drawDialogue(
      this.ctx,
      this.w,
      this.h,
      line.who,
      line.text,
      d.shown,
      this.portrait(line.look ?? "none"),
      this.time,
    );
  }

  private portrait(who: string) {
    return (ctx: CanvasRenderingContext2D, x: number, y: number, _r: number) => {
      ctx.save();
      if (who === "eric") {
        ctx.translate(x, y + 122);
        drawEric(ctx, { x: 0, y: 0, t: this.time, facing: "down", apron: true, scale: 1.45 });
      } else if (who === "belma") {
        ctx.translate(x, y + 78);
        drawDog(ctx, { x: 0, y: 0, t: this.time, facing: "left", sitting: true, scale: 1.5 });
      } else if (who === "kari") {
        ctx.translate(x, y + 112);
        drawKari(ctx, {
          x: 0,
          y: 0,
          facing: "down",
          phase: 0,
          moving: false,
          t: this.time,
          scale: 1.5,
        });
  } else {
    const g = ctx.createLinearGradient(x - 30, y - 30, x + 30, y + 30);
    g.addColorStop(0, "#e8c46b");
    g.addColorStop(1, "#c4694a");
    ctx.fillStyle = g;
    ctx.fillRect(x - 40, y - 40, 80, 80);
    iconCake(ctx, x, y, 16, "#fff3d6");
  }
  ctx.restore();
      ctx.restore();
    };
  }


  /**
   * The settings sheet. Preferences used to be two switches at the bottom of
   * the help card; a fader wants a row of its own, so the card went back to
   * being rules and the mix lives here: three buses on the levels they were
   * composed at, the two switches, and the haptics row only where the browser
   * can actually vibrate.
   */
  private drawSettingsOverlay() {
    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;
    const s = this.hud;
    const hs = TYPE.ui * s;
    const rowH = 78;
    const togH = 52;
    const toggles = this.hapticsSupported() ? 2 : 1;
    const ph = 66 + rowH * 3 + togH * toggles + 34;
    const pw = Math.min(w - 28 - this.inset.left - this.inset.right, 460);
    const px = w / 2 - pw / 2;
    const py = clamp(
      h / 2 - ph / 2 + (this.inset.top - this.inset.bottom) / 2,
      14 + this.inset.top,
      Math.max(14 + this.inset.top, h - 14 - this.inset.bottom - ph),
    );

    ctx.save();
    ctx.fillStyle = "rgba(20,13,9,0.78)";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(247,233,207,0.97)";
    rrect(ctx, px, py, pw, ph, 22);
    ctx.fill();
    ctx.strokeStyle = "rgba(196,105,74,0.6)";
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, "SETTINGS", w / 2, py + 32, hs * 1.15, "#7a3f2b", { align: "center", weight: 700 });

    const lx = px + 22;
    const rowW = pw - 44;
    this.settingRows = [];
    const buses: Array<{ key: FaderKey; label: string }> = [
      { key: "music", label: "Music" },
      { key: "sfx", label: "Sound" },
      { key: "amb", label: "Ambience" },
    ];
    let ty = py + 62;
    for (const b of buses) {
      const v = clamp(this.audio.vol(b.key), 0, 1);
      text(ctx, b.label, lx, ty + hs * 0.55, hs, "#3a2318", { weight: 700 });
      text(ctx, `${Math.round(v * 100)}%`, lx + rowW, ty + hs * 0.55, hs, "#7a3f2b", {
        align: "right",
        weight: 700,
      });
      const rail = ty + 40;
      ctx.fillStyle = "rgba(42,26,20,0.16)";
      rrect(ctx, lx, rail - 4, rowW, 8, 4);
      ctx.fill();
      ctx.fillStyle = "rgba(127,145,102,0.3)";
      rrect(ctx, lx, rail - 4, Math.max(9, rowW * v), 8, 4);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(lx + rowW * v, rail, 11, 0, TAU);
      ctx.fillStyle = "#fdf5e4";
      ctx.fill();
      ctx.strokeStyle = "rgba(60,40,30,0.5)";
      ctx.lineWidth = 2;
      ctx.stroke();
      // the band around the rail is the target: 44px of thumb, not 8px of line
      this.settingRows.push({ x: lx, y: rail - 22, w: rowW, h: 44, key: b.key, kind: "slider" });
      ty += rowH;
    }

    const switches: Array<{ key: "motion" | "haptics"; label: string; on: boolean }> = [
      { key: "motion", label: "Reduced motion", on: this.reduceMotion },
    ];
    if (this.hapticsSupported()) switches.push({ key: "haptics", label: "Haptics", on: this.haptics });
    for (const o of switches) {
      ctx.fillStyle = o.on ? "rgba(127,145,102,0.22)" : "rgba(42,26,20,0.07)";
      rrect(ctx, lx, ty, rowW, 44, 22);
      ctx.fill();
      ctx.strokeStyle = o.on ? "rgba(90,110,70,0.7)" : "rgba(42,26,20,0.22)";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      text(ctx, o.label, lx + 18, ty + 22, hs, "#3a2318", { weight: 700 });
      ctx.fillStyle = o.on ? "#7f9166" : "rgba(60,40,30,0.3)";
      rrect(ctx, lx + rowW - 62, ty + 11, 48, 22, 11);
      ctx.fill();
      ctx.fillStyle = "#fdf5e4";
      ctx.beginPath();
      ctx.arc(lx + rowW - (o.on ? 25 : 51), ty + 22, 8.5, 0, TAU);
      ctx.fill();
      this.settingRows.push({ x: lx, y: ty, w: rowW, h: togH, key: o.key, kind: "toggle" });
      ty += togH;
    }

    text(ctx, "tap anywhere to close", w / 2, py + ph - 20, hs, "rgba(90,60,40,0.65)", {
      align: "center",
      weight: 600,
    });
    ctx.restore();
  }

  /** The sheet owns its own taps: a fader, a switch, or the way out. */
  private settingsPointerDown(x: number, y: number) {
    for (const r of this.settingRows) {
      if (x < r.x - 6 || x > r.x + r.w + 6 || y < r.y || y > r.y + r.h) continue;
      if (r.kind === "slider") {
        this.sliderDrag = r.key as FaderKey;
        this.setSlider(r, x);
      } else if (r.key === "motion") {
        this.setMotion(!this.reduceMotion);
      } else {
        this.setHaptics(!this.haptics);
      }
      this.audio.click();
      return;
    }
    this.settingsOpen = false;
    this.audio.click();
  }

  /** Tap or drag a fader: five-percent steps, previewed now, kept on release. */
  private setSlider(r: { x: number; w: number; key: FaderKey | "haptics" | "motion" }, x: number) {
    const v = Math.round(clamp((x - r.x) / Math.max(1, r.w), 0, 1) * 20) / 20;
    this.audio.setVol(r.key as FaderKey, v, false);
  }

  private drawHelpOverlay() {
    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;
    ctx.save();
    ctx.fillStyle = "rgba(20,13,9,0.78)";
    ctx.fillRect(0, 0, w, h);
    const pw = Math.min(w - 28 - this.inset.left - this.inset.right, 460);
    const px = w / 2 - pw / 2;
    const py = Math.max(20 + this.inset.top, h * 0.06);
    // the card no longer carries the switches, so it stops at the copy instead
    // of stretching to the bottom of a tall phone
    const ph = clamp(h - 40 - this.inset.top - this.inset.bottom, 420, 700);
    ctx.fillStyle = "rgba(247,233,207,0.97)";
    rrect(ctx, px, py, pw, ph, 22);
    ctx.fill();
    ctx.strokeStyle = "rgba(196,105,74,0.6)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // The card carries 17px copy, so its height is measured rather than
    // assumed: on a short phone the leading tightens, and the flavour line is
    // the first thing to go.
    const hs = TYPE.ui * this.hud;
    text(ctx, "HOW TO PLAY", w / 2, py + 30, hs * 1.15, "#7a3f2b", { align: "center", weight: 700 });
    const lx = px + 22;
    const textW = pw - 44;
    type Block = { head: boolean; text: string; color: string; weight: number };
    const blocks: Block[] = [
      { head: false, text: "Move: drag the left side of the screen (or WASD / arrows).", color: "#3a2318", weight: 600 },
      { head: false, text: "CALL: pspsps for cats. In the barnyard it sends Belma to herd the flock.", color: "#3a2318", weight: 600 },
      { head: false, text: "DO: take, pet, feed, talk, shoo. The button says what Kari will do.", color: "#3a2318", weight: 600 },
      { head: false, text: "PAUSE: the button beside the ribbon, or Esc. The clock and the score stop.", color: "#3a2318", weight: 600 },
      { head: true, text: "THE CREW", color: "#a04f35", weight: 700 },
      { head: false, text: "Garfield — orange. Only moves for lasagna (porch table).", color: "#4a3020", weight: 500 },
      { head: false, text: "Frank — Persian. Wants exactly three pets on the porch bench.", color: "#4a3020", weight: 500 },
      { head: false, text: "Pheoby — Himalayan. Lure her with the feather wand from the hay bale.", color: "#4a3020", weight: 500 },
      { head: false, text: "Charles & Max — tabby-and-white brothers. Call when both are near.", color: "#4a3020", weight: 500 },
      { head: false, text: "Ella — gray. Walk slowly; running scares her off.", color: "#4a3020", weight: 500 },
      { head: false, text: "Pree Pree — tiny brown mackerel tabby with white toes. Stand still by the reeds.", color: "#4a3020", weight: 500 },
      { head: false, text: "Eight hens and Rambo the rooster — herd them through the coop gate.", color: "#4a3020", weight: 500 },
      { head: false, text: "NO FAILING — the party is at six, with or without the crew. Faster is just braver.", color: "#7a3f2b", weight: 600 },
    ];
    let rows = blocks.map((b) => wrapText(ctx, b.text, textW, hs, b.weight));
    const startY = py + 58;
    const reserved = 92; // the close line and its margin
    const heightOf = () => rows.reduce((n, r) => n + r.length * leading + 3, 0);
    let leading = hs + 6;
    if (startY + heightOf() > py + ph - reserved) {
      leading = hs + 1;
      if (startY + heightOf() > py + ph - reserved) {
        blocks.pop();
        rows = rows.slice(0, blocks.length);
      }
    }
    let ly = startY;
    blocks.forEach((b, i) => {
      if (b.head) ly += 6;
      for (const ln of rows[i]) {
        text(ctx, ln, lx, ly, hs, b.color, { weight: b.weight });
        ly += leading;
      }
      ly += 3;
    });

    text(ctx, "tap anywhere to close", w / 2, py + ph - 22, hs, "rgba(90,60,40,0.65)", {
      align: "center",
      weight: 600,
    });
    ctx.restore();
  }

  /* ------------------------------------------------------------------ */
  /* Ending                                                              */
  /* ------------------------------------------------------------------ */

  private startEnd() {
    if (this.mode === "end") return;
    this.mode = "end";
    this.endT = 0;
    this.dialog = null;
    this.finishClock = this.clock;
    this.finishElapsed = this.elapsed;
    const secs = Math.round(this.elapsed);
    if (!this.best || secs < this.best) {
      this.best = secs;
      try {
        localStorage.setItem("foc_best", String(secs));
      } catch {
        /* ignore */
      }
    }
    this.audio.fanfare();
    // the tail rings out first, then the tune comes back alone and slower
    this.audio.reprise(1.9);
    this.fireworkT = 0;
    for (let i = 0; i < 50; i++) this.addConfetti(this.w / 2, this.h * 0.25, 1, true);
  }

  private drawEndScreen() {
    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;
    const t = this.endT;
    const s = clamp(Math.min(w / 430, h / 820), 0.7, 1.45);
    const cx = w / 2;
    const iy = this.inset.top;

    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#1c1730");
    sky.addColorStop(0.3, "#3d2743");
    sky.addColorStop(0.52, "#7c4350");
    sky.addColorStop(0.7, "#c1715a");
    sky.addColorStop(0.84, "#d9a06b");
    sky.addColorStop(1, "#8f6a45");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // stars
    for (let i = 0; i < 46; i++) {
      const sx = ((i * 137.5) % w) + Math.sin(t * 0.3 + i) * 2;
      const sy = (i * 53) % (h * 0.42);
      const tw = 0.35 + 0.45 * Math.abs(Math.sin(t * 1.2 + i));
      ctx.globalAlpha = tw;
      ctx.fillStyle = "#fff4dc";
      ctx.beginPath();
      ctx.arc(sx, sy, i % 7 === 0 ? 1.6 : 1, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // moon, low over the hill
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const mg = ctx.createRadialGradient(w * 0.85, h * 0.48, 0, w * 0.85, h * 0.48, h * 0.24);
    mg.addColorStop(0, "rgba(255,235,200,0.3)");
    mg.addColorStop(1, "rgba(255,220,170,0)");
    ctx.fillStyle = mg;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
    ctx.fillStyle = "#f8ecd2";
    ctx.beginPath();
    ctx.arc(w * 0.85, h * 0.48, 20 * s, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "rgba(210,190,160,0.35)";
    ctx.beginPath();
    ctx.arc(w * 0.855, h * 0.475, 5.4 * s, 0, TAU);
    ctx.arc(w * 0.842, h * 0.49, 3 * s, 0, TAU);
    ctx.fill();

    // hills
    for (const [hy, col] of [
      [0.62, "#5b3f4a"],
      [0.7, "#43313a"],
      [0.8, "#2f262c"],
    ] as Array<[number, string]>) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(-20, h * hy + 40);
      ctx.quadraticCurveTo(w * 0.28, h * hy - 34, w * 0.56, h * hy + 8);
      ctx.quadraticCurveTo(w * 0.8, h * hy + 42, w + 20, h * hy - 4);
      ctx.lineTo(w + 20, h + 20);
      ctx.lineTo(-20, h + 20);
      ctx.closePath();
      ctx.fill();
    }

    // warm porch silhouette with lit windows
    const houseX = w * 0.1;
    const houseY = h * 0.69;
    ctx.fillStyle = "#241d21";
    ctx.fillRect(houseX - 54 * s, houseY - 52 * s, 120 * s, 74 * s);
    ctx.beginPath();
    ctx.moveTo(houseX - 68 * s, houseY - 50 * s);
    ctx.lineTo(houseX + 6 * s, houseY - 92 * s);
    ctx.lineTo(houseX + 82 * s, houseY - 50 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(255,205,130,0.9)";
    ctx.fillRect(houseX - 34 * s, houseY - 34 * s, 18 * s, 18 * s);
    ctx.fillRect(houseX + 18 * s, houseY - 34 * s, 18 * s, 18 * s);
    ctx.fillStyle = "rgba(255,200,120,0.18)";
    ctx.fillRect(houseX - 40 * s, houseY - 40 * s, 90 * s, 32 * s);

    // bunting and fence
    ctx.strokeStyle = "rgba(240,220,190,0.25)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.53);
    ctx.quadraticCurveTo(w * 0.5, h * 0.6, w, h * 0.53);
    ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const p = i / 11;
      const bx = p * w;
      const by = h * 0.53 + Math.sin(p * Math.PI) * h * 0.07;
      ctx.fillStyle = ["#c4694a", "#e8c46b", "#8fa387", "#d9a0b4"][i % 4];
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.moveTo(bx - 5, by);
      ctx.lineTo(bx + 5, by);
      ctx.lineTo(bx, by + 10);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // the photo
    const feet = h * 0.845 - this.inset.bottom * 0.6;
    this.drawPartyPhoto(ctx, cx, feet, s, t);

    // ---- the card: an album page, measured, on the album's type scale ---
    const sc = this.hud;
    const rowH = TYPE.ui * sc * 1.5;
    const padY = 16 * sc;
    const cardW = Math.min(w - 24, 430);
    const cardX = cx - cardW / 2;
    const mins = Math.floor(this.finishElapsed / 60);
    const secs = Math.floor(this.finishElapsed % 60);
    const round = `${mins}:${secs.toString().padStart(2, "0")}`;
    const markSize = clamp(w * 0.13, 34, 62);
    const rows: Array<{ str: string; color: string; weight: number }> = [
      {
        str: `Gathered by ${this.clockLabelAt(this.finishClock)}  ·  ${round} round`,
        color: rgba(TOK.ink, 0.8),
        weight: 600,
      },
      { str: `7 cats  ·  9 birds  ·  Belma  ·  ${this.pets} pets given`, color: rgba(TOK.ink, 0.62), weight: 600 },
    ];
    const wish = this.wishLine();
    if (wish) {
      for (const ln of wrapText(ctx, `The wish · ${wish}`, cardW - 34 * sc, TYPE.ui * sc, 600)) {
        rows.push({ str: ln, color: "#7a3f2b", weight: 700 });
      }
    }
    if (this.best > 0) {
      rows.push({
        str: `Best round: ${Math.floor(this.best / 60)}:${(this.best % 60).toString().padStart(2, "0")}`,
        color: "#8a6414",
        weight: 700,
      });
    }
    rows.push({ str: "November 2 · Maplewood Cottage", color: rgba(TOK.ink, 0.5), weight: 600 });
    const cardH = padY * 2 + rowH + markSize * 1.05 + 8 * sc + rows.length * rowH;
    const cardY = 12 + iy;
    ctx.save();
    ctx.fillStyle = "rgba(18,11,8,0.36)";
    rrect(ctx, cardX + 2 * sc, cardY + 3 * sc, cardW, cardH, 22 * sc);
    ctx.fill();
    ctx.fillStyle = rgba(TOK.parchment, 0.98);
    rrect(ctx, cardX, cardY, cardW, cardH, 22 * sc);
    ctx.fill();
    ctx.strokeStyle = rgba(TOK.hearth, 0.5);
    ctx.lineWidth = 1.6 * sc;
    ctx.stroke();
    text(ctx, "HAPPY 41st BIRTHDAY", cx, cardY + padY + rowH * 0.5, TYPE.ui * sc, TOK.hearthDark, {
      align: "center",
      weight: 700,
    });
    wordmark(ctx, cx, cardY + padY + rowH + markSize * 0.78, "KARI!", "", markSize);
    let ry = cardY + padY + rowH + markSize * 1.05 + 8 * sc + rowH * 0.5;
    for (const r of rows) {
      text(ctx, r.str, cx, ry, TYPE.ui * sc, r.color, { align: "center", weight: r.weight });
      ry += rowH;
    }
    ctx.restore();

    // the whole crew, each one named — when there is room for it above the
    // photo. On a short window the card and the photo matter more.
    const spreadY = cardY + cardH + 14 * sc;
    const spreadH = spreadHeight(cardW, sc, this.crewCards().length);
    if (spreadY + spreadH <= feet - 150 * s) {
      drawSpread(ctx, {
        x: cx,
        y: spreadY,
        w: cardW,
        scale: sc,
        crew: this.crewCards(),
        flock: this.flockCards(),
        alpha: clamp((t - 0.5) / 0.7, 0, 1),
      });
    }

    // the end screen's one action
    const eb = this.endBtnRect();
    drawChip(ctx, {
      x: eb.x,
      y: eb.y,
      w: eb.w,
      h: eb.h,
      label: "Play again",
      scale: sc,
      tone: "hearth",
      alpha: clamp((t - 0.9) / 0.5, 0, 1),
    });
    this.drawScreenParticles(ctx);
  }

  private clockLabelAt(total: number) {
    const h24 = Math.floor(total / 60);
    const mm = Math.floor(total % 60);
    const h12 = h24 > 12 ? h24 - 12 : h24;
    return `${h12}:${mm.toString().padStart(2, "0")} ${h24 >= 12 ? "PM" : "AM"}`;
  }

  private drawPartyPhoto(ctx: CanvasRenderingContext2D, cx: number, feet: number, s: number, t: number) {
    // hens perched on the rail behind everyone
    ctx.strokeStyle = "rgba(240,220,190,0.28)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 205 * s, feet - 26 * s);
    ctx.lineTo(cx + 205 * s, feet - 26 * s);
    ctx.stroke();
    ctx.strokeStyle = "rgba(240,220,190,0.16)";
    ctx.beginPath();
    ctx.moveTo(cx - 205 * s, feet - 10 * s);
    ctx.lineTo(cx + 205 * s, feet - 10 * s);
    ctx.stroke();
    for (let i = 0; i < 9; i++) {
      drawChicken(ctx, {
        x: cx + (i - 4) * 39 * s,
        y: feet - 30 * s,
        t: t + i,
        color: CHICKEN_COLORS[i],
        phase: t * 2.4 + i,
        facing: i % 2 ? "left" : "right",
        walking: false,
        fleeing: false,
        pecking: i % 3 === 0,
        scale: 0.8 * s,
      });
    }

    // cats in front
    const spots = [-3, -2, -1, 0, 1, 2, 3];
    this.cats.forEach((cat, i) => {
      drawCat(ctx, {
        x: cx + spots[i] * 36 * s,
        y: feet + 30 * s,
        t: t + i * 0.4,
        kind: cat.kind,
        name: cat.name,
        facing: spots[i] < 0 ? "right" : "left",
        sitting: true,
        scale: (cat.key === "pree" ? 0.72 : 1.05) * s,
        blink: Math.sin(t * 1.3 + i * 2) > 0.97,
        mood: "happy",
      });
    });

    // Kari with the cake, Eric beside her
    const cs = 1.85 * s;
    drawKari(ctx, {
      x: cx - 40 * s,
      y: feet,
      facing: "down",
      phase: 0,
      moving: false,
      t,
      scale: cs,
      happy: true,
    });
    drawEric(ctx, { x: cx + 48 * s, y: feet + 2 * s, t, facing: "down", apron: true, scale: cs * 1.02 });
    drawDog(ctx, {
      x: cx - 138 * s,
      y: feet + 18 * s,
      t,
      facing: "right",
      sitting: true,
      scale: 1.4 * s,
      partyHat: true,
      panting: true,
    });
    cake(ctx, cx - 42 * s, feet - 82 * s, 0.62 * s, t, 0, 41);
    // smoke wisps from the candles
    for (let i = 0; i < 5; i++) {
      const p = (t * 0.5 + i * 0.2) % 1;
      ctx.globalAlpha = (1 - p) * 0.25;
      ctx.fillStyle = "#fff4dc";
      ctx.beginPath();
      ctx.arc(cx - 42 * s + Math.sin(p * 4 + i) * 7 * s, feet - 110 * s - p * 26 * s, 2 + p * 4, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /* ------------------------------------------------------------------ */
  /* Finale                                                              */
  /* ------------------------------------------------------------------ */

  private updateFinale(dt: number) {
    const f = this.finale;
    f.t += dt;
    if (f.lean > 0) f.lean = Math.max(0, f.lean - dt / 0.5);
    if (f.tick > 0) f.tick = Math.max(0, f.tick - dt / 0.28);
    if (f.pressT > 0) {
      f.pressT = Math.max(0, f.pressT - dt);
      if (f.pressT === 0) f.press = -1;
    }
    if (f.phase === "blow") {
      // hold to fill up with air, let go to spend it
      if (f.holding && f.breath < 1) f.breath = Math.min(1, f.breath + dt / BREATH_TIME);
      // the puff is still going: one candle at a time, and the numeral ticks
      if (f.queue > 0) {
        f.extT += dt * EXTINGUISH_RATE;
        while (f.extT >= 1 && f.queue > 0) {
          f.extT -= 1;
          f.queue -= 1;
          this.extinguishOne();
        }
      }
    } else if (f.phase === "wish") {
      f.chooseT += dt;
    } else if (f.phase === "cheer") {
      f.cheerT += dt;
      // the chip is the way on; this is only so a round can never stall
      if (f.cheerT > 6.5) this.startEnd();
    }
  }

  /**
   * One candle out. The smoke curls where it stood, the numeral ticks down, and
   * the last one is the loudest: the fireworks go up now, before the wish.
   */
  private extinguishOne() {
    const f = this.finale;
    if (f.candles <= 0) return;
    f.candles -= 1;
    f.tick = this.reduceMotion ? 0 : 1;
    this.audio.click();
    const st = this.finaleStage();
    const cakeY = st.tableY - 62 * st.s;
    this.pushSpark({
      x: st.cx + (Math.random() - 0.5) * 44 * st.s,
      y: cakeY,
      vx: (Math.random() - 0.5) * 9,
      vy: -20 - Math.random() * 14,
      life: 1.3,
      max: 2.2,
      size: 2.4 + Math.random() * 2.4,
      color: "rgba(232,224,210,0.42)",
      kind: "dot",
      rot: 0,
      vr: 0,
      grav: -6,
      drag: 0.5,
    });
    if (f.candles === 0) {
      f.phase = "wish";
      f.chooseT = 0;
      this.audio.firework();
      this.buzz([16, 26, 16, 26, 34]);
      for (let i = 0; i < 70; i++) this.addConfetti(this.w / 2, this.h * 0.18, 1, true);
      for (let i = 0; i < 6; i++) this.launchFirework();
      this.notify("Forty-one candles, all at once. Now pick a wish.", "milestone");
    }
  }

  private finalePointerDown(x: number, y: number) {
    const f = this.finale;
    if (f.phase === "blow") {
      // the finger on the button is the breath: hold it, then let go
      if (this.hit(x, y, this.blowBtn())) {
        f.holding = true;
        this.audio.breathIn();
      }
      return;
    }
    if (f.phase === "wish") {
      // the cards are still arriving for a third of a second, and the thumb
      // that just finished the last puff is sitting where they land
      if (f.chooseT < 0.35) return;
      const cards = this.wishCards();
      for (let i = 0; i < cards.length; i++) {
        if (this.hitRect(x, y, cards[i].rect, 6 * this.hud)) {
          f.press = i;
          f.pressT = 0.16;
          this.pickWish(cards[i].key);
          return;
        }
      }
      return;
    }
    if (f.phase === "cheer" && this.hitRect(x, y, this.endChipRect(), 8 * this.hud)) this.startEnd();
  }

  /** One tap, one keepsake: stored, printed on the album page, on the end card. */
  private pickWish(key: WishKey) {
    const w = WISHES.find((x) => x.key === key);
    if (!w) return;
    this.wish = key;
    try {
      localStorage.setItem("foc_wish", key);
    } catch {
      /* private mode */
    }
    const f = this.finale;
    f.phase = "cheer";
    f.cheerT = 0;
    f.press = -1;
    f.pressT = 0;
    this.audio.fanfare();
    this.buzz([16, 26, 16, 26, 38]);
    for (let i = 0; i < 60; i++) this.addConfetti(this.w / 2, this.h * 0.16, 1, true);
    for (let i = 0; i < 3; i++) this.launchFirework();
    this.notify(`Wish made: ${w.line.toLowerCase()}.`, "milestone");
  }

  /**
   * The puff. The longer the breath was held, the more candles it takes, and
   * they go out one at a time from `updateFinale` rather than all at once.
   */
  private blowPuff(strength = 0.9) {
    const f = this.finale;
    if (f.phase !== "blow") return;
    const take = Math.min(f.candles, clamp(2 + Math.round(clamp(strength, 0, 1) * 7), 2, 9));
    if (take <= 0) return;
    f.queue += take;
    f.extT = 0;
    f.lean = 1;
    this.audio.blow();
    this.kari.waveT = 0;
    if (!this.reduceMotion) this.shake = 0.18;
    const st = this.finaleStage();
    const hx = st.cx - 118 * st.s + 12 * st.s;
    const hy = st.feet - 74 * 2.1 * st.s;
    const cakeY = st.tableY - 58 * st.s;
    const ang = Math.atan2(cakeY - hy, st.cx - hx);
    for (let i = 0; i < 14; i++) {
      const spread = ang + (Math.random() - 0.5) * 0.5;
      const sp = 110 + Math.random() * 150;
      this.pushSpark({
        x: hx + (Math.random() - 0.5) * 8,
        y: hy + (Math.random() - 0.5) * 10,
        vx: Math.cos(spread) * sp,
        vy: Math.sin(spread) * sp,
        life: 0.55 + Math.random() * 0.4,
        max: 0.95,
        size: 2 + Math.random() * 5,
        color: "rgba(246,241,228,0.5)",
        kind: "dot",
        rot: 0,
        vr: 0,
        grav: -6,
        drag: 1.6,
      });
    }
  }

  /**
   * The three wishes, laid on the floor in front of the cake: measured from
   * their own lines, with the little mark dropped when the window is too short
   * to keep it.
   */
  private wishCards(): WishCard[] {
    const s = this.hud;
    const pad = 14 * s;
    const gap = 10 * s;
    const avail = Math.max(200 * s, this.w - pad * 2 - this.inset.left - this.inset.right);
    const cw = (avail - gap * 2) / 3;
    const textW = cw - 22 * s;
    const lines = WISHES.map((w) => wrapText(this.ctx, w.line, textW, TYPE.ui * s, 600));
    const linesN = Math.max(1, ...lines.map((l) => l.length));
    const st = this.finaleStage();
    const bottom = this.h - 20 * s - this.inset.bottom;
    // the floor band is the room they get; a shorter window gives up the mark
    const room = bottom - st.henFeet - 12 * st.s;
    // both tiers clear the 44px tap target: the mark is what gets dropped
    const tiers = [
      { padY: 12 * s, glyphH: 30 * s },
      { padY: 12 * s, glyphH: 0 },
    ];
    let tier = tiers[0];
    if (tier.padY * 2 + tier.glyphH + linesN * WL_LINE * s > room) tier = tiers[1];
    const h = tier.padY * 2 + tier.glyphH + linesN * WL_LINE * s;
    const x0 = pad + this.inset.left;
    return WISHES.map((w, i) => ({
      key: w.key,
      glyph: w.glyph,
      lines: lines[i],
      glyphH: tier.glyphH,
      rect: { x: x0 + i * (cw + gap), y: bottom - h, w: cw, h },
    }));
  }

  /** The finale's one action once the wish is made. */
  private endChipRect(): HudRect {
    const s = this.hud;
    const w = Math.max(168 * s, chipWidth(this.ctx, "See the photo", s));
    const h = 54 * s;
    return { x: this.w / 2 - w / 2, y: this.h - 22 * s - this.inset.bottom - h, w, h };
  }

  /** The candle count: a Fraunces numeral, and the only number on this screen. */
  private candleCounter() {
    const s = this.hud;
    const num = String(this.finale.candles);
    const nw = textWidth(this.ctx, num, TYPE.display * s, 700, "Fraunces, Georgia, serif");
    const lw = textWidth(this.ctx, "candles", TYPE.ui * s, 600);
    const pad = 16 * s;
    const w = pad + 18 * s + 8 * s + nw + 10 * s + lw + pad;
    return { x: this.w / 2 - w / 2, y: 12 * s + this.inset.top, w, h: 56 * s, num, nw };
  }

  private drawCandleCounter(ctx: CanvasRenderingContext2D) {
    const f = this.finale;
    const s = this.hud;
    const c = this.candleCounter();
    const pop = this.reduceMotion ? 0 : f.tick;
    const mid = c.y + c.h / 2;
    ctx.save();
    ctx.fillStyle = "rgba(18,11,8,0.3)";
    rrect(ctx, c.x + 1.5 * s, c.y + 2.5 * s, c.w, c.h, c.h / 2);
    ctx.fill();
    ctx.fillStyle = TOK.panel;
    rrect(ctx, c.x, c.y, c.w, c.h, c.h / 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(247,233,207,0.24)";
    ctx.lineWidth = 1.4 * s;
    ctx.stroke();
    flame(ctx, c.x + 16 * s + 9 * s, mid + 7 * s, 13 * s + Math.sin(this.time * 6) * 1.5 * s, this.time, 3);
    const numX = c.x + 16 * s + 18 * s + 8 * s;
    ctx.save();
    ctx.translate(numX + c.nw / 2, mid);
    const k = 1 + pop * 0.16;
    ctx.scale(k, k);
    text(ctx, c.num, -c.nw / 2, 1 * s, TYPE.display * s, pop > 0.45 ? "#fff3d6" : TOK.beeswax, {
      weight: 700,
      font: "Fraunces, Georgia, serif",
    });
    ctx.restore();
    text(ctx, "candles", numX + c.nw + 10 * s, mid + 1 * s, TYPE.ui * s, rgba(TOK.parchment, 0.7), {
      weight: 600,
    });
    ctx.restore();
  }

  /** The wish cards themselves, arriving one after the next. */
  private drawWishCards(ctx: CanvasRenderingContext2D) {
    const f = this.finale;
    const s = this.hud;
    const cards = this.wishCards();
    if (!cards.length) return;
    const cap = this.reduceMotion ? 1 : clamp((f.chooseT - 0.2) / 0.4, 0, 1);
    if (cap > 0.01) {
      text(ctx, "Pick a wish", this.w / 2, cards[0].rect.y - 18 * s, TYPE.ui * s, "rgba(255,240,214,0.95)", {
        align: "center",
        weight: 700,
        stroke: "rgba(50,30,20,0.6)",
        strokeWidth: 4,
        alpha: cap,
      });
    }
    cards.forEach((c, i) => {
      const p = this.reduceMotion ? 1 : clamp((f.chooseT - i * 0.08) / 0.34, 0, 1);
      if (p <= 0.01) return;
      const ease = p * p * (3 - 2 * p);
      const pressed = f.press === i && f.pressT > 0 ? clamp(f.pressT / 0.16, 0, 1) : 0;
      const ccx = c.rect.x + c.rect.w / 2;
      const ccy = c.rect.y + c.rect.h / 2;
      ctx.save();
      ctx.globalAlpha = ease;
      ctx.translate(ccx, ccy + (1 - ease) * 12 * s);
      const k = 1 - pressed * 0.05 + (1 - ease) * 0.03;
      ctx.scale(k, k);
      ctx.translate(-ccx, -ccy);
      ctx.fillStyle = "rgba(18,11,8,0.34)";
      rrect(ctx, c.rect.x + 2 * s, c.rect.y + 3 * s, c.rect.w, c.rect.h, 16 * s);
      ctx.fill();
      ctx.fillStyle = rgba(TOK.parchment, 0.98);
      rrect(ctx, c.rect.x, c.rect.y, c.rect.w, c.rect.h, 16 * s);
      ctx.fill();
      ctx.strokeStyle = rgba(TOK.hearth, 0.55);
      ctx.lineWidth = 1.6 * s;
      ctx.stroke();
      const innerH = c.glyphH + c.lines.length * WL_LINE * s;
      const top = c.rect.y + (c.rect.h - innerH) / 2;
      if (c.glyphH > 0) this.drawWishGlyph(ctx, c.glyph, ccx, top + 11 * s, s);
      c.lines.forEach((ln, j) =>
        text(ctx, ln, ccx, top + c.glyphH + WL_LINE * s * (j + 0.5), TYPE.ui * s, TOK.ink, {
          align: "center",
          weight: 600,
        }),
      );
      ctx.restore();
    });
  }

  /** Small marks, so the three wishes are told apart at a glance. */
  private drawWishGlyph(ctx: CanvasRenderingContext2D, glyph: WishCard["glyph"], x: number, y: number, s: number) {
    ctx.save();
    ctx.strokeStyle = TOK.hearthDark;
    ctx.lineCap = "round";
    ctx.lineWidth = 2 * s;
    if (glyph === "candle") {
      flame(ctx, x, y + 9 * s, 15 * s + Math.sin(this.time * 5) * 1.2 * s, this.time, 5);
      ctx.fillStyle = "#e9d6b8";
      rrect(ctx, x - 2 * s, y + 9 * s, 4 * s, 8 * s, 1.6 * s);
      ctx.fill();
    } else if (glyph === "gate") {
      ctx.beginPath();
      ctx.moveTo(x - 11 * s, y + 10 * s);
      ctx.lineTo(x - 11 * s, y - 6 * s);
      ctx.moveTo(x + 11 * s, y + 10 * s);
      ctx.lineTo(x + 11 * s, y - 6 * s);
      ctx.moveTo(x - 11 * s, y - 4 * s);
      ctx.lineTo(x + 11 * s, y - 4 * s);
      ctx.moveTo(x - 11 * s, y + 4 * s);
      ctx.lineTo(x + 11 * s, y + 4 * s);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(x - 12 * s, y + 8 * s);
      ctx.lineTo(x - 12 * s, y - 5 * s);
      ctx.lineTo(x - 5 * s, y - 5 * s);
      ctx.lineTo(x - 1 * s, y - 9 * s);
      ctx.lineTo(x + 5 * s, y - 9 * s);
      ctx.lineTo(x + 9 * s, y - 5 * s);
      ctx.lineTo(x + 12 * s, y - 5 * s);
      ctx.lineTo(x + 12 * s, y + 8 * s);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y + 1 * s, 4.6 * s, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }

  private finaleStage() {
    const s = clamp(Math.min(this.w / 430, this.h / 820), 0.72, 1.55);
    return {
      s,
      cx: this.w / 2,
      feet: this.h * 0.62,
      catFeet: this.h * 0.725,
      henFeet: this.h * 0.79,
      tableY: this.h * 0.548,
    };
  }

  private drawFinaleBackdrop(ctx: CanvasRenderingContext2D, s: number) {
    const w = this.w;
    const h = this.h;
    const floorY = h * 0.56;
    const wall = ctx.createLinearGradient(0, 0, 0, floorY);
    wall.addColorStop(0, "#efdcb8");
    wall.addColorStop(1, "#dcb98c");
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, w, floorY);

    ctx.strokeStyle = "rgba(120,86,54,0.15)";
    ctx.lineWidth = 1.2;
    for (let y = h * 0.06; y < floorY; y += 26) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // window with the last of the evening light
    const wx = w / 2;
    const wy = h * 0.3;
    const ww = Math.min(w * 0.5, 210 * s);
    const wh = Math.min(h * 0.22, 180 * s);
    ctx.fillStyle = "#f8f0dc";
    rrect(ctx, wx - ww / 2 - 9 * s, wy - wh / 2 - 9 * s, ww + 18 * s, wh + 18 * s, 6);
    ctx.fill();
    const glow = ctx.createLinearGradient(0, wy - wh / 2, 0, wy + wh / 2);
    glow.addColorStop(0, "#ffe4a6");
    glow.addColorStop(1, "#e5a05a");
    ctx.fillStyle = glow;
    ctx.fillRect(wx - ww / 2, wy - wh / 2, ww, wh);
    ctx.fillStyle = "rgba(150,90,70,0.22)";
    ctx.beginPath();
    ctx.moveTo(wx - ww / 2, wy + wh / 2);
    ctx.quadraticCurveTo(wx - ww * 0.15, wy + wh * 0.1, wx + ww * 0.1, wy + wh * 0.42);
    ctx.quadraticCurveTo(wx + ww * 0.3, wy + wh * 0.15, wx + ww / 2, wy + wh / 2);
    ctx.lineTo(wx + ww / 2, wy + wh / 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#f8f0dc";
    ctx.lineWidth = 9 * s;
    ctx.beginPath();
    ctx.moveTo(wx, wy - wh / 2);
    ctx.lineTo(wx, wy + wh / 2);
    ctx.moveTo(wx - ww / 2, wy);
    ctx.lineTo(wx + ww / 2, wy);
    ctx.stroke();
    // curtains
    ctx.strokeStyle = "rgba(196,105,74,0.65)";
    ctx.lineWidth = 13 * s;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(wx - ww / 2 - 4 * s, wy - wh / 2);
    ctx.quadraticCurveTo(wx - ww * 0.62, wy, wx - ww / 2 - 2 * s, wy + wh / 2);
    ctx.moveTo(wx + ww / 2 + 4 * s, wy - wh / 2);
    ctx.quadraticCurveTo(wx + ww * 0.62, wy, wx + ww / 2 + 2 * s, wy + wh / 2);
    ctx.stroke();

    // bunting
    ctx.strokeStyle = "rgba(110,80,54,0.6)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-10, h * 0.12);
    ctx.quadraticCurveTo(w / 2, h * 0.19, w + 10, h * 0.12);
    ctx.stroke();
    const pennants = 14;
    for (let i = 0; i < pennants; i++) {
      const p = i / (pennants - 1);
      const bx = -10 + p * (w + 20);
      const by = h * 0.12 + Math.sin(p * Math.PI) * h * 0.07;
      ctx.fillStyle = ["#c4694a", "#e8c46b", "#8fa387", "#d9a0b4"][i % 4];
      ctx.beginPath();
      ctx.moveTo(bx - 7 * s, by);
      ctx.lineTo(bx + 7 * s, by);
      ctx.lineTo(bx, by + 16 * s);
      ctx.closePath();
      ctx.fill();
    }
    // string lights
    for (let i = 0; i < 10; i++) {
      const lx = w * (0.06 + i * 0.098);
      const ly = h * 0.07 + Math.sin(i * 1.7) * 6 * s;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const gl = ctx.createRadialGradient(lx, ly, 0, lx, ly, 18 * s);
      gl.addColorStop(0, "rgba(255,216,150,0.45)");
      gl.addColorStop(1, "rgba(255,190,110,0)");
      ctx.fillStyle = gl;
      ctx.fillRect(lx - 18 * s, ly - 18 * s, 36 * s, 36 * s);
      ctx.restore();
      ctx.fillStyle = "rgba(255,228,170,0.95)";
      ell(ctx, lx, ly, 3.2 * s, 4.4 * s);
      ctx.fill();
    }

    // door on the left
    const dx = w * 0.13;
    const dw = 96 * s;
    const dh = 200 * s;
    ctx.fillStyle = "#f8f0dc";
    rrect(ctx, dx - dw / 2 - 6 * s, floorY - dh - 6 * s, dw + 12 * s, dh + 6 * s, 4);
    ctx.fill();
    ctx.fillStyle = "#7d4f37";
    rrect(ctx, dx - dw / 2, floorY - dh, dw, dh, 4);
    ctx.fill();
    ctx.strokeStyle = "rgba(50,30,20,0.28)";
    ctx.lineWidth = 1.6;
    for (const off of [-dw * 0.18, dw * 0.18]) {
      rrect(ctx, dx + off - dw * 0.14, floorY - dh + 22 * s, dw * 0.28, dh * 0.36, 3);
      ctx.stroke();
    }
    ctx.fillStyle = "#e8c46b";
    ctx.beginPath();
    ctx.arc(dx + dw * 0.3, floorY - dh * 0.5, 3.6 * s, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "#6d8a4e";
    ctx.lineWidth = 7 * s;
    ctx.beginPath();
    ctx.arc(dx, floorY - dh + 46 * s, 13 * s, 0, TAU);
    ctx.stroke();

    // shelf on the right
    const shelfX = w * 0.86;
    ctx.fillStyle = "#8a5a3e";
    rrect(ctx, shelfX - 60 * s, floorY - 132 * s, 120 * s, 9 * s, 3);
    ctx.fill();
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = ["#c9a97a", "#a8b48a", "#d9a0b4"][i];
      rrect(ctx, shelfX - 46 * s + i * 32 * s, floorY - 158 * s, 22 * s, 26 * s, 4);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.3)";
      rrect(ctx, shelfX - 44 * s + i * 32 * s, floorY - 156 * s, 6 * s, 20 * s, 2);
      ctx.fill();
    }
    // framed photo
    ctx.fillStyle = "#6b4a33";
    rrect(ctx, shelfX + 70 * s, floorY - 196 * s, 54 * s, 62 * s, 3);
    ctx.fill();
    ctx.fillStyle = "#d9c6a4";
    ctx.fillRect(shelfX + 75 * s, floorY - 191 * s, 44 * s, 52 * s);
    ctx.fillStyle = "#8fa387";
    ctx.fillRect(shelfX + 75 * s, floorY - 165 * s, 44 * s, 26 * s);
    ctx.fillStyle = "#c4694a";
    ctx.beginPath();
    ctx.arc(shelfX + 97 * s, floorY - 168 * s, 8 * s, Math.PI, TAU);
    ctx.fill();

    // floor
    const floor = ctx.createLinearGradient(0, floorY, 0, h);
    floor.addColorStop(0, "#8a5f43");
    floor.addColorStop(1, "#553a2a");
    ctx.fillStyle = floor;
    ctx.fillRect(0, floorY, w, h - floorY);
    ctx.strokeStyle = "rgba(48,30,20,0.35)";
    ctx.lineWidth = 1.3;
    for (let i = 1; i < 10; i++) {
      const y = floorY + (h - floorY) * Math.pow(i / 10, 1.5);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    for (let i = -5; i <= 5; i++) {
      ctx.beginPath();
      ctx.moveTo(w / 2 + i * 58 * s, floorY);
      ctx.lineTo(w / 2 + i * 165 * s, h);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(30,18,12,0.18)";
    ctx.fillRect(0, floorY, w, 8 * s);
    // rug
    ctx.fillStyle = "rgba(150,72,54,0.45)";
    ell(ctx, w / 2, h * 0.69, 205 * s, 52 * s);
    ctx.fill();
    ctx.strokeStyle = "rgba(247,233,207,0.18)";
    ctx.lineWidth = 2;
    ell(ctx, w / 2, h * 0.69, 186 * s, 44 * s);
    ctx.stroke();
  }

  private drawFinaleScene() {
    const ctx = this.ctx;
    const st = this.finaleStage();
    const s = st.s;
    this.drawFinaleBackdrop(ctx, s);

    // party table
    const tw = 212 * s;
    const th = 54 * s;
    const tx = st.cx - tw / 2;
    const ty = st.tableY;
    ctx.fillStyle = "rgba(35,20,14,0.28)";
    ell(ctx, st.cx, ty + th + 14 * s, tw * 0.56, 12 * s);
    ctx.fill();
    ctx.fillStyle = "#7a4c33";
    rrect(ctx, tx + 16 * s, ty + 10 * s, 11 * s, th + 28 * s, 4);
    ctx.fill();
    rrect(ctx, tx + tw - 27 * s, ty + 10 * s, 11 * s, th + 28 * s, 4);
    ctx.fill();
    ctx.fillStyle = "#e9d6b8";
    rrect(ctx, tx, ty - 14 * s, tw, th + 8 * s, 7);
    ctx.fill();
    ctx.fillStyle = "#a97a4f";
    rrect(ctx, tx + 2 * s, ty + th - 10 * s, tw - 4 * s, 8 * s, 3);
    ctx.fill();
    ctx.fillStyle = "rgba(196,105,74,0.32)";
    for (let i = 0; i < 6; i++) ctx.fillRect(tx + 10 * s + i * 38 * s, ty - 12 * s, 3 * s, th + 2 * s);
    ctx.fillStyle = "rgba(255,255,255,0.3)";
    rrect(ctx, tx + 2 * s, ty - 13 * s, tw - 4 * s, 3 * s, 1.5);
    ctx.fill();
    ctx.strokeStyle = "rgba(140,100,70,0.25)";
    ctx.lineWidth = 1;
    rrect(ctx, tx, ty - 14 * s, tw, th + 8 * s, 7);
    ctx.stroke();

    const cakeY = ty - 22 * s;
    candleHalo(ctx, st.cx, cakeY - 54 * s, this.time);
    // the candle cluster tips away from her while the puff is going out
    cake(ctx, st.cx, cakeY, 1.2 * s, this.time, this.finale.candles, 41, this.finale.lean * 0.26);

    const happy = this.finale.phase === "cheer";
    const kx = st.cx - 118 * s;
    const inhale = this.finale.phase === "blow" ? this.finale.breath : 0;
    // the breath itself, from her mouth across to the cake
    if (this.finale.lean > 0.03) {
      const hx = kx + 12 * s;
      const hy = st.feet - 74 * 2.1 * s;
      const cakeTop = ty - 74 * s;
      ctx.save();
      ctx.globalAlpha = clamp(this.finale.lean, 0, 1) * 0.5;
      ctx.lineCap = "round";
      for (let i = 0; i < 3; i++) {
        const off = (i - 1) * 9 * s;
        ctx.strokeStyle = i === 1 ? "rgba(255,250,232,0.95)" : "rgba(255,244,214,0.7)";
        ctx.lineWidth = (3 - i * 0.6) * s;
        ctx.beginPath();
        ctx.moveTo(hx + 4 * s, hy + off * 0.5);
        ctx.quadraticCurveTo((hx + st.cx) / 2, hy - 22 * s + off, st.cx - 10 * s, cakeTop + off * 0.6);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.save();
    // she fills up with air, tips back a touch, then leans the whole breath out
    ctx.translate(kx, st.feet);
    ctx.rotate(-0.055 * inhale + 0.3 * this.finale.lean);
    const fill = 1 + 0.03 * inhale - 0.015 * this.finale.lean;
    ctx.scale(fill, fill);
    ctx.translate(-kx, -st.feet);
    drawKari(ctx, {
      x: kx,
      y: st.feet,
      facing: "right",
      phase: 0,
      moving: false,
      t: this.time,
      scale: 2.1 * s,
      happy,
      wave: happy,
      blink: false,
    });
    ctx.restore();
    drawEric(ctx, {
      x: st.cx + 124 * s,
      y: st.feet + 6 * s,
      t: this.time,
      facing: "down",
      apron: true,
      wave: happy,
      scale: 2.05 * s,
    });
    drawDog(ctx, {
      x: st.cx - 172 * s,
      y: st.feet + 56 * s,
      t: this.time,
      facing: "right",
      sitting: true,
      scale: 1.7 * s,
      partyHat: true,
      panting: true,
    });

    this.cats.forEach((cat, i) => {
      drawCat(ctx, {
        x: st.cx + (i - 3) * 44 * s,
        y: st.catFeet,
        t: this.time + i * 0.3,
        kind: cat.kind,
        name: cat.name,
        facing: i < 3 ? "right" : "left",
        sitting: true,
        scale: (cat.key === "pree" ? 0.78 : 1.18) * s,
        blink: false,
        mood: "happy",
      });
    });

    this.hens.forEach((hen, i) => {
      drawChicken(ctx, {
        x: st.cx + (i - 4) * 35 * s,
        y: st.henFeet,
        t: this.time + i * 0.4,
        color: hen.color,
        phase: this.time * 2 + i,
        facing: i < 4 ? "right" : "left",
        walking: false,
        fleeing: false,
        pecking: true,
        scale: 1 * s,
      });
    });

    // warm candle light on the faces
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const gl = ctx.createRadialGradient(st.cx, cakeY - 30 * s, 0, st.cx, cakeY - 30 * s, 210 * s);
    gl.addColorStop(0, "rgba(255,196,110,0.07)");
    gl.addColorStop(1, "rgba(255,170,90,0)");
    ctx.fillStyle = gl;
    ctx.fillRect(0, 0, this.w, this.h);
    ctx.restore();

    // vignette
    const vg = ctx.createRadialGradient(this.w / 2, this.h * 0.46, Math.min(this.w, this.h) * 0.36, this.w / 2, this.h * 0.5, Math.max(this.w, this.h) * 0.78);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, "rgba(26,15,10,0.42)");
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, this.w, this.h);

    this.drawScreenParticles(ctx);
    this.drawFinaleUI(ctx);
  }

  private drawFinaleUI(ctx: CanvasRenderingContext2D) {
    const f = this.finale;
    const w = this.w;
    const h = this.h;
    const b = this.blowBtn();

    const iy = this.inset.top;
    const s = this.hud;
    // the count is a numeral in Fraunces, and the only number on this screen
    if (f.phase === "approach" || f.phase === "blow") this.drawCandleCounter(ctx);
    const lined = this.notes.active;
    if (lined) {
      drawNote(ctx, {
        x: w / 2,
        y: 14 + iy + 50 * s,
        w: Math.min(w - 40, 420),
        text: lined.text,
        kind: lined.kind,
        alpha: this.notes.alpha,
        scale: s,
      });
    }

    if (f.phase === "wish") {
      this.drawWishCards(ctx);
    } else if (f.phase === "blow") {
      // the ring is the breath: it fills while the finger is down
      ctx.save();
      ctx.strokeStyle = "rgba(232,196,107,0.3)";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r + 8, 0, TAU);
      ctx.stroke();
      if (f.breath > 0.01) {
        ctx.strokeStyle = UI.gold;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r + 8, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(f.breath, 0, 1));
        ctx.stroke();
      }
      ctx.restore();
      text(ctx, f.holding ? "let go to blow" : "hold to breathe in", w / 2, b.y - 80, TYPE.ui * s, "rgba(255,240,214,0.92)", {
        align: "center",
        weight: 700,
        stroke: "rgba(50,30,20,0.6)",
        strokeWidth: 4,
      });
      drawRoundButton(ctx, {
        ...b,
        label: f.holding ? "Breathing" : "Blow",
        primary: true,
        pressed: f.holding,
        icon: (c, x, y, s, col) => {
          c.strokeStyle = col;
          c.lineWidth = 3;
          c.lineCap = "round";
          for (let i = 0; i < 3; i++) {
            c.beginPath();
            c.arc(x - s * 0.5, y - s * 0.5 + i * s * 0.5, s * (0.5 + i * 0.16), -0.5, 0.9);
            c.stroke();
          }
        },
      });

    } else if (f.phase === "cheer") {
      ctx.save();
      ctx.globalAlpha = clamp(f.cheerT * 2, 0, 1);
      text(ctx, "HAPPY BIRTHDAY, KARI!", w / 2, h * 0.3, clamp(w * 0.065, 22, 40), "#fff0cf", {
        align: "center",
        weight: 700,
        stroke: "rgba(60,32,22,0.75)",
        strokeWidth: 6,
      });
      text(ctx, "forty-one candles, all at once", w / 2, h * 0.3 + 34, TYPE.ui * s, "rgba(255,246,226,0.94)", {
        align: "center",
        weight: 600,
        stroke: "rgba(60,32,22,0.7)",
        strokeWidth: 4,
      });
      const wish = this.wishLine();
      if (wish) {
        text(ctx, `the wish · ${wish.toLowerCase()}`, w / 2, h * 0.3 + 62, TYPE.ui * s, "#fff3d6", {
          align: "center",
          weight: 700,
          stroke: "rgba(60,32,22,0.7)",
          strokeWidth: 4,
        });
      }
      const chip = this.endChipRect();
      drawChip(ctx, {
        x: chip.x,
        y: chip.y,
        w: chip.w,
        h: chip.h,
        label: "See the photo",
        scale: s,
        tone: "hearth",
        alpha: clamp((f.cheerT - 0.4) / 0.6, 0, 1),
      });
      ctx.restore();
    }
  }

  /* ------------------------------------------------------------------ */
  /* Title screen                                                        */
  /* ------------------------------------------------------------------ */

  private drawTitleScreen() {
    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;
    const t = this.titleT;
    const s = clamp(Math.min(w / 430, h / 820), 0.72, 1.55);
    const cx = w / 2;

    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#3a2742");
    sky.addColorStop(0.26, "#7c4650");
    sky.addColorStop(0.46, "#c8745a");
    sky.addColorStop(0.62, "#e6a76f");
    sky.addColorStop(0.78, "#d8a06a");
    sky.addColorStop(1, "#8d6c47");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // sun
    const sunX = w * 0.7;
    const sunY = h * 0.53;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const halo = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, h * 0.42);
    halo.addColorStop(0, "rgba(255,218,150,0.55)");
    halo.addColorStop(0.35, "rgba(255,190,120,0.18)");
    halo.addColorStop(1, "rgba(255,170,100,0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
    ctx.fillStyle = "#ffdca0";
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34 * s, 0, TAU);
    ctx.fill();

    // clouds
    for (let i = 0; i < 4; i++) {
      const cy = h * (0.18 + i * 0.05);
      const drift = this.reduceMotion ? i * 120 : ((t * (5 + i * 2) + i * 220) % (w + 320)) - 160;
      ctx.fillStyle = `rgba(255,222,190,${0.09 + i * 0.02})`;
      for (let k = 0; k < 4; k++) {
        ell(ctx, drift + k * 46 * s, cy + Math.sin(k) * 8, 52 * s, 14 * s);
        ctx.fill();
      }
    }

    // birds
    ctx.strokeStyle = "rgba(60,36,40,0.55)";
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      const bx = w * 0.2 + i * 26 + Math.sin(t * 0.4 + i) * 12;
      const by = h * 0.2 + Math.cos(t * 0.5 + i * 2) * 8;
      ctx.beginPath();
      ctx.arc(bx, by, 4, Math.PI * 1.15, Math.PI * 1.75);
      ctx.arc(bx + 8, by, 4, Math.PI * 1.25, Math.PI * 1.85);
      ctx.stroke();
    }

    // hills
    const hills = [
      { y: h * 0.6, color: "#7e5c50", speed: 0 },
      { y: h * 0.68, color: "#5f4a3e", speed: 0 },
      { y: h * 0.76, color: "#463a2f", speed: 0 },
    ];
    for (const hill of hills) {
      ctx.fillStyle = hill.color;
      ctx.beginPath();
      ctx.moveTo(-40, hill.y + 60);
      ctx.quadraticCurveTo(w * 0.2, hill.y - 40, w * 0.5, hill.y + 6);
      ctx.quadraticCurveTo(w * 0.78, hill.y + 54, w + 40, hill.y - 10);
      ctx.lineTo(w + 40, h + 40);
      ctx.lineTo(-40, h + 40);
      ctx.closePath();
      ctx.fill();
    }

    // tree silhouettes
    const treeSil = (tx: number, ty: number, sc: number) => {
      ctx.fillStyle = "#332a25";
      ctx.fillRect(tx - 4 * sc, ty - 40 * sc, 8 * sc, 60 * sc);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU;
        ell(ctx, tx + Math.cos(a) * 20 * sc, ty - 48 * sc + Math.sin(a) * 14 * sc, 20 * sc, 16 * sc);
        ctx.fill();
      }
      for (let i = 0; i < 9; i++) {
        const p = (i / 9) * TAU;
        ell(ctx, tx + Math.cos(p) * 34 * sc, ty - 54 * sc + Math.sin(p) * 22 * sc, 14 * sc, 11 * sc);
        ctx.fill();
      }
    };
    treeSil(w * 0.12, h * 0.75, 1.25 * s);
    treeSil(w * 0.9, h * 0.71, 1.05 * s);

    // ground
    const groundY = h * 0.8;
    ctx.fillStyle = "#3b3628";
    ctx.beginPath();
    ctx.moveTo(-10, groundY);
    ctx.quadraticCurveTo(w * 0.5, groundY - 26, w + 10, groundY + 4);
    ctx.lineTo(w + 10, h + 10);
    ctx.lineTo(-10, h + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#4a4030";
    ctx.beginPath();
    ctx.moveTo(-10, groundY + 8);
    ctx.quadraticCurveTo(w * 0.45, groundY - 6, w + 10, groundY + 22);
    ctx.lineTo(w + 10, h + 10);
    ctx.lineTo(-10, h + 10);
    ctx.closePath();
    ctx.fill();

    // string lights
    ctx.strokeStyle = "rgba(40,26,22,0.65)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-10, h * 0.09);
    ctx.quadraticCurveTo(w * 0.5, h * 0.16, w + 10, h * 0.09);
    ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const p = i / 11;
      const lx = -10 + p * (w + 20);
      const ly = h * 0.09 + Math.sin(p * Math.PI) * h * 0.066;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const gl = ctx.createRadialGradient(lx, ly + 6, 0, lx, ly + 6, 16);
      gl.addColorStop(0, "rgba(255,214,150,0.5)");
      gl.addColorStop(1, "rgba(255,190,110,0)");
      ctx.fillStyle = gl;
      ctx.fillRect(lx - 16, ly - 10, 32, 32);
      ctx.restore();
      const on = Math.sin(t * 1.6 + i * 1.3) > -0.2;
      if (on) {
        ctx.fillStyle = "rgba(255,222,160,0.95)";
        ell(ctx, lx, ly + 7, 3.2, 4.6);
        ctx.fill();
      }
    }

    const feet = h * 0.86 - this.inset.bottom;
    this.drawTitleCast(ctx, cx, feet, s, t);

    // ---- the title block, measured, on the album's type scale -----------
    // Each line is stacked from the one above it, and on a short window the
    // wordmark gives way first, so the words never run into the cast.
    const sc = this.hud;
    const rowH = TYPE.ui * sc * 1.5;
    const btnH = 54 * sc;
    const label = "Tap to begin";
    const btnW = chipWidth(ctx, label, sc);
    const gap = 10 * sc;
    const castTop = feet - 236 * s;
    let markSize = clamp(Math.min(w * 0.115, h * 0.09), 26, 84);
    const blockH = () => markSize * 1.92 + rowH * 2.92 + btnH;
    let top = h * 0.1;
    while (markSize > 26 && top + blockH() > castTop - gap) markSize -= 2;
    if (top + blockH() > castTop - gap) top = Math.max(12 + this.inset.top, castTop - gap - blockH());
    top = Math.max(top, 12 + this.inset.top);
    this.titlePrompt = { x: cx - btnW / 2, y: top + markSize * 1.92 + rowH * 1.55, w: btnW, h: btnH };

    wordmark(ctx, cx, top + markSize * 0.78, "FORTY-ONE", "CANDLES", markSize);
    let ty = top + markSize * 1.92 + rowH * 0.55;
    text(ctx, "KARI'S BIRTHDAY ROUNDUP", cx, ty, TYPE.ui * sc, "#f6e2b8", {
      align: "center",
      weight: 700,
      stroke: "rgba(50,28,20,0.55)",
      strokeWidth: 3.4 * sc,
    });
    ty += rowH;
    text(ctx, "November 2 · Maplewood Cottage", cx, ty, TYPE.ui * sc, "rgba(255,238,208,0.82)", {
      align: "center",
      weight: 600,
      stroke: "rgba(50,28,20,0.45)",
      strokeWidth: 3 * sc,
    });
    ty += rowH * 0.75;
    const pulse = this.reduceMotion ? 1 : 0.86 + 0.14 * (0.5 + 0.5 * Math.sin(t * 2.6));
    drawChip(ctx, {
      x: this.titlePrompt.x,
      y: this.titlePrompt.y,
      w: btnW,
      h: btnH,
      label,
      scale: sc,
      tone: "parchment",
      alpha: pulse,
    });
    ty += btnH + rowH * 0.62;
    text(ctx, "sound on for the full parade", cx, ty, TYPE.ui * sc, "rgba(255,240,214,0.82)", {
      align: "center",
      weight: 500,
      stroke: "rgba(58,34,28,0.5)",
      strokeWidth: 3 * sc,
    });
    // drifting leaves
    if (this.sparks.length < 26 && Math.random() < 0.5) {
      this.sparks.push({
        x: Math.random() * w,
        y: -20,
        vx: -12 - Math.random() * 20,
        vy: 26 + Math.random() * 22,
        life: 9,
        max: 9,
        size: 3 + Math.random() * 3,
        color: ["#d99a46", "#c7793d", "#b0863a", "#e0b155"][Math.floor(Math.random() * 4)],
        kind: "leaf",
        rot: Math.random() * TAU,
        vr: (Math.random() - 0.5) * 2,
        grav: 0,
        drag: 0,
      });
    }
    this.drawScreenParticles(ctx);
  }

  private drawTitleCast(ctx: CanvasRenderingContext2D, cx: number, feet: number, s: number, t: number) {
    const cs = 2.0 * s;
    // hens behind, on the fence rail
    ctx.strokeStyle = "rgba(30,22,16,0.5)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 200 * s, feet + 104 * s);
    ctx.lineTo(cx + 200 * s, feet + 104 * s);
    ctx.stroke();
    for (let i = 0; i < 9; i++) {
      const hx = cx + (i - 4) * 40 * s;
      drawChicken(ctx, {
        x: hx,
        y: feet + 100 * s,
        t: t + i,
        color: CHICKEN_COLORS[i],
        phase: t * 3 + i,
        facing: i % 2 ? "left" : "right",
        walking: false,
        fleeing: false,
        pecking: true,
        scale: 0.9 * s,
      });
    }

    // the cats’ row
    const cats: Array<{ k: CatKind; n: string }> = [
      { k: "orange", n: "Garfield" },
      { k: "piebald", n: "Charles" },
      { k: "himalayan", n: "Pheoby" },
      { k: "persian", n: "Frank" },
      { k: "mackerel", n: "Max" },
      { k: "gray", n: "Ella" },
      { k: "brown", n: "Pree Pree" },
    ];
    cats.forEach((c, i) => {
      drawCat(ctx, {
        x: cx + (i - 3) * 44 * s,
        y: feet + 58 * s,
        t: t + i * 0.4,
        kind: c.k,
        name: c.n,
        facing: "left",
        sitting: true,
        scale: (c.n === "Pree Pree" ? 0.8 : 1.15) * s,
        blink: Math.sin(t * 1.4 + i) > 0.97,
      });
    });

    drawKari(ctx, {
      x: cx - 44 * s,
      y: feet,
      facing: "down",
      phase: 0,
      moving: false,
      t,
      scale: cs,
      happy: true,
      blink: false,
    });
    drawEric(ctx, { x: cx + 54 * s, y: feet, t, facing: "down", apron: true, scale: cs * 1.02 });
    heart(ctx, cx + 8 * s, feet - 128 * s, 16 * s, "#e58c8c");
    drawDog(ctx, {
      x: cx - 150 * s,
      y: feet + 42 * s,
      t,
      facing: "right",
      sitting: true,
      scale: 1.55 * s,
      panting: true,
      partyHat: true,
    });
  }

  /** Only used by ?scene=… during development and for screenshots. */
  debugScene(mode: string) {
    if (mode === "title") {
      this.mode = "title";
      return;
    }
    this.resetRun();
    this.mode = "play";
    if (mode === "hens") {
      this.kari.x = 1210;
      this.kari.y = 1250;
      this.belma.x = 1148;
      this.belma.y = 1198;
      this.cam = { x: 1240, y: 1230, zoom: this.cam.zoom };
    } else if (mode === "garden") {
      this.kari.x = 420;
      this.kari.y = 840;
      this.belma.x = 380;
      this.belma.y = 800;
      this.cam = { x: 400, y: 740, zoom: this.cam.zoom };
    } else if (mode === "pond") {
      this.kari.x = 900;
      this.kari.y = 1320;
      this.belma.x = 860;
      this.belma.y = 1280;
      this.cam = { x: 820, y: 1240, zoom: this.cam.zoom };
    } else if (mode === "cats") {
      this.cats.forEach((c) => this.joinCat(c));
      this.kari.x = 900;
      this.kari.y = 840;
      this.belma.x = 850;
      this.belma.y = 810;
      this.cam = { x: 900, y: 790, zoom: this.cam.zoom };
    } else if (mode === "finale" || mode === "end" || mode === "wish") {
      this.cats.forEach((c) => this.joinCat(c));
      this.hens.forEach((h) => (h.state = "cooped"));
      this.allGathered = true;
      this.clock = 18 * 60;
      this.lightsOn = true;
      this.startFinale();
      this.dialog = null;
      // a play-mode line has no business in the captured scene
      this.notes.clear();
      this.finale.phase = "blow";
      if (mode === "wish") {
        // the cards, for the harness and the docs: without waiting out 41 candles
        this.finale.candles = 0;
        this.finale.queue = 0;
        this.finale.phase = "wish";
        this.finale.chooseT = 2;
      }
      if (mode === "end") {
        // a keepsake to look at, so the doc capture shows the line it prints
        if (!this.wish) this.wish = "photo";
        this.finale.candles = 0;
        this.finale.phase = "cheer";
        this.elapsed = 512;
        this.clock = 17 * 60 + 43;
        this.startEnd();
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Particles, ambience & sounds                                        */
  /* ------------------------------------------------------------------ */

  private pushP(p: P) {
    if (this.parts.length > 460) this.parts.shift();
    this.parts.push(p);
  }

  private pushSpark(p: P) {
    if (this.sparks.length > 260) this.sparks.shift();
    this.sparks.push(p);
  }

  private addDust(x: number, y: number, n: number, color = "rgba(225,208,170,0.65)") {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      this.pushP({
        x,
        y,
        vx: Math.cos(a) * (10 + Math.random() * 24),
        vy: Math.sin(a) * 8 - 8 - Math.random() * 10,
        life: 0.5 + Math.random() * 0.4,
        max: 0.9,
        size: 1.6 + Math.random() * 2.4,
        color,
        kind: "dot",
        rot: 0,
        vr: 0,
        grav: -6,
        drag: 2.4,
      });
    }
  }

  private addHearts(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++) {
      this.pushP({
        x: x + (Math.random() - 0.5) * 26,
        y: y + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 26,
        vy: -28 - Math.random() * 26,
        life: 0.9 + Math.random() * 0.5,
        max: 1.4,
        size: 4 + Math.random() * 4,
        color: i % 2 ? "#e58c8c" : "#f2b9ac",
        kind: "heart",
        rot: (Math.random() - 0.5) * 0.4,
        vr: (Math.random() - 0.5) * 2,
        grav: 12,
        drag: 1.2,
      });
    }
  }

  private addFeathers(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++) {
      this.pushP({
        x,
        y: y - 12,
        vx: (Math.random() - 0.5) * 40,
        vy: -18 - Math.random() * 24,
        life: 1.6 + Math.random(),
        max: 2.6,
        size: 3 + Math.random() * 3,
        color: "rgba(250,242,225,0.9)",
        kind: "feather",
        rot: Math.random() * TAU,
        vr: (Math.random() - 0.5) * 3,
        grav: 14,
        drag: 1.4,
      });
    }
  }

  private addSmoke(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++) {
      this.pushP({
        x: x + (Math.random() - 0.5) * 10,
        y,
        vx: (Math.random() - 0.5) * 12,
        vy: -14 - Math.random() * 14,
        life: 1.2 + Math.random() * 0.8,
        max: 2,
        size: 3 + Math.random() * 4,
        color: "rgba(225,218,205,0.4)",
        kind: "smoke",
        rot: 0,
        vr: 0,
        grav: -4,
        drag: 0.7,
      });
    }
  }

  private addConfetti(x: number, y: number, spread = 1, screen = false) {
    if (this.reduceMotion) return;
    const colors = ["#e8c46b", "#c4694a", "#8fa387", "#d9a0b4", "#f2e3c6", "#7f9ac0"];
    const p: P = {
      x: x + (Math.random() - 0.5) * 120 * spread,
      y: y + (Math.random() - 0.5) * 20,
      vx: (Math.random() - 0.5) * 120 * spread,
      vy: screen ? 10 + Math.random() * 40 : 30 + Math.random() * 80,
      life: 3 + Math.random() * 2.4,
      max: 5.4,
      size: 4 + Math.random() * 4,
      color: colors[Math.floor(Math.random() * colors.length)],
      kind: "confetti",
      rot: Math.random() * TAU,
      vr: (Math.random() - 0.5) * 9,
      grav: screen ? 34 : 26,
      drag: 0.8,
    };
    if (screen) this.pushSpark(p);
    else this.pushP(p);
  }

  private addFloater(x: number, y: number, txt: string, color: string, size: number) {
    this.floats.push({ x, y, text: txt, life: 1.8, max: 1.8, color, size });
  }

  private updateParticles(dt: number) {
    for (const p of this.parts) {
      p.life -= dt;
      p.vy += p.grav * dt;
      const drag = Math.exp(-p.drag * dt);
      p.vx *= drag;
      p.vy *= drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
    if (this.parts.length > 0) this.parts = this.parts.filter((p) => p.life > 0);
    for (const f of this.floats) {
      f.life -= dt;
      f.y -= 24 * dt;
    }
    if (this.floats.length > 0) this.floats = this.floats.filter((f) => f.life > 0);
    for (const r of this.rings) r.t += dt;
    if (this.rings.length > 0) this.rings = this.rings.filter((r) => r.t < r.max);
  }

  private updateSparks(dt: number) {
    for (const p of this.sparks) {
      p.life -= dt;
      p.vy += p.grav * dt;
      const drag = Math.exp(-p.drag * dt);
      p.vx *= drag;
      p.vy *= drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      if (p.kind === "leaf") p.x += Math.sin(p.life * 2 + p.rot) * 6 * dt;
    }
    if (this.sparks.length > 0) this.sparks = this.sparks.filter((p) => p.life > 0);
  }

  private scoreT = 0;

  /**
   * The mix follows the round, and the world bed follows Kari. The melody
   * arrives with the first find, the counter-melody past half, a drone under
   * the finale; beneath it all the wind, birdsong, frogs at dusk and the coop
   * muttering when she walks past the gate.
   */
  private updateScore(dt: number) {
    const gathered =
      this.cats.filter((c) => c.state === "following").length +
      this.hens.filter((h) => h.state === "cooped").length;
    const total = this.cats.length + this.hens.length;
    this.audio.setStems({
      melody: gathered > 0,
      counter: total > 0 && gathered / total >= 0.5,
      drone: this.mode === "finale" || this.mode === "end",
    });

    this.scoreT -= dt;
    if (this.scoreT > 0) return;
    this.scoreT = 0.12;
    const evening = clamp((this.clock - (16 * 60 + 50)) / 95, 0, 1);
    const coopX = W.HENHOUSE.x + W.HENHOUSE.w / 2;
    const coopY = W.HENHOUSE.y + W.HENHOUSE.h / 2;
    this.audio.updateAmbience(this.scoreT, {
      wind: 0.5 + this.gust * 0.9,
      dusk: evening,
      pond: clamp(1 - Math.hypot(this.kari.x - W.POND.cx, this.kari.y - W.POND.cy) / 760, 0, 1),
      coop: clamp(1 - Math.hypot(this.kari.x - coopX, this.kari.y - coopY) / 560, 0, 1),
      coopPan: clamp((coopX - this.cam.x) / 420, -1, 1),
    });
  }

  /**
   * Wind comes in gusts rather than on a metronome: every so often a stronger
   * push rocks the hanging signs, and the nearest one creaks if Kari is close
   * enough to hear it. The envelope eases in and out so the boards never jump.
   */
  private updateWind(dt: number) {
    if (this.mode !== "play" || this.reduceMotion) {
      this.gust = Math.max(0, this.gust - dt * 2.5);
      return;
    }
    if (this.gustT > 0) {
      this.gustT -= dt;
    } else {
      this.gustIn -= dt;
      if (this.gustIn <= 0) {
        this.gustT = 1.6 + Math.random() * 1.6;
        this.gustIn = 9 + Math.random() * 14;
        let near = Infinity;
        for (const s of W.SIGNS) {
          near = Math.min(near, Math.hypot(this.kari.x - (s.x + s.w / 2), this.kari.y - s.y));
        }
        if (near < 460) this.audio.creak(clamp(1 - near / 520, 0.35, 1));
      }
    }
    const target = this.gustT > 0 ? 1 : 0;
    this.gust += (target - this.gust) * Math.min(1, dt * (target > 0 ? 5.5 : 2.2));
  }

  private updateAmbient(dt: number) {
    if (this.mode !== "play") return;
    this.leafT -= dt;
    if (this.leafT <= 0 && !this.reduceMotion) {
      this.leafT = 0.45 + Math.random() * 0.65;
      const spanW = this.w / this.cam.zoom;
      const spanH = this.h / this.cam.zoom;
      this.pushP({
        x: this.cam.x + (Math.random() - 0.5) * spanW,
        y: this.cam.y - spanH * 0.55,
        vx: -16 - Math.random() * 22,
        vy: 18 + Math.random() * 22,
        life: 7,
        max: 7,
        size: 2.6 + Math.random() * 2,
        color: ["#c7793d", "#d99a46", "#b0863a", "#e0b155"][Math.floor(Math.random() * 4)],
        kind: "leaf",
        rot: Math.random() * TAU,
        vr: (Math.random() - 0.5) * 3,
        grav: 3,
        drag: 0.15,
      });
    }

    this.smokeT -= dt;
    if (this.smokeT <= 0) {
      this.smokeT = 0.6;
      this.addSmoke(513, 84, 1);
    }

    const evening = clamp((this.clock - (16 * 60 + 50)) / 95, 0, 1);
    if (!this.reduceMotion && evening > 0.3 && this.parts.filter((p) => p.kind === "spark").length < 24 && Math.random() < 0.25) {
      this.pushP({
        x: this.cam.x + (Math.random() - 0.5) * (this.w / this.cam.zoom),
        y: this.cam.y + (Math.random() - 0.5) * (this.h / this.cam.zoom),
        vx: (Math.random() - 0.5) * 14,
        vy: -6 - Math.random() * 10,
        life: 3 + Math.random() * 3,
        max: 6,
        size: 1.4 + Math.random() * 1.6,
        color: "#ffe6a0",
        kind: "spark",
        rot: 0,
        vr: 0,
        grav: 0,
        drag: 0.2,
      });
    }
  }

  private launchFirework() {
    const x = this.w * (0.16 + Math.random() * 0.68);
    const y = this.h * (0.1 + Math.random() * 0.28);
    const colors = ["#ffd98a", "#ff9d8a", "#a8c8ff", "#c9a8ff", "#f7e6b0"];
    const col = colors[Math.floor(Math.random() * colors.length)];
    this.audio.firework();
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * TAU + Math.random() * 0.1;
      const sp = 60 + Math.random() * 120;
      this.pushSpark({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 1.1 + Math.random() * 0.9,
        max: 2,
        size: 1.4 + Math.random() * 2,
        color: col,
        kind: "star",
        rot: Math.random() * TAU,
        vr: 0,
        grav: 36,
        drag: 1.3,
      });
    }
  }

  private drawScreenParticles(ctx: CanvasRenderingContext2D) {
    for (const p of this.sparks) {
      const a = clamp(p.life / p.max, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      if (p.kind === "star" || p.kind === "spark") {
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, TAU);
        ctx.fill();
      } else if (p.kind === "confetti") {
        ctx.fillStyle = p.color;
        rrect(ctx, -p.size / 2, -p.size / 4, p.size, p.size / 2, 1.2);
        ctx.fill();
      } else if (p.kind === "heart") {
        heart(ctx, 0, 0, p.size, p.color);
      } else {
        ctx.fillStyle = p.color;
        ell(ctx, 0, 0, p.size, p.size * 0.45);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
}
