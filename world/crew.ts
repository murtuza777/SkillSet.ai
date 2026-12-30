import { CatmullRomCurve3, Color, Group, MathUtils, Matrix4, MeshBasicMaterial, Quaternion, Vector3, type Bone, type Mesh, type SkinnedMesh } from 'three';

import { makeLedger, makeQuill, makeScout, Papers, starShape, TILL_BONES, touchShape, type FaceLight } from './crew-parts';
import type { Kit } from './place';
import { Puffs } from './puffs';
import { stage, type CrewName, type Happenings, type Mood } from './stage';

/**
 * The three AI robots. How they move, in layers:
 *  1. a mood says how to stand (and mixes with the mood before it),
 *  2. an act, such as a nod or a salute, takes over some parts for a moment,
 *  3. eyes and head go to what they look at, the voice shakes the body,
 *  4. every number then runs through its own spring, so nothing starts or stops at once,
 *  5. loose things (feather, arms, paper) follow by weight.
 */
export type Act = Happenings['act']['what'];

const { clamp, lerp } = MathUtils;
const TURN = Math.PI * 2;

/** Everything on a robot that can move, with the speed of its spring (per second) and how fast it calms down (1: no bounce). */
const SPRINGS = {
  // the whole robot
  x: [3.4, 0.7], y: [11, 0.85], z: [3.4, 0.7], turn: [3, 0.6], lean: [3.6, 0.42], roll: [3.2, 0.42], squash: [5.2, 0.3], flip: [9, 0.9], barrel: [9, 0.9], heading: [3.2, 0.75],
  // head
  nod: [4.4, 0.5], yaw: [4.8, 0.55], tilt: [3.6, 0.45], rise: [5, 0.45],
  // hands: a is the one on the left of the picture
  ax: [5.5, 0.55], ay: [5.5, 0.55], az: [5.5, 0.6], au: [5, 0.5], aw: [5, 0.5],
  bx: [5.5, 0.55], by: [5.5, 0.55], bz: [5.5, 0.6], bu: [5, 0.5], bw: [5, 0.5],
  footA: [8, 0.7], footB: [8, 0.7],
  // face
  open: [11, 0.8], wink: [11, 0.8], low: [9, 0.8], slant: [7, 0.7], wide: [7, 0.5], brow: [7, 0.5], arch: [7, 0.55], smile: [7, 0.7], mouth: [13, 0.8], wobble: [5, 1], blush: [2, 1], glow: [2.2, 1],
  // only some have these
  tool: [3.8, 0.42], slide: [5, 0.7], pad: [5, 0.5], plume: [2.6, 0.4], sweat: [3, 0.9],
  crank: [2.6, 0.8], pull: [6, 0.4], grab: [5, 0.8], type: [5, 1], paper: [3.4, 0.6], blow: [5.5, 0.5], slip: [4, 0.38], point: [7, 0.5],
  earA: [3.6, 0.32], earB: [3.6, 0.32], fan: [2.4, 1], reach: [4, 0.8], shiver: [6, 1], sheet: [4, 0.6],
} as const satisfies Record<string, readonly [number, number]>;
type Channel = keyof typeof SPRINGS;
const CHANNELS = Object.keys(SPRINGS) as Channel[];
/** Angles that may go round and round: the short way home is always right. */
const ROUND: Channel[] = ['flip', 'barrel', 'heading', 'tool'];
/** `gx, gy, away`: a place of its own to look at (-1 to 1) and how much it prefers that. */
type Pose = Record<Channel | 'gx' | 'gy' | 'away', number>;
const ALL = [...CHANNELS, 'gx', 'gy', 'away'] as const;
const empty = () => Object.fromEntries(ALL.map((name) => [name, 0])) as Pose;

class Spring {
  value = 0;
  speed = 0;
  to = 0;
  private wave: number;
  private calm: number;
  constructor([times, calm]: readonly [number, number]) {
    const full = times * TURN;
    this.calm = full * Math.min(0.999, calm);
    this.wave = Math.sqrt(full * full - this.calm * this.calm);
  }

  /** Worked out exactly, so a slow computer gets the same bounce as a fast one. */
  step(dt: number) {
    const off = this.value - this.to;
    const fade = Math.exp(-this.calm * dt), c = Math.cos(this.wave * dt), s = Math.sin(this.wave * dt);
    const side = (this.speed + this.calm * off) / this.wave;
    const now = fade * (off * c + side * s);
    this.speed = fade * this.wave * (side * c - off * s) - this.calm * now;
    this.value = this.to + now;
  }
}

const dice = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const soft = (t: number) => t * t * (3 - 2 * t);
/** Wanders between -1 and 1, never the same twice. */
const drift = (t: number, seed: number) => { const i = Math.floor(t); return lerp(dice(i + seed * 17), dice(i + 1 + seed * 17), soft(t - i)) * 2 - 1; };
/** Jumps to a new place now and then and stays there. */
const spotAt = (t: number, seed: number) => dice(Math.floor(t + dice(Math.floor(t) + seed) * 0.4) + seed * 31) * 2 - 1;
/** A small habit, about every so many seconds but never on the beat: goes from 0 to 1 while it lasts, else -1. */
const habit = (t: number, every: number, long: number, seed: number) => {
  const round = Math.floor(t / every), start = round * every + dice(round + seed * 13) * (every - long);
  const part = (t - start) / long;
  return part >= 0 && part < 1 ? part : -1;
};
/** Up and down again: 0, 1, 0. */
const hump = (part: number) => (part < 0 ? 0 : Math.sin(part * Math.PI));
/** Comes quickly, stays, goes. */
const stay = (part: number, edge = 0.2) => (part < 0 ? 0 : soft(clamp(Math.min(part, 1 - part) / edge, 0, 1)));
const hop = (part: number) => 4 * part * (1 - part);

type Trick = 'spark' | 'star' | 'papers' | 'ink' | 'puff' | 'flash' | 'tear';
/** One small performance. Times in seconds; the numbers are poses, not additions. */
interface Show { long: number; keys: Partial<Record<Channel, [time: number, value: number][]>>; at?: [time: number, trick: Trick][] }

const sample = (keys: [number, number][], t: number) => {
  let i = 1;
  while (i < keys.length && keys[i][0] < t) i++;
  if (i >= keys.length) return keys[keys.length - 1][1];
  const [from, a] = keys[i - 1], [to, b] = keys[i];
  return lerp(a, b, soft(clamp((t - from) / (to - from), 0, 1)));
};

// ---------------------------------------------------------------- bones and strings

const DOWN = new Vector3(0, -1, 0), A = new Vector3(), B = new Vector3(), C = new Vector3(), D = new Vector3(), SIDE = new Vector3();
const Q = new Quaternion(), M = new Matrix4(), HOME = new Matrix4();

const aimBone = (bone: Bone, from: Vector3, to: Vector3) => { bone.quaternion.setFromUnitVectors(DOWN, D.subVectors(to, from).normalize()); };

/** A rubber arm: a curve from shoulder to hand that sags to `out` when there is length to spare. */
const hose = (bones: Bone[], from: Vector3, to: Vector3, out: Vector3, long: number, clear = 0) => {
  const far = from.distanceTo(to);
  const spare = Math.sqrt(Math.max(0, long * long - far * far)) * 0.75 + 0.02;
  const my = (from.y + to.y) / 2 + out.y * spare;
  let mx = (from.x + to.x) / 2 + out.x * spare, mz = (from.z + to.z) / 2 + out.z * spare;
  // Around a fat belly, not through it.
  const near = Math.hypot(mx, mz);
  if (near < clear && near > 0.01) { mx *= clear / near; mz *= clear / near; }
  const last = bones.length - 1;
  for (let i = 0; i <= last; i++) {
    const t = i / last, u = 1 - t;
    bones[i].position.set(u * u * from.x + 2 * u * t * mx + t * t * to.x, u * u * from.y + 2 * u * t * my + t * t * to.y, u * u * from.z + 2 * u * t * mz + t * t * to.z);
    D.set(u * (mx - from.x) + t * (to.x - mx), u * (my - from.y) + t * (to.y - my), u * (mz - from.z) + t * (to.z - mz));
    bones[i].quaternion.setFromUnitVectors(DOWN, D.normalize());
  }
};

/** Two stiff rods and an elbow. Moves `hand` closer when the arm is too short. */
const elbow = (arm: { upper: Bone; lower: Bone; hand: Bone }, hand: Vector3, out: Vector3, rod: number) => {
  const from = arm.upper.position;
  A.subVectors(hand, from);
  const far = Math.min(A.length(), rod * 1.985);
  A.normalize();
  hand.copy(from).addScaledVector(A, far);
  const high = Math.sqrt(Math.max(0, rod * rod - (far * far) / 4));
  B.copy(out).addScaledVector(A, -out.dot(A)).normalize();
  C.copy(from).addScaledVector(A, far / 2).addScaledVector(B, high);
  aimBone(arm.upper, from, C);
  arm.lower.position.copy(C);
  aimBone(arm.lower, C, hand);
  arm.hand.position.copy(hand);
};

/** A string of beads in the world: hangs, swings, drags behind. */
class Strand {
  readonly at: Vector3[];
  private was: Vector3[];
  private fresh = true;
  constructor(count: number) {
    this.at = Array.from({ length: count }, () => new Vector3());
    this.was = Array.from({ length: count }, () => new Vector3());
  }

  /** `step` is the distance between beads. `end` with `pull` holds the last bead. */
  swing(dt: number, top: Vector3, step: number, weight: number, drag: number, end?: Vector3, pull = 0) {
    const { at, was } = this;
    if (this.fresh || at[0].distanceToSquared(top) > 1) { at.forEach((bead, i) => { bead.copy(top); bead.y -= i * step; was[i].copy(bead); }); this.fresh = false; }
    const times = Math.max(1, Math.min(5, Math.ceil(dt * 90))), h = dt / times;
    const keep = Math.exp(-drag * h), last = at.length - 1;
    for (let n = 0; n < times; n++) {
      at[0].lerp(top, 1 / (times - n));
      for (let i = 1; i <= last; i++) {
        A.copy(at[i]);
        at[i].addScaledVector(B.subVectors(at[i], was[i]), keep);
        at[i].y -= weight * h * h;
        was[i].copy(A);
        if (at[i].y < 0.02) { at[i].y = 0.02; was[i].lerp(at[i], 0.5); }
      }
      if (end && pull > 0.01) at[last].lerp(end, pull * 0.5);
      for (let k = 0; k < 6; k++) for (let i = 1; i <= last; i++) {
        const link = B.subVectors(at[i], at[i - 1]), far = link.length() || 1e-6;
        const fix = (far - step) / far;
        // Two hands at once cannot be longer than the string.
        const mine = i === 1 ? 1 : 0.5;
        at[i].addScaledVector(link, -fix * mine);
        if (i > 1) at[i - 1].addScaledVector(link, fix * 0.5);
      }
    }
  }
}

/** Lays a flat strip along points in the world: `side` is the way its width goes. */
const ribbon = (bones: Bone[], points: Vector3[], home: Matrix4, side: Vector3) => {
  for (let i = 0; i < bones.length; i++) bones[i].position.copy(points[i]).applyMatrix4(home);
  for (let i = 0; i < bones.length; i++) {
    const a = bones[Math.max(0, i - 1)].position, b = bones[Math.min(bones.length - 1, i + 1)].position;
    const up = A.subVectors(a, b).normalize(), out = B.crossVectors(side, up).normalize(), across = C.crossVectors(up, out);
    bones[i].quaternion.setFromRotationMatrix(M.makeBasis(across, up, out));
  }
};
const string = (bones: Bone[], points: Vector3[], home: Matrix4) => {
  for (let i = 0; i < bones.length; i++) bones[i].position.copy(points[i]).applyMatrix4(home);
  for (let i = 0; i < bones.length; i++) aimBone(bones[i], bones[Math.max(0, i - 1)].position, bones[Math.min(bones.length - 1, i + 1)].position);
};

/** What a body needs to know besides its pose. */
interface Now { dt: number; time: number; eyes: { x: number; y: number }; springs: Record<Channel, Spring>; voice: number; pull: { x: number; y: number; z: number }; /** The blink, 1 is shut. */ shut: number }

interface Puppet {
  mesh: SkinnedMesh;
  face: FaceLight;
  rest: Partial<Pose>;
  moods: Record<Mood, (p: Pose, t: number) => void>;
  acts: Record<Act, Show>;
  /** The part that carries the touch shape. */
  middle: Bone;
  touch: Mesh;
  move: (n: Pose, now: Now) => void;
  head: (out: Vector3) => Vector3;
  /** Where tricks come from. */
  spot: (trick: Trick, out: Vector3) => Vector3;
  /** What it does now and then while it works. */
  busy: Trick;
  busyEvery: number;
}

