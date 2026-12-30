import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, LatheGeometry, Matrix4, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, SRGBColorSpace, SphereGeometry, TorusGeometry, Vector2, Vector3, type IUniform, type Texture,
} from 'three';

import type { FamilyId } from '@/game/types';
import { sound } from '@/ui/sound';

import { live } from './live';
import type { Kit } from './place';
import { Puffs } from './puffs';
import { happen, type StageState } from './stage';
import { ball, box, bugPaint, BUGS, cap, clamp, cyl, familyOf, hump, INK, isBug, makeBug, makeNapkin, mix, outBack, outCubic, puppet, RED, ring, rod, smooth, span, stiff, TONES, tube, type BugPaint, type Napkin, type Part, type Puppet, type Rig } from './bugs';

/** A jar is 1.1 high and 0.92 wide at size 1. A bug lives in it at this size. */
export const JAR_SCALE = 0.64;
export const LID_AT = 0.955;
const { sin, cos, abs, exp, min, max, random, PI } = Math;
const TAU = PI * 2;
const nothing = () => {};

// ---------------------------------------------------------------- glass and lid
/** Glass: nearly nothing in the middle, bright along the edges, with painted strips of light. */
const glassPaint = (fade: IUniform<number>) => {
  const material = new MeshStandardMaterial({ color: '#bfe6ff', transparent: true, roughness: 0.08, metalness: 0, depthWrite: false, side: DoubleSide, envMapIntensity: 2.2 });
  material.forceSinglePass = true;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uFade = fade;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float light;\nvarying float vLight;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLight = light;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uFade;\nvarying float vLight;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float edge = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0);
        diffuseColor.a = clamp(0.045 + 0.42 * edge + vLight * 0.75, 0.0, 0.9);
        totalEmissiveRadiance += vec3(0.42, 0.72, 0.95) * edge * 0.3 + vec3(0.9, 0.97, 1.0) * vLight * 0.8;`)
      .replace('#include <opaque_fragment>', `diffuseColor.a = clamp(diffuseColor.a + dot(reflectedLight.directSpecular + reflectedLight.indirectSpecular, vec3(0.45)), 0.0, 0.95) * uFade;
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'jar-glass';
  return material;
};
const lathe = (points: [number, number][], around = 36) => new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), around);
/** A strip of light on the round glass, with soft ends because it gets narrow there. */
const strip = (from: number, to: number, turn: number, wide: number) => {
  const shape = new PlaneGeometry(1, 1, 3, 12);
  const { position } = shape.attributes;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i) * 2, a = turn + position.getX(i) * wide * Math.sqrt(max(0, 1 - y ** 6));
    position.setXYZ(i, 0.468 * sin(a), mix(from, to, (y + 1) / 2), 0.468 * cos(a));
  }
  return shape;
};
const once = <T>(make: () => T) => { let made: T | undefined; return () => (made ??= make()); };
const glassShape = once(() => stiff([
  [lathe([[0, 0], [0.38, 0], [0.44, 0.025], [0.46, 0.09], [0.46, 0.74], [0.443, 0.81], [0.39, 0.88], [0.365, 0.92], [0.365, 1]]), '#ffffff'],
  [lathe([[0, 0.045], [0.4, 0.045], [0.435, 0.09]]), '#ffffff'],
  [ring(0.37, 0.018), '#ffffff', [0, 0.935, 0], [PI / 2, 0, 0], undefined, 0.12],
  [strip(0.2, 0.76, -0.62, 0.17), '#ffffff', undefined, undefined, undefined, 1],
  [strip(0.36, 0.72, -0.86, 0.07), '#ffffff', undefined, undefined, undefined, 0.8],
  [strip(0.14, 0.3, 0.72, 0.13), '#ffffff', undefined, undefined, undefined, 0.6],
]));
/** A tin lid with a rough edge for the fingers and five holes for air. White, so it can take any colour. */
const lidParts = (main: string, dark: string): Part[] => {
  const edge = new CylinderGeometry(0.405, 0.41, 0.105, 64, 1);
  const { position } = edge.attributes;
  for (let i = 0; i < position.count; i++) { const [x, z] = [position.getX(i), position.getZ(i)]; if (x || z) { const k = 1 + 0.022 * sin(Math.atan2(z, x) * 32); position.setX(i, x * k); position.setZ(i, z * k); } }
  edge.computeVertexNormals();
  return [[edge, main, [0, 0.055, 0]], [ring(0.385, 0.026), main, [0, 0.108, 0], [PI / 2, 0, 0]], [cyl(0.34, 0.345, 0.016, false, 36), dark, [0, 0.112, 0]], [ring(0.408, 0.014), dark, [0, 0.006, 0], [PI / 2, 0, 0]],
    ...[0, 1, 2, 3, 4].map((i): Part => [cyl(0.026, 0.026, 0.012, false, 10), INK, [i ? 0.16 * cos((i * TAU) / 4 + 0.4) : 0, 0.119, i ? 0.16 * sin((i * TAU) / 4 + 0.4) : 0]])];
};
const lidShapes = new Map<FamilyId, BufferGeometry>();
const lidShape = (family: FamilyId) => { const { main, dark } = TONES[family]; if (!lidShapes.has(family)) lidShapes.set(family, stiff(lidParts(main, dark))); return lidShapes.get(family)!; };
const plainLid = once(() => stiff(lidParts('#ffffff', '#8c8c98')));
/** Somebody was kind and gave it a leaf. */
const nestShape = once(() => stiff([
  [ball(0.13, 14), '#58b368', [-0.2, 0.066, 0.17], [0.1, 0.5, 0.2], [1.25, 0.1, 0.62]], [rod([-0.33, 0.062, 0.1], [-0.06, 0.094, 0.25], 0.008), '#3c8a4c'],
  [ball(0.09, 12), '#7cc95f', [0.22, 0.06, -0.14], [0, -0.7, -0.12], [1.3, 0.1, 0.6]],
  [rod([0.02, 0.06, 0.28], [0.3, 0.075, 0.12], 0.014), '#8a5a36'], [rod([0.17, 0.07, 0.19], [0.24, 0.13, 0.22], 0.009), '#8a5a36'],
  [ball(0.045, 10), '#aab7bf', [0.27, 0.068, 0.02], undefined, [1.2, 0.7, 1]],
]));

