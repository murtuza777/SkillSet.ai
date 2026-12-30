import { Bone, BoxGeometry, BufferAttribute, BufferGeometry, CapsuleGeometry, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, DoubleSide, DynamicDrawUsage, ExtrudeGeometry, InstancedMesh, LatheGeometry, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, Shape, Skeleton, SkinnedMesh, SphereGeometry, TorusGeometry, Vector2, Vector3, Vector4, type IUniform } from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import type { Glow } from './paint';
import { box as blockOf, put } from './shapes';

/**
 * How the three robots are made. Each one is a single mesh with bones inside, so a robot is one thing to draw
 * and its arms, paper and belly can bend like rubber. `crew.ts` moves the bones.
 */

// ---------------------------------------------------------------- paint

/** What the faces show. The shader draws eyes, lids and mouths, so they are sharp at any size and can take any shape. */
export interface FaceLight {
  /** 0 is a dark face, 1 is awake. */
  awake: IUniform<number>;
  /** The tiny lamp that breathes during sleep. */
  standby: IUniform<number>;
  /** Scout's flash. */
  flash: IUniform<number>;
  time: IUniform<number>;
  gaze: IUniform<Vector2>;
  /** Upper lid of the one eye and the other, lower lid, slant (minus is worried, plus is strict). */
  lids: IUniform<Vector4>;
  /** Brow height, brow tilt, pupil size, blush. */
  brow: IUniform<Vector4>;
  /** Smile, how far open, wobble. */
  mouth: IUniform<Vector4>;
}

/** Special parts, told apart by the number in `light`. */
const SCREEN = -1, DIAL_A = -2, DIAL_B = -3, LENS = -4, FLASH = 8, STANDBY = 9;

const FACES = /* glsl */ `
  uniform float uPower, uAwake, uStandby, uFlash, uClock;
  uniform vec2 uGaze;
  uniform vec4 uLids, uBrow, uMouth;
  varying float vLight;
  varying vec2 vFace;
  float inkIn(float d, float soft) { return 1.0 - smoothstep(-soft, soft, d); }
  float rod(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)); }

  // Quill: a picture tube with two big eyes, brows and a mouth.
  vec3 screenFace(vec2 p, float soft) {
    vec3 light = vec3(0.0);
    for (int i = 0; i < 2; i++) {
      float side = i == 0 ? -1.0 : 1.0;
      float open = i == 0 ? uLids.x : uLids.y;
      vec2 r = vec2(0.36, 0.45) * (0.94 + 0.06 * uBrow.z);
      vec2 mid = vec2(side * 0.53 + uGaze.x * 0.2, 0.1 + uGaze.y * 0.17);
      vec2 q = p - mid;
      float outer = q.x * side;
      float eye = (length(q / r) - 1.0) * r.x;
      float top = r.y * (2.0 * open - 1.0) + uLids.w * outer * 0.75 - 0.35 * q.x * q.x;
      float low = -r.y + 1.75 * r.y * uLids.z - 1.5 * uLids.z * q.x * q.x / r.x;
      eye = max(eye, max(q.y - top, low - q.y));
      vec2 look = q - vec2(uGaze.x * 0.13 - side * 0.03, uGaze.y * 0.19);
      float iris = length(look) - 0.25 * uBrow.z;
      float pupil = length(look) - 0.16 * uBrow.z;
      float shine = min(length(look - vec2(-0.075, 0.1)) - 0.075, length(look - vec2(0.08, -0.08)) - 0.032);
      vec3 white = vec3(0.86, 0.93, 1.0) * (0.97 + 0.12 * q.y);
      vec3 one = mix(white, vec3(0.05, 0.19, 0.82), inkIn(iris, soft));
      one = mix(one, vec3(0.004, 0.012, 0.05), inkIn(pupil, soft));
      one = mix(one, vec3(1.15), inkIn(shine, soft));
      light = mix(light, one, inkIn(eye, soft));
      // A shut eye is a soft line, not nothing.
      float shut = max(abs(q.y + 0.1 - 0.5 * q.x * q.x) - 0.045, abs(q.x) - r.x);
      light = mix(light, white, inkIn(shut, soft) * (1.0 - smoothstep(0.06, 0.2, open)));
      vec2 at = p - vec2(side * 0.54 + uGaze.x * 0.12, 0.74 + uBrow.x * 0.13 + uGaze.y * 0.08);
      float tilt = side * uBrow.y;
      vec2 along = vec2(cos(tilt), sin(tilt)) * 0.2;
      light = mix(light, white, inkIn(rod(at + vec2(0.0, 0.35) * at.x * at.x * -1.0, -along, along) - 0.05, soft));
      vec2 cheek = (p - vec2(side * 1.02 + uGaze.x * 0.12, -0.36)) / vec2(0.2, 0.11);
      light += vec3(1.0, 0.3, 0.42) * uBrow.w * 0.75 * (1.0 - smoothstep(0.55, 1.1, length(cheek)));
    }
    vec2 m = p - vec2(uGaze.x * 0.15, -0.6 + uGaze.y * 0.07 + uMouth.x * 0.02);
    float wide = 0.3 - 0.09 * uMouth.y * (1.0 - uMouth.x * 0.6) - 0.04 * uMouth.z;
    float part = clamp(m.x / wide, -1.0, 1.0);
    float bend = uMouth.x * 0.17 * (part * part - 0.45) + uMouth.z * 0.055 * sin(part * 7.0 + uClock * 9.0);
    float thick = 0.045 + uMouth.y * 0.2 * (1.0 - part * part);
    float mouth = max(abs(m.y - bend + uMouth.y * 0.07) - thick, 0.0);
    mouth = length(vec2(mouth, max(abs(m.x) - wide, 0.0))) - 0.012;
    light = mix(light, vec3(0.86, 0.93, 1.0), inkIn(mouth, soft));
    vec2 tongue = (m - vec2(0.0, bend - uMouth.y * 0.2)) / vec2(wide * 0.62, 0.1 * uMouth.y + 0.001);
    light = mix(light, vec3(1.0, 0.32, 0.42), inkIn(length(tongue) - 1.0, soft * 6.0) * inkIn(mouth + 0.03, soft) * step(0.25, uMouth.y));
    // Waking up is an old television: a bright line that opens.
    float lines = 1.0 - 0.09 * (1.0 - smoothstep(0.004, 0.012, soft)) * (0.5 + 0.5 * sin(p.y * 150.0));
    return light * lines;
  }
`;

