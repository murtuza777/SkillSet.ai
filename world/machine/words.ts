import { CanvasTexture, DoubleSide, InstancedBufferAttribute, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, SRGBColorSpace, Vector3, DynamicDrawUsage, Euler } from 'three';

import { join } from '../assets';
import { DAY, INK, PAPER, personColor, wishColor } from './paint';
import type { Thing } from './tools';

/** All writing on the machine sits on one picture, cut into fields. */
const FIELD = { wide: 256, high: 128, across: 8, down: 12 };
const DELA = "'Dela Gothic One', sans-serif";
const HAND = "Kalam, 'Comic Sans MS', cursive";
type Pen = CanvasRenderingContext2D;

const round = (pen: Pen, x: number, y: number, w: number, h: number, r: number, fill: string) => { pen.fillStyle = fill; pen.beginPath(); pen.roundRect(x, y, w, h, r); pen.fill(); };
const fit = (pen: Pen, text: string, font: string, size: number, wide: number, x: number, y: number, fill = INK) => {
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillStyle = fill;
  pen.font = `${size}px ${font}`;
  const real = pen.measureText(text).width;
  if (real > wide) pen.font = `${Math.floor((size * wide) / real)}px ${font}`;
  pen.fillText(text, x, y);
};
const moon = (pen: Pen, x: number, y: number, r: number, fill: string) => {
  pen.fillStyle = fill;
  pen.beginPath();
  pen.arc(x, y, r, 0.6, Math.PI * 2 - 0.9);
  pen.quadraticCurveTo(x - r * 0.15, y - r * 0.05, x + r * 0.825, y + r * 0.565);
  pen.fill();
};