// ---------------------------------------------------------------- brown paper, string, tag
const ROWS = 13, AROUND = 38;
/** The paper as rings of points: tied, still open, fallen to the floor, and with something pushing from inside. */
const paperShape = once(() => {
  let seed = 7;
  const dice = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
  const noise = Array.from({ length: (ROWS + 1) * AROUND * 2 }, dice);
  const rings = (outline: [number, number][], pleats: (y: number) => number, rough: number, push = 0) => {
    const points: Vector3[] = [];
    for (let row = 0; row <= ROWS; row++) for (let i = 0; i < AROUND; i++) {
      const at = (row / ROWS) * (outline.length - 1), k = min(outline.length - 2, Math.floor(at)), part = at - k, angle = (i / AROUND) * TAU;
      const n = (row * AROUND + i) * 2, y = mix(outline[k][1], outline[k + 1][1], part);
      let r = mix(outline[k][0], outline[k + 1][0], part) * (1 + pleats(y) * sin(angle * 9.5 + y * 4) + noise[n] * rough);
      if (push) r += push * exp(-(((angle - 1.2) / 0.34) ** 2) - ((y - 0.5) / 0.15) ** 2);
      points.push(new Vector3(cos(angle) * r, max(0.004, y + noise[n + 1] * rough * 0.6), sin(angle) * r));
    }
    const flat: number[] = [];
    const add = (row: number, i: number) => { const p = points[row * AROUND + (i % AROUND)]; flat.push(p.x, p.y, p.z); };
    for (let row = 0; row < ROWS; row++) for (let i = 0; i < AROUND; i++) { add(row, i); add(row + 1, i); add(row + 1, i + 1); add(row, i); add(row + 1, i + 1); add(row, i + 1); }
    // No shared corners: every fold of the paper is a sharp one.
    const shape = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(flat), 3));
    shape.computeVertexNormals();
    return shape;
  };
  const outline: [number, number][] = [[0.5, 0], [0.515, 0.14], [0.51, 0.3], [0.515, 0.46], [0.505, 0.62], [0.51, 0.78], [0.5, 0.93], [0.45, 1.07], [0.3, 1.17], [0.15, 1.25], [0.19, 1.33], [0.27, 1.42], [0.33, 1.5]];
  const pleats = (y: number) => 0.012 + 0.17 * smooth(span(y, 1, 1.35));
  const tied = rings(outline, pleats, 0.03);
  const open = rings([[0.5, 0], [0.52, 0.14], [0.525, 0.3], [0.53, 0.46], [0.54, 0.62], [0.54, 0.78], [0.55, 0.93], [0.56, 1.05], [0.58, 1.15], [0.59, 1.24], [0.61, 1.33], [0.63, 1.4], [0.65, 1.46]], () => 0.03, 0.04);
  const fallen = rings([[0.46, 0], [0.5, 0.06], [0.53, 0.02], [0.58, 0.09], [0.62, 0.03], [0.67, 0.08], [0.7, 0.02], [0.75, 0.07], [0.79, 0.02], [0.83, 0.05], [0.87, 0.02], [0.91, 0.04], [0.96, 0.01]], () => 0.05, 0.09);
  const pushed = rings(outline, pleats, 0.03, 0.19);
  const count = tied.attributes.position.count, colors = new Float32Array(count * 3), kraft = new Color('#c08f55'), now = new Color();
  for (let i = 0; i < count; i += 3) { now.copy(kraft).multiplyScalar(1 + 0.16 * dice()); for (let k = 0; k < 3; k++) now.toArray(colors, (i + k) * 3); }
  tied.setAttribute('color', new BufferAttribute(colors, 3));
  tied.setAttribute('light', new BufferAttribute(new Float32Array(count), 1));
  tied.morphAttributes.position = [open, fallen, pushed].map((one) => one.attributes.position as BufferAttribute);
  tied.morphAttributes.normal = [open, fallen, pushed].map((one) => one.attributes.normal as BufferAttribute);
  return tied;
});
const stringShape = once(() => stiff([
  [ring(0.165, 0.026), RED, undefined, [PI / 2, 0, 0]], [ring(0.17, 0.02), RED, [0, 0.03, 0], [PI / 2 + 0.12, 0, 0]],
  [ring(0.1, 0.02), RED, [-0.12, 0.02, 0.17], [0.3, 0.3, 0.35], [1, 0.62, 1]], [ring(0.1, 0.02), RED, [0.12, 0.02, 0.17], [0.3, -0.3, -0.35], [1, 0.62, 1]], [ball(0.036, 10), RED, [0, 0, 0.19]],
  [tube([[0, 0, 0.19], [-0.06, -0.08, 0.27], [-0.09, -0.2, 0.36], [-0.14, -0.27, 0.4]], 0.017), RED], [tube([[0, 0, 0.19], [0.08, -0.07, 0.27], [0.1, -0.18, 0.38]], 0.017), RED],
]));