/** A drop runs down the temple, again and again. */
const runDrop = (drop: Bone, amount: number, time: number, x: number, y: number, z: number, way: number) => {
  const part = (time * 0.62) % 1, down = part * part;
  drop.position.set(x + down * way * 0.2, y - down * way, z);
  drop.scale.setScalar(Math.max(0.001, amount * 1.35 * Math.min(1, part * 7) * Math.min(1, (1 - part) * 6)));
};

// ---------------------------------------------------------------- Quill

const quill = (kit: Kit): Puppet => {
  const q = makeQuill(kit.glow);
  const shoulder = [new Vector3(-0.43, 0.68, 0.05), new Vector3(0.43, 0.68, 0.05)];
  const out = [new Vector3(-0.75, -0.5, -0.1), new Vector3(0.75, -0.5, -0.1)];
  const wave = q.plume.map(() => [new Spring([4.2, 0.28]), new Spring([4.2, 0.28])]);
  return {
    mesh: q.mesh, face: q.face, middle: q.body, touch: touchShape(0.55, 1.4), busy: 'papers', busyEvery: 1.7,
    rest: { ax: -0.63, ay: 0.36, az: 0.2, bx: 0.6, by: 0.26, bz: 0.18, open: 1, wide: 1, glow: 1, aw: 0.1 },
    moods: {
      sure: (p, t) => {
        // Chest out, one hand on the hip, the pencil planted like a flag.
        const twirl = habit(t, 7.5, 0.9, 1), chin = stay(habit(t, 6.1, 1.6, 2), 0.25);
        Object.assign(p, ON.quillSure);
        p.lean = -0.07 + 0.02 * drift(t * 0.7, 3);
        p.roll = 0.05 * drift(t * 0.38, 4);
        p.x = 0.02 * drift(t * 0.38, 4);
        p.squash = -0.02 + 0.014 * Math.sin(t * 2.1) + 0.006 * drift(t * 1.3, 5);
        p.nod = -0.08 - 0.1 * chin;
        p.tilt = 0.06 * drift(t * 0.5, 6) + 0.05;
        p.open = 0.86 - 0.18 * chin;
        p.brow = 0.35 + 0.7 * chin;
        p.tool = twirl < 0 ? 0.05 : 0.05 + soft(twirl) * TURN;
        p.ay += 0.24 * hump(twirl);
        p.footB = 0.03 * hump(habit(t, 3.3, 0.3, 7));
      },
      busy: (p, t) => {
        // Scribbles in bursts. Between them it thinks, with the pencil at its chin.
        const think = stay(habit(t, 4.6, 1.15, 1), 0.2), work = 1 - think;
        const line = (t * 0.95) % 1, row = Math.floor(t * 0.95) % 4;
        const back = soft(clamp((line - 0.86) / 0.14, 0, 1));
        Object.assign(p, ON.quillBusy);
        const across = lerp(line / 0.86, 0, back);
        p.ax = lerp(-0.36 + 0.2 * Math.min(1, across) + 0.02 * Math.sin(t * 31), -0.34, think);
        p.ay = lerp(0.6 - row * 0.035 + 0.035 * Math.sin(t * 43) + 0.05 * back, 0.62, think);
        p.az = lerp(0.66, 0.56, think);
        p.tool = lerp(-2.45 + 0.16 * Math.sin(t * 31 + 1), -0.5, think);
        p.slide = lerp(-0.22, -0.3, think);
        p.nod = lerp(0.2 + 0.04 * drift(t * 6, 2), -0.16, think);
        p.tilt = lerp(-0.08 + 0.12 * across, 0.16, think);
        p.squash = 0.03 + 0.022 * Math.abs(Math.sin(t * 15)) * work;
        p.lean = lerp(0.1, -0.03, think);
        p.gx = lerp(-0.15 + 0.5 * across, 0.55, think); p.gy = lerp(-0.95, 0.85, think); p.away = 0.92;
        p.open = lerp(0.72, 1, think); p.slant = 0.3 * work; p.brow = lerp(-0.5, 0.9, think);
        p.smile = lerp(-0.1, 0.1, think); p.mouth = lerp(0.12, 0.3, think); p.wide = lerp(0.95, 1.1, think);
        p.footA = 0.05 * Math.max(0, Math.sin(t * 13)) * work;
      },
      doubt: (p, t) => {
        // Holds on to the pencil and looks anywhere but at you.
        const peek = stay(habit(t, 3.1, 0.7, 1), 0.2), side = spotAt(t * 0.55, 2) > 0 ? 1 : -1;
        Object.assign(p, ON.quillDoubt);
        p.gx = side * 0.95; p.gy = 0.15 + 0.5 * spotAt(t * 0.7, 3); p.away = 0.95 - 0.9 * peek;
        p.lean = -0.06; p.roll = 0.05 * side + 0.02 * drift(t * 3, 4);
        p.x = 0.05 * side; p.tilt = -0.13 * side;
        p.squash = 0.07 + 0.012 * drift(t * 5, 5);
        p.shiver = 0.6;
        p.ay += 0.02 * drift(t * 4, 6); p.by += 0.03 * drift(t * 6, 7);
        p.footA = 0.045 * Math.max(0, Math.sin(t * 9)) * (side > 0 ? 1 : 0); p.footB = 0.045 * Math.max(0, Math.sin(t * 9)) * (side < 0 ? 1 : 0);
        p.brow = 0.7 + 0.25 * drift(t * 2, 8);
      },
      sad: (p, t) => {
        const sniff = habit(t, 4.2, 0.5, 1), look = stay(habit(t, 5.3, 1.5, 2), 0.3);
        Object.assign(p, ON.quillSad);
        p.gx = 0.35 * drift(t * 0.3, 3); p.gy = -0.95; p.away = 0.95 - 0.85 * look;
        p.nod = 0.34 - 0.2 * look; p.roll = 0.035 * Math.sin(t * 0.9); p.tilt = 0.12 + 0.06 * drift(t * 0.4, 4);
        p.squash = 0.1 + 0.014 * Math.sin(t * 1.4) - 0.07 * hump(sniff);
        p.rise = 0.02 * hump(sniff);
        p.open = 0.62 + 0.16 * look;
        p.au = 0.2; p.ax += 0.015 * Math.sin(t * 0.9 + 1); p.bx += 0.02 * Math.sin(t * 0.9);
      },
      happy: (p, t) => {
        // Every hop is a bit different, or it would be a machine.
        const beat = t * 2.15, n = Math.floor(beat), part = beat - n, air = clamp((part - 0.22) / 0.78, 0, 1), side = n % 2 ? 1 : -1;
        Object.assign(p, ON.quillHappy);
        p.y = hop(air) * (0.15 + 0.1 * dice(n));
        p.squash = part < 0.22 ? 0.15 * Math.sin((part / 0.22) * Math.PI) : -0.05 * hop(air);
        p.roll = 0.09 * side; p.tilt = 0.1 * side; p.turn = 0.12 * side;
        p.ay = 0.98 + 0.14 * hop(air) + 0.05 * side; p.by = 0.98 + 0.14 * hop(air) - 0.05 * side;
        p.ax = -0.66 - 0.05 * side; p.bx = 0.66 - 0.05 * side;
        p.tool = -0.24 * side - 0.12;
        p.bw = -0.5 * side;
        p.footA = hop(air) * 0.04; p.footB = hop(air) * 0.02;
      },
      asleep: (p, t) => {
        Object.assign(p, ON.quillAsleep);
        const breath = Math.sin(t * 1.15), twitch = habit(t, 9, 0.35, 1);
        p.squash = 0.17 - 0.028 * breath; p.nod = 0.44 - 0.03 * breath; p.lean = 0.12 - 0.012 * breath;
        p.footB = 0.03 * hump(twitch); p.plume = 0.8 - 0.35 * hump(twitch);
      },
    },
    acts: {
      nod: { long: 0.95, keys: { nod: [[0, 0], [0.12, -0.26], [0.27, 0.36], [0.42, -0.08], [0.56, 0.32], [0.72, 0]], squash: [[0, 0], [0.12, -0.05], [0.27, 0.1], [0.42, -0.03], [0.56, 0.08], [0.75, 0]], low: [[0, 0.1], [0.3, 0.5], [0.7, 0.4]], smile: [[0, 0.7], [0.2, 1]], brow: [[0, 0.3], [0.12, 1], [0.6, 0.6]], open: [[0, 1]], ay: [[0, 0.36], [0.27, 0.27], [0.42, 0.4], [0.56, 0.28], [0.75, 0.36]] } },
      shake: { long: 1, keys: { yaw: [[0, 0], [0.13, 0.32], [0.3, -0.6], [0.47, 0.55], [0.64, -0.38], [0.82, 0]], tilt: [[0, 0], [0.3, -0.12], [0.47, 0.12], [0.64, -0.08], [0.85, 0]], low: [[0, 0], [0.18, 0.42], [0.65, 0.42], [0.85, 0]], slant: [[0, 0], [0.2, -0.3]], open: [[0, 0.8], [0.2, 0.5], [0.65, 0.5], [0.85, 0.9]], smile: [[0, 0], [0.2, -0.6]], bx: [[0, 0.6], [0.2, 0.5], [0.4, 0.68], [0.6, 0.5], [0.8, 0.6]], by: [[0, 0.3], [0.2, 0.62], [0.7, 0.62], [0.9, 0.3]], bz: [[0, 0.2], [0.2, 0.45], [0.7, 0.45], [0.9, 0.2]] } },
      jump: { long: 1.15, keys: { squash: [[0, 0], [0.24, 0.3], [0.34, -0.2], [0.55, -0.06], [0.7, 0.34], [0.86, -0.05], [1, 0.05]], y: [[0, 0], [0.26, 0], [0.4, 0.42], [0.49, 0.5], [0.58, 0.42], [0.7, 0], [0.8, 0.07], [0.9, 0]], ay: [[0, 0.36], [0.24, 0.1], [0.42, 1.1], [0.6, 1.0], [0.76, 0.25]], by: [[0, 0.26], [0.24, 0.05], [0.42, 1.12], [0.6, 1.0], [0.76, 0.2]], ax: [[0, -0.63], [0.42, -0.72], [0.76, -0.63]], bx: [[0, 0.6], [0.42, 0.72], [0.76, 0.6]], open: [[0, 1], [0.22, 0.35], [0.32, 1.1]], brow: [[0, 0], [0.24, -0.6], [0.36, 1.4], [0.8, 0.4]], mouth: [[0, 0], [0.3, 0], [0.4, 0.9], [0.7, 0.7], [0.85, 0.1]], smile: [[0, 0.4], [0.4, 1]], lean: [[0, 0], [0.24, 0.16], [0.4, -0.12], [0.7, 0.1], [0.9, 0]], wide: [[0, 1], [0.35, 0.7], [0.8, 1]] }, at: [[0.7, 'puff']] },
      hammer: {
        // Pencil upside down, the rubber end is the hammer. The third blow goes wrong.
        long: 1.65,
        keys: {
          ax: [[0, -0.6], [0.2, -0.5], [0.33, -0.34], [0.47, -0.5], [0.6, -0.34], [0.8, -0.52], [0.93, -0.3], [1.35, -0.5]],
          ay: [[0, 0.4], [0.2, 1.02], [0.33, 0.44], [0.47, 0.98], [0.6, 0.44], [0.8, 1.14], [0.93, 0.4], [1.15, 0.74], [1.45, 0.4]],
          az: [[0, 0.25], [0.2, 0.16], [0.33, 0.52], [0.47, 0.16], [0.6, 0.52], [0.8, 0.05], [0.93, 0.54], [1.3, 0.35]],
          au: [[0, 0], [0.2, -0.75], [0.33, 1.62], [0.47, -0.6], [0.6, 1.62], [0.8, -1.05], [0.93, 1.74], [1.15, 0.9], [1.4, 0]],
          tool: [[0, 0.1], [0.18, Math.PI], [1.3, Math.PI], [1.62, TURN]],
          slide: [[0, 0.1], [0.18, -0.22], [1.25, -0.22], [1.5, 0.1]],
          lean: [[0, 0], [0.2, -0.16], [0.33, 0.24], [0.47, -0.12], [0.6, 0.24], [0.8, -0.22], [0.93, 0.32], [1.1, -0.1], [1.3, 0]],
          squash: [[0, 0], [0.2, -0.09], [0.33, 0.15], [0.47, -0.06], [0.6, 0.15], [0.8, -0.12], [0.93, 0.22], [1.12, -0.06], [1.3, 0]],
          nod: [[0, 0], [0.2, -0.18], [0.33, 0.18], [0.47, -0.14], [0.6, 0.18], [0.8, -0.22], [0.93, 0.2], [1.15, -0.1]],
          slant: [[0, 0.5], [0.95, 0.6], [1.05, -0.5]], open: [[0, 0.8], [0.9, 0.7], [0.96, 0.05], [1.14, 0.05], [1.24, 1.05]], smile: [[0, 0.2], [0.9, 0.3], [1, -0.9], [1.4, 0.2]], brow: [[0, -0.6], [0.9, -0.6], [1.1, 1]], mouth: [[0, 0], [0.94, 0], [1.02, 0.8], [1.3, 0]],
          bx: [[0, 0.6], [1, 0.6], [1.12, 0.3], [1.45, 0.5]], by: [[0, 0.3], [0.33, 0.2], [0.47, 0.4], [0.6, 0.2], [0.8, 0.5], [1.1, 0.7], [1.45, 0.4]], bz: [[0, 0.2], [1, 0.2], [1.12, 0.52], [1.45, 0.2]],
          footA: [[0, 0], [0.93, 0.04], [1.06, 0.16], [1.2, 0], [1.3, 0.06], [1.4, 0]],
        },
        at: [[0.35, 'spark'], [0.62, 'spark'], [0.95, 'star']],
      },
      salute: {
        // So keen that the pencil hits its own head.
        long: 1.45,
        keys: {
          squash: [[0, 0.02], [0.14, 0.12], [0.3, -0.1], [0.42, 0.13], [0.58, -0.05], [1.2, -0.05]], lean: [[0, 0], [0.14, 0.08], [0.3, -0.1], [1.2, -0.08]],
          ax: [[0, -0.6], [0.14, -0.68], [0.36, -0.42], [1.1, -0.44], [1.3, -0.63]], ay: [[0, 0.36], [0.14, 0.18], [0.36, 1.2], [1.1, 1.19], [1.3, 0.36]], az: [[0, 0.2], [0.36, 0.33], [1.1, 0.34], [1.3, 0.2]],
          tool: [[0, 0.1], [0.14, 0.4], [0.38, -1.25], [0.5, -0.8], [1.1, -0.85], [1.35, 0.05]], slide: [[0, 0], [0.3, 0.12], [1.1, 0.12], [1.3, 0]], aw: [[0, 0.1], [0.36, -0.2], [1.1, -0.2], [1.3, 0.1]],
          roll: [[0, 0], [0.36, 0], [0.46, 0.13], [0.7, 0]], tilt: [[0, 0], [0.36, 0], [0.45, 0.24], [0.68, 0], [1.1, 0]], nod: [[0, 0.1], [0.3, -0.14], [0.45, 0.02], [0.7, -0.14], [1.1, -0.1]],
          open: [[0, 1], [0.36, 1], [0.42, 0.05], [0.6, 0.05], [0.7, 1.05]], wide: [[0, 1], [0.6, 0.8], [0.9, 1.05]], brow: [[0, 0.3], [0.45, -0.3], [0.7, 1]], smile: [[0, 0.6], [0.44, -0.6], [0.7, 1]],
          bx: [[0, 0.6], [0.3, 0.52], [1.2, 0.52]], by: [[0, 0.26], [0.3, 0.12], [1.2, 0.12]], bz: [[0, 0.2], [0.3, 0.08]],
        },
        at: [[0.41, 'star']],
      },
      hide: {
        // Behind the pencil. Nobody can see it there. Then one look around the edge.
        long: 1.8,
        keys: {
          squash: [[0, 0], [0.12, -0.08], [0.3, 0.2], [1.5, 0.18], [1.7, 0]], nod: [[0, 0], [0.12, -0.12], [0.3, 0.12], [1.5, 0.1], [1.7, 0]], lean: [[0, 0], [0.12, -0.1], [0.3, 0.04], [1.5, 0.03]],
          ax: [[0, -0.6], [0.28, -0.09], [0.98, -0.09], [1.12, -0.34], [1.32, -0.34], [1.44, -0.09], [1.62, -0.6]], ay: [[0, 0.36], [0.26, 0.5], [1.44, 0.5], [1.62, 0.36]], az: [[0, 0.2], [0.24, 0.66], [1.46, 0.66], [1.64, 0.2]],
          bx: [[0, 0.6], [0.28, 0.07], [0.98, 0.07], [1.12, -0.17], [1.32, -0.17], [1.44, 0.07], [1.62, 0.6]], by: [[0, 0.26], [0.26, 0.68], [1.44, 0.68], [1.62, 0.26]], bz: [[0, 0.2], [0.24, 0.7], [1.46, 0.7], [1.64, 0.2]],
          tool: [[0, 0.1], [0.28, 0], [0.98, 0], [1.12, 0.14], [1.32, 0.14], [1.44, 0]], slide: [[0, 0.1], [0.28, 0.22], [1.44, 0.22], [1.65, 0.14]], shiver: [[0, 0], [0.3, 1.4], [0.95, 1.4], [1.1, 0.3], [1.35, 1.4], [1.6, 0]],
          yaw: [[0, 0], [0.3, 0], [0.98, 0], [1.12, 0.14], [1.32, 0.14], [1.44, 0]], tilt: [[0, 0], [0.98, 0], [1.12, 0.12], [1.32, 0.12], [1.44, 0]],
          open: [[0, 1.1], [0.2, 0.05], [0.98, 0.05], [1.08, 1.05], [1.32, 1.05], [1.4, 0.05], [1.55, 1]], brow: [[0, 1], [0.3, 0.7]], smile: [[0, 0], [0.2, -0.7]], wobble: [[0, 0], [0.3, 1], [1.4, 1]], plume: [[0, 0], [0.2, 0.9], [1.0, 0.9], [1.1, -0.2], [1.35, -0.2], [1.45, 0.9], [1.65, 0]], sweat: [[0, 0], [0.4, 1], [1.5, 1]],
        },
      },
      cheer: {
        // "FIXED!"
        long: 1.6,
        keys: {
          squash: [[0, 0], [0.18, 0.26], [0.28, -0.18], [0.52, 0.28], [0.62, -0.16], [0.88, 0.3], [1.05, -0.06], [1.25, 0]], y: [[0, 0], [0.2, 0], [0.36, 0.3], [0.52, 0], [0.7, 0.42], [0.88, 0], [0.98, 0.06], [1.08, 0]],
          ax: [[0, -0.6], [0.18, -0.52], [0.34, -0.7], [1.3, -0.68], [1.5, -0.63]], ay: [[0, 0.36], [0.18, 0.1], [0.34, 1.16], [0.52, 1.02], [0.7, 1.22], [0.88, 1.0], [1.3, 1.1], [1.5, 0.4]], bx: [[0, 0.6], [0.18, 0.5], [0.34, 0.7], [1.3, 0.68], [1.5, 0.6]], by: [[0, 0.26], [0.18, 0.05], [0.34, 1.12], [0.52, 1.0], [0.7, 1.2], [0.88, 1.0], [1.3, 1.08], [1.5, 0.3]],
          tool: [[0, 0], [0.18, -0.4], [0.9, TURN], [1.6, TURN]], low: [[0, 0.1], [0.28, 0.62], [1.4, 0.6]], open: [[0, 1]], smile: [[0, 0.5], [0.2, 1]], mouth: [[0, 0], [0.24, 1], [1.2, 0.9], [1.45, 0.2]], brow: [[0, 0], [0.18, -0.4], [0.3, 1.2]], blush: [[0, 0.2], [0.4, 1]], roll: [[0, 0], [0.36, 0.12], [0.7, -0.12], [1, 0]], turn: [[0, 0], [0.36, 0.2], [0.7, -0.2], [1, 0]],
        },
        at: [[0.3, 'papers'], [0.55, 'puff'], [0.62, 'papers'], [0.68, 'papers'], [0.9, 'puff']],
      },
      sigh: {
        long: 1.8,
        keys: {
          squash: [[0, 0], [0.45, -0.13], [0.6, -0.12], [1.1, 0.17], [1.5, 0.13], [1.75, 0]], nod: [[0, 0], [0.45, -0.22], [0.6, -0.2], [1.1, 0.36], [1.5, 0.32], [1.75, 0]], lean: [[0, 0], [0.45, -0.08], [1.1, 0.13], [1.5, 0.1]],
          ay: [[0, 0.36], [0.45, 0.5], [1.05, 0.14], [1.6, 0.3]], by: [[0, 0.26], [0.45, 0.42], [1.05, 0.02], [1.6, 0.2]], tool: [[0, 0.1], [0.5, 0], [1.1, 0.6], [1.7, 0.1]],
          open: [[0, 0.9], [0.45, 0.5], [0.6, 0.35], [1.1, 0.45], [1.6, 0.8]], slant: [[0, -0.2], [0.6, -0.7]], brow: [[0, 0.2], [0.45, 0.9], [1.1, -0.1]], smile: [[0, 0], [0.5, -0.3], [1.1, -0.6]], mouth: [[0, 0], [0.4, 0.05], [0.62, 0.42], [1.05, 0.25], [1.3, 0]], plume: [[0, 0], [0.45, -0.3], [1.1, 0.95], [1.6, 0.3]],
        },
        at: [[0.7, 'puff']],
      },
    },
    move: (n, { dt, time, eyes, springs, pull }) => {
      const wide = 1 + n.squash * 0.55, shake = n.shiver * 0.012 * Math.sin(time * 61);
      q.root.position.set(n.x + shake, 0, n.z);
      q.root.rotation.y = n.turn;
      q.body.position.y = 0.12 + Math.max(0, n.y) + Math.max(0, -n.squash) * 0.02;
      q.body.rotation.set(n.lean * 0.55, n.yaw * 0.25, n.roll * 0.6);
      q.body.scale.set(wide, 1 - n.squash, wide);
      q.head.position.y = 0.6 + n.rise;
      q.head.rotation.set(n.nod * 0.72 + n.lean * 0.45, n.yaw * 0.75, n.tilt * 0.8 + n.roll * 0.4);
      q.footA.position.set(-0.2, n.footA + Math.max(0, n.y) * 0.86, 0.05);
      q.footB.position.set(0.2, n.footB + Math.max(0, n.y) * 0.86, 0.05);
      q.footA.rotation.set(Math.max(0, n.y) * 1.3 - n.footA * 5, -0.22, 0);
      q.footB.rotation.set(Math.max(0, n.y) * 1.1 - n.footB * 5, 0.22, 0);
      q.handA.position.set(n.ax + shake * 2, n.ay, n.az);
      q.handB.position.set(n.bx - shake * 2, n.by, n.bz);
      q.handA.rotation.set(n.au, 0, n.aw);
      q.handB.rotation.set(n.bu, 0, n.bw);
      hose(q.armA, shoulder[0], q.handA.position, out[0], 0.62, 0.66);
      hose(q.armB, shoulder[1], q.handB.position, out[1], 0.62, 0.66);
      q.pencil.rotation.set(0, 0.25, n.tool);
      q.pencil.position.set(-Math.sin(n.tool) * n.slide, Math.cos(n.tool) * n.slide, 0.045);
      q.pad.scale.setScalar(Math.max(0.001, n.pad));
      // The feather bends from below: every piece follows the piece under it.
      const back = clamp(-springs.nod.speed * 0.05 - springs.y.speed * 0.05 + springs.squash.speed * 0.05 - pull.z * 0.12, -0.5, 0.5), side = clamp(-springs.tilt.speed * 0.05 - springs.roll.speed * 0.05 + springs.yaw.speed * 0.05 + pull.x * 0.12, -0.5, 0.5);
      q.plume.forEach((bone, i) => {
        const [x, z] = wave[i];
        x.to = i ? wave[i - 1][0].value : back - 0.13 - n.plume * 0.24 + 0.03 * drift(time * 1.1, 1);
        z.to = i ? wave[i - 1][1].value : side - 0.03 - n.plume * 0.16 + 0.03 * drift(time * 0.9, 2);
        x.step(dt); z.step(dt);
        bone.rotation.set(x.value, 0, z.value);
      });
      runDrop(q.drop, n.sweat, time, 0.43, 0.6, 0.2, 0.34);
      q.face.gaze.value.set(eyes.x, eyes.y);
    },
    head: (out) => q.head.localToWorld(out.set(0, 0.735, 0.02)),
    spot: (trick, out) => (trick === 'spark' ? q.pencil.localToWorld(out.set(0, -0.62, 0)) : trick === 'star' ? q.head.localToWorld(out.set(-0.25, 0.8, 0.2)) : trick === 'puff' ? q.root.localToWorld(out.set(0, 0.06, 0.1)) : q.body.localToWorld(out.set(0.1, 0.95, 0.4))),
  };
};
/** Parts of a mood that stand still. */
const ON = {
  quillSure: { ax: -0.67, ay: 0.36, az: 0.22, aw: 0.06, slide: 0.14, bx: 0.53, by: 0.36, bz: 0.2, bw: 1.2, smile: 0.85, slant: 0.14, low: 0.12, plume: -0.15, wide: 1, blush: 0.25 },
  quillBusy: { bx: 0.18, by: 0.36, bz: 0.62, bu: -0.55, bw: 0.12, pad: 1, plume: 0.1 },
  quillDoubt: { ax: -0.2, ay: 0.5, az: 0.6, aw: 0.05, tool: 0.32, slide: 0.1, bx: 0.19, by: 0.6, bz: 0.62, bw: 0.4, open: 1.02, slant: -0.42, wide: 0.7, smile: -0.35, wobble: 1, sweat: 1, arch: -0.42, plume: 0.45 },
  quillSad: { ax: -0.6, ay: 0.12, az: 0.24, bx: 0.52, by: 0, bz: 0.16, tool: 1.85, slide: -0.1, lean: 0.17, slant: -0.75, smile: -0.95, brow: 0.35, arch: -0.6, wide: 1.12, plume: 1 },
  quillHappy: { az: 0.2, bz: 0.2, open: 1, low: 0.66, smile: 1, mouth: 0.75, brow: 0.9, blush: 1, plume: -0.3, wide: 1.1 },
  quillAsleep: { ax: -0.6, ay: 0.02, az: 0.26, bx: 0.55, by: 0, bz: 0.24, tool: 1.42, slide: 0.05, open: 0, glow: 0, smile: 0, away: 1, gy: -0.6, roll: 0.05, tilt: 0.14 },

  ledgerSure: { ax: -0.38, ay: -0.1, az: 0.05, bx: 0.38, by: -0.1, bz: 0.05, nod: -0.1, open: 0.8, slant: 0.1, brow: 0, arch: 0.1, paper: 0.42, wide: 0.95 },
  ledgerBusy: { ax: -0.06, ay: 0.32, az: 0.46, au: 1.1, nod: 0.16, lean: 0.05, grab: 1, crank: 9, type: 1, gx: 0.1, gy: -0.95, away: 0.9, open: 0.7, slant: 0.35, brow: -0.7, arch: 0.35, wide: 0.9 },
  ledgerDoubt: { ax: -0.07, ay: 0.7, az: 0.36, au: -0.2, bx: 0.25, by: 0.32, bz: 0.32, bw: 0.5, open: 0.95, slant: -0.35, arch: -0.3, wide: 0.7, sweat: 1, paper: 0.22, crank: -0.7, slip: 0.25, lean: -0.05 },
  ledgerSad: { ax: -0.34, ay: -0.16, az: 0.14, bx: 0.34, by: -0.16, bz: 0.14, nod: 0.4, lean: 0.12, rise: -0.05, slip: 1.05, open: 0.52, slant: -0.6, brow: -0.1, arch: -0.55, paper: 1, wide: 1.05 },
  ledgerHappy: { open: 1, low: 0.42, brow: 1.1, arch: -0.1, crank: 5, wide: 1.1, slip: -0.15 },
  ledgerAsleep: { ax: -0.35, ay: -0.17, az: 0.1, bx: 0.35, by: -0.17, bz: 0.1, open: 0, glow: 0, paper: 0.7, rise: -0.07, slip: 0.7, brow: -0.7, away: 1, gy: -0.6 },

  scoutSure: { fan: 1, earA: 0.12, earB: 0.12, open: 0.92, wide: 0.62 },
  scoutBusy: { fan: 1.5, open: 0.94, low: 0.1, wide: 0.35, lean: 0.12, away: 0.85 },
  scoutDoubt: { fan: 0.9, y: -0.12, earA: 0.42, earB: -0.4, open: 0.66, slant: 0.24, wide: 0.22, sweat: 1, away: 0.9, tilt: 0.16 },
  scoutSad: { fan: 0.55, y: -0.44, earA: -0.72, earB: -0.72, open: 0.5, slant: -0.12, wide: 0.8, lean: 0.24, away: 0.9, gy: -0.8 },
  scoutHappy: { fan: 1.4, open: 1, low: 0.42, wide: 0.9, reach: 0.9, az: 0.12, bz: 0.12 },
  scoutAsleep: { fan: 0, glow: 0, open: 0, y: -1.215, earA: -0.55, earB: -0.42, lean: 0.12, away: 1 },
} satisfies Record<string, Partial<Pose>>;

