import { BoxGeometry, BufferAttribute, BufferGeometry, CapsuleGeometry, CatmullRomCurve3, CircleGeometry, Color, ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, SphereGeometry, TorusGeometry, TubeGeometry, Vector3 } from 'three';

import { join } from './assets';
import { bitsPaint } from './bits-paint';
import { Blobs } from './blobs';
import { toyPaint, type Glow } from './paint';
import type { Kit } from './place';
import { box, build, moved, tint, turned, type Bit } from './shapes';

/** The middle of the big table's top. The machine stands on it. */
export const TABLE = new Vector3(0, 1, 0.8);
const ROOM = { left: -7, right: 7.4, back: -4.6, front: 6.4, high: 4.25 };
/** The hole in the back wall that Scout flies through. */
export const WINDOW = { left: -5.35, right: -2.95, low: 1.2, high: 3.2, x: -4.15, y: 2.05, z: ROOM.back };
/** The crew works on a low stage behind the table, so nobody disappears behind the machine. */
const STAGE = { left: -5.75, right: 3.32, front: -2.12, high: 0.42 };
/** Where everybody stands, and which way they face. Scout hovers above its spot. */
export const PLACES = {
  scout: { at: new Vector3(-4.05, STAGE.high, -3.3), turn: 0.42 },
  quill: { at: new Vector3(-1.42, STAGE.high, -2.76), turn: 0.24 },
  ledger: { at: new Vector3(1.95, STAGE.high, -2.72), turn: 0.1 },
};
export const SHELF = new Vector3(5.5, 1.06, ROOM.back + 0.05);
export const PHONE = new Vector3(-4.55, 0.86, -0.15);
export const BEACON = new Vector3(0.42, 3.05, ROOM.back + 0.22);
export const FLOOR_LAMP = new Vector3(-6.15, 0, 0.15);
export const PENDANT = new Vector3(0, 5.3, 0.8);
export const PRESS = new Vector3(5.35, 0, 1.5);
export const FISH = new Vector3(-0.38, 1 + STAGE.high, -3.72);
export const CUP = new Vector3(-0.78, 1 + STAGE.high, -3.42);
export const BIN = new Vector3(-2.7, STAGE.high, -2.62);
export const FLOOR = STAGE.high;

const cube = (x: number, y: number, z: number) => new BoxGeometry(x, y, z);
const rod = (radius: number, high: number, around = 10, top = radius) => new CylinderGeometry(top, radius, high, around);
const QUARTER = Math.PI / 2;

/** The same numbers every time, so the room never changes between visits. */
const luck = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

/** Makes the paint of a piece darker or lighter by where a corner is. */
const shaded = (geometry: BufferGeometry, power: (x: number, y: number, z: number) => number) => {
  const { position, color } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const p = power(position.getX(i), position.getY(i), position.getZ(i));
    color.setXYZ(i, color.getX(i) * p, color.getY(i) * p, color.getZ(i) * p);
  }
  return geometry;
};
const smooth = (from: number, to: number, x: number) => { const t = Math.min(1, Math.max(0, (x - from) / (to - from))); return t * t * (3 - 2 * t); };

const makeFloor = () => {
  const next = luck(11);
  const bits: Bit[] = [[cube(ROOM.right - ROOM.left + 0.6, 0.5, ROOM.front - ROOM.back + 0.4), '#2b1812', { at: [(ROOM.left + ROOM.right) / 2, -0.31, (ROOM.front + ROOM.back) / 2] }]];
  const woods = ['#a8623a', '#b56b40', '#9c5833', '#bb7347', '#a55d37'];
  for (let z = ROOM.back; z < ROOM.front - 0.1; z += 0.5) {
    let x = ROOM.left - next() * 1.6;
    while (x < ROOM.right) {
      const long = 1.3 + next() * 1.4;
      const [from, to] = [Math.max(ROOM.left, x), Math.min(ROOM.right, x + long)];
      if (to - from > 0.05) bits.push([cube(to - from - 0.025, 0.06, 0.475), woods[Math.floor(next() * woods.length)], { at: [(from + to) / 2, -0.03, z + 0.25] }]);
      x += long;
    }
  }
  return shaded(build(bits), (x, _y, z) => 0.45 + 0.55 * Math.min(smooth(ROOM.back - 0.3, ROOM.back + 1.5, z), smooth(ROOM.left - 0.4, ROOM.left + 1.6, x)));
};

