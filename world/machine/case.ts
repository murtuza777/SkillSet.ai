import { CatmullRomCurve3, Color, CylinderGeometry, Group, Mesh, SphereGeometry, TorusGeometry, TubeGeometry, Vector3, type Object3D } from 'three';

import type { Stop, Table, Trace } from '@/game/types';
import { sound } from '@/ui/sound';

import { build, type Bit } from '../shapes';
import { Slate, TALK, write } from '../slate';
import type { Bench, Family, Key, Pull } from './family';
import { BRASS, COPY, CREAM, DEEP, INK, LAMP, METAL, MINT, PAPER, PLUM, STEEL, TEAL, TOMATO, WOOD } from './paint';
import { Beacon, greens, hitbox, mat } from './parts';
import { Peg } from './peg';
import { block, bounce, clamp, Herd, mix, pop, smooth, Spring, type Thing } from './tools';

const at = (x: number, y: number, z: number) => new Vector3(x, y, z);
type Truth = Extract<Table, { kind: 'case' }>;
const EMPTY: Truth = { kind: 'case', steps: [], thing: '', at: -1, values: [], out: null, ok: null, busy: false, stuck: null };
const STOPPED = 'Stopped!';

const LYING = Math.PI / 2;
/** Top of the belt, its line across the board, and where it begins and ends. */
const BELT = 0.28, LINE = -0.72, FROM = -2.62, TO = 2.6, LONG = TO - FROM;
/** Half a parcel, and how high its middle is on the belt. */
const HALF = 0.125, REST = BELT + HALF;
const PIPE = at(FROM, 0, LINE), YES = at(1.8, 0, 0.6), NO = at(2.52, 0, 0.6), SIGN = at(-0.8, 0.2, 0.76), JUDGE = at(1.34, 0, 1.12);
/** How far apart the stations stand when there are 3, 4 or 5 of them. */
const GAPS: Record<number, number> = { 1: 1.4, 2: 1.4, 3: 1.4, 4: 1.24, 5: 0.98 };
const FLAG = { wide: 0.94, high: 0.4, x: -0.47, y: 1.04, z: -0.42 };
const WARM = new Color('#ffb04a'), GREEN = new Color(MINT), RED = new Color('#ff5a3c');

const eyes = (x: number, y: number, z: number, r = 0.062): Bit[] => [-1, 1].flatMap((s): Bit[] => [
  [new SphereGeometry(r, 12, 9), '#ffffff', { at: [x + s * r * 1.15, y, z] }],
  [new SphereGeometry(r * 0.5, 8, 6), INK, { at: [x + s * r * 1.05, y + r * 0.22, z + r * 0.72] }],
]);

/** What one station looks like and how it hits. 0 is the middle of the belt under it; it stands behind the belt and reaches over it. */
interface Toy {
  /** The colour of the mark it leaves on the parcel. */
  color: string;
  sound: Parameters<typeof sound>[0];
  body: Bit[];
  part: Bit[];
  /** `hit` goes from 0 to 1 and back. */
  move: (part: Group, hit: number, time: number, busy: boolean) => void;
  /** What it does to the parcel. */
  feel?: (parcel: Thing, hit: number) => void;
  dust: string[];
  lamp: [number, number, number];
  /** He needs more room under his flag. */
  clerk?: true;
}