// ---------------------------------------------------------------- Ledger

const ledger = (kit: Kit): Puppet => {
  const l = makeLedger(kit.glow);
  const outA = new Vector3(-0.75, -0.25, -0.75), outB = new Vector3(0.75, -0.25, -0.75), knee = new Vector3(0, 0, 1);
  const hand = new Vector3(), hip = new Vector3(), ankle = new Vector3(), mouth = new Vector3();
  const strand = new Strand(TILL_BONES);
  const horn = strand.at.map(() => new Vector3());
  let turned = 0, tick = 0, rolled = 0, was = 0;
  const legs = [[l.legA.slice(0, -1), l.legA[6], l.footA, -1], [l.legB.slice(0, -1), l.legB[6], l.footB, 1]] as const;
  return {
    mesh: l.mesh, face: l.face, middle: l.body, touch: touchShape(0.42, 1.75), busy: 'tear', busyEvery: 3.4,
    rest: { ax: -0.38, ay: -0.1, az: 0.05, bx: 0.38, by: -0.1, bz: 0.05, open: 1, wide: 1, glow: 1, paper: 0.4 },
    moods: {
      sure: (p, t) => {
        // Stands like a ruler. Pushes the spectacles up, whether they need it or not.
        const fix = habit(t, 6.4, 1.1, 1), up = stay(fix, 0.3), heels = hump(habit(t, 4.3, 0.55, 2));
        Object.assign(p, ON.ledgerSure);
        p.bx = lerp(p.bx, 0.05, up); p.by = lerp(p.by, 0.86, up); p.bz = lerp(p.bz, 0.38, up);
        p.slip = fix > 0.35 && fix < 0.75 ? -0.35 : 0.05;
        p.nod += -0.08 * up + 0.012 * drift(t * 0.8, 3); p.y = 0.03 * heels; p.squash = 0.012 * Math.sin(t * 1.7);
        p.lean = -0.035 - 0.03 * heels; p.roll = 0.012 * drift(t * 0.4, 4);
        p.brow = 0.25 + 0.7 * up; p.paper = 0.42 + 0.02 * drift(t, 5);
      },
      busy: (p, t) => {
        const read = stay(habit(t, 4.4, 1.2, 1), 0.2);
        Object.assign(p, ON.ledgerBusy);
        const tap = Math.sin(t * 19) * (0.6 + 0.4 * drift(t * 3, 2));
        p.ax = -0.02 + 0.14 * spotAt(t * 3.1, 3); p.ay = 0.36 + 0.05 * spotAt(t * 2.7, 4) + 0.045 * tap; p.az = 0.42 - 0.035 * tap;
        p.crank = lerp(9, 3.5, read) + 2 * drift(t * 1.3, 5);
        p.nod = lerp(0.14, 0.26, read) + 0.035 * Math.sin(turned); p.roll = 0.03 * Math.cos(turned); p.squash = 0.035 + 0.02 * Math.sin(turned + 1);
        p.tilt = 0.03 * drift(t * 1.6, 6);
        p.paper = 0.32 + 0.68 * ((t * 0.294) % 1);
        p.gx = 0.35 * Math.sin(t * 5.2);
        p.brow = -0.6 + 0.5 * read; p.mouth = 0.35;
      },
      doubt: (p, t) => {
        // Counts again. It still does not add up.
        const peek = stay(habit(t, 3.4, 0.6, 1), 0.2), side = spotAt(t * 0.5, 2) > 0 ? 1 : -1;
        Object.assign(p, ON.ledgerDoubt);
        p.gx = side * 0.95; p.gy = 0.3 + 0.4 * spotAt(t * 0.8, 3); p.away = 0.95 - 0.9 * peek;
        p.tilt = -0.12 * side; p.roll = 0.025 * side; p.nod = 0.02 * drift(t * 2, 4);
        p.ay += 0.018 * Math.sin(t * 11) * (drift(t, 5) > 0 ? 1 : 0.2); p.brow = 0.55 + 0.25 * drift(t * 1.4, 6);
        p.paper = 0.2 + 0.1 * Math.abs(drift(t * 5, 7)); p.mouth = 0.2; p.shiver = 0.35;
        p.footB = 0.05 * Math.max(0, Math.sin(t * 8.5)); p.crank = -1 * Math.max(0, drift(t * 1.7, 8)); p.squash = 0.03;
      },
      sad: (p, t) => {
        const look = stay(habit(t, 5.7, 1.5, 1), 0.3);
        Object.assign(p, ON.ledgerSad);
        p.gx = 0.3 * drift(t * 0.3, 2); p.gy = -0.9; p.away = 0.95 - 0.8 * look; p.nod = 0.42 - 0.2 * look;
        p.tilt = 0.09 * drift(t * 0.35, 3) - 0.06; p.squash = 0.12 + 0.014 * Math.sin(t * 1.3); p.roll = 0.02 * Math.sin(t * 0.8);
        p.paper = 0.94 + 0.05 * drift(t * 0.7, 4);
      },
      happy: (p, t) => {
        // Joy, but in order: two claps, one blow on the paper horn.
        const beat = t * 2.6, part = beat % 1, air = clamp((part - 0.2) / 0.8, 0, 1), blow = stay((t * 0.65) % 1, 0.25), clap = Math.sin(t * 16.3) * 0.5 + 0.5;
        Object.assign(p, ON.ledgerHappy);
        p.y = 0.075 * hop(air); p.squash = part < 0.2 ? 0.1 * Math.sin((part / 0.2) * Math.PI) : -0.01;
        p.nod = -0.16 * blow; p.lean = -0.05 * blow; p.tilt = 0.07 * (Math.floor(beat) % 2 ? 1 : -1);
        p.ax = -0.05 - 0.13 * clap; p.bx = 0.05 + 0.13 * clap; p.ay = p.by = 0.62; p.az = p.bz = 0.44; p.aw = -0.3; p.bw = 0.3;
        p.blow = blow; p.paper = 0.75; p.mouth = 0.5 * blow;
      },
      asleep: (p, t) => {
        Object.assign(p, ON.ledgerAsleep);
        const breath = Math.sin(t * 0.95 + 1), slipped = habit(t, 8, 0.8, 1);
        p.nod = 0.5 - 0.035 * breath - 0.25 * hump(slipped); p.squash = 0.14 - 0.018 * breath; p.lean = 0.09; p.tilt = -0.12; p.roll = -0.03;
      },
    },
    acts: {
      // Once, and correct.
      nod: { long: 0.8, keys: { nod: [[0, -0.05], [0.16, -0.24], [0.3, 0.42], [0.46, 0.38], [0.62, -0.1]], rise: [[0, 0], [0.16, 0.05], [0.3, -0.03], [0.6, 0]], y: [[0, 0], [0.18, 0.03], [0.28, 0]], open: [[0, 0.9], [0.28, 0.25], [0.46, 0.3], [0.6, 0.9]], brow: [[0, 0.1], [0.16, 0.9], [0.3, -0.3], [0.6, 0.1]], squash: [[0, 0], [0.16, -0.03], [0.3, 0.09], [0.5, 0]] } },
      shake: {
        // The finger says it too.
        long: 1.25,
        keys: { point: [[0, 0], [0.12, 0], [0.22, 1], [1.02, 1], [1.12, 0]], yaw: [[0, 0], [0.14, 0.3], [0.32, -0.42], [0.5, 0.4], [0.68, -0.34], [0.86, 0.2], [1.05, 0]], bx: [[0, 0.36], [0.2, 0.3], [0.32, 0.2], [0.5, 0.36], [0.68, 0.2], [0.86, 0.36], [1, 0.28]], by: [[0, 0], [0.2, 0.62], [1, 0.62], [1.2, 0]], bz: [[0, 0.05], [0.2, 0.42], [1, 0.42], [1.2, 0.05]], bw: [[0, 0], [0.2, 0], [0.32, 0.6], [0.5, -0.45], [0.68, 0.6], [0.86, -0.45], [1.05, 0]], slant: [[0, 0.3], [0.2, 0.6]], arch: [[0, 0.2], [0.2, 0.6]], brow: [[0, 0], [0.2, -0.7]], open: [[0, 0.8], [0.2, 0.68]], lean: [[0, 0], [0.2, 0.07], [1, 0.05]] },
      },
      jump: {
        // Fright: everything that is loose flies up.
        long: 1.05,
        keys: { squash: [[0, 0], [0.1, 0.12], [0.2, -0.1], [0.46, 0.34], [0.66, 0]], y: [[0, 0], [0.1, 0], [0.25, 0.3], [0.32, 0.31], [0.46, 0], [0.56, 0.04], [0.64, 0]], slip: [[0, 0], [0.16, 0], [0.34, -1.9], [0.5, -1.2], [0.64, 1.1], [0.95, 0]], rise: [[0, 0], [0.12, -0.05], [0.26, 0.13], [0.48, -0.06], [0.7, 0]], ay: [[0, -0.1], [0.24, 0.5], [0.46, 0.35], [0.75, -0.1]], by: [[0, -0.1], [0.24, 0.5], [0.46, 0.35], [0.75, -0.1]], ax: [[0, -0.38], [0.24, -0.62], [0.75, -0.38]], bx: [[0, 0.38], [0.24, 0.62], [0.75, 0.38]], open: [[0, 1.1]], wide: [[0, 1], [0.15, 0.55], [0.7, 0.6], [0.95, 1]], brow: [[0, 0.4], [0.16, 1.9], [0.6, 1.5], [0.9, 0.4]], blow: [[0, 0], [0.12, 0], [0.24, 0.9], [0.5, 0.6], [0.7, 0]], type: [[0, 0], [0.16, 2.4], [0.5, 0.4]], mouth: [[0, 0], [0.16, 1], [0.6, 0.4]] },
        at: [[0.46, 'puff']],
      },
      hammer: {
        // Both fists on the keys, then the big pull: CLACK.
        long: 1.55,
        keys: {
          ax: [[0, -0.3], [0.8, -0.1], [1.2, -0.3]], ay: [[0, 0.1], [0.14, 0.72], [0.26, 0.36], [0.4, 0.7], [0.52, 0.36], [0.7, 0.4], [1.2, 0]], az: [[0, 0.1], [0.14, 0.34], [0.26, 0.42], [0.7, 0.42], [1.2, 0.1]], au: [[0, 0], [0.14, 0.4], [0.26, 1.2], [0.4, 0.4], [0.52, 1.2]],
          bx: [[0, 0.3], [0.14, 0.1], [0.55, 0.1], [0.7, 0.4]], by: [[0, 0.1], [0.14, 0.4], [0.27, 0.72], [0.39, 0.36], [0.5, 0.6], [0.7, 0.4]], bz: [[0, 0.1], [0.14, 0.42], [0.27, 0.34], [0.39, 0.42], [0.6, 0.2]],
          grab: [[0, 0], [0.55, 0], [0.68, 1], [1.3, 1], [1.45, 0]], pull: [[0, 0], [0.6, 0], [0.82, -0.7], [0.98, 2.5], [1.2, 2.5], [1.45, 0]],
          lean: [[0, 0], [0.14, -0.06], [0.26, 0.12], [0.6, 0.06], [0.82, -0.12], [0.98, 0.2], [1.3, 0]], squash: [[0, 0], [0.26, 0.1], [0.4, 0], [0.52, 0.1], [0.82, -0.05], [0.98, 0.24], [1.2, 0.04]], nod: [[0, 0.1], [0.26, 0.2], [0.82, -0.16], [0.98, 0.34], [1.2, 0]], type: [[0, 0], [0.24, 1.6], [0.6, 0.6], [0.94, 0], [1, 3], [1.3, 0]],
          paper: [[0, 0.3], [0.94, 0.22], [1.08, 0.95], [1.5, 0.8]], slant: [[0, 0.5]], arch: [[0, 0.6]], brow: [[0, -0.6], [0.82, 0.2], [0.98, -0.9], [1.3, 0.4]], open: [[0, 0.75], [0.96, 0.1], [1.1, 0.1], [1.22, 0.95]], slip: [[0, 0], [0.98, 0], [1.06, 0.9], [1.4, 0.2]], gx: [[0, 0]],
        } as Show['keys'],
        at: [[0.27, 'spark'], [0.52, 'spark'], [0.98, 'spark'], [1.0, 'star']],
      },
      salute: { long: 1.2, keys: { squash: [[0, 0], [0.12, 0.07], [0.24, -0.05], [0.95, -0.04]], y: [[0, 0], [0.14, 0.03], [0.24, 0]], bx: [[0, 0.38], [0.24, 0.28], [0.9, 0.28], [1.05, 0.38]], by: [[0, -0.1], [0.24, 0.99], [0.9, 0.97], [1.05, -0.1]], bz: [[0, 0.05], [0.14, 0.3], [0.24, 0.26], [0.9, 0.26], [1.05, 0.05]], bw: [[0, 0], [0.24, 0.9], [0.9, 0.9], [1.05, 0]], ax: [[0, -0.38], [0.2, -0.32]], ay: [[0, -0.1], [0.2, -0.17]], nod: [[0, 0], [0.24, -0.16], [0.9, -0.13]], lean: [[0, 0], [0.24, -0.07], [0.9, -0.06]], open: [[0, 0.9], [0.24, 0.8]], brow: [[0, 0], [0.24, 0.6]], arch: [[0, 0.3]], slant: [[0, 0.3]], paper: [[0, 0.4], [0.24, 0.3]] } },
      hide: {
        // Pulls its head in like a turtle and swallows the paper.
        long: 1.65,
        keys: { rise: [[0, 0], [0.12, 0.05], [0.28, -0.15], [0.95, -0.15], [1.08, -0.06], [1.3, -0.15], [1.5, 0]], squash: [[0, 0], [0.12, -0.04], [0.3, 0.34], [1.35, 0.32], [1.55, 0]], paper: [[0, 0.4], [0.25, 0.02], [1.35, 0.02], [1.6, 0.4]], ax: [[0, -0.36], [0.28, -0.13], [1.35, -0.13], [1.5, -0.36]], ay: [[0, 0], [0.26, 0.8], [1.35, 0.8], [1.5, 0]], az: [[0, 0.1], [0.28, 0.4], [1.35, 0.4], [1.5, 0.1]], bx: [[0, 0.36], [0.28, 0.13], [0.94, 0.13], [1.06, 0.3], [1.3, 0.14], [1.5, 0.36]], by: [[0, 0], [0.26, 0.8], [0.94, 0.8], [1.06, 0.6], [1.3, 0.78], [1.5, 0]], bz: [[0, 0.1], [0.28, 0.4], [1.35, 0.4], [1.5, 0.1]], open: [[0, 1.1], [0.22, 0], [0.96, 0], [1.05, 1], [1.24, 1], [1.32, 0], [1.46, 0.9]], shiver: [[0, 0], [0.3, 1.3], [0.9, 1.3], [1.05, 0.4], [1.3, 1.2], [1.5, 0]], brow: [[0, 1.2], [0.3, 0]], lean: [[0, 0], [0.3, 0.05], [1.4, 0.05]], nod: [[0, 0], [0.3, 0.16], [1.4, 0.1]] },
      },
      cheer: { long: 1.6, keys: { squash: [[0, 0], [0.18, 0.2], [0.3, -0.07], [0.62, 0.18], [0.74, -0.05], [1.05, 0.16], [1.2, 0]], y: [[0, 0], [0.2, 0], [0.4, 0.17], [0.6, 0], [0.82, 0.17], [1.02, 0], [1.1, 0.03], [1.18, 0]], blow: [[0, 0], [0.16, 0], [0.34, 1], [0.55, 0.25], [0.78, 1], [1.25, 1], [1.45, 0]], paper: [[0, 0.6], [0.3, 0.9]], ax: [[0, -0.36], [0.18, -0.34], [0.36, -0.5], [1.3, -0.5], [1.5, -0.38]], ay: [[0, 0], [0.18, -0.1], [0.36, 0.94], [1.3, 0.9], [1.5, -0.1]], bx: [[0, 0.36], [0.18, 0.34], [0.36, 0.5], [1.3, 0.5], [1.5, 0.38]], by: [[0, 0], [0.18, -0.1], [0.36, 0.94], [1.3, 0.9], [1.5, -0.1]], az: [[0, 0.1]], bz: [[0, 0.1]], crank: [[0, 0], [0.2, 16], [1.2, 14], [1.5, 0]], nod: [[0, 0], [0.18, 0.1], [0.36, -0.22], [1.3, -0.18]], low: [[0, 0], [0.3, 0.45]], brow: [[0, 0], [0.3, 1.5]], open: [[0, 1]], mouth: [[0, 0], [0.3, 0.7], [1.3, 0.6]], tilt: [[0, 0], [0.4, 0.12], [0.82, -0.12], [1.2, 0]], type: [[0, 0], [0.3, 1.6], [1.3, 1.4]] }, at: [[0.34, 'star'], [0.62, 'puff'], [0.8, 'star'], [1.04, 'puff']] },
      sigh: { long: 1.8, keys: { squash: [[0, 0], [0.4, -0.05], [0.55, -0.05], [1.05, 0.22], [1.5, 0.2], [1.75, 0]], rise: [[0, 0], [0.4, 0.06], [1.05, -0.08], [1.5, -0.06]], nod: [[0, 0], [0.4, -0.18], [0.55, -0.16], [1.05, 0.36], [1.5, 0.34]], yaw: [[0, 0], [1.0, 0], [1.2, 0.16], [1.4, -0.16], [1.6, 0]], paper: [[0, 0.3], [0.5, 0.22], [1.2, 1], [1.7, 0.7]], open: [[0, 0.8], [0.4, 0.55], [0.6, 0.12], [1.1, 0.4], [1.6, 0.7]], slip: [[0, 0], [0.9, 0.2], [1.1, 1], [1.6, 0.5]], brow: [[0, 0], [0.4, 0.9], [1.05, -0.2]], arch: [[0, 0], [0.6, -0.5]], slant: [[0, 0], [0.6, -0.5]], ay: [[0, -0.1], [0.4, 0], [1.05, -0.2]], by: [[0, -0.1], [0.4, 0], [1.05, -0.2]], lean: [[0, 0], [0.4, -0.06], [1.05, 0.1]] }, at: [[0.7, 'puff']] },
    },
    move: (n, { dt, time, eyes, voice }) => {
      const shake = n.shiver * 0.01 * Math.sin(time * 57), up = Math.max(0, n.y);
      l.root.position.set(n.x + shake, 0, n.z);
      l.root.rotation.y = n.turn + n.yaw * 0.2;
      // Stiff: it does not squash like rubber, it goes down in its knees.
      l.body.position.set(0, 0.47 + up - n.squash * 0.42, -Math.abs(n.squash) * 0.06);
      l.body.rotation.set(n.lean, 0, n.roll);
      const thin = 1 + n.squash * 0.12;
      l.body.scale.set(thin, 1 - n.squash * 0.2, thin);
      l.head.position.y = 0.6 + n.rise;
      l.head.rotation.set(n.nod, n.yaw * 0.8, n.tilt);
      l.neck.forEach((bone, i) => bone.position.set(0, 0.62 - (i / 2) * 0.12 + n.rise * (1 - i / 2), -0.03));

      turned += n.crank * dt;
      const angle = turned % TURN + n.pull;
      l.crank.rotation.x = angle;
      tick += dt * 17;
      l.keys.forEach((bone, i) => {
        const down = clamp((Math.sin(tick * (1 + i * 0.13) + i * 2.1) - 0.1) * n.type, -0.6, 1) * 0.03;
        bone.position.set(0, -down * 0.34, -down * 0.94);
      });
      l.jaw.position.y = 0.068 - n.mouth * 0.05;
      l.jaw.rotation.x = n.mouth * 0.25;
      l.specs.position.set(0, 0.332 - n.slip * 0.075, 0.262 + Math.abs(n.slip) * 0.022);
      l.specs.rotation.set(n.slip * 0.22, 0, n.slip * 0.05);
      const browY = 0.49 + n.brow * 0.034;
      l.browA.position.y = browY + Math.max(0, n.sweat) * 0.03;
      l.browB.position.y = browY - Math.max(0, n.sweat) * 0.012;
      l.browA.rotation.z = -n.arch * 0.75;
      l.browB.rotation.z = n.arch * 0.75;
      runDrop(l.drop, n.sweat, time, 0.315, 0.47, 0.16, 0.36);

      hand.set(n.ax, n.ay, n.az);
      l.armA.hand.rotation.set(n.au, 0, n.aw);
      elbow(l.armA, hand, outA, 0.3);
      hand.set(n.bx, n.by, n.bz);
      if (n.grab > 0.01) hand.lerp(D.set(0.425, 0.27 + Math.cos(angle) * 0.215, -0.03 + Math.sin(angle) * 0.215), Math.min(1, n.grab));
      l.armB.hand.rotation.set(n.bu, 0, n.bw);
      l.armA.finger.scale.setScalar(0.001);
      l.armB.finger.scale.set(Math.max(0.001, Math.min(1, n.point * 2)), Math.max(0.001, n.point), Math.max(0.001, Math.min(1, n.point * 2)));
      elbow(l.armB, hand, outB, 0.3);

      l.body.updateMatrix();
      for (const [leg, end, foot, side] of legs) {
        const lift = side < 0 ? n.footA : n.footB;
        foot.position.set(side * 0.13, up * 0.94 + lift * 0.4, 0.02);
        foot.rotation.set(up * 1.5 - lift * 4, side * 0.3, 0);
        hip.set(side * 0.13, 0.04, 0).applyMatrix4(l.body.matrix);
        ankle.set(side * 0.13, foot.position.y + 0.15, 0);
        hose(leg, hip, ankle, knee, 0.37);
        // The last piece stands straight in the shoe.
        end.position.set(ankle.x, ankle.y - 0.08, ankle.z);
      }

      // The paper is as long as the machine has printed. In the mouth it can also be a party horn.
      l.root.updateMatrixWorld(true);
      HOME.copy(l.root.matrixWorld).invert();
      const size = l.root.matrixWorld.getMaxScaleOnAxis();
      l.head.localToWorld(mouth.set(0, 0.098, 0.25));
      const long = clamp(n.paper + voice * 0.05, 0.02, 1.1) * 0.62, step = long / (TILL_BONES - 1);
      const lip = l.head.localToWorld(D.set(0, 0.092, 0.25 + Math.min(0.035, long * 0.3)));
      strand.swing(dt, mouth, step * size, 9, 2.6);
      strand.at[1].lerp(lip, 0.35);
      // It lies on the keys, it does not go through them.
      for (let i = 1; i < TILL_BONES; i++) {
        const bead = l.body.worldToLocal(D.copy(strand.at[i]));
        if (bead.y > 0.62 || bead.y < -0.1 || Math.abs(bead.x) > 0.36) continue;
        const front = 0.305 - 0.36 * Math.max(0, bead.y - 0.2);
        if (bead.z < front) { bead.z = front; strand.at[i].copy(l.body.localToWorld(bead)); }
      }
      SIDE.setFromMatrixColumn(l.head.matrixWorld, 0).transformDirection(HOME);
      const blow = clamp(n.blow, 0, 1.15);
      if (blow > 0.02) {
        // Rolled up at the end, straight as far as the breath goes.
        let y = 0.098, z = 0.25, way = 0.12;
        const wide = 0.68 / (TILL_BONES - 1);
        horn.forEach((point, i) => {
          l.head.localToWorld(point.set(0, y, z));
          const curl = clamp(i / (TILL_BONES - 1) - blow * 0.94 + 0.1, 0, 1);
          way += curl > 0 ? 1.25 : 0.02 + 0.05 * Math.sin(time * 40) * (i / TILL_BONES);
          const link = curl > 0 ? wide * 0.62 : wide;
          y += Math.sin(way) * link; z += Math.cos(way) * link;
          point.lerpVectors(strand.at[i], point, Math.min(1, blow * 6));
        });
        ribbon(l.till, horn, HOME, SIDE);
      } else ribbon(l.till, strand.at, HOME, SIDE);
      const wide = MathUtils.smoothstep(n.paper, 0.03, 0.16);
      for (const bone of l.till) bone.scale.set(Math.max(0.001, wide), 1, 1);
      rolled += (n.paper - was) * 5.5;
      was = n.paper;
      l.roll.rotation.x = rolled;
      l.face.gaze.value.set(eyes.x, eyes.y);
    },
    head: (out) => l.head.localToWorld(out.set(0, 0.76, 0)),
    spot: (trick, out) => (trick === 'spark' ? l.body.localToWorld(out.set(0.12, 0.42, 0.3)) : trick === 'star' ? l.head.localToWorld(out.set(0, 0.8, 0.1)) : trick === 'puff' ? l.root.localToWorld(out.set(0, 0.05, 0.1)) : l.head.localToWorld(out.set(0, 0, 0.36))),
  };
};