const FACE_COLOR = /* glsl */ `
  #include <color_fragment>
  vec3 faceLight = vec3(0.0);
  float faceRough = vFace.x, faceMetal = vFace.y;
  float faceSoft = max(length(fwidth(vFace)) * 0.6, 0.0004);
  if (vLight < -3.5) {
    // Scout: a camera lens with an iris that opens and closes.
    float far = length(vFace), around = atan(vFace.y, vFace.x);
    vec3 glass = mix(vec3(0.008, 0.03, 0.035), vec3(0.03, 0.015, 0.07), smoothstep(0.7, 1.5, far));
    float hole = 0.13 + 0.2 * uBrow.z;
    float turn = around + uBrow.z * 1.9;
    float six = 1.0472;
    float blade = mod(turn, six) - six * 0.5;
    float pupil = far * cos(blade) - hole;
    float iris = far - 0.66;
    float streak = 0.5 + 0.5 * sin(around * 38.0 + sin(far * 21.0) * 1.3);
    float edge = smoothstep(0.0, 0.05, abs(mod(turn + far * 2.2, six) - six * 0.5) * far);
    vec3 mint = mix(vec3(0.05, 0.55, 0.42), vec3(0.45, 1.0, 0.82), smoothstep(0.62, 0.2, far)) * (0.72 + 0.28 * streak) * (0.62 + 0.38 * edge);
    mint *= 0.8 - 0.45 * vFace.y;
    float on = inkIn(iris, faceSoft) * (1.0 - inkIn(pupil, faceSoft));
    float ring = inkIn(abs(far - 0.8) - 0.012, faceSoft) * 0.35 + inkIn(abs(far - 0.66) - 0.02, faceSoft) * 0.4;
    diffuseColor.rgb = mix(glass, vec3(0.02, 0.1, 0.08), on);
    faceLight = (mint * on * 1.35 + vec3(0.35, 0.9, 0.75) * ring) * uAwake;
    faceRough = 0.06; faceMetal = 0.0;
  } else if (vLight < -1.5) {
    // Ledger: two dials behind spectacles, with lids of its own colour.
    float side = vLight < -2.5 ? 1.0 : -1.0;
    float open = side < 0.0 ? uLids.x : uLids.y;
    vec2 look = vFace - uGaze * vec2(0.44, 0.42) + vec2(side * 0.07, 0.0);
    float pupil = length(look) - 0.35 * uBrow.z;
    diffuseColor.rgb = mix(vec3(1.0, 0.94, 0.82), vec3(0.016, 0.02, 0.025), inkIn(pupil, faceSoft));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), inkIn(length(look - vec2(-0.13, 0.15)) - 0.1, faceSoft));
    faceLight = diffuseColor.rgb * 0.26 * uAwake;
    float top = 2.12 * open - 1.06 + uLids.w * vFace.x * side * 0.7 - 0.22 * vFace.x * vFace.x;
    float low = -1.06 + 1.5 * uLids.z - 0.5 * uLids.z * vFace.x * vFace.x;
    float lid = min(top - vFace.y, vFace.y - low);
    float cover = inkIn(lid, faceSoft);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.17, 0.07), cover);
    faceLight *= 1.0 - cover;
    diffuseColor.rgb *= 1.0 - 0.75 * inkIn(abs(lid) - 0.045, faceSoft);
    faceRough = mix(0.08, 0.45, cover); faceMetal = 0.0;
  } else if (vLight < -0.5) {
    vec2 tube = vec2(vFace.x, vFace.y / mix(0.02, 1.0, smoothstep(0.0, 0.7, uAwake)));
    faceLight = screenFace(tube, faceSoft) * smoothstep(0.0, 0.35, uAwake) * 1.12;
    faceLight += vec3(0.006, 0.016, 0.045) * uAwake * (1.0 - 0.35 * dot(vFace, vFace));
    faceRough = 0.1; faceMetal = 0.0;
  } else if (vLight > 8.5) faceLight = diffuseColor.rgb * uStandby;
  else if (vLight > 7.5) faceLight = vec3(1.0, 0.97, 0.88) * uFlash;
  else if (vLight > 0.0) faceLight = diffuseColor.rgb * vLight * uAwake;`;

/** One paint for a whole robot: colour, roughness and light per corner, a living face, and a soft edge of night light. */
export const crewPaint = (glow: Glow) => {
  const face: FaceLight = {
    awake: { value: 1 }, standby: { value: 0 }, flash: { value: 0 }, time: { value: 0 }, gaze: { value: new Vector2() },
    lids: { value: new Vector4(1, 1, 0, 0) }, brow: { value: new Vector4(0, 0, 1, 0) }, mouth: { value: new Vector4(0, 0, 0, 0) },
  };
  const paint = new MeshStandardMaterial({ vertexColors: true });
  paint.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uPower: glow.power, uAwake: face.awake, uStandby: face.standby, uFlash: face.flash, uClock: face.time, uGaze: face.gaze, uLids: face.lids, uBrow: face.brow, uMouth: face.mouth });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float light;\nvarying float vLight;\nvarying vec2 vFace;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLight = light;\nvFace = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FACES}`)
      .replace('#include <color_fragment>', FACE_COLOR)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = faceRough;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = faceMetal;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += faceLight;
        {
          vec3 eyeWay = normalize(vViewPosition);
          float rim = pow(1.0 - clamp(dot(normal, eyeWay), 0.0, 1.0), 3.2) * (0.45 + 0.55 * normal.y);
          totalEmissiveRadiance += vec3(0.3, 0.52, 0.85) * max(rim, 0.0) * (0.12 + 0.3 * uPower) * (0.35 + diffuseColor.rgb);
          // A window that shines on every round eye, always in the same corner.
          if (vLight < -1.5) {
            float dot1 = dot(normal, normalize(vec3(-0.4, 0.46, 0.78)));
            float dot2 = dot(normal, normalize(vec3(0.42, -0.38, 0.82)));
            totalEmissiveRadiance += vec3(1.0) * (smoothstep(0.982, 0.99, dot1) + 0.35 * smoothstep(0.992, 0.997, dot2)) * (0.12 + 0.88 * uAwake) * 0.9;
          }
        }`);
  };
  paint.customProgramCacheKey = () => 'crew-paint-1';
  return { paint, face };
};

// ---------------------------------------------------------------- building

/** Roughness, metal, light. */
type Skin = readonly [rough: number, metal: number, light?: number];
const TOY: Skin = [0.34, 0], MATT: Skin = [0.7, 0], RUBBER: Skin = [0.62, 0], STEEL: Skin = [0.3, 0.55], INK: Skin = [0.12, 0], PAPER: Skin = [0.95, 0];
const lit = (light: number): Skin => [0.4, 0, light];

type Where = Parameters<typeof put>[1];
type Piece = [shape: BufferGeometry, color: string, skin?: Skin, where?: Where];
/** Which two bones pull a corner, and how much the second one pulls. */
type Share = (x: number, y: number, z: number) => [Bone, Bone, number];

/** Puts painted shapes on bones and sews them into one mesh. */
class Rig {
  readonly root = new Bone();
  private bones: Bone[] = [this.root];
  private rest = new Map<Bone, Vector3>([[this.root, new Vector3()]]);
  private sewn: BufferGeometry[] = [];

  bone(parent: Bone, x = 0, y = 0, z = 0) {
    const bone = new Bone();
    bone.position.set(x, y, z);
    parent.add(bone);
    this.bones.push(bone);
    this.rest.set(bone, new Vector3(x, y, z).add(this.rest.get(parent)!));
    return bone;
  }

  /** Stiff parts of one bone. Their places are counted from the bone. */
  fix(bone: Bone, pieces: Piece[]) {
    const { x, y, z } = this.rest.get(bone)!;
    for (const piece of pieces) this.sew(this.color(piece).translate(x, y, z), () => [bone, bone, 0]);
  }

  /** Soft parts, counted from the ground between the feet. */
  soft(pieces: Piece[], share: Share) { for (const piece of pieces) this.sew(this.color(piece), share); }

  /** A bending tube along bones that hang under each other, `step` apart. */
  hose(parent: Bone, at: [number, number, number], count: number, step: number, thick: (part: number) => number, color: string, skin: Skin, around = 9) {
    const start = this.rest.get(parent)!;
    const bones = Array.from({ length: count }, (_, i) => this.bone(parent, at[0], at[1] - i * step, at[2]));
    const long = (count - 1) * step;
    const tube = new LatheGeometry(Array.from({ length: count }, (_, i) => new Vector2(thick(1 - i / (count - 1)), i * step - long)), around);
    tube.translate(start.x + at[0], start.y + at[1], start.z + at[2]);
    this.sew(this.color([tube, color, skin]), (_x, y) => {
      const bone = bones[MathUtils.clamp(Math.round((start.y + at[1] - y) / step), 0, count - 1)];
      return [bone, bone, 0];
    });
    return bones;
  }

  private color([shape, color, skin = TOY, where]: Piece) {
    if (where) put(shape, where);
    const count = shape.attributes.position.count;
    const paint = new Color(color);
    const colors = new Float32Array(count * 3), light = new Float32Array(count).fill(skin[2] ?? 0);
    const own = shape.getAttribute('color') as BufferAttribute | undefined;
    for (let i = 0; i < count; i++) paint.toArray(colors, i * 3);
    if (!own) shape.setAttribute('color', new BufferAttribute(colors, 3));
    shape.setAttribute('light', new BufferAttribute(light, 1));
    // Faces keep their uv: the shader draws on it. Everything else keeps its roughness there.
    if ((skin[2] ?? 0) >= 0) {
      const uv = new Float32Array(count * 2);
      for (let i = 0; i < count; i++) { uv[i * 2] = skin[0]; uv[i * 2 + 1] = skin[1]; }
      shape.setAttribute('uv', new BufferAttribute(uv, 2));
    }
    if (!shape.index) shape.setIndex(Array.from({ length: count }, (_, i) => i));
    return shape;
  }