const TOYS: Toy[] = [
  { // A heavy stamp that comes down.
    color: TOMATO, sound: 'stamp', dust: [PAPER, '#ffb09a'], lamp: [0.2, 0.9, 0.12],
    body: [
      [block(0.62, 0.74, 0.18, 0.05), TOMATO, { at: [0, 0.37, -0.36] }], [block(0.6, 0.2, 0.56, 0.07), TOMATO, { at: [0, 0.78, -0.12] }],
      [block(0.62, 0.05, 0.2, 0.02), CREAM, { at: [0, 0.3, -0.355] }], ...eyes(-0.02, 0.8, 0.15), [block(0.16, 0.022, 0.02, 0.008), INK, { at: [-0.02, 0.715, 0.165] }],
    ],
    part: [[new CylinderGeometry(0.045, 0.045, 0.3, 10), STEEL, { at: [0, 0.8, 0] }, METAL], [new CylinderGeometry(0.15, 0.16, 0.075, 18), INK, { at: [0, 0.64, 0] }], [new CylinderGeometry(0.155, 0.155, 0.02, 18), '#ff8a5c', { at: [0, 0.597, 0] }]],
    move: (part, hit) => { part.position.y = -0.09 * hit; },
    feel: (parcel, hit) => { parcel.tall = 1 - 0.36 * hit; },
  },
  { // A boxing glove on a spring.
    color: '#4d8dff', sound: 'thump', dust: ['#ffd97a', PAPER], lamp: [0.2, 0.67, -0.24],
    body: [
      [block(0.58, 0.58, 0.32, 0.06), '#3f7be0', { at: [0, 0.29, -0.42] }], [new CylinderGeometry(0.17, 0.17, 0.03, 20), INK, { at: [0, 0.42, -0.255], turn: [LYING, 0, 0] }], [new TorusGeometry(0.17, 0.02, 6, 20), CREAM, { at: [0, 0.42, -0.245] }],
      ...eyes(-0.04, 0.63, -0.36, 0.075), [block(0.6, 0.05, 0.34, 0.02), CREAM, { at: [0, 0.03, -0.42] }],
    ],
    part: [
      [new SphereGeometry(0.115, 14, 10), TOMATO, { at: [0, 0.42, -0.25], size: [1, 0.95, 1.1] }], [new SphereGeometry(0.05, 9, 7), TOMATO, { at: [0.1, 0.45, -0.24] }], [new CylinderGeometry(0.075, 0.085, 0.06, 14), CREAM, { at: [0, 0.42, -0.36], turn: [LYING, 0, 0] }],
      ...[0, 1, 2, 3, 4].map((i): Bit => [new TorusGeometry(0.055, 0.011, 5, 14), STEEL, { at: [0, 0.42, -0.41 - i * 0.045] }, METAL]),
    ],
    move: (part, hit, time) => { part.position.z = 0.16 * hit + 0.012 * Math.sin(time * 2.3); },
    feel: (parcel, hit) => { parcel.at.z = LINE + 0.1 * hit; parcel.turn.x = 0.5 * hit; },
  },
  { // A brush that spins over it, as in a car wash.
    color: '#ffc83d', sound: 'whirr', dust: ['#c8f6ff', '#ffffff', '#7fe6ff'], lamp: [0.38, 0.9, -0.2],
    body: [
      [block(0.66, 0.64, 0.16, 0.05), '#1f9c93', { at: [0, 0.32, -0.38] }], ...[-1, 1].map((s): Bit => [block(0.06, 0.12, 0.5, 0.025), '#1f9c93', { at: [s * 0.36, 0.7, -0.18] }]), ...[-1, 1].map((s): Bit => [new CylinderGeometry(0.05, 0.05, 0.05, 12), BRASS, { at: [s * 0.4, 0.7, 0], turn: [0, 0, LYING] }, METAL]),
      ...eyes(0, 0.7, -0.36, 0.07), [block(0.68, 0.05, 0.18, 0.02), CREAM, { at: [0, 0.03, -0.38] }],
    ],
    part: [[new CylinderGeometry(0.07, 0.07, 0.62, 12), CREAM, { turn: [0, 0, LYING] }], ...Array.from({ length: 9 }, (_, i): Bit => { const a = (i / 9) * Math.PI * 2; return [block(0.58, 0.1, 0.035, 0.012), i % 3 ? '#ffc83d' : '#ff8a5c', { at: [0, 0.095, 0], turn: [a, 0, 0] }]; })].map((bit) => { const [shape, color, where = {}, glow] = bit as Bit; const a = where.turn?.[0] ?? 0; return [shape, color, a ? { ...where, at: [0, Math.cos(a) * 0.095, Math.sin(a) * 0.095] } : where, glow] as Bit; }),
    move: (part, hit, time, busy) => { part.position.y = 0.71 - 0.05 * hit; part.rotation.x = time * (busy ? 16 : 0.7); },
    feel: (parcel, hit) => { parcel.tall = 1 - 0.12 * hit; parcel.turn.y = Math.sin(hit * Math.PI * 2) * 0.2; },
  },
  { // A clerk with a stamp of his own.
    color: PLUM, sound: 'knock', dust: [PAPER, '#c9a9ff'], lamp: [0.24, 0.4, -0.2], clerk: true,
    body: [
      [block(0.66, 0.32, 0.3, 0.04), WOOD, { at: [0, 0.16, -0.4] }], [block(0.7, 0.05, 0.34, 0.02), '#a8794a', { at: [0, 0.335, -0.4] }], ...[-0.16, 0.16].map((x): Bit => [block(0.24, 0.16, 0.02, 0.01), '#a8794a', { at: [x, 0.17, -0.245] }]),
      ...[0, 1, 2].map((i): Bit => [block(0.17, 0.025, 0.13, 0.008), i % 2 ? '#ffe0a8' : PAPER, { at: [-0.22, 0.372 + i * 0.026, -0.36], turn: [0, 0.2 * i, 0] }]),
    ],
    part: [],
    move: () => {},
    feel: (parcel, hit) => { parcel.tall = 1 - 0.18 * hit; },
  },
  { // An oven that eats it, chews, and spits it out.
    color: '#ff9f43', sound: 'jar', dust: ['#fff6e0', '#ffd9a0'], lamp: [0.27, 0.86, 0.1],
    body: [
      [block(0.7, 0.44, 0.1, 0.05), PLUM, { at: [0, 0.48, 0.24] }], [block(0.7, 0.66, 0.12, 0.05), PLUM, { at: [0, 0.35, -0.32] }], [block(0.72, 0.14, 0.68, 0.06), PLUM, { at: [0, 0.75, -0.04] }],
      [block(0.4, 0.16, 0.03, 0.03), '#ffb347', { at: [0, 0.43, 0.285] }, LAMP.hut], ...[-0.12, -0.04, 0.04, 0.12].map((x): Bit => [block(0.05, 0.045, 0.03, 0.01), '#ffffff', { at: [x, 0.49, 0.295] }]),
      ...eyes(0, 0.72, 0.3, 0.075), [block(0.74, 0.04, 0.7, 0.015), CREAM, { at: [0, 0.68, -0.04] }],
    ],
    part: [[new CylinderGeometry(0.075, 0.09, 0.2, 14), INK, { at: [-0.2, 0.9, -0.16] }], [new CylinderGeometry(0.1, 0.1, 0.035, 14), CREAM, { at: [-0.2, 1, -0.16] }]],
    move: (part, hit, time, busy) => { part.position.y = 0.08 * hit + (busy ? 0.012 * Math.sin(time * 44) : 0); },
  },
];