/** Draws with a font of the page. The first try may come before the font is there, so it draws again. */
const written = (wide: number, high: number, font: string, draw: (pen: CanvasRenderingContext2D) => void) => {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width: wide, height: high });
  const pen = canvas.getContext('2d')!;
  const picture = new CanvasTexture(canvas);
  picture.colorSpace = SRGBColorSpace;
  picture.anisotropy = 8;
  const again = () => { draw(pen); picture.needsUpdate = true; };
  again();
  void document.fonts?.load(font).then(again).catch(() => undefined);
  return { picture, again };
};
const tagPicture = once(() => written(512, 320, '80px "Dela Gothic One"', (pen) => {
  pen.fillStyle = '#fff6e0'; pen.fillRect(0, 0, 512, 320);
  pen.strokeStyle = '#071d26'; pen.lineWidth = 9; pen.strokeRect(17, 17, 478, 286);
  pen.fillStyle = '#071d26'; pen.beginPath(); pen.arc(256, 48, 15, 0, TAU); pen.fill();
  pen.textAlign = 'center'; pen.font = '84px "Dela Gothic One", sans-serif';
  pen.fillText('OPEN IN', 256, 162, 440); pen.fillText('ONE MONTH', 256, 262, 440);
}).picture);
const paperTag = (picture: Texture) => new MeshStandardMaterial({ map: picture, roughness: 0.9, emissive: '#ffffff', emissiveMap: picture, emissiveIntensity: 0.22 });

/** One jar with everything that can happen to it. It stands on 0, 0, 0 and looks to +z. */
export class Jar {
  readonly group = new Group();
  /** Rocks around its foot, and turns over around its middle. */
  readonly rock = new Group();
  readonly turn = new Group();
  /** Things that turn over with the glass. */
  readonly inside = new Group();
  /** Paper, string and tag. They shake with the jar, but stay when it falls over. */
  readonly cover = new Group();
  readonly glass: Mesh;
  readonly lid: Mesh;
  readonly leaf: Mesh;
  readonly paper: Mesh;
  readonly string: Mesh;
  readonly tag = new Group();

  constructor(family: FamilyId, paint: BugPaint, shadows: boolean) {
    const { material } = paint;
    this.glass = new Mesh(glassShape(), glassPaint(paint.fade));
    this.glass.renderOrder = 3;
    this.lid = new Mesh(lidShape(family), material);
    this.leaf = new Mesh(nestShape(), material);
    this.paper = new Mesh(paperShape(), material);
    this.string = new Mesh(stringShape(), material);
    const card = new Mesh(new BoxGeometry(0.62, 0.39, 0.012), paperTag(tagPicture()));
    card.position.set(0, -0.2, 0);
    this.tag.add(card);
    this.turn.position.y = 0.5;
    this.glass.position.y = this.leaf.position.y = -0.5;
    this.inside.position.y = -0.45;
    this.turn.add(this.glass, this.leaf, this.inside, this.lid);
    this.rock.add(this.turn);
    this.cover.add(this.paper, this.string, this.tag);
    this.group.add(this.rock, this.cover);
    for (const mesh of [this.lid, this.leaf, this.paper, this.string, this.glass, card]) { mesh.raycast = nothing; mesh.castShadow = shadows && mesh !== this.glass; }
    this.home();
  }

