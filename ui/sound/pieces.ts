/** Written by dev/make-music.mjs. Do not change it by hand. */
export const PIECES = {
  town: { file: 'town-328aa16f.mp3', long: 137.14284375, loud: 0.3434, waits: 4 },
  studio: { file: 'studio-328aa16f.mp3', long: 114.28571875, loud: 0.3096, waits: 4 },
  tense: { file: 'tense-328aa16f.mp3', long: 22.85715625, loud: 0.3165, waits: 2 },
  dark: { file: 'dark-328aa16f.mp3', long: 22.85715625, loud: 0.2433, waits: 1 },
  party: { file: 'party-328aa16f.mp3', long: 45.71428125, loud: 0.3561, waits: 4 },
  sad: { file: 'sad-328aa16f.mp3', long: 45.71428125, loud: 0.2948, waits: 4 },
} as const satisfies Record<string, Piece>;

export interface Piece {
  /** In public/sound. */
  file: string;
  /** Seconds until it starts again. */
  long: number;
  /** Brings it to its place in the mix. */
  loud: number;
  /** On which beats it may take over from another piece: 4 is a new bar, 1 is the next beat. */
  waits: 1 | 2 | 4;
}

export const RATE = 32000;
/** One beat in seconds. */
export const BEAT = 0.7142857142857143;
/** Every file has this many seconds of its end before its start, and of its start after its end. */
export const AROUND = 0.25;