/** One step of the client's app: a toy that does something to the parcel, and a flag that says what came out. */
class Station {
  readonly group = new Group();
  readonly jump = new Spring(1, 1, 360, 12);
  /** The newest flag is bigger, so you know where to look. */
  readonly big = new Spring(1, 1, 170, 15);
  readonly peg: Peg | null = null;
  text = '';
  hit = 0;
  busy = false;
  jam = false;
  private hop = new Group();
  private part = new Group();
  private cloth = new Group();
  private flag: Slate;
  private sway = new Spring(0, 0, 60, 3);
  private lean = new Spring(0, 0, 120, 7);
  /** How wide its flag may be, and how far it is unrolled. */
  private size = 1;
  private open = 1;
  private high: number;

  constructor(private bench: Bench, readonly toy: Toy) {
    const { paints } = bench;
    this.high = FLAG.y + (toy.clerk ? 0.12 : 0);
    const mesh = (bits: Bit[]) => { const one = new Mesh(build(bits), paints.toy); one.castShadow = one.receiveShadow = true; return one; };
    this.hop.add(mesh([...toy.body, [new CylinderGeometry(0.014, 0.018, this.high + 0.26, 7), STEEL, { at: [FLAG.x, this.high / 2 + 0.13, FLAG.z] }, METAL], [new SphereGeometry(0.034, 9, 7), toy.color, { at: [FLAG.x, this.high + 0.27, FLAG.z] }]]), this.part, this.cloth);
    if (toy.part.length) this.part.add(mesh(toy.part));
    if (toy.clerk) {
      this.peg = new Peg(paints, PLUM, 'cap');
      this.peg.group.position.set(0.06, 0.35, -0.42);
      this.hop.add(this.peg.group);
    }
    this.flag = new Slate(FLAG.wide, FLAG.high, 384, (pen, wide, high, [text]) => {
      const bad = text === STOPPED;
      pen.fillStyle = bad ? TOMATO : PAPER;
      pen.beginPath(); pen.moveTo(0, 3); pen.lineTo(wide - 2, 3); pen.lineTo(wide - 20, high / 2); pen.lineTo(wide - 2, high - 3); pen.lineTo(0, high - 3); pen.fill();
      pen.fillStyle = bad ? INK : toy.color;
      pen.fillRect(0, 3, 16, high - 6);
      write(pen, text, { x: (wide - 6) / 2, y: high / 2, wide: wide - 58, high: high - 16, rows: 2, big: 84, small: 40, fill: bad ? PAPER : INK, font: TALK, weight: 800 });
    }, { alphaTest: 0.5, side: 2, emissiveIntensity: 0.16 });
    this.flag.mesh.geometry.translate(FLAG.wide / 2, 0, 0);
    this.cloth.position.set(FLAG.x, this.high, FLAG.z);
    this.cloth.visible = false;
    this.cloth.add(this.flag.mesh);
    this.group.add(this.hop);
    this.group.position.z = LINE;
  }

  /** Its place on the belt, and how much room its flag has. */
  stand(x: number, gap: number) {
    this.group.position.x = x;
    this.group.userData.home = { x, z: LINE };
    this.size = Math.min(1.24, (gap * 0.97) / FLAG.wide);
  }
  raise(text: string, now: boolean) {
    if (text === this.text) return;
    if (!text) { this.lower(now); return; }
    const { show } = this.bench;
    this.text = text;
    this.flag.say(text);
    this.cloth.visible = true;
    show.drop(this.cloth);
    if (now || show.still) { this.cloth.position.y = this.high; this.open = 1; return; }
    show.run(this.cloth, 0.34, (t) => { this.cloth.position.y = mix(0.5, this.high, pop(t)); this.open = clamp(t * 2.5, 0.05); }, () => this.sway.kick(7));
  }
  lower(now: boolean) {
    const { show } = this.bench;
    if (!this.text && !this.cloth.visible) return;
    this.text = '';
    show.drop(this.cloth);
    if (now || show.still) { this.cloth.visible = false; return; }
    show.run(this.cloth, 0.16, (t) => { this.cloth.position.y = mix(this.high, 0.4, t * t); this.open = 1 - t * 0.9; }, () => { this.cloth.visible = false; });
  }
  clear() {
    const { show } = this.bench;
    show.drop(this);
    this.lower(true);
    this.hit = 0;
    this.busy = this.jam = false;
    this.big.set(1);
  }

  update(dt: number, time: number) {
    const { show, lights, paints, blobs } = this.bench, { toy, hop, group } = this;
    const tall = this.jump.update(dt), shake = this.busy && !show.still ? Math.sin(time * 46) * 0.012 : 0;
    this.lean.goal = this.jam ? 0.13 : 0;
    hop.scale.set(1 / Math.sqrt(Math.max(0.4, tall)), tall, 1 / Math.sqrt(Math.max(0.4, tall)));
    hop.rotation.z = this.lean.update(dt) + shake;
    toy.move(this.part, this.hit, show.still ? 0 : time, this.busy);
    this.peg?.update(dt, time);
    if (this.cloth.visible) {
      const size = this.size * this.big.update(dt);
      this.cloth.scale.set(size, size * this.open, 1);
      this.cloth.position.z = FLAG.z + (this.big.value - 1) * 0.5;
      this.cloth.rotation.y = 0.22 + (show.still ? 0 : 0.05 * Math.sin(time * 1.6 + group.position.x)) + this.sway.update(dt) * 0.05;
    }
    const [x, y, z] = toy.lamp, color = this.jam ? RED : this.text ? GREEN : WARM;
    const on = this.jam ? 0.5 + 0.5 * Math.sin(time * 11) : this.busy ? 0.6 + 0.4 * Math.sin(time * 30) : this.text ? 0.8 : 0.22;
    lights.put(group.position.x + x, y * tall, LINE + z, 0.62, 0.3, color, on * paints.power.value);
    blobs.put(group.position.x, 0, LINE - 0.34, 0.9, 0.62);
  }
}

