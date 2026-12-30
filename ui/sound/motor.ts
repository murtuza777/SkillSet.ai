import type { Desk } from './desk';

/** The van's motor: a small soft purr with two gears, a thin whine, and the road under the wheels. */
export class Motor {
  private parts: { low: AudioParam[]; whine: AudioParam; open: AudioParam; purr: AudioParam; sing: AudioParam; road: AudioParam; roll: AudioParam; out: GainNode; stop: AudioScheduledSourceNode[] } | null = null;
  private gear = 1;
  private last = -1;

  constructor(private readonly desk: Desk) {}

  private start() {
    const { ctx, pink, motor } = this.desk;
    const out = ctx.createGain();
    out.gain.value = 0;
    out.connect(motor);
    const gain = (value: number, to: AudioNode) => { const node = ctx.createGain(); node.gain.value = value; node.connect(to); return node; };
    const filter = (type: BiquadFilterType, freq: number, q: number, to: AudioNode) => { const node = ctx.createBiquadFilter(); node.type = type; node.frequency.value = freq; node.Q.value = q; node.connect(to); return node; };
    const stop: AudioScheduledSourceNode[] = [];
    const wave = (type: OscillatorType, freq: number, loud: number, to: AudioNode) => { const node = ctx.createOscillator(); node.type = type; node.frequency.value = freq; node.connect(gain(loud, to)); node.start(); stop.push(node); return node.frequency; };
    const purr = gain(0.2, out);
    const open = filter('lowpass', 420, 1.6, purr);
    // Two strokes that are not equally strong: put-ter, put-ter.
    const low = [wave('sawtooth', 32, 0.5, open), wave('square', 16, 0.32, open), wave('triangle', 64.3, 0.4, open)];
    const sing = gain(0, out);
    const whine = wave('triangle', 230, 1, sing);
    const roll = gain(0, out);
    const road = filter('bandpass', 600, 0.6, roll);
    const noise = ctx.createBufferSource();
    noise.buffer = pink;
    noise.loop = true;
    noise.connect(road);
    noise.start();
    stop.push(noise);
    this.last = -1;
    this.gear = 1;
    return { low, whine, open: open.frequency, purr: purr.gain, sing: sing.gain, road: road.frequency, roll: roll.gain, out, stop };
  }

  /** 0 is standing with the motor on, 1 is as fast as it goes. Null stops it, softly. */
  set(speed: number | null) {
    const t = this.desk.ctx.currentTime;
    if (speed === null) {
      if (!this.parts) return;
      const { out, stop } = this.parts;
      this.parts = null;
      out.gain.setTargetAtTime(0, t, 0.09);
      for (const one of stop) one.stop(t + 0.7);
      stop[0].onended = () => out.disconnect();
      return;
    }
    const v = Math.min(1, Math.max(0, speed));
    if (this.parts && Math.abs(v - this.last) < 0.012) return;
    const parts = (this.parts ??= this.start());
    this.last = v;
    // The second gear comes a bit later than it goes, so it never flutters between the two.
    if (this.gear === 1 && v > 0.52) this.gear = 2;
    if (this.gear === 2 && v < 0.4) this.gear = 1;
    const turns = this.gear === 1 ? 32 + v * 92 : 44 + (v - 0.4) * 68;
    parts.low.forEach((freq, n) => freq.setTargetAtTime(turns * [1, 0.5, 2.01][n], t, 0.05));
    parts.whine.setTargetAtTime(turns * 7.2, t, 0.05);
    parts.open.setTargetAtTime(360 + v * 780, t, 0.08);
    parts.purr.setTargetAtTime(0.15 + v * 0.06, t, 0.1);
    parts.sing.setTargetAtTime(v * 0.011, t, 0.1);
    parts.road.setTargetAtTime(380 + v * 1100, t, 0.1);
    parts.roll.setTargetAtTime(v * v * 0.16, t, 0.12);
    parts.out.gain.setTargetAtTime(0.36, t, 0.12);
  }
}
