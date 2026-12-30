import type { Desk } from './desk';
import { BAR, BEAT, Stand } from './players';
import { AWAY, DANCE, DRIVE, HOME, POLKA, PULSE, SNEAK, SORRY, TEARS, UNDER, WALK, type Chord, type Note } from './tunes';

export type Mood = 'town' | 'studio' | 'tense' | 'dark' | 'party' | 'sad' | 'off';

interface Plan {
  loud: number;
  /** How much room is around the band. */
  wet: number;
  /** On which beats another mood may take over from the one before: 4 is a new bar, 1 is right now. */
  waits: 1 | 2 | 4;
  open?: (stand: Stand) => void;
  /** Plays one bar. */
  bar: (stand: Stand, n: number, t: number) => void;
}

/** Late, but always the same amount late: that is what makes heads nod. */
const swing = (beat: number, by = 0.09) => { const part = beat % 1; return (beat + (part === 0.5 ? by : part === 0.25 || part === 0.75 ? by * 0.5 : 0)) * BEAT; };
const at = (chords: Chord[], beat: number) => (chords.length > 1 && beat >= 2 ? chords[1] : chords[0]);

/** How the right hand of the pianist can fill a bar: [beat, loud, length]. */
const HANDS: [number, number, number][][] = [
  [[0, 1, 1.7], [2.5, 0.62, 0.5]],
  [[0, 1, 2.6]],
  [[0, 0.9, 0.5], [1.5, 0.8, 1.6]],
  [[0, 1, 0.9], [1.5, 0.5, 0.2], [2.5, 0.72, 0.9]],
  [[0.5, 0.9, 1], [2.5, 0.7, 0.8]],
];
const hands = (stand: Stand, chords: Chord[], t: number, loud: number, kinds: number[]) => {
  // Two chords in a bar: play both, nothing clever.
  const hits = chords.length > 1 ? ([[0, 1, 0.8], [2, 0.92, 0.9]] as [number, number, number][]) : HANDS[kinds[Math.floor(stand.rand() * kinds.length)]];
  for (const [beat, part, long] of hits) stand.chord(t + swing(beat) + 0.012, at(chords, beat).notes, loud * part, long * BEAT);
};
const walk = (stand: Stand, chords: Chord[], next: Chord, t: number, loud: number, busy: number) => {
  const { root, fifth } = chords[0];
  stand.bass(t, root, loud, BEAT * 1.25);
  if (chords.length > 1) stand.bass(t + 2 * BEAT, chords[1].root, loud * 0.94, BEAT * 0.9);
  else stand.bass(t + swing(stand.rand() < 0.6 ? 2.5 : 2), stand.rand() < 0.7 ? fifth : root + 12, loud * 0.72, BEAT * 0.7);
  // One small step on the way to the next chord.
  if (stand.rand() < busy) stand.bass(t + swing(3.5), next.root + (next.root > root ? -1 : 1), loud * 0.6, BEAT * 0.28);
};
const drums = (stand: Stand, n: number, t: number, loud: number) => {
  stand.kick(t, loud * 0.9);
  if (n % 2) stand.kick(t + swing(1.5), loud * 0.55);
  stand.kick(t + swing(2.5), loud * 0.8);
  if (n % 8 === 7) stand.kick(t + swing(3.75), loud * 0.5);
  for (const beat of [1, 3]) { stand.snare(t + beat * BEAT + 0.008, loud * 0.42); if (stand.rand() < 0.5) stand.rim(t + beat * BEAT + 0.008, loud * 0.16); }
  for (let half = 0; half < 8; half++) stand.brush(t + swing(half / 2) + stand.rand() * 0.006, loud * (half % 2 ? 0.2 : 0.12) * (0.8 + stand.rand() * 0.4), half % 2 ? 0.075 : 0.045);
  if (stand.rand() < 0.3) stand.brush(t + swing(3.75), loud * 0.1, 0.04);
};
const sing = (notes: Note[], t: number, play: (t: number, note: number, long: number, before?: number) => void, by = 0.09) => notes.forEach(([beat, note, long], n) => play(t + swing(beat, by), note, long, notes[n - 1]?.[1]));
/** Crickets answer each other. They are never in time with the band. */
const crickets = (stand: Stand, t: number, loud: number, many = 1) => {
  let one = stand.rand() * 0.5;
  while (one < BAR - 0.2) { stand.cricket(t + one, 4350 + stand.rand() * 60, loud * (0.75 + stand.rand() * 0.35), -0.7, 3); one += 0.78 + stand.rand() * 0.2 + (stand.rand() < 0.15 ? 1.1 : 0); }
  if (many > 1) for (let two = 0.3 + stand.rand(); two < BAR - 0.3; two += 1.35 + stand.rand() * 0.7) stand.cricket(t + two, 5120, loud * 0.5, 0.75, 4);
};
/** One or two lost notes from high up on the piano. */
const drops = (stand: Stand, chords: Chord[], t: number, loud: number) => {
  const beat = [1, 1.5, 2.5, 3][Math.floor(stand.rand() * 4)], chord = at(chords, beat);
  const [high, low] = [chord.notes.at(-1)! + 12, chord.notes[Math.floor(stand.rand() * 2) + 1] + 12];
  stand.key(t + swing(beat), high, loud, BEAT);
  if (stand.rand() < 0.6) stand.key(t + swing(beat + 0.5), low, loud * 0.8, BEAT);
};

