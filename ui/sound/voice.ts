import type { Shot } from './shot';

/** How somebody sounds. */
export interface Voice {
  /** The height of the voice, in hertz. */
  pitch: number;
  /** How small the mouth is: 1 is a big man, 1.5 a child or a small robot. */
  size: number;
  /** How far the melody goes up and down, in half tones. */
  lively: number;
  /** Air between the words, 0 to 1. */
  breath: number;
  /** Speaks in short bits (0.6) or in one long string (1). */
  flow: number;
  loud: number;
  /** Robots shake: this many times a second. */
  buzz?: number;
  /** Comes out of a small radio. */
  radio?: boolean;
  side?: number;
}

export const VOICES: Record<string, Voice> = {
  scout: { pitch: 330, size: 1.42, lively: 5, breath: 0.1, flow: 0.7, loud: 1.01, buzz: 96, side: -0.18 },
  quill: { pitch: 158, size: 1.12, lively: 4.5, breath: 0.15, flow: 0.86, loud: 1.12, buzz: 53 },
  ledger: { pitch: 84, size: 0.86, lively: 1.2, breath: 0.08, flow: 0.72, loud: 1.23, buzz: 31, side: 0.18 },
  rosa: { pitch: 212, size: 1.16, lively: 4, breath: 0.35, flow: 0.95, loud: 0.8 },
  omar: { pitch: 122, size: 0.98, lively: 2.6, breath: 0.3, flow: 0.95, loud: 0.85 },
  june: { pitch: 262, size: 1.24, lively: 5, breath: 0.45, flow: 0.9, loud: 0.77 },
  theo: { pitch: 138, size: 1.04, lively: 3.6, breath: 0.4, flow: 0.9, loud: 0.83 },
  mina: { pitch: 236, size: 1.2, lively: 3, breath: 0.3, flow: 0.95, loud: 0.78 },
  walt: { pitch: 98, size: 0.94, lively: 3, breath: 0.6, flow: 0.8, loud: 0.9 },
  ines: { pitch: 196, size: 1.13, lively: 3.4, breath: 0.25, flow: 0.92, loud: 0.8 },
  kofi: { pitch: 112, size: 0.95, lively: 4.4, breath: 0.3, flow: 0.96, loud: 0.86 },
  you: { pitch: 178, size: 1.1, lively: 3, breath: 0.35, flow: 0.92, loud: 0.78 },
  sana: { pitch: 204, size: 1.14, lively: 2.8, breath: 0.4, flow: 0.95, loud: 0.53, radio: true },
  // Who sat in the jar, when it finally talks.
  bug: { pitch: 470, size: 1.62, lively: 7, breath: 0.6, flow: 0.7, loud: 0.95, buzz: 27 },
  guest1: { pitch: 146, size: 1.02, lively: 4, breath: 0.4, flow: 0.9, loud: 0.8 },
  guest2: { pitch: 244, size: 1.2, lively: 4, breath: 0.4, flow: 0.9, loud: 0.8 },
  guest3: { pitch: 118, size: 0.96, lively: 3, breath: 0.4, flow: 0.9, loud: 0.84 },
  guest4: { pitch: 224, size: 1.18, lively: 5, breath: 0.4, flow: 0.9, loud: 0.8 },
};

/** Somebody nobody made a voice for still gets one, and always the same. */
export const voiceOf = (who: string): Voice => {
  if (VOICES[who]) return VOICES[who];
  let n = 7;
  for (const letter of who) n = (n * 31 + letter.charCodeAt(0)) % 997;
  const part = n / 997;
  return { pitch: 105 + 150 * part, size: 0.95 + 0.27 * part, lively: 2.5 + (n % 4), breath: 0.4, flow: 0.92, loud: 0.8 };
};

/** What the mouth does for a vowel: the two or three tones that make an "a" an "a". */
const MOUTH = {
  a: [760, 1230, 2550], e: [500, 1820, 2560], i: [300, 2220, 2960], o: [470, 880, 2450], u: [330, 760, 2300], y: [310, 2000, 2700], m: [260, 1050, 2200],
} as const;
type Mouth = keyof typeof MOUTH;
/** How a syllable starts: a pop of the lips, a hiss, a hum, or straight with the vowel. */
type Start = 'pop' | 'hiss' | 'hum' | 'open';

export interface Bit { at: number; long: number; mouth: Mouth; /** Glides to this one. */ to?: Mouth; start: Start; /** Where the noise of the first letter sits. */ air: number; loud: number; /** Half tones from the middle of the voice. */ note: number }

/** A word every 88 ms: the same rhythm as the words on the screen. */
export const WORD = 0.088;