// ---------------------------------------------------------------- Scout

const HOVER = 1.5;
const scout = (kit: Kit): Puppet => {
  const s = makeScout(kit.glow);
  const sides = [{ ...s.armA, ear: s.earA, side: -1, rope: new Strand(6) }, { ...s.armB, ear: s.earB, side: 1, rope: new Strand(6) }];
  const wire = [new Spring([5, 0.2]), new Spring([5, 0.2])];
  const page = new Strand(4), top = new Vector3(), hold = new Vector3();
  let spun = 0;
  return {
    mesh: s.mesh, face: s.face, middle: s.body, touch: touchShape(0.5, 0.75), busy: 'flash', busyEvery: 1.5,
    rest: { fan: 1, open: 1, wide: 0.6, glow: 1, ax: -0.2, ay: -0.3, az: 0.1, bx: 0.2, by: -0.3, bz: 0.1 },
    moods: {
      sure: (p, t) => {
        const focus = habit(t, 4.7, 0.9, 1);
        Object.assign(p, ON.scoutSure);
        p.y = 0.035 * Math.sin(t * 1.9) + 0.03 * drift(t * 0.7, 2); p.x = 0.05 * drift(t * 0.45, 3); p.z = 0.04 * drift(t * 0.4, 4);
        p.roll = -0.12 * drift(t * 0.45 + 0.35, 3); p.lean = 0.05 * drift(t * 0.6, 5);
        p.wide = focus < 0 ? 0.62 + 0.05 * drift(t, 6) : focus < 0.35 ? 0.15 : focus < 0.6 ? 1.05 : 0.5;
        p.low = focus < 0 ? 0.04 : 0.2 * hump(focus); p.earA = 0.12 + 0.12 * hump(habit(t, 3.7, 0.4, 7)); p.earB = 0.12 + 0.12 * hump(habit(t, 4.1, 0.4, 8));
      },
      busy: (p, t) => {
        // Darts from spot to spot, looks, clicks.
        Object.assign(p, ON.scoutBusy);
        const beat = t * 1.35;
        p.x = 0.24 * spotAt(beat, 1); p.y = 0.05 + 0.13 * spotAt(beat, 2); p.z = 0.1 * spotAt(beat, 3);
        p.gx = 0.9 * spotAt(beat, 4); p.gy = -0.35 + 0.5 * spotAt(beat, 5); p.roll = -0.3 * spotAt(beat, 1) * hump((beat + 0.4) % 1);
        p.wide = 0.35 + 0.35 * spotAt(beat * 2, 6); p.earA = 0.1 + 0.3 * spotAt(beat, 1); p.earB = 0.1 - 0.3 * spotAt(beat, 1);
        p.reach = 0.55; p.ax = -0.12; p.ay = -0.27 + 0.03 * Math.sin(t * 12); p.az = 0.24; p.bx = 0.12; p.by = -0.27 - 0.03 * Math.sin(t * 12); p.bz = 0.24;
      },
      doubt: (p, t) => {
        const peek = stay(habit(t, 3.3, 0.7, 1), 0.2), side = spotAt(t * 0.5, 2) > 0 ? 1 : -1;
        Object.assign(p, ON.scoutDoubt);
        p.gx = side; p.gy = 0.1 + 0.5 * spotAt(t * 0.7, 3); p.away = 0.92 - 0.85 * peek;
        p.y = -0.12 + 0.05 * drift(t * 1.6, 4); p.x = 0.07 * drift(t * 0.9, 5); p.roll = 0.1 * drift(t * 1.7, 6); p.tilt = 0.14 * side;
        p.earA = side > 0 ? 0.42 : -0.42; p.earB = side > 0 ? -0.42 : 0.42; p.shiver = 0.4;
        p.reach = 0.7; p.ax = -0.045; p.ay = -0.33 + 0.02 * drift(t * 5, 7); p.az = 0.16; p.bx = 0.045; p.by = -0.33 + 0.02 * drift(t * 5, 8); p.bz = 0.16;
      },
      sad: (p, t) => {
        const look = stay(habit(t, 5.2, 1.4, 1), 0.3);
        Object.assign(p, ON.scoutSad);
        // The fans almost give up, catch themselves, and give up again.
        const sink = (t * 0.31) % 1;
        p.y = -0.44 - 0.07 * soft(Math.min(1, sink / 0.8)) + 0.07 * soft(clamp((sink - 0.8) / 0.2, 0, 1)); p.fan = 0.5 + 0.7 * hump(clamp((sink - 0.78) / 0.22, 0, 1));
        p.gx = 0.3 * drift(t * 0.3, 2); p.away = 0.95 - 0.85 * look; p.lean = 0.26 - 0.16 * look; p.open = 0.5 + 0.2 * look; p.tilt = 0.16 + 0.05 * drift(t * 0.4, 3); p.x = 0.03 * drift(t * 0.3, 4);
        p.earA = -0.72 + 0.2 * look; p.earB = -0.78 + 0.2 * look;
      },
      happy: (p, t) => {
        Object.assign(p, ON.scoutHappy);
        const a = t * 4.2;
        p.x = 0.2 * Math.sin(a / 2); p.y = 0.06 + 0.13 * Math.abs(Math.sin(a)) + 0.04 * drift(t * 2, 1); p.roll = -0.3 * Math.cos(a / 2); p.tilt = 0.08 * Math.sin(a); p.lean = -0.06;
        p.earA = 0.34 + 0.36 * Math.sin(a * 2); p.earB = 0.34 + 0.36 * Math.sin(a * 2 + 0.7);
        p.ax = -0.36; p.bx = 0.36; p.ay = 0.02 + 0.14 * Math.sin(a * 2.3); p.by = 0.02 + 0.14 * Math.sin(a * 2.3 + 2);
        p.turn = 0.16 * Math.sin(a / 2 + 1);
      },
      asleep: (p, t) => {
        Object.assign(p, ON.scoutAsleep);
        const breath = Math.sin(t * 1.3 + 2);
        p.y = -1.215 + 0.006 * breath; p.squash = -0.02 * breath; p.lean = 0.14 + 0.02 * breath; p.roll = 0.13; p.earA = -0.5 + 0.04 * breath; p.earB = -0.36 + 0.04 * breath;
      },
    },
    acts: {
      nod: { long: 0.8, keys: { nod: [[0, 0], [0.12, -0.32], [0.27, 0.5], [0.42, -0.16], [0.55, 0.36], [0.72, 0]], y: [[0, 0], [0.12, 0.05], [0.27, -0.06], [0.42, 0.03], [0.55, -0.04], [0.72, 0]], earA: [[0, 0.1], [0.14, 0.5], [0.3, -0.3], [0.44, 0.4], [0.58, -0.2], [0.72, 0.1]], earB: [[0, 0.1], [0.14, 0.5], [0.3, -0.3], [0.44, 0.4], [0.58, -0.2], [0.72, 0.1]], low: [[0, 0], [0.3, 0.3]], wide: [[0, 0.7], [0.2, 0.95]] } },
      shake: { long: 0.95, keys: { yaw: [[0, 0], [0.12, 0.35], [0.28, -0.75], [0.44, 0.7], [0.6, -0.5], [0.76, 0]], roll: [[0, 0], [0.28, 0.16], [0.44, -0.16], [0.6, 0.1], [0.78, 0]], earA: [[0, 0], [0.28, -0.4], [0.44, 0.3], [0.6, -0.4], [0.8, 0]], earB: [[0, 0], [0.28, 0.3], [0.44, -0.4], [0.6, 0.3], [0.8, 0]], open: [[0, 0.9], [0.2, 0.55], [0.7, 0.55]], wide: [[0, 0.5], [0.2, 0.25]] } },
      jump: { long: 1.15, keys: { y: [[0, 0], [0.22, -0.26], [0.5, 0.4], [0.62, 0.4], [0.86, -0.06], [1, 0]], squash: [[0, 0], [0.22, 0.16], [0.36, -0.14], [0.8, 0.08], [1, 0]], flip: [[0, 0], [0.3, 0.12], [0.78, -TURN], [1.15, -TURN]], fan: [[0, 1], [0.2, 0.7], [0.36, 2.4], [0.8, 1.6]], earA: [[0, 0.1], [0.22, -0.5], [0.4, 0.5], [0.8, 0.5], [1, 0.1]], earB: [[0, 0.1], [0.22, -0.5], [0.4, 0.5], [0.8, 0.5], [1, 0.1]], open: [[0, 0.9], [0.24, 0.5], [0.36, 1.1]], wide: [[0, 0.6], [0.4, 1.1], [1, 0.7]] } },
      hammer: { long: 1.25, keys: { z: [[0, 0], [0.16, -0.2], [0.28, 0.3], [0.44, -0.16], [0.56, 0.3], [0.76, -0.26], [0.9, 0.4], [1.1, 0]], lean: [[0, 0], [0.16, -0.3], [0.28, 0.45], [0.44, -0.25], [0.56, 0.45], [0.76, -0.4], [0.9, 0.6], [1.1, 0]], squash: [[0, 0], [0.29, 0.2], [0.42, 0], [0.57, 0.2], [0.7, 0], [0.91, 0.28], [1.05, 0]], open: [[0, 0.8], [0.22, 0.2], [0.34, 0.5], [0.52, 0.1], [0.66, 0.6], [0.86, 0], [1, 0.2], [1.12, 1]], slant: [[0, 0.2]], earA: [[0, 0], [0.16, 0.4], [0.28, -0.4], [0.44, 0.4], [0.56, -0.4], [0.76, 0.5], [0.9, -0.6], [1.1, 0.1]], earB: [[0, 0], [0.16, 0.4], [0.28, -0.4], [0.44, 0.4], [0.56, -0.4], [0.76, 0.5], [0.9, -0.6], [1.1, 0.1]], tilt: [[0, 0], [0.92, 0], [1.02, 0.3], [1.14, -0.15], [1.24, 0]], fan: [[0, 1.6]] }, at: [[0.29, 'spark'], [0.57, 'spark'], [0.91, 'star']] },
      salute: { long: 1.15, keys: { y: [[0, 0], [0.12, -0.07], [0.26, 0.06], [0.9, 0.05]], squash: [[0, 0], [0.12, 0.08], [0.26, -0.06], [0.9, -0.04]], reach: [[0, 0.4], [0.1, 1], [0.95, 1]], ax: [[0, -0.2], [0.12, -0.4], [0.28, -0.24], [0.9, -0.24]], ay: [[0, -0.3], [0.12, -0.24], [0.28, 0.21], [0.9, 0.2]], az: [[0, 0.1], [0.28, 0.29], [0.9, 0.29]], bx: [[0, 0.16]], by: [[0, -0.46]], bz: [[0, 0.02]], earA: [[0, 0.1], [0.26, 0.55], [0.9, 0.5]], earB: [[0, 0.1], [0.26, 0.55], [0.9, 0.5]], open: [[0, 0.9], [0.24, 1], [0.5, 1], [0.56, 0], [0.66, 0], [0.74, 1]], wide: [[0, 0.7], [0.26, 0.95]], lean: [[0, 0], [0.26, -0.12], [0.9, -0.1]] } },
      hide: { long: 1.65, keys: { y: [[0, 0], [0.12, 0.08], [0.34, -0.36], [1.35, -0.34], [1.55, 0]], open: [[0, 1.1], [0.2, 0], [0.95, 0], [1.05, 0.55], [1.24, 0.55], [1.32, 0], [1.46, 0.9]], earA: [[0, 0.3], [0.12, 0.5], [0.3, -1.05], [1.35, -1.0], [1.55, 0.1]], earB: [[0, 0.3], [0.12, 0.5], [0.3, -1.05], [1.35, -1.0], [1.55, 0.1]], reach: [[0, 0.3], [0.1, 1], [1.4, 1]], ax: [[0, -0.2], [0.26, -0.09], [0.94, -0.09], [1.06, -0.2], [1.3, -0.09]], ay: [[0, -0.3], [0.26, 0.04], [0.94, 0.04], [1.06, -0.1], [1.3, 0.04], [1.5, -0.3]], az: [[0, 0.1], [0.26, 0.34], [1.35, 0.34], [1.5, 0.1]], bx: [[0, 0.2], [0.26, 0.09], [1.35, 0.09]], by: [[0, -0.3], [0.26, 0], [1.35, 0], [1.5, -0.3]], bz: [[0, 0.1], [0.26, 0.34], [1.35, 0.34], [1.5, 0.1]], shiver: [[0, 0], [0.3, 1.5], [0.9, 1.5], [1.05, 0.5], [1.3, 1.4], [1.5, 0]], lean: [[0, 0], [0.12, -0.15], [0.32, 0.22], [1.4, 0.2]], squash: [[0, 0], [0.3, 0.12], [1.4, 0.1]], wide: [[0, 0.3]] } },
      cheer: { long: 1.5, keys: { y: [[0, 0], [0.16, -0.16], [0.42, 0.26], [0.7, 0.1], [0.96, 0.24], [1.3, 0]], barrel: [[0, 0], [0.2, -0.12], [0.72, TURN], [1.5, TURN]], squash: [[0, 0], [0.16, 0.12], [0.3, -0.1], [0.8, 0.08], [1, 0]], reach: [[0, 0.4], [0.2, 1], [1.3, 0.9]], ax: [[0, -0.2], [0.24, -0.38]], ay: [[0, -0.3], [0.24, 0.12], [0.8, 0.05], [0.95, 0.18], [1.1, 0.02], [1.25, 0.16]], az: [[0, 0.12]], bx: [[0, 0.2], [0.24, 0.38]], by: [[0, -0.3], [0.24, 0.12], [0.8, 0.18], [0.95, 0.02], [1.1, 0.18], [1.25, 0.02]], bz: [[0, 0.12]], earA: [[0, 0.1], [0.2, 0.5], [0.85, 0.6], [1, 0.1], [1.15, 0.6], [1.3, 0.1]], earB: [[0, 0.1], [0.2, 0.5], [0.85, 0.6], [1, 0.1], [1.15, 0.6], [1.3, 0.1]], low: [[0, 0], [0.3, 0.42]], open: [[0, 1]], wide: [[0, 0.6], [0.3, 1.05]], fan: [[0, 1.4], [0.3, 2.4], [1.2, 1.6]] }, at: [[0.3, 'flash'], [0.78, 'flash'], [0.8, 'star'], [1.05, 'flash']] },
      sigh: { long: 1.75, keys: { y: [[0, 0], [0.4, 0.1], [0.55, 0.09], [1.1, -0.42], [1.3, -0.4], [1.6, 0]], fan: [[0, 1], [0.4, 1.4], [0.6, 0.35], [1.15, 0.35], [1.35, 2.2], [1.7, 1]], squash: [[0, 0], [0.4, -0.12], [0.7, 0.08], [1.1, 0.1], [1.5, 0]], earA: [[0, 0.1], [0.4, 0.4], [1, -0.85], [1.25, -0.8], [1.5, 0.2]], earB: [[0, 0.1], [0.4, 0.4], [1.05, -0.8], [1.25, -0.8], [1.5, 0.2]], open: [[0, 0.9], [0.4, 0.7], [0.6, 0.15], [1.1, 0.42], [1.5, 0.8]], lean: [[0, 0], [0.4, -0.16], [1, 0.3], [1.5, 0]], wide: [[0, 0.6], [0.5, 0.4], [1.1, 0.9]] }, at: [[0.65, 'puff']] },
    },
    move: (n, { dt, time, eyes, springs, pull, shut }) => {
      const shake = n.shiver * 0.008 * Math.sin(time * 63);
      s.root.position.set(n.x + shake, 0, n.z);
      s.root.rotation.y = n.turn + n.heading;
      s.body.position.y = Math.max(HOVER + n.y, 0.27);
      s.body.rotation.order = 'YXZ';
      s.body.rotation.set(n.lean + n.nod * 0.9 + n.flip, n.yaw, n.roll + n.tilt * 0.9 + n.barrel);
      const wide = 1 + n.squash * 0.5;
      s.body.scale.set(wide, 1 - n.squash, wide);
      s.eye.rotation.set(-eyes.y * 0.5, eyes.x * 0.62, 0);
      const open = clamp(n.open * (1 - shut), 0, 1.12);
      s.lidUp.rotation.set(lerp(0.12, -1.32, open), 0, n.slant);
      s.lidDown.rotation.set(lerp(1.3, 0.08, clamp(Math.max(n.low * 1.25, 1 - open * 1.6), 0, 1)), 0, n.slant * 0.4);
      s.ring.rotation.z = n.wide * 2.2;
      spun += dt * (4 + 26 * Math.max(0, n.fan)) * (n.fan > 0.03 ? 1 : 0.02);
      for (const { ear, side } of sides) {
        const up = side < 0 ? n.earA : n.earB;
        ear.bone.rotation.set(0.42 - n.lean * 0.4, -side * 0.12, side * up);
        ear.fan.rotation.y = spun * side + side;
      }
      wire[0].to = clamp(-springs.lean.speed * 0.05 - pull.z * 0.1, -0.5, 0.5) + 0.1 * (1 - n.glow);
      wire[1].to = clamp(-springs.roll.speed * 0.05 - springs.x.speed * 0.12 + pull.x * 0.1, -0.5, 0.5);
      wire[0].step(dt); wire[1].step(dt);
      A.set(0.09, 0.2, -0.14);
      B.set(-0.02, 0.045, -0.02);
      s.wire.forEach((bone, i) => {
        bone.position.copy(A);
        B.x -= wire[1].value * 0.016 - 0.004; B.z += wire[0].value * 0.016; B.y = 0.045 - i * 0.001;
        bone.quaternion.setFromUnitVectors(DOWN, D.copy(B).normalize().negate());
        A.add(B);
      });
      runDrop(s.drop, n.sweat, time, 0.21, 0.2, 0.13, 0.26);

      s.root.updateMatrixWorld(true);
      HOME.copy(s.root.matrixWorld).invert();
      const size = s.root.matrixWorld.getMaxScaleOnAxis(), carry = clamp(n.sheet, 0, 1);
      for (const { bones, hand, side, rope } of sides) {
        s.body.localToWorld(top.set(side * 0.12, -0.2, 0.05));
        hold.set(side < 0 ? n.ax : n.bx, side < 0 ? n.ay : n.by, side < 0 ? n.az : n.bz);
        if (carry > 0.01) hold.lerp(D.set(side * 0.14, -0.42, 0.17), carry);
        s.body.localToWorld(hold);
        rope.swing(dt, top, (0.076 + 0.026 * clamp(n.reach, 0, 1)) * size, 7, 2.4, hold, clamp(Math.max(n.reach, carry), 0, 1));
        string(bones, rope.at, HOME);
        const tip = bones[5];
        hand.position.copy(tip.position);
        hand.quaternion.copy(tip.quaternion);
      }
      const seen = carry > 0.02;
      for (const bone of s.sheet) bone.scale.setScalar(seen ? 1 : 0.001);
      top.addVectors(s.armA.hand.position, s.armB.hand.position).multiplyScalar(0.5);
      top.y -= 0.05;
      if (seen) {
        s.root.localToWorld(top);
        page.swing(dt, top, 0.13 * size * carry, 5, 3.2);
        SIDE.subVectors(s.armB.hand.position, s.armA.hand.position).normalize();
        ribbon(s.sheet, page.at, HOME, SIDE);
      } else for (const bone of s.sheet) bone.position.copy(top);
      s.face.gaze.value.set(0, 0);
    },
    head: (out) => s.body.localToWorld(out.set(0, 0.36, 0)),
    spot: (trick, out) => (trick === 'puff' ? s.body.localToWorld(out.set(0, -0.25, 0)) : s.body.localToWorld(out.set(0, trick === 'star' ? 0.35 : 0, trick === 'star' ? 0.1 : 0.4))),
  };
};

