import { BoxGeometry, CanvasTexture, CatmullRomCurve3, CircleGeometry, Color, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, Shape, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector3, type BufferGeometry, type Object3D } from 'three';

import { join, type Assets } from '../assets';
import { box, build, moved, tint, turned, type Bit } from '../shapes';
import { CREAM, INK, LAMP, METAL, MINT, PAPER, STEEL, TEAL, TOMATO, type Paints } from './paint';
import { block, clamp, mix, pop, Spring, type Show } from './tools';

type Pen = CanvasRenderingContext2D;
const WIDE = 144, HIGH = 232;

/** Small pictures for the glass of a phone. No words: they have to work in every language. */
const parcel = (pen: Pen, x: number, y: number, size: number, color: string) => {
  pen.fillStyle = color;
  pen.fillRect(x - size / 2, y - size * 0.36, size, size * 0.8);
  pen.fillStyle = PAPER;
  pen.fillRect(x - size * 0.09, y - size * 0.36, size * 0.18, size * 0.8);
  pen.fillRect(x - size / 2, y - size * 0.04, size, size * 0.15);
  pen.strokeStyle = PAPER;
  pen.lineWidth = size * 0.09;
  for (const s of [-1, 1]) { pen.beginPath(); pen.ellipse(x + s * size * 0.14, y - size * 0.45, size * 0.14, size * 0.09, s * -0.5, 0, 7); pen.stroke(); }
};
const ring = (pen: Pen, x: number, y: number, r: number, part: number, color: string, line = 13) => {
  pen.lineCap = 'butt';
  pen.lineWidth = line;
  pen.strokeStyle = '#1b4352';
  pen.beginPath(); pen.arc(x, y, r, 0, Math.PI * 2); pen.stroke();
  pen.strokeStyle = color;
  pen.beginPath(); pen.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * part); pen.stroke();
};
const chairs = (pen: Pen, x: number, y: number, s: number, taken: string | null) => {
  pen.fillStyle = '#c98a55';
  pen.beginPath(); pen.ellipse(x + 18 * s, y + 6 * s, 30 * s, 10 * s, 0, 0, 7); pen.fill();
  pen.fillRect(x + 14 * s, y + 8 * s, 8 * s, 30 * s);
  pen.fillStyle = '#e8b27a';
  pen.fillRect(x - 40 * s, y - 24 * s, 7 * s, 62 * s);
  pen.fillRect(x - 40 * s, y + 10 * s, 30 * s, 8 * s);
  pen.fillRect(x - 17 * s, y + 10 * s, 7 * s, 28 * s);
  if (!taken) return;
  pen.fillStyle = taken;
  pen.beginPath(); pen.arc(x - 23 * s, y - 34 * s, 13 * s, 0, 7); pen.fill();
  pen.beginPath(); pen.roundRect(x - 33 * s, y - 19 * s, 21 * s, 30 * s, 8 * s); pen.fill();
};

/** What a phone shows. */
export type Glass =
  | { kind: 'ready' | 'yes' | 'no' | 'locked' | 'dead' | 'late' }
  | { kind: 'send' | 'wait'; color: string; part: number }
  | { kind: 'photo'; free: boolean }
  | { kind: 'day'; day: string; color: string; time: string };

/** A phone on a stand. It leans, jumps and shows what it knows. */
export class Phone {
  readonly group = new Group();
  private body = new Group();
  private lock = new Group();
  private bow = new Group();
  private pen: Pen;
  private picture: CanvasTexture;
  private now = '';
  private high = new Spring(1, 1, 380, 12);
  private lean = new Spring(0, 0, 260, 9);
  private flash: Mesh;
  glass: Glass = { kind: 'ready' };

