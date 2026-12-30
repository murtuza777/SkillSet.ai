import type { Desk } from './desk';
import { openRoom } from './desk';
import { loudOf, perform, RECIPES, type Hit, type Sound } from './effects';

/** How many sounds may be heard at once. More than this is only noise. */
const MOST = 14;
/** And how many of one kind: the fifth cheer makes a crowd not bigger, only muddier. */
const EACH = 4;

/** The dear ones and the busy ones are recorded first. */
const FIRST: Sound[] = ['cheer', 'boo', 'strike', 'splash', 'giggle', 'hey', 'cone', 'bump', 'horn', 'coin', 'ring', 'alarm'];

interface Voice { name: Sound; source: AudioBufferSourceNode; gain: GainNode; loud: number; ends: number }

/** The parts of a sound that are different enough to need their own recording. */
const kindOf = (name: Sound, hard: number) => (hard < (RECIPES[name].small ?? 0) ? 'small' : 'big');

/** Cuts off what nobody hears any more: under -66 dB of the loudest moment. Then a very short fade, so it never clicks. */
const trim = (ctx: BaseAudioContext, sound: AudioBuffer) => {
  const sides = [sound.getChannelData(0), sound.getChannelData(1)];
  let top = 0, end = 0;
  for (const side of sides) for (let i = 0; i < side.length; i++) top = Math.max(top, Math.abs(side[i]));
  for (const side of sides) for (let i = side.length - 1; i > end; i--) if (Math.abs(side[i]) > top * 0.0005) { end = i; break; }
  const fade = Math.round(sound.sampleRate * 0.012), size = Math.min(sound.length, end + fade);
  const short = ctx.createBuffer(2, Math.max(1, size), sound.sampleRate);
  sides.forEach((side, n) => {
    const data = side.slice(0, size);
    for (let i = 0; i < fade && i < size; i++) data[size - 1 - i] *= i / fade;
    short.copyToChannel(data, n);
  });
  return short;
};

/**
 * Plays the effects from recordings. A coin is thirty small machines when it is made live, and one when it is played back.
 * The first time a sound is needed it may be made live, because a sound must never be late. After that, and in quiet moments
 * before that, it is recorded here, a few different takes of those that should not sound the same twice.
 */
export class Takes {
  private readonly takes = new Map<string, AudioBuffer[]>();
  private readonly turn = new Map<string, number>();
  private readonly voices = new Set<Voice>();
  /** When the ones made live are over. Times and not a counter: a counter that misses one end would close the door for ever. */
  private live: number[] = [];
  private todo: { name: Sound; kind: 'big' | 'small' }[] = [];
  private working = false;

  constructor(private readonly desk: Desk) {}

  /** Records everything, one after the other, whenever the page has a moment. */
  prepare() {
    const names = [...FIRST, ...(Object.keys(RECIPES) as Sound[]).filter((name) => !FIRST.includes(name))];
    this.todo = names.flatMap((name) => (RECIPES[name].alive ? [] : RECIPES[name].small ? [{ name, kind: 'big' as const }, { name, kind: 'small' as const }] : [{ name, kind: 'big' as const }]));
    this.next();
  }

  private next() {
    if (this.working || !this.todo.length) return;
    this.working = true;
    const go = () => {
      const one = this.todo.shift();
      const work = one ? this.record(one.name, one.kind) : Promise.resolve();
      work.catch(() => {}).then(() => { this.working = false; this.next(); });
    };
    // Not every browser has quiet moments to give away.
    if (typeof requestIdleCallback === 'function') requestIdleCallback(go, { timeout: 1500 }); else setTimeout(go, 60);
  }

  private async record(name: Sound, kind: 'big' | 'small') {
    const key = `${name} ${kind}`, most = RECIPES[name].takes ?? 1;
    if ((this.takes.get(key)?.length ?? 0) >= most) return;
    const { desk } = this, rate = desk.ctx.sampleRate;
    // Longer than any of them. What stays silent is cut off afterwards.
    const ctx = new OfflineAudioContext(2, Math.ceil(rate * 3.4), rate);
    const out = ctx.createGain();
    out.connect(ctx.destination);
    perform({ ...desk, ctx, effects: out, room: openRoom(ctx, desk.walls, ctx.destination) }, name, { hard: kind === 'small' ? 0.5 : 1, side: 0, tune: 1, at: 0.002, bare: true });
    const take = trim(desk.ctx, await ctx.startRendering()), all = [...(this.takes.get(key) ?? []), take];
    this.takes.set(key, all);
    if (all.length < most) this.todo.push({ name, kind });
  }

  play(name: Sound, hit: Hit) {
    const { ctx, effects, rand } = this.desk, t = ctx.currentTime;
    const recipe = RECIPES[name], kind = kindOf(name, hit.hard), key = `${name} ${kind}`;
    this.makeRoom(name, t);
    const all = this.takes.get(key);
    if (!all && recipe.late) {
      const asked = performance.now();
      this.record(name, kind).then(() => { if (performance.now() - asked < 700 && this.takes.has(key)) this.play(name, hit); }, () => {});
      return;
    }
    if (!all) {
      this.live = this.live.filter((ends) => ends > t);
      if (this.live.length > 6) return;
      this.live.push(t + perform(this.desk, name, hit));
      if (!recipe.alive) { this.todo = [{ name, kind }, ...this.todo.filter((one) => one.name !== name || one.kind !== kind)]; this.next(); }
      return;
    }
    const n = this.turn.get(key) ?? 0;
    this.turn.set(key, n + 1);
    const { loud, tune } = loudOf(name, hit, rand);
    const source = ctx.createBufferSource(), gain = ctx.createGain(), pan = ctx.createStereoPanner();
    source.buffer = all[n % all.length];
    source.playbackRate.value = tune;
    gain.gain.value = loud;
    pan.pan.value = Math.min(1, Math.max(-1, hit.side + (rand() - 0.5) * 0.08));
    source.connect(gain).connect(pan).connect(effects);
    const voice: Voice = { name, source, gain, loud, ends: t + source.buffer.duration / tune };
    this.voices.add(voice);
    source.onended = () => { this.voices.delete(voice); pan.disconnect(); };
    source.start();
  }

  /** Too many at once: the one that is nearly over anyway has to go. */
  private makeRoom(name: Sound, t: number) {
    // Its end may have been missed, for example when the sound card went away.
    for (const voice of this.voices) if (voice.ends < t - 1) this.voices.delete(voice);
    const same = [...this.voices].filter((voice) => voice.name === name);
    const from = same.length >= EACH ? same : this.voices.size >= MOST ? [...this.voices] : [];
    const first = from.sort((a, b) => a.ends - b.ends)[0];
    if (first) this.stop(first, t);
  }

  private stop(voice: Voice, t: number) {
    this.voices.delete(voice);
    voice.gain.gain.setTargetAtTime(0, t, 0.008);
    voice.source.stop(t + 0.06);
  }

  /** Quiet, now. Used when the sound goes off, so nothing old comes out when it is on again. */
  hush() { for (const voice of [...this.voices]) this.stop(voice, this.desk.ctx.currentTime); }

  /** For the tests: what is recorded and what plays. */
  get state() { return { recorded: [...this.takes.values()].reduce((sum, all) => sum + all.length, 0), seconds: [...this.takes.values()].flat().reduce((sum, one) => sum + one.duration, 0), playing: this.voices.size, live: this.live.length }; }
}