// ---------------------------------------------------------------- the robot

const MAKERS = { quill, ledger, scout };
const MOODS: Mood[] = ['sure', 'busy', 'doubt', 'sad', 'happy', 'asleep'];
const FADE = 0.09, LEAVE = 0.24;

interface Flight { curve: CatmullRomCurve3; long: number; past: number; land: Vector3; done: () => void }

/** One of the three AI robots. Built from simple shapes, everything on it moves. */
export class Robot {
  readonly group = new Group();
  /** Where to look at them, and where a bug can sit, in the world. */
  readonly head = new Vector3();
  private puppet: Puppet;
  private papers = new Papers();
  private puffs = new Puffs(30);
  private stars = new Puffs(30, starShape(), new MeshBasicMaterial({ color: new Color(1.7, 1.7, 1.7) }));
  private springs = Object.fromEntries(CHANNELS.map((name) => [name, new Spring(SPRINGS[name])])) as Record<Channel, Spring>;
  private wish = empty();
  private part = empty();
  private pose = empty();
  private rest: Pose;
  private share = Object.fromEntries(MOODS.map((mood) => [mood, 0])) as Record<Mood, number>;
  private show: Show | null = null;
  private past = 0;
  private fresh = true;
  private seed: number;
  private eyes = { x: 0, y: 0 };
  private goal = { yaw: 0, pitch: 0, until: 0 };
  private lid = { wait: 1.5, at: 9, again: false };
  private loud = 0;
  private beat = 0;
  private flash = 0;
  private trick = 1;
  private hands = 0;
  private flight: Flight | null = null;
  private pull = { x: 0, y: 0, z: 0 };
  private was = new Vector3();
  private speed = new Vector3();
  private heading = { yaw: 0, bank: 0, lean: 0, fan: 0 };
  private now: Now;