  /** Closed, standing, not wrapped. */
  home() {
    this.rock.position.set(0, 0, 0); this.rock.rotation.set(0, 0, 0); this.rock.scale.setScalar(1);
    this.turn.position.set(0, 0.5, 0); this.turn.rotation.set(0, 0, 0); this.turn.scale.setScalar(1);
    this.lid.position.set(0, LID_AT - 0.5, 0); this.lid.rotation.set(0, 0, 0); this.lid.scale.setScalar(1);
    this.glass.visible = this.lid.visible = true;
    this.cover.position.set(0, 0, 0); this.cover.rotation.set(0, 0, 0);
    this.string.position.set(0, 1.25, 0); this.string.rotation.set(0, 0, 0); this.string.scale.setScalar(1);
    this.tag.position.set(0, 1.21, 0.2); this.tag.rotation.set(-0.82, 0, -0.1); this.tag.scale.setScalar(1);
    this.leaf.visible = this.paper.visible = this.string.visible = this.tag.visible = false;
  }

  /** The paper: how high it is pulled up, how tight it is tied, how far it has fallen, what pushes from inside. */
  wrap(up: number, tied: number, fallen = 0, push = 0) {
    this.paper.visible = up > 0.01;
    const own = this.paper.morphTargetInfluences!;
    own[0] = (1 - tied) * (1 - fallen); own[1] = fallen; own[2] = push * tied * (1 - fallen);
    this.paper.scale.set(1, max(0.01, up), 1);
    // Paper is not glass. Behind it there is nothing to draw.
    const hidden = tied > 0.98 && fallen < 0.01 && up > 0.99;
    this.glass.visible = !hidden;
  }

  /** A shake: `t` seconds since the kick, `k` how strong it was. */
  rattle(t: number, k: number, side = 1) {
    const e = k * exp(-5 * t);
    this.rock.rotation.z = 0.17 * e * sin(34 * t) * side; this.rock.rotation.x = 0.06 * e * sin(27 * t);
    this.rock.position.y = 0.07 * e * abs(sin(17 * t)); this.rock.position.x = 0.03 * e * sin(23 * t);
    this.cover.position.copy(this.rock.position); this.cover.rotation.copy(this.rock.rotation);
  }
}

// ---------------------------------------------------------------- the shelf
const WIDE = 3.6, DEEP = 0.72, ROW = 0.84, FOOT = 0.2, SIZE = 0.66;
const CELL = WIDE / 3;
/** A row for every family, the first one on top. */
const RACKS = [...new Set(BUGS.map(({ id }) => familyOf(id)))];
const HIGH = FOOT + ROW * RACKS.length + 0.02;
/** The wall is only so high. With more families the whole cabinet gets smaller, and never too small to see who is home. */
const FIT = min(1, 3.16 / HIGH);
interface Slot {
  id: string; name: string; family: FamilyId;
  /** Where the jar stands. */
  stand: Object3D;
  home: Vector3;
  living: Rig | null; dark: Napkin; mood: Puppet;
  kick: number; strength: number; side: number;
  /** Seconds since its act began, or since it flew in. */
  act: number; fly: number;
  glow: number; clock: number; look: Vector2; dizzy: number; near: number;
}

/**
 * The bug hotel: a room for every bug, a row for every family. It stands with its back at z = 0 and looks to +z,
 * its foot is at y = 0 and its middle at x = 0. Caught bugs live in their jars, the others are only dark shapes.
 */
export class JarShelf {
  readonly group = new Group();
  readonly size = { wide: WIDE * FIT, high: HIGH * FIT, deep: DEEP * FIT };
  private paint = bugPaint();
  private dark = bugPaint();
  private slots: Slot[];
  private glass: InstancedMesh;
  private lids: InstancedMesh;
  private leaves: InstancedMesh;
  private lights: InstancedMesh;
  private puffs = new Puffs(40);
  private names: ReturnType<typeof written>;
  /** How many letters of a new name are written. */
  private letters = new Map<string, number>();
  private jars: string[] | null = null;
  private next = 3;
  private event = { at: new Vector3(), left: 0 };
  private pointer = { x: 9, y: 9, seen: 9, lastX: 0, lastY: 0 };
  private from = new Vector3();
  private to = new Vector3();
  private matrix = new Matrix4();
  private part = new Matrix4();
  private tint = new Color();

