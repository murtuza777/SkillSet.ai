import { BoxGeometry, BufferAttribute, Color, CylinderGeometry, Group, InstancedMesh, Mesh, MeshBasicMaterial, PlaneGeometry, SphereGeometry, TorusGeometry, type BufferGeometry, type Object3D } from 'three';

import { join } from './assets';
import { bitsPaint } from './bits-paint';
import { makeLoft, NEW } from './offices';
import { toyPaint, type Glow } from './paint';
import { FLOOR, TABLE } from './room';
import { box, build, drawn, moved, turned, type Bit } from './shapes';
import { makeVan } from './van-model';

type Level = 0 | 1 | 2;

/** Things we get for being known, level by level. Nothing is built before it is earned, so a beginner pays nothing for it. */
const earned = (levels: Record<1 | 2, () => Object3D[]>, shadows: boolean) => {
  const group = new Group();
  let now = 0, shown: Level = 0;
  return {
    group,
    /** Goes up as well as down: who starts again starts small. */
    grow: (level: Level) => {
      if (level === shown) return;
      shown = level;
      while (now < level) {
        const part = new Group();
        part.add(...levels[++now as 1 | 2]());
        part.traverse((thing) => { thing.castShadow = shadows && !(thing as Mesh<BufferGeometry, MeshBasicMaterial>).material?.transparent; });
        group.add(part);
      }
      group.children.forEach((part, n) => { part.visible = n < level; });
    },
  };
};

/** Where the second van stands, seen from the middle of our house. */
export const PARKED = { x: 1.62, z: -0.55, turn: 0.35 };

/** Our own van once more, in green, in one piece. */
const parked = (glow: Glow) => {
  const { group } = makeVan(glow);
  group.updateMatrixWorld(true);
  const parts: BufferGeometry[] = [];
  group.traverse((thing) => { const { geometry, matrixWorld } = thing as Mesh; if (geometry?.attributes.light) parts.push(geometry.clone().applyMatrix4(matrixWorld)); });
  const geometry = join(parts);
  const yellow = new Color('#ffc83d'), green = new Color('#38b894'), color = geometry.attributes.color as BufferAttribute;
  for (let i = 0; i < color.count; i++) if (Math.abs(color.getX(i) - yellow.r) + Math.abs(color.getY(i) - yellow.g) + Math.abs(color.getZ(i) - yellow.b) < 0.01) green.toArray(color.array, i * 3);
  const van = new Mesh(geometry, bitsPaint(glow, { roughness: 0.38 }));
  van.position.set(PARKED.x, 0.1, PARKED.z);
  van.rotation.y = PARKED.turn;
  return van;
};

/** A bug in a jar, in neon. Everybody understands what we do without a word. */
const neon = () => {
  const picture = drawn(256, 320, (pen) => {
    pen.lineCap = pen.lineJoin = 'round';
    const line = (color: string, draw: () => void) => {
      for (const [blur, wide, ink] of [[26, 13, color], [10, 8, color], [0, 4, '#fff8ea']] as [number, number, string][]) {
        Object.assign(pen, { shadowColor: color, shadowBlur: blur, strokeStyle: ink, lineWidth: wide });
        pen.beginPath();
        draw();
        pen.stroke();
      }
    };
    line('#6ff0c6', () => { pen.roundRect(52, 84, 152, 190, 34); pen.roundRect(72, 44, 112, 34, 8); });
    line('#ff7a5c', () => {
      pen.ellipse(128, 200, 34, 44, 0, 0, Math.PI * 2);
      pen.moveTo(128, 160); pen.lineTo(128, 242);
      for (const side of [-1, 1]) {
        for (const y of [182, 204, 226]) { pen.moveTo(128 + side * 34, y); pen.lineTo(128 + side * 56, y + (y - 204) * 0.5 - 6); }
        pen.moveTo(128 + side * 12, 156); pen.quadraticCurveTo(128 + side * 18, 132, 128 + side * 34, 126);
      }
    });
  });
  const sign = new Mesh(new PlaneGeometry(0.62, 0.775), new MeshBasicMaterial({ map: picture, transparent: true, depthWrite: false, fog: false, color: new Color(1.4, 1.4, 1.4) }));
  sign.position.set(1.36, 1.5, 0.62);
  const frame = new Mesh(build([
    [box(0.62, 0.78, 0.05, 0.04, 1), '#15232c', { at: [1.36, 1.5, 0.585] }],
    ...[1.24, 1.76].map((y): Bit => [new CylinderGeometry(0.018, 0.018, 0.2, 6), '#33464e', { at: [1, y, 0.585], turn: [0, 0, Math.PI / 2] }]),
  ]), bitsPaint());
  return [frame, sign];
};