  constructor(kit: Kit, readonly name: CrewName) {
    this.puppet = MAKERS[name](kit);
    this.rest = { ...empty(), ...this.puppet.rest };
    this.seed = { scout: 11.3, quill: 47.9, ledger: 83.1 }[name];
    const { mesh, middle, touch } = this.puppet;
    middle.add(touch);
    touch.position.y = { scout: 0, quill: 0.62, ledger: 0.4 }[name];
    this.group.add(mesh, this.papers.mesh, this.puffs.mesh, this.stars.mesh);
    this.puffs.mesh.raycast = this.stars.mesh.raycast = () => undefined;
    this.now = { dt: 0, time: 0, eyes: this.eyes, springs: this.springs, voice: 0, pull: this.pull, shut: 0 };
    this.update(0.0001, 0, 'sure', null, 0);
  }

  /** Does something once, then goes back to its mood. A new act may start in the middle of an old one. */
  act(what: Act) { this.show = this.puppet.acts[what]; this.past = 0; }

  /** Scout only. Flies the group along these places (it hovers 1.5 above them), and is done when it is there. */
  fly(path: Vector3[], seconds: number): Promise<void> {
    this.flight?.done();
    this.flight = null;
    const last = path[path.length - 1];
    if (!last) return Promise.resolve();
    // People who asked for less movement get the result, not the trip.
    if (stage().still) { this.group.position.copy(last); return Promise.resolve(); }
    const start = this.group.position.clone(), points = path[0].distanceTo(start) < 0.2 ? [start, ...path.slice(1)] : [start, ...path];
    if (points.length < 2 || start.distanceTo(last) + (points.length > 2 ? 1 : 0) < 0.01) return Promise.resolve();
    return new Promise((done) => {
      this.flight = { curve: new CatmullRomCurve3(points.map((point) => point.clone()), false, 'centripetal'), long: Math.max(0.3, seconds), past: 0, land: last.clone(), done };
    });
  }

