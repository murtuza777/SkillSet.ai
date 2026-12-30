import {
  Bone, BoxGeometry, BufferAttribute, BufferGeometry, CapsuleGeometry, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, DoubleSide, Euler, Group, Matrix4,
  MeshStandardMaterial, Quaternion, Skeleton, SkinnedMesh, Sphere, SphereGeometry, TorusGeometry, TubeGeometry, Vector3, type IUniform,
} from 'three';

import type { FamilyId } from '@/game/types';

import type { Tones } from './recipe';

/**
 * The bugs and the napkins they hide under. Made from simple shapes, joined into one mesh each and
 * moved by bones, so a living bug costs one draw call.
 * A bug is about 0.75 high at size 1, stands at 0, 0, 0 and looks towards +z.
 */

// ---------------------------------------------------------------- colours and names
export const INK = '#10222b', WHITE = '#fffbe8', SUN = '#ffc83d', RED = '#e4503a', PAPER = '#fff3d6', TONGUE = '#ff7f95';
export const TONES: Record<FamilyId, Tones> = {
  twice: { main: '#ff5fa2', dark: '#b3246a', light: '#ffc2dc' },
  'last-one': { main: '#b9e82f', dark: '#55800f', light: '#ecffb0' },
  'wrong-day': { main: '#8f6bff', dark: '#4326a8', light: '#d9ccff' },
  'bad-count': { main: '#35d6f2', dark: '#0d6f94', light: '#c8f6ff' },
  case: { main: '#ff9a3d', dark: '#a8480c', light: '#ffe0bf' },
};
/** All bugs in the order of the shelf: a row for every family. */
export const BUGS = [
  { id: 'twice/lost-answer', name: 'Hello-Hello' }, { id: 'twice/repeat-message', name: 'Knock-Knock' }, { id: 'twice/closing-time', name: 'Gimme-Gimme' },
  { id: 'last-one/nobody-checks', name: 'Captain Yes' }, { id: 'last-one/during-payment', name: 'Lady Squeeze-In' }, { id: 'last-one/phone-bookings', name: 'Mister Two-Lists' },
  { id: 'wrong-day/evening-visits', name: 'Half-Past Tomorrow' }, { id: 'wrong-day/moved-visits', name: 'Yesterday\'s News' }, { id: 'wrong-day/late-bookings', name: 'One Hop Too Far' },
  { id: 'bad-count/empty-days', name: 'Zero Hero' }, { id: 'bad-count/two-lists', name: 'Count Double' }, { id: 'bad-count/giant-order', name: 'Heavy Betty' },
] as const;

// ---------------------------------------------------------------- time helpers
const { sin, cos, abs, min, max, floor, PI } = Math;
const TAU = PI * 2;
export const clamp = (x: number, low = 0, high = 1) => min(high, max(low, x));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0 before `a`, 1 after `b`. */
export const span = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const outBack = (p: number) => 1 + 2.70158 * (p - 1) ** 3 + 1.70158 * (p - 1) ** 2;
export const outCubic = (p: number) => 1 - (1 - p) ** 3;
export const inCubic = (p: number) => p ** 3;
export const smooth = (p: number) => p * p * (3 - 2 * p);
/** Up and down again between `a` and `b`. */
export const hump = (t: number, a: number, b: number) => sin(PI * span(t, a, b));
/** wrong-day moves like a second hand: still, then a jump that goes a little too far. */
const tick = (t: number) => floor(t) + outBack(clamp((t % 1) / 0.22));
export const wave = (t: number, seconds: number, late = 0) => sin((TAU * (t - late)) / seconds);
export const blink = (t: number, every: number, late = 0) => 1 - hump((((t - late) % every) + every) % every, 0, 0.15);

