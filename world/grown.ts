import { BufferGeometry, CatmullRomCurve3, SphereGeometry, Vector3 } from 'three';

import {
  ball, blink, box, cap, clamp, cone, corners, cyl, drawn, eye, familyOf, hump, inCubic, INK, lids, mix, mouth, outBack, outCubic, PAPER, RED, Rig, ring, rod, rougher, say, shapeOf, smooth, span, squash, SUN, TONES, tube, wave, WHITE,
  type Body, type Bones, type BugPaint, type Part, type Piece, type Point,
} from './bugs';
import { recipeOf, SHAPES, type Outline, type Recipe, type Tones } from './recipe';

/**
 * Bugs that nobody has drawn. Every made-up problem gets its own one, put together from the recipe that grows out of its id:
 * a body, a coat, eyes, a mouth, legs, something on the head, something in the hand, and a character.
 */

const { sin, cos, abs, sign, asin, min, max, PI } = Math;
const TAU = PI * 2;
const WOOD = '#c98544', STEEL = '#c3d3da', SKY = '#bfe9ff', GOLD = '#d99a12', FLOWER = '#ff9ec4', LEAF = '#58b368';

// ---------------------------------------------------------------- the skin
/** A round body from its outline, and everything that has to lie flat on it. The angle 0 looks to the front. */
const skinOf = ({ line, boxy = 1, lobes = 0, lean = 0 }: Outline) => {
  const curve = new CatmullRomCurve3(line.map(([r, y]) => new Vector3(r, y, 0)), false, 'centripetal');
  const dots = curve.getPoints(72), high = max(...line.map(([, y]) => y));
  const spot = (angle: number, r: number, y: number, out: Vector3) => {
    const [s, c] = [sin(angle), cos(angle)], wide = max(0, r) * (1 + (lobes ? 0.055 * cos(lobes * angle) : 0));
    return out.set(wide * sign(s) * abs(s) ** boxy + lean * (y / high) ** 3, y, 0.94 * wide * sign(c) * abs(c) ** boxy);
  };
  /** How wide it is at a height. */
  const wide = (y: number) => {
    for (let i = dots.length - 1; i > 0; i--) if (dots[i].y >= y && dots[i - 1].y <= y) return mix(dots[i - 1].x, dots[i].x, span(y, dots[i - 1].y, dots[i].y));
    return 0;
  };
  const shaped = (points: Vector3[], index: number[]) => {
    const shape = new BufferGeometry().setFromPoints(points);
    shape.setIndex(index); shape.computeVertexNormals();
    return shape;
  };
  const whole = () => {
    const points: Vector3[] = [], index: number[] = [], around = corners(lobes ? 72 : 40), rows = corners(36);
    for (let row = 0; row <= rows; row++) for (let i = 0; i < around; i++) { const { x, y } = dots[Math.round((row / rows) * (dots.length - 1))]; points.push(spot((i / around) * TAU, x, y, new Vector3())); }
    for (let row = 0; row < rows; row++) for (let i = 0; i < around; i++) { const [a, b] = [row * around + i, row * around + ((i + 1) % around)]; index.push(a, b, a + around, b, b + around, a + around); }
    return shaped(points, index);
  };
  /** A round patch that follows the skin. In the middle it is a little thicker, at its edge it goes under. */
  const patch = (angle: number, y: number, w: number, h: number, thick = 0.012) => {
    const points: Vector3[] = [], index: number[] = [], [a, b] = [new Vector3(), new Vector3()], rings = corners(5, 3), around = corners(26, 12);
    for (let k = 0; k <= rings; k++) for (let i = 0; i < around; i++) {
      const far = k / rings, turn = (i / around) * TAU, up = clamp(y + far * h * sin(turn), 0.004, high - 0.004), r = wide(up), to = angle + (far * w * cos(turn)) / max(0.06, r);
      const p = spot(to, r, up, new Vector3());
      spot(to + 0.03, r, up, a); spot(to - 0.03, r, up, b); a.sub(b);
      const along = a.clone();
      spot(to, wide(up + 0.006), up + 0.006, a); spot(to, wide(up - 0.006), up - 0.006, b); a.sub(b);
      points.push(p.addScaledVector(along.cross(a).normalize(), thick - (thick + 0.004) * far ** 8));
    }
    for (let k = 0; k < rings; k++) for (let i = 0; i < around; i++) { const [p, q] = [k * around + i, k * around + ((i + 1) % around)]; index.push(p, p + around, q, q, p + around, q + around); }
    return shaped(points, index);
  };
  /** A stripe all around. With `teeth` its upper edge goes up and down. */
  const band = (from: number, to: number, teeth = 0) => {
    const points: Vector3[] = [], index: number[] = [], rows = corners(4, 3), around = corners(lobes ? 72 : 56, 28);
    for (let row = 0; row <= rows; row++) for (let i = 0; i < around; i++) {
      const angle = (i / around) * TAU, y = mix(from, to + teeth * sin(angle * 7), row / rows);
      points.push(spot(angle, wide(y) + (row && row < rows ? 0.013 : -0.003), y, new Vector3()));
    }
    for (let row = 0; row < rows; row++) for (let i = 0; i < around; i++) { const [a, b] = [row * around + i, row * around + ((i + 1) % around)]; index.push(a, b, a + around, b, b + around, a + around); }
    return shaped(points, index);
  };
  /** A spot on the front, `x` from the middle. `sink` is how deep a thing sits in it. */
  const front = (x: number, y: number, sink = 0): Point => {
    const r = max(0.01, wide(y)), p = spot(asin(clamp(abs(x) / r) ** (1 / boxy)) * sign(x), r, y, new Vector3());
    return [p.x, p.y, p.z - sink];
  };
  return { high, wide, whole, patch, band, front };
};
type Skin = ReturnType<typeof skinOf>;

const coat = ({ coat, tones, trim, dice, shape }: Recipe, { high, wide, patch, band }: Skin): Part[] => {
  const { face, eye } = SHAPES[shape], c = tones;
  // A pumpkin has folds where the others have a belly.
  const belly: Part[] = shape === 'pumpkin' ? [] : [[patch(0, face * 0.4, wide(face * 0.4) * 0.74, face * 0.4), c.light]];
  switch (coat) {
    case 'belly': return belly;
    case 'spots': return [...belly, ...[0, 1, 2, 3, 4, 5, 6].map((i): Part => { const r = 0.032 + 0.026 * dice[i]; return [patch((i % 2 ? 1 : -1) * (1.15 + 0.62 * (i >> 1) + 0.2 * dice[i + 1]), high * (0.2 + 0.62 * ((i * 0.41 + dice[0]) % 1)), r, r), i % 3 ? c.dark : trim]; })];
    case 'stripes': return [0.12, 0.36, 0.6, 0.84].filter((k) => abs(k * high - face) > eye * 0.95).map((k): Part => [band(high * (k - 0.045), high * (k + 0.045)), c.dark]);
    case 'dipped': return [[band(0.006, face * 0.5, 0.016), trim]];
    case 'freckles': return [...belly, ...[-1, 1].flatMap((s) => [0, 1, 2].map((i): Part => [patch(s * (0.62 + 0.16 * i), face * 0.72 + 0.028 * ((i + 1) % 2), 0.012, 0.012, 0.007), c.dark]))];
  }
};

