/**
 * Phase 5: the canvas is not the only interface.
 *
 * A real button for every primary control sits in a panel that is clipped
 * until something inside it is focused — Tab reveals it at the bottom of the
 * screen, a screen reader finds the buttons in reading order. The panel polls
 * `Game.a11ySnapshot()`; the DOM is only touched when the game's state
 * actually changes. One polite live region carries the ribbon's news, each
 * dialogue line and the pause announcement, so nothing important is only
 * visible.
 */
import type { Game } from "./game";

const el = <T extends HTMLElement>(id: string) => {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing #${id}`);
  return found as T;
};

export class A11yBridge {
  private game: Game;
  private play = el<HTMLButtonElement>("a-play");
  private verb = el<HTMLButtonElement>("a-verb");
  private call = el<HTMLButtonElement>("a-call");
  private album = el<HTMLButtonElement>("a-album");
  private pauseBtn = el<HTMLButtonElement>("a-pause");
  private help = el<HTMLButtonElement>("a-help");
  private sound = el<HTMLButtonElement>("a-sound");
  private walk = el<HTMLElement>("a-walk");
  private wish = el<HTMLElement>("a-wish");
  private status = el<HTMLElement>("a11y-status");
  private live = el<HTMLElement>("a11y-live");
  private music = el<HTMLInputElement>("a-music");
  private sfx = el<HTMLInputElement>("a-sfx");
  private amb = el<HTMLInputElement>("a-amb");
  private motion = el<HTMLInputElement>("a-motion");
  private haptics = el<HTMLInputElement>("a-haptics");
  private hapticsRow = el<HTMLElement>("a-haptics-row");

  private last = { status: "", note: "", dialog: "", play: "", verb: "", paused: false, mode: "" };
  private wishButtons: HTMLButtonElement[] = [];
  private at = 0;
  private flip = 0;

  constructor(game: Game) {
    this.game = game;

    this.play.addEventListener("click", () => this.act("start"));
    this.verb.addEventListener("click", () =>
      this.act(this.game.a11ySnapshot().dialog ? "advance" : "verb"),
    );
    this.call.addEventListener("click", () => this.act("call"));
    this.album.addEventListener("click", () => this.act("album"));
    this.pauseBtn.addEventListener("click", () => this.act("pause"));
    this.help.addEventListener("click", () => this.act("help"));
    this.sound.addEventListener("click", () => this.act("sound"));

    for (const b of Array.from(document.querySelectorAll<HTMLButtonElement>("#a-walk [data-move]"))) {
      b.addEventListener("click", () => this.game.a11yWalk(b.dataset.move || "ArrowUp"));
    }
    for (const b of Array.from(document.querySelectorAll<HTMLButtonElement>("#a-wish [data-wish]"))) {
      b.addEventListener("click", () => this.game.a11yAct("wish", Number(b.dataset.wish)));
      this.wishButtons.push(b);
    }

    this.music.addEventListener("input", () => this.game.a11ySetVolume("music", Number(this.music.value) / 100));
    this.sfx.addEventListener("input", () => this.game.a11ySetVolume("sfx", Number(this.sfx.value) / 100));
    this.amb.addEventListener("input", () => this.game.a11ySetVolume("amb", Number(this.amb.value) / 100));
    this.motion.addEventListener("change", () => this.game.a11ySetMotion(this.motion.checked));
    this.haptics.addEventListener("change", () => this.game.a11ySetHaptics(this.haptics.checked));
  }

  private act(action: string) {
    this.game.a11yAct(action);
    this.sync(performance.now(), true);
  }