/** Any app at all. A parcel rides along a belt, every step does something to it, and at the end you see what came out. */
export class Case implements Family {
  readonly id = 'case' as const;
  readonly group = new Group();
  readonly pieces: Object3D[] = [];
  readonly keys: Key[] = [{ id: 'go', color: '#ffc83d', x: -1.86, v: 0.29, r: 0.22, wide: 2, label: 'GO' }];
  readonly pulls: Pull[] = [
    { id: 's0', x: -0.84, color: '#ff8a5c', label: 'LIKE THE:CLIENT', spring: true },
    { id: 's1', x: -0.24, color: '#5fd6b0', label: 'NORMAL:DAY', spring: true },
    { id: 's2', x: 0.36, color: '#6f9bff', label: 'STRANGE:DAY', spring: true },
    { id: 's3', x: 0.96, color: '#b08cff', label: 'WILD:DAY', spring: true },
  ];
  readonly spots: Partial<Record<Stop, Vector3>> = { sign: at(SIGN.x, 0.6, SIGN.z), tray: at(NO.x, 0.4, NO.z), desk: at(PIPE.x, 0.9, LINE) };
  readonly damage = at(NO.x, 0.34, NO.z);
  readonly hot = at(PIPE.x, 0.6, LINE);
  readonly touch: Family['touch'] = [];

  private toys: Station[];
  /** The stations in use, from left to right. */
  private line: Station[] = [];
  private names: Slate;
  private known = '';
  private parcels: Herd;
  private marks: Herd;
  private cleats: Herd;
  private parcel: Thing;
  /** Where the parcel lies, so the truth is only laid out when it changed. */
  private place = '';
  private marked = 0;
  private travel = 0;
  private tag: Slate;
  private board = new Group();
  private sign: Slate;
  /** The situation on the table, in the words of the mission. */
  private news = '';
  private judge: Peg;
  private beacon: Beacon;
  private smoke = 0;