  private sew(shape: BufferGeometry, share: Share) {
    const { position } = shape.attributes;
    const index = new Uint16Array(position.count * 4), weight = new Float32Array(position.count * 4);
    for (let i = 0; i < position.count; i++) {
      const [a, b, pull] = share(position.getX(i), position.getY(i), position.getZ(i));
      index[i * 4] = this.bones.indexOf(a);
      index[i * 4 + 1] = this.bones.indexOf(b);
      weight[i * 4] = 1 - pull;
      weight[i * 4 + 1] = pull;
    }
    shape.setAttribute('skinIndex', new BufferAttribute(index, 4));
    shape.setAttribute('skinWeight', new BufferAttribute(weight, 4));
    this.sewn.push(shape);
  }

  /** `dark` are balls that keep light away from corners near them: x, y, z, radius. */
  finish(paint: MeshStandardMaterial, dark: [number, number, number, number][] = []) {
    const all = mergeGeometries(this.sewn, false);
    if (!all) throw new Error('These parts do not fit together');
    shade(all, dark);
    const mesh = new SkinnedMesh(all, paint);
    mesh.add(this.root);
    mesh.updateMatrixWorld(true);
    mesh.bind(new Skeleton(this.bones));
    mesh.castShadow = mesh.receiveShadow = true;
    // The bones carry it far from where it was built.
    mesh.frustumCulled = false;
    // Touching goes through one simple shape, not through thousands of moving corners.
    mesh.raycast = () => undefined;
    return mesh;
  }
}

/** Soft shade where parts meet and under bellies, painted once. */
const shade = (geometry: BufferGeometry, dark: [number, number, number, number][]) => {
  const { position, normal, color, light } = geometry.attributes;
  const at = new Vector3(), out = new Vector3(), way = new Vector3();
  for (let i = 0; i < position.count; i++) {
    if (light.getX(i) !== 0) continue;
    at.fromBufferAttribute(position, i);
    out.fromBufferAttribute(normal, i);
    let open = 0.8 + 0.2 * MathUtils.smoothstep(out.y, -1, 0.3);
    open *= 0.72 + 0.28 * MathUtils.smoothstep(at.y, 0, 0.35);
    for (const [x, y, z, r] of dark) {
      way.set(x - at.x, y - at.y, z - at.z);
      const far = way.length();
      if (far < r * 1.02) continue;
      open *= 1 - Math.max(0, way.dot(out) / far) * ((r * r) / (far * far)) * 0.85;
    }
    color.setXYZ(i, color.getX(i) * open, color.getY(i) * open, color.getZ(i) * open);
  }
};

const bend = (value: number, by: number) => Math.sign(value) * Math.abs(value) ** by;

/** A soft block, like a pillow or a piece of soap. `round` 1 is an egg from the front, small is a box; `edge` the same from the side. */
const pillow = (wide: number, high: number, deep: number, round = 0.45, edge = 0.5, around = 36, rings = 16) => {
  const spots: number[] = [0, 0, deep / 2];
  for (let j = 1; j < rings; j++) {
    const down = (j / rings) * Math.PI;
    const out = Math.sin(down) ** edge, z = bend(Math.cos(down), edge) * (deep / 2);
    for (let i = 0; i < around; i++) {
      const turn = ((i + 0.5) / around) * Math.PI * 2;
      spots.push(bend(Math.cos(turn), round) * out * (wide / 2), bend(Math.sin(turn), round) * out * (high / 2), z);
    }
  }
  spots.push(0, 0, -deep / 2);
  const faces: number[] = [];
  const at = (j: number, i: number) => 1 + (j - 1) * around + (i % around);
  const last = spots.length / 3 - 1;
  for (let i = 0; i < around; i++) {
    faces.push(0, at(1, i), at(1, i + 1), last, at(rings - 1, i + 1), at(rings - 1, i));
    for (let j = 1; j < rings - 1; j++) faces.push(at(j, i), at(j + 1, i), at(j + 1, i + 1), at(j, i), at(j + 1, i + 1), at(j, i + 1));
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(new Float32Array(spots), 3));
  shape.setIndex(faces);
  shape.computeVertexNormals();
  return shape;
};

/** Bends a flat thing around a standing barrel of this radius. */
const wrap = (shape: BufferGeometry, radius: number) => {
  const { position } = shape.attributes;
  for (let i = 0; i < position.count; i++) {
    const turn = position.getX(i) / radius, out = radius + position.getZ(i);
    position.setX(i, Math.sin(turn) * out);
    position.setZ(i, Math.cos(turn) * out - radius);
  }
  shape.computeVertexNormals();
  return shape;
};

/** Gives a face its own measure: 0 in the middle, 1 at `half`. */
const measured = (shape: BufferGeometry, half: number, midX = 0, midY = 0) => {
  const { position } = shape.attributes;
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) { uv[i * 2] = (position.getX(i) - midX) / half; uv[i * 2 + 1] = (position.getY(i) - midY) / half; }
  shape.setAttribute('uv', new BufferAttribute(uv, 2));
  return shape;
};

const smoothPoints = (points: [number, number][], count: number) => new CatmullRomCurve3(points.map(([r, y]) => new Vector3(r, y, 0)), false, 'centripetal').getSpacedPoints(count).map(({ x, y }) => new Vector2(Math.max(0, x), y));
const lathe = (points: [number, number][], around = 28) => new LatheGeometry(points.map(([r, y]) => new Vector2(r, y)), around);
const flat = (shape: BufferGeometry) => { const hard = shape.index ? shape.toNonIndexed() : shape; hard.computeVertexNormals(); return hard; };
const ball = (r: number, wide = 18, high = 12) => new SphereGeometry(r, wide, high);
const box = (x: number, y: number, z: number, round = 0.03) => blockOf(x, y, z, round, 2);
/** For paper, print and other things nobody sees the edge of. */
const thin = (x: number, y: number, z: number) => new BoxGeometry(x, y, z);
const HALF = Math.PI / 2;

/** A hand that can hold: a mitten with a thumb. `side` 1 has its thumb to the right of the picture. */
const mitten = (size: number, side: number, color: string): Piece[] => [
  [pillow(size, size * 1.18, size * 0.82, 0.8, 0.75, 20, 10), color, MATT],
  [new CapsuleGeometry(size * 0.19, size * 0.34, 5, 10), color, MATT, { turn: [0.35, 0, side * -0.75], at: [side * size * 0.42, size * 0.12, size * 0.26] }],
];

// ---------------------------------------------------------------- Quill

const QUILL = { body: '#5a8bff', deep: '#2f55c4', pale: '#dbe7ff', ink: '#141c5a', rubber: '#1b2f52', cream: '#fff0d2' };
const BELLY: [number, number][] = [[0, 0.11], [0.2, 0.112], [0.36, 0.15], [0.475, 0.27], [0.515, 0.44], [0.5, 0.62], [0.462, 0.8], [0.445, 0.95], [0.442, 1.1], [0.415, 1.25], [0.335, 1.37], [0.19, 1.435], [0, 1.452]];