  constructor(paints: Paints, private show: Show, case_: string, private size = 1, private tilt = 0.3) {
    const shell = new Mesh(build([
      [block(0.64, 1.1, 0.1, 0.06), case_, { at: [0, 0.55, 0] }],
      [block(0.56, 0.93, 0.02, 0.03), INK, { at: [0, 0.575, 0.045] }],
      [new CylinderGeometry(0.03, 0.03, 0.012, 14), STEEL, { at: [0, 0.055, 0.052], turn: [Math.PI / 2, 0, 0] }, METAL],
      [block(0.16, 0.016, 0.012, 0.004), STEEL, { at: [0, 1.062, 0.05] }, METAL],
    ]), paints.toy);
    const foot = new Mesh(build([
      [block(0.62, 0.09, 0.34, 0.03), TEAL, { at: [0, 0.045, -0.02] }],
      [block(0.62, 0.09, 0.05, 0.02), CREAM, { at: [0, 0.09, 0.13] }],
      [block(0.1, 0.62, 0.05, 0.02), STEEL, { at: [0, 0.34, -0.2], turn: [-0.12, 0, 0] }, METAL],
    ]), paints.toy);
    const canvas = document.createElement('canvas');
    canvas.width = WIDE;
    canvas.height = HIGH;
    this.pen = canvas.getContext('2d')!;
    this.picture = new CanvasTexture(canvas);
    this.picture.colorSpace = SRGBColorSpace;
    // Glass shines by itself, a little less than a lamp.
    const paint = new MeshBasicMaterial({ map: this.picture, color: new Color(0.95, 0.95, 0.95) });
    const glass = new Mesh(new PlaneGeometry(0.52, 0.84), paint);
    glass.position.set(0, 0.585, 0.0565);
    this.flash = new Mesh(new PlaneGeometry(0.56, 0.9), new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }));
    this.flash.position.set(0, 0.58, 0.06);
    this.lock.add(new Mesh(build([[block(0.3, 0.25, 0.1, 0.04), '#d9a24a', { at: [0, 0, 0] }, METAL], [new CylinderGeometry(0.035, 0.035, 0.03, 12), INK, { at: [0, 0.02, 0.045], turn: [Math.PI / 2, 0, 0] }], [block(0.026, 0.08, 0.03, 0.006), INK, { at: [0, -0.03, 0.046] }]]), paints.toy), this.bow);
    this.bow.add(new Mesh(build([[new TorusGeometry(0.085, 0.024, 7, 16, Math.PI), STEEL, { at: [0, 0.05, 0] }, METAL], [new CylinderGeometry(0.024, 0.024, 0.06, 7), STEEL, { at: [-0.085, 0.03, 0] }, METAL], [new CylinderGeometry(0.024, 0.024, 0.06, 7), STEEL, { at: [0.085, 0.03, 0] }, METAL]]), paints.toy));
    this.bow.position.y = 0.1;
    this.lock.position.set(0, 0.55, 0.13);
    this.lock.visible = false;
    this.body.add(shell, glass, this.flash, this.lock);
    this.body.position.set(0, 0.06, 0.08);
    this.group.add(this.body, foot);
    this.group.scale.setScalar(size);
    shell.castShadow = foot.castShadow = true;
    this.body.rotation.x = -tilt;
  }

  /** A spot on the glass, 0 to 1 from the left bottom, in the space of the board. */
  spot(x: number, y: number, out: Vector3, off = 0.12) {
    out.set((x - 0.5) * 0.56, 0.12 + y * 0.93, off).applyAxisAngle(X, -this.tilt).add(this.body.position);
    out.multiplyScalar(this.size).applyAxisAngle(Y, this.group.rotation.y).add(this.group.position);
    // It stands on a piece of the set, and that piece has its own place on the board.
    return this.group.parent ? out.add(this.group.parent.position) : out;
  }
  jump(hard = 1) { this.high.kick(9 * hard); this.lean.kick(3 * hard); }
  shake() { this.lean.kick(13); }
  photo() { const paint = this.flash.material as MeshBasicMaterial; this.show.run(this.flash, 0.42, (t) => { paint.opacity = (1 - t) ** 2; }); this.jump(0.6); }
  /** A padlock snaps shut in front of the glass. */
  snap() {
    this.lock.visible = true;
    this.show.run(this.lock, 0.95, (t) => {
      const a = clamp(t / 0.16), b = clamp((t - 0.78) / 0.22);
      this.lock.scale.setScalar(this.show.still ? 1 - b : pop(a) * (1 - b * b));
      this.bow.position.y = mix(0.18, 0.1, clamp((t - 0.13) / 0.07));
      this.lock.rotation.z = Math.sin(t * 40) * 0.14 * Math.exp(-t * 6);
    }, () => { this.lock.visible = false; });
    this.show.after(0.14, () => this.lean.kick(-9));
  }

  update(dt: number, time: number) {
    const tall = this.high.update(dt);
    this.body.scale.set(1 / Math.sqrt(Math.max(0.4, tall)), tall, 1);
    this.body.rotation.x = -this.tilt + this.lean.update(dt) * 0.12;
    this.body.rotation.z = Math.sin(time * 34) * clamp(Math.abs(this.lean.speed) * 0.006, 0, 0.05);
    this.draw(time);
  }

  private draw(time: number) {
    const { glass } = this;
    // A new picture only when something on it changed.
    const sign = glass.kind === 'send' || glass.kind === 'wait' ? `${glass.kind}${glass.color}${Math.round(glass.part * 50)}` : glass.kind === 'ready' ? `r${Math.floor(time * 2.5) % 4}` : JSON.stringify(glass);
    if (sign === this.now) return;
    this.now = sign;
    const { pen } = this;
    const x = WIDE / 2;
    pen.fillStyle = glass.kind === 'dead' ? '#05090c' : '#123e50';
    pen.fillRect(0, 0, WIDE, HIGH);
    if (glass.kind === 'ready') {
      const grow = [0, 3, 5, 3][Math.floor(time * 2.5) % 4];
      pen.fillStyle = '#1b5468';
      pen.fillRect(14, 14, WIDE - 28, 128);
      this.picturePlate(pen, x, 80);
      pen.fillStyle = '#ffc83d';
      pen.beginPath(); pen.roundRect(18 - grow, 164 - grow / 2, WIDE - 36 + grow * 2, 44 + grow, 10); pen.fill();
      pen.fillStyle = INK;
      pen.beginPath(); pen.moveTo(x - 12, 174); pen.lineTo(x + 16, 187); pen.lineTo(x - 12, 200); pen.fill();
    }
    if (glass.kind === 'send') {
      parcel(pen, x, HIGH - 60 - glass.part * 90, 60, glass.color);
      pen.fillStyle = PAPER;
      for (let i = 0; i < 3; i++) pen.fillRect(x - 28 + i * 24, 30 - (i % 2) * 6, 9, 26 + (i % 2) * 12);
    }
    if (glass.kind === 'wait') {
      ring(pen, x, 104, 52, glass.part, glass.part > 0.8 ? '#ff9f43' : PAPER);
      parcel(pen, x, 106, 44, glass.color);
      pen.fillStyle = PAPER;
      pen.textAlign = 'center';
      pen.font = "54px 'Dela Gothic One', sans-serif";
      pen.fillText('?', x, 216);
    }
    if (glass.kind === 'yes') { pen.fillStyle = MINT; pen.fillRect(0, 0, WIDE, HIGH); this.tick(pen, x, 116, 1.5); }
    if (glass.kind === 'no' || glass.kind === 'dead') { pen.strokeStyle = glass.kind === 'dead' ? '#35505a' : PAPER; pen.lineWidth = 18; pen.lineCap = 'round'; pen.beginPath(); pen.moveTo(x - 32, 84); pen.lineTo(x + 32, 148); pen.moveTo(x + 32, 84); pen.lineTo(x - 32, 148); pen.stroke(); }
    if (glass.kind === 'photo') {
      pen.fillStyle = PAPER;
      pen.fillRect(12, 14, WIDE - 24, 142);
      pen.fillStyle = glass.free ? '#a9d8c6' : '#93a7b0';
      pen.fillRect(20, 22, WIDE - 40, 108);
      chairs(pen, x + 2, 82, 1, glass.free ? null : INK);
      pen.fillStyle = glass.free ? MINT : INK;
      pen.beginPath(); pen.roundRect(18, 172, WIDE - 36, 44, 10); pen.fill();
      if (glass.free) this.tick(pen, x, 194, 0.55);
      else { pen.strokeStyle = PAPER; pen.lineWidth = 8; pen.lineCap = 'round'; pen.beginPath(); pen.moveTo(x - 11, 183); pen.lineTo(x + 11, 205); pen.moveTo(x + 11, 183); pen.lineTo(x - 11, 205); pen.stroke(); }
    }
    if (glass.kind === 'day') {
      pen.fillStyle = glass.color;
      pen.beginPath(); pen.roundRect(12, 34, WIDE - 24, 126, 12); pen.fill();
      pen.fillStyle = 'rgba(11,39,51,.2)';
      pen.fillRect(12, 46, WIDE - 24, 12);
      pen.fillStyle = INK;
      pen.textAlign = 'center';
      pen.font = "48px 'Dela Gothic One', sans-serif";
      pen.fillText(glass.day.toUpperCase(), x, 128, WIDE - 34);
      pen.fillStyle = '#ffe2a0';
      pen.font = "34px 'Dela Gothic One', sans-serif";
      pen.fillText(glass.time, x, 208, WIDE - 24);
    }
    this.picture.needsUpdate = true;
  }
  /** What the app is about, on its first page. A family may paint its own. */
  picturePlate = (pen: Pen, x: number, y: number) => parcel(pen, x, y, 66, '#ffc83d');
  private tick(pen: Pen, x: number, y: number, s: number) {
    pen.strokeStyle = PAPER;
    pen.lineWidth = 17 * s;
    pen.lineCap = pen.lineJoin = 'round';
    pen.beginPath(); pen.moveTo(x - 26 * s, y); pen.lineTo(x - 6 * s, y + 21 * s); pen.lineTo(x + 28 * s, y - 22 * s); pen.stroke();
  }
}
const X = new Vector3(1, 0, 0);