// ---------------------------------------------------------------- the face
const face = (r: Recipe, skin: Skin, neck: number): { pieces: Record<string, Piece>; eyes: string[]; low: number } => {
  const { face: y, eye: size } = SHAPES[r.shape], c = r.tones, { front } = skin;
  const on = ([x, high, z]: Point): Point => [x, high - neck, z];
  const one = (name: string, x: number, big: number, up = 0) => eye(name, big, on(front(x, y + up, big * 0.3)), 'head', c.main, c.dark);
  const two = (l: number, k: number) => ({ ...one('eyeL', -l * 1.12, l), ...one('eyeR', k * 1.12, k) });
  const eyes = ((): Record<string, Piece> => {
    switch (r.eyes) {
      case 'one': return one('eyeL', 0, size * 1.6, size * 0.2);
      case 'three': return { ...one('eyeL', -size * 1.5, size * 0.74), ...one('eyeM', 0, size * 0.8, size * 0.8), ...one('eyeR', size * 1.5, size * 0.74) };
      case 'odd': return two(size * 1.32, size * 0.82);
      case 'glasses': { const frame = size * 1.3; return { ...two(size, size), glasses: { at: on(front(size * 1.12, y, -size * 0.52)), in: 'head', parts: [...[-1, 1].map((s): Part => [ring(frame, 0.013), INK, [(s - 1) * size * 1.12, 0, 0]]), [rod([-size * 1.12 - 0.03, 0.02, 0], [-size * 1.12 + 0.03, 0.02, 0], 0.012), INK]] } }; }
      case 'stalks': {
        const at = (s: number): Point => on(front(s * size * 1.1, y + size * 0.9, 0.05));
        const stalk = (s: number): Record<string, Piece> => ({ [`stalk${s < 0 ? 'L' : 'R'}`]: { at: at(s), in: 'head', parts: [[tube([[0, 0, 0], [s * 0.035, 0.07, 0.03], [s * 0.05, 0.16, 0.05]], 0.026), c.main]] }, ...eye(s < 0 ? 'eyeL' : 'eyeR', size * 0.98, [s * 0.05, 0.19, 0.06], s < 0 ? 'stalkL' : 'stalkR', c.main, c.dark) });
        return { ...stalk(-1), ...stalk(1) };
      }
      default: return two(size, size);
    }
  })();
  const low = y - size * (r.eyes === 'one' ? 1.75 : r.eyes === 'stalks' ? 0.4 : 1.62), at = on(front(0, low, -0.004));
  const lips = (more: Part[] = [], big = 0.046, down = 0): Record<string, Piece> => ({ ...mouth('mouth', big, [at[0], at[1] - down, at[2]], 'head'), ...(more.length ? { teeth: { at, in: 'head', parts: more } } : {}) });
  const mouths = ((): Record<string, Piece> => {
    switch (r.mouth) {
      case 'fangs': return lips([-1, 1].map((s): Part => [cone(0.013, 0.045), WHITE, [s * 0.03, -0.012, 0.022], [PI, 0, 0]]), 0.052);
      case 'tooth': return lips([[box(0.03, 0.034, 0.014), WHITE, [0.008, -0.012, 0.022]]], 0.05);
      case 'beak': return { beak: { at, in: 'head', parts: [[cone(0.06, 0.13), '#ff9a3d', [0, 0.012, 0.05], [PI / 2, 0, 0], [1.1, 0.62, 1]]] }, mouth: { at, in: 'head', parts: [[cone(0.05, 0.1), '#d96a12', [0, -0.026, 0.036], [PI / 2, 0, 0], [1, 0.7, 1]]] } };
      case 'moustache': return { ...lips([], 0.038, 0.045), brush: { at, in: 'head', parts: [-1, 1].flatMap((s): Part[] => [[ball(0.045, 14), c.dark, [s * 0.042, 0, 0.024], [0, 0, s * -0.35], [1.25, 0.55, 0.6]], [cone(0.017, 0.06), c.dark, [s * 0.105, 0.012, 0.012], [0, 0, s * -1.05]]]) } };
      case 'snout': return { ...lips([], 0.04, 0.05), nose: { at, in: 'head', parts: [[ball(0.058, 18), c.light, [0, 0.012, 0.012], undefined, [1.2, 0.86, 0.66]], ...[-1, 1].map((s): Part => [ball(0.013, 8), c.dark, [s * 0.024, 0.016, 0.047], undefined, [0.8, 1.2, 0.5]])] } };
      default: return lips();
    }
  })();
  return { pieces: { ...eyes, ...mouths }, eyes: Object.keys(eyes).filter((name) => /^eye[LMR]$/.test(name)), low };
};

