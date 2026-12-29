'use client';

import { savedNow } from './store';

type Note = [hertz: number, at: number, long: number, kind?: OscillatorType];

const TUNES = {
  tap: [[520, 0, 0.05, 'triangle']],
  paper: [[300, 0, 0.04, 'square'], [240, 0.04, 0.04, 'square']],
  good: [[523, 0, 0.1], [659, 0.09, 0.1], [784, 0.18, 0.2]],
  bad: [[220, 0, 0.14, 'sawtooth'], [165, 0.12, 0.24, 'sawtooth']],
  dark: [[330, 0, 0.1], [220, 0.1, 0.12], [110, 0.22, 0.5]],
  light: [[196, 0, 0.1], [392, 0.1, 0.12], [587, 0.2, 0.25]],
  ring: [[880, 0, 0.09], [988, 0.1, 0.09], [880, 0.2, 0.09], [988, 0.3, 0.09]],
  stamp: [[90, 0, 0.12, 'square']],
} satisfies Record<string, Note[]>;

let audio: AudioContext | null = null;

/** Small sounds made on the spot, so there is nothing to download. */
export const sound = (name: keyof typeof TUNES) => {
  if (!savedNow().sound || typeof AudioContext === 'undefined') return;
  audio ??= new AudioContext();
  if (audio.state === 'suspended') void audio.resume();
  for (const [hertz, at, long, kind = 'sine'] of TUNES[name] as Note[]) {
    const wave = audio.createOscillator();
    const volume = audio.createGain();
    const start = audio.currentTime + at;
    wave.type = kind;
    wave.frequency.value = hertz;
    volume.gain.setValueAtTime(kind === 'sine' || kind === 'triangle' ? 0.08 : 0.03, start);
    volume.gain.exponentialRampToValueAtTime(0.0001, start + long);
    wave.connect(volume).connect(audio.destination);
    wave.start(start);
    wave.stop(start + long);
  }
};
