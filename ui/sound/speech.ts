'use client';

import { live } from '@/world/live';

import { voiceDoor } from '../sound';
import { savedNow } from '../store';
import recorded from './recorded.json';
import { keyOf, moodOf, REACTIONS, type Spoken } from './spoken';

/**
 * Real voices. Every sentence we wrote, and every sentence in the problems an AI made ahead of time, is a small
 * recording, made by dev/make-voices. What an AI writes while you play has none: there the person only says a few fitting words ("Oh no.") and the
 * screen has the rest. Nothing here can stop the game: without a recording, without net or
 * without sound the words on the screen go on alone.
 */

/** A recording is called <key><take>.mp3. The book holds "<take><length in hundredths of a second>". */
const BOOK = recorded as Record<string, string>;
interface Clip { path: string; seconds: number }
const clipOf = (line: Spoken): Clip | null => {
  const key = keyOf(line), note = BOOK[key];
  return note ? { path: `/voice/${line.by}/${key}${note.slice(0, 2)}.mp3`, seconds: Number(note.slice(2)) / 100 } : null;
};

/** The short recorded sentences that fit to a line nobody recorded. */
const reactions = ({ by, text }: Spoken) => (REACTIONS[by]?.[moodOf(text)] ?? []).filter((words) => clipOf({ by, text: words }));

/** After this long the moment is over, and the words went on alone. */
const TOO_LATE = 900;
const files = new Map<string, Promise<ArrayBuffer | null>>();
const ready = new Map<string, Promise<Voice | null>>();
/** How loud a recording is, every 20 ms, for the mouths. */
interface Voice { sound: AudioBuffer; loud: Float32Array }
const STEP = 0.02;

const load = (path: string) => {
  let file = files.get(path);
  if (!file) {
    file = fetch(path, { signal: AbortSignal.timeout(8000) }).then((answer) => (answer.ok ? answer.arrayBuffer() : null)).catch(() => null);
    files.set(path, file);
    // A lost signal is not forever: the next time it is asked for again.
    void file.then((data) => { if (!data) files.delete(path); });
  }
  return file;
};

const measure = (sound: AudioBuffer): Voice => {
  const data = sound.getChannelData(0), size = Math.max(1, Math.round(sound.sampleRate * STEP));
  const loud = new Float32Array(Math.ceil(data.length / size));
  for (let i = 0; i < loud.length; i++) {
    let sum = 0;
    const from = i * size, to = Math.min(data.length, from + size);
    for (let n = from; n < to; n++) sum += data[n] * data[n];
    // Normal talking is around 0.12. The root makes soft sounds move the mouth as well.
    loud[i] = Math.min(1, Math.max(0, Math.sqrt(sum / (to - from)) / 0.2 - 0.03) ** 0.7);
  }
  return { sound, loud };
};

const open = (path: string, ctx: AudioContext) => {
  let voice = ready.get(path);
  if (!voice) {
    voice = load(path).then((data) => (data ? ctx.decodeAudioData(data.slice(0)).then(measure) : null)).catch(() => null);
    ready.set(path, voice);
    void voice.then((done) => { if (!done) ready.delete(path); });
    // Opened recordings are big. A few are enough, the small files stay.
    if (ready.size > 14) ready.delete(ready.keys().next().value!);
  }
  return voice;
};

let waiting: string[] = [];
let loading = 0;
const more = () => {
  while (loading < 3 && waiting.length) {
    const path = waiting.shift()!;
    loading++;
    void load(path).then(() => { loading--; more(); });
  }
};
/** Fetches what will probably be said next, the first one first, so that it can start at once. */
export const soon = (lines: Spoken[]) => {
  if (typeof window === 'undefined' || !savedNow().sound) return;
  const paths = lines.flatMap((line) => clipOf(line) ?? reactions(line).map((text) => clipOf({ ...line, text })!)).map(({ path }) => path).filter((path) => !files.has(path));
  waiting = [...new Set([...paths, ...waiting])].slice(0, 24);
  more();
};

