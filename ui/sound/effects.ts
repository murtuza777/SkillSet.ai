import type { Desk } from './desk';
import { Shot } from './shot';
import { utter, VOICES, type Bit, type Voice } from './voice';

/** Every sound the game can make. Made in code, so there is nothing to download. */
export type Sound =
  | 'tap' | 'back' | 'press' | 'lever' | 'swoosh' | 'slam' | 'paper' | 'stamp' | 'ring' | 'good' | 'bad' | 'alarm' | 'coin' | 'parcel' | 'fall' | 'knock'
  | 'dark' | 'light' | 'step' | 'giggle' | 'pop' | 'jar' | 'thump' | 'cheer' | 'boo' | 'hammer' | 'whirr' | 'bump' | 'cone' | 'splash' | 'horn' | 'hey' | 'strike' | 'arrive' | 'tick';

interface Recipe {
  /** Brings the raw sound to its place in the mix. Measured, not guessed. */
  level: number;
  /** How much of the room you hear. */
  wet: number;
  /** How much the pitch may differ from play to play. */
  drift?: number;
  /** How many different recordings are made of it. One is enough when it has no dice in it. */
  takes?: number;
  /** Under this strength it is another sound: one lamp and not all of them, a small car and not the van. */
  small?: number;
  /** Too dear to be made live, and it may come a moment late: people need a moment too. */
  late?: true;
  /** Always made live: its note is different every time. */
  alive?: true;
  make: (shot: Shot, hard: number) => void;
}

/** The notes of the band (F major without the two that can hurt), so a good moment is always in tune with the music. */
const F4 = 349.23, G4 = 392, A4 = 440, C5 = 523.25, D5 = 587.33, F5 = 698.46, G5 = 783.99, A5 = 880, C6 = 1046.5, F6 = 1396.9;
export const LADDER = [F4, G4, A4, C5, D5, F5, G5, A5, C6];

/** A small wooden thing hit by a finger. */
const wood = (s: Shot, at: number, high: number, loud: number, long = 0.06) => {
  s.tone([[0, high * 1.35], [0.012, high]], { at, peak: loud, up: 0.001, down: long });
  s.tone(high * 2.71, { at, peak: loud * 0.3, up: 0.001, down: long * 0.45 });
  s.noise(high * 3.6, { at, peak: loud * 0.8, up: 0.0008, down: 0.012 }, { q: 0.9 });
};
/** Something heavy lands. */
const thud = (s: Shot, at: number, from: number, to: number, loud: number, long: number) => {
  s.tone([[0, from], [long * 0.3, to], [long, to * 0.86]], { at, peak: loud, up: 0.003, down: long });
  // Small speakers can not play the low note, so they get its edge.
  s.tone([[0, from * 2.1], [long * 0.25, to * 2]], { at, peak: loud * 0.38, up: 0.002, down: long * 0.5 }, { type: 'triangle' });
  s.noise([[0, 900], [0.05, 260]], { at, peak: loud * 0.9, up: 0.002, down: 0.07 }, { type: 'lowpass', pink: true });
};
/** One sheet of paper: many tiny cracks close together. */
const rustle = (s: Shot, at: number, long: number, loud: number, bits = 9) => {
  s.noise([[0, 2600], [long * 0.5, 5200], [long, 3000]], { at, peak: loud * 0.32, up: long * 0.35, down: long * 0.65 }, { q: 0.7 });
  for (let i = 0; i < bits; i++) {
    const part = i / bits;
    s.noise(s.between(1900, 7600), { at: at + long * (part + s.between(0, 0.7 / bits)), peak: loud * s.between(0.35, 1) * (1 - part * 0.55), up: 0.0015, down: s.between(0.014, 0.05) }, { q: s.between(0.8, 2.4) });
  }
};
const chime = (s: Shot, note: number, at: number, loud: number, long: number) => {
  s.fm(note, 3.5, 0.55, 0.12, { at, peak: loud, up: 0.002, down: long });
  s.tone(note * 2, { at, peak: loud * 0.24, down: long * 0.5 });
  s.tone(note * 5.4, { at, peak: loud * 0.07, up: 0.001, down: 0.09 });
};
const metal = (s: Shot, at: number, high: number, loud: number, long: number) => {
  s.fm(high, 1.483, 1.6, long * 0.6, { at, peak: loud, up: 0.001, down: long });
  s.tone(high * 2.77, { at, peak: loud * 0.4, up: 0.001, down: long * 0.6 });
  s.noise(Math.min(9000, high * 4), { at, peak: loud * 0.7, up: 0.0008, down: 0.009 }, { q: 0.8 });
};
/** A crowd: many people who each start a bit too early or too late. */
const crowd = (s: Shot, word: (n: number) => Bit[], heads: number, long: number, colour: [number, number, number], roar: number) => {
  const names = ['rosa', 'omar', 'june', 'theo', 'mina', 'walt', 'kofi', 'ines', 'guest2'];
  for (let n = 0; n < heads; n++) {
    const base = VOICES[names[n % names.length]];
    const voice: Voice = { ...base, pitch: s.about(base.pitch, 0.08), breath: 0.9, loud: s.between(0.7, 1) / heads ** 0.6, flow: 1 };
    const pan = s.pan([[0, ((n / (heads - 1)) * 2 - 1) * 0.8]]);
    utter(s, voice, word(n), pan);
  }
  // Behind them, all the people you can not hear one by one.
  colour.forEach((tone, n) => {
    const pan = s.pan([[0, n - 1]].map(([when, side]) => [when, side * 0.7]) as [number, number][]);
    s.noise([[0, tone * 0.8], [long * 0.3, tone * 1.12], [long, tone * 0.85]], { peak: roar * [1, 0.7, 0.42][n], up: long * 0.24, hold: long * 0.16, down: long * 0.62 }, { q: 2.6, to: pan });
  });
};
const bit = (at: number, long: number, mouth: Bit['mouth'], note: number, more: Partial<Bit> = {}): Bit => ({ at, long, mouth, note, start: 'open', air: 1500, loud: 1, ...more });

