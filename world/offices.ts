import { BoxGeometry, BufferAttribute, ConeGeometry, CylinderGeometry, PlaneGeometry, SphereGeometry } from 'three';

import { box, build, type Bit } from './shapes';

/**
 * The houses where anybody can call from: a small shop, an office house, two towers.
 * Door, window and board sit at the same place on all of them, only the board hangs higher on a higher house.
 */
export const DOOR = 0.46, PANE = -0.34, WALL = 0.62;
/** The middle of the board with the name, above the pavement. */
export const BOARDS = { shop: { y: 1.62, z: 0.52 }, mid: { y: 1.62, z: 0.74 }, big: { y: 1.86, z: 0.74 } };

const TRIM = '#c3c8c6', STONE = '#6d7b88', NIGHT = '#16242f', GLASS = '#27404f';
type Three = [number, number, number];
const block = (size: Three, color: string, at: Three): Bit => [new BoxGeometry(...size), color, { at }];
const soft = (size: Three, color: string, at: Three): Bit => [box(...size, 0.03, 1), color, { at }];

let count = 0;
/** One window. Its number decides if somebody is still up. */
const pane = (wide: number, high: number, at: Three, turn = 0): Bit => [new PlaneGeometry(wide, high), '#9cc4d8', { at, turn: [0, turn, 0] }, 1 + ((++count * 0.618) % 1)];
/** A row of windows around a block that is `x` wide and `z` deep. The back has none, because nobody ever sees it. */
const row = ([x, z]: [number, number], y: number, [across, deep]: [number, number], [wide, high]: [number, number], back = 0): Bit[] => [0, 1, 3].flatMap((side) => {
  const many = side % 2 ? deep : across, long = side % 2 ? z : x, off = (side % 2 ? x : z) / 2 + 0.006, turn = (side * Math.PI) / 2;
  return Array.from({ length: many }, (_, n) => {
    const slide = ((n + 0.5) / many - 0.5) * long;
    return pane(wide, high, [Math.cos(turn) * slide + Math.sin(turn) * off, y, back - Math.sin(turn) * slide + Math.cos(turn) * off], turn);
  });
});

/** The ground floor they share: a big window and a door, both dark. */
const front = (frame: string): Bit[] => [
  soft([0.94, 0.64, 0.07], frame, [PANE, 0.65, WALL]), block([0.82, 0.52, 0.02], NIGHT, [PANE, 0.65, WALL + 0.03]), soft([1, 0.05, 0.14], TRIM, [PANE, 0.33, WALL + 0.03]),
  soft([0.52, 0.84, 0.07], frame, [DOOR, 0.51, WALL]), block([0.42, 0.75, 0.02], NIGHT, [DOOR, 0.475, WALL + 0.03]), block([0.6, 0.05, 0.2], STONE, [DOOR, 0.115, WALL + 0.09]),
];
/** The board over a door, around its own middle. Dark, until somebody calls. */
export const makeBoard = () => build([
  soft([1.6, 0.52, 0.07], '#1b2a33', [0, 0, 0]), block([1.5, 0.42, 0.01], NIGHT, [0, 0, 0.036]), ...[-0.5, 0.5].map((x) => block([0.04, 0.4, 0.04], '#26323a', [x, -0.3, -0.04])),
]);

/** The house paint wants to know of every corner: how light it is, which window it belongs to, and if it shines. These windows are big, so each one is softer. */
const housed = (bits: Bit[]) => {
  const geometry = build(bits);
  const { position, light } = geometry.attributes;
  const info = new Float32Array(position.count * 4);
  for (let i = 0; i < position.count; i++) {
    const glow = light.getX(i);
    info.set([Math.min(1, 0.45 + position.getY(i) * 0.6), glow % 1, glow >= 1 ? 0.84 : glow > 0 ? 0.5 : 0, 1], i * 4);
  }
  geometry.setAttribute('info', new BufferAttribute(info, 4));
  geometry.deleteAttribute('light');
  return geometry;
};