// ---------------------------------------------------------------- paint
export interface BugPaint {
  material: MeshStandardMaterial;
  /** 1 is normal, 0 is a black shape. */
  shade: IUniform<number>;
  /** Light along the edges, so they read against the night. */
  rim: IUniform<number>;
  /** How much the eyes shine by themselves. */
  shine: IUniform<number>;
  /** 0 is gone. Used instead of movement for people who asked for quiet. */
  fade: IUniform<number>;
}
export const bugPaint = (): BugPaint => {
  const [shade, rim, shine, fade] = [{ value: 1 }, { value: 1 }, { value: 1 }, { value: 1 }];
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0, side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uShade: shade, uRim: rim, uShine: shine, uFade: fade });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float light;\nvarying float vLight;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLight = light;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uShade, uRim, uShine, uFade;\nvarying float vLight;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (uFade < 0.99 && fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453) > uFade) discard;
        // Strong lamps wash toy colours out. A little deeper paint keeps pink pink.
        diffuseColor.rgb = pow(diffuseColor.rgb, vec3(1.28)) * 0.94;
        vec3 own = diffuseColor.rgb;
        diffuseColor.rgb *= uShade;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float edge = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.4);
        totalEmissiveRadiance += own * (vLight * uShine + (0.05 + edge * 0.42) * uRim * uShade) + vec3(0.4, 0.55, 1.0) * edge * 0.12 * uRim * uShade;`);
  };
  material.customProgramCacheKey = () => 'bug-paint';
  return { material, shade, rim, shine, fade };
};

// ---------------------------------------------------------------- shapes
export type Point = [number, number, number];
/** `[shape, colour, where, turned, size, light]` */
export type Part = [shape: BufferGeometry, color: string, at?: Point, turn?: Point, size?: Point, light?: number];
let detail = 1;
/** Makes shapes with fewer corners, for things that are small on the screen. */
export const rougher = <T>(much: number, make: () => T): T => { detail = much; try { return make(); } finally { detail = 1; } };
/** So many corners, or fewer when it is made rougher. */
export const corners = (n: number, least = 5) => max(least, Math.round(n * detail));
export const ball = (r: number, fine = 16) => new SphereGeometry(r, corners(fine, 6), max(corners(6, 4), corners(fine * 0.7, 4)));
export const cap = (r: number, long: number, fine = 10) => new CapsuleGeometry(r, long, corners(max(4, fine / 3), 2), corners(fine));
export const cone = (r: number, high: number) => new ConeGeometry(r, high, corners(14));
export const cyl = (top: number, bottom: number, high: number, open = false, around = 22) => new CylinderGeometry(top, bottom, high, corners(around, 8), 1, open);
export const box = (x: number, y: number, z: number) => new BoxGeometry(x, y, z);
export const ring = (r: number, thick: number, arc = TAU) => new TorusGeometry(r, thick, corners(7, 4), corners(24, 10), arc);
export const tube = (points: Point[], r: number, along = 18) => new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), corners(along), r, corners(9));
export const rod = (from: Point, to: Point, r: number) => {
  const [a, b] = [new Vector3(...from), new Vector3(...to)];
  const way = b.clone().sub(a);
  const shape = cap(r, way.length()).applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), way.clone().normalize()));
  const middle = a.add(b).multiplyScalar(0.5);
  return shape.translate(middle.x, middle.y, middle.z);
};

/** Joins painted parts into one shape that keeps its index. `bone` gives what every corner hangs on. */
const joined = (pieces: { parts: Part[]; off: Vector3; bone: number; bend?: (p: Vector3) => [number, number][] }[]) => {
  const [position, normal, color, light, skin, weight, index]: number[][] = [[], [], [], [], [], [], []];
  const [matrix, turn, spin, tint, p] = [new Matrix4(), new Euler(), new Quaternion(), new Color(), new Vector3()];
  for (const { parts, off, bone, bend } of pieces) for (const [shape, paint, at = [0, 0, 0], turned = [0, 0, 0], size = [1, 1, 1], glow = 0] of parts) {
    shape.applyMatrix4(matrix.compose(new Vector3(...at), spin.setFromEuler(turn.set(turned[0], turned[1], turned[2])), new Vector3(...size)));
    const first = position.length / 3;
    const { position: where, normal: facing } = shape.attributes;
    tint.set(paint);
    for (let i = 0; i < where.count; i++) {
      p.fromBufferAttribute(where, i);
      const hold = bend?.(p) ?? [[bone, 1]];
      for (let k = 0; k < 4; k++) { skin.push(hold[k]?.[0] ?? 0); weight.push(hold[k]?.[1] ?? 0); }
      position.push(p.x + off.x, p.y + off.y, p.z + off.z);
      normal.push(facing.getX(i), facing.getY(i), facing.getZ(i));
      color.push(tint.r, tint.g, tint.b);
      light.push(glow);
    }
    if (shape.index) for (let i = 0; i < shape.index.count; i++) index.push(first + shape.index.getX(i));
    else for (let i = 0; i < where.count; i++) index.push(first + i);
    shape.dispose();
  }
  const geometry = new BufferGeometry();
  const set = (name: string, values: number[], size: number) => geometry.setAttribute(name, new BufferAttribute(new Float32Array(values), size));
  set('position', position, 3); set('normal', normal, 3); set('color', color, 3); set('light', light, 1);
  geometry.setIndex(index);
  return { geometry, skin, weight };
};
/** Painted parts as one stiff shape: jars, lids, string. */
export const stiff = (parts: Part[]) => joined([{ parts, off: new Vector3(), bone: 0 }]).geometry;

// ---------------------------------------------------------------- bodies with bones
export type Bones = Record<string, Bone>;
export interface Piece {
  /** Where its joint is, seen from the piece it hangs on. */
  at?: Point;
  in?: string;
  parts?: Part[];
  /** Soft parts follow more than one bone. */
  bend?: (p: Vector3) => [string, number][];
  /** Not there until a clip needs it. */
  gone?: boolean;
}
/** `room` is how far it may travel: 1 outside, little in a jar. */
type Clip = (n: Bones, t: number, room: number) => void;
export interface Body { pieces: Record<string, Piece>; idle: Clip; act: Clip; escape: Clip; hat: { on: string; at: Point; size?: number } }
export type ClipName = 'idle' | 'act' | 'escape';

interface Shape { geometry: BufferGeometry; names: string[]; pieces: Record<string, Piece>; home: Vector3[]; middle: number }
const shapes = new Map<string, Shape>();
/** Every shape is made once, however many bugs wear it. */
export const shapeOf = (key: string, make: () => Record<string, Piece>): Shape => {
  const old = shapes.get(key);
  if (old) return old;
  const pieces: Record<string, Piece> = { root: {}, body: { in: 'root' }, ...make() };
  const names = Object.keys(pieces);
  const home: Vector3[] = [];
  names.forEach((name) => {
    const { at = [0, 0, 0], in: up = 'body' } = pieces[name];
    home.push(new Vector3(...at).add(name === 'root' ? new Vector3() : home[names.indexOf(name === 'body' ? 'root' : up)]));
  });
  const { geometry, skin, weight } = joined(names.flatMap((name, bone) => {
    const { parts, bend } = pieces[name];
    return parts ? [{ parts, off: home[bone], bone, bend: bend && ((p: Vector3) => bend(p).map(([to, k]): [number, number] => [names.indexOf(to), k])) }] : [];
  }));
  geometry.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(skin), 4));
  geometry.setAttribute('skinWeight', new BufferAttribute(new Float32Array(weight), 4));
  geometry.computeBoundingBox();
  const { min: low, max: high } = geometry.boundingBox!;
  const shape = { geometry, names, pieces, home, middle: (low.x + high.x) / 2 };
  shapes.set(key, shape);
  return shape;
};

const nothing = () => {};
/** A body that moves. `group` is where the world puts it; the clips move the bones inside. */
export class Rig {
  readonly group = new Group();
  readonly bones: Bones = {};
  readonly mesh: SkinnedMesh;
  /** The names of the eyes. */
  readonly eyes: string[];
  /** Its middle from left to right, to stand well in a jar. */
  readonly middle: number;
  private rest: { bone: Bone; at: Vector3; gone: boolean; p: Vector3; q: Quaternion; s: Vector3 }[];
  private clip = '';
  private last = 0;
  private blend = 1;

  constructor(shape: Shape, material: MeshStandardMaterial, private body: Pick<Body, ClipName | 'hat'> | null = null) {
    this.mesh = new SkinnedMesh(shape.geometry, material);
    this.rest = shape.names.map((name) => {
      const bone = this.bones[name] = new Bone();
      const { at = [0, 0, 0], in: up = 'body', gone = false } = shape.pieces[name];
      bone.position.set(...at);
      (name === 'root' ? this.mesh : this.bones[name === 'body' ? 'root' : up]).add(bone);
      return { bone, at: bone.position.clone(), gone, p: new Vector3(), q: new Quaternion(), s: new Vector3() };
    });
    this.mesh.bind(new Skeleton(this.rest.map(({ bone }) => bone), shape.home.map((at) => new Matrix4().makeTranslation(-at.x, -at.y, -at.z))), new Matrix4());
    // Its real size changes all the time. A generous guess is enough to skip it when it is off the screen.
    this.mesh.boundingSphere = new Sphere(new Vector3(0, 0.5, 0), 1.6);
    this.mesh.castShadow = true;
    // A click is caught by a simple box around it.
    this.mesh.raycast = nothing;
    this.eyes = shape.names.filter((name) => shape.pieces[`${name}Lid`]);
    this.middle = shape.middle;
    this.group.add(this.mesh);
    this.reset();
  }

  reset() {
    for (const { bone, at, gone } of this.rest) { bone.position.copy(at); bone.rotation.set(0, 0, 0); bone.scale.setScalar(gone ? 0.001 : 1); }
    for (const name of this.eyes) lid(this.bones, name, 1);
  }

  /** Shows a moment of a clip. A new clip starts softly from the pose before it. */
  play(name: ClipName, t: number, dt: number, room = 1) {
    if (name !== this.clip || t < this.last - 0.2) {
      if (this.clip) { this.keep(); this.blend = 0; }
      this.clip = name;
    }
    this.last = t;
    this.reset();
    this.body?.[name](this.bones, t, room);
    if (this.blend < 1) this.ease(dt / 0.16);
  }
  private keep() { for (const { bone, p, q, s } of this.rest) { p.copy(bone.position); q.copy(bone.quaternion); s.copy(bone.scale); } }
  private ease(step: number) {
    this.blend = min(1, this.blend + step);
    const back = 1 - smooth(this.blend);
    for (const { bone, p, q, s } of this.rest) { bone.position.lerp(p, back); bone.quaternion.slerp(q, back); bone.scale.lerp(s, back); }
  }

  /** Turns the eyes, `much` is how strongly it wins over the clip. */
  look(yaw: number, pitch: number, much = 1) {
    for (const name of this.eyes) { const { rotation } = this.bones[name]; rotation.set(mix(rotation.x, pitch, much), mix(rotation.y, yaw, much), 0); }
  }
  /** 0 shut, 1 open, more is a shock. */
  lids(open: number, tilt = 0) { for (const name of this.eyes) lid(this.bones, name, open, tilt); }
  pupils(size: number) { for (const name of this.eyes) this.bones[`${name}In`].scale.setScalar(size); }
  /** Eyes that turn in circles, each its own way. */
  dizzy(time: number, much: number) {
    this.eyes.forEach((name, i) => { const { rotation } = this.bones[name]; rotation.x = mix(rotation.x, 0.5 * sin(time * 11 + i * 2), much); rotation.y = mix(rotation.y, 0.6 * cos(time * 11 + i * 2), much); });
  }
  /** Where a lid sits when it is a hat. */
  get hat() { return this.body!.hat; }
}

// ---------------------------------------------------------------- faces
const lid = (n: Bones, eye: string, open: number, tilt = 0) => n[`${eye}Lid`].rotation.set(1.3 - 2.1 * open, 0, tilt);
export const lids = (n: Bones, eyes: string[], open: number, tilt = 0) => { for (const eye of eyes) lid(n, eye, open, tilt); };
export const say = (n: Bones, mouth: string, open: number) => n[mouth].scale.set(1 + 0.25 * open, 0.16 + 0.84 * open, 1);
/** Grows thinner when it grows taller, like anything soft. */
export const squash = (bone: { scale: Vector3 }, k: number) => bone.scale.set(1 + k * 0.5, 1 - k, 1 + k * 0.5);

/** A white ball with a pupil, and a lid that can be sleepy, sly or shocked. */
export const eye = (name: string, r: number, at: Point, up: string, skin: string, edge: string): Record<string, Piece> => ({
  [name]: { at, in: up, parts: [[ball(r), WHITE, undefined, undefined, undefined, 0.16]] },
  [`${name}In`]: { at: [0, 0, r * 0.7], in: name, parts: [[ball(r * 0.55, 14), INK], [ball(r * 0.17, 8), '#ffffff', [r * 0.2, r * 0.24, r * 0.46], undefined, undefined, 0.9], [ball(r * 0.08, 6), '#ffffff', [-r * 0.17, -r * 0.2, r * 0.48], undefined, undefined, 0.6]] },
  [`${name}Lid`]: { at, in: up, parts: [[new SphereGeometry(r * 1.1, corners(16), corners(7, 4), 0, TAU, 0, PI / 2), skin], [ring(r * 1.1, r * 0.085), edge, undefined, [PI / 2, 0, 0]]] },
});
/** A half-round mouth. Closed it is a small smile. */
export const mouth = (name: string, r: number, at: Point, up: string): Record<string, Piece> => ({
  [name]: { at, in: up, parts: [[new SphereGeometry(r, corners(14), corners(8, 4), 0, TAU, PI / 2, PI / 2), INK, undefined, undefined, [1, 1.15, 0.45]], [cyl(r, r, 0.004), INK, undefined, undefined, [1, 1, 0.45]], [ball(r * 0.55, 10), TONGUE, [0, -r * 0.75, r * 0.12], undefined, [1, 0.6, 0.5]]] },
});

// ---------------------------------------------------------------- all of them
/** The Doubles: two balls grown together. The right one repeats the left one 0.35 seconds later. */
const LATE = 0.35;
const doubles = (c: Tones, more: Record<string, Piece>): Record<string, Piece> => {
  const half = (s: number): Part[] => [[ball(0.18, 34), c.main, [s * 0.14, 0.26, 0]], [ball(0.15, 34), c.light, [s * 0.145, 0.225, 0.052], [0.25, 0, 0], [0.93, 0.8, 0.94]]];
  const leg = (x: number, up: string): Piece => ({ at: [x, 0.14, 0.02], in: up, parts: [[cap(0.034, 0.09), c.dark, [0, -0.055, 0]], [ball(0.046, 10), c.dark, [0, -0.112, 0.02], undefined, [1, 0.62, 1.35]]] });
  return {
    L: { parts: half(-1) }, R: { parts: half(1) },
    ...eye('eyeL', 0.078, [-0.15, 0.35, 0.145], 'L', c.main, c.dark), ...eye('eyeR', 0.078, [0.15, 0.35, 0.145], 'R', c.main, c.dark),
    ...mouth('mouthL', 0.036, [-0.15, 0.235, 0.183], 'L'), ...mouth('mouthR', 0.036, [0.15, 0.235, 0.183], 'R'),
    legA: leg(-0.215, 'L'), legB: leg(-0.075, 'L'), legC: leg(0.075, 'R'), legD: leg(0.215, 'R'), ...more,
  };
};
const twin = (t: number, tell: (side: 'L' | 'R', t: number) => void) => { tell('L', t); tell('R', t - LATE); };
const paddle = (n: Bones, t: number, much: number) => { [n.legA, n.legB, n.legC, n.legD].forEach((leg, i) => { leg.rotation.x = much * sin(t + i * 2.1); }); };

const BODIES: Record<string, (c: Tones) => Body> = {
  /** Asks, hears nothing, asks again. */
  'twice/lost-answer': (c) => ({
    pieces: doubles(c, {
      horn: { at: [0.17, 0.42, 0], in: 'R', parts: [[cyl(0.25, 0.035, 0.42, true, 26), SUN, [0, 0.27, 0]], [ring(0.25, 0.026), '#d99a12', [0, 0.48, 0], [PI / 2, 0, 0]], [ring(0.125, 0.012), '#d99a12', [0, 0.25, 0], [PI / 2, 0, 0]], [ball(0.05, 12), '#d99a12', [0, 0.03, 0]]] },
      wire: { at: [-0.16, 0.43, 0], in: 'L', parts: [[tube([[0, 0, 0], [-0.03, 0.15, 0], [-0.13, 0.2, 0], [-0.2, 0.1, 0]], 0.018), c.dark], [ball(0.045, 12), RED, [-0.2, 0.08, 0], undefined, undefined, 0.35]] },
      parcel: { at: [0, 0.62, 0.12], gone: true, parts: [[box(0.24, 0.19, 0.2), '#c98544'], [box(0.05, 0.2, 0.21), RED], [box(0.25, 0.2, 0.05), RED]] },
    }),
    hat: { on: 'L', at: [-0.14, 0.45, 0] },
    idle(n, t) {
      const u = t % 4;
      twin(t, (s, x) => {
        const shout = hump(x % 4, 2.9, 3.18);
        n[s].position.y = 0.024 * abs(sin(PI * x)) + 0.05 * shout;
        squash(n[s], -0.2 * shout + 0.1 * hump(x % 4, 2.7, 2.92));
        say(n, `mouth${s}`, shout);
        lid(n, `eye${s}`, blink(x, 3.1) * mix(0.86, 1.15, shout));
        n[`eye${s}`].rotation.y = 0.75 * smooth(span(u, 0.3, 0.6)) * (1 - span(u, 2.4, 2.7));
      });
      n.horn.rotation.z = -0.65 - 0.55 * smooth(span(u, 0.3, 0.8)) * (1 - smooth(span(u, 2.3, 2.7))) + 0.12 * wave(t, 1.6);
      n.horn.rotation.y = 0.5 * wave(t, 4);
      n.body.rotation.z = -0.1 * hump(u, 0.4, 2.6);
      n.wire.rotation.z = 0.2 * wave(t, 1.3) + 0.5 * hump(u, 2.9, 3.4);
      paddle(n, t * 9, 0.35 * hump(u, 3.5, 4));
    },
    act(n, t, room) {
      // The same parcel flies out twice, and in between it listens for an answer.
      const throwing = (x: number) => 0.32 * hump(x, 0, 0.16) - 0.34 * hump(x, 0.16, 0.42);
      const deaf = smooth(span(t, 0.45, 0.65)) - smooth(span(t, 1.05, 1.25)) + smooth(span(t, 1.85, 2.05));
      squash(n.body, throwing(t) + throwing(t - 1.2));
      n.body.position.y = 0.14 * (hump(t, 0.16, 0.42) + hump(t, 1.36, 1.62));
      for (const start of [0.16, 1.36]) if (t >= start - 0.1 && t < start + 0.75) {
        const p = span(t, start, start + 0.5);
        n.parcel.scale.setScalar(outBack(span(t, start - 0.1, start + 0.05)) * (1 - span(t, start + 0.62, start + 0.75)));
        n.parcel.position.set(0, 0.62 + 0.5 * sin(PI * p * 0.8) - 0.52 * p * p, 0.12 + 1.15 * room * p);
        n.parcel.rotation.set(5 * p, 1.5 * p, 0);
      }
      const shout = hump(t, 0.14, 0.5) + hump(t, 1.34, 1.7);
      say(n, 'mouthL', shout); say(n, 'mouthR', shout);
      n.horn.rotation.z = -0.65 - 0.75 * deaf; n.body.rotation.z = -0.16 * deaf;
      n.eyeL.rotation.y = n.eyeR.rotation.y = 0.9 * deaf; n.wire.rotation.z = -0.6 * deaf + 0.5 * shout;
      lid(n, 'eyeL', 1 - 0.45 * deaf + 0.2 * shout); lid(n, 'eyeR', 1 + 0.2 * shout);
    },
    escape(n, t) {
      // The horn swings down and becomes a rocket.
      const down = outBack(span(t, 0, 0.4)), up = inCubic(span(t, 0.55, 1.8));
      n.horn.rotation.z = -0.65 - 2.35 * down;
      squash(n.body, 0.32 * hump(t, 0.3, 0.58) - 0.3 * span(t, 0.58, 0.8));
      n.root.position.y = 3.6 * up; n.root.rotation.y = 11 * up;
      n.body.position.x = 0.03 * sin(70 * t) * span(t, 0.4, 0.5) * (1 - up);
      lids(n, ['eyeL', 'eyeR'], 1.2); say(n, 'mouthL', span(t, 0.5, 0.6)); say(n, 'mouthR', span(t, 0.6, 0.7));
      paddle(n, t * 20, 0.8 * down);
    },
  }),

  /** Slow to open? Here is the same letter again. */
  'twice/repeat-message': (c) => ({
    pieces: doubles(c, {
      mail: { at: [0, 0.44, 0], parts: [
        [rod([-0.2, -0.08, 0], [-0.24, 0.22, 0], 0.028), c.dark], [rod([0.2, -0.08, 0], [0.24, 0.22, 0], 0.028), c.dark], [ball(0.045, 10), c.main, [-0.24, 0.22, 0.04]], [ball(0.045, 10), c.main, [0.24, 0.22, 0.04]],
        [box(0.76, 0.44, 0.06), PAPER, [0, 0.4, 0]], [box(0.45, 0.018, 0.012), '#c9a56a', [-0.18, 0.5, 0.032], [0, 0, -0.52]], [box(0.45, 0.018, 0.012), '#c9a56a', [0.18, 0.5, 0.032], [0, 0, 0.52]], [ball(0.062), RED, [0, 0.39, 0.03], undefined, [1, 1, 0.45]],
      ] },
      fist: { at: [0.33, 0.27, 0.1], in: 'R', parts: [[rod([-0.08, 0, 0], [0.03, 0.04, 0.06], 0.026), c.dark], [ball(0.065, 14), c.main, [0.05, 0.05, 0.09]]] },
    }),
    hat: { on: 'mail', at: [0, 0.6, 0] },
    idle(n, t) {
      const u = t % 2.4;
      const knock = hump(u, 0, 0.12) + hump(u, 0.18, 0.3) + hump(u, 0.9, 1.02) + hump(u, 1.08, 1.2);
      twin(t, (s, x) => { n[s].position.y = 0.025 * abs(sin(PI * 1.5 * x)); lid(n, `eye${s}`, blink(x, 2.7) * 0.95); say(n, `mouth${s}`, 0.5 * hump(x % 2.4, 1.3, 1.6)); });
      n.fist.position.z = 0.1 + 0.11 * knock; n.fist.scale.setScalar(1 + 0.15 * knock);
      // It taps its foot while it waits, and leans out from behind the letter to see if you come.
      const lean = hump(u, 1.25, 2.3);
      n.mail.rotation.z = 0.07 * wave(t, 1.6) - 0.12 * lean; n.body.rotation.z = 0.06 * wave(t, 1.6) + 0.1 * lean;
      n.eyeL.rotation.set(-0.12, 0.5 * lean, 0); n.eyeR.rotation.set(-0.12, 0.5 * lean, 0);
      n.legA.rotation.x = -0.6 * abs(sin(9 * t)) * (1 - lean);
    },
    act(n, t) {
      const slam = (x: number) => inCubic(span(x, 0.12, 0.3)) - outCubic(span(x, 0.62, 0.9));
      const hit = (x: number) => hump(x, 0.28, 0.5);
      const k = slam(t) + slam(t - 1.2);
      n.mail.rotation.x = 1.5 * k - 0.35 * (hump(t, 0, 0.16) + hump(t, 1.2, 1.36));
      squash(n.body, 0.2 * (hit(t) + hit(t - 1.2)) - 0.12 * (hump(t, 0, 0.2) + hump(t, 1.2, 1.4)));
      n.body.position.y = 0.1 * (hump(t, 0.04, 0.26) + hump(t, 1.24, 1.46));
      n.eyeL.rotation.x = n.eyeR.rotation.x = -0.35 + 0.7 * k;
      lids(n, ['eyeL', 'eyeR'], 1 + 0.25 * k, 0); say(n, 'mouthL', k); say(n, 'mouthR', k);
      n.fist.position.z = 0.1 + 0.1 * (hump(t, 0.92, 1.02) + hump(t, 1.06, 1.16) + hump(t, 2.12, 2.22) + hump(t, 2.26, 2.36));
    },
    escape(n, t, room) {
      // The letter becomes a hang-glider.
      const p = outBack(span(t, 0, 0.35)), g = span(t, 0.42, 1.8);
      n.mail.rotation.x = 1.35 * p; squash(n.body, 0.28 * hump(t, 0.18, 0.46) - 0.12 * p);
      n.root.position.y = 0.95 * outCubic(span(t, 0.42, 0.85)) + 0.22 * sin(7 * g) + 1.3 * g * g; n.root.position.x = 3.2 * room * g * g;
      n.body.rotation.z = 0.3 * sin(6 * g) - 0.3 * g; paddle(n, t * 22, 0.9 * p);
      lids(n, ['eyeL', 'eyeR'], 1.1); say(n, 'mouthL', p); say(n, 'mouthR', p);
    },
  }),

  /** Sleeps all day, wakes at closing, collects from everybody. */
  'twice/closing-time': (c) => ({
    pieces: doubles(c, {
      hose: { at: [-0.2, 0.27, 0.08], in: 'L', parts: [[tube([[0, 0, 0], [-0.16, 0.2, 0], [-0.33, 0.3, 0], [-0.42, 0.12, 0], [-0.42, -0.06, 0]], 0.05, 26), '#47707f'], ...[0.12, 0.3, 0.55, 0.78].map((k, i): Part => [ring(0.052, 0.011), '#24434f', ([[-0.09, 0.13, 0], [-0.25, 0.275, 0], [-0.395, 0.23, 0], [-0.42, 0.04, 0]] as Point[])[i], [PI / 2, [-0.8, -1.1, -0.35, 0][i] * 0.9, 0], [1, 1, 1 + k * 0.01]]), [cyl(0.05, 0.15, 0.13), SUN, [-0.42, -0.16, 0]], [ring(0.15, 0.022), '#d99a12', [-0.42, -0.22, 0], [PI / 2, 0, 0]]] },
      hatcap: { at: [0.16, 0.4, -0.01], in: 'R', parts: [[cone(0.155, 0.34), '#3f6fd8', [0.05, 0.17, 0], [0, 0, -0.35]], [ring(0.135, 0.036), '#ffffff', [0, 0.025, 0], [PI / 2 - 0.1, -0.2, 0]], [ball(0.055, 12), '#ffffff', [0.125, 0.35, 0]]] },
      gulp: { at: [-0.62, 0.39, 0.08], gone: true, parts: [[ball(0.088, 14), '#47707f']] },
      dream: { at: [0.16, 0.27, 0.2], in: 'R', gone: true, parts: [[ball(0.05, 14), '#bfe9ff', undefined, undefined, undefined, 0.25]] },
    }),
    hat: { on: 'L', at: [-0.14, 0.44, 0] },
    idle(n, t) {
      const b = wave(t, 3);
      twin(t, (s, x) => { const k = wave(x, 3); n[s].scale.set(1 + 0.03 * k, 1 + 0.07 * k, 1 + 0.04 * k); say(n, `mouth${s}`, 0.35 + 0.3 * k); });
      // One eye opens a little, looks if there is money, and falls shut again.
      lid(n, 'eyeR', 0.12); lid(n, 'eyeL', 0.12 + 0.55 * hump(t % 6, 3.6, 4.9)); n.eyeL.rotation.y = 0.8 * wave(t, 1.1);
      n.hose.rotation.z = 0.05 * b + 0.16 * hump(t % 5, 4, 4.3) - 0.1 * hump(t % 5, 4.3, 4.55); n.hatcap.rotation.z = -0.12 + 0.1 * b;
      const u = t % 3;
      n.dream.scale.setScalar(max(0.001, 1.5 * span(u, 0.3, 1.9) * (u < 1.95 ? 1 : 0)));
    },
    act(n, t) {
      const awake = outBack(span(t, 0.1, 0.3)), on = t > 0.6 && t < 1.95;
      lids(n, ['eyeL', 'eyeR'], 0.12 + 1.15 * awake); n.hatcap.rotation.z = 0.7 * hump(t, 0.1, 0.45); n.hatcap.position.y = 0.4 + 0.16 * hump(t, 0.1, 0.4);
      n.body.position.y = 0.16 * hump(t, 0.1, 0.4);
      n.hose.rotation.z = 0.2 * sin(TAU * 2.5 * t) * awake; n.hose.rotation.y = 0.5 * sin(TAU * 1.3 * t) * awake;
      const u = ((t - 0.6) % 0.34) / 0.34;
      if (on) { n.gulp.scale.setScalar(1 + 0.2 * u); n.gulp.position.set(-0.62 + 0.4 * u, 0.3 + 0.27 * sin(PI * min(1, u * 1.1)), 0.08); }
      // It gets fatter with every coin.
      const full = 0.16 * span(t, 0.7, 1.9) * (1 - outBack(span(t, 2.05, 2.35)));
      n.L.scale.setScalar(1 + full + (on ? 0.1 * hump(u, 0.7, 1) : 0)); n.R.scale.setScalar(1 + full + (on ? 0.1 * hump((u + 0.4) % 1, 0.7, 1) : 0));
      say(n, 'mouthL', hump(t, 1.95, 2.35)); say(n, 'mouthR', hump(t, 2.05, 2.4)); n.body.rotation.z = 0.08 * awake;
      n.eyeL.rotation.y = n.eyeR.rotation.y = -0.6 * awake;
    },
    escape(n, t) {
      // It turns the hose on itself and swallows itself.
      const p = span(t, 0.2, 0.6), q = inCubic(span(t, 0.8, 1.5));
      lids(n, ['eyeL', 'eyeR'], 1.35); n.eyeLIn.scale.setScalar(0.6); n.eyeRIn.scale.setScalar(0.6);
      n.hose.rotation.z = 0.95 * smooth(p); n.body.rotation.z = 15 * q; n.body.position.y = 0.5 * q;
      n.body.scale.setScalar(max(0.001, (1 + 0.25 * hump(t, 0.5, 0.9)) * (1 - q))); say(n, 'mouthL', p); say(n, 'mouthR', p);
    },
  }),

  /** Says yes before you finish the question. Never opens his eyes. */
  'last-one/nobody-checks': (c) => {
    const shut = (x: number): Piece => ({ at: [x, 0.61, 0.165], parts: [[ball(0.075, 16), '#cdf25c'], [ring(0.057, 0.0135, PI), INK, [0, 0.014, 0.056], [0, 0, PI]]] });
    return {
      pieces: {
        trunk: { parts: [
          [cap(0.21, 0.24, 32), c.main, [0, 0.44, 0]], [ball(0.19, 36), c.light, [0, 0.355, 0.055], undefined, [0.9, 0.92, 0.92]], [cyl(0.235, 0.19, 0.1), '#2a50b4', [0, 0.79, 0]], [ball(0.235, 20), '#2a50b4', [0, 0.835, 0], undefined, [1, 0.22, 1]],
          [cyl(0.2, 0.23, 0.028), INK, [0, 0.735, 0.07]], [ball(0.048, 12), SUN, [0, 0.8, 0.215], undefined, [1, 1, 0.5], 0.2], [ring(0.212, 0.016), SUN, [0, 0.752, 0], [PI / 2, 0, 0]],
        ] },
        smile: { at: [0, 0.505, 0.217], parts: [[ring(0.075, 0.0145, PI), INK, undefined, [0, 0, PI]]] },
        ...mouth('mouth', 0.07, [0, 0.5, 0.205], 'body'),
        shutL: shut(-0.087), shutR: shut(0.087),
        off: { at: [-0.2, 0.47, 0], parts: [[rod([0, 0, 0], [-0.1, -0.16, 0.06], 0.034), c.dark], [ball(0.05, 10), c.dark, [-0.11, -0.19, 0.07]]] },
        arm: { at: [0.2, 0.5, 0.02], parts: [[rod([0, 0, 0], [0.24, 0.3, 0], 0.038), c.dark]] },
        stamp: { at: [0.24, 0.3, 0], in: 'arm', parts: [[ball(0.08), '#d99250', [0.06, 0.38, 0]], [cyl(0.035, 0.05, 0.24), '#c98544', [0.06, 0.24, 0]], [box(0.36, 0.13, 0.24), '#c98544', [0.06, 0.1, 0]], [box(0.38, 0.05, 0.26), RED, [0.06, 0.02, 0]]] },
        legL: { at: [-0.1, 0.16, 0.02], parts: [[cap(0.05, 0.07), c.dark, [0, -0.07, 0]], [ball(0.062, 12), c.dark, [0, -0.125, 0.03], undefined, [1, 0.6, 1.4]]] },
        legR: { at: [0.1, 0.16, 0.02], parts: [[cap(0.05, 0.07), c.dark, [0, -0.07, 0]], [ball(0.062, 12), c.dark, [0, -0.125, 0.03], undefined, [1, 0.6, 1.4]]] },
      },
      hat: { on: 'body', at: [0, 0.86, 0], size: 0.72 },
      idle(n, t) {
        const u = t % 2, yes = hump(u, 0, 0.22) + hump(u, 0.26, 0.48);
        n.body.rotation.x = 0.24 * yes; n.body.rotation.z = 0.05 * wave(t, 4); squash(n.body, 0.05 * yes + 0.025 * wave(t, 1.4));
        n.arm.rotation.z = 0.1 * wave(t, 2) - 0.12 * yes; n.stamp.rotation.z = -0.1 * wave(t, 2);
        n.off.rotation.z = -0.1 - 0.25 * hump(t % 6, 4.2, 5.4); n.off.rotation.x = -2.1 * hump(t % 6, 4.2, 5.4);
        n.mouth.scale.setScalar(0.001); n.smile.scale.setScalar(1 + 0.12 * yes);
        n.legL.rotation.x = -0.35 * abs(sin(5 * t)) * span(u, 1, 1.1) * (1 - span(u, 1.8, 1.9));
      },
      act(n, t) {
        // Stamp, stamp, stamp. He never looks what is on the paper.
        const hit = (x: number) => inCubic(span(x, 0, 0.1)) - outBack(span(x, 0.2, 0.52));
        const k = hit(t - 0.3) + hit(t - 0.9) + hit(t - 1.5);
        n.arm.rotation.z = -1.7 * k + 0.35 * (hump(t, 0.1, 0.32) + hump(t, 0.72, 0.92) + hump(t, 1.32, 1.52)); n.stamp.rotation.z = -n.arm.rotation.z;
        squash(n.body, 0.16 * max(0, k)); n.body.rotation.z = -0.12 * k; n.body.rotation.x = 0.26 * hump(t % 0.6, 0.3, 0.55) * (t < 1.9 ? 1 : 0);
        n.off.rotation.z = -0.9 * hump(t, 1.9, 2.4); n.off.rotation.x = -1.2 * hump(t, 1.9, 2.4);
        const yes = hump(t, 1.85, 2.35); n.smile.scale.setScalar(max(0.001, 1 - 2 * yes)); if (yes > 0.05) say(n, 'mouth', yes); else n.mouth.scale.setScalar(0.001);
      },
      escape(n, t, room) {
        // He marches off with his eyes shut, straight into a wall. Then the other way.
        const g = span(t, 0.3, 1.8), bang = t > 1.05;
        n.mouth.scale.setScalar(0.001); n.arm.rotation.z = 0.4 * outBack(span(t, 0, 0.25)); n.stamp.rotation.z = -n.arm.rotation.z;
        n.root.rotation.y = 1.3 * outCubic(span(t, 0.1, 0.35)) - 2.6 * outBack(span(t, 1.18, 1.42));
        n.root.position.x = room * (1.1 * span(t, 0.35, 1.05) - 0.16 * outCubic(span(t, 1.05, 1.2)) - 3.6 * inCubic(span(t, 1.38, 1.8)));
        n.root.position.y = 0.08 * abs(sin(TAU * 3.4 * t)) * (g > 0 ? 1 : 0);
        squash(n.body, bang ? 0.5 * hump(t, 1.05, 1.28) : 0);
        n.legL.rotation.x = 0.8 * sin(TAU * 3.4 * t) * (g > 0 ? 1 : 0); n.legR.rotation.x = -n.legL.rotation.x; n.off.rotation.x = n.legR.rotation.x;
      },
    };
  },

  /** You look for your card. She is already in. */
  'last-one/during-payment': (c) => ({
    pieces: {
      low: { at: [0, 0.1, 0] },
      mid: { at: [0, 0.34, 0], in: 'low' },
      top: { at: [0, 0.32, 0], in: 'mid' },
      trunk: {
        parts: [[tube([[0, 0.06, 0], [-0.09, 0.26, 0], [0.09, 0.52, 0], [-0.05, 0.78, 0], [0.02, 0.98, 0]], 0.077, 34), c.main], [ball(0.084), c.main, [0, 0.06, 0]]],
        bend: ({ y }) => { const [a, b, d] = [smooth(span(y, 0.02, 0.22)), smooth(span(y, 0.3, 0.56)), smooth(span(y, 0.62, 0.86))]; return [['body', 1 - a], ['low', a * (1 - b)], ['mid', a * b * (1 - d)], ['top', a * b * d]]; },
      },
      shoeL: { at: [0.02, 0.035, 0.06], parts: [[cone(0.05, 0.22), c.dark, [0.09, 0, 0], [0, 0, -PI / 2]], [ball(0.05, 10), c.dark, undefined, undefined, [1, 0.8, 1]]] },
      shoeR: { at: [0.02, 0.035, -0.06], parts: [[cone(0.05, 0.22), c.dark, [0.09, 0, 0], [0, 0, -PI / 2]], [ball(0.05, 10), c.dark, undefined, undefined, [1, 0.8, 1]]] },
      arm: { at: [0.08, 0.1, 0.02], in: 'mid', parts: [[rod([0, 0, 0], [0.12, -0.12, 0.06], 0.022), c.dark], [rod([0.12, -0.12, 0.06], [0.21, -0.02, 0.08], 0.022), c.dark], [ball(0.03, 8), c.dark, [0.22, 0, 0.08]]] },
      purse: { at: [0.13, -0.13, 0.06], in: 'arm', parts: [[ball(0.07, 14), RED, [0, -0.11, 0], undefined, [1, 0.85, 0.5]], [ring(0.05, 0.009), SUN, [0, -0.05, 0]], [ball(0.016, 8), SUN, [0, -0.07, 0.036]]] },
      head: { at: [0.03, 0.24, 0], in: 'top', parts: [[ball(0.128, 20), c.main], [cone(0.046, 0.38), c.dark, [0.28, -0.03, 0], [0, 0, -PI / 2 - 0.06]], [ball(0.052, 12), RED, [-0.1, 0.12, -0.02]], [ball(0.052, 12), RED, [-0.16, 0.06, -0.02]], [ball(0.04, 10), RED, [-0.04, 0.15, -0.02]]] },
      ...eye('eyeL', 0.058, [-0.035, 0.03, 0.1], 'head', c.main, c.dark), ...eye('eyeR', 0.058, [0.068, 0.03, 0.095], 'head', c.main, c.dark),
    },
    hat: { on: 'head', at: [0, 0.12, 0], size: 0.5 },
    idle(n, t) {
      // She dances like a snake and always looks if nobody is watching.
      n.low.rotation.z = 0.12 * wave(t, 2.6); n.mid.rotation.z = -0.2 * wave(t, 2.6, 0.35); n.top.rotation.z = 0.24 * wave(t, 2.6, 0.7);
      const turn = clamp(5 * wave(t, 3), -1, 1);
      n.head.rotation.set(0, 0.6 * turn, -n.top.rotation.z * 0.6); n.body.scale.y = 1 + 0.03 * wave(t, 1.3);
      lids(n, ['eyeL', 'eyeR'], 0.62 * blink(t, 2.9), -0.12); n.eyeL.rotation.y = n.eyeR.rotation.y = 0.3 * turn;
      n.purse.rotation.z = 0.4 * wave(t, 1.3); n.shoeL.rotation.z = 0.5 * abs(sin(6 * t)) * span(t % 5, 3, 3.1) * (1 - span(t % 5, 4.4, 4.5));
    },
    act(n, t, room) {
      const lean = outCubic(span(t, 0, 0.3)) - span(t, 0.45, 0.6), thin = outCubic(span(t, 0.45, 0.65)) - outBack(span(t, 1.15, 1.42)), sat = outBack(span(t, 1.2, 1.5)) - smooth(span(t, 2.2, 2.4));
      n.low.rotation.z = -0.3 * lean; n.mid.rotation.z = -0.3 * lean + 0.55 * sat; n.top.rotation.z = -0.2 * lean - 0.75 * sat;
      n.body.scale.set(max(0.2, 1 - 0.82 * thin), 1 + 0.16 * thin - 0.22 * sat, max(0.3, 1 - 0.4 * thin));
      n.root.position.x = 0.75 * room * (outCubic(span(t, 0.65, 1.15)) - (room < 1 ? smooth(span(t, 2.1, 2.4)) : 0));
      n.head.rotation.y = -1.1 * hump(t, 1.55, 2.3); n.arm.rotation.z = 0.8 * sat; n.purse.rotation.z = 1.2 * sin(18 * t) * hump(t, 1.2, 2);
      lids(n, ['eyeL', 'eyeR'], 0.62 + 0.55 * lean + 0.3 * thin - 0.5 * hump(t, 1.55, 2.2), -0.12);
    },
    escape(n, t, room) {
      // Flat like a letter, and gone under the door.
      const f = outCubic(span(t, 0.2, 0.45)), g = inCubic(span(t, 0.5, 1.8));
      n.body.rotation.z = -1.45 * f; n.body.scale.set(1, 1 + 0.6 * hump(t, 0.5, 1.6), 1 - 0.6 * f); n.body.position.y = 0.05 * f; n.root.position.x = 3.2 * room * g;
      n.low.rotation.z = 0.35 * sin(20 * t) * f; n.mid.rotation.z = -0.5 * sin(20 * t - 0.8) * f; n.top.rotation.z = 0.4 * sin(20 * t - 1.6) * f + 0.3 * f;
      lids(n, ['eyeL', 'eyeR'], 1.1);
    },
  }),

  /** Two heads that never talk to each other. */
  'last-one/phone-bookings': (c) => {
    const neck = (s: number, name: string): Piece => ({
      parts: [[tube([[0, 0.36, 0], [s * 0.1, 0.52, 0], [s * 0.24, 0.62, 0], [s * 0.3, 0.76, 0]], 0.06, 20), c.main]],
      bend: ({ x, y }) => { const k = smooth(span(Math.hypot(x, y - 0.38), 0.02, 0.3)); return [['body', 1 - k], [name, k]]; },
    });
    const list = (s: number): Piece => ({ at: [s * 0.15, 0.36, 0.06], parts: [[rod([0, 0, 0], [s * 0.15, -0.06, 0.06], 0.026), c.dark], [ball(0.036, 10), c.dark, [s * 0.15, -0.06, 0.07]], [box(0.18, 0.24, 0.018), PAPER, [s * 0.2, -0.02, 0.09]], [box(0.08, 0.035, 0.03), INK, [s * 0.2, 0.1, 0.09]], ...[0.045, 0.005, -0.035, -0.075].map((y): Part => [box(0.12, 0.012, 0.006), s < 0 ? RED : '#3f8fd8', [s * 0.2, y, 0.101]])] });
    const leg = (x: number): Piece => ({ at: [x, 0.16, 0.02], parts: [[cap(0.045, 0.07), c.dark, [0, -0.07, 0]], [ball(0.056, 12), c.dark, [0, -0.128, 0.03], undefined, [1, 0.6, 1.4]]] });
    return {
      pieces: {
        trunk: { parts: [[cap(0.15, 0.12, 30), c.main, [0, 0.3, 0]], [ball(0.14, 34), c.light, [0, 0.275, 0.034], undefined, [0.88, 1, 0.92]]] },
        neckL: { at: [0, 0.38, 0] }, neckR: { at: [0, 0.38, 0] }, tubeL: neck(-1, 'neckL'), tubeR: neck(1, 'neckR'),
        headL: { at: [-0.31, 0.44, 0], in: 'neckL', parts: [[ball(0.145, 20), c.main], [tube([[-0.16, 0.08, 0], [-0.1, 0.19, 0], [0.1, 0.19, 0], [0.16, 0.08, 0]], 0.034), RED], [ball(0.07, 14), RED, [-0.165, 0.04, 0], undefined, [0.7, 1, 1]], [ball(0.07, 14), RED, [0.165, 0.04, 0], undefined, [0.7, 1, 1]]] },
        headR: { at: [0.31, 0.44, 0], in: 'neckR', parts: [[ball(0.145, 20), c.main], [box(0.3, 0.22, 0.03), '#24434f', [0, 0.27, 0]], [box(0.25, 0.17, 0.034), '#9fe7ff', [0, 0.27, 0], undefined, undefined, 0.35], [box(0.16, 0.02, 0.038), '#3f8fd8', [-0.02, 0.31, 0]], [box(0.19, 0.02, 0.038), '#3f8fd8', [0, 0.27, 0]], [box(0.1, 0.02, 0.038), '#3f8fd8', [-0.05, 0.23, 0]], [cyl(0.02, 0.02, 0.08), '#24434f', [0, 0.14, 0]]] },
        listL: list(-1), listR: list(1), legL: leg(-0.08), legR: leg(0.08),
        ...eye('eyeA', 0.053, [-0.052, 0.025, 0.117], 'headL', c.main, c.dark), ...eye('eyeB', 0.053, [0.052, 0.025, 0.117], 'headL', c.main, c.dark),
        ...eye('eyeC', 0.053, [-0.052, 0.025, 0.117], 'headR', c.main, c.dark), ...eye('eyeD', 0.053, [0.052, 0.025, 0.117], 'headR', c.main, c.dark),
        ...mouth('mouthL', 0.034, [0, -0.05, 0.133], 'headL'), ...mouth('mouthR', 0.034, [0, -0.05, 0.133], 'headR'),
      },
      hat: { on: 'headL', at: [0, 0.2, 0], size: 0.56 },
      idle(n, t) {
        const [l, r] = [wave(t, 1.7), wave(t, 2.3)];
        n.neckL.rotation.z = 0.08 * l; n.neckR.rotation.z = -0.08 * r; n.headL.rotation.set(0.1 * wave(t, 0.85), -0.6 + 0.15 * l, 0); n.headR.rotation.set(0, 0.6 + 0.15 * r, 0.05 * r);
        lids(n, ['eyeA', 'eyeB'], blink(t, 2.6) * 0.8); lids(n, ['eyeC', 'eyeD'], blink(t, 3.7, 1) * 0.95);
        // One talks into the phone, the other one types. Neither hears the other.
        say(n, 'mouthL', 0.7 * abs(sin(7 * t)) * span(t % 3, 0.2, 0.3) * (1 - span(t % 3, 1.9, 2))); n.listR.rotation.z = 0.05 * sin(26 * t) * (t % 4 < 2 ? 1 : 0); n.listL.rotation.z = -0.06 * l;
        squash(n.body, 0.02 * wave(t, 1.9));
      },
      act(n, t) {
        const up = outBack(span(t, 1.15, 1.35)), turn = outCubic(span(t, 1.5, 1.68)) - outCubic(span(t, 2.1, 2.3));
        n.headL.rotation.set(0.4 * hump(t, 0.1, 0.6), -0.6 + 1.7 * turn, 0); n.headR.rotation.set(0.4 * hump(t, 0.55, 1.05), 0.6 - 1.7 * turn, 0);
        n.listL.rotation.z = -0.14 * sin(40 * t) * hump(t, 0.1, 0.6) - 1 * up; n.listR.rotation.z = 0.14 * sin(40 * t) * hump(t, 0.55, 1.05) + 1 * up;
        n.neckL.rotation.z = 0.12 * up - 0.12 * turn; n.neckR.rotation.z = -n.neckL.rotation.z; n.body.position.y = 0.1 * hump(t, 1.12, 1.4);
        lids(n, ['eyeA', 'eyeB', 'eyeC', 'eyeD'], 0.9 + 0.5 * turn); for (const e of ['eyeA', 'eyeB', 'eyeC', 'eyeD']) n[e].scale.setScalar(1 + 0.3 * turn);
        say(n, 'mouthL', up * (1 - turn) + turn * 0.6); say(n, 'mouthR', up * (1 - turn) + turn * 0.6);
      },
      escape(n, t, room) {
        const pull = sin(TAU * 3 * t) * span(t, 0, 0.15) * (1 - span(t, 0.85, 0.95)), g = inCubic(span(t, 0.95, 1.8));
        n.body.position.x = 0.12 * pull; n.neckL.rotation.z = 0.25 * max(0, pull); n.neckR.rotation.z = 0.25 * min(0, pull); n.body.scale.set(1 + 0.2 * abs(pull), 1 - 0.12 * abs(pull), 1);
        n.headL.rotation.y = -1; n.headR.rotation.y = 1 - 2 * span(t, 0.85, 0.95); n.root.position.x = -3.2 * room * g; n.root.position.y = 0.1 * abs(sin(TAU * 4 * t)) * span(t, 0.95, 1); n.body.rotation.z = 0.25 * span(t, 0.9, 1.1);
        n.legL.rotation.x = 0.9 * sin(28 * t) * span(t, 0.1, 0.2); n.legR.rotation.x = -n.legL.rotation.x; say(n, 'mouthL', 1); say(n, 'mouthR', 1); lids(n, ['eyeA', 'eyeB', 'eyeC', 'eyeD'], 1.15);
      },
    };
  },

  /** Lovely by day. In the evening it is already tomorrow. */
  'wrong-day/evening-visits': (c) => ({
    pieces: {
      disc: { at: [0, 0.44, 0], parts: [
        [cyl(0.25, 0.25, 0.13, false, 30), c.main, undefined, [PI / 2, 0, 0]], [ring(0.235, 0.034), c.dark, [0, 0, 0.065]], [ring(0.235, 0.034), c.dark, [0, 0, -0.065]],
      ] },
      feelL: { at: [-0.08, 0.22, 0], in: 'disc', parts: [[tube([[0, 0, 0], [-0.02, 0.16, 0], [-0.14, 0.22, 0], [-0.2, 0.14, 0]], 0.018), c.dark], [ball(0.038, 10), c.light, [-0.2, 0.13, 0], undefined, undefined, 0.2]] },
      feelR: { at: [0.08, 0.22, 0], in: 'disc', parts: [[tube([[0, 0, 0], [0.02, 0.16, 0], [0.14, 0.22, 0], [0.2, 0.14, 0]], 0.018), c.dark], [ball(0.038, 10), c.light, [0.2, 0.13, 0], undefined, undefined, 0.2]] },
      legL: { at: [-0.09, 0.22, 0], parts: [[cyl(0.017, 0.017, 0.2), c.dark, [0, -0.1, 0]], [ball(0.042, 10), c.dark, [0, -0.19, 0.02], undefined, [1, 0.7, 1.4]]] },
      legR: { at: [0.09, 0.22, 0], parts: [[cyl(0.017, 0.017, 0.2), c.dark, [0, -0.1, 0]], [ball(0.042, 10), c.dark, [0, -0.19, 0.02], undefined, [1, 0.7, 1.4]]] },
      day: { at: [-0.14, 0.47, -0.05], parts: [
        [ball(0.27, 22), '#ffd873', [-0.27, 0.08, 0], [0, 0, -0.35], [1.05, 0.82, 0.1], 0.12], [ball(0.16, 18), '#ffd873', [-0.17, -0.2, 0], [0, 0, 0.5], [1.1, 0.85, 0.14], 0.12], [ball(0.085, 14), '#ff9a3d', [-0.29, 0.1, 0.012], undefined, [1, 1, 0.4], 0.2],
        ...[0, 1, 2, 3, 4, 5, 6, 7].map((i): Part => [box(0.05, 0.018, 0.02), '#ff9a3d', [-0.29 + 0.125 * cos((i * TAU) / 8), 0.1 + 0.125 * sin((i * TAU) / 8), 0.02], [0, 0, (i * TAU) / 8]]),
      ] },
      night: { at: [0.14, 0.47, -0.05], parts: [
        [ball(0.27, 22), '#5540e0', [0.27, 0.08, 0], [0, 0, 0.35], [1.05, 0.82, 0.1]], [ball(0.16, 18), '#5540e0', [0.17, -0.2, 0], [0, 0, -0.5], [1.1, 0.85, 0.14]], [ring(0.07, 0.025, PI * 1.2), SUN, [0.29, 0.1, 0.03], [0, 0, 1.9], undefined, 0.35],
        ...([[0.4, 0.2], [0.2, 0.22], [0.42, 0.06], [0.19, -0.2]] as const).map(([x, y]): Part => [ball(0.018, 8), WHITE, [x, y, 0.028], undefined, undefined, 0.6]),
      ] },
      ...eye('eye', 0.145, [0, 0.015, 0.06], 'disc', c.main, c.dark), ...mouth('mouth', 0.04, [0, -0.158, 0.075], 'disc'),
    },
    hat: { on: 'disc', at: [0, 0.24, 0], size: 0.62 },
    idle(n, t) {
      const f = 0.2 + 0.42 * wave(t, 1.4);
      n.day.rotation.y = f; n.night.rotation.y = -f; n.body.position.y = 0.05 + 0.05 * wave(t, 1.4, 0.35); n.disc.rotation.z = 0.12 * (floor(t) % 2 ? 1 : -1) * (2 * outBack(clamp((t % 1) / 0.22)) - 1);
      n.eye.rotation.y = 0.55 * sin((TAU * tick(t)) / 6); lid(n, 'eye', blink(t, 4, 0.5) * 0.92);
      n.feelL.rotation.z = 0.2 * wave(t, 1.4, 0.5); n.feelR.rotation.z = -0.2 * wave(t, 1.4, 0.6); n.legL.rotation.x = 0.3 * wave(t, 1.4, 0.4); n.legR.rotation.x = 0.3 * wave(t, 1.4, 0.7); say(n, 'mouth', 0.4 * hump(t % 5, 2, 2.6));
    },
    act(n, t) {
      // All day long. And then, snap, it is tomorrow.
      const k = outBack(span(t, 0.7, 0.92)), back = smooth(span(t, 2.1, 2.4));
      n.day.rotation.y = 0.1 + 0.15 * sin(9 * t) * (1 - k) + 1.35 * k * (1 - back); n.night.rotation.y = -1.45 * (1 - k) + 0.15 * k - 0.35 * back * k;
      n.disc.rotation.z = 0.25 * hump(t, 0.4, 0.75) - 0.5 * k * (1 - span(t, 1.9, 2.2)); n.eye.rotation.y = (-0.7 + 1.5 * k) * (1 - back); n.eye.scale.setScalar(1 + 0.2 * hump(t, 0.7, 1.3));
      lid(n, 'eye', mix(0.75, 1.25, span(t, 0.66, 0.8)) - 0.7 * hump(t, 1.5, 2.1)); n.body.position.y = 0.05 + 0.22 * hump(t, 0.7, 1.1); say(n, 'mouth', hump(t, 0.7, 1.5)); n.legL.rotation.x = n.legR.rotation.x = 0.5 * hump(t, 0.7, 1.1);
    },
    escape(n, t, room) {
      const g = t > 0.2 ? 1 : 0, f = 0.75 * sin(TAU * 9 * t), off = inCubic(span(t, 1.35, 1.8));
      n.day.rotation.y = f; n.night.rotation.y = -f; n.root.position.y = 1.5 * outCubic(span(t, 0.2, 1.2)) - 0.3 * hump(t, 1.2, 1.4) + 1.7 * off; n.root.position.x = room * (0.32 * sin(9 * t) * g * (1 - off) + 1.9 * off);
      squash(n.disc, 0.4 * hump(t, 1.2, 1.36)); n.disc.rotation.z = -0.3 * off; lid(n, 'eye', t > 1.18 && t < 1.42 ? 0.3 : 1.15); say(n, 'mouth', span(t, 0.1, 0.2)); n.legL.rotation.x = 0.6 * sin(30 * t); n.legR.rotation.x = -0.6 * sin(30 * t);
    },
  }),

  /** You changed your plans. It did not get the note. */
  'wrong-day/moved-visits': (c) => ({
    pieces: {
      foot: { parts: [[cap(0.085, 0.5), c.light, [0.02, 0.085, 0], [0, 0, PI / 2]], [cone(0.08, 0.2), c.light, [-0.4, 0.06, 0], [0, 0, PI / 2]]] },
      neck: { at: [0.26, 0.09, 0], in: 'foot', parts: [[tube([[-0.02, 0, 0], [0.1, 0.06, 0], [0.135, 0.22, 0], [0.12, 0.42, 0]], 0.058, 20), c.light]] },
      ...mouth('mouth', 0.036, [0.128, 0.215, 0.05], 'neck'),
      shell: { at: [-0.08, 0.42, 0], parts: [
        [cyl(0.28, 0.28, 0.2, false, 32), c.main, undefined, [PI / 2, 0, 0]], [ring(0.262, 0.038), c.dark, [0, 0, 0.09]], [ring(0.262, 0.038), c.dark, [0, 0, -0.09]], [ring(0.15, 0.03), c.dark, [0, 0, 0.1]], [ball(0.062, 14), c.dark, [0, 0, 0.1]],
        ...[0, 1, 2, 3, 4, 5, 6].map((i): Part => [box(0.034, 0.07, 0.03), i ? WHITE : SUN, [0.207 * sin((i * TAU) / 7), 0.207 * cos((i * TAU) / 7), 0.105], [0, 0, (-i * TAU) / 7], undefined, i ? 0.1 : 0.35]),
      ] },
      note: { at: [-0.16, 0.66, 0], parts: [[cyl(0.014, 0.014, 0.34), INK, [0, 0.07, 0]]] },
      flag: { at: [0, 0.22, 0], in: 'note', parts: [[box(0.32, 0.24, 0.012), PAPER, [-0.16, 0, 0]], [box(0.32, 0.06, 0.016), RED, [-0.16, 0.09, 0]], [box(0.2, 0.025, 0.016), '#c9a56a', [-0.16, 0, 0]], [box(0.14, 0.025, 0.016), '#c9a56a', [-0.16, -0.05, 0]]] },
      ...eye('eye', 0.12, [0.115, 0.455, 0], 'neck', c.light, c.dark),
    },
    hat: { on: 'neck', at: [0.115, 0.56, 0], size: 0.5 },
    idle(n, t) {
      const k = tick(t / 1.5) * 1.5;
      n.foot.scale.x = 1 + 0.1 * hump(t % 1.5, 0, 0.4); n.shell.position.x = -0.08 + 0.03 * hump(t % 1.5, 0.1, 0.5); n.flag.rotation.y = 0.35 * sin(5 * t) * (0.4 + 0.6 * wave(t, 5) ** 2); n.note.rotation.z = 0.08 * wave(t, 2.2);
      n.eye.rotation.y = -0.55 + 0.6 * sin((TAU * k) / 9); n.neck.rotation.z = 0.12 * wave(t, 2.6) + 0.1 * hump(t % 6, 4, 5.4); n.neck.rotation.y = -0.5 * hump(t % 6, 4, 5.4); lid(n, 'eye', 0.72 * blink(t, 5));
    },
    act(n, t) {
      // The days move on. Its note does not.
      const a = outBack(span(t, 0.35, 0.55)) + outBack(span(t, 0.95, 1.15)), shy = outCubic(span(t, 1.45, 1.65)) - smooth(span(t, 2.15, 2.4));
      n.shell.rotation.z = (-a * TAU) / 7; n.note.rotation.z = 0.4 * hump(t, 0.35, 0.75) + 0.4 * hump(t, 0.95, 1.35); n.shell.position.y = 0.42 + 0.05 * (hump(t, 0.35, 0.55) + hump(t, 0.95, 1.15));
      n.eye.rotation.set(0.1 * shy, -1.1 * shy, 0); n.neck.rotation.z = 0.35 * shy; n.foot.scale.x = 1 - 0.08 * shy; lid(n, 'eye', 0.9 + 0.3 * (hump(t, 0.35, 0.7) + hump(t, 0.95, 1.3)) - 0.45 * hump(t, 1.75, 2.2)); say(n, 'mouth', hump(t, 1, 1.4));
    },
    escape(n, t, room) {
      // It creeps as fast as it can: not fast. It looks at you. Then the shell remembers it is a wheel.
      const g = inCubic(span(t, 1.3, 1.8));
      n.foot.scale.x = 1 + 0.18 * abs(sin(TAU * 1.5 * t)) * (1 - span(t, 1, 1.05)); n.root.position.x = room * (0.12 * span(t, 0, 1) + 4 * g); n.eye.rotation.y = 0.1 * hump(t, 0.9, 1.3); lid(n, 'eye', 0.72 + 0.6 * hump(t, 0.85, 1.35));
      n.shell.rotation.z = -34 * span(t, 1.05, 1.8) ** 2; n.shell.position.y = 0.42 - 0.1 * span(t, 1.2, 1.4); n.body.rotation.z = 0.25 * span(t, 1.2, 1.35); n.body.position.x = -0.12 * hump(t, 1.05, 1.35); n.note.rotation.z = 1.1 * span(t, 1.3, 1.4); n.neck.rotation.z = 0.9 * span(t, 1.3, 1.4);
    },
  }),

  /** Aims for tomorrow, lands on the day after. */
  'wrong-day/late-bookings': (c) => {
    const thigh = (s: number): Piece => ({ at: [s * 0.17, 0.36, -0.04], parts: [[rod([0, 0, 0], [0, THIGH, 0], 0.046), c.main], [ball(0.06, 14), c.light, [0, THIGH, 0]]] });
    const shin = (s: number): Piece => ({ at: [0, THIGH, 0], in: s < 0 ? 'legL' : 'legR', parts: [[rod([0, 0, 0], [0, SHIN, 0], 0.026), c.dark], [ball(0.066, 12), c.dark, [0, SHIN, 0.03], undefined, [1.1, 0.5, 1.6]]] });
    return {
      pieces: {
        disc: { at: [0, 0.38, 0], parts: [[cyl(0.22, 0.22, 0.14, false, 30), c.main, undefined, [PI / 2, 0, 0]], [ring(0.205, 0.034), c.dark, [0, 0, 0.07]], [ring(0.205, 0.034), c.dark, [0, 0, -0.07]], [cyl(0.1, 0.12, 0.05), INK, [0, 0.23, 0]]] },
        toes: { at: [0, -0.2, 0.04], in: 'disc', parts: [[cyl(0.012, 0.012, 0.13), c.dark, [-0.08, -0.05, 0]], [cyl(0.012, 0.012, 0.13), c.dark, [0.08, -0.05, 0]], [ball(0.026, 8), c.dark, [-0.08, -0.12, 0.01]], [ball(0.026, 8), c.dark, [0.08, -0.12, 0.01]]] },
        knob: { at: [0, 0.27, 0], in: 'disc', parts: [[cyl(0.08, 0.08, 0.07), RED, [0, 0.03, 0]], [ball(0.08, 14), RED, [0, 0.06, 0], undefined, [1, 0.45, 1], 0.15]] },
        legL: thigh(-1), legR: thigh(1), shinL: shin(-1), shinR: shin(1), ...eye('eye', 0.13, [0, 0.01, 0.065], 'disc', c.main, c.dark), ...mouth('mouth', 0.036, [0, -0.15, 0.085], 'disc'),
      },
      hat: { on: 'disc', at: [0, 0.33, 0], size: 0.55 },
      idle(n, t) {
        const d = 0.06 * wave(t, 1), look = [0, 0.8, 0.8, 0], now = floor(t) % 4;
        crouch(n, d, 0); n.toes.rotation.x = 0.4 * wave(t, 1, 0.2); n.disc.rotation.z = 0.06 * wave(t, 2);
        n.eye.rotation.y = mix(look[(now + 3) % 4], look[now], outBack(clamp((t % 1) / 0.2))); lid(n, 'eye', blink(t, 3.3)); n.knob.position.y = 0.27 - 0.035 * hump(t % 4, 1.7, 1.95);
      },
      act(n, t, room) {
        // One hop was the plan.
        const down = hump(t, 0.1, 0.35) + hump(t, 0.82, 1) + hump(t, 1.42, 1.68), fly = hump(t, 0.33, 0.85) + 0.8 * hump(t, 0.98, 1.45), out = smooth(span(t, 1.9, 2.35));
        n.root.position.x = 0.6 * room * (span(t, 0.33, 0.85) + span(t, 0.98, 1.45) - (room < 1 ? 2 * out : 0)); n.root.position.y = 0.6 * max(room, 0.35) * fly;
        crouch(n, -0.17 * down + 0.05 * fly, fly); n.knob.position.y = 0.27 - 0.045 * hump(t, 0.03, 0.25); n.disc.rotation.z = -0.2 * hump(t, 0.98, 1.45) + 0.15 * hump(t, 1.45, 1.9);
        n.eye.rotation.y = 0.8 * span(t, 0, 0.1) - 1.7 * (outCubic(span(t, 1.68, 1.85)) - out); n.eye.scale.setScalar(1 + 0.22 * hump(t, 0.9, 1.6)); lid(n, 'eye', 0.95 + 0.35 * hump(t, 0.9, 1.7) - 0.4 * hump(t, 1.9, 2.3)); say(n, 'mouth', hump(t, 0.95, 1.7));
      },
      escape(n, t, room) {
        let [x, y] = [0, 0];
        for (const [a, b, far, high] of [[0.15, 0.5, 0.5, 0.4], [0.6, 1, 1, 0.75], [1.1, 1.8, 2.6, 1.6]]) { x += far * span(t, a, b); y += high * hump(t, a, b); }
        const f = min(1, y * 2);
        n.root.position.set(x * room, y, 0); crouch(n, -0.17 * (hump(t, 0, 0.15) + hump(t, 0.5, 0.6) + hump(t, 1, 1.1)) + 0.05 * f, f); n.disc.rotation.z = -TAU * smooth(span(t, 1.15, 1.7)); n.eye.rotation.y = 0.7; lid(n, 'eye', 1.2); say(n, 'mouth', span(t, 0.1, 0.2));
      },
    };
  },

  /** Nobody wrote anything down, so he writes a zero. He thinks that is helping. */
  'bad-count/empty-days': (c) => {
    const leg = (s: number): Piece => ({ at: [s * 0.1, 0.17, 0], parts: [[cap(0.034, 0.1), c.dark, [0, -0.06, 0]], [ball(0.055, 12), c.dark, [0, -0.135, 0.03], undefined, [1, 0.62, 1.5]]] });
    const arm = (s: number): Piece => ({ at: [s * 0.235, 0.02, 0.02], in: 'zero', parts: [[rod([0, 0, 0], [s * 0.15, -0.05, 0.02], 0.028), c.main], [ball(0.058, 14), c.light, [s * 0.17, -0.06, 0.025]]] });
    return {
      pieces: {
        zero: { at: [0, 0.46, 0], parts: [[new TorusGeometry(0.195, 0.1, 16, 40), c.main, undefined, undefined, [0.92, 1.22, 1.1]], [new TorusGeometry(0.2, 0.03, 8, 24, 1.5), c.light, [-0.004, 0.006, 0.09], [0, 0, 2.5], [0.98, 1.24, 0.8]]] },
        mask: { at: [0, 0.245, 0.085], in: 'zero', parts: [[ball(0.1, 16), INK, [-0.085, 0, -0.012], undefined, [1.12, 0.86, 0.62]], [ball(0.1, 16), INK, [0.085, 0, -0.012], undefined, [1.12, 0.86, 0.62]]] },
        cape: { at: [0, 0.2, -0.09], in: 'zero', parts: [[cyl(0.15, 0.23, 0.3, true), SUN, [0, -0.15, 0], undefined, [1, 1, 0.3], 0.06], [ball(0.034, 10), RED, [-0.15, 0, 0.06]], [ball(0.034, 10), RED, [0.15, 0, 0.06]]] },
        hem: { at: [0, -0.3, 0], in: 'cape', parts: [[cyl(0.23, 0.31, 0.2, true), SUN, [0, -0.1, 0], undefined, [1, 1, 0.3], 0.06]] },
        ...eye('eyeL', 0.078, [-0.085, 0.25, 0.12], 'zero', c.main, c.dark), ...eye('eyeR', 0.078, [0.085, 0.25, 0.12], 'zero', c.main, c.dark), ...mouth('mouth', 0.045, [0, -0.225, 0.092], 'zero'),
        armL: arm(-1), armR: arm(1), legL: leg(-1), legR: leg(1),
      },
      hat: { on: 'zero', at: [0, 0.4, 0], size: 0.66 },
      idle(n, t) {
        // Fists on the hips, wind in the cape. There is no wind.
        const proud = hump(t % 5, 3, 4.4);
        n.zero.position.y = 0.46 + 0.014 * wave(t, 1.8); squash(n.zero, -0.05 * wave(t, 1.8) - 0.06 * proud); n.zero.rotation.set(-0.12 * proud, 0.2 * wave(t, 5), 0);
        n.armL.rotation.set(0, 0, 0.55); n.armR.rotation.set(0, 0, -0.55 + 2.9 * smooth(proud));
        n.cape.rotation.x = 0.22 + 0.1 * wave(t, 1.1) + 0.2 * proud; n.hem.rotation.x = 0.18 + 0.2 * wave(t, 1.1, 0.25) + 0.25 * proud;
        lids(n, ['eyeL', 'eyeR'], blink(t, 3.3) * 0.88); say(n, 'mouth', 0.35 * proud);
      },
      act(n, t) {
        // An empty box! He turns so fast that you can look right through him.
        const up = hump(t, 0.35, 1.75), turn = smooth(span(t, 0.4, 1.7)), down = hump(t, 0.1, 0.38) + hump(t, 1.72, 1.95), pose = span(t, 1.8, 1.95) * (1 - span(t, 2.25, 2.4));
        n.root.position.y = 0.3 * up; squash(n.zero, 0.28 * down - 0.1 * up); n.zero.rotation.y = TAU * 3 * turn; n.zero.rotation.z = 0.12 * sin(TAU * 2 * turn);
        n.armL.rotation.z = 0.55 - 1.9 * up; n.armR.rotation.z = -0.55 + 1.9 * up + 2.6 * pose; n.cape.rotation.x = 0.25 + 0.9 * up; n.hem.rotation.x = 0.2 + 0.4 * up + 0.3 * pose;
        n.legL.rotation.x = 0.5 * up; n.legR.rotation.x = -0.5 * up; lids(n, ['eyeL', 'eyeR'], 1 + 0.2 * up - 0.35 * pose); say(n, 'mouth', max(0.9 * up, 0.6 * pose));
      },
      escape(n, t, room) {
        const down = hump(t, 0, 0.32), go = inCubic(span(t, 0.3, 1.8));
        squash(n.zero, 0.32 * down - 0.14 * span(t, 0.3, 0.5)); n.root.position.set(1.7 * room * go, 2.9 * go, 0); n.root.rotation.z = -0.75 * smooth(span(t, 0.35, 0.8)); n.zero.rotation.y = 0.5 * span(t, 0.2, 0.4);
        n.armR.rotation.z = -0.55 + 2.8 * outBack(span(t, 0.12, 0.32)); n.armL.rotation.z = 0.8; n.cape.rotation.x = 0.4 + 0.5 * span(t, 0.3, 0.6) + 0.1 * sin(40 * t); n.hem.rotation.x = 0.35 + 0.25 * sin(40 * t - 1);
        n.legL.rotation.x = 0.7 * span(t, 0.3, 0.5); n.legR.rotation.x = 0.4 * span(t, 0.3, 0.5); lids(n, ['eyeL', 'eyeR'], 1.1); say(n, 'mouth', span(t, 0.1, 0.3));
      },
    };
  },

  /** He loves to count. Most of all he loves to count things that he has counted. */
  'bad-count/two-lists': (c) => {
    const CLOAK = '#0b465f', half = (s: number): Part[] => [
      [new CylinderGeometry(0.15, 0.31, 0.46, 16, 4, true, s < 0 ? PI : 0.32, PI - 0.32), CLOAK, [0, -0.23, 0], undefined, [1, 1, 0.86]],
      [new CylinderGeometry(0.143, 0.302, 0.455, 16, 4, true, s < 0 ? PI : 0.32, PI - 0.32), RED, [0, -0.23, 0], undefined, [1, 1, 0.86]],
      // The high collar, up to the ears.
      [cone(0.13, 0.36), CLOAK, [s * 0.17, 0.12, -0.06], [0.15, s * 0.5, s * -0.5], [1, 1, 0.22]],
    ];
    const bead = (y: number, color: string): Piece => ({ at: [-0.1, y, 0], in: 'frame', parts: [[ball(0.027, 12), color, [0, 0, 0]], [ball(0.027, 12), color, [0.056, 0, 0]]] });
    return {
      pieces: {
        trunk: { at: [0, 0.3, 0], parts: [[ball(0.17, 24), c.light, [0, 0, 0.01], undefined, [0.95, 1.25, 0.9]], [box(0.09, 0.05, 0.03), INK, [0, 0.17, 0.13]], [ball(0.016, 8), INK, [0, 0.07, 0.165]], [ball(0.016, 8), INK, [0, -0.01, 0.168]]] },
        legL: { at: [-0.075, 0.11, 0], parts: [[ball(0.06, 12), c.dark, [0, -0.07, 0.04], undefined, [1, 0.6, 1.55]]] }, legR: { at: [0.075, 0.11, 0], parts: [[ball(0.06, 12), c.dark, [0, -0.07, 0.04], undefined, [1, 0.6, 1.55]]] },
        cloakL: { at: [0, 0.52, 0], parts: half(-1) }, cloakR: { at: [0, 0.52, 0], parts: half(1) },
        head: { at: [0, 0.54, 0.02], parts: [[ball(0.2, 30), c.main, [0, 0.13, 0], undefined, [1, 0.94, 0.95]], [new SphereGeometry(0.208, 24, 10, 0, TAU, 0, 1.15), INK, [0, 0.13, -0.012], [-0.22, 0, 0], [1, 0.97, 0.98]], [cone(0.07, 0.13), INK, [0, 0.235, 0.155], [PI + 0.5, 0, 0], [1, 1, 0.35]], [cone(0.05, 0.13), c.main, [-0.21, 0.17, 0], [0, 0, 0.9], [1, 1, 0.5]], [cone(0.05, 0.13), c.main, [0.21, 0.17, 0], [0, 0, -0.9], [1, 1, 0.5]]] },
        ...eye('eyeL', 0.062, [-0.076, 0.14, 0.158], 'head', c.main, c.dark), ...eye('eyeR', 0.062, [0.076, 0.14, 0.158], 'head', c.main, c.dark), ...mouth('mouth', 0.052, [0, 0.032, 0.17], 'head'),
        fangs: { at: [0, 0.036, 0.2], in: 'head', parts: [[cone(0.014, 0.05), WHITE, [-0.032, -0.024, 0], [PI, 0, 0], undefined, 0.3], [cone(0.014, 0.05), WHITE, [0.032, -0.024, 0], [PI, 0, 0], undefined, 0.3]] },
        arm: { at: [0.13, 0.4, 0.08], parts: [[rod([0, 0, 0], [0.16, -0.06, 0.12], 0.026), c.main], [ball(0.045, 12), c.light, [0.17, -0.065, 0.13]]] },
        frame: { at: [0.27, 0, 0.16], in: 'arm', parts: [
          [box(0.3, 0.03, 0.035), '#b8743f', [0, 0.125, 0]], [box(0.3, 0.03, 0.035), '#b8743f', [0, -0.125, 0]], [box(0.03, 0.28, 0.035), '#b8743f', [-0.15, 0, 0]], [box(0.03, 0.28, 0.035), '#b8743f', [0.15, 0, 0]],
          ...[0.07, 0, -0.07].map((y): Part => [cyl(0.006, 0.006, 0.28), '#e8dcc0', [0, y, 0], [0, 0, PI / 2]]),
        ] },
        beadA: bead(0.07, SUN), beadB: bead(0, '#ff9a3d'), beadC: bead(-0.07, c.main),
      },
      hat: { on: 'head', at: [0, 0.33, 0], size: 0.6 },
      idle(n, t) {
        // One, one. Two, two. Three, three.
        [n.beadA, n.beadB, n.beadC].forEach((one, i) => { const at = t % 6 - i * 1.5; one.position.x = -0.1 + 0.145 * (0.5 * outBack(span(at, 0.3, 0.45)) + 0.5 * outBack(span(at, 0.75, 0.9))) * (1 - span(t % 6, 5.2, 5.5)); });
        const nod = hump((t % 6) % 1.5, 0.3, 0.55) + hump((t % 6) % 1.5, 0.75, 1);
        n.head.rotation.set(0.1 * nod * (t % 6 < 4.5 ? 1 : 0), 0.3 + 0.12 * wave(t, 3), 0.05 * wave(t, 3)); n.trunk.rotation.z = 0.04 * wave(t, 3); n.body.position.y = 0.012 * wave(t, 1.5);
        n.cloakL.rotation.y = -0.05 + 0.05 * wave(t, 2.4); n.cloakR.rotation.y = 0.4 + 0.05 * wave(t, 2.4, 0.3); n.arm.rotation.x = 0.06 * wave(t, 1.5);
        lids(n, ['eyeL', 'eyeR'], blink(t, 3.7) * 0.74, 0.12); say(n, 'mouth', 0.25 * nod); n.eyeL.rotation.y = n.eyeR.rotation.y = 0.5;
      },
      act(n, t) {
        // Cloak open, a laugh, and the same again. Of course the same again.
        for (const [a, b] of [[0.15, 1.05], [1.2, 2.2]]) {
          const wide = hump(t, a, b), snap = outBack(span(t, a, a + 0.2)) * (1 - smooth(span(t, b - 0.25, b)));
          n.cloakL.rotation.y -= 1.05 * snap; n.cloakR.rotation.y += 1.05 * snap; n.cloakL.rotation.z -= 0.28 * snap; n.cloakR.rotation.z += 0.28 * snap;
          n.body.position.y += 0.14 * wide; n.head.rotation.x -= 0.3 * snap; n.head.position.y += 0.04 * snap + 0.02 * wide * abs(sin(22 * t)); n.fangs.scale.y += 0.7 * snap; n.arm.rotation.x -= 0.5 * snap;
        }
        const loud = max(hump(t, 0.15, 1.05), hump(t, 1.2, 2.2));
        say(n, 'mouth', loud * (0.6 + 0.4 * abs(sin(22 * t)))); lids(n, ['eyeL', 'eyeR'], 0.75 + 0.45 * loud, 0.12 * (1 - loud));
        [n.beadA, n.beadB, n.beadC].forEach((one, i) => { one.position.x = -0.1 + 0.072 * (hump(t, 0.2 + i * 0.12, 1.05) + hump(t, 1.25 + i * 0.12, 2.2)) * 1.6; });
      },
      escape(n, t, room) {
        // He wraps himself up, and what comes out of the cloak can fly.
        const wrap = hump(t, 0, 0.4), go = span(t, 0.4, 1.8), flap = sin(TAU * 7 * t) * span(t, 0.35, 0.5);
        n.cloakL.rotation.y = 0.3 * wrap - 1.15 * span(t, 0.35, 0.5); n.cloakR.rotation.y = -0.3 * wrap + 1.15 * span(t, 0.35, 0.5); n.cloakL.rotation.z = -0.75 * span(t, 0.35, 0.5) + 0.5 * flap; n.cloakR.rotation.z = 0.75 * span(t, 0.35, 0.5) - 0.5 * flap;
        squash(n.body, 0.25 * wrap); n.root.position.set(room * (0.5 * sin(5 * go) + 1.6 * inCubic(go)), 0.9 * outCubic(go) + 1.9 * inCubic(go) + 0.06 * flap, 0); n.arm.rotation.x = -0.7 * go;
        say(n, 'mouth', span(t, 0.35, 0.45)); lids(n, ['eyeL', 'eyeR'], 1.1); n.legL.rotation.x = n.legR.rotation.x = 0.8 * span(t, 0.4, 0.6);
      },
    };
  },

  /** She comes once. After that everybody has eaten a lot, on average. */
  'bad-count/giant-order': (c) => {
    const SCOOPS = ['#ffb3cf', '#fff3d6', '#a8ecd0', '#ffd873', '#e8b98a'];
    return {
      pieces: {
        belly: { at: [0, 0.35, 0], parts: [[ball(0.3, 34), c.main, undefined, undefined, [1.24, 0.92, 1.02]], [ball(0.25, 28), c.light, [0, -0.05, 0.09], undefined, [1.12, 0.78, 0.96]], ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i): Part => [ball(0.03, 10), WHITE, [0.29 * sin((i - 4) * 0.33), 0.15 - 0.012 * abs(i - 4), 0.29 * cos((i - 4) * 0.33) - 0.02], undefined, undefined, 0.1])] },
        legL: { at: [-0.15, 0.13, 0], parts: [[cap(0.05, 0.03), c.dark, [0, -0.03, 0]], [ball(0.07, 12), c.dark, [0, -0.09, 0.03], undefined, [1, 0.55, 1.4]]] }, legR: { at: [0.15, 0.13, 0], parts: [[cap(0.05, 0.03), c.dark, [0, -0.03, 0]], [ball(0.07, 12), c.dark, [0, -0.09, 0.03], undefined, [1, 0.55, 1.4]]] },
        head: { at: [0, 0.58, 0.02], parts: [[ball(0.165, 28), c.main, [0, 0.09, 0]], [ball(0.05, 12), '#ff9ec4', [-0.105, 0.05, 0.105], undefined, [1, 0.65, 0.5]], [ball(0.05, 12), '#ff9ec4', [0.105, 0.05, 0.105], undefined, [1, 0.65, 0.5]]] },
        ...eye('eyeL', 0.058, [-0.068, 0.12, 0.13], 'head', c.main, c.dark), ...eye('eyeR', 0.058, [0.068, 0.12, 0.13], 'head', c.main, c.dark), ...mouth('mouth', 0.046, [0, 0.03, 0.15], 'head'),
        veil: { at: [0, 0.2, -0.05], in: 'head', parts: [[new CylinderGeometry(0.1, 0.34, 0.5, 20, 3, true, PI * 0.62, PI * 0.76), WHITE, [0, -0.24, 0.02], undefined, undefined, 0.12], ...[-0.1, -0.035, 0.035, 0.1].map((x, i): Part => [ball(0.042, 12), [SUN, '#ff9ec4', WHITE, '#ff9a3d'][i], [x, 0.03 - x * x * 3, 0.05], undefined, undefined, 0.1])] },
        arm: { at: [0.3, 0.42, 0.08], parts: [[rod([0, 0, 0], [0.12, 0.02, 0.09], 0.036), c.main], [ball(0.05, 12), c.light, [0.13, 0.03, 0.1]]] },
        treat: { at: [0.14, 0.05, 0.12], in: 'arm', parts: [[cone(0.075, 0.2), '#d99a4a', [0, -0.03, 0], [PI, 0, 0]], [ring(0.066, 0.013), '#b57630', [0, 0.06, 0], [PI / 2, 0, 0]]] },
        ...Object.fromEntries(SCOOPS.map((color, i): [string, Piece] => [`scoop${i}`, { at: [0, i ? 0.095 : 0.1, 0], in: i ? `scoop${i - 1}` : 'treat', parts: [[ball(0.078, 16), color, undefined, undefined, [1, 0.86, 1]]] }])),
      },
      hat: { on: 'head', at: [0, 0.27, 0], size: 0.5 },
      idle(n, t) {
        // Even standing still she takes up the whole month.
        const thud = hump(t % 2.4, 1.5, 1.72), breath = wave(t, 2.4);
        squash(n.belly, -0.05 * breath + 0.1 * thud); n.belly.position.y = 0.35 + 0.012 * breath; n.head.position.y = 0.58 + 0.03 * breath - 0.04 * thud; n.head.rotation.set(0, 0.35 * smooth(hump(t % 5, 2.4, 4.4)), 0.06 * wave(t, 4.8));
        n.veil.rotation.x = 0.12 + 0.05 * wave(t, 2.4, 0.4) + 0.1 * thud; n.arm.rotation.z = 0.06 * breath; for (let i = 0; i < 5; i++) n[`scoop${i}`].rotation.z = 0.05 * wave(t, 1.9, i * 0.12);
        lids(n, ['eyeL', 'eyeR'], blink(t, 3.9) * 0.8, 0.05); say(n, 'mouth', 0.7 * hump(t % 5, 3, 3.8)); n.legL.rotation.z = 0.05 * thud; n.legR.rotation.z = -0.05 * thud;
      },
      act(n, t) {
        // The whole order goes in at once. A moment later the floor hears about it.
        const lift = smooth(span(t, 0.1, 0.45)) * (1 - smooth(span(t, 1.2, 1.5))), full = span(t, 0.6, 1.1) * (1 - smooth(span(t, 1.95, 2.35))), hop = hump(t, 1.3, 1.6), land = hump(t, 1.58, 1.8);
        n.arm.rotation.set(0, -0.35 * lift, 1.05 * lift); n.head.rotation.set(-0.3 * lift, 0.5 * lift, 0);
        for (let i = 0; i < 5; i++) { const gone = span(t, 0.45 + (4 - i) * 0.12, 0.6 + (4 - i) * 0.12) * (1 - outBack(span(t, 1.95 + i * 0.05, 2.15 + i * 0.05))), one = n[`scoop${i}`]; one.scale.setScalar(max(0.001, i ? 1 : 1 - gone)); if (i) one.scale.setScalar(max(0.001, 1 - gone)); one.rotation.z = 0.25 * lift; }
        n.belly.scale.set(1 + 0.3 * full + 0.2 * land, 1 + 0.12 * full - 0.25 * land, 1 + 0.25 * full); n.root.position.y = 0.16 * hop; n.head.position.y = 0.58 + 0.07 * full - 0.1 * land; n.veil.rotation.x = 0.12 + 0.5 * hop - 0.2 * land;
        say(n, 'mouth', max(span(t, 0.3, 0.45) * (1 - span(t, 1.05, 1.15)), 0.9 * land)); lids(n, ['eyeL', 'eyeR'], 0.8 + 0.4 * lift - 0.5 * hump(t, 1.05, 1.35) + 0.4 * land);
      },
      escape(n, t, room) {
        // Too heavy to run. Round enough to roll.
        const down = hump(t, 0, 0.35), go = span(t, 0.3, 1.8), far = go * go;
        squash(n.belly, 0.28 * down); n.root.position.set(3.1 * room * far, 0.2 * abs(sin(PI * 3 * go)) * (1 - go) + 0.12 * go, 0); n.body.position.y = 0.35 * go * (1 - cos(TAU * 2 * far)); n.body.position.x = 0.35 * sin(TAU * 2 * far) * -1; n.body.rotation.z = -TAU * 2 * far;
        n.veil.rotation.x = 0.4 + 0.4 * go; n.arm.rotation.z = 0.7 * go; lids(n, ['eyeL', 'eyeR'], 1.2); say(n, 'mouth', span(t, 0.05, 0.2)); n.legL.rotation.x = 0.8 * sin(26 * t); n.legR.rotation.x = -0.8 * sin(26 * t);
      },
    };
  },
};

const THIGH = 0.52, SHIN = 0.8;
/** Bends the big legs so the feet stay on the floor while the body goes up and down. In the air they fold. */
const crouch = (n: Bones, high: number, fly: number) => {
  n.disc.position.y = 0.38 + high;
  for (const s of [-1, 1]) {
    const [leg, shin] = s < 0 ? [n.legL, n.shinL] : [n.legR, n.shinR];
    leg.position.y = 0.36 + high;
    const x = s * (0.4 - 0.12 * fly), y = 0.035 - 0.12 * fly - leg.position.y;
    const far = min(THIGH + SHIN - 0.01, Math.hypot(x, y));
    const toFoot = Math.atan2(-x, y);
    const hip = Math.acos(clamp((THIGH * THIGH + far * far - SHIN * SHIN) / (2 * THIGH * far), -1, 1));
    const knee = Math.acos(clamp((THIGH * THIGH + SHIN * SHIN - far * far) / (2 * THIGH * SHIN), -1, 1));
    leg.rotation.z = toFoot + s * hip;
    shin.rotation.z = -s * (PI - knee);
  }
};

export const familyOf = (id: string) => id.split('/')[0] as FamilyId;
/** One of the twelve by its full name, such as `twice/lost-answer`. All others grow by themselves, see `grown.ts`. */
export const drawn = (id: string): Body | null => BODIES[id]?.(TONES[familyOf(id)]) ?? null;

// ---------------------------------------------------------------- the napkin
/** Everything a hidden bug can show. The napkin gets the family only, so it can never tell the cause. */
export interface Puppet {
  time: number;
  /** Running feet: how much, and where in the step. */
  run: number; stride: number;
  /** Sitting with the legs over an edge. */
  sit: number;
  tongue: number;
  /** Hands: next to the head to tease, drumming, or holding on to an edge. */
  ears: number; drum: number; grip: number;
  laugh: number;
  /** How the cloth hangs behind: sideways and backwards. */
  swing: number; lag: number;
  squash: number;
  open: number; pupil: number; yaw: number; pitch: number; dizzy: number;
}
export const puppet = (): Puppet => ({ time: 0, run: 0, stride: 0, sit: 0, tongue: 0, ears: 0, drum: 0, grip: 0, laugh: 0, swing: 0, lag: 0, squash: 0, open: 1, pupil: 1, yaw: 0, pitch: 0, dizzy: 0 });

interface Cut { wide: number; high: number; deep: number; humps: boolean }
const CUTS: Record<FamilyId, Cut> = {
  twice: { wide: 0.35, high: 0.52, deep: 0.22, humps: true },
  'last-one': { wide: 0.2, high: 0.92, deep: 0.19, humps: false },
  'wrong-day': { wide: 0.36, high: 0.62, deep: 0.23, humps: false },
  'bad-count': { wide: 0.31, high: 0.76, deep: 0.22, humps: false },
  case: { wide: 0.33, high: 0.68, deep: 0.23, humps: false },
};
/** A part of the cloth between two heights, 0 at the top and 1 at the hem. Folds and four corners at the bottom. */
const cloth = ({ wide, high, deep, humps }: Cut, from: number, to: number, rows: number) => {
  const around = 56, position: number[] = [], normal: number[] = [], index: number[] = [];
  const [p, a, b] = [new Vector3(), new Vector3(), new Vector3()];
  const at = (u: number, v: number, out: Vector3) => {
    const angle = u * TAU, tall = min(1, v / 0.96) * (PI / 2), low = smooth(span(v, 0.45, 1));
    const corner = abs(sin(2 * angle)) ** 2.2;
    const flare = 1 + low * (0.06 + 0.17 * corner + 0.05 * sin(11 * angle + 0.6)) + 0.12 * span(v, 0.96, 1) * corner;
    const x = cos(angle) * sin(tall) ** 0.86, y = cos(tall), z = sin(angle) * sin(tall) ** 0.86;
    const dip = humps ? 1 - 0.34 * Math.exp(-((x / 0.3) ** 2)) * y : 1;
    return out.set(x * wide * flare, y * high * dip + 0.012 + 0.02 * low * (1 - corner) * (1 + sin(7 * angle)), z * deep * flare);
  };
  for (let row = 0; row <= rows; row++) for (let i = 0; i <= around; i++) {
    const u = i / around, v = mix(from, to, row / rows);
    at(u, v, p);
    // Close to the top all points meet, so look a little lower for the slope.
    const w = max(v, 0.02);
    at(u + 0.002, w, a); at(u - 0.002, w, b); a.sub(b);
    const along = a.clone();
    at(u, w + 0.004, a); at(u, w - 0.004, b); a.sub(b);
    along.cross(a).normalize();
    if (v < 0.02) along.set(0, 1, 0);
    position.push(p.x, p.y, p.z); normal.push(along.x, along.y, along.z);
  }
  for (let row = 0; row < rows; row++) for (let i = 0; i < around; i++) { const k = row * (around + 1) + i, below = k + around + 1; index.push(k, k + 1, below, k + 1, below + 1, below); }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  shape.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
  shape.setIndex(index);
  return shape;
};

const napkinPieces = (family: FamilyId): Record<string, Piece> => {
  const c = TONES[family], cut = CUTS[family], { high } = cut;
  const bend = ({ x, y }: Vector3): [string, number][] => {
    const h = y / high;
    if (family === 'twice') { const k = smooth(span(h, 0.06, 0.5)), right = smooth(span(x, -0.1, 0.1)); return [['body', 1 - k], ['tipL', k * (1 - right)], ['tipR', k * right]]; }
    if (family === 'last-one') { const k = smooth(span(h, 0.04, 0.3)), up = smooth(span(h, 0.3, 0.58)); return [['body', 1 - k], ['mid', k * (1 - up)], ['tip', k * up]]; }
    const k = smooth(span(h, 0.06, 0.45));
    return [['body', 1 - k], ['tip', k]];
  };
  const tips: Record<string, Piece> = family === 'twice' ? { tipL: { at: [-0.13, 0.06, 0] }, tipR: { at: [0.13, 0.06, 0] } }
    : family === 'last-one' ? { mid: { at: [0, 0.1, 0] }, tip: { at: [0, 0.28, 0], in: 'mid' } } : { tip: { at: [0, 0.07, 0] } };
  /** An eye in its hole, with stitches around it. The spot is given from the floor. */
  const hole = (name: string, r: number, [x, y, z]: Point, up: string, joint: Point): Record<string, Piece> => {
    const at: Point = [x - joint[0], y - joint[1], z];
    return { ...eye(name, r, at, up, c.main, c.dark), [`${name}Hole`]: { at, in: up, parts: [[ring(r * 1.13, 0.013), c.dark, [0, 0, r * 0.32]]] } };
  };
  const tongue = (name: string, at: Point, up: string, joint: Point, r: number): Record<string, Piece> => ({
    [name]: { at: [at[0] - joint[0], at[1] - joint[1], at[2]], in: up, gone: true, parts: [[ball(r, 14), INK, undefined, undefined, [1.25, 0.75, 0.4]]] },
    [`${name}Out`]: { at: [0, -r * 0.1, r * 0.3], in: name, parts: [[cap(r * 0.62, r * 2.1), TONGUE, [0, -r * 1.2, 0], undefined, [1, 1, 0.42]], [box(r * 0.12, r * 2, 0.004), '#d9476a', [0, -r * 1.1, r * 0.27]]] },
  });
  const faces = family === 'twice' ? { ...hole('eyeL', 0.08, [-0.165, 0.335, 0.15], 'tipL', [-0.13, 0.06, 0]), ...hole('eyeR', 0.08, [0.165, 0.335, 0.15], 'tipR', [0.13, 0.06, 0]), ...tongue('mouthL', [-0.165, 0.2, 0.2], 'tipL', [-0.13, 0.06, 0], 0.036), ...tongue('mouthR', [0.165, 0.2, 0.2], 'tipR', [0.13, 0.06, 0], 0.036) }
    : family === 'last-one' ? { ...hole('eyeL', 0.066, [-0.072, 0.64, 0.128], 'tip', [0, 0.38, 0]), ...hole('eyeR', 0.066, [0.072, 0.64, 0.128], 'tip', [0, 0.38, 0]), ...tongue('mouthL', [0, 0.5, 0.165], 'tip', [0, 0.38, 0], 0.042) }
    // One eye that believes you and one that does not.
    : family === 'bad-count' ? { ...hole('eyeL', 0.105, [-0.095, 0.51, 0.145], 'tip', [0, 0.07, 0]), ...hole('eyeR', 0.068, [0.115, 0.53, 0.148], 'tip', [0, 0.07, 0]), ...tongue('mouthL', [0.01, 0.31, 0.2], 'tip', [0, 0.07, 0], 0.045) }
      : { ...hole('eyeL', 0.142, [0, 0.375, 0.165], 'tip', [0, 0.07, 0]), ...tongue('mouthL', [0, 0.175, 0.232], 'tip', [0, 0.07, 0], 0.045) };
  const w = cut.wide;
  const hand = (): Part[] => [[ball(0.058, 14), c.main], [ball(0.024, 8), c.main, [-0.035, 0.045, 0.005]], [ball(0.024, 8), c.main, [0, 0.06, 0.005]], [ball(0.024, 8), c.main, [0.035, 0.045, 0.005]]];
  const foot = (x: number): Piece => ({ at: [x, 0.17, 0.05], parts: [[cap(0.03, 0.09), c.dark, [0, -0.075, 0.01]], [ball(0.05, 12), c.dark, [0, -0.138, 0.055], undefined, [0.95, 0.62, 1.5]]] });
  return {
    ...tips,
    cloth: { bend, parts: [[cloth(cut, 0, 0.74, 16), c.light], [cloth(cut, 0.74, 0.8, 1), c.main], [cloth(cut, 0.8, 0.86, 2), c.light], [cloth(cut, 0.86, 1, 5), c.main]] },
    ...faces,
    handL: { at: [-w * 0.8, high * 0.5, 0.16], gone: true, parts: hand() }, handR: { at: [w * 0.8, high * 0.5, 0.16], gone: true, parts: hand() },
    footL: foot(-w * 0.36), footR: foot(w * 0.36),
  };
};

/** The napkin with eye holes that every bug wears until the player has explained it. */
export class Napkin extends Rig {
  readonly high: number;
  /** How high its eyes are. */
  readonly eyeHigh: number;
  constructor(readonly family: FamilyId, paint: BugPaint) {
    super(shapeOf(`napkin/${family}`, () => napkinPieces(family)), paint.material);
    this.high = CUTS[family].high;
    this.eyeHigh = { twice: 0.335, 'last-one': 0.64, 'wrong-day': 0.375, 'bad-count': 0.515, case: 0.375 }[family];
  }
  /** Nobody is in it any more: only holes where the eyes were. */
  empty(gone: boolean) { for (const name of this.eyes) for (const part of ['', 'Lid']) this.bones[name + part].scale.setScalar(gone ? 0.001 : 1); }

  pose(p: Puppet) {
    this.reset();
    const { family, bones: n } = this, { time: t } = p, w = CUTS[family].wide;
    const twice = family === 'twice';
    const shake = p.laugh * abs(sin(t * 19));
    squash(n.body, p.squash - 0.1 * shake + 0.03 * wave(t, 1.5) * (1 - p.run));
    n.body.position.y = 0.075 * p.run + 0.05 * shake + 0.025 * abs(sin(p.stride)) * p.run;
    n.body.rotation.z = 0.09 * p.run * sin(p.stride) + 0.1 * p.laugh * sin(t * 9.5);
    // The hem dances around running feet.
    const step = sin(p.stride);
    n.footL.rotation.x = p.run * 1.05 * step + p.sit * (-1.05 + 0.4 * sin(t * 4.2)); n.footR.rotation.x = -p.run * 1.05 * step + p.sit * (-1.05 + 0.4 * sin(t * 4.2 + 2.4));
    n.footL.position.z = n.footR.position.z = 0.05 + 0.15 * p.sit; n.footL.position.y = n.footR.position.y = 0.17 - 0.07 * p.run - 0.1 * p.sit; n.footL.scale.y = n.footR.scale.y = 1 + 0.7 * p.sit;
    if (twice) {
      // Everything comes twice: the right half is always a moment late.
      const bob = (x: number) => 0.05 * abs(sin(PI * x)) * (1 - p.run) + 0.14 * hump(x % 2.4, 1.5, 1.72);
      n.tipL.scale.y = 1 + bob(t); n.tipR.scale.y = 1 + bob(t - LATE);
      n.tipL.rotation.set(-p.lag, 0, p.swing * 0.8 + 0.1 * p.laugh * sin(t * 17)); n.tipR.rotation.set(-p.lag * 0.7, 0, p.swing + 0.1 * p.laugh * sin(t * 17 + 2));
    } else if (family === 'last-one') {
      const sway = (1 - p.run) * (1 - p.sit * 0.4), snatch = hump(t % 3, 2, 2.3) * (1 - p.run) * (1 - p.laugh);
      n.mid.rotation.set(-p.lag * 0.6, 0, p.swing * 0.6 + sway * 0.12 * wave(t, 1.9) - 0.2 * snatch); n.tip.rotation.set(-p.lag * 0.9, 0, p.swing * 0.9 + sway * 0.16 * wave(t, 1.9, 0.35) - 0.35 * snatch + 0.12 * p.laugh * sin(t * 17));
    } else {
      const jump = (floor(t) % 2 ? 1 : -1) * (2 * outBack(clamp((t % 1) / 0.22)) - 1);
      n.tip.rotation.set(-p.lag, 0, p.swing + 0.1 * jump * (1 - p.run) * (1 - p.laugh) + 0.12 * p.laugh * sin(t * 17)); n.tip.scale.y = 1 + 0.05 * hump(t % 1, 0, 0.22) * (1 - p.run);
    }
    this.look(p.yaw, p.pitch);
    if (p.dizzy > 0.01) this.dizzy(t, p.dizzy);
    this.eyes.forEach((name, i) => lid(n, name, p.open * (p.open > 0.3 ? blink(t, 2.9, i * (twice ? LATE : 0)) : 1) * (1 - 0.62 * p.laugh), (i ? -1 : 1) * 0.15 * p.laugh));
    this.pupils(p.pupil);
    ['mouthL', 'mouthR'].forEach((name, i) => {
      if (!n[name]) return;
      const lick = twice && i ? smooth(clamp(p.tongue * 1.6 - 0.6)) : p.tongue, wide = max(lick, p.laugh * (0.5 + 0.5 * abs(sin(t * 19))));
      n[name].scale.setScalar(max(0.001, wide));
      n[`${name}Out`].scale.set(1, max(0.12, lick * (1 + 0.12 * sin(t * 21))), 1); n[`${name}Out`].rotation.set(-0.35 * lick, 0, 0.35 * sin(t * 13 + i) * lick);
    });
    const show = max(p.ears, p.drum, p.grip);
    if (show > 0.01) for (const s of [-1, 1]) {
      const hand = s < 0 ? n.handL : n.handR, beat = max(0, sin(t * 15 + (s > 0 ? PI : 0)));
      hand.scale.setScalar(max(0.001, show));
      // Next to the head and waving: the oldest insult in the world.
      const up = this.high * 0.86;
      hand.position.set(s * (w * 1.05) * p.ears + s * w * 0.62 * p.drum + s * w * 0.72 * p.grip, up * p.ears + (0.09 + 0.13 * beat) * p.drum + (this.eyeHigh - 0.1) * p.grip, 0.06 * p.ears + 0.3 * p.drum + 0.3 * p.grip);
      hand.rotation.set(0, 0, p.ears * (-s * 0.5 + 0.7 * sin(t * 16)));
    }
  }
}
export const makeNapkin = (family: FamilyId, paint: BugPaint) => new Napkin(family, paint);