  /** Cheap enough to poll, but the DOM only changes when the game does. */
  sync(now = performance.now(), force = false) {
    if (!force && now - this.at < 120) return;
    this.at = now;
    const s = this.game.a11ySnapshot();

    // ---- the controls themselves ---------------------------------------
    const playLabel = s.mode === "title" ? "Play" : s.mode === "end" ? "Play again" : "";
    this.show(this.play, playLabel !== "");
    if (playLabel) this.label(this.play, playLabel);

    const d = s.dialog;
    const verbLabel = d ? "Continue" : s.verb && s.verb.enabled ? s.verb.label : "";
    this.show(this.verb, verbLabel !== "");
    if (verbLabel) {
      this.label(this.verb, verbLabel);
      this.verb.setAttribute("aria-label", d ? "Continue the conversation" : `Do: ${verbLabel}`);
    }

    this.show(this.call, s.call && !s.paused);
    this.show(this.album, (s.mode === "play" && !s.paused) || s.album);
    this.label(this.album, s.album ? "Close album" : "Album");

    this.show(this.pauseBtn, (s.mode === "play" || s.mode === "finale") && !s.album);
    this.label(this.pauseBtn, s.paused ? "Resume" : "Pause");

    this.show(this.help, (s.mode === "play" || s.mode === "finale") && !s.album);
    this.label(this.help, s.help ? "Close how to play" : "How to play");

    this.show(this.walk, s.walk);

    const soundLabel = s.sound ? "Sound on" : "Sound off";
    this.label(this.sound, soundLabel);
    this.sound.setAttribute("aria-pressed", String(s.sound));
    this.sound.setAttribute("aria-label", s.sound ? "Mute the game" : "Unmute the game");

    const wishing = !!s.finale && s.finale.phase === "wish";
    this.show(this.wish, wishing);
    if (wishing && s.finale) {
      s.finale.wishes.forEach((line, i) => {
        const b = this.wishButtons[i];
        if (!b) return;
        this.label(b, line);
        b.setAttribute("aria-label", `Make a wish: ${line}`);
      });
    }

    // ---- settings: the same buses and switches as the canvas sheet -----
    const st = this.game.a11ySettings();
    const range = (input: HTMLInputElement, v: number) => {
      if (document.activeElement !== input) input.value = String(Math.round(v * 100));
    };
    range(this.music, st.vols.music);
    range(this.sfx, st.vols.sfx);
    range(this.amb, st.vols.amb);
    if (document.activeElement !== this.motion) this.motion.checked = st.motion;
    if (document.activeElement !== this.haptics) this.haptics.checked = st.haptics;
    this.hapticsRow.hidden = !st.hapticsSupported;

    // ---- the spoken layer ----------------------------------------------
    if (d && `${d.line}:${d.text}` !== this.last.dialog) {
      this.announce(`${d.who}: ${d.text}`);
      this.last.dialog = `${d.line}:${d.text}`;
    } else if (!d) {
      this.last.dialog = "";
    }

    const noteKey = s.note ? s.note.text : "";
    if (noteKey && noteKey !== this.last.note) this.announce(noteKey);
    this.last.note = noteKey;

    if (s.paused !== this.last.paused) {
      this.announce(s.paused ? `Paused at ${s.clock}. The clock is stopped.` : `Resumed at ${s.clock}.`);
      this.last.paused = s.paused;
    }

    if (s.mode !== this.last.mode) {
      if (s.mode === "title") this.announce("Forty-One Candles. Choose Play to begin.");
      else if (s.mode === "end") this.announce("The end card. Everyone is home.");
      this.last.mode = s.mode;
    }

    const status =
      s.mode === "title"
        ? "Title screen. Choose Play to begin."
        : s.mode === "end"
          ? `The end card. Everyone is home.${s.wish ? ` Your wish: ${s.wish}.` : ""}`
          : `${s.clock}. ${s.objective} ${s.counts.cats} of ${s.counts.catsTotal} cats and ${s.counts.birds} of ${s.counts.birdsTotal} birds home.${s.paused ? " Paused; the clock is stopped." : ""}`;
    if (status !== this.last.status) {
      this.status.textContent = status;
      this.last.status = status;
    }
  }

  private show(node: HTMLElement, on: boolean) {
    node.hidden = !on;
  }

  private label(node: HTMLElement, text: string) {
    if (node.textContent !== text) node.textContent = text;
  }

  /** One live region; the alternate space makes a repeated line speak again. */
  private announce(text: string) {
    this.flip = 1 - this.flip;
    this.live.textContent = text + (this.flip ? "\u00a0" : "");
  }
}