  constructor(private bench: Bench) {
    const { paints, kit } = bench;
    const piece = (home: Vector3, ...parts: Object3D[]) => {
      const group = new Group();
      group.position.set(home.x, 0, home.z);
      group.userData.home = { x: home.x, z: home.z };
      for (const part of parts) { part.position.x -= home.x; part.position.z -= home.z; group.add(part); }
      this.pieces.push(group);
      this.group.add(group);
    };
    const still = (bits: Bit[], home: Vector3 = at(0, 0, 0)) => {
      const mesh = new Mesh(build(bits), paints.toy);
      mesh.position.copy(home);
      mesh.castShadow = mesh.receiveShadow = true;
      return mesh;
    };

    const ways = still([mat(0, LINE - 0.1, 5.8, 1.3), mat(SIGN.x, 0.78, 4.16, 0.94), mat(2.16, 0.6, 1.5, 1)]);
    ways.castShadow = false;
    piece(at(0, 0, 0), ways, greens(kit.assets, paints, [['bush', 2.84, -1.3, 0.9, 0], ['bush', -2.88, 1.22, 0.7, 2]]));

    // ---- the belt, with a sloping front for the names
    const middle = (FROM + TO) / 2, lean = Math.atan2(0.27, 0.22);
    const belt = still([
      [block(LONG + 0.14, 0.2, 0.54, 0.03), DEEP, { at: [middle, 0.13, LINE] }], [block(LONG + 0.06, 0.04, 0.44, 0.01), '#16323d', { at: [middle, BELT - 0.022, LINE] }],
      ...[-1, 1].map((s): Bit => [block(LONG + 0.1, 0.07, 0.035, 0.015), BRASS, { at: [middle, BELT - 0.005, LINE + s * 0.245] }, METAL]),
      ...[FROM - 0.02, TO + 0.02].map((x): Bit => [new CylinderGeometry(0.105, 0.105, 0.46, 16), STEEL, { at: [x, BELT - 0.11, LINE], turn: [LYING, 0, 0] }, METAL]),
      [block(LONG + 0.14, 0.05, 0.37, 0.015), TEAL, { at: [middle, 0.135, LINE + 0.365], turn: [LYING - lean, 0, 0] }],
    ]);
    this.names = new Slate(LONG, 0.29, 2048, (pen, wide, high, names) => {
      const gap = GAPS[names.length] ?? 1, one = wide / LONG;
      names.forEach((name, i) => {
        const x = (spotOf(i, names.length) - FROM) * one, room = Math.min(1.3, gap * 0.955) * one;
        pen.fillStyle = INK;
        pen.beginPath(); pen.roundRect(x - room / 2, 6, room, high - 12, 14); pen.fill();
        write(pen, name, { x, y: high / 2, wide: room - 26, high: high - 20, big: 74, small: 28, fill: PAPER });
      });
    }, { alphaTest: 0.5 });
    this.names.mesh.rotation.x = -lean;
    this.names.mesh.position.set(middle, 0.165, LINE + 0.39);
    piece(at(middle, 0, LINE), belt, this.names.mesh);

    // ---- a pipe that drops the parcels, and five toys of which three to five are at work
    const bend = new CatmullRomCurve3([at(0, 0, -0.5), at(0, 0.6, -0.52), at(0, 1, -0.42), at(0, 1.12, -0.16), at(0, 0.98, 0), at(0, 0.8, 0.01)]);
    piece(PIPE, still([
      [new TubeGeometry(bend, 22, 0.17, 14), '#4c9a6a'], [new TorusGeometry(0.175, 0.035, 7, 20), CREAM, { at: [0, 0.8, 0.01], turn: [LYING, 0, 0] }], [new CylinderGeometry(0.16, 0.16, 0.02, 16), INK, { at: [0, 0.81, 0.01] }],
      [new TorusGeometry(0.18, 0.03, 7, 20), CREAM, { at: [0, 0.4, -0.51], turn: [LYING, 0, 0] }], [new CylinderGeometry(0.23, 0.25, 0.06, 18), INK, { at: [0, 0.03, -0.5] }],
    ], PIPE));
    this.toys = TOYS.map((toy) => new Station(bench, toy));
    for (const toy of this.toys) { toy.stand(0, 1); this.pieces.push(toy.group); this.group.add(toy.group); }

    // ---- the big sign: what the client would read
    this.sign = new Slate(3.9, 0.8, 1024, (pen, wide, high, [news, out, tone]) => {
      const head = 54, color = tone === 'yes' ? MINT : tone === 'no' ? TOMATO : TEAL, side = tone ? 150 : 0;
      pen.fillStyle = PAPER; pen.fillRect(0, 0, wide, high);
      pen.fillStyle = color; pen.fillRect(0, 0, wide, head); pen.fillRect(0, 0, side, high);
      if (news) write(pen, news, { x: side + (wide - side) / 2, y: head / 2, wide: wide - side - 30, high: head, big: 40, small: 26, fill: tone === 'yes' ? INK : PAPER, font: TALK, weight: 700 });
      write(pen, out || '?', { x: side + (wide - side) / 2, y: head + (high - head) / 2, wide: wide - side - 44, high: high - head - 14, rows: 2, big: 104, small: 40, fill: out ? INK : '#8fa39e' });
      if (!tone) return;
      pen.strokeStyle = tone === 'yes' ? INK : PAPER; pen.lineWidth = 24; pen.lineCap = pen.lineJoin = 'round';
      const [x, y] = [side / 2, high / 2];
      pen.beginPath();
      if (tone === 'yes') { pen.moveTo(x - 38, y + 2); pen.lineTo(x - 10, y + 32); pen.lineTo(x + 40, y - 32); } else { pen.moveTo(x - 32, y - 32); pen.lineTo(x + 32, y + 32); pen.moveTo(x + 32, y - 32); pen.lineTo(x - 32, y + 32); }
      pen.stroke();
    }, { color: '#c9c6bd', emissiveIntensity: 0.06 });
    this.sign.mesh.position.z = 0.036;
    this.board.add(still([[block(4.02, 0.9, 0.06, 0.03), INK], ...[-1, 1].map((s): Bit => [new SphereGeometry(0.03, 8, 6), BRASS, { at: [s * 1.985, 0.42, 0.03] }, METAL])]), this.sign.mesh);
    this.board.position.copy(SIGN);
    this.board.rotation.x = -1.24;
    piece(SIGN, this.board);

    // ---- two trays, and somebody who looks at everything that lands in them
    const bar = (long: number, x: number, y: number, turn: number, lamp: number): Bit => [block(long, 0.05, 0.025, 0.012), CREAM, { at: [x, y, 0], turn: [0, 0, turn] }, lamp];
    const tray = (home: Vector3, color: string, sign: Bit[]) => [
      [block(0.66, 0.05, 0.62, 0.02), color, { at: [0, 0.03, 0] }], [block(0.56, 0.02, 0.5, 0), INK, { at: [0, 0.052, 0] }],
      ...[-1, 1].map((s): Bit => [block(0.05, 0.16, 0.62, 0.02), color, { at: [s * 0.31, 0.1, 0] }]), [block(0.66, 0.16, 0.05, 0.02), color, { at: [0, 0.1, -0.3] }], [block(0.66, 0.24, 0.05, 0.02), color, { at: [0, 0.11, 0.34], turn: [-0.5, 0, 0] }],
      ...sign.map(([shape, paint, where, glow]): Bit => { shape.rotateZ(where!.turn![2]); shape.translate(where!.at![0], where!.at![1], 0.03).rotateX(-0.5).translate(0, 0.115, 0.342); return [shape, paint, {}, glow]; }),
    ].map((bit): Bit => { const [shape, paint, where = {}, glow] = bit as Bit; const [x, y, z] = where.at ?? [0, 0, 0]; return [shape, paint, { ...where, at: [x + home.x, y, z + home.z] }, glow]; });
    this.beacon = new Beacon(paints);
    this.beacon.group.position.set(2.76, 0.36, 0.1);
    piece(at(2.16, 0, YES.z), still([
      ...tray(YES, MINT, [bar(0.09, -0.055, -0.02, -0.75, LAMP.here), bar(0.19, 0.035, 0.012, 0.85, LAMP.here)]), ...tray(NO, TOMATO, [bar(0.18, 0, 0, 0.78, LAMP.london), bar(0.18, 0, 0, -0.78, LAMP.london)]),
      [new CylinderGeometry(0.03, 0.05, 0.36, 10), STEEL, { at: [2.76, 0.18, 0.1] }, METAL],
    ]), this.beacon.group);
    this.judge = new Peg(paints, '#ffc83d', 'visor');
    this.judge.group.position.copy(JUDGE);
    this.judge.group.rotation.y = 0.5;
    piece(JUDGE, this.judge.group);

    // ---- what moves
    this.parcels = new Herd(build([
      [block(0.27, HALF * 2, 0.27, 0.03), '#ffffff', {}, COPY], [block(0.276, 0.256, 0.05, 0.01), PAPER], [block(0.05, 0.256, 0.276, 0.01), PAPER],
      ...[-1, 1].map((s): Bit => [new TorusGeometry(0.04, 0.014, 5, 12), PAPER, { at: [s * 0.042, HALF + 0.022, 0], turn: [0.5, 0, s * 0.5] }]),
    ]), paints.toy, 1);
    this.marks = new Herd(build([[new CylinderGeometry(0.036, 0.036, 0.012, 10), '#ffffff', {}, COPY]]), paints.toy, 10, false);
    this.cleats = new Herd(build([[block(0.045, 0.012, 0.41, 0), '#2f5a68']]), paints.toy, 24, false);
    for (let i = 0; i < 24; i++) this.cleats.take();
    this.tag = new Slate(0.66, 0.24, 256, (pen, wide, high, [text]) => {
      pen.fillStyle = INK; pen.beginPath(); pen.roundRect(2, 2, wide - 4, high - 4, 20); pen.fill();
      write(pen, text, { x: wide / 2, y: high / 2, wide: wide - 26, high: high - 12, rows: 2, big: 52, small: 28, fill: PAPER, font: TALK, weight: 800 });
    }, { alphaTest: 0.5, emissiveIntensity: 0.3 });
    this.tag.mesh.visible = false;
    this.tag.mesh.rotation.set(-0.3, 0.2, 0);
    this.group.add(this.parcels.mesh, this.marks.mesh, this.cleats.mesh, this.tag.mesh);
    this.touch.push({ part: hitbox(0.7, 1.2, 1, at(PIPE.x - 0.05, 0.6, LINE - 0.1), this.group), id: 'go' });
    this.parcel = this.parcels.take();
    this.learn(['', '', '', '']);
    this.clear();
  }