// ---------------------------------------------------------------- what it stands on
interface Legs { lift: number; pieces: Record<string, Piece>; step: (n: Bones, phase: number, much: number) => void }
const legs = ({ legs, tones: c, trim }: Recipe, wide: number): Legs => {
  const walk = (names: string[]) => (n: Bones, phase: number, much: number) => { names.forEach((name, i) => { n[name].rotation.x = 0.9 * much * sin(phase + i * PI); }); };
  const pair = (lift: number, x: number, parts: () => Part[]): Legs => ({ lift, pieces: { legL: { at: [-x, lift + 0.02, 0], parts: parts() }, legR: { at: [x, lift + 0.02, 0], parts: parts() } }, step: walk(['legL', 'legR']) });
  switch (legs) {
    case 'boots': return pair(0.16, wide * 0.42, () => [[cap(0.036, 0.08), c.dark, [0, -0.06, 0]], [cyl(0.062, 0.058, 0.08), trim, [0, -0.115, 0]], [ball(0.07, 14), trim, [0, -0.14, 0.035], undefined, [0.98, 0.62, 1.45]], [ring(0.062, 0.013), WHITE, [0, -0.075, 0], [PI / 2, 0, 0]]]);
    case 'stork': return pair(0.27, wide * 0.32, () => [[rod([0, 0.02, 0], [0, -0.25, 0], 0.018), c.dark], [ball(0.03, 10), c.dark, [0, -0.11, 0]], ...[-0.45, 0, 0.45].map((a): Part => [ball(0.045, 10), '#ff9a3d', [0.05 * sin(a), -0.272, 0.05 * cos(a)], [0, a, 0], [0.5, 0.3, 1.35]])]);
    case 'four': {
      const names = ['legA', 'legB', 'legC', 'legD'], at: Point[] = [[-0.62, 0.13, 0.42], [0.62, 0.13, 0.42], [-0.5, 0.13, -0.42], [0.5, 0.13, -0.42]];
      return { lift: 0.12, step: (n, phase, much) => names.forEach((name, i) => { n[name].rotation.x = 0.8 * much * sin(phase + (i % 3 ? PI : 0)); }), pieces: Object.fromEntries(names.map((name, i): [string, Piece] => [name, { at: [at[i][0] * wide, at[i][1], at[i][2] * wide], parts: [[cap(0.04, 0.06), c.main, [0, -0.05, 0]], [ball(0.05, 12), c.dark, [0, -0.1, 0.012], undefined, [1, 0.56, 1.2]]] }])) };
    }
    case 'many': {
      const names = Array.from({ length: 6 }, (_, i) => `leg${i}`);
      return { lift: 0.09, step: (n, phase, much) => names.forEach((name, i) => { const s = i % 2 ? 1 : -1; n[name].rotation.set(0.7 * much * sin(phase + i * 1.9), 0, s * 0.25 * much * cos(phase + i * 1.9)); }), pieces: Object.fromEntries(names.map((name, i): [string, Piece] => { const s = i % 2 ? 1 : -1, z = ((i >> 1) - 1) * 0.42 * wide; return [name, { at: [s * wide * 0.7, 0.13, z], parts: [[tube([[0, 0, 0], [s * 0.09, 0.03, 0], [s * 0.13, -0.05, 0], [s * 0.14, -0.105, 0.01]], 0.018, 10), c.dark], [ball(0.028, 10), c.dark, [s * 0.14, -0.115, 0.012], undefined, [1, 0.6, 1.3]]] }]; })) };
    }
    case 'spring': {
      const coil: Point[] = Array.from({ length: 33 }, (_, i) => [0.075 * cos(i * 0.785), 0.012 + i * 0.0066, 0.075 * sin(i * 0.785)]);
      return { lift: 0.23, step: (n, phase, much) => { n.spring.scale.y = 1 + 0.3 * much * sin(phase); n.trunk.position.y = 0.23 * n.spring.scale.y; }, pieces: { spring: { parts: [[tube(coil, 0.016, 90), STEEL], [cyl(0.12, 0.135, 0.03), trim, [0, 0.015, 0]], [cyl(0.1, 0.08, 0.03), c.dark, [0, 0.225, 0]]] } } };
    }
    case 'wheels': {
      const wheel = (s: number): Piece => ({ at: [s * wide * 0.72, 0.1, 0], parts: [[ring(0.075, 0.03), INK, undefined, [0, PI / 2, 0]], [cyl(0.055, 0.055, 0.03), trim, undefined, [0, 0, PI / 2]], [ball(0.022, 8), WHITE, [s * 0.02, 0, 0]], ...[0, 1, 2].map((i): Part => [box(0.036, 0.1, 0.012), WHITE, undefined, [(i * PI) / 3, 0, 0]])] });
      return { lift: 0.1, step: (n, phase, much) => { for (const name of ['legL', 'legR']) n[name].rotation.x = much > 0.01 ? phase * 0.5 : 0; }, pieces: { legL: wheel(-1), legR: wheel(1), axle: { at: [0, 0.1, 0], parts: [[rod([-wide * 0.7, 0, 0], [wide * 0.7, 0, 0], 0.02), STEEL]] } } };
    }
    case 'slug': return { lift: 0.045, step: (n, phase, much) => { n.foot.scale.set(1 - 0.08 * much * sin(phase), 1, 1 + 0.16 * much * sin(phase)); }, pieces: { foot: { at: [0, 0.03, 0], parts: [[ball(wide * 1.06, 26), c.dark, [0, 0, -0.03], undefined, [1, 0.17, 1.16]], [cone(0.09, 0.26), c.dark, [0, 0.012, -wide * 1.1 - 0.05], [-PI / 2 - 0.1, 0, 0], [1, 1, 0.5]], ...[-1, 0, 1].map((i): Part => [ball(0.03, 10), trim, [i * wide * 0.5, 0.028, wide * 1.02 - abs(i) * 0.06], undefined, [1, 0.6, 1]])] } } };
    default: return pair(0.13, wide * 0.42, () => [[cap(0.04, 0.07), c.dark, [0, -0.06, 0]], [ball(0.058, 12), c.dark, [0, -0.115, 0.025], undefined, [1, 0.6, 1.4]]]);
  }
};

