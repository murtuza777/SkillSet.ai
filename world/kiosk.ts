import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, Mesh, SphereGeometry, TorusGeometry } from 'three';

import { bitsPaint } from './bits-paint';
import type { Glow } from './paint';
import { box, build, turned, type Bit } from './shapes';

const ICE = '#35c4e0', DEEP = '#0d6f94', FROST = '#d6f7ff', CREAM = '#fff2d6', WAFFLE = '#d99a4e', CRUST = '#a9682c', STEEL = '#8fa5ad';
const LYING = Math.PI / 2;

/** One scoop with a frilly edge. */
const scoop = (r: number, color: string, y: number, glow = 0): Bit[] => [
  [new SphereGeometry(r, 20, 14), color, { at: [0, y, 0], size: [1, 0.86, 1] }, glow],
  ...Array.from({ length: 9 }, (_, i): Bit => { const a = (i / 9) * Math.PI * 2; return [new SphereGeometry(r * 0.27, 8, 6), color, { at: [Math.sin(a) * r * 0.86, y - r * 0.44, Math.cos(a) * r * 0.86], size: [1, 0.75, 1] }, glow]; }),
];

/** A cone with three scoops, a wafer and sugar. Its foot is at y = 0. */
const bigCone = (): Bit[] => [
  [turned([[0, -0.02], [0.05, 0], [0.3, 0.82], [0.27, 0.84], [0, 0.84]], 24), WAFFLE, {}, 0.12],
  // The pattern of the waffle, two ways around.
  ...[-1, 1].flatMap((s) => Array.from({ length: 9 }, (_, i): Bit => {
    const a = (i / 9) * Math.PI * 2;
    return [new BoxGeometry(0.016, 0.88, 0.016), CRUST, { at: [Math.sin(a) * 0.172, 0.42, Math.cos(a) * 0.172], turn: [0.292 * Math.cos(a), 0, -0.292 * Math.sin(a) + s * 0.24 * Math.abs(Math.cos(a))] }];
  })),
  [new TorusGeometry(0.292, 0.035, 8, 26), '#e6b06a', { at: [0, 0.8, 0], turn: [LYING, 0, 0] }, 0.12],
  ...scoop(0.31, '#ff9fc4', 1.0, 0.16),
  ...scoop(0.27, '#fff2d6', 1.34, 0.16),
  ...scoop(0.225, '#7fe0c0', 1.63, 0.16),
  // A wafer, and sugar in all colours.
  [box(0.09, 0.42, 0.035, 0.01), CRUST, { at: [0.19, 1.82, -0.05], turn: [0, 0, -0.42] }],
  ...Array.from({ length: 34 }, (_, i): Bit => {
    const a = i * 2.4, [r, y] = [[0.305, 1.0], [0.266, 1.34], [0.222, 1.63]][i % 3], up = 0.15 + ((i * 7) % 10) / 14;
    return [new CylinderGeometry(0.011, 0.011, 0.06, 6), ['#6f9bff', '#ffc83d', '#c79bff', '#ffffff'][i % 4], { at: [Math.sin(a) * r * Math.cos(up), y + Math.sin(up) * r * 0.88, Math.cos(a) * r * Math.cos(up)], turn: [a, i, a * 2] }];
  }),
];
/** The one on the pavement has a face. It is glad that you came. */
const face: Bit[] = [
  ...[-1, 1].flatMap((s): Bit[] => [
    [new SphereGeometry(0.085, 14, 10), '#ffffff', { at: [s * 0.115, 1.06, 0.27], size: [0.9, 1.1, 0.7] }, 0.3],
    [new SphereGeometry(0.042, 12, 8), '#1d1412', { at: [s * 0.1, 1.05, 0.325], size: [1, 1.2, 0.6] }],
    [new SphereGeometry(0.045, 10, 7), '#ff6f9f', { at: [s * 0.215, 0.95, 0.235], size: [1, 0.7, 0.5] }],
  ]),
  [new TorusGeometry(0.075, 0.017, 7, 14, Math.PI), '#7c2440', { at: [0, 0.95, 0.31], turn: [0.1, 0, Math.PI] }],
];