const makeWalls = () => {
  const bits: Bit[] = [];
  const paper = ['#1b5b80', '#226791'];
  const { left, right, back, front, high } = ROOM;
  // Wallpaper in stripes. Each stripe is cut where the window is.
  let n = 0;
  for (let x = left; x < right - 0.01; x += 0.36, n++) {
    const wide = Math.min(0.36, right - x);
    const at = x + wide / 2;
    const strip = (low: number, top: number) => { for (let y = low; y < top - 0.01; y += (top - low) / 2) bits.push([cube(wide, (top - low) / 2, 0.24), paper[n % 2], { at: [at, y + (top - low) / 4, back - 0.12] }]); };
    if (at > WINDOW.left && at < WINDOW.right) { strip(0.9, WINDOW.low); strip(WINDOW.high, high); } else strip(0.9, high);
  }
  n = 0;
  for (let z = back; z < front - 0.01; z += 0.36, n++) for (const y of [0.9, 2.575]) bits.push([cube(0.24, 1.675, Math.min(0.36, front - z)), paper[n % 2], { at: [left - 0.12, y + 0.8375, z + Math.min(0.36, front - z) / 2] }]);
  // The wall on the right is cut away. Only its corner is left, so the room ends somewhere.
  for (let i = 0; i < 4; i++) for (const y of [0.9, 2.575]) bits.push([cube(0.24, 1.675, 0.3), paper[i % 2], { at: [right + 0.12, y + 0.8375, back + 0.15 + i * 0.3] }]);
  // A small diamond in every second stripe, printed a little crooked.
  const print = (x: number, y: number, z: number, side: boolean) => bits.push([cube(side ? 0.012 : 0.085, 0.085, side ? 0.085 : 0.012), '#3d86a8', { at: [x, y, z], turn: side ? [QUARTER / 2, 0, 0] : [0, 0, QUARTER / 2] }]);
  for (let row = 0; row < 6; row++) {
    const y = 1.45 + row * 0.5;
    for (let i = row % 2; i < 40; i += 2) { const x = left + 0.18 + i * 0.36; if (x < right && !(x > WINDOW.left - 0.3 && x < WINDOW.right + 0.3 && y < WINDOW.high + 0.2)) print(x, y, back + 0.002, false); }
    for (let i = row % 2; i < 30; i += 2) { const z = back + 0.18 + i * 0.36; if (z < front) print(left + 0.002, y, z, true); }
  }
  const walls = shaded(build(bits), (_x, y) => 0.5 + 0.5 * smooth(high + 0.6, high - 1.9, y) * (0.72 + 0.28 * smooth(0.8, 1.7, y)));

  // Boards below, a rail to lean on, and a dark cap on top.
  const wood: Bit[] = [];
  const next = luck(5);
  const boards = ['#8d4c31', '#96543a', '#84452c'];
  for (let x = left; x < right; x += 0.42) wood.push([cube(0.4, 1.02, 0.3), boards[Math.floor(next() * 3)], { at: [Math.min(x + 0.21, right - 0.2), 0.51, back - 0.1] }]);
  for (let z = back; z < front; z += 0.42) wood.push([cube(0.3, 1.02, 0.4), boards[Math.floor(next() * 3)], { at: [left - 0.1, 0.51, Math.min(z + 0.21, front - 0.2)] }]);
  const [wide, deep] = [right - left, front - back];
  for (let i = 0; i < 3; i++) wood.push([cube(0.3, 1.02, 0.4), boards[i], { at: [right + 0.1, 0.51, back + 0.2 + i * 0.4] }]);
  wood.push(
    [box(0.42, 0.1, 1.24, 0.04, 1), '#d08a55', { at: [right + 0.06, 1.04, back + 0.58] }], [box(0.4, 0.2, 1.24, 0.04, 1), '#6a3524', { at: [right + 0.06, 0.1, back + 0.58] }], [box(0.44, 0.2, 1.5, 0.05, 1), '#133244', { at: [right + 0.12, high + 0.06, back + 0.5] }],
    [box(wide + 0.1, 0.1, 0.42, 0.04, 1), '#d08a55', { at: [(left + right) / 2, 1.04, back - 0.06] }], [box(0.42, 0.1, deep + 0.1, 0.04, 1), '#d08a55', { at: [left - 0.06, 1.04, (back + front) / 2] }],
    [box(wide + 0.1, 0.2, 0.4, 0.04, 1), '#6a3524', { at: [(left + right) / 2, 0.1, back - 0.06] }], [box(0.4, 0.2, deep + 0.1, 0.04, 1), '#6a3524', { at: [left - 0.06, 0.1, (back + front) / 2] }],
    [box(wide + 0.36, 0.2, 0.44, 0.05, 1), '#133244', { at: [(left + right) / 2, high + 0.06, back - 0.12] }], [box(0.44, 0.2, deep + 0.36, 0.05, 1), '#133244', { at: [left - 0.12, high + 0.06, (back + front) / 2] }],
  );
  return [walls, shaded(build(wood), (_x, y) => 0.72 + 0.28 * smooth(0, 0.7, y))];
};

/** The frame, the sill, and the two wings that stand open are made apart, because the wings swing. */
const makeWindow = (): Bit[] => {
  const { left, right, low, high, x, z } = WINDOW;
  const cream = '#e9d3a8';
  const wide = right - left;
  return [
    [box(wide + 0.36, 0.17, 0.42, 0.04, 1), cream, { at: [x, high + 0.07, z - 0.05] }],
    [box(0.17, high - low + 0.1, 0.42, 0.04, 1), cream, { at: [left - 0.07, (low + high) / 2, z - 0.05] }],
    [box(0.17, high - low + 0.1, 0.42, 0.04, 1), cream, { at: [right + 0.07, (low + high) / 2, z - 0.05] }],
    [box(wide + 0.5, 0.12, 0.62, 0.05, 1), '#f3e2bd', { at: [x, low - 0.04, z + 0.1] }],
    // Rail for the curtains.
    [rod(0.035, wide + 1.3, 8), '#c48a3c', { at: [x, high + 0.32, z + 0.2], turn: [0, 0, QUARTER] }],
    [new SphereGeometry(0.075, 10, 8), '#e0a64c', { at: [left - 0.67, high + 0.32, z + 0.2] }],
    [new SphereGeometry(0.075, 10, 8), '#e0a64c', { at: [right + 0.67, high + 0.32, z + 0.2] }],
    // A pot on the sill, and a spare feather.
    [turned([[0, 0], [0.1, 0], [0.13, 0.17], [0.145, 0.2], [0.12, 0.2], [0, 0.17]], 12), '#c8643f', { at: [left + 0.24, low + 0.02, z + 0.16] }],
    ...[0, 1, 2, 3, 4].map((i): Bit => [new ConeGeometry(0.05, 0.3, 5), i % 2 ? '#3f9a63' : '#55b878', { at: [left + 0.24 + Math.sin(i * 1.26) * 0.06, low + 0.32, z + 0.16 + Math.cos(i * 1.26) * 0.06], turn: [Math.cos(i * 1.26) * 0.5, 0, -Math.sin(i * 1.26) * 0.5] }]),
  ];
};

export const makeWing = () => {
  const [wide, high] = [(WINDOW.right - WINDOW.left) / 2 - 0.02, WINDOW.high - WINDOW.low - 0.04];
  const cream = '#e9d3a8';
  const bar = (x: number, y: number, w: number, h: number): Bit => [box(w, h, 0.07, 0.02, 1), cream, { at: [x, y, 0] }];
  return build([bar(wide / 2, 0.04, wide, 0.09), bar(wide / 2, high - 0.04, wide, 0.09), bar(0.045, high / 2, 0.09, high), bar(wide - 0.045, high / 2, 0.09, high), bar(wide / 2, high / 2, 0.05, high), bar(wide / 2, high * 0.55, wide, 0.05)]);
};

const makeTable = (): Bit[] => {
  const { x, y, z } = TABLE;
  const dark = '#7c4527';
  const legs = [-2.9, 2.9].flatMap((dx) => [-1.42, 1.18].map((dz): Bit => [turned([[0, 0], [0.13, 0], [0.13, 0.1], [0.09, 0.16], [0.15, 0.42], [0.16, 0.56], [0.1, 0.66], [0.17, 0.72], [0.17, 0.84], [0, 0.84]], 12), dark, { at: [x + dx, 0, z + dz] }]));
  const boards = [-1.5, -0.84, -0.18, 0.48, 1.14].map((dz, i): Bit => [box(6.9, 0.13, 0.65, 0.035, 1), ['#b8743f', '#c07d47', '#b06c3a'][i % 3], { at: [x, y - 0.066, z + dz] }]);
  return [
    ...boards, ...legs,
    [cube(6.2, 0.2, 0.08), dark, { at: [x, y - 0.22, z - 1.45] }], [cube(6.2, 0.2, 0.08), dark, { at: [x, y - 0.22, z + 1.2] }],
    [cube(0.08, 0.2, 2.6), dark, { at: [x - 3, y - 0.22, z - 0.12] }], [cube(0.08, 0.2, 2.6), dark, { at: [x + 3, y - 0.22, z - 0.12] }],
    [box(5.6, 0.09, 0.14, 0.03, 1), dark, { at: [x, 0.24, z] }], [box(0.14, 0.09, 2.7, 0.03, 1), dark, { at: [x - 2.9, 0.24, z] }], [box(0.14, 0.09, 2.7, 0.03, 1), dark, { at: [x + 2.9, 0.24, z] }],
  ];
};