// ---------------------------------------------------------------- what is on its head
/** A ball pulled long into a horn that bends over. */
const horn = (r: number, high: number, side: number, back = 0) => {
  const shape = new SphereGeometry(r, corners(14), corners(10)), { position: p } = shape.attributes;
  for (let i = 0; i < p.count; i++) { const k = clamp((p.getY(i) / r + 1) / 2), thin = 1.12 - k ** 1.4 * 0.96; p.setXYZ(i, p.getX(i) * thin + side * high * 0.5 * k * k, k * high, p.getZ(i) * thin + back * k * k); }
  shape.computeVertexNormals();
  return shape;
};
/** The pieces on top hang at the middle of the head and move a moment later than it. `at` finds a spot on the round head. */
const topping = ({ top, tones: c, trim, dice }: Recipe, at: (x: number) => Point): Record<string, Piece> => {
  const long = 0.85 + 0.35 * dice[8];
  const both = (x: number, parts: (s: number) => Part[]): Record<string, Piece> => ({ topL: { at: at(-x), in: 'head', parts: parts(-1) }, topR: { at: at(x), in: 'head', parts: parts(1) } });
  const single = (parts: Part[]): Record<string, Piece> => ({ topL: { at: at(0), in: 'head', parts } });
  switch (top) {
    case 'horns': return both(0.1, (s) => [[horn(0.04, 0.19 * long, s), c.light === '#ffffff' ? trim : PAPER, [0, -0.02, 0], [0, 0, s * -0.3]], [ring(0.036, 0.01), c.dark, [s * 0.006, 0.012, 0], [PI / 2, 0, s * -0.3]]]);
    case 'feelers': return both(0.06, (s) => [[tube([[0, -0.02, 0], [s * 0.03, 0.12, 0.01], [s * 0.1, 0.2 * long, 0.03], [s * 0.16, 0.18 * long, 0.05]], 0.013), c.dark], [ball(0.038, 12), trim, [s * 0.165, 0.17 * long, 0.05], undefined, undefined, 0.3]]);
    case 'ears': return both(0.085, (s) => [[ball(0.065, 16), c.main, [s * 0.03, 0.13 * long, 0], [0, 0, s * -0.2], [0.85, 2.5 * long, 0.5]], [ball(0.044, 14), c.light, [s * 0.031, 0.14 * long, 0.02], [0, 0, s * -0.2], [0.8, 2.7 * long, 0.5]]]);
    case 'tuft': return single([-2, -1, 0, 1, 2].map((i): Part => [horn(0.032, (0.2 - 0.03 * abs(i)) * long, i * 0.3, 0.02), i % 2 ? c.dark : trim, [i * 0.025, -0.025, 0], [0, 0, i * -0.32]]));
    case 'mohawk': return single([-2, -1, 0, 1, 2].map((i): Part => [horn(0.045, (0.15 - 0.022 * abs(i)) * long, 0, -0.05), trim, [0, -0.02 - 0.012 * i * i, -i * 0.045], [-i * 0.26, 0, 0], [0.5, 1, 1]]));
    case 'sprout': return single([[tube([[0, -0.02, 0], [0.012, 0.06, 0], [0, 0.13, 0]], 0.012), '#3c8a4c'], [ball(0.06, 12), LEAF, [0.068, 0.13, 0], [0, 0, 0.5], [1.3, 0.24, 0.7]], [ball(0.05, 12), '#7cc95f', [-0.06, 0.115, 0], [0, 0, -0.5], [1.3, 0.24, 0.7]], ...(dice[9] < 0.5 ? [0, 1, 2, 3, 4].map((i): Part => [ball(0.028, 10), FLOWER, [0.036 * cos(i * 1.257), 0.175 + 0.036 * sin(i * 1.257), 0], undefined, [1, 1, 0.5]]).concat([[ball(0.022, 10), SUN, [0, 0.175, 0.012]]]) : [])]);
    case 'crown': return single([[cyl(0.105, 0.09, 0.07, true), SUN, [0, 0.025, 0]], ...[0, 1, 2, 3, 4, 5].flatMap((i): Part[] => { const a = (i / 6) * TAU; return [[cone(0.034, 0.08), SUN, [0.1 * sin(a), 0.09, 0.1 * cos(a)]], [ball(0.016, 8), RED, [0.1 * sin(a), 0.133, 0.1 * cos(a)], undefined, undefined, 0.2]]; }), [ring(0.093, 0.012), GOLD, [0, -0.008, 0], [PI / 2, 0, 0]]]);
    case 'propeller': return { ...single([[new SphereGeometry(0.12, 18, 8, 0, TAU, 0, PI / 2), trim, [0, -0.03, 0], undefined, [1, 0.72, 1]], [ring(0.12, 0.013), WHITE, [0, -0.028, 0], [PI / 2, 0, 0]], [rod([0, 0.05, 0], [0, 0.11, 0], 0.01), INK]]), rotor: { at: [0, 0.115, 0], in: 'topL', parts: [[ball(0.02, 10), RED], ...[-1, 1].map((s): Part => [ball(0.05, 12), WHITE, [s * 0.075, 0, 0], [s * 0.35, 0, 0], [1.5, 0.16, 0.5]])] } };
    case 'antlers': return both(0.07, (s) => [[tube([[0, -0.02, 0], [s * 0.05, 0.08, 0], [s * 0.06, 0.16, 0], [s * 0.12, 0.24 * long, 0]], 0.017), '#8a5a36'], [tube([[s * 0.056, 0.11, 0], [s * 0.12, 0.13, 0.01], [s * 0.16, 0.18, 0.02]], 0.014), '#8a5a36'], [ball(0.018, 8), '#b8743f', [s * 0.12, 0.24 * long, 0]], [ball(0.016, 8), '#b8743f', [s * 0.16, 0.18, 0.02]]]);
    case 'bow': return single([[ball(0.03, 12), trim, [0, 0.03, 0.02]], ...[-1, 1].flatMap((s): Part[] => [[cone(0.068, 0.12), trim, [s * 0.07, 0.036, 0.02], [0, 0, s * (PI / 2)], [1, 1, 0.5]], [ball(0.013, 8), WHITE, [s * 0.085, 0.05, 0.053]]])]);
    case 'bulb': return single([[cyl(0.03, 0.036, 0.05), STEEL, [0, 0.015, 0]], [ball(0.062, 18), '#fff0b0', [0, 0.092, 0], undefined, [1, 1.08, 1], 0.95], [ring(0.032, 0.008), INK, [0, 0.02, 0], [PI / 2, 0, 0]]]);
    case 'hat': return single([[cyl(0.17, 0.17, 0.016), INK, [0, 0.02, 0]], [cyl(0.1, 0.092, 0.17), INK, [0, 0.105, 0]], [cyl(0.0975, 0.0965, 0.035, true), trim, [0, 0.048, 0]]]);
  }
};

