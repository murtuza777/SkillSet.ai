'use client';

import { savedNow } from './store';
import { Band, type Mood } from './sound/band';
import { openDesk, type Desk } from './sound/desk';
import { LADDER, type Sound } from './sound/effects';
import { Motor } from './sound/motor';
import { Takes } from './sound/takes';
// For babble at the end of this file, and gone together with it.
import { live } from '@/world/live';
import { Shot } from './sound/shot';
import { lengthOf, loudAt, syllables, utter, voiceOf } from './sound/voice';

export type { Sound } from './sound/effects';

/**
 * The door to everything you hear. The 3D world keeps a small computer busy, so sound has to be cheap and may never wait for
 * the page: music is a file that repeats by itself, effects are recorded once and played back, only the motor is made live.
 * Browsers allow sound only after a first touch, so before that every call is simply quiet.
 */
let set: { ctx: AudioContext; desk: Desk; band: Band; motor: Motor; takes: Takes; opened: number } | null = null;
let mood: Mood = 'off';
let on = true;
let woken = 0;
let touched = false;
const last = new Map<Sound, number>();

/**
 * How far ahead the sound card is fed, in seconds. The shortest way (0.01) breaks as soon as something else takes the processor
 * for a moment, and the 3D world does that all the time. Nobody notices three times as much.
 */
const AHEAD = 0.03;

const wanted = () => savedNow().sound && !document.hidden;

const bring = async (file: string) => {
  const answer = await fetch(`/sound/${file}`);
  if (!answer.ok) throw new Error(`No music: ${answer.status}`);
  return answer.arrayBuffer();
};

/** Runs all the time after the first touch: tells the band what to play, and notices that somebody switched the sound off. No sound waits for it. */
const beat = () => {
  if (!set) return;
  const { ctx, band, opened } = set;
  if (wanted() !== on) turn(wanted());
  if (!on || ctx.state !== 'running') return;
  band.want(mood);
  band.retry();
  // These two come as a surprise, so they should not have to be fetched first.
  if (performance.now() - opened > 6000) { band.soon('tense'); band.soon('dark'); }
};

const turn = (next: boolean) => {
  if (!set) return;
  const { ctx, desk, motor, takes } = set;
  on = next;
  // One hand after the other on the same fader. Never cancel here: that may let the fader jump back, and a jump is a click.
  desk.main.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, on ? 0.03 : 0.012);
  if (on) { woken = performance.now(); void ctx.resume(); return; }
  motor.set(null);
  // First quiet, then asleep: the other way round it clicks.
  setTimeout(() => { if (on) return; takes.hush(); void ctx.suspend(); }, 90);
};

const openContext = () => {
  const ctx = new AudioContext({ latencyHint: AHEAD });
  if (ctx.sampleRate <= 50000) return ctx;
  // Some sound cards run at 96 or 192 kHz. Everything would cost two or four times as much, and nobody hears it.
  void ctx.close();
  return new AudioContext({ latencyHint: AHEAD, sampleRate: 48000 });
};

const wake = () => {
  if (!wanted()) return;
  if (!set) {
    if (typeof AudioContext === 'undefined' || !(navigator.userActivation ? navigator.userActivation.isActive : touched)) return;
    const ctx = openContext(), desk = openDesk(ctx);
    set = { ctx, desk, band: new Band(desk, bring), motor: new Motor(desk), takes: new Takes(desk), opened: performance.now() };
    on = true;
    woken = performance.now();
    set.takes.prepare();
    setInterval(beat, 200);
  }
  if (!on) turn(true);
  else if (set.ctx.state !== 'running') { woken = performance.now(); void set.ctx.resume(); }
};

if (typeof window !== 'undefined') {
  for (const name of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const) window.addEventListener(name, () => { touched = true; wake(); }, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (set && wanted() !== on) turn(wanted()); });
}

/** The desk, when somebody can hear it right now. */
const open = () => {
  if (typeof window === 'undefined' || !wanted()) return null;
  if (!set) wake();
  else if (!on) turn(true);
  // Asleep for longer than a wake-up takes: what is said now would all come out at once later.
  return set && (set.ctx.state === 'running' || performance.now() - woken < 700) ? set : null;
};