/** Moves a set of pieces up, onto the stage. */
const lift = (bits: Bit[], by: number): Bit[] => bits.map(([shape, color, { at = [0, 0, 0], ...rest } = {}, glow]) => [shape, color, { ...rest, at: [at[0], at[1] + by, at[2]] }, glow]);

/** The stage: planks the other way round, a riser with boards, a brass edge, and one step for you. */
const makeStage = (): Bit[] => {
  const { left, right, front, high } = STAGE;
  const next = luck(31);
  const bits: Bit[] = [];
  const woods = ['#8f5434', '#9b5e3b', '#86502f'];
  const deep = front - ROOM.back;
  for (let x = left; x < right - 0.05; x += 0.42) bits.push([cube(0.4, 0.06, deep), woods[Math.floor(next() * 3)], { at: [Math.min(x + 0.21, right - 0.2), high - 0.03, (front + ROOM.back) / 2] }], [cube(0.4, high - 0.06, 0.06), ['#25606e', '#2a6977'][Math.floor(next() * 2)], { at: [Math.min(x + 0.21, right - 0.2), (high - 0.06) / 2, front - 0.06] }]);
  bits.push([cube(0.06, high - 0.06, deep), '#25606e', { at: [right - 0.05, (high - 0.06) / 2, (front + ROOM.back) / 2] }], [box(right - left + 0.06, 0.07, 0.1, 0.03, 1), '#e0a64c', { at: [(left + right) / 2, high - 0.025, front] }], [box(0.1, 0.07, deep, 0.03, 1), '#e0a64c', { at: [right, high - 0.025, (front + ROOM.back) / 2] }]);
  // A round mat where each of them stands.
  const mat = (at: Vector3, color: string, light: string) => bits.push([rod(0.62, 0.02, 28), color, { at: [at.x, high + 0.008, at.z] }], [rod(0.53, 0.02, 28), light, { at: [at.x, high + 0.012, at.z] }], [rod(0.46, 0.02, 28), color, { at: [at.x, high + 0.016, at.z] }]);
  mat(PLACES.scout.at, '#1f7f6c', '#7fe0c6'); mat(PLACES.quill.at, '#2f55a8', '#a9c4ff'); mat(PLACES.ledger.at, '#a8472a', '#ffc3a4');
  return bits;
};

/** Quill works here. Paper everywhere, pencils in a cup, a screen full of lines. */
const makeQuillDesk = (): Bit[] => {
  const [x, y, z] = [-1.5, 1, -3.82];
  const next = luck(23);
  const bits: Bit[] = [
    [box(2.75, 0.1, 1.16, 0.035, 1), '#c9854d', { at: [x, y - 0.05, z] }],
    [box(0.66, 0.9, 1, 0.03, 1), '#3b6a9e', { at: [x - 0.92, 0.45, z] }],
    ...[0.2, 0.46, 0.72].map((h): Bit => [box(0.56, 0.21, 0.06, 0.02, 1), '#4a7db5', { at: [x - 0.92, h, z + 0.51] }]),
    ...[0.2, 0.46, 0.72].map((h): Bit => [new SphereGeometry(0.035, 8, 6), '#ffd98a', { at: [x - 0.92, h, z + 0.56] }]),
    [box(0.1, 0.9, 0.9, 0.03, 1), '#7c4527', { at: [x + 1.2, 0.45, z] }],
    // The screen: chubby, with lines of code that say nothing.
    [box(0.92, 0.72, 0.5, 0.1, 2), '#dcc9a6', { at: [x - 0.72, y + 0.5, z - 0.16], turn: [0, 0.22, 0] }],
    [box(0.5, 0.12, 0.4, 0.04, 1), '#b7a27d', { at: [x - 0.72, y + 0.08, z - 0.16], turn: [0, 0.22, 0] }],
  ];
  const [c, s] = [Math.cos(0.22), Math.sin(0.22)];
  const face = (dx: number, dy: number, w: number, h: number, color: string, glow: number, out: number) => bits.push([cube(w, h, 0.012), color, { at: [x - 0.72 + dx * c + (0.255 + out) * s, y + 0.52 + dy, z - 0.16 - dx * s + (0.255 + out) * c], turn: [0, 0.22, 0] }, glow]);
  face(0, 0, 0.74, 0.52, '#0c2036', 0.5, 0);
  [['#7eaef5', 0.2, 0], ['#d3efe0', 0.34, 0.05], ['#5bd08a', 0.26, 0.05], ['#5bd08a', 0.4, 0.1], ['#ffc83d', 0.3, 0.1], ['#d3efe0', 0.2, 0.05], ['#7eaef5', 0.12, 0]].forEach(([color, long, inset], i) => face(-0.3 + (inset as number) + (long as number) / 2, 0.19 - i * 0.063, long as number, 0.026, color as string, 1.5, 0.008));
  // Paper: one neat pile, one that slid, and sheets that nobody will ever sort.
  for (let i = 0; i < 9; i++) bits.push([box(0.46, 0.022, 0.6, 0.004, 1), i % 3 === 1 ? '#e8dcc0' : '#fbf3dd', { at: [x + 0.32 + (next() - 0.5) * 0.05, y + 0.012 + i * 0.022, z + 0.12 + (next() - 0.5) * 0.05], turn: [0, (next() - 0.5) * 0.3, 0] }]);
  for (const [dx, dz, turn] of [[-0.12, 0.34, 0.4], [-0.3, 0.3, -0.3], [0.62, 0.36, 0.9]]) bits.push([cube(0.4, 0.008, 0.54), '#fff8e6', { at: [x + dx, y + 0.008, z + dz], turn: [0, turn, 0] }]);
  // The cup with pencils. One of them is much too long.
  bits.push([turned([[0, 0], [0.105, 0], [0.12, 0.26], [0.1, 0.26], [0.09, 0.04], [0, 0.04]], 14), '#2e8f86', { at: [x - 0.02, y, z - 0.32] }]);
  [['#ffb03a', 0.5], ['#6f9bff', 0.42], ['#ff8a5c', 0.44], ['#f6efdc', 0.4], ['#ffb03a', 0.74]].forEach(([color, long], i) => {
    const [ax, az] = [Math.cos(i * 1.26) * 0.05, Math.sin(i * 1.26) * 0.05];
    const tilt: [number, number, number] = [az * 4.4, 0, -ax * 4.4];
    const l = long as number;
    const up = new Vector3(0, 1, 0).applyMatrix4(new Matrix4().makeRotationX(tilt[0])).applyMatrix4(new Matrix4().makeRotationZ(tilt[2]));
    const from = new Vector3(x - 0.02 + ax, y + 0.05, z - 0.32 + az);
    const middle = from.clone().addScaledVector(up, l / 2), tip = from.clone().addScaledVector(up, l + 0.035);
    bits.push([rod(0.02, l, 6), color as string, { at: [middle.x, middle.y, middle.z], turn: tilt }], [new ConeGeometry(0.02, 0.07, 6), '#2b2622', { at: [tip.x, tip.y, tip.z], turn: tilt }]);
  });
  return bits;
};