/** Plump, soft, stained with ink. Its body is one piece of rubber that bends in the waist. */
export const makeQuill = (glow: Glow) => {
  const rig = new Rig();
  const { paint, face } = crewPaint(glow);
  const body = rig.bone(rig.root, 0, 0.12, 0);
  const head = rig.bone(body, 0, 0.6, 0);
  const outline = smoothPoints(BELLY, 40);
  const soft: Share = (_x, y) => [body, head, MathUtils.smoothstep(y, 0.5, 0.98)];
  const deep = 0.93;
  rig.soft([[new LatheGeometry(outline, 40), QUILL.body, TOY, { size: [1, 1, deep] }]], soft);

  /** The skin of the belly at this height and angle, a little above it. */
  const skin = (angle: number, y: number, over: number) => {
    let r = 0.3;
    for (let i = 1; i < outline.length; i++) if (outline[i - 1].y <= y && outline[i].y >= y) { const a = outline[i - 1], b = outline[i]; r = MathUtils.mapLinear(y, a.y, b.y || a.y + 1, a.x, b.x); }
    return new Vector3(Math.sin(angle) * (r + over), y, Math.cos(angle) * (r + over) * deep);
  };
  /** An ink stain that lies on the belly like a sticker. */
  const blot = (angle: number, y: number, size: number, seed: number) => {
    const around = 40, spots: number[] = [], faces: number[] = [];
    const push = (dx: number, dy: number, over: number) => { const at = skin(angle + dx / 0.47, y + dy, over); spots.push(at.x, at.y, at.z); };
    push(0, 0, 0.012);
    for (let ring = 1; ring <= 3; ring++) for (let i = 0; i < around; i++) {
      const turn = (i / around) * Math.PI * 2;
      const wobble = 1 + 0.16 * Math.sin(turn * 2 + seed) + 0.17 * Math.sin(turn * 3 + seed * 2.3) + 0.1 * Math.sin(turn * 5 + seed * 5);
      const r = (ring / 3) * size * wobble * (ring === 3 ? 1.03 : 1);
      push(Math.cos(turn) * r, Math.sin(turn) * r, [0, 0.011, 0.009, 0.001][ring]);
    }
    for (let i = 0; i < around; i++) {
      const next = (i + 1) % around;
      faces.push(0, 1 + i, 1 + next);
      for (let ring = 0; ring < 2; ring++) { const a = 1 + ring * around, b = a + around; faces.push(a + i, b + i, b + next, a + i, b + next, a + next); }
    }
    const shape = new BufferGeometry();
    shape.setAttribute('position', new BufferAttribute(new Float32Array(spots), 3));
    shape.setIndex(faces);
    shape.computeVertexNormals();
    return shape;
  };
  const stains: [number, number, number, number][] = [[0.62, 0.36, 0.075, 1], [0.83, 0.47, 0.03, 4], [0.5, 0.235, 0.024, 2], [-0.98, 0.6, 0.05, 3], [-1.12, 0.49, 0.02, 6], [2.5, 0.8, 0.09, 5]];
  rig.soft(stains.map(([angle, y, size, seed]): Piece => [blot(angle, y, size, seed), QUILL.ink, INK]), soft);

  // The slot in the belly: papers go in here.
  const slotAt = skin(0, 0.52, 0);
  rig.fix(body, [
    [wrap(pillow(0.4, 0.15, 0.05, 0.4, 0.4), 0.5), QUILL.pale, TOY, { at: [0, 0.52 - 0.12, slotAt.z - 0.006] }],
    [wrap(pillow(0.31, 0.05, 0.05, 0.5, 0.4), 0.5), '#0a1428', MATT, { at: [0, 0.52 - 0.12, slotAt.z + 0.004] }],
    ...[-1, 1].map((side): Piece => [ball(0.014, 10, 6), QUILL.deep, STEEL, { at: [side * 0.176, 0.4, slotAt.z - 0.012], size: [1, 1, 0.6] }]),
    // A seam runs around the hips.
    [new TorusGeometry(0.493, 0.012, 8, 48), QUILL.deep, MATT, { turn: [HALF, 0, 0], size: [1, 1, deep], at: [0, 0.2, 0] }],
  ]);

  // The picture tube, tipped up a little so it looks at people.
  const tube = rig.bone(head, 0, 0.345, 0.375);
  const tip = -0.09;
  rig.fix(tube, [
    [wrap(pillow(0.78, 0.6, 0.15, 0.52, 0.42, 48, 18), 0.62), QUILL.pale, TOY, { turn: [tip, 0, 0], at: [0, 0, 0] }],
    [measured(wrap(pillow(0.665, 0.48, 0.07, 0.55, 0.62, 44, 18), 0.62), 0.24), '#050b1c', [0.1, 0, SCREEN], { turn: [tip, 0, 0], at: [0, 0.003, 0.058] }],
    [ball(0.013, 10, 8), '#2fff9f', lit(STANDBY), { at: [0.275, -0.257, 0.018] }],
  ]);

  // Ear knobs, like an old television.
  for (const side of [-1, 1]) rig.fix(head, [
    [new CylinderGeometry(0.085, 0.1, 0.07, 22), QUILL.deep, TOY, { turn: [0, 0, side * -HALF], at: [side * 0.445, 0.35, -0.03] }],
    [new CylinderGeometry(0.045, 0.055, 0.05, 16), QUILL.pale, TOY, { turn: [0, 0, side * -HALF], at: [side * 0.49, 0.35, -0.03] }],
  ]);

  // The feather it was named after. It feels everything first.
  const plume: Bone[] = [];
  for (let i = 0; i < 6; i++) plume.push(i ? rig.bone(plume[i - 1], 0, 0.1, 0) : rig.bone(head, 0.13, 0.665, -0.16));
  const root = new Vector3(0.13, 0.12 + 0.6 + 0.665, -0.16);
  rig.soft([[feather(0.62).translate(root.x, root.y - 0.05, root.z), '#ffffff', MATT]], (_x, y) => {
    const at = MathUtils.clamp((y - root.y) / 0.1, 0, 5), low = Math.min(4, Math.floor(at));
    return [plume[low], plume[low + 1], at - low];
  });

  const arm = (side: number) => rig.hose(body, [side * 0.44, 0.7, 0.05], 8, 0.08, (part) => 0.047 + 0.012 * part, QUILL.rubber, RUBBER);
  const armA = arm(-1), armB = arm(1);
  const handA = rig.bone(body, -0.6, 0.3, 0.2), handB = rig.bone(body, 0.6, 0.3, 0.2);
  rig.fix(handA, [...mitten(0.19, 1, QUILL.pale), [ball(0.045, 12, 8), QUILL.ink, INK, { at: [-0.03, -0.075, 0.052], size: [1.1, 0.8, 0.6] }]]);
  rig.fix(handB, [...mitten(0.19, -1, QUILL.pale), [ball(0.03, 12, 8), QUILL.ink, INK, { at: [0.045, 0.04, 0.062], size: [1, 1.2, 0.5] }]]);

  const pencil = rig.bone(handA, 0, 0, 0.045);
  rig.fix(pencil, bigPencil(1.2, 0.078));
  const pad = rig.bone(handB, 0, 0.05, 0.03);
  rig.fix(pad, [
    [thin(0.42, 0.52, 0.035), QUILL.rubber, MATT, { at: [-0.1, 0.1, 0] }],
    [thin(0.37, 0.45, 0.03), QUILL.cream, PAPER, { at: [-0.1, 0.085, 0.012] }],
    [box(0.17, 0.06, 0.05, 0.02), '#c9a25c', STEEL, { at: [-0.1, 0.345, 0.012] }],
    ...[0, 1, 2, 3, 4].map((i): Piece => [thin(i === 4 ? 0.13 : i % 2 ? 0.22 : 0.28, 0.018, 0.004), QUILL.ink, MATT, { at: [i === 4 ? -0.175 : i % 2 ? -0.13 : -0.1, 0.235 - i * 0.07, 0.028] }]),
  ]);

  const foot = (side: number) => {
    const bone = rig.bone(rig.root, side * 0.2, 0, 0.05);
    rig.fix(bone, [
      [pillow(0.27, 0.36, 0.2, 0.75, 0.62, 26, 12), QUILL.rubber, RUBBER, { turn: [-HALF, 0, 0], at: [0, 0.075, 0.04] }],
      [pillow(0.285, 0.375, 0.05, 0.75, 0.5, 26, 8), QUILL.pale, RUBBER, { turn: [-HALF, 0, 0], at: [0, 0.022, 0.04] }],
    ]);
    // The leg is a sleeve: its top belongs to the body, its end to the foot.
    rig.soft([[new CylinderGeometry(0.1, 0.085, 0.14, 14, 3, true), QUILL.rubber, RUBBER, { at: [side * 0.2, 0.13, 0.02] }]], (_x, y) => [bone, body, MathUtils.smoothstep(y, 0.08, 0.17)]);
    return bone;
  };
  const footA = foot(-1), footB = foot(1);
  const drop = rig.bone(head, 0.4, 0.66, 0.2);
  rig.fix(drop, sweat());

  const mesh = rig.finish(paint, [[-0.44, 0.8, 0.06, 0.1], [0.44, 0.8, 0.06, 0.1], [0, 0.3, 0, 0.3]]);
  return { mesh, face, root: rig.root, body, head, tube, plume, armA, armB, handA, handB, pencil, pad, footA, footB, drop };
};

