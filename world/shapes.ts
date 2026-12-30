import { BufferAttribute, BufferGeometry, CanvasTexture, Color, ExtrudeGeometry, LatheGeometry, Matrix4, Path, Shape, ShapeUtils, SRGBColorSpace, Vector2, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

import { join } from './assets';
import letters from './sign-letters.json';

/** Small things made from simple shapes, painted per corner so one material can draw them all. */
export const tint = (geometry: BufferGeometry, color: string, glow = 0) => {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const count = flat.attributes.position.count;
  const paint = new Color(color);
  const colors = new Float32Array(count * 3);
  const light = new Float32Array(count);
  for (let i = 0; i < count; i++) { paint.toArray(colors, i * 3); light[i] = glow; }
  flat.setAttribute('color', new BufferAttribute(colors, 3));
  flat.setAttribute('light', new BufferAttribute(light, 1));
  if (!flat.attributes.uv) flat.setAttribute('uv', new BufferAttribute(new Float32Array(count * 2), 2));
  for (const name of Object.keys(flat.attributes)) if (!['position', 'normal', 'uv', 'color', 'light'].includes(name)) flat.deleteAttribute(name);
  return flat;
};

type Where = { at?: [number, number, number]; turn?: [number, number, number]; size?: number | [number, number, number] };
export const put = (geometry: BufferGeometry, { at = [0, 0, 0], turn = [0, 0, 0], size = 1 }: Where) => {
  const scale: [number, number, number] = typeof size === 'number' ? [size, size, size] : size;
  geometry.scale(...scale);
  geometry.rotateX(turn[0]);
  geometry.rotateY(turn[1]);
  geometry.rotateZ(turn[2]);
  return geometry.translate(...at);
};

/** `[shape, colour, where, glow]`, joined into one piece. */
export type Bit = [geometry: BufferGeometry, color: string, where?: Where, glow?: number];
export const build = (bits: Bit[]) => join(bits.map(([geometry, color, where = {}, glow = 0]) => tint(put(geometry, where), color, glow)));

export const box = (x: number, y: number, z: number, round = 0.06, smooth = 3) => new RoundedBoxGeometry(x, y, z, smooth, Math.min(round, x / 2.01, y / 2.01, z / 2.01));

const outline = (path: (string | number)[][]) => {
  const loops: Shape[] = [];
  let now = new Shape();
  for (const [step, ...n] of path as [string, ...number[]][]) {
    if (step === 'M') { now = new Shape(); now.moveTo(n[0], n[1]); }
    if (step === 'L') now.lineTo(n[0], n[1]);
    if (step === 'Q') now.quadraticCurveTo(n[0], n[1], n[2], n[3]);
    if (step === 'Z') loops.push(now);
  }
  const area = (shape: Shape) => ShapeUtils.area(shape.getPoints(6));
  const big = [...loops].sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)));
  const outer = big[0];
  for (const hole of big.slice(1)) if (area(hole) * area(outer) < 0) outer.holes.push(new Path(hole.getPoints(6)));
  return big.filter((shape) => shape === outer || area(shape) * area(outer) > 0);
};

/** The letters of the roof sign, each on its own so it can flicker. Height 1. */
export const signLetters = (word: string) => {
  let x = 0;
  return [...word].map((char) => {
    const { wide, path } = (letters as Record<string, { wide: number; path: (string | number)[][] }>)[char];
    const geometry = new ExtrudeGeometry(outline(path), { depth: 0.16, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 5 });
    const at = x;
    x += wide * 0.93;
    return { char, geometry, at, wide };
  });
};

/** A round body from its outline: pairs of radius and height. */
export const turned = (points: [number, number][], around = 24) => new LatheGeometry(points.map(([r, y]) => new Vector2(r, y)), around);

export const moved = (x: number, y: number, z: number, turn = 0, size = 1) => new Matrix4().makeRotationY(turn).scale(new Vector3(size, size, size)).setPosition(x, y, z);

/** A picture drawn with a pen, as a texture. */
export const drawn = (wide: number, high: number, draw: (pen: CanvasRenderingContext2D) => void) => {
  const canvas = document.createElement('canvas');
  canvas.width = wide;
  canvas.height = high;
  draw(canvas.getContext('2d')!);
  const picture = new CanvasTexture(canvas);
  picture.colorSpace = SRGBColorSpace;
  picture.anisotropy = 4;
  return picture;
};
