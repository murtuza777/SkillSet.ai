/**
 * The mixing desk: every sound goes in here and comes out as one picture that never gets too loud.
 * It takes any audio context, so a test can play the whole game into a file.
 */
export interface Desk {
  ctx: BaseAudioContext;
  effects: GainNode;
  voices: GainNode;
  music: GainNode;
  /** Turns the music down a little while somebody talks. */
  duck: AudioParam;
  motor: GainNode;
  /** Whatever goes in here comes back as a small room. */
  room: GainNode;
  /** The big switch at the end. Starts open. */
  main: GainNode;
  white: AudioBuffer;
  pink: AudioBuffer;
  rand: () => number;
}

const LONG = 2.7;

const makeNoise = (ctx: BaseAudioContext, rand: () => number, pink: boolean) => {
  const size = Math.round(ctx.sampleRate * LONG), seam = Math.round(ctx.sampleRate * 0.05);
  const data = new Float32Array(size + seam);
  let [a, b, c] = [0, 0, 0];
  for (let i = 0; i < data.length; i++) {
    const w = rand() * 2 - 1;
    if (!pink) { data[i] = w; continue; }
    // Three slow followers added up fall off like wind, sea and cloth do.
    a = 0.99765 * a + w * 0.099;
    b = 0.963 * b + w * 0.2965;
    c = 0.57 * c + w * 1.0527;
    data[i] = (a + b + c + w * 0.1848) * 0.16;
  }
  // What comes after the end is mixed into the start, so a loop has no seam.
  for (let i = 0; i < seam; i++) { const t = (i / seam) * (Math.PI / 2); data[i] = data[i] * Math.sin(t) + data[size + i] * Math.cos(t); }
  const buffer = ctx.createBuffer(1, size, ctx.sampleRate);
  buffer.copyToChannel(data.subarray(0, size), 0);
  return buffer;
};

/** A small warm room made of noise: a few early walls, then a tail that gets darker while it dies. */
const makeRoom = (ctx: BaseAudioContext, rand: () => number, seconds = 1.25) => {
  const rate = ctx.sampleRate;
  const buffer = ctx.createBuffer(2, Math.round(rate * seconds), rate);
  for (let side = 0; side < 2; side++) {
    const data = buffer.getChannelData(side);
    let soft = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      const open = 0.62 * Math.exp(-t * 3.4) + 0.05;
      soft += ((rand() * 2 - 1) - soft) * open;
      const start = Math.min(1, Math.max(0, (t - 0.006) / 0.012));
      const end = Math.min(1, (seconds - t) / 0.08);
      data[i] = soft * start * end * Math.exp(-t * 5.2);
    }
    for (const [ms, loud] of side ? [[11, 0.5], [23, 0.34], [37, 0.22]] : [[8, 0.5], [19, 0.36], [41, 0.2]]) data[Math.round((ms / 1000) * rate)] += loud;
  }
  return buffer;
};

/** Straight in the middle, round at the edges: peaks bend instead of breaking. */
const makeCeiling = () => {
  const curve = new Float32Array(2049);
  const knee = 0.62, top = 0.89;
  for (let i = 0; i < curve.length; i++) {
    const x = (i / 1024) - 1, size = Math.abs(x);
    curve[i] = Math.sign(x) * (size < knee ? size : knee + (top - knee) * Math.tanh((size - knee) / (top - knee)));
  }
  return curve;
};

export const openDesk = (ctx: BaseAudioContext, rand: () => number = Math.random): Desk => {
  const bus = (loud: number, to: AudioNode) => { const gain = ctx.createGain(); gain.gain.value = loud; gain.connect(to); return gain; };
  const main = ctx.createGain();
  const limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -7;
  limit.knee.value = 4;
  limit.ratio.value = 14;
  limit.attack.value = 0.002;
  limit.release.value = 0.14;
  const ceiling = ctx.createWaveShaper();
  ceiling.curve = makeCeiling();
  // The browser's limiter makes everything louder by itself. This takes that back.
  const back = bus(0.7, ceiling);
  main.connect(limit).connect(back);
  ceiling.connect(ctx.destination);
  // It also needs a moment to wake up, and swallows the very first sound. So that one goes around it.
  const around = bus(1, ceiling), t = ctx.currentTime;
  main.connect(around);
  around.gain.setValueAtTime(1, t + 0.3);
  around.gain.linearRampToValueAtTime(0, t + 0.45);
  back.gain.setValueAtTime(0, t);
  back.gain.setValueAtTime(0, t + 0.3);
  back.gain.linearRampToValueAtTime(0.7, t + 0.45);

  const echo = ctx.createConvolver();
  echo.buffer = makeRoom(ctx, rand);
  const room = ctx.createGain();
  // Low notes in a room only make mud.
  const cut = ctx.createBiquadFilter();
  cut.type = 'highpass';
  cut.frequency.value = 220;
  room.connect(cut).connect(echo).connect(bus(0.9, main));

  // The band goes through a slow, soft hand on the fader first, so its first beat never jumps out.
  const duck = bus(1, main);
  const glue = ctx.createDynamicsCompressor();
  glue.threshold.value = -24;
  glue.knee.value = 12;
  glue.ratio.value = 3.5;
  glue.attack.value = 0.006;
  glue.release.value = 0.2;
  glue.connect(bus(0.5, duck));

  return { ctx, main, room, effects: bus(1, main), voices: bus(1, main), music: bus(1, glue), duck: duck.gain, motor: bus(1, main), white: makeNoise(ctx, rand, false), pink: makeNoise(ctx, rand, true), rand };
};