/** How each kind of writing looks. The first word of its name picks the kind. */
const KINDS: Record<string, (pen: Pen, text: string, more: string) => void> = {
  /** A page of a calendar. */
  day: (pen, text, more) => {
    round(pen, 4, 4, 248, 120, 14, DAY[text] ?? '#c9d2d6');
    pen.fillStyle = 'rgba(11,39,51,.16)';
    pen.fillRect(4, 4, 248, 15);
    for (const x of [64, 192]) { pen.fillStyle = INK; pen.beginPath(); pen.arc(x, 12, 7, 0, 7); pen.fill(); }
    fit(pen, (text || '?').toUpperCase(), DELA, more ? 70 : 92, 226, 128, more ? 56 : 74);
    if (more) fit(pen, more, DELA, 36, 200, 128, 102);
  },
  /** The number on an order, in its colour. */
  order: (pen, text, more) => {
    round(pen, 66, 4, 124, 120, 20, wishColor(Number(text)));
    if (more) { fit(pen, text, DELA, 84, 70, 106, 68); moon(pen, 162, 40, 20, INK); } else fit(pen, text, DELA, 96, 110, 128, 68);
  },
  /** A white tag with a number that belongs to one parcel or one slip. */
  tag: (pen, text, more) => {
    round(pen, 58, 6, 140, 116, 22, INK);
    round(pen, 66, 14, 124, 100, 16, PAPER);
    if (!text) moon(pen, 128, 64, 34, INK);
    else if (more) { fit(pen, text, DELA, 70, 62, 104, 70); moon(pen, 160, 44, 19, INK); } else fit(pen, text, DELA, 82, 108, 128, 70);
  },
  name: (pen, text) => { round(pen, 4, 14, 248, 100, 10, personColor(text)); fit(pen, text, DELA, 64, 224, 128, 68); },
  /** A name written by hand into a book. */
  line: (pen, text) => { round(pen, 8, 34, 60, 60, 30, personColor(text)); pen.font = `700 74px ${HAND}`; pen.textAlign = 'left'; pen.textBaseline = 'middle'; pen.fillStyle = INK; pen.fillText(text, 80, 72, 170); },
  count: (pen, text) => { round(pen, 10, 8, 236, 112, 12, INK); fit(pen, text, DELA, 80, 210, 128, 70, PAPER); },
  /** One digit. A number is a row of them. */
  digit: (pen, text) => fit(pen, text, DELA, 122, 200, 128, 70, PAPER),
  /** The sign over the kiosk. It says what the report says. */
  advice: (pen, text) => {
    round(pen, 0, 0, 256, 128, 0, PAPER);
    pen.fillStyle = '#35d6f2';
    pen.fillRect(0, 0, 256, 44);
    fit(pen, 'CLOSE ON', DELA, 32, 220, 128, 24);
    fit(pen, text ? ({ Mon: 'MONDAYS', Tue: 'TUESDAYS', Wed: 'WEDNESDAYS', Thu: 'THURSDAYS', Fri: 'FRIDAYS', Sat: 'SATURDAYS', Sun: 'SUNDAYS' }[text] ?? '?') : '?', DELA, 52, 236, 128, 90);
  },
  time: (pen, text) => { round(pen, 10, 22, 236, 86, 12, INK); fit(pen, text, DELA, 62, 210, 128, 70, '#ffe2a0'); },
  z: (pen) => fit(pen, 'Z', DELA, 110, 200, 128, 70, PAPER),
  /** Sticky tape with raised letters, for the controls. Two lines: big and small. */
  tape: (pen, text, more) => {
    round(pen, 4, 12, 248, 104, 8, INK);
    pen.fillStyle = 'rgba(255,255,255,.1)';
    pen.fillRect(4, 12, 248, 8);
    fit(pen, text, DELA, more ? 48 : 56, 232, 128, more ? 48 : 68, PAPER);
    if (more) fit(pen, more, DELA, 34, 232, 128, 92, '#9fc6c8');
  },
  /** Quill's own sticker. It says what Quill says. */
  sticker: (pen) => {
    round(pen, 4, 6, 248, 116, 58, PAPER);
    round(pen, 12, 14, 232, 100, 50, '#6f9bff');
    fit(pen, 'FIXED!', DELA, 58, 196, 128, 56, INK);
    pen.font = `700 32px ${HAND}`;
    pen.fillText('love, Quill', 128, 94);
  },
  old: (pen) => {
    round(pen, 4, 8, 248, 112, 16, '#8b959b');
    pen.globalCompositeOperation = 'destination-out';
    pen.beginPath(); pen.arc(32, 64, 12, 0, 7); pen.fill();
    pen.globalCompositeOperation = 'source-over';
    fit(pen, 'AS IT WAS', HAND, 46, 176, 146, 68, INK);
  },
  /** Yes, no and not now, as marks. */
  mark: (pen, text) => {
    round(pen, 66, 2, 124, 124, 62, text === 'yes' ? '#3ec6a4' : text === 'no' ? INK : PAPER);
    pen.strokeStyle = text === 'no' ? PAPER : INK;
    pen.lineWidth = 17;
    pen.lineCap = pen.lineJoin = 'round';
    pen.beginPath();
    if (text === 'yes') { pen.moveTo(98, 66); pen.lineTo(120, 88); pen.lineTo(160, 40); } else if (text === 'no') { pen.moveTo(104, 40); pen.lineTo(152, 88); pen.moveTo(152, 40); pen.lineTo(104, 88); }
    pen.stroke();
    if (text === 'what') fit(pen, '?', DELA, 88, 90, 128, 66);
  },
};

export interface Word { live: boolean; field: number; host: Thing | null; at: Vector3; turn: Euler; wide: number; high: number; size: number }

/** Writes a text once and hands out where it is. When all fields are full, the oldest text that nobody shows makes room. */
export class Words {
  readonly paint: MeshStandardMaterial;
  readonly mesh: InstancedMesh;
  private pen: Pen;
  private picture: CanvasTexture;
  private fields = new Map<string, number>();
  private order: string[] = [];
  /** Texts on plates that stand on the table, also on the tables of other clients. They keep their field. */
  private held = new Map<string, number>();
  private words: Word[];
  private cut: InstancedBufferAttribute;
  private matrix = new Matrix4();
  private turn = new Quaternion();
  private size = new Vector3();

