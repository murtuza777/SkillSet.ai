import type { Desk } from './desk';
import { AROUND, BEAT, PIECES, RATE } from './pieces';

export type Mood = keyof typeof PIECES | 'off';
type Name = keyof typeof PIECES;

interface Turn {
  name: Name;
  source: AudioBufferSourceNode;
  /** One fader only ever comes up and the other only ever goes down, so they never fight and never click. */
  down: GainNode;
  /** When its first beat is, on the clock of the sound card. */
  start: number;
}

/** The next moment on the grid of a piece where another one may take over. `beats` is how many beats one step has. */
export const edge = (start: number, now: number, beats: number) => {
  const size = beats * BEAT;
  return start + Math.max(0, Math.ceil((now - start) / size - 1e-6)) * size;
};

/** Enough for the sound card to get ready, too short to notice. */
const SOON = 0.06;
/** The new piece comes up this fast, just before its first beat. */
const UP = 0.02;
/** How many pieces stay unpacked. The town alone is as big as 35 MB then. */
const KEEP = 2;

/**
 * Plays the music. Every piece is a small file that repeats by itself in the sound card's own time, so the page may freeze
 * for as long as it likes. All this class does is bring files, and take one piece over into the next where a bar ends.
 */
export class Band {
  mood: Mood = 'off';
  private now: Turn | null = null;
  /** Fades out now, but may be needed again when somebody changes their mind before the new one has started. */
  private before: Turn | null = null;
  private readonly files = new Map<Name, Promise<ArrayBuffer>>();
  private readonly ready = new Map<Name, Promise<AudioBuffer>>();
  private again = 0;

  constructor(private readonly desk: Desk, private readonly bring: (file: string) => Promise<ArrayBuffer>) {}

  want(mood: Mood) {
    if (mood === this.mood) return;
    this.mood = mood;
    if (mood === 'off') { this.change(null); return; }
    // When the lights go out, the band stops at once, even if the next piece is still on its way.
    if (PIECES[mood].waits === 1 && this.now?.name !== mood) this.change(null);
    this.load(mood).then((buffer) => { if (this.mood === mood) this.change({ name: mood, buffer }); }, () => {
      // No network for a moment. It asks again when `retry` is called.
      this.again = performance.now() + 8000;
    });
  }

  /** Call this now and then: it asks again for a file that did not come. */
  retry() {
    if (!this.again || performance.now() < this.again) return;
    this.again = 0;
    const mood = this.mood;
    this.mood = 'off';
    this.want(mood);
  }

  /** Brings a file before anybody needs it. */
  soon(name: Name) { this.file(name).catch(() => {}); }

  private file(name: Name) {
    let file = this.files.get(name);
    if (!file) {
      file = this.bring(PIECES[name].file);
      file.catch(() => this.files.delete(name));
      this.files.set(name, file);
    }
    return file;
  }

  private load(name: Name) {
    const has = this.ready.get(name) ?? this.file(name).then(async (bytes) => {
      // Unpacked as it was packed. The sound card plays it at its own rate, and it needs a third less memory.
      // `slice`, because unpacking takes the bytes away.
      try { return await new OfflineAudioContext(2, 1, RATE).decodeAudioData(bytes.slice(0)); } catch { return this.desk.ctx.decodeAudioData(bytes.slice(0)); }
    });
    // The one used last stands at the end, the first ones are forgotten.
    this.ready.delete(name);
    this.ready.set(name, has);
    has.catch(() => { if (this.ready.get(name) === has) this.ready.delete(name); });
    for (const old of [...this.ready.keys()].slice(0, -KEEP)) this.ready.delete(old);
    return has;
  }

  private change(next: { name: Name; buffer: AudioBuffer } | null) {
    const t = this.desk.ctx.currentTime;
    // The one before has not played a note yet, so nobody will miss it.
    if (this.now && this.before && this.now.start - UP > t + 0.01) {
      this.now.source.stop();
      this.now.down.disconnect();
      this.now = this.before;
      this.before = null;
      this.now.down.gain.cancelScheduledValues(t);
      this.now.source.onended = null;
      this.now.source.stop(t + 1e7);
    }
    if (next && this.now?.name === next.name) return;
    const old = this.now;
    const at = old ? edge(old.start, t + SOON, next ? PIECES[next.name].waits : 1) : t + SOON + 0.02;
    if (old) {
      const slow = !next ? 0.17 : next.name === 'dark' ? 0.07 : 0.25;
      old.down.gain.setTargetAtTime(0, at, slow);
      old.source.stop(at + slow * 9);
      old.source.onended = () => { old.down.disconnect(); if (this.before === old) this.before = null; };
    }
    this.before = old;
    this.now = next ? this.start(next.name, next.buffer, at, !old) : null;
  }

  private start(name: Name, buffer: AudioBuffer, at: number, slowly: boolean): Turn {
    const { ctx, music } = this.desk;
    const source = ctx.createBufferSource(), up = ctx.createGain(), down = ctx.createGain();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = AROUND;
    source.loopEnd = AROUND + PIECES[name].long;
    const loud = PIECES[name].loud;
    // From the very beginning, not only from the first event on: the sound card may play one sample before it, and that is a click.
    up.gain.value = 0;
    up.gain.setValueAtTime(0, at - UP);
    up.gain.linearRampToValueAtTime(loud, at + (slowly ? 1.4 : 0));
    source.connect(up).connect(down).connect(music);
    source.start(at - UP, AROUND - UP);
    return { name, source, down, start: at };
  }
}