let tock = false;

export const RECIPES: Record<Sound, Recipe> = {
  tap: { level: 0.35, wet: 0.05, takes: 2, make: (s) => { wood(s, 0, 470, 0.5, 0.055); s.tone([[0, 940], [0.03, 700]], { peak: 0.16, up: 0.001, down: 0.035 }); } },
  back: { level: 0.35, wet: 0.05, make: (s) => { wood(s, 0, 330, 0.42, 0.06); s.tone([[0, 520], [0.08, 270]], { peak: 0.28, up: 0.003, down: 0.09 }, { type: 'triangle' }); s.noise([[0, 2400], [0.09, 900]], { peak: 0.2, up: 0.012, down: 0.08 }, { q: 0.8 }); } },

  press: { level: 0.43, wet: 0.06, make: (s) => {
    // Down: a fat key with a spring in it. Up: the same, thinner.
    s.noise(2100, { peak: 0.5, up: 0.0008, down: 0.012 }, { q: 1.3 });
    s.tone([[0, 250], [0.02, 156]], { peak: 0.75, up: 0.0015, down: 0.085 });
    s.tone(620, { peak: 0.2, up: 0.001, down: 0.03 });
    s.fm(1480, 1.41, 1, 0.05, { at: 0.012, peak: 0.055, down: 0.12 });
    s.noise(3300, { at: 0.092, peak: 0.26, up: 0.0008, down: 0.01 }, { q: 1.4 });
    s.tone(410, { at: 0.092, peak: 0.16, up: 0.001, down: 0.03 });
  } },

  lever: { level: 0.46, wet: 0.1, takes: 2, make: (s) => {
    // A ratchet that speeds up, and then the arm hits the stop.
    let at = 0;
    for (let i = 0; i < 5; i++) {
      s.noise(s.about(2900, 0.12), { at, peak: 0.34 + i * 0.04, up: 0.0007, down: 0.011 }, { q: 2.4 });
      s.tone(s.about(1750, 0.06), { at, peak: 0.12, up: 0.0008, down: 0.024 }, { type: 'triangle' });
      s.tone(s.about(420, 0.05), { at, peak: 0.12, up: 0.001, down: 0.02 });
      at += 0.044 - i * 0.005;
    }
    thud(s, at + 0.012, 170, 86, 0.8, 0.17);
    metal(s, at + 0.012, 415, 0.24, 0.2);
    metal(s, at + 0.075, 560, 0.07, 0.12);
  } },

  // In step with the wipe: covers the picture at 0.35 s, opens it again after 0.8 s.
  swoosh: { level: 0.65, wet: 0.16, drift: 0, make: (s) => {
    const over = s.pan([[0, -0.85], [0.4, 0.25], [0.8, -0.25], [1.25, 0.9]]);
    s.noise([[0, 260], [0.3, 2500], [0.42, 800], [0.5, 500]], { peak: 0.62, up: 0.29, down: 0.24 }, { q: 1.1, pink: true, to: over });
    s.noise([[0, 900], [0.29, 6200], [0.42, 2600]], { peak: 0.2, up: 0.29, down: 0.15 }, { q: 0.8, to: over });
    thud(s, 0.33, 120, 58, 0.34, 0.2);
    s.noise([[0, 500], [0.22, 3200], [0.44, 700]], { at: 0.78, peak: 0.5, up: 0.2, down: 0.26 }, { q: 1.1, pink: true, to: over });
    s.noise([[0, 1600], [0.22, 7400], [0.4, 3000]], { at: 0.8, peak: 0.13, up: 0.2, down: 0.2 }, { q: 0.8, to: over });
  } },

  slam: { level: 0.8, wet: 0.16, make: (s) => {
    thud(s, 0, 150, 50, 0.95, 0.27);
    s.noise([[0, 5200], [0.05, 2300]], { peak: 0.62, up: 0.0008, down: 0.055 }, { q: 0.6 });
    s.noise(1300, { peak: 0.4, up: 0.001, down: 0.035 }, { q: 1.2 });
    rustle(s, 0.05, 0.16, 0.12, 5);
  } },

  paper: { level: 0.66, wet: 0.05, takes: 3, make: (s) => rustle(s, 0, s.between(0.2, 0.27), 0.6, 10) },

  stamp: { level: 0.65, wet: 0.14, make: (s) => {
    thud(s, 0, 190, 68, 0.95, 0.2);
    wood(s, 0.002, 350, 0.42, 0.08);
    // The rubber sticks to the wet ink and lets go.
    s.noise([[0, 500], [0.075, 1900]], { at: 0.1, peak: 0.15, up: 0.05, down: 0.03 }, { q: 4 });
    s.tone([[0, 260], [0.04, 620]], { at: 0.165, peak: 0.12, up: 0.002, down: 0.045 });
    s.noise(4200, { at: 0.17, peak: 0.1, up: 0.001, down: 0.02 }, { q: 1 });
  } },

  // An old phone on a table: a hammer between two bells.
  ring: { level: 0.56, wet: 0.16, make: (s) => {
    for (const from of [0, 0.62]) for (let side = 0; side < 2; side++) {
      const hits = Array.from({ length: 9 }, (_, n) => from + side * 0.0225 + n * 0.045);
      const { gain, end } = s.strikes(hits, side ? 0.32 : 0.38, 0.36);
      for (const [ratio, loud] of [[1, 0.6], [2.71, 0.34], [5.15, 0.12]]) {
        const osc = s.ctx.createOscillator();
        osc.frequency.value = (side ? 1245 : 1046.5) * ratio * s.tune;
        osc.connect(s.gain(loud, gain));
        osc.start(s.t + hits[0]);
        osc.stop(s.t + end);
        s.owns(osc, end);
      }
    }
    for (const from of [0, 0.62]) for (let n = 0; n < 18; n += 2) s.noise(5200, { at: from + n * 0.0225, peak: 0.05, up: 0.0008, down: 0.008 }, { q: 1 });
  } },

  good: { level: 0.51, wet: 0.3, drift: 0, make: (s) => {
    [C5, F5, A5].forEach((note, n) => chime(s, note, n * s.about(0.075, 0.08), 0.36 + n * 0.06, 0.5 + n * 0.22));
    s.tone(F4, { at: 0.15, peak: 0.12, up: 0.02, down: 0.6 }, { type: 'triangle' });
    s.tone(C6 * 2, { at: 0.23, peak: 0.035, up: 0.004, down: 0.4 });
  } },

  // A trombone that is sorry: womp, wooomp.
  bad: { level: 0.58, wet: 0.14, make: (s) => {
    const horn = (at: number, path: [number, number][], long: number, wobble?: [number, number]) => {
      const mute = s.filter('lowpass', [[0, 300], [at + 0.001, 320], [at + 0.06, 1350], [at + long, 380]], 3.4);
      s.tone(path, { at, peak: 0.36, up: 0.02, hold: long * 0.45, down: long * 0.55 }, { type: 'sawtooth', to: mute, wobble });
      s.tone(path.map(([when, hz]) => [when, hz * 1.006]), { at, peak: 0.2, up: 0.02, hold: long * 0.45, down: long * 0.55 }, { type: 'square', to: mute });
    };
    horn(0, [[0, 285], [0.03, 311], [0.17, 305]], 0.17);
    horn(0.21, [[0, 250], [0.04, 277], [0.2, 272], [0.5, 205]], 0.46, [6.5, 38]);
  } },

  // A toy fire engine through a tin speaker.
  alarm: { level: 0.55, wet: 0.14, drift: 0.01, make: (s) => {
    const tin = s.filter('bandpass', 1500, 0.55);
    for (let i = 0; i < 6; i++) {
      const at = i * 0.155, note = i % 2 ? 659.3 : 880, last = i > 3 ? 0.78 : 1;
      s.tone([[0, note * 0.94], [0.022, note]], { at, peak: 0.52 * last, up: 0.006, hold: 0.115, down: 0.034 }, { type: 'square', to: tin });
      s.tone(note * 2.01, { at, peak: 0.2 * last, up: 0.006, hold: 0.115, down: 0.034 }, { type: 'triangle', to: tin });
    }
    s.noise(2600, { peak: 0.16, up: 0.001, down: 0.03 }, { q: 1 });
  } },

  coin: { level: 0.5, wet: 0.24, takes: 2, make: (s) => {
    metal(s, 0, 2794, 0.1, 0.05);
    s.bell(2093, [[1, 0.36, 0.12], [2.76, 0.08, 0.07]]);
    // The second, higher one rings on, a little out of tune with itself, as glass does.
    s.bell(2793.8, [[1, 0.42, 0.62], [1.004, 0.2, 0.66], [1.5, 0.12, 0.34], [2.41, 0.1, 0.22], [3.9, 0.04, 0.12]], 0.062);
    for (const [at, loud] of [[0.21, 0.13], [0.3, 0.075], [0.355, 0.045]]) s.bell(s.about(3140, 0.03), [[1, loud, 0.07], [2.2, loud * 0.4, 0.04]], at);
  } },

  parcel: { level: 0.53, wet: 0.09, takes: 2, make: (s) => {
    const box = (at: number, loud: number) => {
      s.tone([[0, 205], [0.03, 118]], { at, peak: loud, up: 0.002, down: 0.13 });
      s.noise(420, { at, peak: loud * 1.2, up: 0.002, down: 0.075 }, { q: 1.6, pink: true });
      s.noise(1500, { at, peak: loud * 0.34, up: 0.001, down: 0.03 }, { q: 0.8 });
    };
    box(0, 0.78);
    box(s.about(0.12, 0.1), 0.3);
    box(s.about(0.185, 0.08), 0.12);
    s.noise([[0, 2600], [0.09, 1500]], { at: 0.03, peak: 0.12, up: 0.01, down: 0.12 }, { q: 1.4 });
  } },

  // A slide whistle, and then the floor.
  fall: { level: 0.5, wet: 0.16, make: (s) => {
    s.tone([[0, 1180], [0.08, 1320], [0.62, 330]], { peak: 0.36, up: 0.02, hold: 0.42, down: 0.18 }, { wobble: [8.5, 34] });
    s.tone([[0, 2360], [0.08, 2640], [0.62, 660]], { peak: 0.05, up: 0.02, hold: 0.36, down: 0.2 }, { wobble: [8.5, 34] });
    s.noise([[0, 2600], [0.6, 900]], { peak: 0.05, up: 0.04, hold: 0.3, down: 0.24 }, { q: 3 });
    thud(s, 0.66, 170, 74, 0.7, 0.16);
    wood(s, 0.78, 290, 0.16, 0.05);
  } },

// Knuckles, or something wooden that lands and bounces once.
  knock: { level: 0.5, wet: 0.2, takes: 2, make: (s) => { for (const [at, loud] of [[0, 0.8], [s.about(0.105, 0.12), 0.3], [0.165, 0.12]]) { wood(s, at, s.about(252, 0.03), loud, 0.085); s.tone(126, { at, peak: loud * 0.5, up: 0.002, down: 0.09 }); } } },

  // The power goes: a relay falls, everything that turned runs out, the glass cools.
  dark: { level: 0.56, wet: 0.26, small: 0.8, drift: 0.01, make: (s, hard) => {
    if (hard < 0.8) {
      // Only one lamp.
      metal(s, 0, 420, 0.4, 0.09);
      s.tone([[0, 560], [0.3, 150]], { peak: 0.5, up: 0.004, down: 0.32 }, { type: 'triangle' });
      s.tone([[0, 1120], [0.22, 280]], { peak: 0.12, up: 0.004, down: 0.22 });
      for (const at of [0.26, 0.37]) s.tone(s.about(4100, 0.1), { at, peak: 0.07, up: 0.001, down: 0.04 });
      return;
    }
    metal(s, 0, 240, 0.4, 0.16);
    thud(s, 0, 140, 46, 0.7, 0.3);
    const lid = s.filter('lowpass', [[0, 2600], [1.4, 90]], 1.2);
    s.tone([[0, 118], [0.25, 104], [1.4, 22]], { peak: 0.42, up: 0.01, hold: 0.3, down: 1.1 }, { type: 'sawtooth', to: lid });
    s.tone([[0, 236.8], [0.25, 206], [1.35, 40]], { peak: 0.2, up: 0.01, hold: 0.3, down: 1.05 }, { type: 'square', to: lid });
    s.tone([[0, 1870], [0.2, 1660], [1.3, 170]], { peak: 0.085, up: 0.01, hold: 0.2, down: 1.05 }, { type: 'triangle' });
    for (const at of [1.2, 1.42, 1.78]) s.tone(s.about(3900, 0.12), { at, peak: 0.045, up: 0.001, down: 0.05 });
  } },

  // The power comes back: a relay, tubes that are not sure yet, and a warm room.
  light: { level: 0.47, wet: 0.3, drift: 0, make: (s) => {
    thud(s, 0, 150, 72, 0.6, 0.14);
    metal(s, 0, 390, 0.3, 0.12);
    const tube = s.filter('bandpass', 1900, 0.8);
    for (const [at, long] of [[0.06, 0.025], [0.13, 0.02], [0.17, 0.05], [0.27, 0.16]]) s.tone(120, { at, peak: 0.42, up: 0.002, hold: long, down: 0.03 }, { type: 'sawtooth', to: tube });
    [F4, A4, C5, G5].forEach((note, n) => { s.tone(note, { at: 0.24 + n * 0.02, peak: 0.12, up: 0.16, hold: 0.14, down: 0.95 }, { type: 'triangle' }); s.tone(note * 1.005, { at: 0.24, peak: 0.07, up: 0.2, down: 0.95 }); });
    [A5, C6, F6].forEach((note, n) => chime(s, note, 0.3 + n * 0.09, 0.13, 0.7));
  } },

  // Which note it is, is decided at the door: every right step is one higher.
  step: { level: 0.54, wet: 0.3, alive: true, drift: 0, make: (s) => { chime(s, F4, 0, 0.6, s.about(0.75, 0.1)); wood(s, 0, 520, 0.12, 0.03); s.noise([[0, 3000], [0.03, 7000]], { at: 0.004, peak: 0.07, up: 0.002, down: 0.04 }, { q: 2 }); } },

  // Hi-hi-hi, from very small teeth.
  giggle: { level: 1.12, wet: 0.16, takes: 3, make: (s) => {
    const small: Voice = { pitch: s.about(560, 0.07), size: 1.62, lively: 1, breath: 0.8, flow: 1, loud: 1 };
    const many = 5 + Math.floor(s.desk.rand() * 2);
    const top = s.between(1, 4);
    const bits = Array.from({ length: many }, (_, n) => bit(n * 0.083, 0.046, 'i', top - n * 1.15 + s.between(-0.5, 0.5), { start: 'hiss', air: 2700, loud: 0.95 - n * 0.06 }));
    bits.push(bit(many * 0.083 + 0.015, 0.12, 'i', top + 2.5, { start: 'hiss', air: 2700, to: 'e', loud: 0.7 }));
    utter(s, small, bits);
  } },

  pop: { level: 0.51, wet: 0.14, make: (s) => {
    s.tone([[0, 190], [0.028, 640], [0.07, 760]], { peak: 0.8, up: 0.0015, down: 0.075 });
    s.tone([[0, 520], [0.03, 900]], { peak: 0.2, up: 0.001, down: 0.04 }, { type: 'triangle' });
    s.noise(1700, { peak: 0.5, up: 0.0007, down: 0.014 }, { q: 0.7 });
    s.noise([[0, 5200], [0.16, 2600]], { at: 0.02, peak: 0.055, up: 0.01, down: 0.17 }, { q: 0.8 });
  } },

  // A glass jar comes down over something, and wobbles until it stands.
  jar: { level: 0.47, wet: 0.22, make: (s) => {
    const glass: [number, number, number][] = [[1, 0.42, 0.85], [1.006, 0.2, 0.8], [2.32, 0.2, 0.55], [4.25, 0.1, 0.3], [6.63, 0.05, 0.16]];
    s.bell(1174.7, glass);
    s.noise(6500, { peak: 0.3, up: 0.0007, down: 0.01 }, { q: 0.8 });
    wood(s, 0.001, 300, 0.3, 0.06);
    let at = 0.15, gap = 0.1, loud = 0.42;
    for (let n = 0; n < 7; n++) { s.bell(s.about(n % 2 ? 1390 : 1174.7, 0.012), [[1, 0.3, 0.1], [2.32, 0.2, 0.07], [4.25, 0.1, 0.04]], at, loud); s.noise(5200, { at, peak: 0.12 * loud, up: 0.0007, down: 0.007 }); at += gap; gap *= 0.76; loud *= 0.8; }
  } },

  thump: { level: 0.64, wet: 0.07, make: (s) => { s.tone([[0, 150], [0.05, 74], [0.2, 60]], { peak: 0.9, up: 0.004, down: 0.19 }); s.tone([[0, 300], [0.05, 150]], { peak: 0.24, up: 0.003, down: 0.09 }, { type: 'triangle' }); s.noise([[0, 700], [0.06, 240]], { peak: 0.85, up: 0.003, down: 0.08 }, { type: 'lowpass', pink: true }); } },

  cheer: { level: 0.64, wet: 0.28, takes: 2, late: true, make: (s) => {
    crowd(s, (n) => {
      const late = s.between(0, 0.14), up = s.between(4, 9);
      return n % 3 === 2
        ? [bit(late, 0.2, 'u', up - 2, { loud: 0.8 }), bit(late + 0.21, s.between(0.5, 0.75), 'u', up + 3, { to: 'o' })]
        : [bit(late, 0.16, 'i', up, { to: 'e' }), bit(late + 0.16, s.between(0.6, 0.9), 'e', up + 1.5, { to: 'a' })];
    }, 8, 1.5, [900, 1900, 3100], 0.3);
    for (let n = 0; n < 16; n++) { const at = 0.22 + n * 0.075 + s.between(0, 0.06); s.noise(s.between(950, 1900), { at, peak: s.between(0.12, 0.26) * (1 - n / 24), up: 0.001, down: 0.03 }, { q: 1.2, to: n % 2 ? s.pan([[0, s.between(-0.8, 0.8)]]) : undefined }); }
    s.tone([[0, 1500], [0.12, 2500], [0.2, 2350], [0.34, 1800], [0.5, 2700]], { at: s.between(0.3, 0.5), peak: 0.05, up: 0.02, hold: 0.36, down: 0.14 });
  } },

  boo: { level: 0.77, wet: 0.26, takes: 2, late: true, make: (s) => {
    crowd(s, () => { const late = s.between(0, 0.16), high = s.between(-2, 2.5); return [bit(late, 0.42, 'u', high + 1, { start: 'pop', air: 700, to: 'u' }), bit(late + 0.42, s.between(0.4, 0.62), 'u', high - 3.5, { to: 'o' })]; }, 8, 1.4, [380, 780, 1500], 0.26);
  } },

  hammer: { level: 0.46, wet: 0.13, takes: 2, make: (s) => { metal(s, 0, s.about(1130, 0.06), 0.42, 0.2); s.tone([[0, 330], [0.02, 205]], { peak: 0.6, up: 0.001, down: 0.07 }); metal(s, s.about(0.105, 0.1), 1320, 0.1, 0.09); } },

  // A small motor turns an arm and stops where it should.
  whirr: { level: 0.42, wet: 0.08, drift: 0.06, make: (s) => {
    const body = s.filter('bandpass', [[0, 700], [0.18, 1700], [0.42, 1500], [0.6, 600]], 0.9);
    s.tone([[0, 88], [0.16, 236], [0.4, 228], [0.56, 96]], { peak: 0.55, up: 0.03, hold: 0.42, down: 0.09 }, { type: 'sawtooth', to: body, wobble: [31, 60] });
    s.tone([[0, 530], [0.16, 1420], [0.4, 1370], [0.56, 570]], { peak: 0.13, up: 0.05, hold: 0.36, down: 0.12 }, { type: 'triangle', wobble: [31, 40] });
    s.noise(3200, { at: 0.56, peak: 0.24, up: 0.0008, down: 0.012 }, { q: 1.6 });
    s.tone(300, { at: 0.56, peak: 0.24, up: 0.001, down: 0.04 });
  } },

  // Tin, rubber, and a spring that thinks about it.
  bump: { level: 0.64, wet: 0.14, takes: 2, make: (s, hard) => {
    thud(s, 0, 200, 72, 0.85, 0.2);
    metal(s, 0.002, s.about(208, 0.08), 0.32, 0.22);
    s.noise([[0, 2600], [0.08, 900]], { peak: 0.36, up: 0.001, down: 0.08 }, { q: 0.7 });
    s.fm([[0, 172], [0.1, 226], [0.42, 188]], 2, 1.4, 0.36, { at: 0.055, peak: 0.13 + 0.05 * Math.min(2, hard), up: 0.006, down: 0.42 }, { wobble: [15, 170] });
    for (let i = 0; i < 3; i++) metal(s, 0.09 + i * 0.055 + s.between(0, 0.02), s.between(900, 1900), 0.05, 0.05);
  } },

  // Hollow plastic, tumbling.
  cone: { level: 0.46, wet: 0.12, takes: 3, drift: 0.09, make: (s) => {
    const tok = (at: number, high: number, loud: number) => { s.tone([[0, high * 1.25], [0.018, high]], { at, peak: loud, up: 0.0012, down: 0.075 }); s.noise(high * 1.9, { at, peak: loud * 0.9, up: 0.001, down: 0.035 }, { q: 5 }); };
    tok(0, 455, 0.75);
    let at = s.between(0.1, 0.15), loud = 0.36;
    for (let i = 0; i < 3; i++) { tok(at, s.between(360, 640), loud); at += s.between(0.05, 0.1); loud *= 0.62; }
  } },

  splash: { level: 0.65, wet: 0.2, takes: 2, make: (s) => {
    s.noise([[0, 5200], [0.12, 2600], [0.75, 480]], { peak: 0.75, up: 0.012, down: 0.75 }, { type: 'lowpass', q: 0.8 });
    s.noise([[0, 7000], [0.4, 3400]], { at: 0.05, peak: 0.2, up: 0.03, down: 0.42 }, { q: 0.6 });
    s.tone([[0, 210], [0.07, 78], [0.2, 128], [0.34, 70]], { peak: 0.7, up: 0.004, down: 0.33 });
    for (let i = 0; i < 11; i++) { const from = s.between(260, 900), at = 0.2 + i * 0.075 + s.between(0, 0.06); s.tone([[0, from], [0.045, from * s.between(1.5, 2.1)]], { at, peak: 0.24 * (1 - i / 14), up: 0.003, down: 0.05 }); }
  } },

  // Two reeds that are not quite friends: me-meeep. Smaller cars answer with a shorter, higher one.
  horn: { level: 0.43, wet: 0.24, small: 0.7, drift: 0.012, make: (s, hard) => {
    const bell = s.filter('peaking', 1250, 1.1);
    bell.gain.value = 9;
    const tin = s.filter('lowpass', 3000, 0.5, bell);
    const small = hard < 0.7;
    for (const [at, long] of small ? [[0, 0.11]] : [[0, 0.085], [0.145, 0.27]]) for (const [note, off] of small ? [[C5, 1], [D5 * 1.06, 1.003]] : [[F4, 1], [A4, 1.004]]) {
      const path: [number, number][] = [[0, note * off * 0.955], [0.025, note * off], [long, note * off], [long + 0.05, note * off * 0.95]];
      s.tone(path, { at, peak: 0.24, up: 0.009, hold: long, down: 0.05 }, { type: 'square', to: tin });
      s.tone(path.map(([when, hz]) => [when, hz * 1.007]), { at, peak: 0.16, up: 0.009, hold: long, down: 0.05 }, { type: 'sawtooth', to: tin });
    }
  } },

  hey: { level: 1.44, wet: 0.2, takes: 4, make: (s) => {
    const names = ['walt', 'rosa', 'omar', 'june', 'kofi', 'mina'];
    const voice = VOICES[names[Math.floor(s.desk.rand() * names.length)]];
    utter(s, { ...voice, breath: 0.6, flow: 1 }, [bit(0, 0.13, 'e', 7, { start: 'hiss', loud: 1.15 }), bit(0.13, 0.15, 'e', 4.5, { to: 'i', loud: 1.05 })]);
  } },

  // All of them down. The town is proud of you.
  strike: { level: 0.71, wet: 0.24, takes: 2, drift: 0.01, make: (s) => {
    thud(s, 0, 190, 70, 0.6, 0.2);
    for (let i = 0; i < 13; i++) { const at = i ** 0.8 * 0.034 + s.between(0, 0.02), high = s.between(420, 1250); s.tone([[0, high * 1.2], [0.015, high]], { at, peak: s.between(0.16, 0.34) * (1 - i / 18), up: 0.001, down: s.between(0.05, 0.1) }); s.noise(high * 2.3, { at, peak: 0.24 * (1 - i / 18), up: 0.0008, down: 0.022 }, { q: 3 }); }
    const brass = s.filter('lowpass', [[0, 900], [0.42, 1000], [0.5, 2700], [0.95, 2900], [1.5, 900]], 1.1);
    for (const [at, long, notes] of [[0.42, 0.07, [C5, F4, A4]], [0.55, 0.07, [C5, F4, A4]], [0.68, 0.42, [F5, A4, C5]]] as [number, number, number[]][]) notes.forEach((note, n) => { for (const off of [0.997, 1.004]) s.tone([[0, note * off * 0.97], [0.03, note * off]], { at, peak: (n ? 0.085 : 0.15), up: 0.014, hold: long, down: long > 0.1 ? 0.3 : 0.05 }, { type: 'sawtooth', to: brass }); });
    chime(s, F6, 0.7, 0.09, 0.7);
  } },

  // Brakes, a door bell, and you are there.
  arrive: { level: 0.67, wet: 0.24, make: (s) => {
    s.tone([[0, 1650], [0.05, 1980], [0.19, 1720]], { peak: 0.055, up: 0.03, hold: 0.09, down: 0.07 }, { type: 'triangle', wobble: [38, 26] });
    s.noise([[0, 3600], [0.24, 1500]], { at: 0.13, peak: 0.24, up: 0.012, down: 0.24 }, { q: 0.7 });
    thud(s, 0.13, 120, 70, 0.3, 0.12);
    chime(s, A5, 0.3, 0.36, 0.6);
    chime(s, F5, 0.52, 0.4, 0.95);
  } },

  tick: { level: 0.41, wet: 0.08, takes: 2, make: (s) => { tock = !tock; const high = tock ? 1 : 0.76; s.noise(2700 * high, { peak: 0.6, up: 0.0006, down: 0.011 }, { q: 2.2 }); s.tone(1380 * high, { peak: 0.26, up: 0.0008, down: 0.022 }); s.tone(430 * high, { peak: 0.2, up: 0.001, down: 0.026 }); } },
};