const shop = () => housed([
  block([1.72, 1.2, 1.38], '#d9a25f', [0, 0.7, -0.08]), block([1.76, 0.14, 1.42], STONE, [0, 0.17, -0.08]),
  soft([1.84, 0.12, 1.5], TRIM, [0, 1.32, -0.08]), block([1.68, 0.02, 1.34], STONE, [0, 1.385, -0.08]),
  ...row([1.72, 1.38], 0.74, [0, 2], [0.3, 0.36], -0.08), ...[-1, 1].flatMap((side) => [-0.42, 0.27].map((z) => soft([0.05, 0.05, 0.42], TRIM, [side * 0.87, 0.53, z]))),
  // A striped roof over the window, against the sun.
  ...Array.from({ length: 7 }, (_, n): Bit => [new BoxGeometry(0.142, 0.025, 0.4), n % 2 ? '#fff3d6' : '#c8452f', { at: [PANE + (n - 3) * 0.142, 1.03, WALL + 0.17], turn: [0.5, 0, 0] }]),
  // A chimney, and a hatch to look at the stars.
  block([0.22, 0.4, 0.22], '#a5583c', [0.55, 1.5, -0.5]), block([0.28, 0.06, 0.28], TRIM, [0.55, 1.7, -0.5]), soft([0.42, 0.12, 0.34], STONE, [-0.45, 1.44, -0.4]),
  ...front('#3b6d62'),
]);

/** Floors of glass between slabs of stone. */
const office = () => housed([
  block([1.72, 1.16, 1.3], '#54707f', [0, 0.68, -0.05]), soft([1.86, 0.09, 1.62], TRIM, [0, 1.29, 0.02]),
  ...[0, 1, 2, 3].flatMap((n) => {
    const y = 1.34 + n * 0.52;
    return [block([1.52, 0.52, 1.14], GLASS, [0, y + 0.24, -0.1]), soft([1.72, 0.12, 1.34], n % 2 ? '#a9b6ba' : TRIM, [0, y + 0.5, -0.1]), ...row([1.52, 1.14], y + 0.22, [4, 3], [0.31, 0.34], -0.1)];
  }),
  ...[-1, 1].flatMap((x) => [-1, 1].map((z) => block([0.12, 2.1, 0.12], TRIM, [x * 0.74, 2.36, z * 0.55 - 0.1]))),
  // What a big house carries on its head: a railing and two machines for fresh air.
  soft([0.5, 0.26, 0.4], STONE, [-0.35, 3.6, -0.3]), soft([0.36, 0.2, 0.36], '#8d9aa3', [0.35, 3.57, -0.2]), [new CylinderGeometry(0.12, 0.12, 0.06, 12), NIGHT, { at: [0.35, 3.69, -0.2] }],
  ...[-1, 1].map((x) => block([0.03, 0.03, 1.26], '#26323a', [x * 0.82, 3.62, -0.1])), block([1.66, 0.03, 0.03], '#26323a', [0, 3.62, 0.53]),
  ...[-0.82, 0, 0.82].map((x) => block([0.03, 0.2, 0.03], '#26323a', [x, 3.54, 0.53])),
  ...front('#c98a45'),
]);

/** The ground floor of a tower is a hall. The house itself stands on top of it. */
const hall = (wall: string): Bit[] => [block([1.84, 1.4, 1.34], wall, [0, 0.8, -0.05]), soft([1.92, 0.1, 1.6], TRIM, [0, 1.53, 0.02]), ...row([1.84, 1.34], 0.8, [0, 3], [0.28, 0.7], -0.05), ...front('#d9b45a')];

