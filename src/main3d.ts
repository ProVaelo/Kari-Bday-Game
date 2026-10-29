/**
 * Boot: canvases, wiring, the frame loop.
 *
 * The 3D scene and the HUD are separate canvases stacked on top of each other —
 * the scene at device resolution, the HUD at CSS resolution so type stays sharp
 * — with the paper panels in the DOM above both.
 */
import "./style3d.css";
import { AudioKit } from "./audio";
import { Game3d } from "./three/game3d";
import { Hud } from "./three/hud3d";
import { makePortraits } from "./three/portraits";
import { Overlay, type PanelName } from "./three/overlay";

const sceneCanvas = document.getElementById("scene3d") as HTMLCanvasElement | null;
const hudCanvas = document.getElementById("hud3d") as HTMLCanvasElement | null;
if (!sceneCanvas || !hudCanvas) throw new Error("Missing 3D canvases");

const audio = new AudioKit();
const hud = new Hud(hudCanvas);
const game = new Game3d(sceneCanvas, hud, audio);
const overlay = new Overlay();

const live = document.getElementById("live") as HTMLElement;

let helpOpen = false;
let helpWasPaused = false;
let unlocked = false;
let lastToast = "";
let lastAnnounce = "";

function unlock() {
  if (unlocked) return;
  unlocked = true;
  void audio.unlock().then(() => {
    if (game.phase !== "title") audio.startMusic();
  });
}

function announce(text: string) {
  if (!text || text === lastAnnounce) return;
  lastAnnounce = text;
  live.textContent = text;
}

/* ---------------------------------------------------------------- panels */

function syncPanels() {
  let want: PanelName | null = null;
  if (game.albumOpen) want = "album";
  else if (game.phase === "title") want = "title";
  else if (game.phase === "wish") want = "wish";
  else if (game.phase === "end") want = "end";
  else if (helpOpen) want = "help";
  else if (game.paused) want = "pause";
  if (want === "album" && overlay.current !== "album") {
    overlay.refreshAlbum((k) => game.cardState(k), game.savedWish);
  }
  overlay.show(want);
  // a paper panel should never have the game chrome showing through it
  hud.canvas.style.visibility = want === null ? "visible" : "hidden";
}

function openHelp() {
  unlock();
  if (game.phase === "title" || game.phase === "end") {
    overlay.show("help");
    helpOpen = true;
    return;
  }
  helpWasPaused = game.paused;
  game.setPaused(true);
  helpOpen = true;
  syncPanels();
}

function closeHelp() {
  helpOpen = false;
  if (game.phase !== "title" && game.phase !== "end" && !helpWasPaused) game.setPaused(false);
  syncPanels();
}

function toggleMute() {
  audio.toggleMute();
  const muted = audio.muted;
  for (const el of [document.getElementById("help-mute"), document.getElementById("a-mute")]) {
    if (!el) continue;
    el.setAttribute("aria-pressed", String(!muted));
    if (el.id === "a-mute") el.textContent = muted ? "Sound off" : "Sound on";
    else el.textContent = muted ? "Sound off" : "Sound on";
  }
  announce(muted ? "Sound off" : "Sound on");
}

/* --------------------------------------------------------------- buttons */