  /** Scout holds a paper in its two hands, or lets go of it. */
  carry(on: boolean) { this.hands = on ? 1 : 0; }

  /** `look` is a spot in the world, `voice` how loud it talks right now, 0 to 1. */
  update(dt: number, time: number, mood: Mood, look: Vector3 | null, voice: number) {
    const { puppet, wish, part, pose, springs, now } = this;
    const t = time + this.seed;
    const calm = stage().still;
    if (this.flight) this.travel(dt);

    // 1. How the mood stands, mixed with the moods it comes from.
    let all = 0;
    for (const name of MOODS) {
      const to = name === mood ? 1 : 0;
      this.share[name] = this.fresh ? to : this.share[name] + (to - this.share[name]) * (1 - Math.exp(-7 * dt));
      if (this.share[name] < 0.004) this.share[name] = 0;
      all += this.share[name];
    }
    for (const name of ALL) wish[name] = 0;
    for (const name of MOODS) {
      const share = this.share[name] / all;
      if (!share) continue;
      Object.assign(part, this.rest);
      puppet.moods[name](part, calm ? this.seed + 0.6 : t);
      for (const channel of ALL) wish[channel] += part[channel] * share;
    }

    // 2. The act on top of it.
    if (this.show) {
      const { long, keys, at } = this.show, before = this.past;
      this.past += dt;
      if (this.past >= long) this.show = null;
      else {
        const power = Math.min(1, this.past / FADE, (long - this.past) / LEAVE);
        for (const channel in keys) {
          const track = keys[channel as Channel]!;
          wish[channel as Channel] = lerp(wish[channel as Channel], sample(track, this.past), ROUND.includes(channel as Channel) ? 1 : soft(power));
        }
        at?.forEach(([when, trick]) => { if (before < when && this.past >= when) this.play(trick); });
      }
    } else if (mood === 'busy' && !calm && (this.trick -= dt) < 0) {
      this.trick = puppet.busyEvery * (0.6 + Math.random() * 0.8);
      this.play(puppet.busy);
    }

    // 3. Voice, eyes, head.
    this.speak(dt, voice);
    this.look(dt, t, look);
    wish.sheet = this.hands;
    if (this.name === 'scout') {
      wish.heading = this.heading.yaw; wish.roll += this.heading.bank; wish.lean += this.heading.lean; wish.fan += this.heading.fan;
      if (this.flight) { wish.yaw *= 0.2; wish.x *= 0.2; wish.y *= 0.4; }
    }

    // 4. Springs.
    for (const channel of CHANNELS) {
      const spring = springs[channel];
      spring.to = wish[channel];
      if (ROUND.includes(channel)) spring.value -= Math.round((spring.value - spring.to) / TURN) * TURN;
      if (this.fresh) { spring.value = spring.to; spring.speed = 0; } else spring.step(dt);
      pose[channel] = spring.value;
    }
    this.weigh(dt);
    this.fresh = false;

    // 5. Bones and face.
    Object.assign(now, { dt, time: t, voice: this.loud });
    this.group.updateWorldMatrix(true, false);
    this.blink(dt, mood);
    this.shine(t, pose);
    puppet.move(pose, now);
    this.puffs.update(dt);
    this.stars.update(dt);
    this.papers.update(dt);
    this.group.updateMatrixWorld();
    puppet.head(this.head);
  }