/** Outside, around the middle of our house: first a second van and a sign on the corner, then a room on the roof. */
export const growHouse = (glow: Glow, roof: number, shadows: boolean) => earned({
  1: () => [parked(glow), ...neon()],
  2: () => {
    const loft = new Mesh(makeLoft(), toyPaint(glow, null, { color: '#c3d0d8', vertexColors: true }));
    loft.position.set(0, roof, -0.3);
    return [loft];
  },
}, shadows);

const GOLD = '#f2c35a', SILVER = '#c9d6de';
/** A cup with two ears on a dark foot. */
const cup = (x: number, z: number, color: string, size: number, more: Bit[] = []): Bit[] => {
  const y = 1.055 + FLOOR;
  const bits: Bit[] = [
    [box(0.2, 0.08, 0.2, 0.015, 1), '#3b2418', { at: [0, 0.04, 0] }], [turned([[0, 0.08], [0.07, 0.08], [0.025, 0.13], [0.025, 0.19], [0.08, 0.23], [0.13, 0.33], [0.14, 0.44], [0.12, 0.44], [0.1, 0.34], [0, 0.26]], 16), color, {}, 0.12],
    ...[-1, 1].map((side): Bit => [new TorusGeometry(0.06, 0.014, 6, 12), color, { at: [side * 0.145, 0.36, 0] }, 0.12]), ...more,
  ];
  return bits.map(([shape, paint, where = {}, light]) => { const [a, b, c] = where.at ?? [0, 0, 0]; return [shape, paint, { ...where, size: size, at: [x + a * size, y + b * size, z + c * size] }, light]; });
};
/** Our table gets brass corners, later a golden edge all around. */
const corners = (): Bit[] => [-1, 1].flatMap((x) => [-1.72, 1.36].flatMap((z): Bit[] => [
  [box(0.34, 0.17, 0.26, 0.03, 1), GOLD, { at: [TABLE.x + x * 3.31, TABLE.y - 0.066, TABLE.z + z] }], [new SphereGeometry(0.03, 8, 6), '#fff0c2', { at: [TABLE.x + x * 3.34, TABLE.y + 0.02, TABLE.z + z] }],
]));
const edge = (): Bit[] => [
  ...[-1.835, 1.475].map((z): Bit => [new BoxGeometry(6.4, 0.06, 0.025), GOLD, { at: [TABLE.x, TABLE.y - 0.066, TABLE.z + z] }, 0.15]), ...[-1, 1].map((x): Bit => [new BoxGeometry(0.025, 0.06, 2.9), GOLD, { at: [TABLE.x + x * 3.46, TABLE.y - 0.066, TABLE.z - 0.18] }, 0.15]),
];

/** Inside: a silver cup and brass corners, then gold, and the towers in the window. */
export const growRoom = (glow: Glow, shadows: boolean) => earned({
  1: () => [new Mesh(build([...cup(2.62, -3.42, SILVER, 0.9), ...corners()]), bitsPaint(glow, { roughness: 0.3, metalness: 0.15 }))],
  2: () => {
    const wins = new Mesh(build([
      ...cup(3, -3.45, GOLD, 1.25, [[new SphereGeometry(0.075, 12, 8), '#e4503a', { at: [0, 0.46, 0], size: 1 }], [new SphereGeometry(0.018, 6, 5), '#ffffff', { at: [-0.028, 0.49, 0.066] }], [new SphereGeometry(0.018, 6, 5), '#ffffff', { at: [0.028, 0.49, 0.066] }]]), ...edge(),
    ]), bitsPaint(glow, { roughness: 0.3, metalness: 0.15 }));
    const paint = toyPaint(glow, null, { color: '#8fb0cc', vertexColors: true, emissive: '#16406a', emissiveIntensity: 0.16 });
    // The first one stands right where the window looks.
    const towers = ([['tower', [[-7.4, -11.4], [6.5, -37]]], ['spire', [[-14.5, -26], [15, -29]]]] as [keyof typeof NEW, [number, number][]][]).map(([shape, places]) => {
      const mesh = new InstancedMesh(NEW[shape](), paint, places.length);
      places.forEach(([x, z], n) => mesh.setMatrixAt(n, moved(x, -7.6, z, n * 0.3 - 0.1, z > -20 ? 2.1 : 3)));
      mesh.frustumCulled = false;
      return mesh;
    });
    return [wins, ...towers];
  },
}, shadows);