/** A clock with hands. They whirl when time jumps. */
export class Dial {
  readonly group = new Group();
  private big: Mesh;
  private small: Mesh;
  /** Hours, may be over 24. */
  hours = 0;
  private wobble = new Spring(0, 0, 300, 10);

  constructor(paints: Paints, private show: Show, r: number, rim: string, lamp: number = LAMP.base, metal = false) {
    const marks: Bit[] = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return [new BoxGeometry(r * (i % 3 ? 0.05 : 0.09), r * (i % 3 ? 0.13 : 0.2), 0.008), INK, { at: [Math.sin(a) * r * 0.76, Math.cos(a) * r * 0.76, 0.034], turn: [0, 0, -a] }]; });
    const face = new Mesh(build([
      [new CylinderGeometry(r * 1.16, r * 1.16, 0.06, 28), rim, { turn: [Math.PI / 2, 0, 0] }, metal ? METAL : 0],
      [new CylinderGeometry(r, r, 0.03, 28), '#fff3d8', { at: [0, 0, 0.018], turn: [Math.PI / 2, 0, 0] }, lamp],
      ...marks,
    ]), paints.toy);
    const hand = (long: number, wide: number, z: number, color: string) => new Mesh(build([[new BoxGeometry(wide, long, 0.012), color, { at: [0, long * 0.42, z] }], [new CylinderGeometry(wide * 0.9, wide * 0.9, 0.014, 10), color, { at: [0, 0, z], turn: [Math.PI / 2, 0, 0] }]]), paints.toy);
    this.big = hand(r * 0.82, r * 0.1, 0.055, INK);
    this.small = hand(r * 0.54, r * 0.14, 0.045, TEAL);
    this.group.add(face, this.big, this.small);
    face.castShadow = true;
    this.set(0);
  }
  set(hours: number) {
    this.hours = hours;
    this.big.rotation.z = -hours * Math.PI * 2;
    this.small.rotation.z = -(hours / 12) * Math.PI * 2;
  }
  /** Runs to another time. A short jump still makes one full turn, so everybody sees it. */
  spin(hours: number, long: number, least = 0) {
    const from = this.hours, way = hours - from;
    if (Math.abs(way) < 0.001 && !least) return;
    const extra = Math.max(0, least - Math.abs(way)) * (way < 0 ? -1 : 1);
    if (this.show.still) { this.set(hours); return; }
    this.show.run(this, long, (t) => { const e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2; this.set(from + (way + extra) * e); }, () => { this.set(hours); this.wobble.kick(6); });
  }
  update(dt: number) { this.group.rotation.z = this.wobble.update(dt) * 0.12; }
}