let climb = 0;
let climbed = 0;
/** Lamps that come on one after another climb a scale. Without a number, every call within a while is one higher. */
const noteOf = (which?: number) => {
  const now = performance.now();
  climb = which !== undefined ? Math.round(which) : now - climbed > 9000 ? 0 : climb + 1;
  climbed = now;
  return LADDER[Math.min(LADDER.length - 1, Math.max(0, climb))] / LADDER[0];
};

/**
 * Plays a sound. `hard` is how strong it was, about 0 to 3, and `side` where: -1 is left, 1 is right.
 * For 'step' and 'light' `hard` says which lamp it is: 0 is the first, each one is a note higher, and 'light' from 5 on, or without a number, is all the power at once.
 */
export const sound = (name: Sound, hard?: number, side = 0) => {
  const here = open();
  if (!here) return;
  // Ten cones fall at once: a few are enough to hear ten.
  const now = here.ctx.currentTime;
  if (now - (last.get(name) ?? -1) < 0.028) return;
  last.set(name, now);
  const lamp = name === 'step' || (name === 'light' && hard !== undefined && hard < 5);
  here.takes.play(lamp ? 'step' : name, { hard: lamp || name === 'light' ? 1 : hard ?? 1, side, tune: lamp ? noteOf(hard) : 1 });
};

/** The music under a scene. It changes where a bar ends, and waits for the first touch if there was none yet. */
export const music = (next: Mood) => { mood = next; beat(); };

/** The van's motor: how fast it goes, 0 to 1, or null when it is parked. Call it as often as you like. */
export const engine = (speed: number | null) => {
  const here = speed === null ? set : open();
  here?.motor.set(speed);
};

/**
 * For whoever speaks: the clock and the place to connect a recorded voice to, or null when nobody can hear it now.
 * `duck` turns the music down for so many seconds. Call it again for the next line: it simply stays down longer.
 */
export const voiceDoor = (): { ctx: AudioContext; to: AudioNode; duck: (seconds: number) => void; unduck: () => void } | null => {
  const here = open();
  if (!here) return null;
  const { ctx, desk: { voices, duck } } = here;
  const up = (at: number) => {
    // Only what is still to come is forgotten, so the fader goes on from where it is.
    duck.cancelScheduledValues(ctx.currentTime + 0.001);
    duck.setTargetAtTime(1, at, 0.35);
  };
  return { ctx, to: voices, duck: (seconds) => { up(ctx.currentTime + 0.02 + seconds); duck.setTargetAtTime(0.5, ctx.currentTime, 0.08); }, unduck: () => up(ctx.currentTime + 0.002) };
};

// From here to the end: the old made-up voice. It can go with its imports as soon as nothing calls it.
let speaker = 0;
/**
 * Talks in made-up syllables, with a voice for every person, a word every 88 ms like the words on the screen.
 * The faces in the world follow it even when the sound is off. Returns a way to stop.
 */
export const babble = (who: string, text: string): (() => void) => {
  const me = ++speaker;
  const voice = voiceOf(who);
  const bits = syllables(text, voice, Math.random);
  const long = lengthOf(bits);
  const start = performance.now();
  let hush = () => {};
  const here = open();
  if (here && long) {
    const { ctx, desk } = here;
    const out = ctx.createGain(), pan = ctx.createStereoPanner(), room = ctx.createGain();
    pan.pan.value = voice.side ?? 0;
    room.gain.value = voice.radio ? 0.03 : 0.1;
    out.connect(pan).connect(desk.voices);
    pan.connect(room).connect(desk.room);
    const shot = new Shot(desk, out, ctx.currentTime + 0.012);
    utter(shot, voice, bits);
    shot.done(() => { out.disconnect(); pan.disconnect(); room.disconnect(); });
    desk.duck.setTargetAtTime(0.62, ctx.currentTime, 0.06);
    desk.duck.setTargetAtTime(1, ctx.currentTime + long, 0.35);
    hush = () => {
      out.gain.setTargetAtTime(0, ctx.currentTime, 0.012);
      if (me === speaker) { desk.duck.cancelScheduledValues(0); desk.duck.setTargetAtTime(1, ctx.currentTime, 0.35); }
    };
  }
  let over = false;
  const stop = () => {
    if (over) return;
    over = true;
    clearInterval(timer);
    hush();
    if (me === speaker) live.voice = 0;
  };
  const timer = setInterval(() => {
    const seconds = (performance.now() - start) / 1000;
    if (seconds > long + 0.05) stop();
    else if (me === speaker) live.voice = loudAt(bits, seconds);
  }, 30);
  return stop;
};