/** A quill feather: a pale spine, two soft vanes with small nicks, dipped in ink at the tip. */
const feather = (long: number) => {
  const rows = 46, across = 10, spots: number[] = [], colors: number[] = [], faces: number[] = [];
  const pale = new Color('#ffffff'), blue = new Color('#86acff'), ink = new Color(QUILL.ink), now = new Color();
  for (let j = 0; j <= rows; j++) {
    const t = j / rows, y = t * long, up = clamp01((t - 0.06) / 0.94);
    const vane = 0.135 * Math.sin(Math.PI * up ** 0.72) ** 0.8;
    const nick = (at: number) => 1 - 0.42 * Math.max(0, 1 - Math.abs(t - at) * 26);
    const left = 0.012 + vane * nick(0.36) * nick(0.63), right = 0.012 + vane * 0.78 * nick(0.27) * nick(0.5);
    const lean = 0.1 * Math.sin(t * 2.3) - 0.05 * t, spine = 0.017 * (1 - t) + 0.005, fall = vane * 0.75;
    const barb = j % 2 ? 1 : 0.86;
    // Around the outline: in front from left to right, then behind back to the left.
    const ring: [number, number, number, number][] = [
      [-left, -fall, -0.03, barb * 0.94], [-left * 0.5, -fall * 0.42, -0.004, barb], [-spine * 1.1, 0, 0.006, 0.92], [0, 0, spine + 0.006, 1.2], [spine * 1.1, 0, 0.006, 0.92],
      [right * 0.5, -fall * 0.42, -0.004, barb], [right, -fall, -0.03, barb * 0.94], [right * 0.5, -fall * 0.42, -0.016, 0.8], [0, 0, -0.012, 0.8], [-left * 0.5, -fall * 0.42, -0.016, 0.8],
    ];
    ring.forEach(([x, down, z, tone], k) => {
      spots.push(lean + x, y + down, z);
      const at = t + down / long;
      now.copy(pale).lerp(blue, MathUtils.smoothstep(at, 0.12, 0.55)).lerp(ink, MathUtils.smoothstep(at, 0.66, 0.71));
      if (k === 3) now.lerp(pale, at > 0.68 ? 0 : 0.6);
      colors.push(now.r * tone, now.g * tone, now.b * tone);
    });
    if (j) for (let k = 0; k < across; k++) { const a = (j - 1) * across + k, b = (j - 1) * across + ((k + 1) % across); faces.push(a, b, b + across, a, b + across, a + across); }
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(new Float32Array(spots), 3));
  shape.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  shape.setIndex(faces);
  shape.computeVertexNormals();
  return shape;
};
const clamp01 = (value: number) => MathUtils.clamp(value, 0, 1);

/** Held in the middle, its point up. */
const bigPencil = (long: number, r: number): Piece[] => {
  const wood = 0.2, shaft = long - wood - 0.15, low = -long / 2 + 0.15;
  const six = (top: number, bottom: number, high: number) => flat(new CylinderGeometry(top, bottom, high, 6));
  return [
    [six(r, r, shaft), QUILL.cream, TOY, { at: [0, low + shaft / 2, 0] }],
    [six(r * 1.012, r * 1.012, 0.05), QUILL.body, TOY, { at: [0, low + shaft - 0.12, 0] }],
    [six(r * 1.012, r * 1.012, 0.025), QUILL.body, TOY, { at: [0, low + shaft - 0.19, 0] }],
    [new CylinderGeometry(r * 0.34, r * 0.985, wood * 0.66, 12), '#e9b277', MATT, { at: [0, low + shaft + wood * 0.33, 0] }],
    [new ConeGeometry(r * 0.35, wood * 0.36, 12), QUILL.ink, INK, { at: [0, low + shaft + wood * 0.83, 0] }],
    [new CylinderGeometry(r * 1.06, r * 1.06, 0.07, 18), '#b9c4cf', STEEL, { at: [0, low - 0.03, 0] }],
    [new TorusGeometry(r * 1.06, 0.008, 6, 18), '#8f9cab', STEEL, { turn: [HALF, 0, 0], at: [0, low - 0.03, 0] }],
    [lathe([[0, -0.085], [r * 0.6, -0.08], [r * 0.93, -0.055], [r * 0.98, 0]], 18), '#ff9aa8', MATT, { at: [0, low - 0.06, 0] }],
  ];
};

const sweat = (): Piece[] => [[lathe([[0, -0.05], [0.028, -0.043], [0.042, -0.018], [0.036, 0.01], [0.018, 0.045], [0, 0.085]], 14), '#a9e4ff', [0.05, 0, 0.55]]];

// ---------------------------------------------------------------- Ledger

const LEDGER = { body: '#ff7f50', deep: '#c2472a', plate: '#ffe2c4', ink: '#12222b', steel: '#aebcc4', brass: '#e2b25e', paper: '#fff8e6' };
export const TILL_BONES = 11;

