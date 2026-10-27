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
};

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
  muted = false;
  ready = false;

  constructor() {
    try {
      this.muted = localStorage.getItem("foc_muted") === "1";
    } catch {
      this.muted = false;
    }
  }

  /** Must be called from a user gesture. Safe to call repeatedly. */
  async unlock() {
    if (this.ready) {
      if (this.ctx && this.ctx.state === "suspended") await this.ctx.resume();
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

    const musicBus = ctx.createGain();
    musicBus.gain.value = 0.3;
    musicBus.connect(master);
    this.musicBus = musicBus;

    const sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.85;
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
    wet.connect(master);

    // white noise buffer for wind, feathers and fireworks
    const len = Math.floor(ctx.sampleRate * 1.2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noise = buf;

    this.ready = true;
    await ctx.resume();
    this.startMusic();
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

  startMusic() {
    if (!this.ctx || this.timer !== null) return;
    this.nextBeat = this.ctx.currentTime + 0.25;
    this.beat = 0;
    this.timer = window.setInterval(() => this.schedule(), 70);
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx) return;
    while (this.nextBeat < ctx.currentTime + 0.35) {
      this.playBeat(this.beat, this.nextBeat);
      this.beat++;
      this.nextBeat += this.tempo;
    }
  }

  private playBeat(beat: number, when: number) {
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
        });
      });
      this.tone({ freq: chord[0] / 2, dur: this.tempo * 2.2, type: "sine", gain: 0.11, attack: 0.06, release: 1.2, when });
    }

    // music-box melody: pentatonic, sparse and gentle
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const pattern = [0, 2, 4, 3, 5, 4, 2, 1, 3, 2, 0, 4];
    const idx = pattern[(beat * 5) % pattern.length];
    const play = (beat * 7) % 9 !== 0 && !(bar === 3 && inBar === 2);
    if (play) {
      this.tone({
        freq: scale[idx] * (bar >= 4 ? 1 : 1),
        dur: 1.3,
        type: "triangle",
        gain: 0.055,
        attack: 0.005,
        release: 1.1,
        when: when + (inBar === 2 ? 0.18 : 0),
        filter: 3600,
      });
      this.tone({
        freq: scale[idx] * 2,
        dur: 0.5,
        type: "sine",
        gain: 0.014,
        attack: 0.004,
        release: 0.4,
        when,
      });
    }
    // brushed shaker on the third beat
    if (inBar === 2) this.noiseBurst(0.035, 0.05, 5200, "highpass", when);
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
    const bus = this.musicBus;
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

  private noiseBurst(gain: number, dur: number, freq: number, type: BiquadFilterType = "lowpass", when?: number, slideTo?: number) {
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
    g.connect(this.sfxBus);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  /** Short game sound effects, played on the SFX bus. */
  private fx(o: ToneOpts) {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus) return;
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

  step() {
    this.noiseBurst(0.035, 0.06, 700);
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

  cluck() {
    const now = this.ctx?.currentTime ?? 0;
    for (let i = 0; i < 3; i++) {
      this.fx({ freq: 760 - i * 90, dur: 0.055, type: "square", gain: 0.035, filter: 1900, when: now + i * 0.075, slideTo: 520 - i * 60 });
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
    const now = this.ctx?.currentTime ?? 0;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568];
    notes.forEach((f, i) =>
      this.fx({ freq: f, dur: 1.1, type: "triangle", gain: 0.09, when: now + i * 0.11, filter: 6000 }),
    );
    this.fx({ freq: 130.81, dur: 2.2, type: "sine", gain: 0.08, when: now, attack: 0.05 });
  }
}