  constructor(private kit: Kit) {
    const { shadows } = kit.quality;
    this.dark.shade.value = 0.16; this.dark.rim.value = 1.6; this.dark.shine.value = 1.4;
    const wood = new Mesh(shelfShape(), new MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }));
    wood.castShadow = wood.receiveShadow = shadows;
    this.glass = new InstancedMesh(glassShape(), glassPaint(this.paint.fade), BUGS.length);
    this.glass.renderOrder = 3;
    this.lids = new InstancedMesh(plainLid(), this.paint.material, BUGS.length);
    this.lids.instanceColor = new InstancedBufferAttribute(new Float32Array(BUGS.length * 3).fill(1), 3);
    this.leaves = new InstancedMesh(nestShape(), this.paint.material, BUGS.length);
    this.lights = new InstancedMesh(new PlaneGeometry(CELL * 0.98, ROW * 0.98), new MeshBasicMaterial({ map: softLight(), blending: AdditiveBlending, transparent: true, depthWrite: false }), BUGS.length);
    this.lights.instanceColor = new InstancedBufferAttribute(new Float32Array(BUGS.length * 3), 3);
    this.group.scale.setScalar(FIT);
    this.group.add(wood, this.glass, this.lids, this.leaves, this.lights, this.puffs.mesh);
    const hit = new BoxGeometry(CELL * 0.8, ROW * 0.98, 0.6);
    this.slots = BUGS.map(({ id, name }, i) => {
      const family = familyOf(id);
      const home = new Vector3((i % 3 - 1) * (CELL - 0.03), FOOT + (RACKS.length - 1 - RACKS.indexOf(family)) * ROW, 0.38);
      const slot: Slot = { id, name, family, stand: new Object3D(), home, living: null, dark: makeNapkin(family, this.dark), mood: puppet(), kick: 9, strength: 0, side: 1, act: 9, fly: 9, glow: 0, clock: i * 1.37, look: new Vector2(), dizzy: 0, near: 0 };
      slot.stand.position.copy(home); slot.stand.scale.setScalar(SIZE);
      slot.dark.group.scale.setScalar(JAR_SCALE); slot.dark.group.position.y = 0.05; slot.dark.mesh.castShadow = false;
      slot.stand.add(slot.dark.group);
      this.group.add(slot.stand);
      // Drawn never, touched always: the ray does not care if a thing is visible.
      const touch = new Mesh(hit);
      touch.visible = false;
      touch.position.copy(home).setY(home.y + ROW * 0.42);
      touch.userData.touch = () => this.shake(slot);
      this.group.add(touch);
      this.part.makeTranslation(home.x, home.y + ROW * 0.42, 0.055);
      this.lights.setMatrixAt(i, this.part);
      return slot;
    });
    this.names = written(1024, 1024, '700 60px Kalam', (pen) => this.write(pen));
    this.group.add(this.strips());
    for (const child of this.group.children) if (child instanceof Mesh && child.visible) child.raycast = nothing;
  }

  /** Where a jar stands, in the world. For a camera that wants to look at one. */
  jarAt(id: string, out: Vector3) { const slot = this.slots.find((one) => one.id === id) ?? this.slots[4]; return this.group.localToWorld(out.copy(slot.home).setY(slot.home.y + 0.36)); }

  private strips() {
    const all = this.slots.map(({ home }, i): Part => {
      const shape = new PlaneGeometry(CELL * 0.76, 0.152);
      const { uv } = shape.attributes;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k), 1 - (i + 1 - uv.getY(k)) / this.slots.length);
      return [shape, '#ffffff', [home.x, home.y - 0.075, DEEP + 0.012 + (i % 2) * 0.001], [0, 0, [0.012, -0.016, 0.02, -0.01][i % 4]]];
    });
    // `stiff` drops the picture corners, so they are put back in the same order.
    const corners = all.flatMap(([shape]) => [...shape.attributes.uv.array]);
    const shape = stiff(all);
    shape.setAttribute('uv', new BufferAttribute(new Float32Array(corners), 2));
    const mesh = new Mesh(shape, new MeshStandardMaterial({ map: this.names.picture, roughness: 0.95, emissive: '#ffffff', emissiveMap: this.names.picture, emissiveIntensity: 0.16 }));
    return mesh;
  }

  private write(pen: CanvasRenderingContext2D) {
    const high = 1024 / this.slots.length;
    pen.textAlign = 'center'; pen.textBaseline = 'middle';
    this.slots.forEach(({ id, name, family }, i) => {
      const letters = this.letters.get(id) ?? (this.jars?.includes(id) ? 99 : 0), y = i * high;
      pen.fillStyle = letters ? '#fff6e0' : '#a89d86'; pen.fillRect(0, y, 1024, high);
      pen.fillStyle = letters ? TONES[family].main : '#8b8170'; pen.fillRect(0, y, 1024, 9);
      // Pins at both ends.
      pen.fillStyle = '#071d26'; for (const x of [28, 996]) { pen.beginPath(); pen.arc(x, y + high / 2 + 4, 9, 0, TAU); pen.fill(); }
      if (!letters) return;
      pen.font = '700 82px Kalam, cursive';
      pen.save(); pen.translate(512, y + high / 2 + 12); pen.scale(1.12, 1);
      const full = min(1, 800 / pen.measureText(name).width);
      pen.scale(full, full); pen.textAlign = 'left'; pen.fillText(name.slice(0, letters), -pen.measureText(name).width / 2, 0);
      pen.restore(); pen.textAlign = 'center';
    });
  }

  private shake(slot: Slot) {
    happen('touch', { kind: 'jar', id: slot.id });
    this.kick(slot, 1);
    slot.dizzy = 1; slot.act = -0.35;
    sound('jar');
    if (!slot.living) sound('giggle', 0.7);
  }
  private kick(slot: Slot, k: number) { slot.kick = 0; slot.strength = k; slot.side = random() < 0.5 ? -1 : 1; this.event.at.copy(slot.home); this.event.left = 1.3; }

  private fill(jars: string[], still: boolean) {
    const first = this.jars === null, old = new Set(this.jars ?? []);
    this.jars = jars;
    let late = 0.5;
    for (const slot of this.slots) {
      const has = jars.includes(slot.id);
      if (!has && slot.living) { slot.stand.remove(slot.living.group); slot.living = null; this.letters.delete(slot.id); }
      if (!has || slot.living || !isBug(slot.id)) continue;
      const rig = slot.living = makeBug(slot.id, this.paint);
      rig.group.scale.setScalar(JAR_SCALE); rig.group.position.set(-rig.middle * JAR_SCALE, 0.05, 0); rig.mesh.castShadow = false;
      slot.stand.add(rig.group);
      if (first || still || old.has(slot.id)) { slot.glow = 1; continue; }
      // It was not here before: it comes flying.
      slot.fly = -late; late += 0.35; slot.glow = 0; this.letters.set(slot.id, 0);
    }
    this.names.again();
    this.slots.forEach(({ family, living }, i) => { this.tint.set(TONES[family].main).multiplyScalar(living ? 1 : 0.42); this.lids.setColorAt(i, this.tint); });
    this.lids.instanceColor!.needsUpdate = true;
  }

  /** Where the pointer is on the front of the shelf, in its own space. */
  private point(dt: number) {
    const { camera } = this.kit.director, { pointer } = live, p = this.pointer;
    p.seen = pointer.x === p.lastX && pointer.y === p.lastY ? p.seen + dt : 0;
    p.lastX = pointer.x; p.lastY = pointer.y;
    this.group.worldToLocal(this.from.setFromMatrixPosition(camera.matrixWorld));
    this.group.worldToLocal(this.to.set(pointer.x, pointer.y, 0.5).unproject(camera));
    this.to.sub(this.from);
    const far = (0.6 - this.from.z) / (this.to.z || -1);
    p.x = this.from.x + this.to.x * far; p.y = this.from.y + this.to.y * far;
  }

  update(dt: number, time: number, state: StageState) {
    if (state.jars !== this.jars) this.fill(state.jars, state.still);
    this.point(dt);
    const { still } = state, { pointer, event } = this;
    const watching = !still && pointer.seen < 3 && pointer.y > -0.4 && pointer.y < HIGH + 0.5 && abs(pointer.x) < WIDE * 0.75;
    event.left -= dt;
    this.next -= dt;
    if (this.next < 0 && !still) {
      this.next = 6 + random() * 4;
      // Mostly somebody who lives here. Now and then something moves in the dark.
      const living = this.slots.filter((slot) => slot.living), pool = living.length && random() < 0.8 ? living : this.slots;
      const slot = pool[Math.floor(random() * pool.length)];
      this.kick(slot, 0.45); slot.act = -0.3;
      sound('jar', 0.4);
    }
    let changed = false;
    this.slots.forEach((slot, i) => { changed = this.one(slot, i, dt, still, watching, state.power) || changed; });
    this.glass.instanceMatrix.needsUpdate = this.lids.instanceMatrix.needsUpdate = this.leaves.instanceMatrix.needsUpdate = true;
    this.lights.instanceColor!.needsUpdate = true;
    if (changed) this.names.again();
    this.puffs.update(dt);
    void time;
  }

  private one(slot: Slot, i: number, dt: number, still: boolean, watching: boolean, power: boolean): boolean {
    const { stand, home, living, dark, mood } = slot, { pointer, event } = this;
    const before = slot.fly;
    slot.clock += still ? 0 : dt; slot.kick += dt; slot.act += dt; slot.fly = min(9, slot.fly + dt); slot.dizzy = max(0, slot.dizzy - dt * 0.7);
    const close = watching && abs(pointer.x - home.x) < CELL * 0.42 && pointer.y > home.y - 0.12 && pointer.y < home.y + ROW * 0.86;
    slot.near += ((close ? 1 : 0) - slot.near) * (1 - exp(-10 * dt));
    let changed = false;

    // The jar itself.
    const e = still ? 0 : slot.strength * exp(-5 * slot.kick), k = slot.kick;
    stand.position.set(home.x + 0.02 * e * sin(23 * k), home.y + 0.06 * e * abs(sin(17 * k)), home.z + 0.05 * slot.near);
    stand.rotation.set(0, 0, 0.17 * e * sin(34 * k) * slot.side + 0.02 * slot.near * sin(slot.clock * 5));
    const arriving = slot.fly < 0.8;
    if (arriving) {
      const p = clamp(slot.fly / 0.8), far = 1 - outCubic(p);
      stand.position.set(home.x + 0.7 * far * (home.x > 0 ? -1 : 1), home.y + 0.95 * sin(PI * min(1, p * 1.02)) * (1 - p * 0.3) + 0.4 * far, home.z + 2.9 * (1 - p) ** 1.4);
      stand.rotation.set(0.9 * far, 3 * far, -TAU * far);
    }
    if (before < 0.8 && slot.fly >= 0.8 && slot.fly < 2) {
      this.kick(slot, 1); slot.act = -0.5; slot.dizzy = 1;
      sound('jar'); sound('thump'); happen('shake', 0.35);
      this.puffs.spray({ at: [home.x, home.y + 0.02, home.z + 0.2], count: 14, color: ['#ffe9c4', '#d9b98c', TONES[slot.family].light], speed: 1.1, up: 0.5, size: 0.035, grow: 1.2, fall: 1.2, long: 0.6, spread: 0.3 });
      // All the others jump, the near ones first.
      for (const other of this.slots) if (other !== slot) { const way = other.home.distanceTo(home); other.kick = -way * 0.09; other.strength = 0.55 / (0.6 + way); other.side = other.home.x > home.x ? -1 : 1; other.act = min(other.act, 9); }
      event.at.copy(home); event.left = 2;
    }
    if (this.letters.has(slot.id)) {
      const many = Math.floor(span(slot.fly, 1, 1.7) * slot.name.length);
      if (many !== this.letters.get(slot.id)) { this.letters.set(slot.id, many); changed = true; }
      if (slot.fly > 1.75) { this.letters.delete(slot.id); changed = true; }
    }

    // Everybody looks at the pointer, or at the jar that just made a noise.
    const tx = watching ? pointer.x : event.at.x, ty = watching ? pointer.y : event.at.y + 0.3;
    const interest = watching ? 1 : !still && event.left > 0 && event.at.distanceToSquared(home) > 0.01 ? 1 : 0;
    const turn = 1 - exp(-(interest ? 12 : 4) * dt);
    slot.look.x += ((interest ? clamp((tx - home.x) * 1.1, -0.95, 0.95) : 0) - slot.look.x) * turn;
    slot.look.y += ((interest ? clamp((home.y + 0.3 - ty) * 0.8, -0.6, 0.6) : 0) - slot.look.y) * turn;

    const isDark = !living || slot.fly < 0.5;
    dark.group.visible = isDark;
    if (living) {
      living.group.visible = slot.fly > 0;
      const acting = !still && slot.act >= 0 && slot.act < 2.4;
      living.play(acting ? 'act' : 'idle', still ? 0.6 : acting ? slot.act : slot.clock, dt, 0.12);
      if (!acting) living.look(slot.look.x, slot.look.y, max(interest, abs(slot.look.x)) * 0.9);
      if (slot.dizzy > 0) { living.dizzy(slot.clock, smooth(slot.dizzy)); if (!acting) living.lids(1.2); }
      // It is thrown around when the jar is shaken, and comes to the glass when you come close.
      living.group.position.set(-living.middle * JAR_SCALE - 0.16 * e * sin(34 * k + 1), 0.05 + 0.12 * e * abs(sin(17 * k + 0.6)), 0.06 * slot.near);
      living.group.rotation.z = -0.5 * e * sin(30 * k);
    }
    if (isDark) {
      const shut = 0.12 + 0.88 * max(slot.near, hump((slot.clock + i * 2.3) % 9, 6, 8.4), span(e, 0.05, 0.2));
      Object.assign(mood, { time: slot.clock, open: still ? 0.6 : shut, yaw: slot.look.x, pitch: slot.look.y, laugh: slot.near * 0.35 + span(e, 0.1, 0.4) * 0.6, swing: -0.8 * e * sin(34 * k - 0.6), dizzy: smooth(slot.dizzy) });
      dark.pose(mood);
      dark.group.scale.setScalar(JAR_SCALE * (living ? 1 - span(slot.fly, 0.35, 0.5) : 1) + 0.0001);
    }
    // While the new jar is in the air its old place is empty.
    const shown = living && slot.fly < 0 ? 0 : 1;
    stand.updateMatrix();
    this.matrix.copy(stand.matrix);
    if (!shown) this.matrix.makeTranslation(home.x, home.y, home.z).scale(this.to.setScalar(SIZE));
    this.glass.setMatrixAt(i, this.matrix);
    this.leaves.setMatrixAt(i, living && shown ? this.matrix : this.part.makeScale(0, 0, 0));
    this.lids.setMatrixAt(i, this.part.makeTranslation(0, LID_AT, 0).premultiply(this.matrix));

    const lit = living && slot.fly > 0.8 ? 1 : 0;
    slot.glow += (lit * (0.78 + 0.1 * sin(slot.clock * 1.7) + 0.35 * slot.near + 1.4 * e) * (power ? 1 : 0.3) - slot.glow) * (1 - exp(-7 * dt));
    this.lights.setColorAt(i, this.tint.set(TONES[slot.family].main).multiplyScalar(slot.glow));
    return changed;
  }
}

