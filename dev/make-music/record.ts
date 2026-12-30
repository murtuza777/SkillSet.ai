import { makeNoise, makeRoom, openGlue, openRoom } from '../../ui/sound/desk';
import { PLANS, type Piece } from './plans';
import { BAR, Stand, type Hall } from './players';

/** Runs in a browser. Lets the band play each piece once and hands back the sound, ready to be repeated for ever. */
const RATE = 32000;
/** What still rings after the last bar. */
const TAIL = 5;
/** The sea and the hum are there before the first note. */
const WARM = 8;

/** Always the same dice, so the same tunes always sound the same. */
const dice = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Channels 0 and 1 are the band, 2 and 3 the room around it. */
const listen = async (seconds: number, long: number, seed: number, play: (hall: Hall) => ((bar: number) => void) | void) => {
  const ctx = new OfflineAudioContext(4, Math.ceil(seconds * RATE), RATE), rand = dice(seed);
  const all = ctx.createChannelMerger(4);
  all.connect(ctx.destination);
  const into = (first: number) => {
    const bus = ctx.createGain(), sides = ctx.createChannelSplitter(2);
    bus.channelCount = 2;
    bus.channelCountMode = 'explicit';
    bus.connect(sides);
    sides.connect(all, 0, first);
    sides.connect(all, 1, first + 1);
    return bus;
  };
  const bar = play({ ctx, music: into(0), room: openRoom(ctx, makeRoom(ctx, rand), into(2)), white: makeNoise(ctx, rand, false), pink: makeNoise(ctx, rand, true), rand, long });
  // Two bars before they are heard, not all at once: thousands of waiting notes would make it very slow.
  if (bar) for (let n = 0; n * BAR < long - 0.01; n++) if (n < 2) bar(n); else void ctx.suspend((n - 1.5) * BAR).then(() => { bar(n); void ctx.resume(); });
  const sound = await ctx.startRendering();
  return [0, 1, 2, 3].map((channel) => sound.getChannelData(channel));
};

const record = async (name: Piece, around: number) => {
  const plan = PLANS[name], long = plan.bars * BAR, size = Math.round(long * RATE);
  const notes = await listen(long + TAIL, long, 11, (hall) => { const stand = new Stand(hall, 0, plan.loud, plan.wet); return (n) => plan.bar(stand, n, n * BAR); });
  const still = await listen(WARM + long, long, 12, (hall) => { plan.open?.(new Stand(hall, 0, plan.loud, plan.wet)); });
  // What rings over the end belongs on top of the start.
  const ring = notes.map((data, n) => {
    const loop = data.slice(0, size);
    for (let i = size; i < data.length; i++) loop[i - size] += data[i];
    const skip = WARM * RATE;
    for (let i = 0; i < size; i++) loop[i] += still[n][skip + i];
    return loop;
  });

  // The soft hand on the band's fader remembers what it heard, so it hears the piece once before it counts.
  const edge = Math.round(around * RATE), warm = Math.min(size, 20 * RATE);
  const ctx = new OfflineAudioContext(2, warm + size + 2 * edge, RATE);
  const buffer = ctx.createBuffer(4, size, RATE);
  ring.forEach((data, n) => buffer.copyToChannel(data, n));
  const source = ctx.createBufferSource(), sides = ctx.createChannelSplitter(4);
  source.buffer = buffer;
  source.loop = true;
  source.connect(sides);
  const [band, room] = [0, 2].map((first) => { const two = ctx.createChannelMerger(2); sides.connect(two, first, 0); sides.connect(two, first + 1, 1); return two; });
  band.connect(openGlue(ctx, ctx.destination));
  room.connect(ctx.destination);
  source.start(0, (size - ((warm + edge) % size)) / RATE);
  const done = await ctx.startRendering();
  const out = [0, 1].map((n) => done.getChannelData(n).slice(warm));
  let peak = 0;
  for (const data of out) for (const one of data) peak = Math.max(peak, Math.abs(one));
  const both = new Float32Array(out[0].length * 2);
  for (let i = 0; i < out[0].length; i++) { both[2 * i] = (out[0][i] / peak) * 0.85; both[2 * i + 1] = (out[1][i] / peak) * 0.85; }
  const bytes = new Uint8Array(both.buffer);
  let text = '';
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return { pcm: btoa(text), rate: RATE, long: size / RATE, bar: BAR, waits: plan.waits, loud: peak / 0.85 };
};

Object.assign(globalThis, { record, pieces: Object.keys(PLANS) });