  /** The steps of this mission. Which toys do the work, and in which order, comes from their names. */
  private learn(steps: string[]) {
    const names = steps.slice(0, 5).map((name) => name.replace(/\.\w+$/, '').replace(/[-_]+/g, ' ').trim()), next = names.join('\n');
    if (!names.length || next === this.known) return;
    this.known = next;
    let n = 7;
    for (const letter of next) n = (n * 31 + letter.charCodeAt(0)) % 9973;
    const many = names.length, start = n % 5, step = 1 + (n % 4);
    for (const toy of this.toys) { toy.clear(); toy.group.visible = false; }
    this.line = names.map((_, i) => this.toys[(start + i * step) % 5]);
    this.line.forEach((toy, i) => { toy.stand(spotOf(i, many), GAPS[many]); toy.group.visible = true; });
    this.names.say(...names);
  }

  // ------------------------------------------------------------------ the show

  play(e: Trace, long: number) {
    if (e.name === 'press' && e.id === 'go') return this.tidy();
    if (e.name === 'load') { this.news = e.text ?? ''; this.tidy(); this.judge.hop(); return; }
    if (e.name === 'feed') return this.feed(e.text ?? '', long);
    if (e.name === 'work') return this.work(e.by ?? 0, e.text ?? '', long);
    if (e.name === 'fall') return this.work(e.by ?? 0, null, long);
    if (e.name === 'done') return this.done(e.text ?? '', Boolean(e.ok), long);
  }

  /** The last try is over: flags down, trays empty. */
  private tidy() {
    const { parcel } = this, { show, puffs } = this.bench;
    for (const toy of this.line) { toy.jam = false; toy.lower(false); }
    show.drop(parcel);
    if (parcel.live && !show.still) puffs.spray({ at: [parcel.at.x, parcel.at.y, parcel.at.z], count: 7, color: [PAPER, '#c9d6d0'], speed: 0.6, up: 0.7, size: 0.05, grow: 1, fall: 0.5, long: 0.5 });
    this.hide();
    this.tell('', '', false);
  }
  private hide() { this.parcel.live = false; this.place = 'none'; this.marked = 0; this.tag.mesh.visible = false; }

  /** A new parcel falls out of the pipe. It carries what goes in. */
  private feed(text: string, long: number) {
    const { parcel } = this, { show } = this.bench;
    this.hide();
    this.place = '';
    parcel.live = true;
    parcel.size = parcel.tall = 1;
    parcel.turn.set(0, 0, 0);
    parcel.at.set(FROM + 0.06, REST, LINE);
    this.hot.copy(parcel.at);
    this.judge.look = parcel.at;
    for (const { peg } of this.line) if (peg) peg.look = parcel.at;
    if (text) { this.tag.say(text); this.tag.mesh.visible = true; }
    sound('pop');
    if (show.still) return;
    show.run(parcel, Math.max(0.2, long * 0.8), (t) => { parcel.at.y = mix(0.84, REST, bounce(t)); parcel.tall = 1 + 0.25 * Math.sin(t * Math.PI) * (1 - t); }, () => { parcel.tall = 1; });
  }

