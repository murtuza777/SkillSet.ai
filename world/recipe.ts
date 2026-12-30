/**
 * What a bug nobody has drawn looks like. A made-up problem has only an id, and the bug grows out of it:
 * the same id is always the same bug. Plain facts without any 3D, so that the flat pictures can use them as well.
 */

export interface Tones { main: string; dark: string; light: string }

const SKINS: Tones[] = [
  { main: '#ff5a45', dark: '#a32416', light: '#ffc9b8' }, { main: '#ffb03d', dark: '#a85a05', light: '#ffeabf' }, { main: '#ffd83d', dark: '#a87b05', light: '#fff6c4' },
  { main: '#c3e02f', dark: '#66800c', light: '#f4ffb8' }, { main: '#5fcf5a', dark: '#1f7a34', light: '#d2f7c8' }, { main: '#4fe0b0', dark: '#127a5c', light: '#d8fff2' },
  { main: '#1fb5b0', dark: '#0a5a60', light: '#b5f3ee' }, { main: '#5cb8ff', dark: '#1d5fa8', light: '#d8eeff' }, { main: '#4f74ff', dark: '#1f2f9c', light: '#ccd8ff' },
  { main: '#a06bff', dark: '#4e25a6', light: '#e6d8ff' }, { main: '#c04fb0', dark: '#661e62', light: '#f7cdf0' }, { main: '#ff7fa8', dark: '#a8305c', light: '#ffe0ea' },
  { main: '#a8683f', dark: '#57301a', light: '#efd0ae' }, { main: '#f3ead2', dark: '#8a7a58', light: '#ffffff' }, { main: '#7d93a8', dark: '#3a4c60', light: '#e0eaf2' },
];
const TRIMS = ['#ffc83d', '#e4503a', '#35d6f2', '#ff5fa2', '#3f6fd8', '#58b368', '#fffbe8', '#8f6bff'];

/** Half an outline: `[how far from the middle, how high]`, from the feet to the top. `face` is how high the eyes are, `arm` where the arms begin. */
export interface Outline { line: [number, number][]; face: number; arm: number; eye: number; boxy?: number; lobes?: number; lean?: number; roof?: [number, number][] }
export const SHAPES = {
  egg: { line: [[0, 0], [0.15, 0.005], [0.235, 0.1], [0.262, 0.24], [0.225, 0.4], [0.13, 0.525], [0, 0.56]], face: 0.36, arm: 0.24, eye: 0.08 },
  pear: { line: [[0, 0], [0.2, 0.005], [0.3, 0.12], [0.28, 0.25], [0.2, 0.36], [0.175, 0.46], [0.12, 0.56], [0, 0.6]], face: 0.45, arm: 0.27, eye: 0.068 },
  bun: { line: [[0, 0], [0.22, 0.005], [0.33, 0.1], [0.345, 0.2], [0.28, 0.33], [0.14, 0.4], [0, 0.415]], face: 0.27, arm: 0.17, eye: 0.085 },
  box: { line: [[0, 0], [0.2, 0], [0.245, 0.035], [0.25, 0.22], [0.245, 0.42], [0.2, 0.465], [0, 0.47]], face: 0.33, arm: 0.2, eye: 0.082, boxy: 0.42 },
  tall: { line: [[0, 0], [0.13, 0.005], [0.178, 0.08], [0.17, 0.3], [0.178, 0.5], [0.15, 0.62], [0.08, 0.675], [0, 0.685]], face: 0.53, arm: 0.3, eye: 0.068 },
  stack: { line: [[0, 0], [0.2, 0.01], [0.272, 0.13], [0.185, 0.24], [0.222, 0.35], [0.15, 0.45], [0.19, 0.55], [0.12, 0.65], [0, 0.675]], face: 0.57, arm: 0.35, eye: 0.066 },
  mushroom: { line: [[0, 0], [0.17, 0.005], [0.212, 0.1], [0.19, 0.25], [0.18, 0.36]], face: 0.22, arm: 0.13, eye: 0.066, roof: [[0.12, 0.33], [0.31, 0.295], [0.385, 0.33], [0.32, 0.47], [0.17, 0.57], [0, 0.59]] },
  drop: { line: [[0, 0], [0.2, 0.005], [0.292, 0.1], [0.275, 0.22], [0.185, 0.36], [0.1, 0.48], [0.045, 0.58], [0, 0.64]], face: 0.24, arm: 0.14, eye: 0.078, lean: 0.12 },
  pumpkin: { line: [[0, 0.03], [0.18, 0], [0.32, 0.09], [0.345, 0.21], [0.28, 0.35], [0.13, 0.41], [0, 0.385]], face: 0.26, arm: 0.16, eye: 0.082, lobes: 9 },
} satisfies Record<string, Outline>;
export type ShapeName = keyof typeof SHAPES;

