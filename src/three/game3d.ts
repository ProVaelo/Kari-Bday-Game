/**
 * Forty-One Candles, in three dimensions.
 *
 * The round is unchanged in spirit: seven cats and nine birds are loose before
 * Eric's six o'clock dinner, and Kari has to bring them all home. What changed
 * is the staging — a real meadow to walk, a real porch to climb, and characters
 * with weight, contact shadows and idle life.
 */
import * as THREE from "three";
import type { AudioKit } from "../audio";
import { clamp } from "../paint";
import {
  BELMA,
  CAT_SPECS,
  HEN_SPECS,
  type Figure,
  makeCat,
  makeDog,
  makeEric,
  makeHen,
  makeKari,
} from "./figures";
import { Hud, type HudModel, type HudTag, type Phase } from "./hud3d";
import { studioEnvironment } from "./art";

import { buildHomestead, type Homestead } from "./world3d";
import type { PortraitJob } from "./portraits";

/** Shortest signed difference between two angles, in (-PI, PI]. */
const wrapPi = (a: number) => {
  let x = a;
  while (x > Math.PI) x -= Math.PI * 2;
  while (x < -Math.PI) x += Math.PI * 2;
  return x;
};

export interface CastCard {
  key: string;
  name: string;
  subtitle: string;
  line: string;
  group: "cat" | "hen";
}

interface CatActor {
  key: string;
  name: string;
  breed: string;
  quirk: string;
  spot: string;
  fig: Figure;
  pos: THREE.Vector3;
  home: THREE.Vector3;
  yaw: number;
  move: number;
  sit: number;
  mode: "still" | "brothers" | "shy" | "hidden";
  target: THREE.Vector3 | null;
  timer: number;
  bolt: number;
  pets: number;
  peek: number;
  met: boolean;
  found: boolean;
  hop: number;
}

interface HenActor {
  key: string;
  name: string;
  breed: string;
  line: string;
  fig: Figure;
  pos: THREE.Vector3;
  home: THREE.Vector3;
  target: THREE.Vector3 | null;
  timer: number;
  yaw: number;
  move: number;
  found: boolean;
  panic: number;
}

type Interact =
  | { kind: "lasagna" }
  | { kind: "wand" }
  | { kind: "cat"; cat: CatActor; verb: string; action: "pet" | "feed" | "wave" | "pickup" | "hint" }
  | { kind: "hen"; hen: HenActor }
  | { kind: "none" };

export interface EndInfo {
  time: string;
  wish: string;
  found: number;
  late: boolean;
}

interface Line {
  who: string;
  text: string;
  onDone?: () => void;
}

const WISHES = [
  { key: "gate", line: "That the gate stays open" },
  { key: "cake", line: "That the cake never changes" },
  { key: "photo", line: "That we get one more photo" },
];
const WISH_STORE = "foc_wish";

const CAT_DATA: Array<{
  key: string;
  breed: string;
  spot: string;
  quirk: string;
  spotName: string;
  mode: CatActor["mode"];
  sit: boolean;
}> = [
  {
    key: "garfield",
    breed: "orange tabby",
    spot: "gardenSun",
    spotName: "the garden sunspot",
    quirk: "Garfield won't budge without lasagna. There's a slice on the porch table.",
    mode: "still",
    sit: true,
  },
  {
    key: "frank",
    breed: "persian",
    spot: "bench",
    spotName: "the porch bench",
    quirk: "Frank requires exactly three pets. He is counting.",
    mode: "still",
    sit: true,
  },
  {
    key: "pheoby",
    breed: "seal-point",
    spot: "gardenFence",
    spotName: "the garden fence",
    quirk: "Pheoby is queen of the fence. She'll follow the feather wand from the hay barn.",
    mode: "still",
    sit: true,
  },
  {
    key: "charles",
    breed: "tuxedo",
    spot: "meadowCharles",
    spotName: "the meadow",
    quirk: "The brothers bolt when you get close. Call while both are nearby.",
    mode: "brothers",
    sit: false,
  },
  {
    key: "max",
    breed: "tuxedo",
    spot: "meadowMax",
    spotName: "the meadow",
    quirk: "Charles and Max have to be called together.",
    mode: "brothers",
    sit: false,
  },
  {
    key: "ella",
    breed: "gray tabby",
    spot: "meadowElla",
    spotName: "the tall grass",
    quirk: "Ella spooks at fast feet. Ease toward her and she'll trust you.",
    mode: "shy",
    sit: true,
  },
  {
    key: "pree",
    breed: "brown tabby",
    spot: "reeds",
    spotName: "the pond reeds",
    quirk: "Pree Pree is hiding in the reeds. Stand still and be patient.",
    mode: "hidden",
    sit: true,
  },
];

const HEN_DATA: Array<{ key: string; breed: string; line: string }> = [
  { key: "henrietta", breed: "black & white", line: "First to the feeder, every single morning." },
  { key: "nugget", breed: "golden", line: "Will follow a dropped crumb anywhere in the world." },
  { key: "biscuit", breed: "black", line: "Naps in the nest box nobody else wanted." },
  { key: "pip", breed: "black", line: "Starts the others clucking, then looks innocent." },
  { key: "dumpling", breed: "black", line: "Round, black, and completely unbothered." },
  { key: "maple", breed: "golden", line: "Prefers the sunny corner of the yard, always." },
  { key: "cheddar", breed: "lavender brown", line: "Lavender-brown, and quietly sure of it." },
  { key: "waffles", breed: "lavender brown", line: "Never works more than a wing's length from Lavender." },
  { key: "rambo", breed: "rooster", line: "Rambo opened no gates and regrets nothing." },
];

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
  maple: 9,
  cheddar: 4,
  waffles: 6,
  rambo: 1,
};

/** Ground that stops a body: Kari and Belma both use this. */
const BODY_R = 0.42;

export class Game3d {
  readonly renderer: THREE.WebGLRenderer;
  readonly camera: THREE.PerspectiveCamera;
  private scene = new THREE.Scene();
  private world: Homestead;
  private audio: AudioKit;
  private hud: Hud;

  phase: Phase = "title";
  paused = false;
  albumOpen = false;

  private kari: Figure;
  private eric: Figure;
  private belma: { fig: Figure; pos: THREE.Vector3; yaw: number; mode: "follow" | "herd"; timer: number; move: number };
  private cats: CatActor[] = [];
  private hens: HenActor[] = [];

  private player = { pos: new THREE.Vector3(), yaw: Math.PI, speed: 0, moveT: 0, step: 0 };
  private keys = new Set<string>();
  private carry: "lasagna" | "wand" | null = null;
  private interact: Interact = { kind: "none" };
  private interactCool = 0;

  private minutes = 17 * 60 + 12;
  private late = false;
  private foundCats = 0;
  private foundHens = 0;

  private camYaw = 0;
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private titleT = 0;
  private fade = 1;

  private queue: Line[] = [];
  private line: { who: string; text: string; shown: number; onDone?: () => void } | null = null;
  private toast: { text: string; age: number } | null = null;
  private albumPulse = 0;

  private callCool = 0;
  private holding = false;
  private breath = 0;
  private blowing = false;
  private extinguished = 0;
  private finaleStage: "walk" | "talk" | "blow" | "done" = "walk";
  private finalTarget = new THREE.Vector3();
  private finalPath: THREE.Vector3[] = [];
  private finalPathIndex = 0;

  private wish: string | null = null;
  private confetti: THREE.Points | null = null;
  private confettiVel: Float32Array | null = null;
  private confettiLife = 0;

  onPhase: (p: Phase) => void = () => {};
  onEnd: (info: EndInfo) => void = () => {};

  constructor(canvas: HTMLCanvasElement, hud: Hud, audio: AudioKit) {
    this.hud = hud;
    this.audio = audio;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer = renderer;

    this.scene.environment = studioEnvironment(renderer);
    this.scene.environmentIntensity = 0.32;
    this.scene.fog = new THREE.Fog(0xd9e4dc, 52, 120);

    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);

    this.world = buildHomestead();
    this.scene.add(this.world.root);

    /* the cast */
    this.kari = makeKari();
    this.eric = makeEric();
    this.belma = { fig: makeDog(BELMA), pos: new THREE.Vector3(), yaw: 0, mode: "follow", timer: 0, move: 0 };
    this.kari.attach(this.scene);
    this.eric.attach(this.scene);
    this.belma.fig.attach(this.scene);

