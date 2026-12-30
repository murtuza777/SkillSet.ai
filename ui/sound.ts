'use client';

import { live } from '@/world/live';

import { savedNow } from './store';
import { Band, type Mood } from './sound/band';
import { openDesk, type Desk } from './sound/desk';
import { LADDER, play, type Sound } from './sound/effects';
import { Motor } from './sound/motor';
import { Shot } from './sound/shot';
import { lengthOf, loudAt, syllables, utter, voiceOf } from './sound/voice';

export type { Sound } from './sound/effects';

/**
 * The door to everything you hear. All of it is made on the spot, there is nothing to download.
 * Browsers allow sound only after a first touch, so before that every call is simply quiet.
 */
let set: { ctx: AudioContext; desk: Desk; band: Band; motor: Motor } | null = null;
let mood: Mood = 'off';
let on = true;
let woken = 0;
let busy = 0;
let touched = false;
const last = new Map<Sound, number>();

const wanted = () => savedNow().sound && !document.hidden;

/** Runs all the time after the first touch: writes the music, and notices that somebody switched the sound off. */
const beat = () => {
  if (!set) return;
  const { ctx, band } = set;
  if (wanted() !== on) turn(wanted());
  if (on && ctx.state === 'running') {
    if (band.mood !== mood) band.want(mood);
    band.tick();
  }
};

const turn = (next: boolean) => {
  if (!set) return;
  const { ctx, desk, motor } = set;
  on = next;
  desk.main.gain.cancelScheduledValues(0);
  desk.main.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, on ? 0.03 : 0.012);
  if (on) { woken = performance.now(); void ctx.resume(); return; }
  motor.set(null);
  // First quiet, then asleep: the other way round it clicks.
  setTimeout(() => { if (!on) void ctx.suspend(); }, 90);
};

const wake = () => {
  if (!wanted()) return;
  if (!set) {
    if (typeof AudioContext === 'undefined' || !(navigator.userActivation ? navigator.userActivation.isActive : touched)) return;
    const ctx = new AudioContext({ latencyHint: 'interactive' });
    const desk = openDesk(ctx);
    set = { ctx, desk, band: new Band(desk), motor: new Motor(desk) };
    on = true;
    woken = performance.now();
    setInterval(beat, 100);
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
  if (now - (last.get(name) ?? -1) < 0.028 || busy > 22) return;
  last.set(name, now);
  busy++;
  const lamp = name === 'step' || (name === 'light' && hard !== undefined && hard < 5);
  play(here.desk, lamp ? 'step' : name, { hard: lamp || name === 'light' ? 1 : hard, side, tune: lamp ? noteOf(hard) : 1, done: () => { busy--; } });
};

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

/** The music under a scene. It changes where a bar ends, and waits for the first touch if there was none yet. */
export const music = (next: Mood) => { mood = next; beat(); };

/** The van's motor: how fast it goes, 0 to 1, or null when it is parked. Call it as often as you like. */
export const engine = (speed: number | null) => {
  const here = speed === null ? set : open();
  here?.motor.set(speed);
};