/** Drawings on a string above Quill's desk. Houses, arrows, a van: pictures, no words. */
const makePinned = (): Bit[] => {
  const z = ROOM.back + 0.03;
  const bits: Bit[] = [];
  const sheet = (x: number, y: number, w: number, h: number, tilt: number, color: string, marks: [number, number, number, number, string][]) => {
    const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
    bits.push([cube(w, h, 0.02), color, { at: [x, y, z], turn: [0, 0, tilt] }]);
    for (const [dx, dy, mw, mh, ink] of marks) bits.push([cube(mw, mh, 0.012), ink, { at: [x + dx * c - dy * s, y + dx * s + dy * c, z + 0.014], turn: [0, 0, tilt] }]);
    bits.push([new SphereGeometry(0.036, 8, 6), '#ffc83d', { at: [x - (h / 2 - 0.05) * s, y + (h / 2 - 0.05) * c, z + 0.03] }]);
  };
  const ink = '#2c4a63';
  sheet(-2.2, 2.78, 0.56, 0.74, 0.06, '#f7edd2', [[-0.08, 0.12, 0.26, 0.22, '#6f9bff'], [0.02, -0.08, 0.36, 0.03, ink], [-0.03, -0.16, 0.26, 0.03, ink], [0.03, -0.24, 0.38, 0.03, ink]]);
  sheet(-1.5, 2.98, 0.72, 0.5, -0.05, '#cfe3ee', [[-0.2, 0, 0.16, 0.16, '#3ec6a4'], [0.2, 0, 0.16, 0.16, '#ff8a5c'], [0, 0, 0.24, 0.026, ink], [0.05, 0.04, 0.1, 0.026, ink]]);
  sheet(-0.82, 2.76, 0.5, 0.66, 0.09, '#f7edd2', [[0, 0.1, 0.3, 0.03, ink], [0, 0, 0.3, 0.03, ink], [-0.05, -0.1, 0.2, 0.03, ink], [0.1, -0.2, 0.14, 0.12, '#ffc83d']]);
  sheet(-1.6, 2.44, 0.44, 0.44, -0.12, '#ffd972', [[0, 0.06, 0.26, 0.03, ink], [-0.03, -0.04, 0.2, 0.03, ink]]);
  return bits;
};

/** Ledger counts here: a counter, a roll of paper as long as the night, a bell. */
const makeStand = (): Bit[] => {
  const [x, z] = [2.02, -3.86];
  const bits: Bit[] = [
    [box(2.3, 0.95, 0.9, 0.05, 1), '#a3492f', { at: [x, 0.475, z] }], [box(2.46, 0.11, 1.08, 0.04, 1), '#f0dcb4', { at: [x, 1, z] }],
    ...[-0.74, 0, 0.74].map((dx): Bit => [box(0.62, 0.62, 0.06, 0.03, 1), '#bd5a3b', { at: [x + dx, 0.5, z + 0.45] }]),
    // Files in a rack: every colour, all of them overdue.
    ...[0, 1, 2, 3, 4, 5].map((i): Bit => [box(0.09, 0.44, 0.34, 0.02, 1), ['#3ec6a4', '#f6efdc', '#6f9bff', '#ffb03a', '#f6efdc', '#8f6bff'][i], { at: [x + 0.5 + i * 0.105, 1.27, z - 0.2], turn: [0, 0, i === 5 ? 0.24 : 0] }]),
    // The arms that hold the paper roll.
    [box(0.08, 0.5, 0.3, 0.02, 1), '#4b5a66', { at: [x - 0.98, 1.3, z] }], [box(0.08, 0.5, 0.3, 0.02, 1), '#4b5a66', { at: [x - 0.3, 1.3, z] }],
    [rod(0.035, 0.86, 8), '#c9d3da', { at: [x - 0.64, 1.42, z], turn: [0, 0, QUARTER] }],
    // The bell, for when the numbers fit.
    [rod(0.15, 0.035, 16), '#5b3a24', { at: [x + 0.12, 1.07, z + 0.3] }], [new SphereGeometry(0.12, 14, 8, 0, Math.PI * 2, 0, QUARTER), '#f2c35a', { at: [x + 0.12, 1.09, z + 0.3] }], [new SphereGeometry(0.028, 8, 6), '#fff0c2', { at: [x + 0.12, 1.225, z + 0.3] }],
  ];
  return bits;
};

const makeBoard = (): Bit[] => {
  const [x, y, z] = [2.02, 2.78, ROOM.back + 0.04];
  const bits: Bit[] = [[box(2.3, 1.4, 0.1, 0.03, 1), '#5e3a24', { at: [x, y, z] }], [cube(2.1, 1.2, 0.05), '#d79f63', { at: [x, y, z + 0.04] }]];
  const notes: [number, number, string, number][] = [[-0.72, 0.28, '#fff6e0', 0.05], [-0.05, 0.3, '#ffd257', -0.06], [0.66, 0.26, '#fff6e0', 0.04], [-0.55, -0.3, '#9fdccb', -0.08], [0.14, -0.26, '#fff6e0', 0.07], [0.76, -0.3, '#ffb496', -0.03]];
  for (const [dx, dy, color, tilt] of notes) {
    bits.push([cube(0.44, 0.46, 0.02), color, { at: [x + dx, y + dy, z + 0.08], turn: [0, 0, tilt] }]);
    for (const [ly, long] of [[0.08, 0.28], [0, 0.3], [-0.08, 0.2]]) bits.push([cube(long, 0.026, 0.012), '#41566b', { at: [x + dx - (0.3 - long) / 2, y + dy + ly, z + 0.094], turn: [0, 0, tilt] }]);
    bits.push([new SphereGeometry(0.034, 8, 6), '#2e8f86', { at: [x + dx, y + dy + 0.19, z + 0.11] }]);
  }
  // Thread from job to job. Somebody thinks they are all the same bug.
  const thread = (from: number, to: number) => { const [a, b] = [notes[from], notes[to]]; const [dx, dy] = [b[0] - a[0], b[1] - a[1]]; bits.push([cube(Math.hypot(dx, dy), 0.014, 0.014), '#ff8a5c', { at: [x + (a[0] + b[0]) / 2, y + (a[1] + b[1]) / 2 + 0.19, z + 0.125], turn: [0, 0, Math.atan2(dy, dx)] }]); };
  thread(0, 4); thread(4, 2); thread(3, 4);
  return bits;
};