    for (const d of CAT_DATA) {
      const fig = makeCat(CAT_SPECS[d.key]);
      const home = this.world.spots[d.spot];
      const cat: CatActor = {
        key: d.key,
        name: CAT_SPECS[d.key].name,
        breed: d.breed,
        quirk: d.quirk,
        spot: d.spotName,
        fig,
        pos: new THREE.Vector3(home.x, home.y, home.z),
        home: new THREE.Vector3(home.x, home.y, home.z),
        yaw: Math.PI,
        move: 0,
        sit: d.sit ? 1 : 0,
        mode: d.mode,
        target: null,
        timer: 1 + Math.random() * 3,
        bolt: 0,
        pets: 0,
        peek: 0,
        met: false,
        found: false,
        hop: 0,
      };
      fig.attach(this.scene);
      this.cats.push(cat);
    }

    const henSpots: Array<[number, number]> = [
      [-9.0, 6.5],
      [-10.6, 8.0],
      [-8.2, 8.6],
      [-11.8, 9.4],
      [-7.4, 10.2],
      [-12.6, 6.2],
      [-10.0, 10.8],
      [-13.4, 8.4],
      [-9.0, 11.6],
    ];
    for (const [i, d] of HEN_DATA.entries()) {
      const fig = makeHen(HEN_SPECS[d.key]);
      const [hx, hz] = henSpots[i];
      const hen: HenActor = {
        key: d.key,
        name: HEN_SPECS[d.key].name,
        breed: d.breed,
        line: d.line,
        fig,
        pos: new THREE.Vector3(hx, 0, hz),
        home: new THREE.Vector3(hx, 0, hz),
        target: null,
        timer: Math.random() * 2,
        yaw: Math.random() * Math.PI * 2,
        move: 0,
        found: false,
        panic: 0,
      };
      fig.attach(this.scene);
      this.hens.push(hen);
    }

    try {
      const stored = localStorage.getItem(WISH_STORE);
      if (stored && WISHES.some((w) => w.key === stored)) this.wish = stored;
    } catch {
      /* a private window is fine */
    }