const on = (id: string, fn: (e: Event) => void) => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}`);
  el.addEventListener("click", fn);
};

on("play", () => {
  unlock();
  game.start();
  audio.click();
  syncPanels();
});

on("title-album", () => {
  unlock();
  game.openAlbum();
  syncPanels();
});

on("album-close", () => {
  game.closeAlbum();
  audio.click();
  syncPanels();
});

on("again", () => {
  game.restart();
  audio.click();
  syncPanels();
});

on("end-album", () => {
  game.openAlbum();
  syncPanels();
});

on("resume", () => {
  game.setPaused(false);
  audio.click();
  syncPanels();
});

on("pause-help", () => openHelp());
on("pause-album", () => {
  game.openAlbum();
  syncPanels();
});
on("help-close", () => {
  closeHelp();
  audio.click();
});
on("help-mute", () => toggleMute());
on("a-mute", () => toggleMute());
on("a-help", () => openHelp());
on("a-album", () => {
  game.openAlbum();
  syncPanels();
});
on("a-pause", () => {
  game.togglePause();
  syncPanels();
});
on("a-call", () => {
  unlock();
  game.pressCall();
});

const aDo = document.getElementById("a-do") as HTMLButtonElement | null;
if (aDo) {
  aDo.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    unlock();
    game.pressDo();
  });
  aDo.addEventListener("pointerup", () => game.releaseDo());
  aDo.addEventListener("pointercancel", () => game.releaseDo());
  aDo.addEventListener("click", () => {
    // keyboard activation (Space/Enter on the focused button)
    unlock();
    game.pressDo();
    window.setTimeout(() => game.releaseDo(), 260);
  });
}

/* movement twins for keyboard and screen-reader players */
for (const btn of Array.from(document.querySelectorAll<HTMLButtonElement>("#a-walk [data-move]"))) {
  const code = btn.dataset.move ?? "";
  const press = (on2: boolean) => {
    if (on2) game.keyDown(code);
    else game.keyUp(code);
  };
  btn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    press(true);
  });
  btn.addEventListener("pointerup", () => press(false));
  btn.addEventListener("pointerleave", () => press(false));
  btn.addEventListener("pointercancel", () => press(false));
  btn.addEventListener("keydown", (e) => {
    if (e.code === "Space" || e.code === "Enter") press(true);
  });
  btn.addEventListener("keyup", () => press(false));
}

overlay.buildWishes(game.wishLines, (i) => {
  game.chooseWish(i);
  syncPanels();
});

/* --------------------------------------------------------------- pointer */

sceneCanvas.addEventListener(
  "pointerdown",
  (e) => {
    e.preventDefault();
    unlock();
    try {
      sceneCanvas.setPointerCapture(e.pointerId);
    } catch {
      /* not essential */
    }
    game.pointerDown(e.clientX, e.clientY, e.pointerId);
  },
  { passive: false },
);

sceneCanvas.addEventListener(
  "pointermove",
  (e) => {
    e.preventDefault();
    game.pointerMove(e.clientX, e.clientY, e.pointerId);
  },
  { passive: false },
);

const release = (e: PointerEvent) => {
  game.pointerUp(e.clientX, e.clientY, e.pointerId);
};
sceneCanvas.addEventListener("pointerup", release);
sceneCanvas.addEventListener("pointercancel", release);
sceneCanvas.addEventListener("contextmenu", (e) => e.preventDefault());

/* gestures that would zoom the page are not welcome on the game surface */
for (const ev of ["gesturestart", "gesturechange", "dblclick"]) {
  document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
}

/* -------------------------------------------------------------- keyboard */

const MOVE_KEYS = [
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Space",
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "KeyE",
  "KeyC",
  "KeyQ",
  "Enter",
];

window.addEventListener("keydown", (e) => {
  const target = e.target as HTMLElement | null;
  if (target && typeof target.closest === "function" && target.closest("#a11y")) {
    // leave the native button alone; its own click handler does the work
    if (e.code === "Space" || e.code === "Enter") return;
  }
  if (MOVE_KEYS.includes(e.code)) e.preventDefault();
  unlock();

  if (e.code === "Escape") {
    if (game.albumOpen) {
      game.closeAlbum();
      syncPanels();
      return;
    }
    if (helpOpen) {
      closeHelp();
      return;
    }
    if (game.phase === "play" || game.phase === "finale") {
      game.togglePause();
      syncPanels();
    }
    return;
  }
  if (e.code === "KeyP") {
    game.togglePause();
    syncPanels();
    return;
  }
  if (e.code === "KeyM") {
    unlock();
    toggleMute();
    return;
  }
  if (e.code === "KeyH" || e.code === "Slash") {
    openHelp();
    return;
  }

  if (game.albumOpen || helpOpen || (overlay.current !== null && overlay.current !== "album")) return;
  if (e.repeat && (e.code === "Space" || e.code === "Enter")) return;
  game.keyDown(e.code);
});

window.addEventListener("keyup", (e) => {
  game.keyUp(e.code);
});

/* ------------------------------------------------------------------ size */

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const dpr = window.devicePixelRatio || 1;
  hud.resize(w, h, dpr);
  game.resize(w, h, dpr);
}

resize();
window.addEventListener("resize", resize);
window.addEventListener("orientationchange", () => window.setTimeout(resize, 200));
document.addEventListener("visibilitychange", () => {
  if (document.hidden && game.phase === "play" && !game.paused) {
    game.setPaused(true);
    syncPanels();
  }
});

/* ------------------------------------------------------------------ boot */

async function boot() {
  try {
    await Promise.all([
      document.fonts.load('700 32px "Fraunces"'),
      document.fonts.load('800 16px "Nunito"'),
      document.fonts.load('600 16px "Nunito"'),
    ]);
    await document.fonts.ready;
  } catch {
    /* system fonts are fine */
  }

  // Portraits come from the models themselves, so they must wait for the cast.
  const portraits = makePortraits(game.portraitJobs());
  overlay.setAlbum(game.castCards(), portraits, (k) => game.cardState(k), game.savedWish);
  overlay.show("title");
  game.onPhase = () => {
    syncPanels();
    if (game.phase === "wish") overlay.show("wish");
  };
  game.onEnd = (info) => {
    overlay.setEnd(info.wish, `${info.found} of 16 gathered${info.late ? " · a little after six" : ""}`);
    overlay.refreshAlbum((k) => game.cardState(k), info.wish);
    syncPanels();
  };

  syncPanels();

  if ("serviceWorker" in navigator && location.protocol === "https:") {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        /* offline install is a bonus */
      });
    });
  }

  if (import.meta.env.DEV) {
    (window as unknown as { __game: Game3d }).__game = game;
    (window as unknown as { __audio: AudioKit }).__audio = audio;
  }

  let last = performance.now();
  let a11yTick = 0;
  function frame(now: number) {
    const dt = (now - last) / 1000;
    last = now;
    game.update(dt);
    game.render();
    syncPanels();

    a11yTick += dt;
    if (a11yTick > 0.15) {
      a11yTick = 0;
      const label = game.doLabel;
      if (aDo) {
        aDo.hidden = game.phase === "title" || game.phase === "end";
        aDo.disabled = label === null;
        aDo.textContent = label ?? "Do";
      }
      const call = document.getElementById("a-call") as HTMLButtonElement | null;
      if (call) {
        call.hidden = game.phase === "title" || game.phase === "end";
        call.disabled = !game.canCall;
      }
      for (const id of ["a-album", "a-pause"]) {
        const el = document.getElementById(id) as HTMLButtonElement | null;
        if (el) el.hidden = game.phase === "title" || game.phase === "end";
      }
      const t = game.toastText;
      if (t && t !== lastToast) {
        lastToast = t;
        announce(t);
      }
    }

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

void boot();