/** Scout's corner: a brass telescope, rolled maps. */
const makePerch = (): Bit[] => {
  const bits: Bit[] = [
    // The maps.
    [turned([[0, 0], [0.17, 0], [0.19, 0.42], [0.17, 0.42], [0.15, 0.04], [0, 0.04]], 12), '#8a5a3c', { at: [-6.6, 0, -1.75] }],
    ...[[-0.05, 0.03, 0.95, 0.1], [0.06, -0.02, 1.2, -0.12], [0, 0.07, 0.82, 0.02]].map(([dx, dz, high, tilt], i): Bit => [rod(0.05, high, 8), ['#f7edd2', '#e3d2a4', '#cfe3ee'][i], { at: [-6.6 + dx, high / 2 + 0.04, -1.75 + dz], turn: [0, 0, tilt] }]),
  ];
  // The telescope looks at the town. Its legs meet at one knob.
  const at = new Vector3(-5.35, 1.36 + STAGE.high, -2.95);
  for (let i = 0; i < 3; i++) {
    const angle = i * 2.094 + 0.4;
    const foot = new Vector3(at.x + Math.sin(angle) * 0.36, STAGE.high, at.z + Math.cos(angle) * 0.36);
    bits.push([new TubeGeometry(new CatmullRomCurve3([at.clone(), foot]), 1, 0.022, 6), '#6a3524']);
  }
  const lens: [number, number, number] = [-1.15, -0.62, 0];
  const along = new Vector3(0, 1, 0).applyMatrix4(new Matrix4().makeRotationX(lens[0])).applyMatrix4(new Matrix4().makeRotationY(lens[1]));
  const part = (d: number) => [at.x + along.x * d, at.y + 0.08 + along.y * d, at.z + along.z * d] as [number, number, number];
  bits.push([new SphereGeometry(0.07, 10, 8), '#c08a3a', { at: [at.x, at.y, at.z] }], [rod(0.085, 0.5, 14), '#e0a64c', { at: part(-0.1), turn: lens }], [rod(0.105, 0.36, 14), '#24556b', { at: part(0.3), turn: lens }], [rod(0.12, 0.07, 14), '#f2c35a', { at: part(0.48), turn: lens }], [rod(0.05, 0.16, 12), '#e0a64c', { at: part(-0.42), turn: lens }]);
  return bits;
};

/** Your corner: a door, a coat, boots, and the board that keeps the lights on. */
const makeLeftWall = (): Bit[] => {
  const x = ROOM.left;
  const sun = '#ffc83d';
  const bits: Bit[] = [
    [box(0.18, 2.86, 1.62, 0.05, 1), '#e9d3a8', { at: [x + 0.02, 1.4, 3.3] }], [box(0.16, 2.66, 1.38, 0.04, 1), '#2c7c86', { at: [x + 0.07, 1.33, 3.3] }],
    [box(0.06, 0.86, 1, 0.03, 1), '#24666f', { at: [x + 0.15, 0.62, 3.3] }],
    [rod(0.42, 0.06, 24), '#e9d3a8', { at: [x + 0.15, 1.95, 3.3], turn: [0, 0, QUARTER] }], [rod(0.34, 0.07, 24), '#1d4e86', { at: [x + 0.155, 1.95, 3.3], turn: [0, 0, QUARTER] }, 0.7],
    [box(0.06, 0.7, 0.05, 0.01, 1), '#e9d3a8', { at: [x + 0.18, 1.95, 3.3] }], [box(0.06, 0.05, 0.7, 0.01, 1), '#e9d3a8', { at: [x + 0.18, 1.95, 3.3] }],
    [new SphereGeometry(0.075, 12, 8), '#f2c35a', { at: [x + 0.24, 1.22, 2.78] }],
    [box(1.1, 0.04, 1.5, 0.02, 1), '#5c4a3a', { at: [x + 0.85, 0.03, 3.3] }], [box(0.94, 0.05, 1.34, 0.02, 1), '#7d6650', { at: [x + 0.85, 0.032, 3.3] }],
    // Hooks and the yellow coat.
    [box(0.07, 0.16, 1.5, 0.03, 1), '#7c4527', { at: [x + 0.05, 2.2, 1.62] }],
    ...[1.1, 1.62, 2.14].map((z): Bit => [rod(0.025, 0.2, 8), '#d9a24a', { at: [x + 0.15, 2.2, z], turn: [0, 0, 1.2] }]),
    [turned([[0, 0.02], [0.33, 0], [0.3, 0.3], [0.22, 0.75], [0.17, 1], [0.1, 1.1], [0, 1.12]], 16), sun, { at: [x + 0.28, 0.98, 1.62], size: [0.62, 1, 1] }],
    [new CapsuleGeometry(0.085, 0.62, 3, 8), '#f2b930', { at: [x + 0.34, 1.52, 1.34], turn: [0.16, 0, 0.05] }], [new CapsuleGeometry(0.085, 0.62, 3, 8), '#f2b930', { at: [x + 0.34, 1.52, 1.9], turn: [-0.16, 0, 0.05] }],
    [new SphereGeometry(0.17, 12, 8), '#f2b930', { at: [x + 0.3, 2.06, 1.62], size: [0.7, 0.8, 1] }],
    ...[1.3, 1.52, 1.74].map((y): Bit => [new SphereGeometry(0.026, 8, 6), '#6a3524', { at: [x + 0.49 - (y - 1.3) * 0.12, y, 1.62] }]),
    // Boots. The left one fell over.
    [box(0.2, 0.4, 0.17, 0.06, 1), sun, { at: [x + 0.38, 0.22, 1.42] }], [box(0.34, 0.15, 0.17, 0.06, 1), sun, { at: [x + 0.46, 0.09, 1.42] }],
    [box(0.4, 0.17, 0.2, 0.06, 1), sun, { at: [x + 0.52, 0.1, 1.86], turn: [0, 0.5, 0] }], [box(0.15, 0.17, 0.34, 0.06, 1), sun, { at: [x + 0.66, 0.1, 1.95], turn: [0, 0.5, 0] }],
    // A picture: the sea at night, one small boat.
    [box(0.07, 1.06, 1.5, 0.03, 1), '#d9a24a', { at: [x + 0.03, 2.75, -1.35] }], [cube(0.03, 0.88, 1.32), '#14405e', { at: [x + 0.07, 2.75, -1.35] }], [cube(0.03, 0.34, 1.32), '#1f7288', { at: [x + 0.075, 2.48, -1.35] }],
    [rod(0.15, 0.03, 20), '#ffe2a0', { at: [x + 0.085, 2.97, -1.02], turn: [0, 0, QUARTER] }, 0.25], [cube(0.03, 0.07, 0.34), '#f6efdc', { at: [x + 0.09, 2.66, -1.62] }], [new ConeGeometry(0.13, 0.32, 3), '#ff8a5c', { at: [x + 0.09, 2.86, -1.6], size: [0.2, 1, 1] }],
  ];
  return bits;
};

