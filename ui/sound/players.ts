import type { Desk } from './desk';

/** One beat at 84 beats a minute. */
export const BEAT = 60 / 84;
export const BAR = BEAT * 4;
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);

/**
 * One mood of the band: its own faders, so it can fade away while the next one starts.
 * All players play into it. Everything is planned a little ahead, `t` is the clock of the sound card.
 */
export class Stand {
  readonly fader: GainNode;
  private readonly dry: GainNode;
  private readonly keys: BiquadFilterNode;
  private readonly sway: GainNode;
  private readonly always: AudioScheduledSourceNode[] = [];

  constructor(readonly desk: Desk, readonly t: number, loud: number, wet: number) {
    const { ctx } = desk;
    this.fader = ctx.createGain();
    this.fader.connect(desk.music);
    this.dry = ctx.createGain();
    this.dry.gain.value = loud;
    this.dry.connect(this.fader);
    const send = ctx.createGain();
    send.gain.value = wet;
    this.dry.connect(send);
    // The room hangs on the fader too, or a mood would live on in its echo.
    const gate = ctx.createGain();
    send.connect(gate).connect(desk.room);
    this.gates = [this.fader.gain, gate.gain];
    this.ends = [this.fader, gate];

    // The electric piano: soft on top, and slowly from ear to ear, like the old ones.
    this.keys = ctx.createBiquadFilter();
    this.keys.type = 'lowpass';
    this.keys.frequency.value = 2800;
    this.keys.Q.value = 0.4;
    const pan = ctx.createStereoPanner();
    this.keys.connect(pan).connect(this.dry);
    this.slow(4.4, 0.28, pan.pan);
    // A tape that does not turn quite evenly.
    this.sway = ctx.createGain();
    this.sway.gain.value = 1;
    this.slow(0.37, 4, this.sway);
    this.slow(5.1, 1.2, this.sway);
  }

  private readonly gates: AudioParam[];
  private readonly ends: AudioNode[];
  get rand() { return this.desk.rand; }

  private slow(speed: number, deep: number, to: AudioParam | AudioNode) {
    const wave = this.desk.ctx.createOscillator();
    wave.frequency.value = speed;
    const gain = this.desk.ctx.createGain();
    gain.gain.value = deep;
    wave.connect(gain);
    if (to instanceof AudioParam) gain.connect(to); else gain.connect(to);
    wave.start(this.t);
    this.always.push(wave);
  }

  /** Fades to `value` from a moment on. Asking again forgets what was asked before. */
  fade(value: number, at: number, seconds: number) {
    for (const gate of this.gates) {
      gate.cancelScheduledValues(0);
      gate.setTargetAtTime(value, at, Math.max(0.005, seconds / 4));
    }
  }

  from(value: number) { for (const gate of this.gates) gate.value = value; }

  end() {
    for (const wave of this.always) wave.stop();
    for (const node of this.ends) node.disconnect();
  }

  private env(t: number, peak: number, up: number, hold: number, down: number, to: AudioNode) {
    const gain = this.desk.ctx.createGain(), g = gain.gain;
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(peak, t + up);
    if (hold) g.setValueAtTime(peak, t + up + hold);
    g.exponentialRampToValueAtTime(peak * 0.004, t + up + hold + down);
    g.linearRampToValueAtTime(0, t + up + hold + down + 0.01);
    gain.connect(to);
    return { gain, end: t + up + hold + down + 0.012 };
  }

  private osc(type: OscillatorType, freq: number, t: number, end: number, to: AudioNode | AudioParam, sway = false) {
    const wave = this.desk.ctx.createOscillator();
    wave.type = type;
    wave.frequency.setValueAtTime(freq, t);
    if (to instanceof AudioParam) wave.connect(to); else wave.connect(to);
    if (sway) this.sway.connect(wave.detune);
    wave.start(t);
    wave.stop(end);
    return wave;
  }