/** Tall, straight, buttoned up. Everything has an edge. */
export const makeLedger = (glow: Glow) => {
  const rig = new Rig();
  const { paint, face } = crewPaint(glow);
  const body = rig.bone(rig.root, 0, 0.47, 0);

  // Seen from the side: a desk with keys that leans towards you.
  const side = new Shape();
  const edge: [number, number][] = [[-0.19, 0], [0.21, 0], [0.235, 0.12], [0.225, 0.2], [0.115, 0.5], [-0.19, 0.5]];
  side.moveTo(edge[0][0], edge[0][1]);
  edge.slice(1).forEach(([z, y]) => side.lineTo(z, y));
  const chest = new ExtrudeGeometry(side, { depth: 0.43, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.045, bevelSegments: 4 }), smoothChest = toCreasedNormals(chest, 0.7);
  const slope = Math.atan2(0.11, 0.3);
  const keyAt = (row: number, column: number): [number, number, number] => {
    const up = 0.255 + row * 0.082;
    return [(column - 1) * 0.125, up, 0.225 - ((up - 0.2) / 0.3) * 0.11 + 0.035];
  };
  rig.fix(body, [
    [smoothChest, LEDGER.body, TOY, { turn: [0, -HALF, 0], at: [0.215, 0, 0] }],
    [box(0.545, 0.07, 0.49, 0.03), LEDGER.ink, RUBBER, { at: [0, -0.005, 0.012] }],
    [box(0.4, 0.3, 0.02, 0.01), LEDGER.ink, MATT, { turn: [-slope, 0, 0], at: [0, 0.345, 0.208] }],
    // The little window that counts.
    [box(0.36, 0.1, 0.03, 0.02), LEDGER.plate, TOY, { at: [0, 0.1, 0.262], turn: [0.09, 0, 0] }],
    [box(0.29, 0.062, 0.03, 0.01), '#0b1519', INK, { at: [0, 0.1, 0.268], turn: [0.09, 0, 0] }],
    ...[-1, 0, 1].flatMap((i): Piece[] => [
      [thin(0.05, 0.05, 0.02), '#ffd9a0', lit(0.5), { at: [i * 0.085, 0.1, 0.276], turn: [0.09, 0, 0] }],
      [thin(i ? 0.024 : 0.03, 0.03, 0.02), '#0b1519', MATT, { at: [i * 0.085, 0.1, 0.2785], turn: [0.09, 0, 0] }],
    ]),
    // Rails down the sides, like the edges of a waistcoat.
    ...[-1, 1].map((s): Piece => [box(0.03, 0.44, 0.38, 0.014), LEDGER.deep, TOY, { at: [s * 0.262, 0.25, -0.01] }]),
    [ball(0.012, 10, 8), '#2fff9f', lit(STANDBY), { at: [0.225, 0.1, 0.262] }],
    [new CylinderGeometry(0.075, 0.09, 0.06, 20), LEDGER.ink, RUBBER, { at: [0, 0.55, -0.03] }],
  ]);
  const keys = [0, 1, 2].map((column) => {
    const bone = rig.bone(body);
    rig.fix(bone, [0, 1, 2].flatMap((row): Piece[] => {
      const at = keyAt(row, column), special = row === 0 && column === 2;
      return [
        [new CylinderGeometry(0.043, 0.047, 0.05, 16), LEDGER.brass, STEEL, { turn: [HALF - slope, 0, 0], at }],
        [new CylinderGeometry(0.035, 0.037, 0.02, 16), special ? LEDGER.body : LEDGER.paper, TOY, { turn: [HALF - slope, 0, 0], at: [at[0], at[1] + 0.028 * Math.sin(slope), at[2] + 0.028 * Math.cos(slope)] }],
      ];
    }));
    return bone;
  });

  // The crank: pull it and it adds up.
  const crank = rig.bone(body, 0.3, 0.27, -0.03);
  rig.fix(crank, [
    [new CylinderGeometry(0.07, 0.07, 0.05, 22), LEDGER.brass, STEEL, { turn: [0, 0, HALF], at: [0, 0, 0] }],
    [box(0.026, 0.27, 0.05, 0.012), LEDGER.steel, STEEL, { at: [0.035, 0.1, 0] }],
    [new CylinderGeometry(0.012, 0.012, 0.1, 10), LEDGER.steel, STEEL, { turn: [0, 0, HALF], at: [0.075, 0.215, 0] }],
    [pillow(0.12, 0.085, 0.085, 0.8, 0.8, 18, 10), LEDGER.ink, TOY, { at: [0.13, 0.215, 0] }],
  ]);

  const neck = rig.hose(body, [0, 0.62, -0.03], 3, 0.05, () => 0.045, LEDGER.steel, STEEL, 12);
  const head = rig.bone(body, 0, 0.6, -0.02);
  rig.fix(head, [
    [pillow(0.61, 0.54, 0.43, 0.32, 0.36, 48, 20), LEDGER.body, TOY, { at: [0, 0.27, 0] }],
    // A cap of dark tin along the back edge, and the plate for the face.
    [box(0.44, 0.045, 0.3, 0.02), LEDGER.deep, TOY, { at: [0, 0.535, -0.02] }],
    [pillow(0.53, 0.45, 0.06, 0.36, 0.4, 40, 10), LEDGER.plate, TOY, { at: [0, 0.265, 0.198] }],
    // The mouth: a slot with teeth to tear paper.
    [box(0.33, 0.085, 0.05, 0.02), LEDGER.steel, STEEL, { at: [0, 0.112, 0.216] }],
    [box(0.285, 0.036, 0.05, 0.008), '#0b1216', MATT, { at: [0, 0.1, 0.222] }],
    ...Array.from({ length: 9 }, (_, i): Piece => [new ConeGeometry(0.0155, 0.022, 4), '#dfe8ec', STEEL, { turn: [Math.PI, 0, 0], at: [-0.124 + i * 0.031, 0.118, 0.243] }]),
    // A nose, so the spectacles have something to slide down.
    [pillow(0.075, 0.07, 0.09, 0.9, 0.9, 16, 10), LEDGER.body, TOY, { at: [0, 0.232, 0.245] }],
    ...[-1, 1].flatMap((s): Piece[] => [
      [measured(new SphereGeometry(0.118, 28, 10, 0, Math.PI * 2, 0, HALF).rotateX(HALF), 0.118), '#ffffff', [0.1, 0, s < 0 ? DIAL_A : DIAL_B], { size: [1, 1, 0.55], at: [s * 0.137, 0.332, 0.212] }],
      [box(0.03, 0.16, 0.16, 0.014), LEDGER.deep, TOY, { at: [s * 0.2, 0.6, -0.05] }],
      [new CylinderGeometry(0.05, 0.05, 0.03, 16), LEDGER.brass, STEEL, { turn: [0, 0, HALF], at: [s * 0.222, 0.635, -0.05] }],
    ]),
  ]);
  const jaw = rig.bone(head, 0, 0.068, 0.216);
  rig.fix(jaw, [[box(0.33, 0.045, 0.06, 0.018), LEDGER.steel, STEEL], [box(0.27, 0.02, 0.062, 0.008), '#8b9aa3', STEEL, { at: [0, 0, 0.002] }]]);

  const specs = rig.bone(head, 0, 0.332, 0.262);
  rig.fix(specs, [
    ...[-1, 1].flatMap((s): Piece[] => [
      [new TorusGeometry(0.128, 0.0185, 10, 36), LEDGER.ink, INK, { at: [s * 0.139, 0, 0] }],
      [new CylinderGeometry(0.012, 0.012, 0.2, 8), LEDGER.ink, INK, { turn: [HALF, 0, 0], at: [s * 0.276, 0.016, -0.1] }],
    ]),
    [new TorusGeometry(0.03, 0.013, 8, 14, Math.PI), LEDGER.ink, INK, { at: [0, 0.006, 0] }],
  ]);
  const brow = (s: number) => {
    const bone = rig.bone(head, s * 0.142, 0.495, 0.244);
    rig.fix(bone, [[pillow(0.215, 0.06, 0.06, 0.6, 0.8, 22, 8), LEDGER.ink, MATT, { turn: [0, 0, s * -0.03] }]]);
    return bone;
  };
  const browA = brow(-1), browB = brow(1);

  const roll = rig.bone(head, 0, 0.645, -0.05);
  rig.fix(roll, [
    [new CylinderGeometry(0.115, 0.115, 0.35, 28), LEDGER.paper, PAPER, { turn: [0, 0, HALF] }],
    ...[-1, 1].flatMap((s): Piece[] => [
      [new TorusGeometry(0.07, 0.006, 5, 22), '#d9cfb8', PAPER, { turn: [0, HALF, 0], at: [s * 0.176, 0, 0] }],
      [thin(0.005, 0.03, 0.06), LEDGER.deep, MATT, { at: [s * 0.177, 0.07, 0] }],
    ]),
    ...[0, 2.1, 4.2].map((turn): Piece => [thin(0.351, 0.006, 0.024), '#c9bfa6', PAPER, { turn: [turn, 0, 0], at: [0, Math.cos(turn) * 0.1135, Math.sin(turn) * 0.1135] }]),
  ]);
  // From the roll into the head.
  rig.fix(head, [[thin(0.3, 0.2, 0.006), LEDGER.paper, PAPER, { turn: [0.1, 0, 0], at: [0, 0.6, 0.07] }]]);

  // The paper tongue. Its bones follow a real falling strip.
  const till = Array.from({ length: TILL_BONES }, (_, i) => rig.bone(rig.root, 0, 1.17 - i * 0.05, 0.3));
  const strip = (wide: number, high: number, over: number, x = 0, y = 0) => thin(wide, high, over).translate(x, 1.17 - y, 0.3);
  const onTill: Share = (_x, y) => { const at = MathUtils.clamp((1.17 - y) / 0.05, 0, TILL_BONES - 1), low = Math.min(TILL_BONES - 2, Math.floor(at)); return [till[low], till[low + 1], at - low]; };
  const rows = (TILL_BONES - 1) * 2;
  rig.soft(Array.from({ length: rows }, (_, i): Piece => [strip(0.215, 0.0252, 0.005, 0, 0.0125 + i * 0.025), LEDGER.paper, [0.95, 0, 0.12]]), onTill);
  rig.soft(Array.from({ length: rows - 3 }, (_, i): Piece[] => i % 5 === 4
    ? [[strip(0.17, 0.004, 0.0075, 0, 0.02 + i * 0.025), LEDGER.ink, MATT]]
    : [[strip([0.09, 0.07, 0.1, 0.06, 0][i % 5], 0.009, 0.0075, -0.085 + [0.09, 0.07, 0.1, 0.06, 0][i % 5] / 2, 0.02 + i * 0.025), '#5b6b72', MATT], [strip(0.035, 0.009, 0.0075, 0.067, 0.02 + i * 0.025), i % 5 === 3 ? LEDGER.deep : LEDGER.ink, MATT]]).flat(), onTill);

  const arm = (s: number) => {
    const upper = rig.bone(body, s * 0.3, 0.43, -0.02), lower = rig.bone(body, s * 0.3, 0.13, -0.02), hand = rig.bone(body, s * 0.36, -0.1, 0.05);
    rig.fix(upper, [
      [ball(0.05, 16, 12), LEDGER.brass, STEEL],
      [new CylinderGeometry(0.02, 0.02, 0.3, 10), LEDGER.ink, INK, { at: [0, -0.15, 0] }],
    ]);
    rig.fix(lower, [
      [ball(0.036, 14, 10), LEDGER.brass, STEEL],
      [new CylinderGeometry(0.018, 0.018, 0.27, 10), LEDGER.ink, INK, { at: [0, -0.14, 0] }],
      [new CylinderGeometry(0.04, 0.052, 0.07, 16), LEDGER.body, TOY, { at: [0, -0.235, 0] }],
      [new TorusGeometry(0.051, 0.008, 6, 18), LEDGER.plate, TOY, { turn: [HALF, 0, 0], at: [0, -0.268, 0] }],
    ]);
    // White gloves, like a waiter. The pointing finger only comes out when it is needed.
    rig.fix(hand, [
      ...mitten(0.115, -s, LEDGER.paper),
      ...[-1, 1].map((f): Piece => [thin(0.005, 0.05, 0.01), '#cfc6b2', MATT, { at: [f * 0.018, 0.026, 0.043] }]),
    ]);
    const finger = rig.bone(hand, s * -0.018, 0.045, 0.012);
    rig.fix(finger, [[new CapsuleGeometry(0.021, 0.1, 5, 10), LEDGER.paper, MATT, { at: [0, 0.055, 0] }]]);
    return { upper, lower, hand, finger };
  };
  const armA = arm(-1), armB = arm(1);

  const leg = (s: number) => rig.hose(rig.root, [s * 0.13, 0.5, 0], 7, 0.07, () => 0.026, LEDGER.ink, INK);
  const legA = leg(-1), legB = leg(1);
  const foot = (s: number) => {
    const bone = rig.bone(rig.root, s * 0.13, 0, 0.02);
    rig.fix(bone, [
      [pillow(0.155, 0.3, 0.14, 0.7, 0.7, 24, 12), LEDGER.ink, INK, { turn: [-HALF, 0, 0], at: [0, 0.05, 0.045] }],
      [pillow(0.165, 0.31, 0.032, 0.7, 0.5, 24, 6), LEDGER.deep, RUBBER, { turn: [-HALF, 0, 0], at: [0, 0.012, 0.045] }],
      [new CylinderGeometry(0.036, 0.045, 0.06, 14), LEDGER.plate, MATT, { at: [0, 0.125, -0.02] }],
    ]);
    return bone;
  };
  const footA = foot(-1), footB = foot(1);
  const drop = rig.bone(head, 0.27, 0.5, 0.19);
  rig.fix(drop, sweat());

  const mesh = rig.finish(paint, [[0, 1.3, 0, 0.24], [0, 0.72, 0, 0.2]]);
  return { mesh, face, root: rig.root, body, keys, crank, neck, head, jaw, specs, browA, browB, roll, till, armA, armB, legA, legB, footA, footB, drop };
};