/** The blue tower: all glass, with thin ribs from the ground to the sky. */
const tower = () => housed([
  ...hall('#3d5a72'), block([1.38, 4.2, 1.16], '#1d3c55', [0, 3.6, -0.12]),
  ...Array.from({ length: 8 }, (_, n) => row([1.38, 1.16], 1.92 + n * 0.5, [4, 3], [0.27, 0.36], -0.12)).flat(),
  ...[-0.69, -0.345, 0, 0.345, 0.69].flatMap((x) => [0.47, -0.71].map((z) => block([0.05, 4.24, 0.05], '#9fb8c8', [x, 3.62, z]))),
  ...[-0.31, 0.07].flatMap((z) => [-0.7, 0.7].map((x) => block([0.05, 4.24, 0.05], '#9fb8c8', [x, 3.62, z]))),
  soft([1.5, 0.14, 1.28], TRIM, [0, 5.76, -0.12]), block([0.9, 0.34, 0.74], '#33566e', [0, 5.98, -0.12]), soft([1, 0.08, 0.84], TRIM, [0, 6.17, -0.12]),
  [new CylinderGeometry(0.02, 0.035, 0.9, 6), '#c9d3da', { at: [0.2, 6.64, -0.12] }], [new SphereGeometry(0.06, 8, 6), '#ff8a5c', { at: [0.2, 7.1, -0.12] }, 0.5],
]);

/** The old tower: three steps of warm stone and a green copper hat. */
const spire = () => {
  const steps: [size: number, from: number, floors: number, across: number][] = [[1.44, 1.58, 4, 4], [1.14, 3.5, 3, 3], [0.82, 4.94, 2, 2]];
  return housed([
    ...hall('#8a6650'),
    ...steps.flatMap(([size, from, floors, across]): Bit[] => {
      const high = floors * 0.48;
      return [
        block([size, high, size * 0.84], '#a8795a', [0, from + high / 2, -0.12]), soft([size + 0.1, 0.09, size * 0.84 + 0.1], '#d8c3a0', [0, from + high - 0.02, -0.12]),
        ...Array.from({ length: floors }, (_, n) => row([size, size * 0.84], from + 0.2 + n * 0.48, [across, Math.max(2, across - 1)], [0.2, 0.3], -0.12)).flat(),
        ...[-1, 1].flatMap((x) => [-1, 1].map((z) => block([0.09, high, 0.09], '#d8c3a0', [(x * size) / 2, from + high / 2, (z * size * 0.84) / 2 - 0.12]))),
      ];
    }),
    [new ConeGeometry(0.56, 0.8, 4), '#3f9480', { at: [0, 6.3, -0.12], turn: [0, Math.PI / 4, 0] }], [new CylinderGeometry(0.012, 0.02, 0.4, 5), '#d9b45a', { at: [0, 6.85, -0.12] }], [new SphereGeometry(0.05, 8, 6), '#ffd27a', { at: [0, 7.04, -0.12] }, 0.5],
  ]);
};

/** The room we build on our own roof once the whole town knows us. Its floor is at 0. */
export const makeLoft = () => housed([
  block([1.5, 0.78, 0.96], '#2f6f68', [0, 0.39, 0]), soft([1.64, 0.09, 1.12], TRIM, [0, 0.8, 0]), ...row([1.5, 0.96], 0.42, [4, 2], [0.3, 0.44]),
  // Somebody works up here every night, so three of the big windows are always lit.
  ...[-0.56, -0.19, 0.56].map((x): Bit => [new PlaneGeometry(0.3, 0.44), '#fff0c8', { at: [x, 0.42, 0.489] }, 0.4]),
  // A dish to hear who calls from far away, and trees in pots.
  [new CylinderGeometry(0.015, 0.02, 0.3, 6), '#c9d3da', { at: [0.5, 0.98, -0.1] }], [new CylinderGeometry(0.2, 0.07, 0.08, 16), '#e8eef0', { at: [0.5, 1.16, -0.06], turn: [1.05, 0.3, 0] }], [new CylinderGeometry(0.15, 0.15, 0.01, 16), '#8d9aa3', { at: [0.512, 1.182, -0.022], turn: [1.05, 0.3, 0] }], [new SphereGeometry(0.035, 8, 6), '#ff8a5c', { at: [0.54, 1.22, 0.06] }, 0.5],
  ...[-0.86, 0.86].flatMap((x): Bit[] => [[new CylinderGeometry(0.08, 0.06, 0.12, 8), '#b4573a', { at: [x, 0.06, 0.3] }], [new ConeGeometry(0.11, 0.34, 7), '#2f8f62', { at: [x, 0.28, 0.3] }]]),
]);

/** What stands on a tile of the new quarter: the shape, how big, and which way round. */
export const NEW = { shop, office, tower, spire };