// ---------------------------------------------------------------- what it carries
type Verb = 'hit' | 'float' | 'ring' | 'eat' | 'blow' | 'peek';
/** Things for the right hand. The hand is at 0, 0, 0 and up is up. `mid` is how high the end is that goes to the face. */
const thing = ({ thing, trim }: Recipe): { verb: Verb; mid?: number; parts: Part[] } => {
  const stick = (from: number, to: number, r = 0.013, color = WOOD): Part => [rod([0, from, 0], [0, to, 0], r), color];
  switch (thing) {
    case 'glass': return { verb: 'peek', mid: 0.19, parts: [stick(-0.05, 0.09, 0.017), [ring(0.088, 0.018), SUN, [0, 0.19, 0]], [cyl(0.085, 0.085, 0.008), SKY, [0, 0.19, 0], [PI / 2, 0, 0], undefined, 0.12]] };
    case 'umbrella': return { verb: 'float', parts: [stick(-0.1, 0.33, 0.011, INK), [ring(0.03, 0.011, PI), INK, [0.03, -0.1, 0], [0, 0, PI]], [new SphereGeometry(0.235, 22, 7, 0, TAU, 0, PI / 2), trim, [0, 0.25, 0], undefined, [1, 0.58, 1]], ...[0, 1, 2, 3].map((i): Part => [ball(0.075, 12), WHITE, [0.155 * cos(i * 1.571), 0.325, 0.155 * sin(i * 1.571)], [0, -i * 1.571, -0.72], [1, 0.12, 0.42]]), [ball(0.018, 8), INK, [0, 0.392, 0]]] };
    case 'balloon': return { verb: 'float', parts: [[tube([[0, -0.03, 0], [0.02, 0.12, 0], [-0.01, 0.24, 0], [0, 0.34, 0]], 0.006), WHITE], [ball(0.115, 20), trim, [0, 0.46, 0], undefined, [1, 1.16, 1], 0.08], [cone(0.022, 0.03), trim, [0, 0.325, 0]], [ball(0.022, 8), '#ffffff', [-0.045, 0.51, 0.092], [0, 0, 0.5], [0.6, 1.4, 0.5], 0.5]] };
    case 'key': return { verb: 'hit', parts: [stick(-0.05, 0.27, 0.02, SUN), [ring(0.062, 0.022), SUN, [0, 0.34, 0]], [box(0.075, 0.03, 0.026), SUN, [0.045, -0.03, 0]], [box(0.055, 0.03, 0.026), SUN, [0.036, 0.03, 0]]] };
    case 'hammer': return { verb: 'hit', parts: [stick(-0.06, 0.24, 0.017), [box(0.22, 0.1, 0.1), RED, [0, 0.27, 0]], [cyl(0.056, 0.056, 0.025), STEEL, [0.12, 0.27, 0], [0, 0, PI / 2]], [cyl(0.056, 0.056, 0.025), STEEL, [-0.12, 0.27, 0], [0, 0, PI / 2]]] };
    case 'flag': return { verb: 'ring', parts: [stick(-0.08, 0.4), [box(0.2, 0.13, 0.012), trim, [0.11, 0.32, 0], [0, 0.12, 0]], [box(0.2, 0.034, 0.016), WHITE, [0.11, 0.32, 0], [0, 0.12, 0]], [ball(0.02, 8), SUN, [0, 0.41, 0]]] };
    case 'sack': return { verb: 'ring', parts: [[ball(0.1, 18), '#c9a15c', [0, -0.13, 0], undefined, [1.05, 1, 0.9]], [cone(0.05, 0.09), '#c9a15c', [0, -0.02, 0]], [ring(0.03, 0.012), RED, [0, -0.025, 0], [PI / 2, 0, 0]], [cyl(0.045, 0.045, 0.02), SUN, [0, -0.13, 0.084], [PI / 2, 0, 0], undefined, 0.1]] };
    case 'bell': return { verb: 'ring', parts: [stick(-0.02, 0.05, 0.018), [cyl(0.03, 0.09, 0.13), SUN, [0, 0.13, 0], [PI, 0, 0]], [ring(0.088, 0.014), GOLD, [0, 0.195, 0], [PI / 2, 0, 0]], [ball(0.028, 10), GOLD, [0, 0.2, 0]]] };
    case 'sandwich': return { verb: 'eat', mid: 0.09, parts: [[box(0.2, 0.035, 0.15), '#e0a860', [0.03, 0.05, 0.02], [0.5, 0.3, 0]], [box(0.22, 0.014, 0.17), '#7cc95f', [0.03, 0.074, 0.032], [0.5, 0.3, 0]], [box(0.2, 0.016, 0.15), RED, [0.03, 0.088, 0.04], [0.5, 0.3, 0]], [box(0.215, 0.012, 0.165), SUN, [0.03, 0.102, 0.047], [0.5, 0.3, 0]], [box(0.2, 0.04, 0.15), '#e0a860', [0.03, 0.126, 0.06], [0.5, 0.3, 0]]] };
    case 'fish': return { verb: 'hit', parts: [[ball(0.075, 18), '#6fb7e8', [0, 0.16, 0], undefined, [0.75, 1.75, 0.42]], [cone(0.07, 0.085), '#3f86c4', [0, 0.012, 0], undefined, [1, 1, 0.3]], [ball(0.05, 12), WHITE, [0.02, 0.15, 0], undefined, [0.7, 1.9, 0.6]], [ball(0.013, 8), INK, [-0.02, 0.23, 0.03]], [cone(0.035, 0.05), '#3f86c4', [-0.07, 0.17, 0], [0, 0, 1.2], [1, 1, 0.3]]] };
    case 'lantern': return { verb: 'ring', parts: [[ring(0.036, 0.008), INK, [0, -0.02, 0]], [cyl(0.03, 0.062, 0.03), INK, [0, -0.068, 0]], [cyl(0.048, 0.048, 0.1), '#ffdf8a', [0, -0.13, 0], undefined, undefined, 0.95], ...[0, 1, 2, 3].map((i): Part => [box(0.01, 0.1, 0.01), INK, [0.05 * cos(i * 1.571 + 0.785), -0.13, 0.05 * sin(i * 1.571 + 0.785)]]), [cyl(0.062, 0.066, 0.026), INK, [0, -0.19, 0]]] };
    case 'plunger': return { verb: 'hit', parts: [stick(-0.08, 0.27, 0.015), [new SphereGeometry(0.095, 18, 8, 0, TAU, PI / 2, PI / 2), RED, [0, 0.36, 0]], [ring(0.095, 0.014), '#a32416', [0, 0.36, 0], [PI / 2, 0, 0]]] };
    case 'trumpet': return { verb: 'blow', mid: 0.03, parts: [[rod([0, 0.03, -0.12], [0, 0.03, 0.1], 0.016), SUN], [ring(0.042, 0.012), SUN, [0, 0.03, -0.01], [0, PI / 2, 0], [1, 1, 1.4]], [cyl(0.085, 0.016, 0.11, true), SUN, [0, 0.03, 0.15], [PI / 2, 0, 0]], [ring(0.085, 0.012), GOLD, [0, 0.03, 0.205]], [ball(0.022, 8), GOLD, [0, 0.03, -0.13]]] };
    case 'letter': return { verb: 'peek', mid: 0.12, parts: [[box(0.25, 0.17, 0.016), PAPER, [0, 0.11, 0]], [box(0.145, 0.01, 0.006), GOLD, [-0.06, 0.142, 0.01], [0, 0, -0.55]], [box(0.145, 0.01, 0.006), GOLD, [0.06, 0.142, 0.01], [0, 0, 0.55]], [ball(0.024, 10), RED, [0, 0.105, 0.01], undefined, [1, 1, 0.45]]] };
    case 'spoon': return { verb: 'hit', parts: [stick(-0.08, 0.24, 0.016, STEEL), [ball(0.068, 16), STEEL, [0, 0.31, 0], undefined, [1, 1.35, 0.35]], [ball(0.05, 14), '#8fa6b0', [0, 0.31, 0.012], undefined, [1, 1.35, 0.3]]] };
    case 'lolly': return { verb: 'eat', mid: 0.215, parts: [stick(-0.08, 0.14, 0.01, WHITE), [cyl(0.088, 0.088, 0.034), trim, [0, 0.215, 0], [PI / 2, 0, 0]], [ring(0.052, 0.011), WHITE, [0, 0.215, 0.014]], [ring(0.022, 0.01), WHITE, [0, 0.215, 0.014]]] };
  }
};