const AIR: Record<string, number> = { s: 6400, z: 5600, c: 5200, x: 5000, f: 4600, v: 3800, h: 1500, j: 3200, t: 4800, d: 3600, k: 2300, g: 1900, q: 2200, p: 1100, b: 900 };
const startOf = (letter: string): Start => ('ptkbdgq'.includes(letter) ? 'pop' : 'szcxfvhj'.includes(letter) ? 'hiss' : 'mnlrw'.includes(letter) ? 'hum' : 'open');

/** Turns a sentence into sounds that have its letters, its rhythm and its mood, but no meaning. */
export const syllables = (text: string, voice: Voice, rand: () => number): Bit[] => {
  const words = text.trim().split(/\s+/);
  const bits: Bit[] = [];
  let note = 0;
  // Every sentence inside the text gets its own melody.
  let first = 0;
  words.forEach((raw, i) => {
    const word = raw.toLowerCase().replace(/[^a-z]/g, '') || 'a';
    let last = i;
    while (last < words.length - 1 && !/[.!?]["')]*$/.test(words[last])) last++;
    const mark = words[last].match(/[!?.]/g)?.at(-1);
    const part = last === first ? 1 : (i - first) / (last - first);
    const shout = mark === '!' ? 1 : 0;
    // A sentence sinks, a question climbs at its end, a shout starts high and lands hard.
    const line = mark === '?' ? -1 + 8.5 * Math.max(0, part - 0.45) ** 1.3 * 1.8 : shout ? 4.5 - 4 * part : 1.6 - 4 * part;
    note = note * 0.3 + (rand() * 2 - 1) * voice.lively * 0.62;
    const loud = (shout ? 1.32 : 1) * (0.84 + rand() * 0.2) * (word.length < 3 ? 0.8 : 1);
    const groups = word.match(/[aeiouy]+/g) ?? ['a'];
    const two = word.length >= 6 && groups.length > 1;
    const slot = two ? WORD / 2 : WORD;
    (two ? [groups[0], groups[groups.length - 2 > 0 ? groups.length - 2 : 1]] : [groups[0]]).forEach((group, n) => {
      const at = n ? word.indexOf(group, word.indexOf(groups[0]) + groups[0].length) - 1 : 0;
      const letter = word[Math.max(0, at)] ?? 'a';
      const end = i === last && (!two || n === 1);
      bits.push({
        at: i * WORD + n * slot, long: slot * voice.flow + (end ? 0.055 : 0), mouth: group[0] as Mouth, to: group.length > 1 ? (group.at(-1) as Mouth) : undefined,
        start: startOf(letter), air: AIR[letter] ?? 2500, loud: loud * (n ? 0.86 : 1), note: line + note + (n ? (rand() - 0.5) * 2 : 0),
      });
    });
    if (i === last) first = i + 1;
  });
  return bits;
};

export const lengthOf = (bits: Bit[]) => { const last = bits.at(-1); return last ? last.at + last.long + 0.09 : 0; };

/** How open the mouth is at a moment, for the face in the world. */
export const loudAt = (bits: Bit[], seconds: number) => {
  for (let i = bits.length - 1; i >= 0; i--) {
    const { at, long, loud } = bits[i];
    if (seconds < at) continue;
    const part = (seconds - at) / long;
    return part > 1.25 ? 0 : Math.min(1, loud * 0.8 * Math.sin(Math.PI * Math.min(1, 0.12 + part * 0.85)) ** 0.7);
  }
  return 0;
};

/** Says it. One throat for the whole sentence, so it sounds like talking and not like beeps. */
export const utter = (shot: Shot, voice: Voice, bits: Bit[], to: AudioNode = shot.out) => {
  const { desk, t, ctx } = shot;
  const end = lengthOf(bits);
  if (!end) return;
  const node = (loud: number, out: AudioNode) => shot.gain(loud, out);

  let out: AudioNode = to;
  if (voice.radio) {
    // A small speaker: no deep notes, no high ones, a little broken.
    const low = shot.filter('lowpass', 2500, 0.9, to);
    const crush = ctx.createWaveShaper();
    crush.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh(((i - 128) / 128) * 2.6) * 0.62);
    crush.connect(low);
    out = shot.filter('highpass', 520, 0.8, crush);
    shot.noise(1700, { peak: 0.05, up: 0.012, hold: end - 0.02, down: 0.03 }, { q: 0.6, to: low });
    shot.noise(2600, { peak: 0.3, up: 0.004, down: 0.035 }, { q: 0.8, to: low });
    shot.noise(1500, { at: end - 0.015, peak: 0.26, up: 0.004, down: 0.05 }, { q: 0.8, to: low });
  }
  const mouth = ctx.createGain();
  mouth.gain.setValueAtTime(0, t);
  mouth.connect(out);

  let chest: AudioNode = mouth;
  if (voice.buzz) {
    const ring = node(0.62, mouth);
    shot.shake(ring.gain, voice.buzz, 0.38, 0, end);
    chest = ring;
  }

  // The throat: a rough wave that loses its edge, through three tones that move with the mouth.
  const throat = ctx.createGain();
  const tones = [0, 1, 2].map((n) => {
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = [5.5, 9, 11][n];
    filter.frequency.setValueAtTime(MOUTH[bits[0].mouth][n] * voice.size, t);
    throat.connect(filter);
    filter.connect(node([1.5, 1.9, 1.3][n], chest));
    return filter;
  });
  const deep = ctx.createBiquadFilter();
  deep.type = 'lowpass';
  deep.frequency.value = 260 * voice.size;
  throat.connect(deep);
  deep.connect(node(0.34, chest));

  const waves: AudioScheduledSourceNode[] = [];
  const pitches: AudioParam[] = [];
  for (const [type, times, loud] of (voice.buzz ? [['square', 1, 0.3], ['sawtooth', 2.005, 0.2]] : [['sawtooth', 1, 0.62]]) as [OscillatorType, number, number][]) {
    const wave = ctx.createOscillator();
    wave.type = type;
    const soft = ctx.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = voice.buzz ? 5200 : 3000;
    soft.Q.value = 0.3;
    wave.connect(soft).connect(node(loud, throat));
    wave.detune.value = 1200 * Math.log2(times);
    wave.frequency.setValueAtTime(voice.pitch * 2 ** (bits[0].note / 12), t);
    waves.push(wave);
    pitches.push(wave.frequency);
  }
  const makeAir = (to: AudioNode, type: BiquadFilterType, q: number) => {
    const air = ctx.createBufferSource();
    air.buffer = desk.white;
    air.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    air.connect(filter).connect(gain).connect(to);
    waves.push(air);
    return { filter, gain: gain.gain };
  };
  const breath = makeAir(throat, 'highpass', 0.5);
  breath.filter.frequency.value = 700;
  breath.gain.setValueAtTime(voice.breath * 0.12, t);
  const hiss = makeAir(out, 'bandpass', 1.1);

  for (const { at, long, mouth: from, to: glide, start, air, loud, note } of bits) {
    const when = t + at, peak = loud * voice.loud;
    const hz = voice.pitch * 2 ** ((voice.buzz ? Math.round(note) : note) / 12);
    // Robots jump from note to note, people slide.
    for (const pitch of pitches) if (voice.buzz) pitch.setValueAtTime(hz, when); else pitch.setTargetAtTime(hz, when, 0.014);
    const lead = start === 'pop' ? 0.018 : start === 'hiss' ? 0.026 : start === 'hum' ? 0.02 : 0.004;
    const g = mouth.gain;
    g.setTargetAtTime(start === 'hum' ? peak * 0.4 : start === 'open' ? peak * 0.5 : peak * 0.05, when, 0.004);
    g.setTargetAtTime(peak, when + lead, 0.007);
    g.setTargetAtTime(peak * 0.5, when + lead + (long - lead) * 0.5, long * 0.4);
    g.setTargetAtTime(0, when + long, 0.012);
    tones.forEach((filter, n) => {
      if (start === 'hum') filter.frequency.setTargetAtTime(MOUTH.m[n] * voice.size, when, 0.005);
      filter.frequency.setTargetAtTime(MOUTH[from][n] * voice.size, when + (start === 'hum' ? lead : 0), 0.009);
      if (glide) filter.frequency.setTargetAtTime(MOUTH[glide][n] * voice.size, when + long * 0.5, 0.014);
    });
    if (start === 'pop' || start === 'hiss') {
      const blow = (start === 'pop' ? 0.34 : 0.26) * peak * (air > 3000 ? 0.8 : 1.15);
      const from = start === 'pop' ? when + 0.01 : when;
      hiss.filter.frequency.setValueAtTime(Math.min(9000, air * (0.8 + voice.size * 0.2)), from);
      hiss.gain.setTargetAtTime(blow, from, start === 'pop' ? 0.0015 : 0.006);
      hiss.gain.setTargetAtTime(0, from + (start === 'pop' ? 0.008 : 0.02), 0.006);
    }
  }
  mouth.gain.setTargetAtTime(0, t + end - 0.03, 0.006);
  for (const wave of waves) { wave.start(t); wave.stop(t + end); shot.owns(wave, end); }
};