const last = new Map<string, string>();
/** A few words that fit, in the same voice, and never the same ones twice in a row. */
const reaction = ({ by, text }: Spoken): Clip | null => {
  const all = reactions({ by, text });
  const fresh = all.filter((words) => words !== last.get(by));
  const words = (fresh.length ? fresh : all)[Math.floor(Math.random() * (fresh.length || all.length))];
  if (!words) return null;
  last.set(by, words);
  return clipOf({ by, text: words });
};

declare global {
  /** A bot that plays the game sets this to [] and finds every sentence in it that has no recording. */
  interface Window { unspoken?: Spoken[] }
}

export interface Speech {
  /** How long the voice needs for exactly this text. Null: nobody says it, so the words set their own pace. */
  seconds: number | null;
  /** Stops softly. */
  stop: () => void;
  /** True when the whole text was heard, false when the voice was stopped, came too late or never came. */
  done: Promise<boolean>;
}

let now: { stop: () => void } | null = null;
let quietYet: Promise<unknown> = Promise.resolve();

/** Somebody talks. Only one at a time: whoever talked before stops softly. */
export const speak = (by: string, text: string): Speech => {
  now?.stop();
  const line = { by, text };
  const own = clipOf(line);
  if (!own && typeof window !== 'undefined') window.unspoken?.push(line);
  const door = voiceDoor();
  const clip = door && (own ?? reaction(line));
  let end = (heard: boolean) => { void heard; };
  const done = new Promise<boolean>((go) => { end = go; });
  quietYet = done;

  const start = performance.now();
  const words = text.split(/\s+/).length;
  let playing: { source: AudioBufferSourceNode; gain: GainNode; from: number; voice: Voice } | null = null;
  let over = false;
  const finish = (heard: boolean) => {
    if (over) return;
    over = true;
    clearInterval(timer);
    if (now === me) { now = null; live.voice = 0; }
    end(heard);
  };
  const me = {
    stop: () => {
      if (over) return;
      if (playing && door) {
        const { source, gain } = playing;
        gain.gain.setTargetAtTime(0, door.ctx.currentTime, 0.025);
        source.stop(door.ctx.currentTime + 0.16);
        door.unduck();
      }
      finish(false);
    },
  };
  now = me;

  const timer = setInterval(() => {
    const passed = (performance.now() - start) / 1000;
    if (playing && door) {
      const at = door.ctx.currentTime - playing.from, long = playing.voice.sound.duration;
      live.voice = at < 0 ? 0 : playing.voice.loud[Math.floor(at / STEP)] ?? 0;
      // The clock of the sound can stand still, in a sleeping tab for example. The game must not.
      if (at >= long) finish(Boolean(own));
      else if (passed > long + TOO_LATE / 1000 + 2 || !savedNow().sound) me.stop();
      return;
    }
    // Nobody hears it, but the mouth still moves with the words.
    const beat = passed / 0.088;
    if (beat < words) live.voice = 0.55 * Math.abs(Math.sin(beat * Math.PI));
    else if (!clip || passed * 1000 > TOO_LATE) finish(false);
    else live.voice = 0;
  }, 30);

  if (clip && door) {
    const { ctx, to } = door;
    void open(clip.path, ctx).then((voice) => {
      if (over || !voice || performance.now() - start > TOO_LATE) return;
      const source = ctx.createBufferSource(), gain = ctx.createGain();
      source.buffer = voice.sound;
      source.connect(gain).connect(to);
      source.onended = () => { source.disconnect(); gain.disconnect(); };
      door.duck(voice.sound.duration);
      const from = ctx.currentTime + 0.01;
      source.start(from);
      playing = { source, gain, from, voice };
    }).catch(() => undefined);
  }
  return { seconds: clip && own ? own.seconds : null, stop: me.stop, done };
};

/** Waits until nobody talks any more, but never longer than `most` milliseconds. */
export const quiet = (most = 2500) => Promise.race([quietYet, new Promise((go) => setTimeout(go, most))]);
/** Is somebody talking right now? */
export const talking = () => now !== null;