// ---------------------------------------------------------------- the whole one
const grow = (id: string): Body => {
  const r = recipeOf(id), c = r.tones, form: Outline = SHAPES[r.shape], skin = skinOf(form), wide = max(...form.line.map(([x]) => x));
  /** Over this height the head begins. Everything above leans with it. */
  const neck = form.face * 0.3, bend = ({ y }: Vector3): [string, number][] => { const k = smooth(span(y, form.face * 0.3, form.face * 0.85)); return [['trunk', 1 - k], ['head', k]]; };
  const stand = legs(r, wide), look = face(r, skin, neck), held = thing(r), { eyes } = look;
  const roof = form.roof && skinOf({ ...form, line: form.roof }), up = roof ?? skin, crown = up.high - 0.012;
  const onHead = (x: number): Point => { let y = crown; while (x && y > crown * 0.5 && up.wide(y) < abs(x) + 0.012) y -= 0.006; return [x + (x ? 0 : form.lean ?? 0) + (x && form.lean ? form.lean * (y / up.high) ** 3 : 0), y - neck, 0]; };
  const [sx, sy] = [skin.wide(form.arm) * 0.92, form.arm], gloves = r.dice[7] < 0.4 ? r.trim : r.dice[7] < 0.7 ? c.main : c.light;
  const arm = (s: number): Piece => ({ at: [s * sx, sy, 0.03], in: 'trunk', parts: [[rod([0, 0, 0], [s * 0.115, -0.02, 0.075], 0.026), c.dark], [ball(0.05, 14), gloves, [s * 0.125, -0.02, 0.09]], [ball(0.021, 8), gloves, [s * 0.105, 0.025, 0.1]]] });
  const pieces: Record<string, Piece> = {
    trunk: { at: [0, stand.lift, 0], bend, parts: [[skin.whole(), c.main], ...coat(r, skin), ...(roof ? [[roof.whole(), r.trim], ...[0, 1, 2, 3, 4, 5, 6].map((i): Part => { const size = 0.034 + 0.03 * r.dice[i]; return [roof.patch(i * 0.92 - 0.5, 0.4 + 0.1 * (i % 2), size, size * 0.8), WHITE]; })] as Part[] : [])] },
    head: { at: [0, neck, 0], in: 'trunk' },
    ...look.pieces, ...topping(r, onHead), armL: arm(-1), armR: arm(1), thing: { at: [0.13, -0.01, 0.1], in: 'armR', parts: held.parts }, ...stand.pieces,
  };

  /** The base of every pose: `k` squashes it, `high` is how far it is over the floor, `far` how much the head hangs back. */
  const pose = (n: Bones, { k = 0, high = 0, lean = 0, nod = 0, arms = 0, lift = 0.35 }: { k?: number; high?: number; lean?: number; nod?: number; arms?: number; lift?: number }) => {
    squash(n.trunk, k); n.body.position.y = high; n.trunk.rotation.z = lean * 0.5; n.head.rotation.set(nod, 0, lean * 0.6);
    n.armL.rotation.set(0, 0, -arms); n.armR.rotation.set(0, 0, lift); n.thing.rotation.z = -lift;
  };
  /** Brings what it holds up to its face: `x` and `y` are where, `k` how far it is on the way. */
  const reach = (n: Bones, k: number, x: number, y: number) => {
    n.armR.position.lerp(goal.set(x + 0.06, y - (held.mid ?? 0) + 0.01, skin.wide(y) * 0.94 - 0.03), k); n.armR.rotation.set(0, -1.3 * k, 0.35 * (1 - k)); n.thing.rotation.set(0, 1.3 * k, -0.35 * (1 - k));
  };
  /** What is on the head comes a moment later. */
  const flop = (n: Bones, x: number, back = 0) => { for (const name of ['topL', 'topR', 'stalkL', 'stalkR']) if (n[name]) n[name].rotation.set(back, 0, x * (name.startsWith('stalk') ? 0.6 : 1)); };
  const spin = (n: Bones, angle: number) => { if (n.rotor) n.rotor.rotation.y = angle; };
  const goal = new Vector3(), wink = r.dice[10] < 0.5 && eyes.length > 1;

  return {
    pieces, hat: { on: 'head', at: onHead(0), size: r.shape === 'tall' || r.shape === 'pear' ? 0.6 : 0.74 },
    idle(n, t) {
      let open = blink(t, 3.4 + r.dice[11]);
      spin(n, t * 3);
      switch (r.mood) {
        case 'bouncy': {
          const u = t % 2.2, hop = hump(u, 0.1, 0.42) + hump(u, 0.5, 0.82), land = hump(u, 0.4, 0.56) + hump(u, 0.8, 1);
          pose(n, { k: 0.12 * land - 0.1 * hop, high: 0.1 * hop, lean: 0.12 * wave(t, 4.4), arms: 0.9 * hop, lift: 0.35 + 0.35 * hop }); flop(n, 0.1 * wave(t, 1.1), 0.35 * hop - 0.3 * land); stand.step(n, 8 * t, 0.6 * hop); say(n, 'mouth', 0.8 * hop); break;
        }
        case 'dreamy': {
          const s = wave(t, 4.2);
          pose(n, { k: 0.03 * wave(t, 2.1), lean: 0.28 * s, nod: -0.14 - 0.08 * wave(t, 6), arms: 0.35 + 0.25 * wave(t, 4.2, 0.6), lift: 0.4 + 0.18 * wave(t, 4.2, 0.4) }); flop(n, -0.2 * wave(t, 4.2, 0.5)); stand.step(n, 1.5 * t, 0.12); say(n, 'mouth', 0.35 * hump(t % 6.3, 2, 4)); open *= 0.72; break;
        }
        case 'nervous': {
          const u = t % 4.6, start = hump(u, 3.6, 3.95), look = u < 1.4 ? smooth(span(u, 0, 0.15)) : u < 2.7 ? 1 - 2 * smooth(span(u, 1.4, 1.55)) : -1 + smooth(span(u, 2.7, 2.9));
          pose(n, { k: 0.05 + 0.012 * sin(38 * t) - 0.2 * start, high: 0.16 * start, nod: 0.05, arms: 0.5 + 1.2 * start, lift: 0.4 + 0.05 * sin(31 * t) + 0.5 * start }); n.body.position.x = 0.006 * sin(44 * t); n.head.rotation.y = 0.45 * look; for (const name of eyes) n[name].rotation.y = 0.55 * look;
          flop(n, 0.06 * sin(29 * t), 0.5 * start); stand.step(n, 16 * t, 0.2 + 0.6 * start); say(n, 'mouth', 0.2 + 0.8 * start); open = open * 1.12 + 0.15 * start; break;
        }
        case 'sleepy': {
          const u = t % 5, nod = inCubic(span(u, 0.6, 3.4)) * (1 - outBack(span(u, 3.5, 3.75))), breath = wave(t, 2.5);
          pose(n, { k: -0.05 * breath, lean: 0.05 * breath, nod: 0.42 * nod, arms: 0.1, lift: 0.1 + 0.2 * (1 - nod) }); flop(n, 0.05 * breath, 0.3 * nod); say(n, 'mouth', 0.3 + 0.25 * breath); open = 0.12 + 0.5 * (1 - nod) * (0.55 + 0.45 * span(u, 3.5, 3.7)); break;
        }
        case 'proud': {
          const u = t % 4, turn = smooth(hump(u, 1.2, 3.6)), tap = abs(sin(7 * t)) * (1 - span(u, 1, 1.2));
          pose(n, { k: -0.05 - 0.03 * wave(t, 2), nod: -0.2 + 0.1 * turn, lean: 0.1 * turn, arms: -0.55, lift: 0.5 + 0.12 * wave(t, 2) }); n.head.rotation.y = 0.55 * turn; flop(n, 0.08 * wave(t, 2)); stand.step(n, 1.2, 0.35 * tap); say(n, 'mouth', 0.5 * hump(u, 2, 2.8)); open *= 0.78; break;
        }
        case 'dancing': {
          const beat = sin(TAU * t / 1.2), k = abs(cos(TAU * t / 1.2));
          pose(n, { k: 0.09 * k, high: 0.035 * (1 - k), lean: -0.34 * beat, arms: 0.7 + 0.7 * beat, lift: 0.5 - 0.5 * beat }); n.body.position.x = 0.05 * beat; n.body.rotation.y = 0.25 * beat; flop(n, 0.3 * sin(TAU * (t / 1.2 - 0.12))); stand.step(n, TAU * t / 1.2, 0.35); say(n, 'mouth', 0.4 + 0.3 * k); break;
        }
      }
      lids(n, eyes, open);
      if (wink) lids(n, [eyes[1]], open * (1 - hump(t % 7.3, 5, 5.4)));
    },
    act(n, t) {
      spin(n, t * 12);
      switch (held.verb) {
        case 'hit': {
          // It winds up with everything it has, and hits the ground twice.
          const hit = (x: number) => inCubic(span(x, 0, 0.12)) * (1 - smooth(span(x, 0.4, 0.75))), wind = hump(t, 0.05, 0.62) + 0.8 * hump(t, 1.02, 1.45), k = hit(t - 0.5) + hit(t - 1.35), bang = hump(t, 0.6, 0.8) + hump(t, 1.45, 1.65);
          pose(n, { k: 0.2 * bang - 0.1 * wind, high: 0.12 * wind + 0.05 * bang, lean: 0.3 * wind - 0.4 * k, nod: 0.3 * k - 0.15 * wind, arms: 0.4 + 0.6 * wind, lift: 0.35 + 0.9 * wind - 0.75 * k }); n.armR.rotation.x = 0.9 * k; n.thing.rotation.set(1.1 * k, 0, -0.35 * wind - 0.9 * k);
          flop(n, -0.4 * bang, 0.3 * wind); stand.step(n, 9 * t, 0.4 * wind); say(n, 'mouth', max(0.2 * wind, bang)); lids(n, eyes, 0.85 + 0.4 * wind - 0.5 * bang); break;
        }
        case 'float': {
          // It takes off, kicks, and comes down harder than it wanted.
          const fly = smooth(span(t, 0.25, 1)) * (1 - inCubic(span(t, 1.45, 1.8))), land = hump(t, 1.78, 2.1);
          pose(n, { k: 0.2 * hump(t, 0, 0.3) - 0.1 * fly + 0.26 * land, high: 0.34 * fly, lean: 0.24 * sin(5 * t) * fly, nod: -0.25 * fly, arms: 1.2 * abs(sin(9 * t)) * fly, lift: 0.35 + 0.75 * fly });
          flop(n, 0.3 * sin(5 * t - 0.8) * fly, -0.4 * land); stand.step(n, 15 * t, fly); say(n, 'mouth', max(fly, land)); lids(n, eyes, 1 + 0.25 * fly - 0.6 * land); break;
        }
        case 'ring': {
          // Look here! Everybody look here!
          const on = smooth(span(t, 0.1, 0.35)) * (1 - smooth(span(t, 2, 2.3))), hop = abs(sin(PI * 2.4 * t)) * on;
          pose(n, { k: 0.12 * (1 - hop) * on, high: 0.11 * hop, lean: 0.16 * sin(PI * 2.4 * t) * on, nod: -0.12 * on, arms: 1.3 * on, lift: 0.35 + 0.65 * on }); n.thing.rotation.z = -0.35 - 0.65 * on + 0.55 * sin(24 * t) * on;
          flop(n, 0.25 * sin(PI * 2.4 * t - 0.7) * on); stand.step(n, 12 * t, 0.5 * on); say(n, 'mouth', on * (0.6 + 0.4 * sin(20 * t))); lids(n, eyes, 1 + 0.2 * on); break;
        }
        case 'eat': {
          // One bite, a happy face, and it grows a size.
          const near = smooth(span(t, 0.1, 0.45)) * (1 - smooth(span(t, 0.85, 1.1))), full = outBack(span(t, 0.8, 1.05)) * (1 - smooth(span(t, 1.9, 2.3))), chew = span(t, 0.85, 0.95) * (1 - span(t, 1.6, 1.75)) * abs(sin(17 * t));
          pose(n, { nod: 0.12 * near - 0.1 * full, arms: 0.3 + 0.4 * full, lift: 0.35 }); n.trunk.scale.set(1 + 0.2 * full, 1 + 0.03 * full + 0.03 * chew, 1 + 0.2 * full); reach(n, near, 0, look.low - 0.01); n.thing.scale.setScalar(1 - 0.35 * span(t, 0.75, 0.8) * (1 - outBack(span(t, 2.05, 2.25))));
          flop(n, 0.15 * sin(9 * t) * full); stand.step(n, 6 * t, 0.15 * full); say(n, 'mouth', max(span(t, 0.3, 0.45) * (1 - span(t, 0.78, 0.86)), 0.35 * chew, hump(t, 1.85, 2.2))); lids(n, eyes, 1 + 0.2 * near - 0.75 * full * (1 - span(t, 1.8, 1.9))); break;
        }
        case 'blow': {
          const air = smooth(span(t, 0.1, 0.55)) * (1 - span(t, 0.6, 0.7)), toot = span(t, 0.6, 0.68) * (1 - smooth(span(t, 1.8, 2))), beat = 0.6 + 0.4 * sin(22 * t);
          pose(n, { k: -0.14 * air + 0.05 * toot * beat, high: 0.05 * toot * beat, nod: -0.3 * air - 0.12 * toot, arms: 0.7 * toot, lift: 0.35 }); reach(n, max(air, toot), 0, look.low); n.thing.rotation.x = -0.25 * toot; n.thing.position.z = 0.1 + 0.07 * max(air, toot); n.thing.scale.setScalar(1 + 0.18 * toot * beat);
          flop(n, 0.12 * sin(44 * t) * toot, 0.4 * toot); stand.step(n, 10 * t, 0.2 * toot); say(n, 'mouth', 0.6 * air + 0.25 * toot); lids(n, eyes, 1 + 0.25 * air - 0.7 * toot); break;
        }
        case 'peek': {
          // It looks through it, and what it sees is awful. Or wonderful.
          const near = smooth(span(t, 0.1, 0.45)) * (1 - smooth(span(t, 1.8, 2.15))), oh = outBack(span(t, 0.9, 1.1)) * (1 - smooth(span(t, 1.7, 1.9))), eye = n[eyes.at(-1)!];
          pose(n, { k: -0.12 * oh, high: 0.12 * hump(t, 0.9, 1.25), lean: -0.18 * near, nod: 0.16 * near - 0.2 * oh, arms: 0.2 + 1.2 * oh, lift: 0.35 }); reach(n, near, eyes.length > 1 ? form.eye * 1.12 : 0, form.face - (held.mid === 0.12 ? 0.09 : 0));
          eye.scale.setScalar(1 + 0.35 * near); flop(n, -0.15 * near, 0.5 * oh); stand.step(n, 14 * t, 0.4 * oh); say(n, 'mouth', oh); lids(n, eyes, 0.9 - 0.3 * near + 0.7 * oh); break;
        }
      }
    },
    escape(n, t, room) {
      const duck = hump(t, 0, 0.36), go = span(t, 0.32, 1.8), far = go * go;
      pose(n, { k: 0.26 * duck, arms: 1.1 * go, lift: 0.35 + 0.4 * go }); spin(n, t * 30); say(n, 'mouth', span(t, 0.05, 0.2)); lids(n, eyes, 1.22);
      switch (r.exit) {
        case 'run': n.root.rotation.y = (PI / 2) * outCubic(span(t, 0.2, 0.45)); n.root.position.x = 3.3 * room * far; n.body.position.y = 0.05 * abs(sin(24 * t)) * go; n.trunk.rotation.x = 0.35 * go; stand.step(n, 30 * t, span(t, 0.2, 0.4)); flop(n, 0, -0.7 * go); break;
        case 'hop': { const j = (go * 4) % 1; n.root.rotation.y = 1.2 * outCubic(span(t, 0.2, 0.45)); n.root.position.x = 3.3 * room * far; n.body.position.y = 0.45 * sin(PI * j) * (go > 0 && go < 1 ? 1 : 0); squash(n.trunk, 0.26 * duck - 0.16 * sin(PI * j) + 0.2 * hump(j, 0, 0.12)); stand.step(n, 9 * t, sin(PI * j)); flop(n, 0, 0.8 * cos(PI * j) * go); break; }
        case 'roll': n.root.position.x = 3.2 * room * far; n.body.position.set(-0.36 * sin(TAU * 2 * far), 0.36 * (1 - cos(TAU * 2 * far)) * min(1, go * 4), 0); n.body.rotation.z = -TAU * 2 * far; stand.step(n, 22 * t, 0.8); break;
        case 'fly': n.root.position.y = 3.6 * inCubic(go); n.root.rotation.y = 9 * inCubic(go); n.body.position.x = 0.03 * sin(60 * t) * span(t, 0.2, 0.4) * (1 - go); stand.step(n, 34 * t, 1); n.armL.rotation.z = -1.3 * abs(sin(30 * t)); n.armR.rotation.z = 1.1 * abs(sin(30 * t)); flop(n, 0, -0.6 * go); break;
        // Down through the floor like a screw. Only the thing in its hand is seen for a moment longer.
        case 'dig': { const down = smooth(span(t, 0.4, 1.6)); n.root.rotation.y = 16 * down; n.trunk.scale.setScalar(max(0.001, 1 - inCubic(down))); n.body.scale.set(1, max(0.001, 1 - down), 1); n.body.position.y = -0.1 * down; n.armR.rotation.z = 0.35 + 1.1 * span(t, 0.4, 0.6); stand.step(n, 26 * t, 1 - down); break; }
        case 'spin': { const s = inCubic(span(t, 0.3, 1.5)); n.root.rotation.y = 34 * s; n.trunk.scale.set(max(0.001, 1 - 0.75 * s), 1 + 0.6 * s, max(0.001, 1 - 0.75 * s)); n.root.position.x = 3 * room * inCubic(span(t, 0.9, 1.8)); n.root.position.y = 0.5 * span(t, 0.9, 1.8); flop(n, 0, -0.9 * s); break; }
      }
    },
  };
};

const grown = new Map<string, Body>();
/** Whether there is a bug for this name: one of the twelve, or the bug of a made-up problem. */
export const isBug = (id: string) => familyOf(id) === 'case' ? id.length > 5 : drawn(id) !== null;
/** A living bug by its full name, such as `twice/lost-answer` or `case/` and the id of a mission. With less `detail` it is only good for a small one. */
export const makeBug = (id: string, paint: BugPaint, detail = 1) => {
  const key = `${id} ${detail}`, body = grown.get(key) ?? rougher(detail, () => drawn(id) ?? grow(id));
  grown.set(key, body);
  return new Rig(shapeOf(key, () => body.pieces), paint.material, body);
};
/** The colours of a bug, for its lid, its light and its dust. */
export const tonesOf = (id: string): Tones => (familyOf(id) === 'case' ? recipeOf(id).tones : TONES[familyOf(id)]);