/** A beam of light from one spot to another: "this one looks there". */
export class Beam {
  readonly mesh: Mesh;
  private way = new Vector3();
  private turn = new Quaternion();
  constructor(paints: Paints, color: string, wide = 0.12) {
    const cone = new CylinderGeometry(wide, wide * 0.22, 1, 14, 6, true).translate(0, 0.5, 0);
    const flat = tint(cone, color);
    const { position } = flat.attributes, paint = flat.attributes.color;
    // Bright at the eye, soft at the end.
    for (let i = 0; i < position.count; i++) { const t = 1 - position.getY(i) * 0.72; paint.setXYZ(i, paint.getX(i) * t * 0.36, paint.getY(i) * t * 0.36, paint.getZ(i) * t * 0.36); }
    this.mesh = new Mesh(flat, paints.shine);
    this.mesh.visible = false;
    this.mesh.renderOrder = 6;
  }
  /** `part` is how much of the way the light has come. */
  aim(from: Vector3, to: Vector3, part: number) {
    this.mesh.visible = part > 0.01;
    this.way.subVectors(to, from);
    const far = this.way.length();
    this.mesh.position.copy(from);
    this.mesh.quaternion.copy(this.turn.setFromUnitVectors(Y, this.way.normalize()));
    this.mesh.scale.set(1, far * part, 1);
  }
  off() { this.mesh.visible = false; }
}
const Y = new Vector3(0, 1, 0);

