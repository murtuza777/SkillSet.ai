import type { Desk } from './desk';

/** A number, or a line of [seconds, value] that it follows. */
export type Path = number | [number, number][];
/** How loud, and how it comes and goes. `down` is the time until nobody hears it any more. */
export interface Shape { at?: number; peak: number; up?: number; hold?: number; down: number }
interface Tone { type?: OscillatorType; to?: AudioNode; wobble?: [hz: number, cents: number] }
interface Hiss { type?: BiquadFilterType; q?: number; pink?: boolean; to?: AudioNode }

/** One play of one sound: a few tools that all count from the same moment. */
export class Shot {
  private last: AudioScheduledSourceNode | null = null;
  /** Seconds until everything is quiet. */
  long = 0;

  constructor(readonly desk: Desk, readonly out: AudioNode, readonly t: number, readonly tune = 1) {}

  get ctx() { return this.desk.ctx; }
  /** A number that is a little different each time. */
  about(value: number, part = 0.05) { return value * (1 + (this.desk.rand() * 2 - 1) * part); }
  between(least: number, most: number) { return least + this.desk.rand() * (most - least); }

  private follow(param: AudioParam, path: Path, at: number, times = 1) {
    if (typeof path === 'number') { param.setValueAtTime(path * times, this.t + at); return; }
    path.forEach(([when, value], n) => {
      if (n) param.exponentialRampToValueAtTime(value * times, this.t + at + when);
      else param.setValueAtTime(value * times, this.t + at + when);
    });
  }

  private run(source: AudioScheduledSourceNode, at: number, end: number) {
    source.start(this.t + at);
    source.stop(this.t + end);
    if (end > this.long) { this.long = end; this.last = source; }
  }

  /** Comes up fast, dies like a real thing does, and always ends at nothing, so it never clicks. */
  shape({ at = 0, peak, up = 0.002, hold = 0, down }: Shape, to: AudioNode = this.out) {
    const gain = this.ctx.createGain();
    const g = gain.gain, t = this.t + at;
    // Silent before its first event too, or one loud sample can slip through.
    g.value = 0;
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(peak, t + up);
    if (hold) g.setValueAtTime(peak, t + up + hold);
    g.exponentialRampToValueAtTime(peak * 0.003, t + up + hold + down);
    g.linearRampToValueAtTime(0, t + up + hold + down + 0.006);
    gain.connect(to);
    return { gain, end: at + up + hold + down + 0.008 };
  }

  /** The same, but struck again and again. */
  strikes(times: number[], peak: number, down: number, to: AudioNode = this.out) {
    const gain = this.ctx.createGain();
    const g = gain.gain;
    g.value = 0;
    g.setValueAtTime(0, this.t + times[0]);
    times.forEach((at, n) => {
      const next = times[n + 1] ?? at + down;
      const long = Math.min(down, next - at) - 0.003;
      g.linearRampToValueAtTime(peak, this.t + at + 0.003);
      g.exponentialRampToValueAtTime(peak * Math.exp((-5.8 * long) / down), this.t + at + long);
    });
    const end = times.at(-1)! + down + 0.01;
    g.linearRampToValueAtTime(0, this.t + end);
    gain.connect(to);
    return { gain, from: times[0], end };
  }

  tone(path: Path, shape: Shape, { type = 'sine', to, wobble }: Tone = {}) {
    const osc = this.ctx.createOscillator();
    osc.type = type;
    const at = shape.at ?? 0;
    this.follow(osc.frequency, path, at, this.tune);
    const { gain, end } = this.shape(shape, to);
    osc.connect(gain);
    this.run(osc, at, end);
    if (wobble) this.shake(osc.detune, wobble[0], wobble[1], at, end);
    return osc;
  }

  /** Lets a number go up and down by itself. */
  shake(param: AudioParam, hz: number, by: number, at: number, end: number) {
    const slow = this.ctx.createOscillator();
    slow.frequency.value = hz;
    const deep = this.ctx.createGain();
    deep.gain.value = by;
    slow.connect(deep).connect(param);
    this.run(slow, at, end);
  }

  noise(path: Path, shape: Shape, { type = 'bandpass', q = 1, pink = false, to }: Hiss = {}) {
    const source = this.ctx.createBufferSource();
    source.buffer = pink ? this.desk.pink : this.desk.white;
    source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    const at = shape.at ?? 0;
    this.follow(filter.frequency, path, at, this.tune);
    // A narrow slice of noise is much quieter than all of it. This makes `peak` mean the same everywhere.
    const middle = typeof path === 'number' ? path : path.reduce((sum, [, hz]) => sum + hz, 0) / path.length;
    const wide = type === 'bandpass' ? middle / q : type === 'lowpass' ? middle : 14000;
    const even = pink ? (type === 'lowpass' ? 2.6 : 4.4 * Math.sqrt(q)) : Math.min(5.5, Math.sqrt(12000 / wide));
    const { gain, end } = this.shape({ ...shape, peak: shape.peak * even }, to);
    source.connect(filter).connect(gain);
    source.start(this.t + at, this.desk.rand() * 2);
    source.stop(this.t + end);
    if (end > this.long) { this.long = end; this.last = source; }
  }

  /** One wave shaking another: bells, metal, electric pianos. `bright` is how rich it starts, `fade` how fast that goes. */
  fm(path: Path, ratio: number, bright: number, fade: number, shape: Shape, { type = 'sine', to, wobble }: Tone = {}) {
    const osc = this.tone(path, shape, { type, to, wobble });
    const at = shape.at ?? 0;
    const base = (typeof path === 'number' ? path : path[0][1]) * this.tune;
    const mod = this.ctx.createOscillator();
    mod.frequency.value = base * ratio;
    const deep = this.ctx.createGain();
    deep.gain.setValueAtTime(base * ratio * bright, this.t + at);
    deep.gain.exponentialRampToValueAtTime(base * ratio * bright * 0.02 + 0.01, this.t + at + fade);
    mod.connect(deep).connect(osc.frequency);
    this.run(mod, at, at + (shape.up ?? 0.002) + (shape.hold ?? 0) + shape.down + 0.008);
  }

  /** A thing that rings: every partial has its own size and its own time to die. */
  bell(base: number, partials: [ratio: number, loud: number, down: number][], at = 0, times = 1, to?: AudioNode) {
    for (const [ratio, loud, down] of partials) this.tone(base * ratio, { at, peak: loud * times, down, up: 0.0015 }, { to });
  }

  filter(type: BiquadFilterType, path: Path, q = 0.7, to: AudioNode = this.out) {
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    this.follow(filter.frequency, path, 0);
    filter.connect(to);
    return filter;
  }

  gain(loud: number, to: AudioNode = this.out) {
    const gain = this.ctx.createGain();
    gain.gain.value = loud;
    gain.connect(to);
    return gain;
  }

  /** From left (-1) to right (1), and it may travel. */
  pan(path: [number, number][], to: AudioNode = this.out) {
    const pan = this.ctx.createStereoPanner();
    path.forEach(([when, value], n) => { if (n) pan.pan.linearRampToValueAtTime(value, this.t + when); else pan.pan.setValueAtTime(value, this.t + when); });
    pan.connect(to);
    return pan;
  }

  /** Calls back when the last bit is over. */
  done(tell: () => void) { if (this.last) this.last.onended = tell; else tell(); }
  /** Something from outside belongs to this sound too. */
  owns(source: AudioScheduledSourceNode, end: number) { if (end > this.long) { this.long = end; this.last = source; } }
}