const makePowerBoard = (): Bit[] => {
  const [x, y, z] = [3.55, 2.2, ROOM.back + 0.08];
  return [
    [box(0.62, 0.95, 0.18, 0.04, 1), '#56707e', { at: [x, y, z] }], [box(0.5, 0.82, 0.06, 0.03, 1), '#3b525f', { at: [x, y, z + 0.09] }],
    ...[-0.13, 0.13].flatMap((dx) => [0.24, 0.05].map((dy): Bit => [rod(0.05, 0.08, 10), '#e9d3a8', { at: [x + dx, y + dy, z + 0.14], turn: [QUARTER, 0, 0] }])),
    [rod(0.045, 1.6, 8), '#26343d', { at: [x, y - 1.2, z] }], [rod(0.045, 1.6, 8), '#26343d', { at: [x, y + 1.25, z] }],
  ];
};

/** The rug under the table: night blue, so the warm wood stands out on it. */
const makeRug = (): Bit[] => {
  const [x, z] = [TABLE.x, TABLE.z + 0.2];
  const layer = (wide: number, deep: number, color: string, n: number): Bit => [cube(wide, 0.02, deep), color, { at: [x, 0.006 + n * 0.004, z] }];
  const bits: Bit[] = [layer(8.6, 5.4, '#24406e', 0), layer(8.2, 5, '#f0d9a6', 1), layer(8, 4.8, '#24406e', 2), layer(7.4, 4.2, '#2f8f8a', 3), layer(7.2, 4, '#2b4c80', 4)];
  for (let i = 0; i < 27; i++) for (const side of [-1, 1]) bits.push([cube(0.26, 0.016, 0.07), '#f0d9a6', { at: [x + side * 4.42, 0.01, z - 2.55 + i * 0.196] }]);
  for (let i = 0; i < 13; i++) for (const side of [-1, 1]) bits.push([cube(0.2, 0.016, 0.2), i % 2 ? '#ff8a5c' : '#f0d9a6', { at: [x - 3.6 + i * 0.6, 0.024, z + side * 2.25], turn: [0, Math.PI / 4, 0] }]);
  return bits;
};

/** Cables: from the table to the power board, and one that somebody will trip over. */
const makeCables = (): Bit[] => {
  const line = (points: [number, number, number][], color: string, thick = 0.032): Bit => [new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), points.length * 7, thick, 5), color];
  return [
    line([[3, 0.62, -0.5], [3.3, 0.2, -0.9], [3.6, 0.035, -1.6], [3.2, 0.035, -2.5], [3.7, 0.035, -3.4], [3.58, 0.06, -4.3], [3.55, 0.9, -4.42]], '#1a2830', 0.045),
    line([[2.8, 0.62, -0.62], [3.05, 0.1, -1.2], [3.25, 0.035, -2.1], [3.5, 0.035, -2.9], [3.35, 0.035, -4.1], [3.45, 0.5, -4.42]], '#d9793f'),
    line([[-3, 0.6, 0.2], [-3.5, 0.1, 0.5], [-4.4, 0.035, 1.1], [-5.3, 0.035, 0.7], [-6.1, 0.035, 0.35]], '#1a2830'),
  ];
};

/** The pendant over the table: an enamel hat on a long cord. */
export const makePendant = () => build([
  [turned([[0.1, 0.42], [0.16, 0.38], [0.24, 0.3], [0.62, 0.06], [0.66, 0], [0.62, 0.012], [0.22, 0.27], [0.1, 0.36]], 28), '#1f6f72'],
  [turned([[0, 0.2], [0.13, 0.18], [0.17, 0.08], [0.13, 0], [0, -0.04]], 14), '#ffe2b0', {}, 3.2],
  [rod(0.02, 5, 6), '#10202a', { at: [0, 2.9, 0] }],
  [rod(0.09, 0.16, 12, 0.05), '#d9a24a', { at: [0, 0.46, 0] }],
]);

/** The studio phone. Yellow, because it is yours. */
export const makePhone = () => ({
  base: build([
    [box(0.5, 0.16, 0.42, 0.06, 2), '#ffc83d', { at: [0, 0.09, 0] }], [box(0.4, 0.14, 0.26, 0.05, 2), '#f2b930', { at: [0, 0.2, -0.04] }],
    [rod(0.13, 0.03, 18), '#fff0c8', { at: [0, 0.2, 0.13], turn: [0.7, 0, 0] }], [rod(0.055, 0.045, 12), '#6a3524', { at: [0, 0.205, 0.135], turn: [0.7, 0, 0] }],
    ...[0, 1, 2, 3, 4, 5, 6].map((i): Bit => [new SphereGeometry(0.016, 6, 5), '#6a3524', { at: [Math.cos(i * 0.8) * 0.092, 0.206 + Math.sin(i * 0.8) * 0.06, 0.142 - Math.sin(i * 0.8) * 0.07] }]),
    [box(0.07, 0.09, 0.1, 0.02, 1), '#f2b930', { at: [-0.14, 0.3, -0.04] }], [box(0.07, 0.09, 0.1, 0.02, 1), '#f2b930', { at: [0.14, 0.3, -0.04] }],
  ]),
  horn: build([
    [new CapsuleGeometry(0.055, 0.42, 4, 10), '#ffc83d', { turn: [0, 0, QUARTER], at: [0, 0.05, 0] }],
    [rod(0.1, 0.1, 14, 0.08), '#ffc83d', { at: [-0.25, 0, 0] }], [rod(0.1, 0.1, 14, 0.08), '#ffc83d', { at: [0.25, 0, 0] }],
  ]),
});

/** The red lamp that turns when something breaks. */
export const makeBeacon = () => ({
  base: build([[box(0.36, 0.12, 0.3, 0.04, 1), '#3a4852', { at: [0, 0, 0] }], [rod(0.16, 0.06, 18), '#c9d3da', { at: [0, 0.08, 0] }]]),
  dome: build([[turned([[0.135, 0], [0.14, 0.12], [0.11, 0.24], [0.05, 0.3], [0, 0.31]], 18), '#e4503a']]),
});