export const PLANS: Record<Exclude<Mood, 'off'>, Plan> = {
  // Forty-eight bars before anything comes back: groove, tune, groove, water, whistle.
  town: {
    loud: 0.66, wet: 0.2, waits: 4,
    open: (stand) => stand.sea(0.055),
    bar: (stand, n, t) => {
      const m = n % 48, away = m >= 32 && m < 40;
      const tune = m >= 16 && m < 24, bars = tune ? UNDER : m >= 32 ? AWAY : HOME, k = (tune || m >= 32 ? m : m >= 24 ? m - 16 : m) % bars.length;
      const chords = bars[k], next = bars[(k + 1) % bars.length][0];
      crickets(stand, t, away ? 0.034 : 0.024, 2);
      hands(stand, chords, t, away ? 0.15 : 0.17, away ? [1, 1, 0] : m % 4 === 3 ? [3, 0] : [0, 0, 2, 3, 4]);
      walk(stand, chords, next, t, away ? 0.22 : 0.27, away ? 0.1 : 0.45);
      if (!away && n > 1) drums(stand, n, t, 0.27);
      else if (n <= 1) for (const beat of [1, 3]) stand.brush(t + beat * BEAT, 0.035, 0.09);
      if (tune) sing(DRIVE[m - 16], t, (when, note, long) => stand.vibes(when, note, 0.17, long));
      else if (m >= 40) sing(WALK[m - 40], t, (when, note, long, before) => stand.whistle(when, note, 0.085, long, before));
      else if (m > 3 && stand.rand() < 0.28) drops(stand, chords, t, 0.075);
    },
  },
  // The same band after closing time: it plays for people who think.
  studio: {
    loud: 0.56, wet: 0.07, waits: 4,
    bar: (stand, n, t) => {
      const m = n % 40, bars = m < 16 || m >= 24 ? HOME : AWAY, k = (m >= 24 ? m - 24 : m) % bars.length;
      const chords = bars[k], next = bars[(k + 1) % bars.length][0];
      hands(stand, chords, t, 0.16, [1, 1, 0, 2]);
      walk(stand, chords, next, t, 0.23, 0.2);
      if (n > 3 && m % 16 < 14) {
        stand.kick(t, 0.17);
        if (n % 2) stand.kick(t + swing(2.5), 0.12);
        for (const beat of [1, 3]) stand.brush(t + beat * BEAT, 0.07, 0.13, 2700, -0.12, 0.5);
        for (const beat of [0.5, 1.5, 2.5, 3.5]) stand.brush(t + swing(beat), 0.036 * (0.7 + stand.rand() * 0.5), 0.05);
      }
      if (m >= 8 && stand.rand() < 0.24) drops(stand, chords, t, 0.06);
      // Once in two minutes the piano remembers the tune of the town, one octave lower.
      if (m >= 24 && m < 28) sing(DRIVE[m - 24], t, (when, note, long) => stand.key(when, note - 12, 0.12, long * BEAT));
    },
  },
  // Something is loose. More a cat than a murder.
  tense: {
    loud: 0.74, wet: 0.16, waits: 2,
    bar: (stand, n, t) => {
      const bass = PULSE[n % 4];
      bass.forEach((note, half) => stand.bass(t + (half / 2) * BEAT, note, [0.32, 0.15, 0.2, 0.27, 0.18, 0.15, 0.24, 0.2][half], BEAT * 0.13));
      for (let q = 0; q < 16; q++) if (q % 2 === 0) stand.rim(t + (q / 4) * BEAT, q % 4 ? 0.08 : 0.13, q % 4 ? 1480 : 1980, 0.34); else if (q % 4 === 3 || n % 2) stand.brush(t + (q / 4) * BEAT, 0.04, 0.022, 8200, 0.34);
      if (n % 2 === 0) stand.chord(t + 1.5 * BEAT, n % 8 === 6 ? [52, 58, 61] : [53, 59, 64], 0.16, 0.05, 0.004);
      if (n % 4 === 3) stand.chord(t + 3.5 * BEAT, [55, 61, 64], 0.14, 0.05, 0.004);
      sing(SNEAK[n % 8], t, (when, note, long) => stand.clarinet(when, note, 0.11, long), 0);
      if (n % 4 === 2) stand.shiver(t, [69, 70], 0.017, BAR * 2 - 0.1);
      stand.kick(t, 0.2);
      if (n % 2) stand.kick(t + 3.5 * BEAT, 0.12);
    },
  },
  // The lights are out. Only a hum, a heart, and what sits outside the window.
  dark: {
    loud: 0.62, wet: 0.3, waits: 1,
    open: (stand) => stand.hum(0.036),
    bar: (stand, n, t) => {
      for (const half of [0, 2]) stand.heart(t + half * BEAT + 0.05, 0.28);
      if (n % 2 || stand.rand() < 0.4) crickets(stand, t, 0.034);
    },
  },
  // The whole street came. Oom-pah.
  party: {
    loud: 0.82, wet: 0.2, waits: 4,
    bar: (stand, n, t) => {
      const all = n % 16 >= 8, chords = (all ? UNDER : DANCE)[n % 8], loud = all ? 1 : 0.9;
      for (let beat = 0; beat < 4; beat++) {
        const { root, fifth, notes } = at(chords, beat), low = root < 34 ? root + 12 : root;
        stand.bass(t + beat * BEAT, beat % 2 ? (fifth < 34 ? fifth + 12 : fifth) : low, 0.27, BEAT * 0.24);
        stand.kick(t + beat * BEAT, 0.23);
        for (const note of notes) stand.reeds(t + (beat + 0.5) * BEAT, note, 0.034, 0.2);
        stand.clap(t + (beat + 0.5) * BEAT + stand.rand() * 0.008, 0.1 * loud, 0.35);
        if (all) stand.clap(t + (beat + 0.5) * BEAT + 0.012, 0.07, -0.45);
        for (const part of [0, 0.25, 0.5, 0.75]) stand.brush(t + (beat + part) * BEAT, part === 0.5 ? 0.07 : 0.036, 0.035, 7600, -0.3);
      }
      if (n % 4 === 3) for (const part of [3, 3.25, 3.5, 3.75]) stand.snare(t + part * BEAT, 0.06 + (part - 3) * 0.05);
      if (!all) sing(POLKA[n % 8], t, (when, note, long) => stand.reeds(when, note, 0.07, long), 0);
      else sing(DRIVE[n % 8], t, (when, note, long) => { stand.whistle(when, note + 12, 0.05, long); stand.vibes(when, note, 0.1, long); }, 0);
    },
  },
  sad: {
    loud: 0.64, wet: 0.34, waits: 4,
    bar: (stand, n, t) => {
      const chords = SORRY[n % 8];
      for (let beat = 0; beat < (chords.length > 1 ? 4 : 3.5); beat += 0.5) {
        const { notes } = at(chords, beat), k = chords.length > 1 ? (beat % 2) * 2 : beat * 2;
        const order = [0, 1, 2, 3, 2, 1, 2];
        stand.key(t + swing(beat, 0.03) + stand.rand() * 0.012, notes[order[k] % notes.length], (beat === 0 ? 0.2 : 0.14) * (0.85 + stand.rand() * 0.25), BEAT * 1.6);
      }
      stand.bass(t, chords[0].root, 0.2, BEAT * 2);
      if (chords.length > 1) stand.bass(t + 2 * BEAT, chords[1].root, 0.18, BEAT * 1.2);
      if (n % 16 < 8) sing(TEARS[n % 8], t, (when, note, long) => stand.vibes(when, note, 0.13, long + 0.6), 0.03);
    },
  },
};