  /** The belt brings it to the next station, and the station hits. Without a text the station breaks down. */
  private work(i: number, text: string | null, long: number) {
    const { parcel, line } = this, { show, puffs } = this.bench, toy = line[i];
    if (!toy) return;
    this.place = '';
    parcel.live = true;
    parcel.at.y = REST;
    parcel.at.z = LINE;
    const { x } = toy.group.position;
    const end = () => {
      for (const other of line) other.big.goal = other === toy ? 1.22 : 1;
      if (text === null) { this.stop(toy); return; }
      this.marked = i + 1;
      toy.raise(text, false);
    };
    if (show.still) { this.roll(x); this.tag.mesh.visible = false; end(); return; }
    const from = parcel.at.x;
    show.run(parcel, long * 0.4, (t) => { this.roll(mix(from, x, smooth(t))); parcel.turn.z = -0.09 * Math.sin(t * Math.PI); }, () => { parcel.turn.z = 0; });
    toy.busy = true;
    show.run(toy, long * 0.46, (t) => { toy.hit = t < 0.45 ? smooth(t / 0.45) : 1 - smooth((t - 0.45) / 0.55); toy.toy.feel?.(parcel, toy.hit); }, () => { toy.hit = 0; toy.busy = false; parcel.turn.set(0, 0, 0); parcel.at.z = LINE; parcel.tall = 1; }, long * 0.38);
    show.after(long * 0.58, () => {
      sound(toy.toy.sound, 0.8);
      toy.peg?.stamp();
      toy.jump.kick(3.4);
      this.tag.mesh.visible = false;
      puffs.spray({ at: [x, REST + 0.14, LINE + 0.1], count: 8, color: toy.toy.dust, speed: 0.9, up: 0.9, size: 0.035, fall: 3, long: 0.5, spread: 0.16 });
      end();
    });
  }
  private roll(x: number) { this.travel += x - this.parcel.at.x; this.parcel.at.x = x; this.hot.copy(this.parcel.at); }

  /** This step does not work at all. */
  private stop(toy: Station) {
    toy.jam = true;
    toy.jump.kick(9);
    toy.raise(STOPPED, false);
    this.judge.jolt();
    this.damage.set(toy.group.position.x, 0.62, LINE + 0.1);
    this.hot.copy(this.damage);
    sound('fall', 1.6);
  }

  /** Off the belt and into the green or the red tray. */
  private done(text: string, ok: boolean, long: number) {
    const { parcel } = this, { show, puffs } = this.bench, tray = ok ? YES : NO;
    for (const { big } of this.line) big.goal = 1;
    this.damage.set(NO.x, 0.34, NO.z);
    const land = () => { this.put(ok ? 'yes' : 'no'); if (ok) this.judge.hop(); else this.judge.jolt(); };
    if (show.still) { land(); this.tell(this.news, text, ok); return; }
    this.place = '';
    const from = parcel.at.x;
    show.run(parcel, Math.max(0.5, long), (t) => {
      const u = clamp(t / 0.42), v = clamp((t - 0.42) / 0.58);
      if (!v) { this.roll(mix(from, TO, u * u)); return; }
      parcel.at.set(mix(TO, tray.x, v), mix(REST, 0.06 + HALF, v) + Math.sin(v * Math.PI) * 0.62, mix(LINE, tray.z, v));
      parcel.turn.set(v * Math.PI * 2, 0.3 * v, 0);
      this.hot.copy(parcel.at);
    }, () => { land(); sound(ok ? 'parcel' : 'bump'); puffs.spray({ at: [tray.x, 0.2, tray.z], count: 10, color: ok ? ['#8ff0cf', PAPER] : ['#ff9a80', PAPER], speed: 0.9, up: 1, size: 0.035, fall: 3, long: 0.6, spread: 0.2 }); });
    show.after(Math.max(0.5, long) * 0.8, () => this.tell(this.news, text, ok));
  }

  /** The sign turns over and says what came out. */
  private tell(news: string, out: string, ok: boolean) {
    const { show } = this.bench, words = [news || this.news, out, out ? (ok ? 'yes' : 'no') : ''];
    show.finish(this.board);
    if (show.still || !out) { this.sign.say(...words); return; }
    sound('knock', 0.5);
    show.run(this.board, 0.3, (t) => { if (t > 0.5) this.sign.say(...words); this.board.scale.y = Math.max(0.04, Math.abs(1 - (t > 0.5 ? pop((t - 0.5) * 2) * 0.5 + 0.5 : t) * 2)); }, () => { this.sign.say(...words); this.board.scale.y = 1; });
  }

  // ------------------------------------------------------------------ the truth

  note(table: Table) { if (table.kind === 'case') { this.learn(table.steps); this.parcel.color.set(BOXES[[...table.thing].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % BOXES.length]); } }
  lay(table: Table | null, now: boolean) {
    const truth: Truth = table?.kind === 'case' ? table : EMPTY;
    if (table) this.note(table);
    const { line } = this;
    line.forEach((toy, i) => { toy.raise(truth.stuck === i ? STOPPED : truth.values[i] ?? '', now); toy.jam = truth.stuck === i; });
    this.marked = truth.values.length;
    this.put(truth.out !== null ? (truth.ok ? 'yes' : 'no') : truth.stuck !== null ? `at:${truth.stuck}` : truth.at >= 0 ? `at:${truth.at}` : 'none');
    if (truth.stuck !== null && line[truth.stuck]) this.damage.set(line[truth.stuck].group.position.x, 0.62, LINE + 0.1); else this.damage.set(NO.x, 0.34, NO.z);
    if (this.bench.show.busy) return;
    this.sign.say(this.news, truth.out ?? '', truth.out === null ? '' : truth.ok ? 'yes' : 'no');
  }
  /** Lays the parcel where it belongs, without a show. */
  private put(place: string) {
    if (place === this.place) return;
    const { parcel, line } = this;
    this.place = place;
    this.tag.mesh.visible = false;
    parcel.live = place !== 'none';
    parcel.size = parcel.tall = 1;
    parcel.turn.set(0, 0, 0);
    if (!parcel.live) return;
    const tray = place === 'yes' ? YES : place === 'no' ? NO : null;
    if (tray) { parcel.at.set(tray.x, 0.06 + HALF, tray.z); parcel.turn.y = 0.3; } else parcel.at.set(line[Number(place.slice(3))]?.group.position.x ?? 0, REST, LINE);
    this.hot.copy(parcel.at);
    this.judge.look = parcel.at;
  }
  clear() {
    const { show } = this.bench;
    show.drop(this.parcel);
    show.drop(this.board);
    this.board.scale.y = 1;
    for (const toy of this.line) toy.clear();
    this.hide();
    this.news = '';
    this.sign.say('', '', '');
    this.judge.look = null;
  }
  loose() { for (const toy of this.line) toy.lower(false); return this.parcel.live ? [this.parcel] : []; }
  rough() { /* Its levers spring back. What they bring is told as `load`. */ }
  harm(table: Table | null) { return table?.kind === 'case' && (table.ok === false || table.stuck !== null); }
  alarm(on: boolean) { this.beacon.on = on; if (on) this.judge.jolt(); }
  crash(on: boolean) { if (on) for (const toy of this.line) toy.jump.kick(6); }
  spill() { for (const toy of this.line) toy.jump.kick(3); }