/** The alarm lamp. The only tomato on the table. */
export class Beacon {
  readonly group = new Group();
  private dome: Mesh;
  private fans: Mesh;
  private paint: MeshBasicMaterial;
  private grown = new Spring(0, 0, 200, 14);
  on = false;
  constructor(paints: Paints) {
    this.paint = new MeshBasicMaterial({ color: '#ffffff' });
    const base = new Mesh(build([[new CylinderGeometry(0.1, 0.115, 0.05, 16), INK, { at: [0, 0.025, 0] }], [new TorusGeometry(0.098, 0.012, 5, 18), STEEL, { at: [0, 0.05, 0], turn: [Math.PI / 2, 0, 0] }, METAL]]), paints.toy);
    this.dome = new Mesh(turned([[0.085, 0], [0.085, 0.06], [0.07, 0.105], [0.035, 0.13], [0, 0.135]], 16), this.paint);
    this.dome.position.y = 0.05;
    const fan = (turn: number): BufferGeometry => {
      const flat = tint(new ConeGeometry(0.34, 0.95, 16, 1, true).translate(0, -0.475, 0).rotateZ(Math.PI / 2).rotateY(turn), TOMATO);
      const { position } = flat.attributes, paint = flat.attributes.color;
      for (let i = 0; i < position.count; i++) { const t = Math.max(0, 1 - Math.hypot(position.getX(i), position.getZ(i)) / 0.93) ** 1.4 * 0.8; paint.setXYZ(i, paint.getX(i) * t, paint.getY(i) * t, paint.getZ(i) * t); }
      return flat;
    };
    this.fans = new Mesh(join([fan(0), fan(Math.PI)]), paints.shine);
    this.fans.position.y = 0.11;
    this.group.add(base, this.dome, this.fans);
  }
  update(dt: number, time: number, still: boolean) {
    this.grown.goal = this.on ? 1 : 0;
    const grown = clamp(this.grown.update(dt), 0, 1.4);
    this.fans.visible = grown > 0.02 && !still;
    this.fans.scale.setScalar(grown);
    this.fans.rotation.y = time * 7;
    const beat = this.on ? (still ? 1 : 0.55 + 0.45 * Math.sin(time * 14)) : 0;
    this.paint.color.setRGB(0.13 + 2.6 * beat * grown, 0.03 + 0.42 * beat * grown, 0.025 + 0.24 * beat * grown);
    this.dome.scale.setScalar(1 + 0.16 * grown);
  }
}
/** A soft pool of coloured light on the board. */
export const pool = (paints: Paints, r: number, color: string, power = 0.5) => {
  const flat = tint(new CircleGeometry(r, 28).rotateX(-Math.PI / 2), color);
  const { position } = flat.attributes, paint = flat.attributes.color;
  for (let i = 0; i < position.count; i++) { const t = Math.max(0, 1 - Math.hypot(position.getX(i), position.getZ(i)) / r) * power; paint.setXYZ(i, paint.getX(i) * t, paint.getY(i) * t, paint.getZ(i) * t); }
  const mesh = new Mesh(flat, paints.shine);
  mesh.renderOrder = 2;
  return mesh;
};