interface Turn { mood: Exclude<Mood, 'off'>; stand: Stand; start: number; bars: number }

/** How far ahead the notes are planned. Longer than the world ever needs to build a new place. */
const AHEAD = 1.6;

/** Keeps the time, and takes one mood over into the next where a bar ends. */
export class Band {
  mood: Mood = 'off';
  private now: Turn | null = null;
  private old: { turn: Turn; ends: number; gone: number }[] = [];

  constructor(private readonly desk: Desk) {}

  /** The next place where this piece can stop or change without a stumble. */
  private edge(turn: Turn, time: number, beats: number) {
    const size = beats * BEAT;
    return turn.start + Math.max(0, Math.ceil((time + 0.03 - turn.start) / size)) * size;
  }

  want(mood: Mood, time = this.desk.ctx.currentTime) {
    if (mood === this.mood) return;
    this.mood = mood;
    const before = this.now;
    // The one before has not played a note yet, so nobody will miss it.
    const early = before && before.start > time + 0.02;
    const back = this.old.find(({ turn, ends }) => turn.mood === mood && ends > time);
    const beats = mood === 'off' ? 1 : PLANS[mood].waits;
    const playing = early ? this.old.at(-1)?.turn ?? null : before;
    const start = playing ? this.edge(playing, time, beats) : time + 0.08;
    if (before && early) { before.stand.end(); this.now = null; }
    if (back && early) {
      // Changed its mind before the bar was over: the music simply goes on.
      back.turn.stand.fade(1, time, 0.05);
      this.old = this.old.filter((one) => one !== back);
      this.now = back.turn;
      return;
    }
    if (before && !early) {
      const slow = mood === 'dark' ? 0.25 : mood === 'off' ? 0.7 : 1;
      before.stand.fade(0, start, slow);
      this.old.push({ turn: before, ends: start, gone: start + slow * 2 + 0.6 });
      this.now = null;
    } else if (early && playing) {
      const last = this.old.at(-1)!;
      last.turn.stand.fade(0, start, 1);
      Object.assign(last, { ends: start, gone: start + 2.6 });
    }
    if (mood === 'off') return;
    const plan = PLANS[mood];
    const stand = new Stand(this.desk, start, plan.loud, plan.wet);
    if (!playing) { stand.from(0.0001); stand.fade(1, start, 1.6); }
    plan.open?.(stand);
    this.now = { mood, stand, start, bars: 0 };
  }

  /** Call this often. It writes the next bar when it is time for it. */
  tick(time = this.desk.ctx.currentTime) {
    for (const one of this.old) this.write(one.turn, Math.min(time + AHEAD, one.ends - 0.01));
    if (this.old.some(({ gone }) => gone <= time)) this.old = this.old.filter(({ turn, gone }) => { if (gone > time) return true; turn.stand.end(); return false; });
    if (this.now) this.write(this.now, time + AHEAD);
  }

  private write(turn: Turn, until: number) {
    for (;;) {
      const t = turn.start + turn.bars * BAR;
      if (t > until) return;
      // After a long sleep the missed bars are skipped, not played all at once.
      if (t > this.desk.ctx.currentTime - 0.05 || turn.bars === 0) PLANS[turn.mood].bar(turn.stand, turn.bars, Math.max(t, this.desk.ctx.currentTime));
      turn.bars++;
    }
  }
}