  // ------------------------------------------------------------------ every picture

  update(dt: number, time: number) {
    const { bench, parcel, line } = this;
    const { lights, blobs, show, paints, puffs } = bench;
    for (const toy of line) toy.update(dt, time);
    this.judge.update(dt, time);
    this.beacon.update(dt, time, show.still);

    // A station that broke down smokes until somebody helps.
    const jam = line.find((toy) => toy.jam);
    this.smoke -= dt;
    if (jam && this.smoke < 0 && !show.still) { this.smoke = 0.24; puffs.spray({ at: [jam.group.position.x + 0.3, 0.74, LINE], count: 2, color: ['#5d6d74', '#3d4c53', '#82929a'], speed: 0.2, up: 0.8, size: 0.075, grow: 1.6, fall: -0.4, long: 1.3, spread: 0.12 }); }

    this.cleats.all.forEach((cleat, i) => { cleat.at.set(FROM + ((((i * LONG) / 24 + this.travel) % LONG) + LONG) % LONG, BELT + 0.002, LINE); });
    this.parcels.draw();
    this.marks.all.forEach((mark, i) => {
      // One mark for every station that is done: on its lid, and on the side you see.
      const n = i % 5, front = i > 4;
      mark.live = parcel.live && n < this.marked;
      if (!mark.live) return;
      mark.color.set(line[n]?.toy.color ?? PAPER);
      mark.at.copy(front ? LOW[n] : TOP[n]).applyMatrix4(parcel.matrix);
      mark.turn.copy(parcel.turn);
      if (front) mark.turn.x += LYING;
      mark.size = parcel.size;
    });
    this.marks.draw();
    this.cleats.draw();
    if (this.tag.mesh.visible) this.tag.mesh.position.set(parcel.at.x + 0.12, parcel.at.y + 0.42, parcel.at.z + 0.16);

    const { lamps, power } = paints, ease = 1 - Math.exp(-9 * dt), { place } = this;
    lamps[LAMP.here] = mix(lamps[LAMP.here], place === 'yes' ? 1.3 : 0.4, ease);
    lamps[LAMP.london] = mix(lamps[LAMP.london], place === 'no' ? 1.3 : 0.4, ease);
    const oven = line.find(({ toy }) => toy === TOYS[4]);
    lamps[LAMP.hut] = mix(lamps[LAMP.hut], oven?.busy ? 1.4 : 0.5 + 0.1 * Math.sin(time * 5), ease);
    if (oven?.busy) lights.glow(oven.group.position.x, 0.45, LINE + 0.34, 0.8, WARM, 0.6 * power.value);
    if (place === 'yes' || place === 'no') { const tray = place === 'yes' ? YES : NO; lights.glow(tray.x, 0.16, tray.z + 0.2, 1, place === 'yes' ? GREEN : RED, 0.32 * power.value); }
    if (this.beacon.on) lights.glow(2.76, 0.44, 0.12, 1.2, RED, 0.45 + 0.3 * (show.still ? 1 : 0.5 + 0.5 * Math.sin(time * 12)));

    blobs.put(PIPE.x, 0, LINE - 0.4, 0.8, 0.8);
    for (let i = 0; i < 5; i++) blobs.put(-2 + i, 0, LINE + 0.4, 1.4, 0.5);
    for (const x of [-2, -0.8, 0.4]) blobs.put(x, 0, SIGN.z + 0.2, 1.7, 0.9);
    for (const { x, z } of [YES, NO]) blobs.put(x, 0, z, 0.95, 0.95);
    blobs.put(JUDGE.x, 0, JUDGE.z, 0.42);
  }
}

const BOXES = ['#ff9f6b', '#5fb7e8', '#f2b84b', '#9ccf6a', '#e58bb5'];
/** Where the marks sit on a parcel: around the bow, and along the front. */
const TOP = [at(-0.085, HALF, -0.085), at(0.085, HALF, -0.085), at(0.085, HALF, 0.085), at(-0.085, HALF, 0.085), at(0, HALF, 0.1)];
const LOW = [at(-0.085, 0.07, 0.136), at(0.085, 0.07, 0.136), at(-0.085, -0.02, 0.136), at(0.085, -0.02, 0.136), at(-0.085, -0.09, 0.136)];
const spotOf = (i: number, many: number) => (i - (many - 1) / 2) * (GAPS[many] ?? 1);