/** June's kiosk: a small box full of ice cream, and one cone on the roof that is much too big. Its middle is 0, 0 and it looks to +z. */
export const makeKiosk = (glow: Glow) => {
  const group = new Group();
  const wide = 1.36, stripes = 10, part = wide / stripes;
  const house = new Mesh(build([
    [box(1.5, 0.05, 1.08, 0.02), '#8f9aa3', { at: [0, 0.025, 0.02] }],
    // The counter, with boards in two colours.
    [box(1.26, 0.38, 0.66, 0.03), DEEP, { at: [0, 0.24, -0.02] }],
    ...Array.from({ length: 9 }, (_, i): Bit => [box(0.125, 0.32, 0.03, 0.01), i % 2 ? FROST : ICE, { at: [(i - 4) * 0.138, 0.24, 0.315] }]),
    [box(1.36, 0.045, 0.78, 0.015), '#c98a55', { at: [0, 0.445, 0.02] }],
    // Inside it is warm and bright, so you see from far away that somebody is there.
    [box(1.22, 0.72, 0.05, 0.01), '#ffd9a0', { at: [0, 0.78, -0.33] }, 1.1],
    [box(0.05, 0.72, 0.6, 0.01), ICE, { at: [-0.61, 0.78, -0.04] }], [box(0.05, 0.72, 0.6, 0.01), ICE, { at: [0.61, 0.78, -0.04] }],
    [box(1.44, 0.07, 0.86, 0.03), DEEP, { at: [0, 1.17, 0.0] }],
    [box(1.5, 0.05, 0.92, 0.02), CREAM, { at: [0, 1.215, 0.0] }],
    // What there is to eat today: three pictures, no words.
    ...[-0.36, 0, 0.36].flatMap((x, i): Bit[] => [
      [box(0.24, 0.32, 0.02, 0.01), '#12384a', { at: [x, 0.86, -0.295] }],
      [new ConeGeometry(0.036, 0.1, 10), WAFFLE, { at: [x, 0.8, -0.28], turn: [Math.PI, 0, 0], size: [1, 1, 0.3] }, 0.7],
      [new SphereGeometry(0.046, 12, 8), ['#ffb3cf', '#fff2d6', '#8fe3c3'][i], { at: [x, 0.87, -0.28], size: [1, 1, 0.3] }, 0.8],
      ...(i === 1 ? [[new SphereGeometry(0.036, 12, 8), '#c79bff', { at: [x, 0.93, -0.28], size: [1, 1, 0.3] }, 0.8] as Bit] : []),
    ]),
    // A machine for soft ice, tubs, and a jar with cones.
    [box(0.2, 0.26, 0.18, 0.03), STEEL, { at: [-0.44, 0.59, -0.16] }], [box(0.13, 0.05, 0.02, 0.01), '#ffc83d', { at: [-0.44, 0.65, -0.065] }, 0.9], [new CylinderGeometry(0.014, 0.02, 0.06, 8), CREAM, { at: [-0.44, 0.53, -0.05] }],
    ...['#ffb3cf', '#8fe3c3', '#c79bff', '#ffe08a'].flatMap((color, i): Bit[] => [[new CylinderGeometry(0.07, 0.06, 0.08, 14), FROST, { at: [-0.14 + i * 0.165, 0.5, 0.0] }], [new SphereGeometry(0.063, 12, 8), color, { at: [-0.14 + i * 0.165, 0.535, 0.0], size: [1, 0.6, 1] }, 0.15]]),
    ...[0, 1, 2, 3].map((i): Bit => [new ConeGeometry(0.034, 0.11, 10), WAFFLE, { at: [-0.5, 0.5 + i * 0.03, 0.24], turn: [Math.PI, 0, 0] }]),
    // The awning, with a round edge.
    ...Array.from({ length: stripes }, (_, i): Bit => [box(part + 0.004, 0.03, 0.46, 0.01), i % 2 ? CREAM : ICE, { at: [((i + 0.5) / stripes - 0.5) * wide, 1.08, 0.56], turn: [0.42, 0, 0] }]),
    ...Array.from({ length: stripes }, (_, i): Bit => [new CylinderGeometry(part / 2, part / 2, 0.026, 12), i % 2 ? CREAM : ICE, { at: [((i + 0.5) / stripes - 0.5) * wide, 0.975, 0.765], turn: [LYING, 0, 0] }]),
    ...[-0.6, 0.6].map((x): Bit => [new CylinderGeometry(0.014, 0.014, 0.5, 8), CREAM, { at: [x, 0.98, 0.52], turn: [1.15, 0, 0] }]),
    // Small lamps under the awning.
    ...[-0.51, -0.17, 0.17, 0.51].flatMap((x): Bit[] => [[new CylinderGeometry(0.004, 0.004, 0.06, 5), '#26323a', { at: [x, 0.93, 0.7] }], [new SphereGeometry(0.026, 10, 8), '#ffd98a', { at: [x, 0.89, 0.7] }, 4]]),
    // Feet for the big cone.
    [new TorusGeometry(0.17, 0.025, 8, 20), STEEL, { at: [0, 1.4, -0.16], turn: [LYING, 0, 0] }], ...[0, 1, 2].map((i): Bit => { const a = i * 2.09; return [new CylinderGeometry(0.014, 0.014, 0.2, 6), STEEL, { at: [Math.sin(a) * 0.17, 1.31, -0.16 + Math.cos(a) * 0.17] }]; }),
  ]), bitsPaint(glow, { roughness: 0.6 }));

  const paint = bitsPaint(glow, { roughness: 0.5 });
  const cone = new Mesh(build(bigCone()), paint);
  cone.position.set(0.02, 1.02, -0.16);
  cone.rotation.set(0.05, 0.3, -0.09);
  const friend = new Mesh(build([...bigCone(), ...face]), paint);
  friend.position.set(0.93, 0.055, 0.64);
  friend.scale.setScalar(0.37);
  friend.rotation.set(0, -0.32, 0.05);
  const foot = new Mesh(build([[new CylinderGeometry(0.15, 0.17, 0.05, 20), DEEP, { at: [0, 0.025, 0] }], [new TorusGeometry(0.062, 0.014, 7, 18), STEEL, { at: [0, 0.19, 0], turn: [LYING, 0, 0] }], ...[0, 1, 2].map((i): Bit => { const a = i * 2.09; return [new CylinderGeometry(0.01, 0.01, 0.15, 6), STEEL, { at: [Math.sin(a) * 0.075, 0.115, Math.cos(a) * 0.075], turn: [Math.cos(a) * -0.16, 0, Math.sin(a) * 0.16] }]; })]), paint);
  foot.position.set(0.93, 0, 0.64);
  for (const mesh of [house, cone, friend, foot]) { mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); }

  // A board on the pavement that shows what the place sells.
  const stand = new Mesh(build([
    ...[-1, 1].map((s): Bit => [box(0.24, 0.36, 0.02, 0.01), '#c98a55', { at: [0, 0.18, s * 0.05], turn: [s * -0.22, 0, 0] }]),
    [box(0.19, 0.28, 0.012, 0.004), '#12384a', { at: [0, 0.19, 0.062], turn: [-0.22, 0, 0] }],
    [new ConeGeometry(0.042, 0.13, 12), WAFFLE, { at: [0, 0.14, 0.08], turn: [Math.PI - 0.22, 0, 0], size: [1, 1, 0.25] }, 0.4],
    [new SphereGeometry(0.052, 12, 8), '#ff9fc4', { at: [0, 0.235, 0.066], size: [1, 1, 0.25] }, 0.4],
  ]), bitsPaint(glow, { roughness: 0.8 }));
  stand.position.set(-0.52, 0, 0.84);
  stand.rotation.y = 0.3;
  stand.castShadow = true;
  group.add(stand);
  return group;
};