// ---------------------------------------------------------------- Scout

const SCOUT = { body: '#4fe0b8', deep: '#1a9478', cream: '#fff1d6', rubber: '#16303a', steel: '#a9bcc4', blade: '#d9fff2' };

/** One big eye that flies. The two fans are its ears. */
export const makeScout = (glow: Glow) => {
  const rig = new Rig();
  const { paint, face } = crewPaint(glow);
  const body = rig.bone(rig.root, 0, 1.5, 0);
  rig.fix(body, [
    [new SphereGeometry(0.262, 36, 24), SCOUT.body, TOY, { size: [1.03, 0.96, 1], at: [0, 0, -0.02] }],
    [new SphereGeometry(0.266, 36, 10, 0, Math.PI * 2, 2.05, Math.PI - 2.05), SCOUT.cream, TOY, { size: [1.03, 0.96, 1], at: [0, 0, -0.02] }],
    [new TorusGeometry(0.241, 0.009, 8, 40), SCOUT.deep, MATT, { turn: [HALF, 0, 0], size: [1.03, 1, 1], at: [0, -0.119, -0.02] }],
    // The barrel around the eye.
    [lathe([[0.2, -0.16], [0.24, -0.15], [0.256, -0.12], [0.258, 0.02], [0.25, 0.045], [0.232, 0.055], [0.214, 0.05], [0.203, 0.035], [0.199, -0.02], [0.199, -0.12]], 44), SCOUT.cream, TOY, { turn: [HALF, 0, 0], at: [0, 0, 0.215] }],
    // Flash and button on top.
    [box(0.17, 0.05, 0.12, 0.02), SCOUT.rubber, RUBBER, { at: [0, 0.248, 0.0] }],
    [box(0.19, 0.095, 0.11, 0.03), SCOUT.cream, TOY, { at: [0, 0.305, 0.005] }],
    [box(0.145, 0.06, 0.02, 0.01), '#cfd8d4', lit(FLASH), { at: [0, 0.306, 0.056] }],
    [new CylinderGeometry(0.03, 0.034, 0.03, 16), SCOUT.steel, STEEL, { at: [0.135, 0.232, -0.02], turn: [0, 0, -0.5] }],
    [ball(0.012, 10, 8), '#2fff9f', lit(STANDBY), { at: [-0.175, 0.178, 0.09] }],
    // A door for the battery on its back.
    [box(0.2, 0.17, 0.04, 0.03), SCOUT.deep, TOY, { at: [0, 0.03, -0.27] }],
  ]);
  const ring = rig.bone(body, 0, 0, 0.13);
  rig.fix(ring, [
    [new CylinderGeometry(0.262, 0.262, 0.06, 40, 1, true), SCOUT.rubber, RUBBER, { turn: [HALF, 0, 0] }],
    ...Array.from({ length: 22 }, (_, i): Piece => { const turn = (i / 22) * Math.PI * 2; return [thin(0.03, 0.022, 0.056), i ? SCOUT.rubber : SCOUT.cream, RUBBER, { turn: [0, 0, turn - HALF], at: [Math.cos(turn) * 0.26, Math.sin(turn) * 0.26, 0] }]; }),
  ]);

  // The eye is a real ball between two real lids.
  const eye = rig.bone(body, 0, 0, 0.09);
  rig.fix(eye, [[lensBall(0.187), '#0a2024', [0.06, 0, LENS]]]);
  const lid = (up: boolean) => {
    const bone = rig.bone(body, 0, 0, 0.09);
    rig.fix(bone, [
      [new SphereGeometry(0.196, 36, 12, 0, Math.PI * 2, up ? 0 : HALF, HALF), SCOUT.body, TOY],
      [new TorusGeometry(0.192, 0.0085, 8, 44), SCOUT.deep, MATT, { turn: [HALF, 0, 0] }],
    ]);
    return bone;
  };
  const lidUp = lid(true), lidDown = lid(false);

  const ear = (s: number) => {
    const bone = rig.bone(body, s * 0.225, 0.075, -0.03);
    const at: [number, number, number] = [s * 0.225, 0, 0];
    rig.fix(bone, [
      [ball(0.045, 16, 12), SCOUT.rubber, RUBBER],
      [new CapsuleGeometry(0.02, 0.09, 5, 10), SCOUT.steel, STEEL, { turn: [0, 0, HALF], at: [s * 0.05, 0, 0] }],
      [lathe([[0.137, -0.045], [0.146, -0.052], [0.162, -0.045], [0.172, -0.015], [0.17, 0.02], [0.158, 0.048], [0.146, 0.052], [0.138, 0.04], [0.135, 0], [0.137, -0.045]], 36), SCOUT.body, TOY, { at }],
      [new TorusGeometry(0.149, 0.011, 8, 36), SCOUT.cream, TOY, { turn: [HALF, 0, 0], at: [at[0], 0.049, 0] }],
      ...[0, 1, 2].map((i): Piece => [thin(0.27, 0.012, 0.014), SCOUT.rubber, MATT, { turn: [0, (i * Math.PI) / 3, 0], at: [at[0], -0.03, 0] }]),
    ]);
    const fan = rig.bone(bone, ...at);
    rig.fix(fan, [
      [ball(0.03, 14, 10), SCOUT.cream, TOY, { size: [1, 0.9, 1], at: [0, 0.01, 0] }],
      ...[0, 1, 2].map((i): Piece => [bladeShape(0.128), i ? SCOUT.blade : '#8fe9cd', TOY, { turn: [0, (i * Math.PI * 2) / 3, 0] }]),
    ]);
    return { bone, fan };
  };
  const earA = ear(-1), earB = ear(1);

  const wire = rig.hose(body, [0.09, 0.2, -0.14], 5, -0.045, () => 0.007, SCOUT.rubber, RUBBER, 6);
  rig.fix(wire[4], [[ball(0.026, 14, 10), '#ff8a5c', lit(0.35)]]);

  const arm = (s: number) => {
    const bones = rig.hose(rig.root, [s * 0.12, 1.29, 0.04], 6, 0.076, () => 0.019, SCOUT.rubber, RUBBER, 8);
    const hand = rig.bone(rig.root, s * 0.12, 0.9, 0.04);
    rig.fix(hand, [
      [ball(0.046, 16, 12), SCOUT.cream, TOY],
      [new TorusGeometry(0.042, 0.009, 6, 18), SCOUT.body, TOY, { turn: [HALF, 0, 0], at: [0, 0.018, 0] }],
      // A soft pincer: two round fingers that nearly touch.
      ...[-1, 1].map((f): Piece => [new TorusGeometry(0.046, 0.016, 8, 14, 2.6), SCOUT.body, TOY, { turn: [0, 0, f > 0 ? -HALF - 0.15 : HALF - 2.6 + 0.15], at: [f * 0.012, -0.078, 0] }]),
    ]);
    return { bones, hand };
  };
  const armA = arm(-1), armB = arm(1);

  const sheet = [0, 1, 2, 3].map((i) => rig.bone(rig.root, 0, 1.0 - i * 0.13, 0.06));
  const onSheet: Share = (_x, y) => { const at = MathUtils.clamp((1.0 - y) / 0.13, 0, 3), low = Math.min(2, Math.floor(at)); return [sheet[low], sheet[low + 1], at - low]; };
  const page = (wide: number, high: number, over: number, x: number, y: number) => thin(wide, high, over).translate(x, 1.0 - y, 0.06);
  rig.soft([
    ...Array.from({ length: 13 }, (_, i): Piece => [page(0.31, 0.0302, 0.006, 0, 0.015 + i * 0.03), '#fff6e0', [0.95, 0, 0.1]]),
    ...Array.from({ length: 6 }, (_, i): Piece => [page(i === 0 ? 0.13 : i % 2 ? 0.23 : 0.19, i === 0 ? 0.022 : 0.012, 0.009, i === 0 ? -0.05 : i % 2 ? 0 : -0.02, 0.05 + i * 0.045), i === 0 ? SCOUT.deep : '#46565c', MATT]),
    [page(0.07, 0.05, 0.009, 0.08, 0.34), '#e4503a', MATT],
  ], onSheet);

  const drop = rig.bone(body, 0.2, 0.2, 0.14);
  rig.fix(drop, sweat());
  const mesh = rig.finish(paint, [[0, 1.5, 0, 0.2]]);
  return { mesh, face, root: rig.root, body, ring, eye, lidUp, lidDown, earA, earB, wire, armA, armB, sheet, drop };
};