  /** Every word gives the body a push, and the hands talk too. */
  private speak(dt: number, voice: number) {
    const { springs, wish } = this;
    const before = this.loud;
    this.loud += (voice - this.loud) * (1 - Math.exp(-(voice > this.loud ? 38 : 16) * dt));
    this.beat -= dt;
    if (voice > 0.3 && this.loud > before + 0.012 && this.beat < 0) {
      this.beat = 0.13;
      const side = Math.random() - 0.5, hard = 0.5 + voice * 0.7;
      springs.squash.speed -= 1.5 * hard; springs.nod.speed -= 1.9 * hard * (0.4 + Math.random()); springs.tilt.speed += side * 3.4 * hard;
      springs.by.speed += 3.2 * hard * Math.random(); springs.bx.speed += side * 2; springs.ay.speed += 1.6 * hard * Math.random();
      springs.brow.speed += 9 * hard; springs.earA.speed += 5 * hard * Math.random(); springs.earB.speed += 5 * hard * Math.random();
      springs.paper.speed += 0.9 * hard; springs.type.speed += 9 * hard; springs.wide.speed += 4 * hard * (Math.random() - 0.3);
    }
    wish.mouth = Math.max(wish.mouth, this.loud * 0.95);
    if (this.name === 'scout') this.flash = Math.max(this.flash, this.loud * 0.4);
  }

  /** The eyes jump first, the head comes after them, the body last. */
  private look(dt: number, t: number, look: Vector3 | null) {
    const { wish, goal, springs, eyes } = this;
    let yaw = 0.5 * drift(t * 0.33, 21), pitch = 0.12 * drift(t * 0.4, 22);
    if (look) {
      this.group.worldToLocal(A.copy(look)).sub(this.group.worldToLocal(B.copy(this.head)));
      if (this.name !== 'scout') A.y += 0.35; else A.y += 0.3;
      yaw = Math.atan2(A.x, A.z) - this.springs.turn.value;
      // Somebody behind it: look over the nearest shoulder.
      yaw = clamp(yaw, -1.25, 1.25);
      pitch = clamp(Math.atan2(A.y, Math.hypot(A.x, A.z)), -0.7, 0.75);
    }
    const away = clamp(wish.away, 0, 1);
    yaw = lerp(yaw, wish.gx * 0.62, away);
    pitch = lerp(pitch, wish.gy * 0.5, away);
    if (t > goal.until || t < goal.until - 4 || Math.abs(yaw - goal.yaw) + Math.abs(pitch - goal.pitch) > 0.2) {
      const jump = Math.abs(yaw - goal.yaw);
      goal.yaw = yaw + (Math.random() - 0.5) * 0.09;
      goal.pitch = pitch + (Math.random() - 0.5) * 0.07;
      goal.until = t + 0.35 + Math.random() * 1.5;
      if (jump > 0.5 && Math.random() < 0.45) this.lid.wait = 0;
    }
    const heads = this.name === 'scout' ? 0.86 : 0.6;
    wish.yaw += goal.yaw * heads;
    wish.nod -= goal.pitch * heads * 0.8;
    // What the head has not turned yet, the eyes make up for.
    const quick = 1 - Math.exp(-34 * dt), x = clamp((goal.yaw - springs.yaw.value) / 0.5, -1, 1), y = clamp((goal.pitch + springs.nod.value + springs.lean.value * 0.5) / 0.42, -1, 1);
    const own = away * 0.75;
    eyes.x += (clamp(lerp(x, wish.gx, own), -1, 1) - eyes.x) * quick;
    eyes.y += (clamp(lerp(y, wish.gy, own), -1, 1) - eyes.y) * quick;
  }

  private blink(dt: number, mood: Mood) {
    const { lid, puppet: { face }, pose } = this;
    lid.wait -= dt;
    lid.at += dt;
    if (lid.wait <= 0) {
      lid.at = 0;
      lid.again = !lid.again && Math.random() < 0.2;
      // Now and then two at once. Nervous ones blink more.
      lid.wait = lid.again ? 0.26 : (mood === 'doubt' ? 0.7 : 1.3) + Math.random() ** 2 * (mood === 'doubt' ? 2 : 5.5);
    }
    const down = lid.at < 0.055 ? lid.at / 0.055 : lid.at < 0.1 ? 1 : lid.at < 0.24 ? 1 - soft((lid.at - 0.1) / 0.14) : 0;
    const open = Math.max(0, pose.open) * (1 - down);
    face.lids.value.set(open * (1 - clamp(pose.wink, 0, 1)), open, clamp(pose.low, 0, 1), pose.slant);
    this.now.shut = down;
  }

  private shine(t: number, pose: Pose) {
    const { face } = this.puppet;
    this.flash *= 0.8;
    face.time.value = t % 100;
    face.awake.value = clamp(pose.glow, 0, 1);
    const sleep = 1 - clamp(pose.glow, 0, 1);
    face.standby.value = 0.3 + sleep * (0.3 + 1.3 * (0.5 + 0.5 * Math.sin(t * 1.5)) ** 2);
    face.flash.value = 0.1 * pose.glow + this.flash * 5;
    face.brow.value.set(pose.brow, pose.arch, Math.max(0.2, pose.wide), clamp(pose.blush, 0, 1));
    face.mouth.value.set(pose.smile, clamp(pose.mouth, 0, 1.1), clamp(pose.wobble, 0, 1), 0);
  }

  /** What the loose parts feel when the whole robot is moved by somebody else. */
  private weigh(dt: number) {
    const { was, speed, pull, group } = this;
    A.setFromMatrixPosition(group.matrixWorld);
    if (this.fresh || was.distanceToSquared(A) > 1) { was.copy(A); speed.set(0, 0, 0); }
    B.subVectors(A, was).divideScalar(Math.max(dt, 0.004));
    was.copy(A);
    C.subVectors(B, speed).multiplyScalar(0.35);
    speed.add(C);
    C.applyQuaternion(Q.copy(group.quaternion).invert());
    pull.x = clamp(C.x * 2, -3, 3); pull.y = clamp(C.y * 2, -3, 3); pull.z = clamp(C.z * 2, -3, 3);
  }

  private travel(dt: number) {
    const flight = this.flight!, { heading, group } = this;
    flight.past += dt;
    // A small breath back before it goes, a long glide at the end.
    const part = clamp(flight.past / flight.long, 0, 1), u = Math.min(1, part * part * part * (part * (part * 6 - 15) + 10));
    A.copy(group.position);
    flight.curve.getPointAt(u, group.position);
    B.subVectors(group.position, A).divideScalar(Math.max(dt, 0.001));
    const speed = Math.hypot(B.x, B.z);
    if (speed > 0.25) {
      const to = Math.atan2(B.x, B.z) - group.rotation.y, turn = Math.atan2(Math.sin(to - heading.yaw), Math.cos(to - heading.yaw));
      heading.yaw += turn * (1 - Math.exp(-9 * dt));
      // It lies into the bend, like a motorbike.
      heading.bank += (clamp(-turn * (2 + speed * 0.7), -0.95, 0.95) - heading.bank) * (1 - Math.exp(-8 * dt));
    }
    heading.lean += (clamp(speed * 0.14, 0, 0.62) - heading.lean) * (1 - Math.exp(-7 * dt));
    heading.fan = clamp(0.6 + B.length() * 0.4, 0, 2.4);
    if (part >= 1) {
      group.position.copy(flight.land);
      Object.assign(heading, { yaw: 0, bank: 0, lean: -0.22, fan: 0 });
      this.springs.squash.speed += 0.8;
      this.flight = null;
      flight.done();
    }
  }

  private play(trick: Trick) {
    if (trick === 'flash') { this.flash = 1; return; }
    const { puppet, puffs, stars, papers, group } = this;
    const at = group.worldToLocal(puppet.spot(trick, D));
    const { x, y, z } = at;
    if (trick === 'papers') papers.toss(x, y, z, (Math.random() - 0.5) * 2.4, 2.1 + Math.random(), -0.4 - Math.random() * 1.2);
    else if (trick === 'tear') papers.toss(x, y, z, (Math.random() - 0.5) * 0.8, 0.9, 1.1, 0.8);
    else if (trick === 'spark') stars.spray({ at: [x, y, z], count: 8, color: ['#ffe9a8', '#ffb14a', '#ffffff'], speed: 1.7, up: 1.7, size: 0.028, fall: 7, long: 0.4 });
    else if (trick === 'star') stars.spray({ at: [x, y, z], count: 7, color: ['#ffe9a8', '#ffffff', '#9fd0ff'], speed: 0.9, up: 1.7, size: 0.06, fall: 4, long: 0.8 });
    else if (trick === 'puff') puffs.spray({ at: [x, y, z], count: 8, color: '#a9c4d2', speed: 0.8, up: 0.25, size: 0.05, grow: 1.4, fall: 0.2, long: 0.55, spread: 0.2 });
  }
}
