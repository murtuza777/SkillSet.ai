import { CapsuleGeometry, CircleGeometry, CylinderGeometry, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, PlaneGeometry, SphereGeometry, TorusGeometry } from 'three';

import { bitsPaint } from './bits-paint';
import type { Glow } from './paint';
import { box, build, drawn, turned } from './shapes';

/** Our van. The nose points to +z. The jar on the roof is where the bugs go. */
export const makeVan = (glow: Glow) => {
  const paint = bitsPaint(glow, { roughness: 0.38 });
  const group = new Group();
  const body = new Group();
  const shell = new Mesh(build([
    [box(0.46, 0.2, 0.96, 0.07), '#ffc83d', { at: [0, 0.2, 0] }],
    [box(0.44, 0.3, 0.72, 0.09), '#ffc83d', { at: [0, 0.4, -0.1] }],
    [box(0.47, 0.05, 0.97, 0.02), '#fff6de', { at: [0, 0.235, 0] }],
    [box(0.4, 0.03, 0.62, 0.012), '#fff6de', { at: [0, 0.56, -0.1] }],
    // glass
    [box(0.38, 0.17, 0.03, 0.02), '#16323f', { at: [0, 0.41, 0.255], turn: [-0.2, 0, 0] }],
    [box(0.452, 0.15, 0.2, 0.03), '#16323f', { at: [0, 0.42, 0.1] }],
    [box(0.33, 0.13, 0.02, 0.02), '#16323f', { at: [0, 0.43, -0.462] }],
    // lamps, bumpers, mirrors
    [new SphereGeometry(0.045, 12, 8), '#fff0c0', { at: [-0.15, 0.22, 0.475], size: [1, 1, 0.5] }, 3.2],
    [new SphereGeometry(0.045, 12, 8), '#fff0c0', { at: [0.15, 0.22, 0.475], size: [1, 1, 0.5] }, 3.2],
    [box(0.07, 0.05, 0.02, 0.01), '#ff3b26', { at: [-0.17, 0.26, -0.48] }, 1.8],
    [box(0.07, 0.05, 0.02, 0.01), '#ff3b26', { at: [0.17, 0.26, -0.48] }, 1.8],
    [box(0.48, 0.05, 0.05, 0.02), '#33464e', { at: [0, 0.12, 0.485] }],
    [box(0.48, 0.05, 0.05, 0.02), '#33464e', { at: [0, 0.12, -0.485] }],
    [box(0.04, 0.05, 0.03, 0.01), '#33464e', { at: [-0.255, 0.38, 0.22] }],
    [box(0.04, 0.05, 0.03, 0.01), '#33464e', { at: [0.255, 0.38, 0.22] }],
    // roof rack and the ring that holds the jar
    [new CylinderGeometry(0.012, 0.012, 0.56, 6), '#33464e', { at: [-0.17, 0.6, -0.1], turn: [Math.PI / 2, 0, 0] }],
    [new CylinderGeometry(0.012, 0.012, 0.56, 6), '#33464e', { at: [0.17, 0.6, -0.1], turn: [Math.PI / 2, 0, 0] }],
    [new CylinderGeometry(0.012, 0.012, 0.38, 6), '#33464e', { at: [0, 0.6, -0.3], turn: [0, 0, Math.PI / 2] }],
    [new CylinderGeometry(0.012, 0.012, 0.38, 6), '#33464e', { at: [0, 0.6, 0.12], turn: [0, 0, Math.PI / 2] }],
    [new TorusGeometry(0.135, 0.016, 6, 20), '#e4503a', { at: [0, 0.63, -0.12], turn: [Math.PI / 2, 0, 0] }],
    [new CylinderGeometry(0.098, 0.105, 0.05, 16), '#a5673f', { at: [0, 0.93, -0.12] }],
  ]), paint);
  shell.castShadow = true;
  const glass = new Mesh(turned([[0, 0], [0.12, 0], [0.13, 0.02], [0.13, 0.22], [0.095, 0.27], [0.095, 0.3]], 20), new MeshPhysicalMaterial({ color: '#d8fff2', transparent: true, opacity: 0.32, roughness: 0.08, emissive: '#3fae92', emissiveIntensity: 0.18, depthWrite: false }));
  glass.position.set(0, 0.62, -0.12);
  // The net, for the ones that run.
  const net = new Mesh(build([
    [new CylinderGeometry(0.01, 0.01, 0.62, 6), '#a5673f', { at: [0.2, 0.68, -0.18], turn: [1.25, 0, 0] }],
    [new TorusGeometry(0.085, 0.01, 6, 18), '#2fa58a', { at: [0.2, 0.79, 0.19], turn: [0.35, 0, 0] }],
  ]), paint);
  const mesh = new Mesh(new SphereGeometry(0.083, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new MeshStandardMaterial({ color: '#dff7ef', wireframe: true, transparent: true, opacity: 0.45 }));
  mesh.position.set(0.2, 0.79, 0.19);
  mesh.rotation.x = 0.35 + Math.PI / 2;
  const name = drawn(256, 96, (pen) => {
    pen.fillStyle = '#e4503a';
    pen.font = "64px 'Dela Gothic One', sans-serif";
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillText('SKILLSET', 128, 52, 236);
  });
  const sideOf = (sign: 1 | -1) => {
    const plate = new Mesh(new PlaneGeometry(0.4, 0.15), new MeshStandardMaterial({ map: name, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }));
    plate.position.set(sign * 0.2235, 0.425, -0.25);
    plate.rotation.y = (sign * Math.PI) / 2;
    return plate;
  };
  body.add(shell, glass, net, mesh, sideOf(1), sideOf(-1));
  const wheel = build([
    [new CylinderGeometry(0.095, 0.095, 0.07, 18), '#1b262b', { turn: [0, 0, Math.PI / 2] }],
    [new CylinderGeometry(0.05, 0.05, 0.078, 12), '#e8eef0', { turn: [0, 0, Math.PI / 2] }],
    [box(0.082, 0.02, 0.07, 0.005), '#8fa3aa', {}],
  ]);
  const wheels = ([[-0.21, 0.3], [0.21, 0.3], [-0.21, -0.29], [0.21, -0.29]] as const).map(([x, z]) => {
    const holder = new Group();
    const tyre = new Mesh(wheel, paint);
    tyre.castShadow = true;
    holder.position.set(x, 0.095, z);
    holder.add(tyre);
    group.add(holder);
    return { holder, tyre, front: z > 0 };
  });
  group.add(body);
  return { group, body, wheels, glass };
};

/** A traffic cone, a phone box, a light house, a boat: what the packs do not have. */
export const makeCone = () => build([
  [box(0.2, 0.02, 0.2, 0.006), '#ff7a2f', { at: [0, 0.01, 0] }],
  [new CylinderGeometry(0.018, 0.075, 0.24, 14), '#ff7a2f', { at: [0, 0.14, 0] }],
  [new CylinderGeometry(0.037, 0.053, 0.06, 14), '#fff8ea', { at: [0, 0.15, 0], size: [1.06, 1, 1.06] }, 0.25],
]);

export const makePhoneBox = () => build([
  [box(0.56, 0.07, 0.56, 0.02), '#8f2218', { at: [0, 0.035, 0] }],
  [box(0.07, 0.95, 0.07, 0.015), '#e4503a', { at: [-0.22, 0.54, -0.22] }],
  [box(0.07, 0.95, 0.07, 0.015), '#e4503a', { at: [0.22, 0.54, -0.22] }],
  [box(0.07, 0.95, 0.07, 0.015), '#e4503a', { at: [-0.22, 0.54, 0.22] }],
  [box(0.07, 0.95, 0.07, 0.015), '#e4503a', { at: [0.22, 0.54, 0.22] }],
  [box(0.44, 0.9, 0.03, 0.01), '#e4503a', { at: [0, 0.52, -0.22] }],
  [box(0.03, 0.22, 0.4, 0.01), '#e4503a', { at: [0.22, 0.2, 0] }],
  [box(0.4, 0.22, 0.03, 0.01), '#e4503a', { at: [0, 0.2, 0.22] }],
  [box(0.55, 0.12, 0.55, 0.03), '#e4503a', { at: [0, 1.05, 0] }],
  [box(0.46, 0.07, 0.58, 0.02), '#fff0c0', { at: [0, 1.05, 0] }, 1.5],
  [box(0.58, 0.07, 0.4, 0.02), '#fff0c0', { at: [0, 1.05, 0] }, 1.5],
  [new SphereGeometry(0.3, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), '#c43c28', { at: [0, 1.1, 0], size: [1, 0.45, 1] }],
  [box(0.36, 0.02, 0.36, 0.005), '#fff0c0', { at: [0, 0.98, 0] }, 2.4],
  [box(0.18, 0.26, 0.07, 0.02), '#1b262b', { at: [0, 0.62, -0.17] }],
  [new CapsuleGeometry(0.025, 0.14, 4, 10), '#ffc83d', { at: [-0.05, 0.63, -0.11] }],
  [new CircleGeometry(0.045, 14), '#fff6de', { at: [0.045, 0.66, -0.133] }, 0.6],
]);

export const makeLighthouse = () => build([
  [new CylinderGeometry(0.62, 0.8, 0.3, 20), '#6b7a83', { at: [0, 0.15, 0] }],
  [new CylinderGeometry(0.44, 0.5, 0.7, 20), '#fff6de', { at: [0, 0.65, 0] }],
  [new CylinderGeometry(0.38, 0.44, 0.7, 20), '#e4503a', { at: [0, 1.35, 0] }],
  [new CylinderGeometry(0.32, 0.38, 0.7, 20), '#fff6de', { at: [0, 2.05, 0] }],
  [new CylinderGeometry(0.27, 0.32, 0.6, 20), '#e4503a', { at: [0, 2.7, 0] }],
  [new CylinderGeometry(0.42, 0.36, 0.1, 20), '#26323a', { at: [0, 3.05, 0] }],
  [new CylinderGeometry(0.2, 0.2, 0.36, 14), '#fff0c0', { at: [0, 3.28, 0] }, 4],
  [new CylinderGeometry(0.02, 0.33, 0.28, 16), '#c43c28', { at: [0, 3.6, 0] }],
  [box(0.18, 0.3, 0.06, 0.02), '#26323a', { at: [0, 0.45, 0.47] }],
  [box(0.1, 0.14, 0.04, 0.02), '#ffd27a', { at: [0, 1.5, 0.41] }, 1.6],
]);

export const makeBoat = () => build([
  [turned([[0, 0], [0.16, 0.02], [0.24, 0.14], [0.26, 0.2], [0.22, 0.2], [0.14, 0.08], [0, 0.07]], 16), '#fff6de', { size: [1, 1, 2] }],
  [turned([[0.262, 0.17], [0.272, 0.2], [0.262, 0.225], [0.23, 0.225]], 16), '#3f6fd8', { size: [1, 1, 2] }],
  [box(0.26, 0.24, 0.28, 0.03), '#e4503a', { at: [0, 0.26, -0.12] }],
  [box(0.27, 0.09, 0.2, 0.02), '#ffd27a', { at: [0, 0.3, -0.12] }, 1.1],
  [box(0.3, 0.03, 0.34, 0.01), '#fff6de', { at: [0, 0.39, -0.12] }],
  [new CylinderGeometry(0.01, 0.01, 0.5, 6), '#26323a', { at: [0, 0.6, -0.1] }],
  [new SphereGeometry(0.03, 8, 6), '#ff5a3c', { at: [0, 0.86, -0.1] }, 3],
]);