const softLight = () => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const pen = canvas.getContext('2d')!;
  const light = pen.createRadialGradient(64, 78, 4, 64, 70, 66);
  light.addColorStop(0, '#ffffff'); light.addColorStop(0.35, '#9a9a9a'); light.addColorStop(0.7, '#3a3a3a'); light.addColorStop(1, '#000000');
  pen.fillStyle = light; pen.fillRect(0, 0, 128, 128);
  const picture = new CanvasTexture(canvas);
  picture.colorSpace = SRGBColorSpace;
  return picture;
};

/** The cabinet looks a little like a bug itself: feelers, feet, and a round head. */
const shelfShape = once(() => {
  const [wood, light, deep] = ['#8a4f2c', '#b8743f', '#5b3019'];
  const parts: Part[] = [
    [box(WIDE + 0.14, 0.09, DEEP + 0.06), wood, [0, HIGH + 0.03, (DEEP + 0.06) / 2]], [box(WIDE + 0.02, 0.06, DEEP + 0.02), light, [0, HIGH + 0.1, DEEP / 2]],
    ...[-1, 1].map((s): Part => [box(0.09, HIGH, DEEP), wood, [s * (WIDE / 2 - 0.02), HIGH / 2, DEEP / 2]]),
    ...[-1, 1].map((s): Part => [box(0.045, HIGH - 0.12, DEEP - 0.12), wood, [s * (CELL / 2 - 0.015), HIGH / 2, (DEEP - 0.12) / 2]]),
    // Two round feet, and the head with its feelers on the roof.
    ...[-1, 1].map((s): Part => [ball(0.13, 14), deep, [s * (WIDE / 2 - 0.3), -0.02, DEEP * 0.6], undefined, [1, 0.8, 1]]),
    [new SphereGeometry(0.34, 24, 10, 0, TAU, 0, PI / 2), light, [0, HIGH + 0.12, DEEP * 0.55], undefined, [1.5, 0.62, 0.6]], [ring(0.5, 0.024), deep, [0, HIGH + 0.135, DEEP * 0.55], [PI / 2, 0, 0], [1.02, 0.42, 1]],
    ...[-1, 1].flatMap((s): Part[] => [[ball(0.07, 14), '#fffbe8', [s * 0.15, HIGH + 0.24, DEEP * 0.55 + 0.17], undefined, undefined, 0.2], [ball(0.036, 10), INK, [s * 0.14, HIGH + 0.235, DEEP * 0.55 + 0.22]], [tube([[s * 0.22, HIGH + 0.26, 0.4], [s * 0.34, HIGH + 0.44, 0.42], [s * 0.52, HIGH + 0.42, 0.44], [s * 0.54, HIGH + 0.3, 0.44]], 0.018), deep], [ball(0.042, 10), '#ffc83d', [s * 0.54, HIGH + 0.29, 0.44], undefined, undefined, 0.35]]),
  ];
  [...RACKS].reverse().forEach((family, row) => {
    const y = FOOT + row * ROW, back = new Color(TONES[family].dark).multiplyScalar(0.3);
    parts.push([box(WIDE - 0.08, ROW, 0.05), `#${back.getHexString()}`, [0, y + ROW / 2 - 0.02, 0.02]]);
    parts.push([box(WIDE - 0.05, 0.05, DEEP - 0.02), light, [0, y - 0.025, DEEP / 2]], [box(WIDE + 0.02, 0.17, 0.05), wood, [0, y - 0.078, DEEP - 0.02]]);
  });
  return stiff(parts);
});
void cap; void TorusGeometry; void outBack;