const COATS = ['belly', 'spots', 'stripes', 'dipped', 'freckles'] as const;
const EYES = ['two', 'one', 'three', 'odd', 'stalks', 'glasses'] as const;
const MOUTHS = ['smile', 'fangs', 'beak', 'tooth', 'moustache', 'snout'] as const;
const LEGS = ['two', 'boots', 'four', 'many', 'spring', 'stork', 'wheels', 'slug'] as const;
const TOPS = ['horns', 'feelers', 'ears', 'tuft', 'mohawk', 'sprout', 'crown', 'propeller', 'antlers', 'bow', 'bulb', 'hat'] as const;
const THINGS = ['glass', 'umbrella', 'balloon', 'key', 'hammer', 'flag', 'sack', 'bell', 'sandwich', 'fish', 'lantern', 'plunger', 'trumpet', 'letter', 'spoon', 'lolly'] as const;
const MOODS = ['bouncy', 'dreamy', 'nervous', 'sleepy', 'proud', 'dancing'] as const;
const EXITS = ['run', 'hop', 'roll', 'fly', 'dig', 'spin'] as const;

export interface Recipe {
  tones: Tones; trim: string; shape: ShapeName;
  coat: (typeof COATS)[number]; eyes: (typeof EYES)[number]; mouth: (typeof MOUTHS)[number]; legs: (typeof LEGS)[number]; top: (typeof TOPS)[number]; thing: (typeof THINGS)[number];
  mood: (typeof MOODS)[number]; exit: (typeof EXITS)[number];
  /** For little things that only have to be different: where the spots are, how long the ears. */
  dice: number[];
}

/** Numbers from 0 to 1 that look random and are always the same for the same words. */
export const seeded = (words: string) => {
  let h = 2166136261;
  for (let i = 0; i < words.length; i++) h = Math.imul(h ^ words.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const rgb = (color: string) => [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16));
const apart = (a: string, b: string) => { const [p, q] = [rgb(a), rgb(b)]; return Math.hypot(...p.map((x, i) => x - q[i])); };

const known = new Map<string, Recipe>();
export const recipeOf = (id: string): Recipe => {
  const old = known.get(id);
  if (old) return old;
  const next = seeded(id), pick = <T>(list: readonly T[]) => list[Math.floor(next() * list.length)];
  const tones = pick(SKINS), shape = pick(Object.keys(SHAPES) as ShapeName[]), legs = pick(LEGS), top = pick(TOPS);
  const recipe: Recipe = {
    tones, shape, trim: pick(TRIMS.filter((color) => apart(color, tones.main) > 150)), coat: pick(COATS), eyes: pick(EYES), mouth: pick(MOUTHS), top, thing: pick(THINGS), mood: pick(MOODS), exit: pick(EXITS),
    // The high ones would not fit into a jar on legs that long.
    legs: (legs === 'stork' || legs === 'spring') && (shape === 'tall' || shape === 'stack') ? 'boots' : legs,
    dice: Array.from({ length: 12 }, next),
  };
  known.set(id, recipe);
  return recipe;
};
