import "./style.css";
import { A11yBridge } from "./a11y";
import { AudioKit } from "./audio";
import { Game } from "./game";

const found = document.getElementById("game") as HTMLCanvasElement | null;
if (!found) throw new Error("Missing #game canvas");
const canvas: HTMLCanvasElement = found;

const audio = new AudioKit();

// first gesture unlocks WebAudio
let unlocked = false;
function unlock() {
  if (unlocked) return;
  unlocked = true;
  void audio.unlock();
}

async function boot() {
  // The homestead signs are painted into an offscreen canvas, so the fonts
  // must be ready before the world is built.
  try {
    await Promise.all([
      document.fonts.load('700 32px "Fraunces"'),
      document.fonts.load('600 16px "Nunito"'),
      document.fonts.load('700 16px "Nunito"'),
    ]);
    await document.fonts.ready;
  } catch {
    /* fall back to system fonts */
  }

  const game = new Game(canvas, audio);
  const a11y = new A11yBridge(game);

  /**
   * The page is edge-to-edge (viewport-fit=cover), so the HUD has to know how
   * far the notch, rounded corners and home indicator intrude.
   */
  function safeInsets() {
    const probe = document.createElement("div");
    probe.style.cssText =
      "position:fixed;top:0;left:0;width:0;height:0;visibility:hidden;pointer-events:none;" +
      "padding-top:env(safe-area-inset-top);padding-right:env(safe-area-inset-right);" +
      "padding-bottom:env(safe-area-inset-bottom);padding-left:env(safe-area-inset-left);";
    document.body.appendChild(probe);
    const cs = getComputedStyle(probe);
    const px = (v: string) => Number.parseFloat(v) || 0;
    const inset = {
      top: px(cs.paddingTop),
      right: px(cs.paddingRight),
      bottom: px(cs.paddingBottom),
      left: px(cs.paddingLeft),
    };
    probe.remove();
    return inset;
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    game.resize(w, h, dpr, safeInsets());
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
  }
  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("orientationchange", () => window.setTimeout(resize, 250));
  document.addEventListener("visibilitychange", () => {
    // A hidden tab is a pause: the party should not carry on behind a call.
    if (document.hidden) game.autoPause();
    else resize();
  });

  canvas.addEventListener(
    "pointerdown",
    (e) => {
      e.preventDefault();
      unlock();
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        /* not supported */
      }
      game.pointerDown(e.clientX, e.clientY, e.pointerId);
    },
    { passive: false },
  );

  canvas.addEventListener(
    "pointermove",
    (e) => {
      e.preventDefault();
      game.pointerMove(e.clientX, e.clientY, e.pointerId);
    },
    { passive: false },
  );

  const release = (e: PointerEvent) => {
    e.preventDefault();
    game.pointerUp(e.clientX, e.clientY, e.pointerId);
  };
  canvas.addEventListener("pointerup", release, { passive: false });
  canvas.addEventListener("pointercancel", release, { passive: false });

  // stop mobile gestures from zooming the game. The canvas owns these, not the
  // document, so the accessible control panel can still scroll on a phone.
  for (const ev of ["gesturestart", "gesturechange", "contextmenu", "dblclick"]) {
    document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
  }
  canvas.addEventListener("touchstart", (e) => e.preventDefault(), { passive: false });
  canvas.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });

  window.addEventListener("keydown", (e) => {
    // A real button or slider under focus keeps its native keyboard behaviour;
    // otherwise Space on "Do" would both click the button and fire the game's
    // own Space shortcut.
    const target = e.target as HTMLElement | null;
    if (target && typeof target.closest === "function" && target.closest("#a11y")) return;

    if (
      [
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
        "KeyM",
        "KeyR",
        "KeyH",
        "KeyP",
        "Escape",
      ].includes(e.code)
    ) {
      e.preventDefault();
    }
    if (e.repeat && (e.code === "Space" || e.code === "Enter")) return;
    unlock();
    game.keyDown(e.code);
  });
  window.addEventListener("keyup", (e) => game.keyUp(e.code));

  if (import.meta.env.DEV) {
    (window as unknown as { __game: Game }).__game = game;
    (window as unknown as { __audio: AudioKit }).__audio = audio;
    const scene = new URLSearchParams(location.search).get("scene");
    if (scene) window.setTimeout(() => game.debugScene(scene), 80);
  }

  let last = performance.now();
  function frame(now: number) {
    const dt = (now - last) / 1000;
    last = now;
    game.update(Math.min(dt, 0.05));
    game.render();
    a11y.sync(now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  if ("serviceWorker" in navigator && location.protocol === "https:") {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        /* offline install is a bonus, not a requirement */
      });
    });
  }
}

void boot();