  constructor(most = 48) {
    const canvas = document.createElement('canvas');
    canvas.width = FIELD.wide * FIELD.across;
    canvas.height = FIELD.high * FIELD.down;
    this.pen = canvas.getContext('2d')!;
    this.picture = new CanvasTexture(canvas);
    this.picture.colorSpace = SRGBColorSpace;
    this.picture.anisotropy = 4;
    this.picture.magFilter = LinearFilter;
    this.picture.minFilter = LinearMipmapLinearFilter;
    this.paint = new MeshStandardMaterial({ map: this.picture, alphaTest: 0.5, roughness: 0.7, side: DoubleSide, emissive: '#ffffff', emissiveMap: this.picture, emissiveIntensity: 0.1 });
    const flying = this.paint.clone();
    flying.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 cut;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = cut.xy + uv * cut.zw;\nvEmissiveMapUv = vMapUv;');
    };
    flying.customProgramCacheKey = () => 'machine-words-1';
    const plane = new PlaneGeometry(1, 1);
    this.cut = new InstancedBufferAttribute(new Float32Array(most * 4), 4);
    this.cut.setUsage(DynamicDrawUsage);
    plane.setAttribute('cut', this.cut);
    this.mesh = new InstancedMesh(plane, flying, most);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.words = Array.from({ length: most }, () => ({ live: false, field: 0, host: null, at: new Vector3(), turn: new Euler(), wide: 0.2, high: 0.1, size: 1 }));
  }

  /** The number of the field that shows this, for example `day:Fri:19:00`. */
  field(name: string) {
    let field = this.fields.get(name);
    this.order = this.order.filter((one) => one !== name);
    this.order.push(name);
    if (field !== undefined) return field;
    if (this.fields.size < FIELD.across * FIELD.down) field = this.fields.size;
    else {
      const old = this.order.find((one) => one !== name && !this.held.get(one) && !this.words.some(({ live, field: busy }) => live && busy === this.fields.get(one))) ?? this.order[0];
      this.order.splice(this.order.indexOf(old), 1);
      field = this.fields.get(old)!;
      this.fields.delete(old);
    }
    this.fields.set(name, field);
    const [kind, text = '', ...more] = name.split(':');
    const { pen } = this;
    pen.save();
    pen.translate((field % FIELD.across) * FIELD.wide, Math.floor(field / FIELD.across) * FIELD.high);
    pen.clearRect(0, 0, FIELD.wide, FIELD.high);
    pen.beginPath();
    pen.rect(0, 0, FIELD.wide, FIELD.high);
    pen.clip();
    KINDS[kind]?.(pen, text, more.join(':'));
    pen.restore();
    this.picture.needsUpdate = true;
    return field;
  }
  private corner(field: number): [number, number, number, number] {
    return [(field % FIELD.across) / FIELD.across, 1 - (Math.floor(field / FIELD.across) + 1) / FIELD.down, 1 / FIELD.across, 1 / FIELD.down];
  }

  /** A flat piece with this writing. */
  plate(name: string, wide: number, high = wide / 2) {
    const plate = new PlaneGeometry(wide, high);
    this.aim(plate, name);
    this.hold(name, 1);
    return plate;
  }
  private hold(name: string, by: number) { this.held.set(name, (this.held.get(name) ?? 0) + by); }
  aim(plate: PlaneGeometry, name: string) {
    const [x, y, w, h] = this.corner(this.field(name));
    plate.attributes.uv.setXY(0, x, y + h).setXY(1, x + w, y + h).setXY(2, x, y).setXY(3, x + w, y);
    plate.attributes.uv.needsUpdate = true;
  }
  /** A sign that can change what it says. */
  sign(name: string, wide: number, high = wide / 2) {
    const sign = new Mesh(this.plate(name, wide, high), this.paint);
    let now = name;
    return Object.assign(sign, { say: (next: string) => { if (next !== now) { this.hold(now, -1); this.hold(next, 1); now = next; this.aim(sign.geometry, next); } } });
  }
  /** Signs that never change, all in one piece. */
  signs(list: PlaneGeometry[]) { return new Mesh(join(list), this.paint); }

  /** A small piece of writing that can hang on a moving thing. */
  take(name: string, wide: number, high = wide / 2, host: Thing | null = null) {
    const word = this.words.find(({ live }) => !live) ?? this.words[0];
    word.live = true;
    word.field = this.field(name);
    word.host = host;
    word.wide = wide;
    word.high = high;
    word.size = 1;
    word.at.set(0, 0, 0);
    word.turn.set(0, 0, 0);
    return word;
  }
  clear() { for (const word of this.words) word.live = false; }

  draw() {
    let n = 0;
    for (const word of this.words) {
      if (!word.live || word.size <= 0.001) continue;
      if (word.host && !word.host.live) { word.live = false; continue; }
      this.matrix.compose(word.at, this.turn.setFromEuler(word.turn), this.size.set(word.wide * word.size, word.high * word.size, 1));
      if (word.host) this.matrix.premultiply(word.host.matrix);
      this.mesh.setMatrixAt(n, this.matrix);
      this.cut.setXYZW(n++, ...this.corner(word.field));
    }
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    if (!n) return;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.cut.needsUpdate = true;
  }
}
export type Sign = ReturnType<Words['sign']>;