  private hiss(t: number, end: number, type: BiquadFilterType, freq: number, q: number, to: AudioNode, pink = false) {
    const source = this.desk.ctx.createBufferSource();
    source.buffer = pink ? this.desk.pink : this.desk.white;
    source.loop = true;
    const filter = this.desk.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t);
    filter.Q.value = q;
    source.connect(filter).connect(to);
    source.start(t, this.rand() * 2);
    source.stop(end);
    return filter;
  }

  private at(side: number) {
    const pan = this.desk.ctx.createStereoPanner();
    pan.pan.value = side;
    pan.connect(this.dry);
    return pan;
  }

  /** One note of the electric piano. */
  key(t: number, note: number, loud: number, long: number) {
    const freq = hz(note), { ctx } = this.desk;
    // A held note dies by itself, a short one is stopped by the felt.
    const ring = Math.min(long, 3.2 - (note - 50) * 0.02);
    const gain = ctx.createGain(), g = gain.gain;
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(loud, t + 0.006);
    g.exponentialRampToValueAtTime(loud * 0.42, t + 0.34);
    g.exponentialRampToValueAtTime(loud * 0.42 * Math.exp(-ring * 0.75), t + 0.35 + ring);
    g.setTargetAtTime(0, t + 0.35 + ring, 0.045);
    const end = t + 0.35 + ring + 0.3;
    gain.connect(this.keys);
    const wave = this.osc('sine', freq, t, end, gain, true);
    const bite = ctx.createGain();
    bite.gain.setValueAtTime(freq * (0.7 + loud * 3.2), t);
    bite.gain.exponentialRampToValueAtTime(freq * 0.42, t + 0.5);
    this.osc('sine', freq, t, end, bite, true);
    bite.connect(wave.frequency);
    // The little tine: a touch of glass at the start of every note.
    const tine = this.env(t, loud * 0.16, 0.002, 0, 0.13, this.keys);
    this.osc('sine', freq * 5.98, t, tine.end, tine.gain);
  }

  /** A chord, rolled a little from low to high. */
  chord(t: number, notes: number[], loud: number, long: number, roll = 0.011) {
    notes.forEach((note, n) => this.key(t + n * roll + this.rand() * 0.004, note, loud * (0.86 + this.rand() * 0.2) * (n === notes.length - 1 ? 1.12 : 1), long));
  }

  /** A big wooden bass, plucked. */
  bass(t: number, note: number, loud: number, long: number) {
    const freq = hz(note);
    const { gain, end } = this.env(t, loud, 0.007, 0, long + 0.22, this.dry);
    const body = this.desk.ctx.createBiquadFilter();
    body.type = 'lowpass';
    body.Q.value = 1.1;
    body.frequency.setValueAtTime(1050, t);
    body.frequency.exponentialRampToValueAtTime(270, t + 0.17);
    body.connect(gain);
    const wave = this.osc('triangle', freq * 1.03, t, end, body);
    wave.frequency.exponentialRampToValueAtTime(freq, t + 0.03);
    const low = this.desk.ctx.createGain();
    low.gain.value = 0.4;
    low.connect(body);
    this.osc('sine', freq, t, end, low);
    // An octave up, so a phone has something to play as well.
    const edge = this.desk.ctx.createGain();
    edge.gain.value = 0.55;
    edge.connect(body);
    this.osc('triangle', freq * 2, t, end, edge);
    const finger = this.env(t, loud * 0.5, 0.001, 0, 0.022, this.dry);
    this.hiss(t, finger.end, 'bandpass', 760, 1.4, finger.gain);
  }

  kick(t: number, loud: number) {
    const { gain, end } = this.env(t, loud, 0.003, 0.01, 0.2, this.dry);
    const wave = this.osc('sine', 124, t, end, gain);
    wave.frequency.exponentialRampToValueAtTime(49, t + 0.085);
    const felt = this.env(t, loud * 0.5, 0.001, 0, 0.016, this.dry);
    this.hiss(t, felt.end, 'lowpass', 1100, 0.7, felt.gain);
  }

  /** A brush on a cymbal or, longer and lower, over the skin of a drum. */
  brush(t: number, loud: number, long = 0.06, freq = 6600, side = 0.22, q = 0.7) {
    const { gain, end } = this.env(t, loud, long * 0.22, 0, long, this.at(side));
    this.hiss(t, end, 'bandpass', freq * (0.95 + this.rand() * 0.1), q, gain);
  }

  snare(t: number, loud: number) {
    this.brush(t, loud, 0.17, 2300, -0.12, 0.5);
    this.brush(t + 0.004, loud * 0.5, 0.05, 5200, -0.12, 0.8);
    const { gain, end } = this.env(t, loud * 0.45, 0.002, 0, 0.055, this.dry);
    this.osc('sine', 196, t, end, gain);
  }

  /** The stick across the edge of the drum. */
  rim(t: number, loud: number, freq = 1720, side = -0.2) {
    const { gain, end } = this.env(t, loud, 0.001, 0, 0.038, this.at(side));
    this.osc('triangle', freq, t, end, gain);
    const { gain: low, end: last } = this.env(t, loud * 0.7, 0.001, 0, 0.03, this.at(side));
    this.osc('sine', freq * 0.31, t, last, low);
  }

  clap(t: number, loud: number, side = 0) {
    const to = this.at(side);
    for (const [late, part] of [[0, 0.6], [0.011, 0.7], [0.021, 1]]) {
      const { gain, end } = this.env(t + late, loud * part, 0.001, 0, part === 1 ? 0.1 : 0.012, to);
      this.hiss(t + late, end, 'bandpass', 1350, 1.1, gain);
    }
  }

  /** Metal bars and soft mallets. */
  vibes(t: number, note: number, loud: number, long: number) {
    const freq = hz(note), to = this.at(0.16);
    const { gain, end } = this.env(t, loud, 0.005, 0, 0.75 + long * 0.75, to);
    this.osc('sine', freq, t, end, gain, true);
    const top = this.env(t, loud * 0.2, 0.002, 0, 0.36, to);
    this.osc('sine', freq * 3.98, t, top.end, top.gain);
    const beat = this.env(t, loud * 0.05, 0.001, 0, 0.05, to);
    this.osc('sine', freq * 9.6, t, beat.end, beat.gain);
  }

  /** Breath and a tone that finds its place. */
  whistle(t: number, note: number, loud: number, long: number, before?: number) {
    const freq = hz(note), seconds = long * BEAT;
    const { gain, end } = this.env(t, loud, 0.05, Math.max(0.02, seconds - 0.12), 0.16, this.at(-0.3));
    const wave = this.osc('sine', before ? hz(before) : freq * 0.965, t, end, gain, true);
    wave.frequency.exponentialRampToValueAtTime(freq, t + 0.07);
    // It only trembles when a note is long enough.
    const shake = this.desk.ctx.createGain();
    shake.gain.setValueAtTime(0, t);
    shake.gain.linearRampToValueAtTime(freq * 0.0085, t + 0.5);
    this.osc('sine', 5.4, t, end, shake);
    shake.connect(wave.frequency);
    const air = this.desk.ctx.createGain();
    air.gain.value = 0.2;
    air.connect(gain);
    this.hiss(t, end, 'bandpass', freq * 1.5, 1.4, air);
  }

  /** Reeds and bellows. */
  reeds(t: number, note: number, loud: number, long: number, to: AudioNode = this.at(-0.1)) {
    const freq = hz(note);
    const { gain, end } = this.env(t, loud, 0.012, long * BEAT * 0.8, 0.05, to);
    const soft = this.desk.ctx.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 2600;
    soft.connect(gain);
    for (const off of [0.9965, 1.0042]) this.osc('sawtooth', freq * off, t, end, soft);
  }

  /** Something low that walks on its toes. */
  clarinet(t: number, note: number, loud: number, long: number) {
    const { gain, end } = this.env(t, loud, 0.018, long * BEAT * 0.75, 0.07, this.at(0.2));
    const soft = this.desk.ctx.createBiquadFilter();
    soft.type = 'lowpass';
    soft.Q.value = 1.4;
    soft.frequency.setValueAtTime(500, t);
    soft.frequency.linearRampToValueAtTime(1250, t + 0.05);
    soft.connect(gain);
    const wave = this.osc('square', hz(note) * 0.985, t, end, soft);
    wave.frequency.exponentialRampToValueAtTime(hz(note), t + 0.04);
  }

  /** Strings that hold their breath. */
  shiver(t: number, notes: number[], loud: number, long: number) {
    const { ctx } = this.desk;
    const gain = ctx.createGain(), g = gain.gain;
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(loud, t + long * 0.75);
    g.linearRampToValueAtTime(0, t + long);
    const bow = ctx.createGain();
    bow.gain.value = 0.55;
    const deep = ctx.createGain();
    deep.gain.value = 0.45;
    this.osc('triangle', 9.5, t, t + long, deep);
    deep.connect(bow.gain);
    const soft = ctx.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 1500;
    soft.connect(bow).connect(gain).connect(this.dry);
    for (const note of notes) for (const off of [0.997, 1.003]) this.osc('sawtooth', hz(note) * off, t, t + long, soft);
  }

  /** The heart: two soft knocks behind a wall. */
  heart(t: number, loud: number) {
    for (const [late, part, from] of [[0, 1, 92], [0.17, 0.72, 78]]) {
      const { gain, end } = this.env(t + late, loud * part, 0.012, 0, 0.17, this.dry);
      const wave = this.osc('sine', from, t + late, end, gain);
      wave.frequency.exponentialRampToValueAtTime(from * 0.6, t + late + 0.12);
      const skin = this.env(t + late, loud * part * 0.6, 0.008, 0, 0.09, this.dry);
      this.osc('triangle', from * 2.4, t + late, skin.end, skin.gain);
    }
  }

  /** One cricket says its thing: a few very fast scrapes. */
  cricket(t: number, freq: number, loud: number, side: number, times = 3) {
    const to = this.at(side);
    const gain = this.desk.ctx.createGain(), g = gain.gain;
    g.setValueAtTime(0, t);
    for (let n = 0; n < times; n++) {
      const at = t + n * 0.037;
      g.linearRampToValueAtTime(loud * (0.6 + 0.4 * Math.sin(((n + 1) / (times + 1)) * Math.PI)), at + 0.009);
      g.linearRampToValueAtTime(0, at + 0.027);
    }
    gain.connect(to);
    const end = t + times * 0.037 + 0.01;
    this.osc('sine', freq, t, end, gain);
    const thin = this.desk.ctx.createGain();
    thin.gain.value = 0.25;
    thin.connect(gain);
    this.osc('sine', freq * 1.98, t, end, thin);
  }

  /** The sea behind the houses. It plays until the mood ends. */
  sea(loud: number) {
    const { ctx, pink } = this.desk;
    for (const [side, speed, freq] of [[-0.6, 0.083, 520], [0.6, 0.061, 760]]) {
      const source = ctx.createBufferSource();
      source.buffer = pink;
      source.loop = true;
      source.playbackRate.value = side < 0 ? 0.8 : 0.93;
      const soft = ctx.createBiquadFilter();
      soft.type = 'lowpass';
      soft.frequency.value = freq;
      const swell = ctx.createGain();
      swell.gain.setValueAtTime(0, this.t);
      swell.gain.linearRampToValueAtTime(loud, this.t + 1.5);
      source.connect(soft).connect(swell).connect(this.at(side));
      this.slow(speed, loud * 0.62, swell.gain);
      this.slow(speed, freq * 0.4, soft.frequency);
      source.start(this.t, this.rand() * 2);
      this.always.push(source);
    }
  }

  /** What you hear when everything is off. */
  hum(loud: number) {
    const { ctx } = this.desk;
    const all = ctx.createGain();
    all.gain.setValueAtTime(0, this.t);
    all.gain.linearRampToValueAtTime(loud, this.t + 1.6);
    all.connect(this.dry);
    for (const [freq, part] of [[55, 0.8], [55.35, 0.5], [82.6, 0.34], [110.2, 0.7], [110.6, 0.5], [165.4, 0.34], [220.7, 0.36], [331, 0.16], [441.5, 0.07]]) {
      const wave = ctx.createOscillator();
      wave.frequency.value = freq;
      const gain = ctx.createGain();
      gain.gain.value = part;
      wave.connect(gain).connect(all);
      wave.start(this.t);
      this.always.push(wave);
    }
    const air = ctx.createBufferSource();
    air.buffer = this.desk.pink;
    air.loop = true;
    const soft = ctx.createBiquadFilter();
    soft.type = 'bandpass';
    soft.frequency.value = 240;
    soft.Q.value = 0.8;
    const quiet = ctx.createGain();
    quiet.gain.value = 0.5;
    air.connect(soft).connect(quiet).connect(all);
    air.start(this.t);
    this.always.push(air);
  }
}
