/** How much this computer can draw. Picked once, and only ever turned down. */
export type Tier = 'high' | 'mid' | 'low' | 'still';

export interface Quality {
  tier: Tier;
  /** Pixels per point, at most. */
  sharp: number;
  /** Glowing light and a soft edge. */
  glow: boolean;
  /** Shadows of things that move. */
  shadows: boolean;
  walkers: number;
}

const QUALITY: Record<Tier, Quality> = {
  high: { tier: 'high', sharp: 2, glow: true, shadows: true, walkers: 7 },
  mid: { tier: 'mid', sharp: 1.5, glow: false, shadows: true, walkers: 5 },
  low: { tier: 'low', sharp: 1, glow: false, shadows: false, walkers: 3 },
  still: { tier: 'still', sharp: 0.75, glow: false, shadows: false, walkers: 3 },
};

const SAVED = 'skillset-tier';
const asked = (): Tier | 'off' | null => {
  const word = new URLSearchParams(location.search).get('world');
  return word === 'off' || (word && word in QUALITY) ? (word as Tier | 'off') : null;
};

/** What the graphics card is called, or null when there is no 3D at all. */
const card = () => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return null;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return name;
  } catch {
    return null;
  }
};

export const pickQuality = (): Quality | null => {
  const wish = asked();
  if (wish === 'off') return null;
  const name = card();
  if (name === null) return null;
  if (wish) return QUALITY[wish];
  // Drawn by the processor instead of a graphics card: show pictures, not a slide show.
  if (/swiftshader|llvmpipe|software|basic render/i.test(name)) return QUALITY.still;
  try {
    const old = sessionStorage.getItem(SAVED);
    if (old && old in QUALITY) return QUALITY[old as Tier];
  } catch { /* private windows may refuse */ }
  if (matchMedia('(pointer: coarse)').matches) return (navigator.hardwareConcurrency ?? 8) <= 4 ? QUALITY.low : QUALITY.mid;
  return QUALITY.high;
};

export const lower = ({ tier }: Quality): Quality => {
  const next: Tier = tier === 'high' ? 'mid' : 'low';
  try { sessionStorage.setItem(SAVED, next); } catch { /* fine */ }
  return QUALITY[next];
};

/** Watches the time between pictures. Says so when the last few seconds were too slow. */
export class Pulse {
  private times: number[] = [];
  private rest = 2;

  /** The next two seconds do not count: something big is being set up. */
  pause() { this.rest = 2; this.times = []; }

  /** True when it is time to draw less. */
  beat(dt: number) {
    if (this.rest > 0) { this.rest -= dt; return false; }
    if (dt > 0.25) return false;
    this.times.push(dt);
    if (this.times.length < 90) return false;
    const middle = [...this.times].sort((a, b) => a - b)[45];
    this.times = [];
    return middle > 0.024;
  }
}
