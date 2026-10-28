/**
 * All sound in the game is synthesised at runtime (no audio files):
 * a warm 3/4 music-box waltz plus characterful SFX for cats, hens,
 * candles and fireworks.
 */

type ToneOpts = {
  freq: number;
  dur: number;
  type?: OscillatorType;
  gain?: number;
  attack?: number;
  release?: number;
  slideTo?: number;
  when?: number;
  filter?: number;
  pan?: number;
  vibrato?: number;
  vibratoRate?: number;
  /** Which fader of the score this note belongs to. */
  stem?: StemName;
};

const STEMS = ["pad", "melody", "counter", "perc", "drone"] as const;
export type StemName = (typeof STEMS)[number];
type Song = "off" | "waltz" | "reprise";
type StemOn = { melody: boolean; counter: boolean; drone: boolean };
/** −6 dB: how far the score steps back under a line or a fanfare. */
const DUCK = 0.5;

/** The three faders the settings sheet drives, and the mix they scale. */
export type VolKey = "music" | "sfx" | "amb";
const BUS_LEVEL: Record<VolKey, number> = { music: 0.3, sfx: 0.85, amb: 0.6 };
const VOL_STORE: Record<VolKey, string> = { music: "foc_music", sfx: "foc_sfx", amb: "foc_amb" };

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export class AudioKit {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private timer: number | null = null;
  private nextBeat = 0;
  private beat = 0;
  private tempo = 0.72; // seconds per beat

  /** One gain per part of the score, so progress can bring them in. */
  private stems: Partial<Record<StemName, GainNode>> = {};
  private stemOverride: Partial<Record<StemName, number>> = {};
  private stemsOn: StemOn = { melody: false, counter: false, drone: false };
  /** The ducking stage between the score and the master bus. */
  private duckBus: GainNode | null = null;
  private duckUntil = 0;
  private song: Song = "off";
  private pending: { song: Song; at: number } | null = null;
  /** A song asked for before there was a context to play it in. */
  private wantSong: Song | null = null;
  /** A pause suspends the context; it does not mute the score. */
  private suspended = false;
  /** Serialises suspend/resume so a double-tap cannot strand the context. */
  private audioWork: Promise<void> = Promise.resolve();

  /** The world bed: wind, birdsong, frogs, the coop muttering. */
  private ambBus: GainNode | null = null;
  private windGain: GainNode | null = null;
  private amb = {
    wind: 0,
    dusk: 0,
    pond: 0,
    coop: 0,
    coopPan: 0,
    birdIn: 6,
    frogIn: 2.5,
    cluckIn: 4,
    birds: 0,
    frogs: 0,
    clucks: 0,
  };

  muted = false;
  ready = false;
  /** Player balance: 0..1 multipliers over the levels above; 1 is as designed. */
  private vols: Record<VolKey, number> = { music: 1, sfx: 1, amb: 1 };
  /** The last few SFX scheduled, so a harness can prove the variety is real. */
  private sfxLog: Array<{ k: string; v: number; f: number; n: number }> = [];
  /** Which foot is down next. */
  private stepAlt = 0;

  constructor() {
    try {
      this.muted = localStorage.getItem("foc_muted") === "1";
      for (const key of ["music", "sfx", "amb"] as VolKey[]) {
        const raw = localStorage.getItem(VOL_STORE[key]);
        if (raw === null) continue;
        const v = Number(raw);
        if (Number.isFinite(v)) this.vols[key] = clamp01(v);
      }
    } catch {
      this.muted = false;
    }
  }

  /** Must be called from a user gesture. Safe to call repeatedly. */
  async unlock() {
    if (this.ready) {
      if (!this.suspended && this.ctx && this.ctx.state === "suspended") await this.ctx.resume();
      return;
    }
    const Ctor: typeof AudioContext | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;
    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.55;
    master.connect(ctx.destination);
    this.master = master;

    // The ducking stage: the score passes through it, ambience does not.
    const duckBus = ctx.createGain();
    duckBus.gain.value = 1;
    duckBus.connect(master);
    this.duckBus = duckBus;

    const musicBus = ctx.createGain();
    musicBus.gain.value = BUS_LEVEL.music * this.vols.music;
    musicBus.connect(duckBus);
    this.musicBus = musicBus;

    // pad and shaker from the first tap; the rest fade in with progress
    for (const name of STEMS) {
      const g = ctx.createGain();
      g.gain.value = name === "pad" || name === "perc" ? 1 : 0;
      g.connect(musicBus);
      this.stems[name] = g;
    }

    const sfxBus = ctx.createGain();
    sfxBus.gain.value = BUS_LEVEL.sfx * this.vols.sfx;
    sfxBus.connect(master);
    this.sfxBus = sfxBus;

    // A little space, so the music-box melody rings out.
    const delay = ctx.createDelay(1.2);
    delay.delayTime.value = 0.34;
    const fb = ctx.createGain();
    fb.gain.value = 0.26;
    const wet = ctx.createGain();
    wet.gain.value = 0.3;
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = 2400;
    musicBus.connect(delay);
    delay.connect(tone);
    tone.connect(fb);
    fb.connect(delay);
    tone.connect(wet);
    wet.connect(duckBus);

    // white noise buffer for wind, feathers and fireworks
    const len = Math.floor(ctx.sampleRate * 1.2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noise = buf;

    const ambBus = ctx.createGain();
    ambBus.gain.value = BUS_LEVEL.amb * this.vols.amb;
    ambBus.connect(master);
    this.ambBus = ambBus;

    // The wind is that same noise, looped and low-passed, breathing under the
    // whole world; `updateAmbience` moves its gain with the gusts.
    const wind = ctx.createBufferSource();
    wind.buffer = buf;
    wind.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 380;
    const wg = ctx.createGain();
    wg.gain.value = 0;
    wind.connect(lp);
    lp.connect(wg);
    wg.connect(ambBus);
    wind.start();
    this.windGain = wg;

    this.ready = true;
    if (!this.suspended) await ctx.resume();
    this.startMusic();
    // Progress may have been tracked before the first gesture: the faders
    // have only just been created, so they have to be told where they are.
    this.applyStems();
    if (this.wantSong) {
      const wanted = this.wantSong;
      this.wantSong = null;
      if (wanted === "reprise") this.reprise(0.8);
      else if (wanted === "waltz") this.waltz(0.2);
    }
  }

  setMuted(m: boolean) {
    this.muted = m;
    try {
      localStorage.setItem("foc_muted", m ? "1" : "0");
    } catch {
      /* private mode */
    }
    if (this.master && this.ctx) {
      this.master.gain.cancelScheduledValues(this.ctx.currentTime);
      this.master.gain.linearRampToValueAtTime(m ? 0 : 0.55, this.ctx.currentTime + 0.25);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  /**
   * A pause stops the clock at the audio thread too: the context is suspended
   * rather than the master turned down, so nothing is scheduled, nothing rings
   * out, and resuming picks up at the same beat.
   */
  pause() {
    this.suspended = true;
    this.queueAudio(async () => {
      if (!this.suspended || !this.ctx || this.ctx.state !== "running") return;
      await this.ctx.suspend();
    });
    return this.audioWork;
  }

  resume() {
    this.suspended = false;
    this.queueAudio(async () => {
      if (this.suspended || !this.ctx || this.ctx.state !== "suspended") return;
      await this.ctx.resume();
    });
    return this.audioWork;
  }

  /**
   * Pause and resume can arrive in the same frame (a double tap on the card).
   * The queue makes each one wait for the last, and each re-reads the latest
   * wish before touching the context, so the game and the audio cannot end up
   * disagreeing about whether it is paused.
   */
  private queueAudio(task: () => Promise<void>) {
    this.audioWork = this.audioWork.then(task).catch(() => {
      /* a closed or interrupted context is already silent */
    });
  }

  /** The three faders: read for the sheet, set with a ramp that never clicks. */
  vol(key: VolKey) {
    return this.vols[key];
  }

  /**
   * A fader scales the bus's designed level rather than replacing it, so 100%
   * is the mix as composed and 0% is that one part gone. Dragging passes
   * `persist: false`; letting go writes it down.
   */
  setVol(key: VolKey, v: number, persist = true) {
    this.vols[key] = clamp01(v);
    if (persist) {
      try {
        localStorage.setItem(VOL_STORE[key], String(this.vols[key]));
      } catch {
        /* private mode */
      }
    }
    const ctx = this.ctx;
    const node = key === "music" ? this.musicBus : key === "sfx" ? this.sfxBus : this.ambBus;
    if (!ctx || !node) return;
    const g = node.gain;
    g.cancelScheduledValues(ctx.currentTime);
    g.setValueAtTime(g.value, ctx.currentTime);
    g.linearRampToValueAtTime(BUS_LEVEL[key] * this.vols[key], ctx.currentTime + 0.08);
  }

  /* ------------------------------------------------------------------ */
  /* The score: stems, ducking, the reprise                              */
  /* ------------------------------------------------------------------ */

  /**
   * Progress decides who plays: pad and shaker from the first tap, the
   * music-box melody with the first find, the counter-melody past half, and a
   * drone under the finale. Ramps rather than switches, so nothing clicks.
   */
  setStems(s: Partial<StemOn>) {
    const next = { ...this.stemsOn, ...s };
    if (
      next.melody === this.stemsOn.melody &&
      next.counter === this.stemsOn.counter &&
      next.drone === this.stemsOn.drone
    ) {
      return;
    }
    this.stemsOn = next;
    this.applyStems();
  }

  /** Push every fader to where it belongs, easing over a second and a bit. */
  private applyStems(at?: number) {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = at ?? ctx.currentTime;
    const reprise = (this.pending ? this.pending.song : this.song) === "reprise";
    const target: Record<StemName, number> = reprise
      ? { pad: 0, melody: 1, counter: 0, perc: 0, drone: 0 }
      : {
          pad: 1,
          melody: this.stemsOn.melody ? 0.95 : 0,
          counter: this.stemsOn.counter ? 0.85 : 0,
          perc: 1,
          drone: this.stemsOn.drone ? 0.9 : 0,
        };
    const ramp = reprise ? 1.4 : 1.2;
    for (const name of STEMS) {
      const g = this.stems[name];
      if (!g) continue;
      const v = this.stemOverride[name] ?? target[name];
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(g.gain.value, t);
      g.gain.linearRampToValueAtTime(v, t + ramp);
    }
  }

  /**
   * −6 dB on the score while a line, a motif or a fanfare plays, and a 250ms
   * release after it. Repeat calls extend the hold instead of stacking on it.
   */
  duck(hold = 900) {
    const ctx = this.ctx;
    if (!ctx || !this.duckBus) return;
    const t = ctx.currentTime;
    const until = t + Math.max(200, hold) / 1000;
    if (until <= this.duckUntil) return;
    this.duckUntil = until;
    const g = this.duckBus.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(DUCK, t + 0.09);
    g.setValueAtTime(DUCK, until);
    g.linearRampToValueAtTime(1, until + 0.25);
  }

  /** The waltz told the story; the end card gets the tune alone, slower. */
  reprise(delay = 1.7) {
    const ctx = this.ctx;
    if (!ctx) {
      this.wantSong = "reprise";
      return;
    }
    this.pending = { song: "reprise", at: ctx.currentTime + delay };
    this.applyStems();
  }

  /** Back to the round: the waltz picks up at the top of its phrase. */
  waltz(delay = 0.4) {
    const ctx = this.ctx;
    if (!ctx) {
      this.wantSong = "waltz";
      return;
    }
    this.pending = { song: "waltz", at: ctx.currentTime + delay };
    this.applyStems();
  }

  /* ------------------------------------------------------------------ */
  /* The world bed                                                       */
  /* ------------------------------------------------------------------ */

  /**
   * Called a few times a second while the homestead is on screen. The bed
   * never stops: the wind follows the same gusts the signs do, birds answer
   * from off screen, frogs come out at dusk, and the coop mutters when Kari
   * walks past the gate.
   */
  updateAmbience(
    dt: number,
    s: { wind?: number; dusk?: number; pond?: number; coop?: number; coopPan?: number },
  ) {
    const ctx = this.ctx;
    if (!ctx) return;
    const a = this.amb;
    if (s.wind !== undefined) a.wind = s.wind;
    if (s.dusk !== undefined) a.dusk = s.dusk;
    if (s.pond !== undefined) a.pond = s.pond;
    if (s.coop !== undefined) a.coop = s.coop;
    if (s.coopPan !== undefined) a.coopPan = s.coopPan;
    if (this.windGain) this.windGain.gain.setTargetAtTime(0.018 + a.wind * 0.03, ctx.currentTime, 0.5);

    a.birdIn -= dt;
    if (a.birdIn <= 0) {
      if (Math.random() > a.dusk * 0.8) {
        a.birdIn = 6 + Math.random() * 8;
        a.birds++;
        this.birdsong();
      } else {
        a.birdIn = 3;
      }
    }

    a.frogIn -= dt;
    if (a.frogIn <= 0) {
      a.frogIn = 1.8 + Math.random() * 3;
      if (a.dusk > 0.3 && a.pond > 0.05) {
        a.frogs++;
        this.frogs(a.pond * clamp01(a.dusk * 1.2));
      }
    }

    a.cluckIn -= dt;
    if (a.cluckIn <= 0) {
      a.cluckIn = 2.6 + Math.random() * 3.6;
      if (a.coop > 0.12) {
        a.clucks++;
        this.henAmbience(a.coop);
      }
    }
  }

  /** Two or three notes from somewhere off screen. */
  private birdsong() {
    const ctx = this.ctx;
    const bus = this.ambBus;
    if (!ctx || !bus) return;
    const pan = (Math.random() - 0.5) * 1.3;
    const n = 2 + Math.floor(Math.random() * 3);
    const base = 2100 + Math.random() * 900;
    const t0 = ctx.currentTime + 0.02;
    for (let i = 0; i < n; i++) {
      const when = t0 + i * (0.07 + Math.random() * 0.06);
      const f = base * (0.82 + Math.random() * 0.4);
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, when);
      osc.frequency.exponentialRampToValueAtTime(f * (1.18 + Math.random() * 0.2), when + 0.06);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(0.011, when + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 0.09);
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      osc.connect(g);
      g.connect(p);
      p.connect(bus);
      osc.start(when);
      osc.stop(when + 0.12);
    }
  }

  /** Two notes of pond, low and close to the water. */
  private frogs(level: number) {
    const ctx = this.ctx;
    const bus = this.ambBus;
    if (!ctx || !bus) return;
    const pan = -0.35 + Math.random() * 0.7;
    const t0 = ctx.currentTime + 0.02;
    const n = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i++) {
      const when = t0 + i * (0.16 + Math.random() * 0.1);
      const f = 150 + Math.random() * 60;
      const osc = ctx.createOscillator();
      osc.type = "square";
      osc.frequency.setValueAtTime(f, when);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 620;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(0.02 * level, when + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 0.11);
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      osc.connect(lp);
      lp.connect(g);
      g.connect(p);
      p.connect(bus);
      osc.start(when);
      osc.stop(when + 0.14);
    }
  }

  /** The flock muttering behind the gate, quieter the further away. */
  private henAmbience(level: number) {
    const ctx = this.ctx;
    const bus = this.ambBus;
    if (!ctx || !bus) return;
    const t0 = ctx.currentTime + 0.02;
    const n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const when = t0 + i * (0.09 + Math.random() * 0.12);
      const f = (460 + Math.random() * 220) * (1 + (Math.random() - 0.5) * 0.06);
      const osc = ctx.createOscillator();
      osc.type = "square";
      osc.frequency.setValueAtTime(f, when);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, when + 0.06);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 1500;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(0.016 * level, when + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 0.055);
      const p = ctx.createStereoPanner();
      p.pan.value = this.amb.coopPan * 0.9;
      osc.connect(lp);
      lp.connect(g);
      g.connect(p);
      p.connect(bus);
      osc.start(when);
      osc.stop(when + 0.09);
    }
  }

  /** Everything a harness needs to prove the mix without listening to it. */
  debug() {
    const stems: Record<string, number> = {};
    for (const name of STEMS) {
      const g = this.stems[name];
      stems[name] = g ? Number(g.gain.value.toFixed(3)) : 0;
    }
    return {
      ready: this.ready,
      paused: this.suspended,
      ctxState: this.ctx ? this.ctx.state : "none",
      song: this.song,
      pending: this.pending ? this.pending.song : null,
      tempo: Number(this.tempo.toFixed(2)),
      duck: this.duckBus ? Number(this.duckBus.gain.value.toFixed(3)) : 1,
      vols: {
        music: Number(this.vols.music.toFixed(2)),
        sfx: Number(this.vols.sfx.toFixed(2)),
        amb: Number(this.vols.amb.toFixed(2)),
      },
      levels: {
        master: this.master ? Number(this.master.gain.value.toFixed(3)) : 0,
        music: this.musicBus ? Number(this.musicBus.gain.value.toFixed(3)) : 0,
        sfx: this.sfxBus ? Number(this.sfxBus.gain.value.toFixed(3)) : 0,
        amb: this.ambBus ? Number(this.ambBus.gain.value.toFixed(3)) : 0,
      },
      sfx: this.sfxLog.slice(-12),
      stems,
      ambience: {
        wind: this.windGain ? Number(this.windGain.gain.value.toFixed(3)) : 0,
        birds: this.amb.birds,
        frogs: this.amb.frogs,
        clucks: this.amb.clucks,
        dusk: Number(this.amb.dusk.toFixed(2)),
        pond: Number(this.amb.pond.toFixed(2)),
        coop: Number(this.amb.coop.toFixed(2)),
      },
    };
  }

  /** Harness hook: hold one stem at `level`, or `null` to give it back. */
  setStem(name: StemName, level: number | null) {
    if (level === null) delete this.stemOverride[name];
    else this.stemOverride[name] = level;
    this.applyStems();
  }

  startMusic() {
    if (!this.ctx || this.timer !== null) return;
    this.nextBeat = this.ctx.currentTime + 0.25;
    this.beat = 0;
    this.song = "waltz";
    this.timer = window.setInterval(() => this.schedule(), 70);
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx) return;
    while (this.nextBeat < ctx.currentTime + 0.35) {
      // A change of song lands on a beat, never in the middle of one, so the
      // waltz can ring out and the reprise can take over in time.
      if (this.pending && this.nextBeat >= this.pending.at - 0.001) {
        this.song = this.pending.song;
        this.tempo = this.song === "reprise" ? 0.92 : 0.72;
        this.beat = 0;
        const at = this.pending.at;
        this.pending = null;
        this.nextBeat = Math.max(this.nextBeat, at);
        this.applyStems(at);
      }
      this.playBeat(this.beat, this.nextBeat);
      this.beat++;
      this.nextBeat += this.tempo;
    }
  }

  private playBeat(beat: number, when: number) {
    const reprise = this.song === "reprise";
    // 24-beat phrase (8 bars of 3/4). Root movement: C Am F G | C Am F G
    const bar = Math.floor(beat / 3) % 8;
    const inBar = beat % 3;
    const chords: number[][] = [
      [130.81, 164.81, 196.0, 246.94], // Cmaj7
      [110.0, 130.81, 164.81, 196.0], // Am7
      [87.31, 130.81, 174.61, 220.0], // Fmaj7
      [98.0, 123.47, 146.83, 196.0], // G
    ];
    const chord = chords[bar % 4];

    if (!reprise) {
      if (inBar === 0) {
        // soft pad
        chord.forEach((f, i) => {
          this.tone({
            freq: f * (i === 0 ? 1 : 2),
            dur: this.tempo * 2.6,
            type: "triangle",
            gain: 0.035,
            attack: 0.5,
            release: 1.6,
            when,
            filter: 1500,
            stem: "pad",
          });
        });
        this.tone({
          freq: chord[0] / 2,
          dur: this.tempo * 2.2,
          type: "sine",
          gain: 0.11,
          attack: 0.06,
          release: 1.2,
          when,
          stem: "pad",
        });
        // the drone only breathes when the finale is close
        this.tone({
          freq: chord[0] / 4,
          dur: this.tempo * 2.9,
          type: "sine",
          gain: 0.09,
          attack: 1.1,
          release: 1.8,
          when,
          stem: "drone",
        });
      }

      // counter-melody: one octave down, on the beat the melody leaves open
      if (inBar === 1) {
        const root = [261.63, 220.0, 174.61, 196.0][bar % 4];
        this.tone({
          freq: root,
          dur: 1.4,
          type: "triangle",
          gain: 0.05,
          attack: 0.14,
          release: 0.9,
          when,
          filter: 1300,
          pan: -0.18,
          stem: "counter",
        });
        this.tone({
          freq: root * 1.5,
          dur: 1.0,
          type: "triangle",
          gain: 0.02,
          attack: 0.2,
          release: 0.7,
          when: when + 0.28,
          filter: 1100,
          pan: 0.18,
          stem: "counter",
        });
      }
    }

    // music-box melody: pentatonic, sparse and gentle. In the reprise it plays
    // every beat, slower, with nothing under it — the tune on its own.
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const pattern = [0, 2, 4, 3, 5, 4, 2, 1, 3, 2, 0, 4];
    const idx = pattern[(beat * 5) % pattern.length];
    const play = reprise || ((beat * 7) % 9 !== 0 && !(bar === 3 && inBar === 2));
    if (play) {
      this.tone({
        freq: scale[idx],
        dur: reprise ? 1.9 : 1.3,
        type: "triangle",
        gain: reprise ? 0.062 : 0.055,
        attack: 0.005,
        release: reprise ? 1.5 : 1.1,
        when: when + (inBar === 2 ? 0.18 : 0),
        filter: 3600,
        pan: reprise ? 0.12 : undefined,
        stem: "melody",
      });
      this.tone({
        freq: scale[idx] * 2,
        dur: 0.5,
        type: "sine",
        gain: 0.014,
        attack: 0.004,
        release: 0.4,
        when,
        stem: "melody",
      });
    }
    // brushed shaker on the third beat
    if (!reprise && inBar === 2) this.noiseBurst(0.035, 0.05, 5200, "highpass", when, undefined, this.stems.perc);
  }

  private tone(o: ToneOpts) {
    const ctx = this.ctx;
    if (!ctx || !this.musicBus) return;
    const when = o.when ?? ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = o.type ?? "sine";
    osc.frequency.setValueAtTime(o.freq, when);
    if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.slideTo), when + o.dur);
    const g = ctx.createGain();
    const attack = o.attack ?? 0.01;
    const release = o.release ?? 0.4;
    const peak = o.gain ?? 0.08;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(peak, when + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(attack + 0.05, o.dur));
    g.gain.setValueAtTime(0.0001, when + o.dur + release);
    let node: AudioNode = g;
    if (o.filter) {
      const f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = o.filter;
      g.connect(f);
      node = f;
    }
    if (o.vibrato) {
      const lfo = ctx.createOscillator();
      const lg = ctx.createGain();
      lfo.frequency.value = o.vibratoRate ?? 6;
      lg.gain.value = o.vibrato;
      lfo.connect(lg);
      lg.connect(osc.frequency);
      lfo.start(when);
      lfo.stop(when + o.dur + release + 0.1);
    }
    osc.connect(g);
    const bus = (o.stem && this.stems[o.stem]) || this.musicBus;
    if (o.pan !== undefined && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = o.pan;
      node.connect(p);
      p.connect(bus);
    } else {
      node.connect(bus);
    }
    osc.start(when);
    osc.stop(when + o.dur + release + 0.05);
  }

  private noiseBurst(
    gain: number,
    dur: number,
    freq: number,
    type: BiquadFilterType = "lowpass",
    when?: number,
    slideTo?: number,
    bus?: GainNode,
  ) {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus || !this.noise) return;
    const t = when ?? ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (slideTo) f.frequency.exponentialRampToValueAtTime(Math.max(60, slideTo), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + Math.min(0.02, dur * 0.4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(bus ?? this.sfxBus);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  /** Short game sound effects, played on the SFX bus. */
  private fx(o: ToneOpts) {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus || this.suspended) return;
    const when = o.when ?? ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = o.type ?? "sine";
    osc.frequency.setValueAtTime(o.freq, when);
    if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.slideTo), when + o.dur);
    const g = ctx.createGain();
    const attack = o.attack ?? 0.008;
    const peak = o.gain ?? 0.12;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(peak, when + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, when + o.dur);
    let node: AudioNode = g;
    if (o.filter) {
      const f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = o.filter;
      g.connect(f);
      node = f;
    }
    if (o.vibrato) {
      const lfo = ctx.createOscillator();
      const lg = ctx.createGain();
      lfo.frequency.value = o.vibratoRate ?? 7;
      lg.gain.value = o.vibrato;
      lfo.connect(lg);
      lg.connect(osc.frequency);
      lfo.start(when);
      lfo.stop(when + o.dur + 0.05);
    }
    osc.connect(g);
    node.connect(this.sfxBus);
    osc.start(when);
    osc.stop(when + o.dur + 0.05);
  }

  /** A one-line record of what was just scheduled, newest last. */
  private logSfx(k: string, v: number, f: number, n = 1) {
    this.sfxLog.push({ k, v, f: Number(f.toFixed(1)), n });
    if (this.sfxLog.length > 24) this.sfxLog.shift();
  }

  /**
   * Two feet, alternating: a hard sole that ticks and a soft one that lands
   * low. `after` puts the footfall a hair behind the dust the walk kicks up,
   * so the puff is the downbeat and the sound is the weight arriving on it.
   */
  step(after = 0) {
    const ctx = this.ctx;
    const when = ctx ? ctx.currentTime + 0.02 + after : undefined;
    const hard = this.stepAlt++ % 2 === 0;
    if (hard) this.noiseBurst(0.034, 0.055, 950, "bandpass", when, 380);
    else this.noiseBurst(0.028, 0.08, 470, "lowpass", when, 200);
    this.logSfx("step", hard ? 0 : 1, hard ? 950 : 470);
  }

  meow(pitch = 1, small = false) {
    const base = (small ? 620 : 430) * pitch;
    this.fx({ freq: base, dur: 0.16, type: "sawtooth", gain: 0.05, slideTo: base * 1.5, filter: 1700, vibrato: 22, vibratoRate: 9 });
    this.fx({ freq: base * 1.5, dur: 0.28, type: "triangle", gain: 0.075, slideTo: base * 0.9, when: this.ctx ? this.ctx.currentTime + 0.13 : undefined, filter: 2400, vibrato: 34, vibratoRate: 7 });
  }

  purr() {
    this.fx({ freq: 62, dur: 1.1, type: "sawtooth", gain: 0.045, filter: 320, vibrato: 14, vibratoRate: 22 });
    this.fx({ freq: 124, dur: 1.0, type: "sine", gain: 0.02, filter: 500, vibrato: 8, vibratoRate: 24 });
  }

  /** A dry hinge squeak: the hanging signs catching the wind. */
  creak(level = 1) {
    const now = this.ctx?.currentTime ?? 0;
    this.fx({
      freq: 170,
      dur: 0.24,
      type: "sawtooth",
      gain: 0.026 * level,
      slideTo: 250,
      filter: 900,
      vibrato: 16,
      vibratoRate: 12,
    });
    this.fx({
      freq: 150,
      dur: 0.14,
      type: "triangle",
      gain: 0.017 * level,
      slideTo: 205,
      filter: 1100,
      when: now + 0.21,
    });
    this.noiseBurst(0.012 * level, 0.22, 1700, "bandpass", now + 0.02, 800);
  }

  /**
   * A hen in three shapes, each drifting up to ±40 cents. The ninth bird home
   * should not sound like the first one, and the flock is the most repeated
   * sound in the round.
   */
  cluck(pitch = 1) {
    const now = (this.ctx?.currentTime ?? 0) + 0.01;
    const variant = Math.floor(Math.random() * 3);
    const drift = Math.pow(2, (Math.random() * 80 - 40) / 1200);
    const base = 760 * pitch * drift;
    this.logSfx("cluck", variant, base, variant === 0 ? 3 : 2);
    if (variant === 0) {
      // three clipped notes, falling: the classic cluck
      for (let i = 0; i < 3; i++) {
        this.fx({ freq: base - i * 90, dur: 0.055, type: "square", gain: 0.035, filter: 1900, when: now + i * 0.075, slideTo: (base - i * 90) * 0.68 });
      }
    } else if (variant === 1) {
      // bock … bock: a short question and a longer answer
      this.fx({ freq: base * 1.08, dur: 0.05, type: "square", gain: 0.034, filter: 2100, when: now, slideTo: base * 0.92 });
      this.fx({ freq: base * 0.96, dur: 0.13, type: "square", gain: 0.032, filter: 1700, when: now + 0.14, slideTo: base * 0.6 });
    } else {
      // the rising gawk, then a low note settling under it
      this.fx({ freq: base * 0.84, dur: 0.09, type: "square", gain: 0.033, filter: 2000, when: now, slideTo: base * 1.24 });
      this.fx({ freq: base * 0.78, dur: 0.11, type: "triangle", gain: 0.03, filter: 1500, when: now + 0.16, slideTo: base * 0.54 });
    }
  }

  flap() {
    this.noiseBurst(0.05, 0.13, 1400, "bandpass", undefined, 3200);
  }

  shoo() {
    this.noiseBurst(0.09, 0.24, 500, "bandpass", undefined, 2600);
    this.fx({ freq: 300, dur: 0.22, type: "triangle", gain: 0.05, slideTo: 120, filter: 900 });
  }

  pickup() {
    const now = this.ctx?.currentTime ?? 0;
    [880, 1174.7, 1568].forEach((f, i) =>
      this.fx({ freq: f, dur: 0.22, type: "triangle", gain: 0.09, when: now + i * 0.06, filter: 4000 }),
    );
  }

  join() {
    const now = this.ctx?.currentTime ?? 0;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
      this.fx({ freq: f, dur: 0.5, type: "triangle", gain: 0.09, attack: 0.005, when: now + i * 0.09, filter: 5200 }),
    );
  }

  /**
   * A character's own five-note phrase, transposed by `step` semitones so no two
   * of them sound the same. Pree Pree and Rambo get the loud one.
   */
  motif(step = 0, loud = false) {
    this.duck(900);
    const now = this.ctx?.currentTime ?? 0;
    const pent = [523.25, 587.33, 659.25, 783.99, 880.0];
    const pattern = [0, 2, 4, 3, 1];
    const ratio = Math.pow(2, (step % 12) / 12);
    pattern.forEach((p, i) =>
      this.fx({
        freq: pent[p] * ratio,
        dur: 0.46,
        type: "triangle",
        gain: loud ? 0.115 : 0.075,
        attack: 0.005,
        when: now + i * 0.1,
        filter: 5400,
      }),
    );
  }

  cooped() {
    const now = this.ctx?.currentTime ?? 0;
    [392, 523.25, 659.25].forEach((f, i) =>
      this.fx({ freq: f, dur: 0.3, type: "sine", gain: 0.07, when: now + i * 0.05 }),
    );
    this.cluck();
  }

  call() {
    const now = this.ctx?.currentTime ?? 0;
    this.fx({ freq: 900, dur: 0.1, type: "sine", gain: 0.06, slideTo: 1400, when: now });
    this.fx({ freq: 1250, dur: 0.12, type: "sine", gain: 0.05, slideTo: 1750, when: now + 0.14 });
  }

  /** An intake of breath: filtered noise rising, held as long as the finger is. */
  breathIn() {
    this.noiseBurst(0.05, 0.42, 620, "bandpass", undefined, 1900);
  }

  blow() {
    this.noiseBurst(0.11, 0.3, 900, "lowpass", undefined, 300);
  }

  pop() {
    this.fx({ freq: 620, dur: 0.09, type: "sine", gain: 0.09, slideTo: 320 });
  }

  click() {
    this.fx({ freq: 520, dur: 0.06, type: "triangle", gain: 0.07, slideTo: 700 });
  }

  pet() {
    this.fx({ freq: 380, dur: 0.18, type: "sine", gain: 0.06, slideTo: 520, vibrato: 10, vibratoRate: 12 });
  }

  /** Belma's two-note woof. */
  bark(pitch = 1) {
    const now = this.ctx?.currentTime ?? 0;
    for (let i = 0; i < 2; i++) {
      const t0 = now + i * 0.14;
      this.fx({ freq: 260 * pitch, dur: 0.13, type: "sawtooth", gain: 0.06, slideTo: 150 * pitch, filter: 1300, when: t0 });
      this.fx({ freq: 520 * pitch, dur: 0.1, type: "triangle", gain: 0.035, slideTo: 280 * pitch, filter: 2100, when: t0 });
    }
  }

  pant() {
    this.noiseBurst(0.03, 0.18, 1500, "bandpass", undefined, 900);
  }

  firework() {
    this.noiseBurst(0.16, 0.7, 900, "lowpass", undefined, 120);
    const now = (this.ctx?.currentTime ?? 0) + 0.12;
    for (let i = 0; i < 7; i++) {
      this.noiseBurst(0.05, 0.05, 3000 + Math.random() * 3000, "bandpass", now + Math.random() * 0.5);
    }
  }

  fanfare() {
    this.duck(1600);
    const now = this.ctx?.currentTime ?? 0;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568];
    notes.forEach((f, i) =>
      this.fx({ freq: f, dur: 1.1, type: "triangle", gain: 0.09, when: now + i * 0.11, filter: 6000 }),
    );
    this.fx({ freq: 130.81, dur: 2.2, type: "sine", gain: 0.08, when: now, attack: 0.05 });
  }
}