/** A glass ball that knows where its middle is, measured along its skin. */
const lensBall = (r: number) => {
  const shape = new SphereGeometry(r, 40, 26);
  shape.rotateX(HALF);
  const { position } = shape.attributes;
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), out = Math.hypot(x, y) || 1, along = Math.atan2(out, position.getZ(i)) / 1.02;
    uv[i * 2] = (x / out) * along;
    uv[i * 2 + 1] = (y / out) * along;
  }
  shape.setAttribute('uv', new BufferAttribute(uv, 2));
  return shape;
};

const bladeShape = (long: number) => {
  const leaf = new Shape();
  leaf.moveTo(0.015, -0.014);
  leaf.quadraticCurveTo(long * 0.6, -0.06, long, -0.03);
  leaf.quadraticCurveTo(long * 1.05, 0.02, long * 0.9, 0.034);
  leaf.quadraticCurveTo(long * 0.5, 0.034, 0.015, 0.014);
  const shape = new ExtrudeGeometry(leaf, { depth: 0.006, bevelEnabled: false, curveSegments: 5 });
  return shape.rotateX(-HALF + 0.32);
};

// ---------------------------------------------------------------- loose papers

interface Sheet { life: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; turn: number; spin: number; size: number }

/** Sheets that are thrown away and sail to the floor. */
export class Papers {
  readonly mesh: InstancedMesh;
  private all: Sheet[] = Array.from({ length: 10 }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, turn: 0, spin: 0, size: 1 }));
  private next = 0;
  private dummy = new Object3D();

  constructor() {
    const line = (wide: number, y: number, z: number) => thin(wide, 0.012, 0.004).translate((wide - 0.17) / 2, y, z);
    const pieces = [thin(0.22, 0.28, 0.005), ...[-0.004, 0.004].flatMap((z) => [line(0.17, 0.08, z), line(0.13, 0.04, z), line(0.16, 0, z), line(0.09, -0.04, z)])];
    pieces.forEach((piece, i) => {
      const paint = new Color(i ? '#33406e' : '#fff6e0');
      piece.setAttribute('color', new BufferAttribute(new Float32Array(Array.from({ length: piece.attributes.position.count }, () => paint.toArray()).flat()), 3));
    });
    this.mesh = new InstancedMesh(mergeGeometries(pieces, false)!, new MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: DoubleSide, emissive: '#fff6e0', emissiveIntensity: 0.06 }), this.all.length);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.raycast = () => undefined;
    this.mesh.visible = false;
  }

  toss(x: number, y: number, z: number, vx: number, vy: number, vz: number, size = 1) {
    const one = this.all[this.next];
    this.next = (this.next + 1) % this.all.length;
    Object.assign(one, { life: 0.0001, x, y, z, vx, vy, vz, turn: Math.random() * 6, spin: 3 + Math.random() * 5, size });
    this.mesh.visible = true;
  }

  update(dt: number) {
    if (!this.mesh.visible) return;
    let some = false;
    this.all.forEach((one, i) => {
      const { dummy } = this;
      dummy.scale.setScalar(0);
      if (one.life) {
        one.life += dt;
        const down = one.y < 0.03;
        if (!down) {
          // Paper falls like paper: it stops flying soon, then swings from side to side.
          const drag = Math.exp(-2.6 * dt);
          one.vx *= drag; one.vz *= drag;
          one.vy = Math.max(-0.85, one.vy - 4.5 * dt);
          const swing = one.vy < 0 ? Math.sin(one.life * 5 + i) : 0;
          one.x += (one.vx + swing * 0.5) * dt; one.y += one.vy * dt; one.z += (one.vz + swing * 0.15) * dt;
          one.turn += one.spin * dt * (one.vy < 0 ? 0.35 : 1);
          dummy.rotation.set(-1.2 + swing * 0.5 + one.turn * (one.vy < 0 ? 0.1 : 1), one.turn * 0.4, swing * 0.7);
        } else { one.y = 0.012 + i * 0.0015; dummy.rotation.set(-HALF, 0, one.turn * 0.4); }
        if (one.life > 5) one.life = 0;
        else { some = true; dummy.scale.setScalar(one.size * Math.min(1, one.life * 9, (5 - one.life) * 3)); }
      }
      dummy.position.set(one.x, one.y, one.z);
      dummy.updateMatrix();
      this.mesh.setMatrixAt(i, dummy.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.visible = some;
  }
}

/** A chunky star of size 1, for blows and joy. */
export const starShape = () => {
  const star = new Shape();
  for (let i = 0; i < 10; i++) { const turn = (i / 10) * Math.PI * 2 + HALF, r = i % 2 ? 0.48 : 1; star[i ? 'lineTo' : 'moveTo'](Math.cos(turn) * r, Math.sin(turn) * r); }
  return new ExtrudeGeometry(star, { depth: 0.3, bevelEnabled: false }).translate(0, 0, -0.15);
};

/** Something simple and unseen to touch instead of a whole robot. */
export const touchShape = (wide: number, high: number) => {
  const shape = new Mesh(new CylinderGeometry(wide, wide, high, 10), new MeshBasicMaterial());
  shape.visible = false;
  return shape;
};