/** The press for the front page: two rollers, a bed, a big wheel. */
export const makePress = () => {
  const roller = build([[rod(0.24, 1.3, 20), '#38434d', { turn: [0, 0, QUARTER] }], [rod(0.27, 0.08, 20), '#d9a24a', { at: [-0.6, 0, 0], turn: [0, 0, QUARTER] }], [rod(0.27, 0.08, 20), '#d9a24a', { at: [0.6, 0, 0], turn: [0, 0, QUARTER] }], [cube(1.05, 0.03, 0.06), '#6b7a86', { at: [0, 0.235, 0] }], [cube(1.05, 0.03, 0.06), '#6b7a86', { at: [0, -0.235, 0] }]]);
  const wheel = build([[new TorusGeometry(0.46, 0.05, 8, 26), '#c8643f'], ...[0, 1, 2].map((i): Bit => [rod(0.03, 0.9, 6), '#c8643f', { turn: [0, 0, (i * Math.PI) / 3] }]), [rod(0.09, 0.14, 12), '#f2c35a', { turn: [QUARTER, 0, 0] }], [rod(0.04, 0.2, 8), '#f2c35a', { at: [0, 0.46, 0.1], turn: [QUARTER, 0, 0] }]]);
  const body = build([
    [box(0.16, 1.5, 1.1, 0.05, 1), '#24666f', { at: [-0.78, 0.75, 0] }], [box(0.16, 1.5, 1.1, 0.05, 1), '#24666f', { at: [0.78, 0.75, 0] }],
    [box(1.8, 0.16, 0.5, 0.05, 1), '#2c7c86', { at: [0, 1.5, 0] }], [box(1.5, 0.1, 1.5, 0.03, 1), '#c9854d', { at: [0, 0.66, 0.45] }], [box(1.7, 0.18, 1.2, 0.04, 1), '#1a4b54', { at: [0, 0.09, 0] }],
    [box(1.2, 0.05, 0.8, 0.01, 1), '#fbf3dd', { at: [0, 0.735, 0.72] }], [box(1.1, 0.26, 0.7, 0.02, 1), '#f7edd2', { at: [0, 0.31, 0.02] }],
    [turned([[0, 0], [0.09, 0], [0.09, 0.2], [0.05, 0.24], [0.05, 0.3], [0, 0.3]], 12), '#8f6bff', { at: [0.62, 1.58, 0] }], [turned([[0, 0], [0.09, 0], [0.09, 0.2], [0.05, 0.24], [0.05, 0.3], [0, 0.3]], 12), '#26323a', { at: [0.4, 1.58, 0.06] }],
  ]);
  return { roller, wheel, body };
};

/** A round bowl with sand, a plant and a small castle. */
export const makeBowl = () => ({
  inside: build([
    [turned([[0, 0.02], [0.17, 0.02], [0.22, 0.09], [0, 0.11]], 16), '#e8c382'], [new ConeGeometry(0.03, 0.2, 5), '#3f9a63', { at: [-0.09, 0.2, -0.05], turn: [0.1, 0, 0.2] }], [new ConeGeometry(0.03, 0.26, 5), '#55b878', { at: [-0.05, 0.22, -0.08] }],
    [box(0.07, 0.1, 0.07, 0.01, 1), '#ff8a5c', { at: [0.09, 0.14, -0.06] }], [new ConeGeometry(0.05, 0.08, 4), '#8f6bff', { at: [0.09, 0.23, -0.06] }],
  ]),
  glass: turned([[0.14, 0.005], [0.2, 0.02], [0.27, 0.12], [0.285, 0.21], [0.25, 0.33], [0.19, 0.39], [0.21, 0.41]], 22),
  fish: build([[new SphereGeometry(0.062, 10, 8), '#ff9d2e', { size: [0.62, 0.86, 1.2] }], [new ConeGeometry(0.055, 0.09, 4), '#ffc83d', { at: [0, 0, -0.1], turn: [QUARTER, 0, 0], size: [0.3, 1, 1] }], [new SphereGeometry(0.014, 6, 5), '#10222b', { at: [0.034, 0.014, 0.036] }], [new SphereGeometry(0.014, 6, 5), '#10222b', { at: [-0.034, 0.014, 0.036] }]]),
});

/** Somebody is home behind more than a third of the windows, whatever the dice of the paint say. */
const lived = (house: BufferGeometry) => {
  const copy = house.clone();
  const { info } = copy.attributes;
  for (let i = 0; i < info.count; i++) if (info.getZ(i) > 0.75 && (info.getY(i) * 57.31) % 1 < 0.36) info.setZ(i, 0.5);
  return copy;
};

/** The houses behind the window. Far away and small enough to be cheap, bright enough to feel company. */
const makeOutside = (kit: Kit, glow: Glow) => {
  const group = new Group();
  const plan: [string, number, number, number, number][] = [
    ['building_E', -11.5, -15, 0.3, 3.4], ['building_G', -6.6, -17, -0.1, 3.4], ['building_C', -2.4, -16, 0.1, 3.4], ['building_F', 2.4, -18, 0, 3.4], ['building_D', 7.6, -16, -0.2, 3.4],
    ['building_H', -8.4, -25, 0.2, 3.6], ['building_A', -4, -24, -0.2, 3.6], ['building_E', 1, -26, 0.1, 3.6], ['building_G', 6, -25, -0.2, 3.6], 
    ['building_F', -17, -8, 1.4, 3.4], ['building_B', -17, 6, 1.6, 3.4], ['building_D', 13, -13, -0.5, 3.4], ['building_A', 16.5, -7, -1.2, 3.4], 
    ['building_F', 0, -36, -0.1, 3.8], 
  ];
  const names = [...new Set(plan.map(([name]) => name))];
  // They glow a little by themselves: that is the haze between here and there.
  const paint = toyPaint(glow, kit.assets.toySheet, { color: '#7f9fc0', emissive: '#16406a', emissiveIntensity: 0.2 });
  for (const name of names) {
    const list = plan.filter(([one]) => one === name);
    const mesh = new InstancedMesh(lived(kit.assets.toy(name)), paint, list.length);
    list.forEach(([, x, z, turn, size], n) => mesh.setMatrixAt(n, moved(x, -7.6, z, turn, size)));
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
  }
  const ground = new Mesh(new PlaneGeometry(160, 160).rotateX(-QUARTER), new MeshStandardMaterial({ color: '#1d3c50', roughness: 1 }));
  ground.position.y = -7.6;
  group.add(ground);
  /** The haze is made of the light of the town. Without it the houses are only shapes. */
  return { group, haze: (level: number) => { paint.emissiveIntensity = 0.06 + 0.16 * level; } };
};