/** How a sound is played: `hard` is about 0 to 3, harder is louder and a little lower. `side` is -1 (left) to 1 (right). */
export interface Hit { hard: number; side: number; tune: number }

/** How loud and how high it is this time. Never twice the same. */
export const loudOf = (name: Sound, { hard, tune }: Hit, rand: () => number) => {
  const { level, drift = 0.035 } = RECIPES[name];
  const strong = Math.min(3, Math.max(0, hard));
  return { strong, loud: level * (0.5 + 0.5 * strong ** 0.62) * (0.92 + rand() * 0.12), tune: tune * (1 + (rand() * 2 - 1) * drift) * (1 - (strong - 1) * (drift ? 0.035 : 0)) };
};

/** Makes a sound out of nothing, right now. `bare` is for a recording: the same every time, and in the middle. */
export const perform = (desk: Desk, name: Sound, { at = desk.ctx.currentTime + 0.004, bare = false, ...hit }: Hit & { at?: number; bare?: boolean }) => {
  const { wet, make } = RECIPES[name];
  const { ctx, rand } = desk;
  const { strong, loud, tune } = loudOf(name, hit, rand);
  const out = ctx.createGain();
  out.gain.value = bare ? 1 : loud;
  const pan = ctx.createStereoPanner();
  pan.pan.value = bare ? 0 : Math.min(1, Math.max(-1, hit.side + (rand() - 0.5) * 0.08));
  const send = ctx.createGain();
  send.gain.value = wet;
  out.connect(pan).connect(desk.effects);
  pan.connect(send).connect(desk.room);
  const shot = new Shot(desk, out, at, bare ? 1 : tune);
  make(shot, strong);
  shot.done(() => { out.disconnect(); pan.disconnect(); send.disconnect(); });
  return shot.long;
};