    this.reset();
    this.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
  }

  /* -------------------------------------------------------------- lifecycle */

  portraitJobs(): PortraitJob[] {
    return [
      ...this.cats.map((c) => ({ key: c.key, fig: c.fig, sit: c.sit > 0.5 })),
      ...this.hens.map((h) => ({ key: h.key, fig: h.fig })),
    ];
  }

  castCards(): CastCard[] {
    return [
      ...this.cats.map((c) => ({ key: c.key, name: c.name, subtitle: c.breed, line: c.quirk, group: "cat" as const })),
      ...this.hens.map((h) => ({ key: h.key, name: h.name, subtitle: h.breed, line: h.line, group: "hen" as const })),
    ];
  }

  reset() {
    this.phase = "title";
    this.paused = false;
    this.keys.clear();
    this.drag = null;
    this.hud.cancelStick();
    this.albumOpen = false;
    this.minutes = 17 * 60 + 12;
    this.late = false;
    this.foundCats = 0;
    this.foundHens = 0;
    this.carry = null;
    this.breath = 0;
    this.holding = false;
    this.blowing = false;
    this.extinguished = 0;
    this.finaleStage = "walk";
    this.finalPath = [];
    this.finalPathIndex = 0;
    this.queue = [];
    this.line = null;
    this.toast = null;
    this.interact = { kind: "none" };
    this.callCool = 0;
    this.camYaw = 0;
    this.titleT = 0;
    this.clearConfetti();

    for (const c of this.cats) {
      c.found = false;
      c.met = false;
      c.pets = 0;
      c.peek = 0;
      c.bolt = 0;
      c.target = null;
      c.pos.copy(c.home);
      c.yaw = Math.PI;
      c.move = 0;
      c.sit = CAT_DATA.find((d) => d.key === c.key)?.sit ? 1 : 0;
      c.fig.setFound(false);
      c.fig.update(0.016, { speed: 0, moving: false, t: 0, sit: c.sit });
      c.fig.root.position.copy(c.pos);
      c.fig.root.rotation.set(0, c.yaw, 0);
    }
    for (const h of this.hens) {
      h.found = false;
      h.pos.copy(h.home);
      h.target = null;
      h.panic = 0;
      h.move = 0;
      h.yaw = Math.random() * Math.PI * 2;
      h.fig.setFound(false);
      h.fig.root.position.copy(h.pos);
      h.fig.root.rotation.set(0, h.yaw, 0);
    }
    for (const f of this.world.flames) f.visible = true;

    const spawn = this.world.spots.start;
    this.player.pos.set(spawn.x, 0, spawn.z);
    this.player.yaw = Math.PI;
    this.player.speed = 0;
    this.player.step = 0;
    this.kari.root.position.copy(this.player.pos);
    this.kari.root.rotation.set(0, this.player.yaw, 0);

    this.eric.root.position.set(this.world.spots.finaleEric.x, this.world.spots.finaleEric.y, this.world.spots.finaleEric.z);
    this.eric.root.rotation.set(0, -0.35, 0);

    this.belma.pos.set(spawn.x + 1.4, 0, spawn.z + 0.6);
    this.belma.yaw = Math.PI;
    this.belma.mode = "follow";
    this.belma.timer = 0;
    this.belma.fig.root.position.copy(this.belma.pos);

    this.world.setHour(0);
    this.fade = 1;
    this.camera.position.set(spawn.x + 6, 6.4, spawn.z + 9.5);
    this.camPos.copy(this.camera.position);
    this.camLook.set(spawn.x, 1.1, spawn.z);
  }

  start() {
    if (this.phase !== "title") return;
    this.phase = "play";
    // land the camera on the character at once instead of drifting down from
    // the title orbit while the first line of dialogue is already playing
    const t = new THREE.Vector3(this.player.pos.x, this.player.pos.y + 0.98, this.player.pos.z);
    this.camPos.set(t.x + Math.sin(this.camYaw) * 3.95, t.y + 1.62, t.z + Math.cos(this.camYaw) * 3.95);
    this.camLook.copy(t);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    this.onPhase("play");
    this.audio.startMusic();
    this.audio.waltz(0.2);
    this.audio.setStems({ melody: true });
    this.say("Narrator", "November 2nd. Eric has dinner planned for six, and every animal on the place has other ideas.");
    this.say("Kari", "Seven cats. Nine chickens. One gate left open. Of course.");
    this.say("Eric", "Belma nosed the coop gate open. She means well — I think.");
    this.say("Eric", "Cake's on the porch. Bring everyone back before six and we'll light the candles.");
  }

  restart() {
    this.reset();
    this.start();
  }

  /* ------------------------------------------------------------------ input */

  keyDown(code: string) {
    if (this.paused) return;
    this.keys.add(code);
    if (code === "Space" || code === "KeyE" || code === "Enter") this.pressDo();
    if (code === "KeyC" || code === "KeyQ") this.pressCall();
  }

  keyUp(code: string) {
    this.keys.delete(code);
    if (code === "Space" || code === "KeyE" || code === "Enter") this.releaseDo();
  }

  pointerDown(x: number, y: number, id: number) {
    if (this.paused) return;
    const hit = this.hud.hitTest(x, y);
    if (hit === "do") {
      this.pressDo();
      return;
    }
    if (hit === "call") {
      this.pressCall();
      return;
    }
    if (hit === "pause") {
      this.togglePause();
      return;
    }
    if (hit === "album") {
      this.openAlbum();
      return;
    }
    if (this.line) {
      this.advanceLine();
      return;
    }
    if (!this.hud.stickDown(x, y, id)) this.drag = { id, x };
  }

  pointerMove(x: number, y: number, id: number) {
    this.hud.stickMove(x, y, id);
    if (this.drag && this.drag.id === id) {
      this.orbit(x - this.drag.x);
      this.drag.x = x;
    }
  }

  pointerUp(x: number, y: number, id: number) {
    void x;
    void y;
    this.hud.stickUp(id);
    if (this.drag && this.drag.id === id) this.drag = null;
    this.releaseDo();
  }

  private drag: { id: number; x: number } | null = null;

  pressDo() {
    if (this.paused) return;
    if (this.phase === "finale") {
      if (this.finaleStage !== "blow" || this.blowing) return;
      this.holding = true;
      this.audio.breathIn();
      return;
    }
    if (this.line) {
      this.advanceLine();
      return;
    }
    if (this.phase !== "play" || this.paused || this.albumOpen) return;
    if (this.interactCool > 0) return;
    this.interactCool = 0.28;
    const it = this.interact;
    switch (it.kind) {
      case "lasagna":
        this.carry = "lasagna";
        this.audio.pickup();
        this.notify("A slice of lasagna, still warm.");
        break;
      case "wand":
        this.carry = "wand";
        this.audio.pickup();
        this.notify("The feather wand from the hay barn.");
        break;
      case "cat":
        this.doCat(it);
        break;
      case "hen":
        this.shoo(it.hen);
        break;
      case "none":
        break;
    }
  }

  releaseDo() {
    if (!this.holding) return;
    this.holding = false;
    if (this.phase !== "finale" || this.finaleStage !== "blow") return;
    if (this.breath < 0.45) {
      this.breath = 0;
      return;
    }
    this.audio.blow();
    this.breath = 0;
    this.blowing = true;
  }

  pressCall() {
    if (this.phase !== "play" || this.paused || this.albumOpen || this.callCool > 0) return;
    if (this.line) {
      this.advanceLine();
      return;
    }
    // the brothers first: a call is the only thing that gathers two bolters
    const charles = this.cats.find((c) => c.key === "charles");
    const max = this.cats.find((c) => c.key === "max");
    const brotherPair = charles && max && !charles.found && !max.found;
    if (brotherPair) {
      const dc = charles.pos.distanceTo(this.player.pos);
      const dm = max.pos.distanceTo(this.player.pos);
      const apart = charles.pos.distanceTo(max.pos);
      if (dc < 10 && dm < 10 && apart < 7) {
        this.gatherCat(charles);
        this.gatherCat(max);
        this.audio.call();
        this.audio.motif(MOTIF.charles, false);
        this.callCool = 4;
        this.notify("Two whistles, two tuxedos. Both brothers come running.");
        return;
      }
    }
    const loose = this.hens.filter((h) => !h.found).length;
    if (loose > 0) {
      this.audio.call();
      this.audio.bark(0.95);
      this.belma.mode = "herd";
      this.belma.timer = 7.5;
      this.callCool = 9;
      this.notify("Belma's off to the flock. Give her a moment.");
      return;
    }
    this.audio.call();
    this.callCool = 4;
    this.notify("You call. The cats consider it.");
  }

  togglePause() {
    if (this.phase === "title" || this.phase === "end" || this.phase === "wish") return;
    this.setPaused(!this.paused);
  }

  setPaused(on: boolean) {
    if (this.paused === on) return;
    this.paused = on;
    if (on) {
      this.audio.pause();
      this.keys.clear();
      this.drag = null;
      this.hud.cancelStick();
      // A partially charged breath is cancelled by pausing; it must not blow
      // when the game resumes or when the pointer is released by the OS.
      this.holding = false;
      this.breath = 0;
    } else {
      this.audio.resume();
    }
  }

  openAlbum() {
    this.albumOpen = true;
  }

  closeAlbum() {
    this.albumOpen = false;
  }

  setMuted(m: boolean) {
    this.audio.setMuted(m);
  }

  chooseWish(index: number) {
    const w = WISHES[index];
    if (!w || this.phase !== "wish") return;
    this.wish = w.key;
    try {
      localStorage.setItem(WISH_STORE, w.key);
    } catch {
      /* fine without storage */
    }
    this.audio.fanfare();
    this.audio.reprise();
    this.burstConfetti();
    this.phase = "end";
    this.onPhase("end");
    this.onEnd({
      time: this.clockLabel(),
      wish: w.line,
      found: this.foundCats + this.foundHens,
      late: this.late,
    });
  }

  /** What the big button would do right now, for the accessible twin. */
  get doLabel(): string | null {
    if (this.phase === "finale") {
      if (this.paused || this.finaleStage !== "blow") return null;
      return this.holding ? "Breathe in" : "Blow the candles";
    }
    if (this.phase !== "play" || this.paused || this.albumOpen) return null;
    if (this.interact.kind === "none") return null;
    return verbLabel(this.interact);
  }

  get canCall(): boolean {
    return this.phase === "play" && !this.paused && !this.albumOpen && this.callCool <= 0;
  }

  get toastText(): string | null {
    return this.toast?.text ?? null;
  }

  get foundTotal(): number {
    return this.foundCats + this.foundHens;
  }

  cardState(key: string): { found: boolean; met: boolean } {
    const cat = this.cats.find((c) => c.key === key);
    if (cat) return { found: cat.found, met: cat.met };
    const hen = this.hens.find((h) => h.key === key);
    if (hen) return { found: hen.found, met: hen.found };
    return { found: false, met: false };
  }

  get wishLines(): string[] {
    return WISHES.map((w) => w.line);
  }

  get savedWish(): string | null {
    const w = WISHES.find((x) => x.key === this.wish);
    return w ? w.line : null;
  }

  /* ----------------------------------------------------------------- update */

  update(dtRaw: number) {
    if (this.paused && (this.phase === "play" || this.phase === "finale")) return;
    const dt = Math.min(dtRaw, 0.05);
    this.fade = Math.max(0, this.fade - dt * 1.6);
    this.interactCool = Math.max(0, this.interactCool - dt);
    this.callCool = Math.max(0, this.callCool - dt);
    this.albumPulse = Math.max(0, this.albumPulse - dt * 1.4);

    const live = this.phase === "play" && !this.paused && !this.albumOpen;
    if (live) {
      this.updateClock(dt);
      this.updatePlayer(dt);
      this.updateCats(dt);
      this.updateHens(dt);
      this.updateBelma(dt);
      this.detectInteract();
    } else if (this.phase === "finale" && !this.paused) {
      this.updateFinale(dt);
    } else if (this.phase === "title") {
      this.titleT += dt;
      this.idleCast(dt);
    } else {
      this.idleCast(dt);
    }

    if (!this.paused) this.updateDialogue(dt);
    if (this.toast) {
      this.toast.age += dt;
      if (this.toast.age > 4.6) this.toast = null;
    }
    this.time += dt;
    this.updateCamera(dt);
    this.world.update(dt, this.time);
    this.updateAmbience(dt);
    this.updateConfetti(dt);
  }

  private time = 0;
  private stemStep = -1;

  private updateClock(dt: number) {
    if (this.minutes < 18 * 60) {
      this.minutes = Math.min(18 * 60, this.minutes + dt * 0.2);
      if (this.minutes >= 18 * 60 && !this.late) {
        this.late = true;
        this.audio.duck(1400);
        this.say("Eric", "Six o'clock came and went. That's all right — the cake keeps.");
      }
    }
    const v = clamp((this.minutes - (17 * 60 + 12)) / 48, 0, 1);
    this.world.setHour(v);
  }

  private updatePlayer(dt: number) {
    let ix = 0;
    let iz = 0;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) iz -= 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) iz += 1;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) ix -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) ix += 1;
    const stick = this.hud.stickVector;
    if (stick) {
      ix += stick.x;
      iz += stick.z;
    }
    const mag = Math.min(1, Math.hypot(ix, iz));
    const slow = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight");
    const targetSpeed = mag > 0.06 ? (slow ? 1.15 : 3.05) * mag : 0;
    const accel = targetSpeed > this.player.speed ? 9 : 14;
    this.player.speed += clamp(targetSpeed - this.player.speed, -accel * dt, accel * dt);
    if (this.player.speed < 0.02) this.player.speed = 0;

    if (mag > 0.06) {
      const yaw = this.camYaw;
      const dirX = ix * Math.cos(yaw) + iz * Math.sin(yaw);
      const dirZ = -ix * Math.sin(yaw) + iz * Math.cos(yaw);
      const len = Math.hypot(dirX, dirZ) || 1;
      const nx = dirX / len;
      const nz = dirZ / len;
      const step = this.player.speed * dt;
      const next = this.tryMove(this.player.pos.x, this.player.pos.z, nx * step, nz * step);
      this.player.pos.x = next.x;
      this.player.pos.z = next.z;
      const want = Math.atan2(nx, nz);
      this.player.yaw = this.turnToward(this.player.yaw, want, dt * 9);
      this.player.moveT += dt * (0.6 + this.player.speed / 3);
      this.player.step -= dt * this.player.speed;
      if (this.player.step <= 0) {
        this.player.step = 1.15;
        this.audio.step();
      }
    }

    const gy = this.world.groundAt(this.player.pos.x, this.player.pos.z);
    this.player.pos.y += (gy - this.player.pos.y) * Math.min(1, dt * 12);
    this.kari.root.position.copy(this.player.pos);
    this.kari.root.rotation.y = this.player.yaw;
    this.kari.update(dt, {
      speed: Math.min(1, this.player.speed / 3.05),
      moving: this.player.speed > 0.1,
      t: this.time,
    });
  }

  /** Circle/rect keep-out, with a slide along whichever axis is free. */
  private tryMove(x: number, z: number, dx: number, dz: number): { x: number; z: number } {
    const bounds = this.world.bounds;
    const test = (px: number, pz: number) => {
      if (px < bounds.minX + 1 || px > bounds.maxX - 1 || pz < bounds.minZ + 1 || pz > bounds.maxZ - 1) return true;
      for (const o of this.world.obstacles) {
        if (o.kind === "rect") {
          if (Math.abs(px - o.x) < (o.w ?? 0) / 2 + BODY_R && Math.abs(pz - o.z) < (o.d ?? 0) / 2 + BODY_R) return true;
        } else if (Math.hypot(px - o.x, pz - o.z) < (o.r ?? 0) + BODY_R) {
          return true;
        }
      }
      return false;
    };
    if (!test(x + dx, z + dz)) return { x: x + dx, z: z + dz };
    if (!test(x + dx, z)) return { x: x + dx, z };
    if (!test(x, z + dz)) return { x, z: z + dz };
    return { x, z };
  }

  /** A coarse eight-way breadth-first route; only built once at finale start. */
  private pathTo(start: THREE.Vector3, goal: THREE.Vector3): THREE.Vector3[] {
    const step = 0.5;
    const bounds = this.world.bounds;
    const minX = bounds.minX + 1;
    const minZ = bounds.minZ + 1;
    const cols = Math.floor((bounds.maxX - bounds.minX - 2) / step) + 1;
    const rows = Math.floor((bounds.maxZ - bounds.minZ - 2) / step) + 1;
    const count = cols * rows;
    const id = (x: number, z: number) => z * cols + x;
    const xy = (cell: number) => [cell % cols, Math.floor(cell / cols)] as const;
    const world = (x: number, z: number) => ({ x: minX + x * step, z: minZ + z * step });
    const blocked = (x: number, z: number) => {
      const p = world(x, z);
      for (const o of this.world.obstacles) {
        if (o.kind === "rect") {
          if (Math.abs(p.x - o.x) < (o.w ?? 0) / 2 + BODY_R && Math.abs(p.z - o.z) < (o.d ?? 0) / 2 + BODY_R) return true;
        } else if (Math.hypot(p.x - o.x, p.z - o.z) < (o.r ?? 0) + BODY_R) {
          return true;
        }
      }
      return false;
    };

    const cellOf = (p: THREE.Vector3) => [
      Math.max(0, Math.min(cols - 1, Math.round((p.x - minX) / step))),
      Math.max(0, Math.min(rows - 1, Math.round((p.z - minZ) / step))),
    ] as const;
    const [sx, sz] = cellOf(start);
    const [gx, gz] = cellOf(goal);
    const startId = id(sx, sz);
    const goalId = id(gx, gz);
    const previous = new Int32Array(count);
    previous.fill(-2);
    previous[startId] = -1;
    const queue = new Int32Array(count);
    let head = 0;
    let tail = 0;
    queue[tail++] = startId;
    const dirs = [
      [1, 0], [-1, 0], [0, 1], [0, -1],
      [1, 1], [1, -1], [-1, 1], [-1, -1],
    ] as const;

    while (head < tail && previous[goalId] === -2) {
      const current = queue[head++];
      const [x, z] = xy(current);
      for (const [dx, dz] of dirs) {
        const nx = x + dx;
        const nz = z + dz;
        if (nx < 0 || nx >= cols || nz < 0 || nz >= rows || blocked(nx, nz)) continue;
        if (dx && dz && (blocked(x + dx, z) || blocked(x, z + dz))) continue;
        const next = id(nx, nz);
        if (previous[next] !== -2) continue;
        previous[next] = current;
        queue[tail++] = next;
      }
    }

    if (previous[goalId] === -2) return [goal.clone()];
    const reversed: number[] = [];
    for (let cell = goalId; cell !== startId; cell = previous[cell]) reversed.push(cell);
    reversed.reverse();
    const path = reversed.map((cell) => {
      const [x, z] = xy(cell);
      const p = world(x, z);
      return new THREE.Vector3(p.x, this.world.groundAt(p.x, p.z), p.z);
    });
    path.push(goal.clone());
    return path;
  }

  private turnToward(from: number, to: number, max: number) {
    let diff = ((to - from + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    if (Math.abs(diff) > max) diff = Math.sign(diff) * max;
    return from + diff;
  }

  /* -------------------------------------------------------------------- cats */

  private updateCats(dt: number) {
    const t = this.time;
    for (const c of this.cats) {
      const dist = Math.hypot(c.pos.x - this.player.pos.x, c.pos.z - this.player.pos.z);

      if (!c.met && dist < 4.2) {
        c.met = true;
        this.notify(`${c.name} — ${c.spot}. ${c.quirk}`);
        this.audio.motif(MOTIF[c.key] ?? 0, false);
        this.albumPulse = 1;
      }

      if (!c.found) {
        if (c.mode === "brothers" && dist < 3.2 && this.player.speed > 0.55) {
          c.bolt = Math.max(c.bolt, 1.5);
          const dx = c.pos.x - this.player.pos.x;
          const dz = c.pos.z - this.player.pos.z;
          const len = Math.hypot(dx, dz) || 1;
          c.target = new THREE.Vector3(c.pos.x + (dx / len) * 3.4, 0, c.pos.z + (dz / len) * 3.4);
        }
        if (c.mode === "shy" && dist < 5.6 && this.player.speed > 1.9) {
          c.bolt = Math.max(c.bolt, 1.6);
          const dx = c.pos.x - this.player.pos.x;
          const dz = c.pos.z - this.player.pos.z;
          const len = Math.hypot(dx, dz) || 1;
          c.target = new THREE.Vector3(c.pos.x + (dx / len) * 2.8, 0, c.pos.z + (dz / len) * 2.8);
        }
        if (c.mode === "hidden") {
          const still = dist < 3.8 && this.player.speed < 0.35;
          c.peek = clamp(c.peek + (still ? dt : -dt * 1.6), 0, 2);
          if (c.peek >= 1.2 && c.sit > 0.1) {
            c.sit = 0;
            c.hop = 0.35;
            this.audio.meow(1.25, true);
          }
        }
      } else {
        c.peek = 0;
      }

      if (c.bolt > 0) {
        c.bolt -= dt;
        c.sit = Math.max(0, c.sit - dt * 3);
      }

      if (c.mode === "still") {
        if (c.key === "garfield" && c.found) c.sit = 1;
      } else if (!c.found && c.bolt <= 0) {
        c.timer -= dt;
        if (!c.target && c.timer <= 0) {
          const a = Math.random() * Math.PI * 2;
          const r = 1.2 + Math.random() * 3.2;
          c.target = new THREE.Vector3(c.home.x + Math.cos(a) * r, 0, c.home.z + Math.sin(a) * r);
          c.timer = 2.6 + Math.random() * 4;
        }
      }

      let moving = false;
      if (c.target && (!c.found || c.mode === "still")) {
        const dx = c.target.x - c.pos.x;
        const dz = c.target.z - c.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.25) {
          c.target = null;
        } else {
          const sp = c.bolt > 0 ? 2.9 : c.peek > 0 ? 0.8 : 0.62;
          const step = Math.min(d, sp * dt);
          c.pos.x += (dx / d) * step;
          c.pos.z += (dz / d) * step;
          c.yaw = this.turnToward(c.yaw, Math.atan2(dx, dz), dt * 7);
          c.move = sp / 2.9;
          moving = true;
          c.sit = Math.max(0, c.sit - dt * 4);
        }
      }
      if (!moving) c.move = 0;

      // keep out of the pond and inside the meadow
      const pondDX = c.pos.x - 12;
      const pondDZ = c.pos.z - 9;
      if (Math.hypot(pondDX, pondDZ) < 5.6) {
        const l = Math.hypot(pondDX, pondDZ) || 1;
        c.pos.x += (pondDX / l) * dt * 2.4;
        c.pos.z += (pondDZ / l) * dt * 2.4;
      }

      c.hop = Math.max(0, c.hop - dt);
      const bob = c.hop > 0 ? Math.sin((0.35 - c.hop) * 22) * 0.12 : 0;
      c.fig.root.position.set(c.pos.x, c.pos.y + bob, c.pos.z);
      c.fig.root.rotation.y = c.yaw;
      c.fig.update(dt, { speed: c.move, moving, t, sit: c.key === "pree" && c.peek < 1.2 && !c.found ? 1 : c.sit });
    }
  }

  private updateHens(dt: number) {
    const t = this.time;
    for (const h of this.hens) {
      const dist = Math.hypot(h.pos.x - this.player.pos.x, h.pos.z - this.player.pos.z);
      let moving = false;
      let speed = 0;

      if (!h.found) {
        if (dist < 2.5 && h.panic <= 0) {
          h.panic = 1.1;
          const dx = h.pos.x - this.player.pos.x;
          const dz = h.pos.z - this.player.pos.z;
          const l = Math.hypot(dx, dz) || 1;
          h.target = new THREE.Vector3(h.pos.x + (dx / l) * 1.9, 0, h.pos.z + (dz / l) * 1.9);
          this.audio.cluck(0.95 + Math.random() * 0.2);
        }
        h.panic = Math.max(0, h.panic - dt);
        h.timer -= dt;
        if (!h.target && h.timer <= 0) {
          const pen = this.world.pen;
          const r = 0.8 + Math.random() * 2.4;
          // Shuffle around home, biased away from the run. A loose hen should
          // never drift into the pen on her own, or the herding puzzle would
          // finish itself while the player is off finding cats.
          const away = Math.atan2(h.home.z - pen.z, h.home.x - pen.x);
          const nearRun = Math.hypot(h.home.x - pen.x, h.home.z - pen.z) < pen.r + 4;
          const a = nearRun ? away + (Math.random() - 0.5) * 1.7 : Math.random() * Math.PI * 2;
          h.target = new THREE.Vector3(h.home.x + Math.cos(a) * r, 0, h.home.z + Math.sin(a) * r);
          h.timer = 2 + Math.random() * 3.5;
        }
      } else {
        h.timer -= dt;
        if (!h.target && h.timer <= 0) {
          const a = Math.random() * Math.PI * 2;
          const r = Math.random() * 1.8;
          h.target = new THREE.Vector3(this.world.pen.x + Math.cos(a) * r, 0, this.world.pen.z + Math.sin(a) * r);
          h.timer = 2.4 + Math.random() * 3;
        }
      }

      if (h.target) {
        const dx = h.target.x - h.pos.x;
        const dz = h.target.z - h.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.22) h.target = null;
        else {
          speed = h.found ? 0.38 : h.panic > 0 ? 2.0 : 1.6;
          const step = Math.min(d, speed * dt);
          const nx = h.pos.x + (dx / d) * step;
          const nz = h.pos.z + (dz / d) * step;
          // The run fence holds: a loose hen only crosses into the pen when
          // something is actually sending her there (the dog's drive or a
          // deliberate shoo), never while she is just pecking about.
          const pen = this.world.pen;
          const at = (x: number, z: number) => Math.hypot(x - pen.x, z - pen.z) < pen.r - 0.4;
          if (!h.found && at(nx, nz) && !at(dx + h.pos.x, dz + h.pos.z)) {
            h.target = null;
            h.timer = 0.8 + Math.random() * 1.6;
          } else {
            h.pos.x = nx;
            h.pos.z = nz;
            h.yaw = this.turnToward(h.yaw, Math.atan2(dx, dz), dt * 8);
            moving = true;
          }
        }
      }
      h.move += (Math.min(1, speed / 2) - h.move) * Math.min(1, dt * 8);

      if (!h.found && Math.hypot(h.pos.x - this.world.pen.x, h.pos.z - this.world.pen.z) < this.world.pen.r - 0.4) {
        this.foundHen(h);
      }
      h.fig.root.position.set(h.pos.x, 0, h.pos.z);
      h.fig.root.rotation.y = h.yaw;
      h.fig.update(dt, { speed: h.move, moving, t });
    }
  }

  private updateBelma(dt: number) {
    const b = this.belma;
    let target: THREE.Vector3;
    let maxSpeed = 4.4;
    if (b.mode === "herd") {
      b.timer -= dt;
      const loose = this.hens.filter((h) => !h.found);
      let cx = 0;
      let cz = 0;
      for (const h of loose) {
        cx += h.pos.x;
        cz += h.pos.z;
      }
      const n = Math.max(1, loose.length);
      target = new THREE.Vector3(cx / n, 0, cz / n);
      maxSpeed = 5.2;
      // driving: anything close to the dog turns and runs for the run
      for (const h of loose) {
        if (Math.hypot(h.pos.x - b.pos.x, h.pos.z - b.pos.z) < 4.2) {
          const jitter = Math.sin(h.pos.x * 3.1 + h.pos.z) * 1.1;
          h.target = new THREE.Vector3(this.world.pen.x + jitter, 0, this.world.pen.z);
          h.panic = 1.2;
        }
      }
      if (loose.length === 0 || b.timer <= 0) {
        b.mode = "follow";
        this.audio.pant();
      }
    } else {
      const behind = this.player.yaw + Math.PI - 0.55;
      target = new THREE.Vector3(this.player.pos.x + Math.sin(behind) * 1.5, 0, this.player.pos.z + Math.cos(behind) * 1.5);
      const far = b.pos.distanceTo(this.player.pos);
      maxSpeed = far > 8 ? 6.4 : 4.2;
      if (far > 14) {
        b.pos.copy(target);
      }
    }
    const dx = target.x - b.pos.x;
    const dz = target.z - b.pos.z;
    const d = Math.hypot(dx, dz);
    const want = d > 0.3 ? Math.min(maxSpeed, d * 2.6) : 0;
    b.move += clamp(want - b.move, -dt * 9, dt * 9);
    if (d > 0.05) {
      b.pos.x += (dx / d) * b.move * dt;
      b.pos.z += (dz / d) * b.move * dt;
      b.yaw = this.turnToward(b.yaw, Math.atan2(dx, dz), dt * 8);
    } else {
      // at rest, turn to face wherever Kari is looking
      b.yaw = this.turnToward(b.yaw, this.player.yaw, dt * 4);
    }
    b.fig.root.position.set(b.pos.x, this.world.groundAt(b.pos.x, b.pos.z), b.pos.z);
    b.fig.root.rotation.y = b.yaw;
    b.fig.update(dt, { speed: Math.min(1, b.move / 6), moving: b.move > 0.25, t: this.time });
  }

  private idleCast(dt: number) {
    const t = this.time;
    this.kari.root.position.copy(this.player.pos);
    this.kari.root.rotation.y = this.player.yaw;
    this.kari.update(dt, { speed: 0, moving: false, t });
    this.eric.update(dt, { speed: 0, moving: false, t });
    this.belma.fig.update(dt, { speed: 0, moving: false, t });
    for (const c of this.cats) c.fig.update(dt, { speed: 0, moving: false, t, sit: c.sit });
    for (const h of this.hens) h.fig.update(dt, { speed: 0.15, moving: false, t });
  }

  /* ------------------------------------------------------------ interactions */

  private detectInteract() {
    const p = this.player.pos;
    const near = (v: THREE.Vector3, r: number) => Math.hypot(v.x - p.x, v.z - p.z) <= r;
    let best: Interact = { kind: "none" };
    let bestDist = Infinity;

    const lasagna = this.world.spots.lasagna;
    if (!this.carry && near(new THREE.Vector3(lasagna.x, 0, lasagna.z), 2.1)) {
      best = { kind: "lasagna" };
      bestDist = 0;
    }
    const wand = this.world.spots.wand;
    if (!this.carry && near(new THREE.Vector3(wand.x, 0, wand.z), 2.3)) {
      const d = Math.hypot(wand.x - p.x, wand.z - p.z);
      if (d < bestDist) {
        best = { kind: "wand" };
        bestDist = d;
      }
    }

    for (const c of this.cats) {
      if (c.found) continue;
      const d = Math.hypot(c.pos.x - p.x, c.pos.z - p.z);
      const reach = c.mode === "hidden" ? 2.6 : 2.5;
      if (d > reach || d >= bestDist) continue;
      const locked = c.mode === "hidden" && c.peek < 1.2;
      const action: "pet" | "feed" | "wave" | "pickup" | "hint" = locked
        ? "hint"
        : c.key === "garfield"
          ? this.carry === "lasagna"
            ? "feed"
            : "hint"
          : c.key === "pheoby"
            ? this.carry === "wand"
              ? "wave"
              : "hint"
            : c.mode === "brothers"
              ? "hint"
              : "pet";
      const verb =
        action === "feed"
          ? "feed garfield"
          : action === "wave"
            ? "wave wand"
            : action === "pet"
              ? c.key === "pree"
                ? "pick up"
                : `pet ${c.name.split(" ")[0].toLowerCase()}`
              : "look";
      best = { kind: "cat", cat: c, verb, action };
      bestDist = d;
    }

    for (const h of this.hens) {
      if (h.found) continue;
      const d = Math.hypot(h.pos.x - p.x, h.pos.z - p.z);
      if (d > 2.4 || d >= bestDist) continue;
      best = { kind: "hen", hen: h };
      bestDist = d;
    }

    this.interact = best;
  }

  private doCat(it: Extract<Interact, { kind: "cat" }>) {
    const c = it.cat;
    if (it.action === "hint") {
      this.audio.click();
      if (c.mode === "hidden") this.notify("Something small is in the reeds. Stand still and let it peek.");
      else if (c.key === "garfield") this.notify("Garfield is not moving without lasagna. The slice is on the porch table.");
      else if (c.key === "pheoby") this.notify("Pheoby ignores hands. The feather wand is at the hay barn.");
      else if (c.mode === "brothers") this.notify("Get close to both brothers, then call them together.");
      else this.notify(`${c.name} is not ready. Try moving slowly.`);
      return;
    }
    if (it.action === "feed") {
      this.carry = null;
      this.gatherCat(c);
      this.audio.pickup();
      this.notify("Garfield takes the lasagna and follows you to the porch.");
      return;
    }
    if (it.action === "wave") {
      this.carry = null;
      this.gatherCat(c);
      this.notify("Pheoby watches the feather, hops down, and pads over.");
      return;
    }
    if (c.key === "frank") {
      c.pets += 1;
      this.audio.pet();
      this.audio.purr();
      if (c.pets >= 3) {
        this.gatherCat(c);
        this.notify("Three. Frank is satisfied, and yours.");
      } else {
        this.notify(`Frank counts: ${c.pets} of 3.`);
      }
      return;
    }
    this.audio.pet();
    this.audio.meow(c.key === "pree" ? 1.4 : 1.05, c.key === "pree");
    this.gatherCat(c);
  }

  private gatherCat(c: CatActor) {
    if (c.found) return;
    c.found = true;
    c.met = true;
    c.sit = 1;
    c.fig.setFound(true);
    c.target = null;
    this.foundCats += 1;
    this.audio.motif(MOTIF[c.key] ?? 0, c.key === "pree");
    this.notify(`${c.name} is in. ${this.foundCats + this.foundHens} of 16.`);
    this.haptic(12);
    this.albumPulse = 1;
    if (this.foundCats + this.foundHens === 16) this.readyForCake();
  }

  private foundHen(h: HenActor) {
    if (h.found) return;
    h.found = true;
    h.fig.setFound(true);
    this.foundHens += 1;
    this.audio.cooped();
    this.audio.motif(MOTIF[h.key] ?? 0, h.key === "rambo");
    this.notify(`${h.name} is in the run. ${this.foundCats + this.foundHens} of 16.`);
    this.haptic(8);
    this.albumPulse = 1;
    if (this.foundCats + this.foundHens === 16) this.readyForCake();
  }

  private shoo(h: HenActor) {
    const dx = h.pos.x - this.player.pos.x;
    const dz = h.pos.z - this.player.pos.z;
    const l = Math.hypot(dx, dz) || 1;
    h.target = new THREE.Vector3(h.pos.x + (dx / l) * 2.6, 0, h.pos.z + (dz / l) * 2.6);
    h.panic = 1.4;
    this.audio.shoo();
    this.audio.cluck(0.9 + Math.random() * 0.3);
    this.notify("Shoo. She scoots — herd them down the run toward the coop.");
  }

  /* ------------------------------------------------------------------ finale */

  private readyForCake() {
    if (this.phase !== "play") return;
    this.phase = "finale";
    this.onPhase("finale");
    this.audio.duck(1200);
    this.audio.setStems({ counter: true, drone: true });
    this.audio.fanfare();
    this.finalTarget.set(this.world.spots.finaleKari.x, this.world.spots.finaleKari.y, this.world.spots.finaleKari.z);
    this.finalPath = this.pathTo(this.player.pos, this.finalTarget);
    this.finalPathIndex = 0;
    this.carry = null;
    this.say("Eric", "Everyone's in. That's a birthday.");
    this.say("Kari", "Forty-one candles. You counted twice, didn't you.");
    this.say("Eric", "Hold the button to breathe in. Let go when you're ready.");
  }

  private updateFinale(dt: number) {
    const p = this.player.pos;
    if (this.finaleStage === "walk") {
      const target = this.finalPath[this.finalPathIndex] ?? this.finalTarget;
      const dx = target.x - p.x;
      const dz = target.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.18) {
        const step = Math.min(d, 2.6 * dt);
        p.x += (dx / d) * step;
        p.z += (dz / d) * step;
        p.y += (this.world.groundAt(p.x, p.z) - p.y) * Math.min(1, dt * 12);
        this.player.yaw = this.turnToward(this.player.yaw, Math.atan2(dx, dz), dt * 8);
        this.player.speed = 2.6;
      } else if (this.finalPathIndex < this.finalPath.length) {
        this.finalPathIndex++;
        if (this.finalPathIndex >= this.finalPath.length) this.finaleStage = "talk";
      } else {
        this.player.speed = 0;
        p.y += (this.finalTarget.y - p.y) * Math.min(1, dt * 8);
        this.player.yaw = this.turnToward(
          this.player.yaw,
          Math.atan2(this.world.cakeTop.x - p.x, this.world.cakeTop.z - p.z),
          dt * 3,
        );
        this.finaleStage = "talk";
      }
    } else {
      this.player.speed = 0;
      p.y += (this.finalTarget.y - p.y) * Math.min(1, dt * 8);
      this.player.yaw = this.turnToward(
        this.player.yaw,
        Math.atan2(this.world.cakeTop.x - p.x, this.world.cakeTop.z - p.z),
        dt * 3,
      );
    }
    this.kari.root.position.copy(p);
    this.kari.root.rotation.y = this.player.yaw;
    this.kari.update(dt, { speed: Min01(this.player.speed / 2.6), moving: this.player.speed > 0.1, t: this.time });
    this.eric.update(dt, { speed: 0, moving: false, t: this.time });

    for (const c of this.cats) c.fig.update(dt, { speed: 0, moving: false, t: this.time, sit: 1 });
    for (const h of this.hens) h.fig.update(dt, { speed: 0.1, moving: false, t: this.time });

    if (this.finaleStage === "talk" && !this.line && this.queue.length === 0) {
      this.finaleStage = "blow";
    }

    if (this.holding) this.breath = Math.min(1, this.breath + dt / 0.55);
    if (this.blowing) {
      this.extinguished = Math.min(this.world.flames.length, this.extinguished + dt * 14);
      for (let i = 0; i < this.world.flames.length; i++) {
        const shouldShow = i >= Math.floor(this.extinguished);
        if (this.world.flames[i].visible !== shouldShow) {
          this.world.flames[i].visible = shouldShow;
          if (i % 3 === 0) this.audio.pop();
        }
      }
      if (this.extinguished >= this.world.flames.length) {
        this.blowing = false;
        this.finaleStage = "done";
            this.audio.fanfare();
        this.audio.reprise();
        this.burstConfetti();
        this.say("Eric", "Every one. That's forty-one, and a very good year coming.");
        this.phase = "wish";
        this.onPhase("wish");
      }
    }
  }

  /* ---------------------------------------------------------------- dialogue */

  private say(who: string, text: string, onDone?: () => void) {
    this.queue.push({ who, text, onDone });
    if (!this.line) this.next();
  }

  private next() {
    const l = this.queue.shift();
    if (!l) {
      this.line = null;
      return;
    }
    this.line = { who: l.who, text: l.text, shown: 0, onDone: l.onDone };
    this.audio.duck(1600);
  }

  private advanceLine() {
    if (!this.line) return;
    if (this.line.shown < this.line.text.length) {
      this.line.shown = this.line.text.length;
      return;
    }
    const done = this.line.onDone;
    this.line = null;
    if (done) done();
    this.next();
  }

  private updateDialogue(dt: number) {
    if (!this.line) {
      if (this.queue.length) this.next();
      return;
    }
    if (this.line.shown < this.line.text.length) {
      this.line.shown = Math.min(this.line.text.length, this.line.shown + dt * 62);
      if (this.line.shown >= this.line.text.length) this.autoT = 3.6;
    } else {
      this.autoT -= dt;
      if (this.autoT <= 0) this.advanceLine();
    }
  }

  private autoT = 0;

  private notify(text: string) {
    this.toast = { text, age: 0 };
  }

  /* ------------------------------------------------------------------ camera */

  private updateCamera(dt: number) {
    if (this.freeCam) {
      this.camPos.copy(this.freeCam.pos);
      this.camLook.copy(this.freeCam.look);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      return;
    }
    const damp = 1 - Math.exp(-dt * 5.2);
    if (this.phase === "title") {
      const a = this.titleT * 0.09 + 0.5;
      const target = new THREE.Vector3(-5.5, 1.8, -2.0);
      const pos = new THREE.Vector3(target.x + Math.sin(a) * 16, 10.6, target.z + Math.cos(a) * 16);
      this.camPos.lerp(pos, 1 - Math.exp(-dt * 2));
      this.camLook.lerp(target, damp);
    } else if (this.phase === "finale" || this.phase === "wish" || this.phase === "end") {
      const cake = this.world.cakeTop;
      // stand in the yard, under the porch roof, and frame Kari, the cake, Eric
      const wide = this.phase === "end";
      const pos = new THREE.Vector3(cake.x + (wide ? 5.6 : 4.6), cake.y + (wide ? 2.2 : 1.5), cake.z + (wide ? 6.4 : 4.2));
      this.camPos.lerp(pos, 1 - Math.exp(-dt * 2.2));
      this.camLook.lerp(new THREE.Vector3(cake.x, cake.y - 0.12, cake.z), damp);
    } else {
      const target = new THREE.Vector3(this.player.pos.x, this.player.pos.y + 0.98, this.player.pos.z);

      // Keys turn the camera as well as the thumb does, so a keyboard player can
      // look around without a pointer.
      let keyTurn = 0;
      if (this.keys.has("KeyJ")) keyTurn += 1;
      if (this.keys.has("KeyL")) keyTurn -= 1;
      if (keyTurn !== 0) {
        this.camYaw = wrapPi(this.camYaw + keyTurn * dt * 2.1);
        this.manualCam = 0;
      }

      // While she runs forward and the player is not steering, ease the camera
      // back behind her. Never while the thumb is dragging a turn, or the two
      // would fight each other.
      this.manualCam += dt;
      const stick = this.hud.stickVector;
      const stickX = stick ? Math.abs(stick.x) : 0;
      if (this.player.speed > 0.7 && this.manualCam > 0.55 && stickX < 0.35) {
        const diff = wrapPi(this.player.yaw + Math.PI - this.camYaw);
        this.camYaw = wrapPi(this.camYaw + diff * Math.min(1, dt * 1.6));
      }

      const yaw = this.camYaw;
      // a low, close angle: the eye sits near the character's shoulder and the
      // sky stays in frame, the way a life-sim camera frames a person
      const dist = 3.95;
      const height = 1.62;
      const desired = new THREE.Vector3(target.x + Math.sin(yaw) * dist, target.y + height, target.z + Math.cos(yaw) * dist);
      // Rather than hoisting the camera over the farmhouse, pull it in toward
      // her: climbing made the whole world snap to a bird's-eye view.
      const inHouse = desired.x > -18 && desired.x < 0.4 && desired.z > -18.5 && desired.z < -6.2;
      if (inHouse) {
        desired.lerp(target, 0.5);
        desired.y += 0.45;
      }
      const safePosition = this.keepCameraOutsideObstacles(target, desired);
      this.camPos.lerp(safePosition, damp);
      // Smooth follow can otherwise sweep the camera through a wall while it
      // turns, even when the destination itself is clear.
      this.camPos.copy(this.keepCameraOutsideObstacles(target, this.camPos));
      this.camLook.lerp(target, damp);
    }
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  /**
   * Pull the follow camera in before its horizontal path crosses a building or
   * trunk. The play-space obstacles are 2D footprints; at the follow-camera
   * height those footprints also cover the farmhouse walls and tree canopies.
   */
  private keepCameraOutsideObstacles(target: THREE.Vector3, desired: THREE.Vector3): THREE.Vector3 {
    const dx = desired.x - target.x;
    const dz = desired.z - target.z;
    const length = Math.hypot(dx, dz);
    if (length < 1e-4) return desired;

    const radius = 0.18;
    let firstHit = 1;
    for (const obstacle of this.world.obstacles) {
      let entry = Infinity;
      if (obstacle.kind === "rect") {
        const minX = obstacle.x - (obstacle.w ?? 0) / 2 - radius;
        const maxX = obstacle.x + (obstacle.w ?? 0) / 2 + radius;
        const minZ = obstacle.z - (obstacle.d ?? 0) / 2 - radius;
        const maxZ = obstacle.z + (obstacle.d ?? 0) / 2 + radius;
        let near = 0;
        let far = 1;
        for (const [origin, direction, min, max] of [
          [target.x, dx, minX, maxX],
          [target.z, dz, minZ, maxZ],
        ]) {
          if (Math.abs(direction) < 1e-8) {
            if (origin < min || origin > max) {
              near = Infinity;
              break;
            }
            continue;
          }
          let a = (min - origin) / direction;
          let b = (max - origin) / direction;
          if (a > b) [a, b] = [b, a];
          near = Math.max(near, a);
          far = Math.min(far, b);
          if (near > far) {
            near = Infinity;
            break;
          }
        }
        if (far >= 0 && near <= 1) entry = Math.max(0, near);
      } else {
        // The pond's bank is low enough to see over; its movement collider is
        // not a camera obstruction.
        if ((obstacle.r ?? 0) > 4) continue;
        const ox = target.x - obstacle.x;
        const oz = target.z - obstacle.z;
        const r = (obstacle.r ?? 0) + radius;
        const a = dx * dx + dz * dz;
        const b = 2 * (ox * dx + oz * dz);
        const c = ox * ox + oz * oz - r * r;
        const discriminant = b * b - 4 * a * c;
        if (discriminant >= 0) {
          const root = Math.sqrt(discriminant);
          const near = (-b - root) / (2 * a);
          const far = (-b + root) / (2 * a);
          if (far >= 0 && near <= 1) entry = Math.max(0, near);
        }
      }
      if (entry < firstHit) firstHit = entry;
    }

    if (firstHit >= 1) return desired;
    const safeT = Math.max(0, firstHit - 0.28 / length);
    return new THREE.Vector3(target.x + dx * safeT, desired.y, target.z + dz * safeT);
  }

  /** A fixed camera, for inspection shots and stills. */
  debugCam(pos: [number, number, number], look: [number, number, number]) {
    this.freeCam = { pos: new THREE.Vector3(...pos), look: new THREE.Vector3(...look) };
  }

  clearDebugCam() {
    this.freeCam = null;
  }

  private freeCam: { pos: THREE.Vector3; look: THREE.Vector3 } | null = null;
  /** Seconds since the last manual camera input; gates the auto-recentre. */
  private manualCam = 99;

  /** Swing the camera. A full turn, so the view can go anywhere around her. */
  orbit(deltaX: number) {
    this.camYaw = wrapPi(this.camYaw - deltaX * 0.0065);
    this.manualCam = 0;
  }

  /* -------------------------------------------------------------------- view */

  resize(w: number, h: number, dpr: number) {
    this.renderer.setPixelRatio(Math.min(dpr, 2));
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = `${w}px`;
    this.renderer.domElement.style.height = `${h}px`;
    this.camera.aspect = w / h;
    this.camera.fov = w < 520 ? 52 : 42;
    this.camera.updateProjectionMatrix();
  }

  render() {
    this.renderer.render(this.scene, this.camera);
    this.hud.draw(this.hudModel());
  }

  private projected(v: THREE.Vector3): { x: number; y: number } | null {
    const p = v.clone().project(this.camera);
    if (p.z > 1 || p.z < -1) return null;
    return { x: (p.x * 0.5 + 0.5) * this.hud.width, y: (-p.y * 0.5 + 0.5) * this.hud.height };
  }

  private hudModel(): HudModel {
    const tags: HudTag[] = [];
    const addTag = (pos: THREE.Vector3, label: string, tone: HudTag["tone"], height: number) => {
      const v = new THREE.Vector3(pos.x, pos.y + height, pos.z);
      const toCam = new THREE.Vector3().subVectors(this.camera.position, v);
      const forward = new THREE.Vector3();
      this.camera.getWorldDirection(forward);
      if (toCam.dot(forward) <= 0) return;
      const p = this.projected(v);
      if (!p) return;
      if (p.x < -40 || p.x > this.hud.width + 40 || p.y < -20 || p.y > this.hud.height + 20) return;
      tags.push({ x: p.x, y: p.y, label, tone });
    };

    if (this.phase === "play") {
      for (const c of this.cats) {
        const d = c.pos.distanceTo(this.player.pos);
        if (d > 13) continue;
        addTag(c.pos, c.name, c.found ? "found" : c.met ? "met" : "wild", c.fig.metres + 0.22);
      }
      for (const h of this.hens) {
        const d = h.pos.distanceTo(this.player.pos);
        if (d > 10) continue;
        addTag(h.pos, h.found ? h.name : "hen", h.found ? "found" : "wild", h.fig.metres + 0.16);
      }
      addTag(this.belma.fig.root.position, "Belma", "friend", this.belma.fig.metres + 0.2);
    }

    let hint: { x: number; y: number } | null = null;
    if (this.phase === "play") {
      const target = this.cats.find((c) => !c.found) ?? null;
      if (target) {
        const d = target.pos.distanceTo(this.player.pos);
        if (d > 2.6) {
          const p = this.projected(new THREE.Vector3(target.pos.x, target.pos.y + target.fig.metres + 0.55, target.pos.z));
          if (p) hint = p;
        }
      }
    }

    const joy = this.hud.stickState;
    return {
      phase: this.phase,
      paused: this.paused,
      clock: this.clockLabel(),
      late: this.late,
      catsFound: this.foundCats,
      catsTotal: 7,
      hensFound: this.foundHens,
      hensTotal: 9,
      verb: this.interact.kind === "none" ? null : verbLabel(this.interact),
      verbKind:
        this.interact.kind === "lasagna" || this.interact.kind === "wand"
          ? "take"
          : this.interact.kind === "hen"
            ? "shoo"
            : this.interact.kind === "cat"
              ? this.interact.action === "wave"
                ? "wave"
                : this.interact.action === "feed"
                  ? "feed"
                  : this.interact.action === "hint"
                    ? "hint"
                    : "pet"
              : "none",
      callReady: this.callCool <= 0,
      callCool: 1 - clamp(this.callCool / 9, 0, 1),
      dialogue: this.line ? { who: this.line.who, text: this.line.text, shown: Math.floor(this.line.shown) } : null,
      toast: this.toast,
      tags,
      breath: this.breath,
      holding: this.holding,
      candlesLeft: Math.max(0, this.world.flames.length - Math.floor(this.extinguished)),
      joy,
      albumPulse: this.albumPulse,
      hint,
      fade: this.fade,
    };
  }

  private clockLabel(): string {
    const total = Math.floor(this.minutes);
    const h24 = Math.floor(total / 60);
    const m = total % 60;
    const h12 = h24 > 12 ? h24 - 12 : h24;
    return `${h12}:${String(m).padStart(2, "0")} ${h24 >= 12 ? "PM" : "AM"}`;
  }

  /* ---------------------------------------------------------------- ambience */

  private updateAmbience(dt: number) {
    const v = clamp((this.minutes - (17 * 60 + 12)) / 48, 0, 1);
    const pond = clamp(1 - Math.hypot(this.player.pos.x - 12, this.player.pos.z - 9) / 16, 0, 1);
    const coop = clamp(1 - Math.hypot(this.player.pos.x + 12, this.player.pos.z - 4) / 14, 0, 1);
    this.audio.updateAmbience(dt, {
      wind: 0.42 + Math.sin(this.time * 0.2) * 0.2,
      dusk: v,
      pond,
      coop,
      coopPan: clamp((this.player.pos.x + 12) / 12, -1, 1),
    });
    if (this.phase === "play") {
      const progress = (this.foundCats + this.foundHens) / 16;
      const step = progress > 0.85 ? 2 : progress > 0.5 ? 1 : 0;
      if (step !== this.stemStep) {
        this.stemStep = step;
        this.audio.setStems({ melody: true, counter: step >= 1, drone: step >= 2 });
      }
    }
  }

  /* ----------------------------------------------------------------- rewards */

  private haptic(ms: number) {
    try {
      if (navigator.vibrate) navigator.vibrate(ms);
    } catch {
      /* no haptics, no problem */
    }
  }

  private burstConfetti() {
    this.clearConfetti();
    const count = 220;
    const positions = new Float32Array(count * 3);
    const colours = new Float32Array(count * 3);
    const vel = new Float32Array(count * 3);
    const cake = this.world.cakeTop;
    const palette = [0xe8a7b4, 0x9fc0d8, 0xf2d98b, 0xb7a5d6, 0xcbe0a8, 0xfdf6e9];
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      positions[i * 3] = cake.x + (Math.random() - 0.5) * 1.2;
      positions[i * 3 + 1] = cake.y + 0.3 + Math.random() * 0.6;
      positions[i * 3 + 2] = cake.z + (Math.random() - 0.5) * 1.2;
      const a = Math.random() * Math.PI * 2;
      const sp = 1.6 + Math.random() * 3.4;
      vel[i * 3] = Math.cos(a) * sp * 0.5;
      vel[i * 3 + 1] = 2.6 + Math.random() * 3.2;
      vel[i * 3 + 2] = Math.sin(a) * sp * 0.5;
      c.set(palette[i % palette.length]);
      colours[i * 3] = c.r;
      colours[i * 3 + 1] = c.g;
      colours[i * 3 + 2] = c.b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(colours, 3));
    const mat = new THREE.PointsMaterial({ size: 0.11, vertexColors: true, transparent: true, opacity: 1, depthWrite: false });
    const points = new THREE.Points(geo, mat);
    this.scene.add(points);
    this.confetti = points;
    this.confettiVel = vel;
    this.confettiLife = 3.4;
  }

  private updateConfetti(dt: number) {
    if (!this.confetti || !this.confettiVel) return;
    this.confettiLife -= dt;
    const pos = this.confetti.geometry.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    for (let i = 0; i < pos.count; i++) {
      this.confettiVel[i * 3 + 1] -= 5.4 * dt;
      arr[i * 3] += this.confettiVel[i * 3] * dt;
      arr[i * 3 + 1] += this.confettiVel[i * 3 + 1] * dt;
      arr[i * 3 + 2] += this.confettiVel[i * 3 + 2] * dt;
      if (arr[i * 3 + 1] < 0.05) {
        arr[i * 3 + 1] = 0.05;
        this.confettiVel[i * 3 + 1] *= -0.24;
        this.confettiVel[i * 3] *= 0.6;
        this.confettiVel[i * 3 + 2] *= 0.6;
      }
    }
    pos.needsUpdate = true;
    (this.confetti.material as THREE.PointsMaterial).opacity = clamp(this.confettiLife, 0, 1);
    if (this.confettiLife <= 0) this.clearConfetti();
  }

  private clearConfetti() {
    if (!this.confetti) return;
    this.scene.remove(this.confetti);
    this.confetti.geometry.dispose();
    (this.confetti.material as THREE.Material).dispose();
    this.confetti = null;
    this.confettiVel = null;
  }
}

function Min01(v: number) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function verbLabel(it: Interact): string {
  switch (it.kind) {
    case "lasagna":
      return "take lasagna";
    case "wand":
      return "take wand";
    case "hen":
      return "shoo";
    case "cat":
      return it.verb;
    default:
      return "";
  }
}