/** Things that never move, in three draw calls, plus the paint for those that do. */
export const buildRoom = (kit: Kit, glow: Glow) => {
  const group = new Group();
  const { assets, quality } = kit;
  const solid = quality.shadows;

  const paint = bitsPaint(glow, { roughness: 0.62 });
  const flat = bitsPaint(glow, { roughness: 0.86 });
  const [walls, wood] = makeWalls();
  const shell = new Mesh(join([makeFloor(), walls, wood]), flat);
  const things = new Mesh(build([
    ...makeWindow(), ...makeTable(), ...makeStage(), ...lift(makeQuillDesk(), STAGE.high), ...makePinned(), ...lift(makeStand(), STAGE.high), ...makeBoard(), ...makePerch(), ...makeLeftWall(), ...makePowerBoard(), ...makeCables(), ...makeRug(),
    // The small table for the phone.
    [rod(0.46, 0.07, 22), '#c9854d', { at: [PHONE.x, 0.82, PHONE.z] }], [turned([[0, 0], [0.3, 0], [0.28, 0.05], [0.07, 0.1], [0.06, 0.4], [0.09, 0.5], [0.05, 0.6], [0.09, 0.8], [0, 0.8]], 14), '#7c4527', { at: [PHONE.x, 0, PHONE.z] }],
    // A basket for ideas that did not work.
    [turned([[0, 0.01], [0.2, 0.01], [0.27, 0.52], [0.29, 0.54], [0.25, 0.52], [0.18, 0.04], [0, 0.04]], 14), '#4b5a66', { at: [BIN.x, BIN.y, BIN.z] }],
    [turned([[0, 0], [0.11, 0], [0.125, 0.17], [0.105, 0.17], [0.095, 0.13], [0, 0.13]], 14), '#ff8a5c', { at: [CUP.x, CUP.y, CUP.z] }], [new TorusGeometry(0.055, 0.017, 6, 12), '#ff8a5c', { at: [CUP.x + 0.14, CUP.y + 0.09, CUP.z] }], [rod(0.094, 0.01, 14), '#3a2016', { at: [CUP.x, CUP.y + 0.135, CUP.z] }],
  ]), paint);
  shell.receiveShadow = things.receiveShadow = true;
  things.castShadow = solid;

  const toy = (name: string, x: number, z: number, turn = 0, size = 1, y = 0) => assets.toy(name).clone().applyMatrix4(moved(x, y, z, turn, size));
  const furniture = new Mesh(join([
    toy('armchair_pillows', -5.35, 2.05, 1.95, 1.05), toy('lamp_standing', FLOOR_LAMP.x, FLOOR_LAMP.z, 0, 1.12), toy('cactus_medium_A', -6.42, -4.0, 0.4, 1.3), toy('cactus_medium_B', -2.7, 5.75, 0.8, 1.6), toy('cactus_small_A', -3.85, 5.75, 0, 1.15),
    toy('lamp_table', -2.62, -4.02, 0, 0.62, 1 + STAGE.high), toy('book_set', 1.15, -4.05, 0.1, 0.7, 1.33 + STAGE.high),
    toy('parcel_A', 3.05, 3.5, 0.5, 1.5), toy('parcel_B', 3.95, 3.15, -0.3, 1.5), toy('parcel_C', 3.75, 3.2, 0.25, 1.15, 0.62), toy('box_A', -4.75, 5.55, 0.3, 5.2), toy('crate', -6.2, 5.3, -0.12, 0.85), toy('parcel_B', -6.25, 5.3, 0.5, 1.3, 0.3),
    toy('chair_stool', -3.35, 3.0, 0.4, 1.35), toy('book_single', -3.35, 3.0, 0.7, 0.8, 0.72),
  ]), toyPaint(glow, assets.toySheet, { roughness: 0.7 }));
  furniture.castShadow = solid;
  furniture.receiveShadow = true;

  // Soft dark under everything that stands. It holds the room together, on every computer.
  const shade = new Blobs(26, 0.62);
  shade.begin();
  for (const [x, z, wide, long] of [[0, 0.75, 8.4, 5], [0, 0.7, 6.4, 3.2], [-5.35, 2.05, 2.8, 2.8], [FLOOR_LAMP.x, FLOOR_LAMP.z, 1.3, 1.3], [PHONE.x, PHONE.z, 1.4, 1.4], [5.35, 1.7, 2.9, 2.8], [3.5, 3.35, 2.4, 1.9], [-6.2, 5.3, 2.6, 2.4], [-2.7, 5.75, 1.8, 1.8], [-1.2, -2, 10.4, 1.3], [-6.42, -4, 1.7, 1.7], [-3.35, 3, 1.3, 1.3], [0, -4.6, 17, 1.8], [-7, 0.8, 1.8, 12], [-4.75, 5.55, 1.8, 1.7]]) shade.put(x, 0.004, z, wide, long);
  for (const [x, z, wide, long] of [[-1.5, -3.75, 3.6, 2], [2.02, -3.75, 3.2, 2], [BIN.x, BIN.z, 0.9, 0.9], [-1.2, -4.6, 9, 1.2]]) shade.put(x, STAGE.high + 0.004, z, wide, long);
  shade.end();
  shade.mesh.frustumCulled = false;

  const outside = makeOutside(kit, glow);
  group.add(shell, things, furniture, shade.mesh, outside.group);
  return { group, paint, haze: outside.haze };
};

/** A cloth of threads for the curtains: flat, many corners, so it can blow. */
export const makeCurtain = () => {
  const cloth = new PlaneGeometry(0.95, 2.62, 14, 12).translate(0, -1.31, 0);
  const geometry = tint(cloth, '#d86f4c');
  const { position, color } = geometry.attributes as { position: BufferAttribute; color: BufferAttribute };
  const [one, two] = [new Color('#c96347'), new Color('#e39a5f')];
  for (let i = 0; i < position.count; i++) (Math.floor(((position.getX(i) + 0.475) / 0.95) * 13.99) % 4 < 2 ? one : two).toArray(color.array, i * 3);
  return geometry;
};

/** A ball of paper: an idea that did not work. */
export const makeBall = () => {
  const ball = new IcosahedronGeometry(0.12, 1);
  const { position } = ball.attributes;
  for (let i = 0; i < position.count; i++) { const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)]; const n = 0.78 + 0.3 * Math.abs(Math.sin(x * 91 + y * 47 + z * 73)); position.setXYZ(i, x * n, y * n, z * n); }
  ball.computeVertexNormals();
  return tint(ball, '#fbf3dd');
};
export const disc = (size: number) => new CircleGeometry(size, 20);