/** An open book: two pages, a cover, lines. `wide` is both pages together. */
export const book = (wide: number, deep: number, cover: string): Bit[] => [
  [block(wide, 0.03, deep, 0.012), cover, { at: [0, 0.015, 0] }],
  [block(wide * 0.47, 0.035, deep * 0.92, 0.012), PAPER, { at: [-wide * 0.242, 0.04, 0], turn: [0, 0, 0.07] }],
  [block(wide * 0.47, 0.035, deep * 0.92, 0.012), PAPER, { at: [wide * 0.242, 0.04, 0], turn: [0, 0, -0.07] }],
  ...[0, 1, 2, 3].flatMap((i): Bit[] => [-1, 1].map((s): Bit => [new BoxGeometry(wide * 0.36, 0.002, 0.006), '#c7b998', { at: [s * wide * 0.242, 0.0595, -deep * 0.3 + i * deep * 0.2], turn: [0, 0, s * -0.07] }])),
];
export const bulb = (r: number) => build([[new SphereGeometry(r, 12, 8), '#ffffff', { size: [1, 1.15, 1] }, -3]]);

const hidden = new MeshBasicMaterial({ visible: false });
/** A box nobody sees, so small things are easy to touch. */
export const hitbox = (x: number, y: number, z: number, at: Vector3, parent: Object3D) => {
  const box = new Mesh(new BoxGeometry(x, y, z), hidden);
  box.position.copy(at);
  parent.add(box);
  return box;
};

/** A moon to hang over a door. */
export const crescent = (r: number) => {
  const shape = new Shape();
  shape.absarc(0, 0, r, 0.9, Math.PI * 2 - 0.55, false);
  shape.absarc(r * 0.42, r * 0.1, r * 0.72, Math.PI * 2 - 0.95, 1.25, true);
  return new ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1, curveSegments: 10 }).translate(0, 0, -0.02);
};
/** A dashed line painted on the board. */
export const dashes = (points: Vector3[], color: string, wide: number, step = 0.17): Bit[] => {
  const line = new CatmullRomCurve3(points), n = Math.max(2, Math.round(line.getLength() / step));
  return Array.from({ length: n }, (_, i): Bit => {
    const spot = line.getPointAt((i + 0.5) / n), way = line.getTangentAt((i + 0.5) / n);
    return [new BoxGeometry(step * 0.55, 0.004, wide), color, { at: [spot.x, 0.003, spot.z], turn: [0, Math.atan2(-way.z, way.x), 0] }];
  });
};
/** A lighter field on the board, where a station stands. */
export const mat = (x: number, z: number, wide: number, deep: number, color = '#317e8b'): Bit => [box(wide, 0.012, deep, 0.005, 1), color, { at: [x, 0, z] }];
/** Trees and small things from the toy box, in one piece: name, x, z, size, turn. */
export const greens = (assets: Assets, paints: Paints, list: [name: string, x: number, z: number, size: number, turn: number, y?: number][]) => {
  const mesh = new Mesh(join(list.map(([name, x, z, size, turn, y = 0]) => assets.toy(name).clone().applyMatrix4(moved(x, y, z, turn, size)))), paints.sheet);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
};
