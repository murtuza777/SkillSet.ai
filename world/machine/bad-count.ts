import { BoxGeometry, Color, ConeGeometry, CylinderGeometry, Group, Mesh, SphereGeometry, TorusGeometry, Vector3, type Object3D } from 'three';

import type { Stop, Table, Trace } from '@/game/types';
import { sound } from '@/ui/sound';

import { build, turned, type Bit } from '../shapes';
import type { Bench, Family, Key, Pull } from './family';
import { Folk } from './folk';
import { COPY, CREAM, INK, METAL, PAPER, STEEL, TEAL, WOOD, dayColor } from './paint';
import { Beacon, dashes, greens, hitbox, mat } from './parts';
import { Peg } from './peg';
import { block, chance, clamp, Herd, mix, out, pop, smooth, Spring, type Thing } from './tools';
import type { Sign, Word } from './words';

const at = (x: number, y: number, z: number) => new Vector3(x, y, z);
type Truth = Extract<Table, { kind: 'bad-count' }>;
type Hand = NonNullable<Truth['hand']>;

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const ICE = '#35d6f2', FROST = '#c8f6ff', WAFFLE = '#d99a4e', QUILL = '#6f9bff', TILL = '#ff9f6b', CARD = '#7d84e8';
const WARM = new Color('#ffb04a'), COOL = new Color('#7fe6ff'), RED = new Color('#ff5a3c');

const REGISTER = at(-2.46, 0, -0.78), TERMINAL = at(-2.46, 0, 0.5), BOWL = at(-1.55, 0, -0.6), BIN = at(-1.55, 0, 0.32), TRAY = at(0.14, 0, 0.74), KIOSK = at(2.38, 0, -0.82), CAKE = at(2.3, 0, 0.62);
/** Seven cones in a row, and how far they are apart. */
const ROW = at(-0.97, 0, -0.78), GAP = 0.412, RIM = 0.43;
const coneX = (i: number) => ROW.x + i * GAP;
/** One scoop stands for this many cones sold. The same for every tower, so they can be compared. */
const SCOOP = 5, STEP = 0.054;
/** The sloping front of the row: 0 is its top, 1 its foot. */
const SLOPE = 0.98;
const slope = (d: number, off = 0.012) => ({ y: 0.27 - 0.24 * d + off * Math.sin(SLOPE), z: ROW.z + 0.24 + 0.36 * d + off * Math.cos(SLOPE) });
/** One slip of paper in the bowl stands for many sales. */
const slips = (sales: number) => clamp(Math.round(sales / 17), 2, 28);
const SEAT = at(BOWL.x, 0.56, BOWL.z), CUP = (week: number) => TRAY.x - 0.5 + week * 0.37;

/** Scoops on top of each other. Their height is the number, so nobody has to believe the number. */
class Tower {
  shown = 0;
  /** The brush has taken it away. */
  free = false;
  readonly wobble = new Spring(0, 0, 90, 3.4);
  private scoops: Thing[];

  constructor(herd: Herd, most: number, readonly at: Vector3, private size = 1) {
    this.scoops = Array.from({ length: most }, () => herd.take());
    for (const scoop of this.scoops) scoop.size = 0;
  }
  dress(color: string) {
    const main = new Color(color), pale = main.clone().lerp(new Color('#fff6e0'), 0.34);
    this.scoops.forEach((scoop, i) => scoop.color.copy(i % 2 ? pale : main));
  }
  /** How high it is now. */
  get high() { return (Math.min(this.shown, this.scoops.length * SCOOP) / SCOOP) * STEP * this.size; }
  get seen() { return this.scoops.filter(({ size }) => size > 0.001); }

  update(dt: number, time: number, still: boolean) {
    if (this.free) return;
    const { size, scoops, high } = this, many = Math.min(scoops.length, this.shown / SCOOP);
    // A high tower never stands quite still.
    const lean = this.wobble.update(dt) * 0.03 + (still ? 0 : Math.sin(time * 1.7 + this.at.x * 3) * clamp(high - 0.45) * 0.055);
    for (let i = 0; i < scoops.length; i++) {
      const scoop = scoops[i], part = clamp(many - i);
      scoop.size = part <= 0.01 ? 0 : size * (0.5 + 0.5 * part);
      if (!scoop.size) continue;
      const y = Math.max(0, i - 1 + part) * STEP * size, far = y / size;
      scoop.at.set(this.at.x + (chance(i * 3 + this.at.x) - 0.5) * 0.022 * size + lean * far * far, this.at.y + y, this.at.z + (chance(i * 7 + this.at.x) - 0.5) * 0.018 * size);
      scoop.turn.set(0, i * 2.4, -lean * far * 1.4);
    }
  }
}

/** A number made of digits. Every digit is painted once, so a hundred numbers cost ten small pictures. */
class Count {
  private digits: Word[] = [];
  now = '';
  constructor(private bench: Bench, private at: Vector3, private turn: number, private high: number) {}
  say(count: number | null) {
    const next = count === null ? '' : String(Math.round(count));
    if (next === this.now) return;
    this.now = next;
    for (const digit of this.digits) digit.live = false;
    this.digits = [...next].map((digit, i) => {
      const word = this.bench.words.take(`digit:${digit}`, this.high * 2, this.high);
      word.at.set(this.at.x + (i - (next.length - 1) / 2) * this.high * 0.64, this.at.y, this.at.z);
      word.turn.set(this.turn, 0, 0);
      return word;
    });
    const mine = this.digits;
    if (mine.length) this.bench.show.run(this, 0.24, (t) => { for (const digit of mine) digit.size = this.bench.show.still ? 1 : pop(t); });
  }
  /** All writing was wiped off the table. */
  forget() { this.now = ''; this.digits = []; }
}

/** "The report says close on Mondays." Receipts become scoops, and seven towers show what the report believes. */
export class BadCount implements Family {
  readonly id = 'bad-count' as const;
  readonly group = new Group();
  readonly pieces: Object3D[] = [];
  readonly keys: Key[] = [
    { id: 'report', color: '#ffc83d', x: -2.36, v: 0.29, r: 0.21, label: 'MAKE THE:REPORT' },
    { id: 'hand-mon', color: dayColor('Mon'), x: -1.76, v: 0.29, r: 0.17, label: 'COUNT:MONDAYS' },
    { id: 'hand-wed', color: dayColor('Wed'), x: -1.19, v: 0.29, r: 0.17, label: 'COUNT:WEDNESDAYS' },
  ];
  readonly pulls: Pull[] = [
    { id: 'off', x: -0.62, color: TILL, label: 'TILL OFF:2 MONDAYS' },
    { id: 'cards', x: -0.07, color: CARD, label: 'PEOPLE PAY:BY CARD' },
    { id: 'wedding', x: 0.48, color: '#fff0cf', label: 'WEDDING:ORDERS 400' },
    { id: 'rain', x: 1.03, color: '#8fa5ad', label: 'RAIN ON:3 TUESDAYS' },
  ];
  readonly spots: Partial<Record<Stop, Vector3>> = { till: at(REGISTER.x, 0.6, REGISTER.z), card: at(TERMINAL.x, 0.5, TERMINAL.z), pile: at(BOWL.x, 0.8, BOWL.z), sign: at(KIOSK.x, 1.1, KIOSK.z), tray: at(TRAY.x, 0.4, TRAY.z) };
  readonly damage = at(KIOSK.x - 0.08, 1.02, KIOSK.z + 0.22);
  readonly hot = at(BOWL.x, 0.6, BOWL.z);
  readonly touch: Family['touch'] = [];

  private scoops: Herd;
  private balls: Herd;
  private papers: Herd;
  private drops: Herd;
  private towers: Tower[];
  private cups: Tower[];
  private counts: Count[];
  private weeks: Count[];
  private byHand: Count;
  private tags: Word[] = [];
  private handDay: Sign;
  private advice: Sign;
  private says = '';
  private counted: Hand | null = null;
  private pile: Thing[] = [];
  private board = new Group();
  private drawer: Mesh;
  private register = new Group();
  private terminal = new Group();
  private maker = new Group();
  private offs = new Group();
  private cake = new Group();
  private cloud = new Group();
  private june: Folk;
  private helper: Peg;
  private beacon: Beacon;
  private jump = new Spring(1, 1, 320, 11);
  private ring = new Spring(1, 1, 380, 12);
  private beep = new Spring(1, 1, 380, 12);
  private seen = { off: new Spring(0, 0, 190, 13), cards: new Spring(0, 0, 190, 13), wedding: new Spring(0, 0, 190, 13), rain: new Spring(0, 0, 190, 13) };
  private work = 0;
  private dead = false;

  constructor(private bench: Bench) {
    const { paints, kit, words } = bench;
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
    const lying = Math.PI / 2;

    const ways = still([
      ...dashes([at(-2.12, 0, -0.7), at(-1.9, 0, -0.64)], '#f0b58c', 0.045),
      ...dashes([at(-2.2, 0, 0.3), at(-1.95, 0, 0.05), at(-1.75, 0, -0.24)], '#a9aef2', 0.045),
      ...dashes([at(1.95, 0, -0.28), at(1.98, 0, 0.1), at(1.7, 0, 0.42)], '#7fd3e4', 0.045),
      mat(REGISTER.x, REGISTER.z + 0.04, 0.86, 0.86), mat(TERMINAL.x, TERMINAL.z + 0.02, 0.7, 0.8), mat(BOWL.x, BOWL.z, 0.86, 0.8), mat(TRAY.x + 0.06, TRAY.z, 2.62, 0.86), mat(KIOSK.x, KIOSK.z + 0.06, 1.24, 1.22, '#e3c98f'), mat(CAKE.x, CAKE.z, 0.92, 0.86),
    ]);
    ways.castShadow = false;
    piece(at(0, 0, 0), ways, greens(kit.assets, paints, [['bush', -2.86, -1.26, 0.9, 0], ['bush', -1.98, -1.32, 0.8, 1], ['bush', 1.76, -1.32, 0.9, 2], ['tree_single_B', -1.62, -1.26, 0.42, 0], ['bush', 2.88, 1.18, 0.8, 1]]));

    // ---- the till: sells, rings, and writes one receipt for every sale
    this.drawer = still([[block(0.6, 0.12, 0.46, 0.02), '#c96f45', { at: [0, 0.09, 0.02] }], [block(0.2, 0.03, 0.03, 0.01), STEEL, { at: [0, 0.09, 0.262] }, METAL], [block(0.52, 0.02, 0.36, 0), INK, { at: [0, 0.151, 0.02] }], ...[0, 1, 2, 3].map((i): Bit => [new CylinderGeometry(0.045, 0.045, 0.03, 12), i % 2 ? '#ffd97a' : STEEL, { at: [-0.18 + i * 0.12, 0.165, 0.1] }, METAL])]);
    this.register.add(still([
      [block(0.68, 0.17, 0.54, 0.03), TILL, { at: [0, 0.095, -0.01] }],
      [block(0.6, 0.24, 0.32, 0.05), TILL, { at: [0, 0.28, -0.08] }],
      [block(0.54, 0.03, 0.3, 0.02), CREAM, { at: [0, 0.27, 0.12], turn: [0.62, 0, 0] }],
      ...Array.from({ length: 12 }, (_, i): Bit => { const row = Math.floor(i / 4), d = (row - 1) * 0.085; return [new CylinderGeometry(0.028, 0.032, 0.03, 10), ['#ffc83d', ICE, PAPER][row], { at: [(i % 4) * 0.115 - 0.17, 0.292 - d * 0.58, 0.13 + d * 0.81], turn: [0.62, 0, 0] }]; }),
      [new CylinderGeometry(0.035, 0.035, 0.12, 10), STEEL, { at: [0.16, 0.44, -0.12] }, METAL],
      [block(0.38, 0.2, 0.08, 0.02), INK, { at: [0.12, 0.56, -0.12] }],
      [block(0.18, 0.05, 0.1, 0.02), INK, { at: [-0.18, 0.41, -0.1] }],
      [block(0.13, 0.12, 0.006, 0), PAPER, { at: [-0.18, 0.46, -0.1], turn: [-0.15, 0, 0] }],
    ]), this.drawer);
    this.register.position.copy(REGISTER);
    const window_ = words.sign('tape:TILL', 0.34, 0.17);
    window_.position.set(0.12, 0.56, -0.074);
    this.register.add(window_);
    // Two Mondays with nothing on them.
    const page = (x: number) => { const sheet = new Mesh(words.plate('day:Mon', 0.44), words.paint); sheet.position.set(x, 0.24, 0); sheet.rotation.set(-0.3, 0, 0); return sheet; };
    this.offs.add(page(-0.23), page(0.23), still([-0.23, 0.23].flatMap((x): Bit[] => [[block(0.46, 0.04, 0.02, 0.008), INK, { at: [x, 0.23, 0.025], turn: [-0.3, 0, 0.42] }], [block(0.3, 0.04, 0.16, 0.015), WOOD, { at: [x, 0.09, 0.03] }]])));
    this.offs.position.set(REGISTER.x, 0, REGISTER.z + 0.56);
    piece(REGISTER, this.register, this.offs);

    // ---- the card machine keeps a list of its own. It comes out when people pay by card
    this.terminal.add(still([
      [block(0.46, 0.07, 0.6, 0.03), INK, { at: [0, 0.035, 0.02] }],
      [block(0.4, 0.13, 0.62, 0.05), CARD, { at: [0, 0.17, 0], turn: [0.38, 0, 0] }],
      [block(0.32, 0.02, 0.17, 0.01), '#123e50', { at: [0, 0.312, -0.145], turn: [0.38, 0, 0] }],
      ...Array.from({ length: 9 }, (_, i): Bit => { const d = 0.03 + Math.floor(i / 3) * 0.085; return [block(0.085, 0.03, 0.055, 0.01), i === 8 ? '#5fd6b0' : PAPER, { at: [((i % 3) - 1) * 0.11, 0.245 - d * 0.38, 0.0 + d * 0.93], turn: [0.38, 0, 0] }]; }),
      [block(0.26, 0.012, 0.2, 0.01), '#ffc83d', { at: [0, 0.3, -0.33], turn: [0.38, 0, 0] }],
      [block(0.26, 0.014, 0.04, 0), INK, { at: [0, 0.316, -0.36], turn: [0.38, 0, 0] }],
    ]));
    this.terminal.position.copy(TERMINAL);
    piece(TERMINAL, this.terminal);

    // ---- the report maker: a bowl for all receipts, and a spout for the scoops
    this.maker.add(still([
      [block(0.7, 0.07, 0.6, 0.03), INK, { at: [0, 0.035, 0] }],
      [block(0.6, 0.38, 0.48, 0.07), QUILL, { at: [0, 0.25, 0] }],
      [block(0.4, 0.17, 0.03, 0.02), INK, { at: [0, 0.27, 0.24] }],
      ...[0.045, -0.045].map((y): Bit => [block(0.13, 0.026, 0.012, 0.004), PAPER, { at: [-0.1, 0.27 + y * 0.7, 0.258] }]),
      [new TorusGeometry(0.27, 0.03, 7, 24), STEEL, { at: [0, 0.45, 0], turn: [lying, 0, 0] }, METAL],
      [new CylinderGeometry(0.05, 0.05, 0.2, 10), STEEL, { at: [0.33, 0.36, 0], turn: [0, 0, lying - 0.5] }, METAL],
      [new CylinderGeometry(0.075, 0.055, 0.06, 12), STEEL, { at: [0.43, 0.42, 0], turn: [0, 0, lying - 0.5 + Math.PI] }, METAL],
    ]));
    const glass = new Mesh(turned([[0.16, 0], [0.26, 0.06], [0.305, 0.17], [0.3, 0.28], [0.33, 0.33]], 26), paints.glass);
    glass.position.y = 0.45;
    glass.renderOrder = 3;
    this.maker.add(glass);
    this.maker.position.copy(BOWL);
    piece(BOWL, this.maker);
    const bin = still([
      [turned([[0, 0.012], [0.13, 0.012], [0.17, 0.27], [0.19, 0.27], [0.15, 0], [0, 0]].reverse() as [number, number][], 16), TEAL],
      [new TorusGeometry(0.18, 0.014, 5, 20), CREAM, { at: [0, 0.27, 0], turn: [lying, 0, 0] }],
      [new SphereGeometry(0.07, 7, 5), PAPER, { at: [-0.05, 0.2, 0.03] }], [new SphereGeometry(0.06, 7, 5), CREAM, { at: [0.07, 0.19, -0.02] }],
    ], BIN);
    piece(BIN, bin);

    // ---- seven cones in a rack, one for each day
    const middle = coneX(3), long = GAP * 7 + 0.06, edge = slope(0.5, -0.026);
    const rack = still([
      [block(long, 0.26, 0.4, 0.03), WOOD, { at: [middle, 0.13, ROW.z] }],
      [block(long, 0.04, 0.47, 0.015), '#b98a55', { at: [middle, edge.y, edge.z], turn: [Math.PI / 2 - SLOPE, 0, 0] }],
      ...[-1, 1].map((s): Bit => [new CylinderGeometry(0.035, 0.035, 0.34, 10), TEAL, { at: [middle + s * (long / 2 - 0.01), 0.17, ROW.z + 0.17] }]),
      ...DAYS.map((_, i): Bit => { const { y, z } = slope(0.75, 0.002); return [block(0.385, 0.014, 0.19, 0.01), INK, { at: [coneX(i), y, z], turn: [Math.PI / 2 - SLOPE, 0, 0] }]; }),
      ...DAYS.flatMap((_, i): Bit[] => [
        [new CylinderGeometry(0.155, 0.075, 0.26, 16), WAFFLE, { at: [coneX(i), RIM - 0.13, ROW.z] }],
        [new TorusGeometry(0.155, 0.017, 6, 18), '#e8b26c', { at: [coneX(i), RIM - 0.01, ROW.z], turn: [lying, 0, 0] }],
        [new TorusGeometry(0.133, 0.009, 4, 16), '#b87a35', { at: [coneX(i), RIM - 0.08, ROW.z], turn: [lying, 0, 0] }],
        ...[0, 1, 2, 3, 4, 5].map((k): Bit => { const a = k * 1.047; return [new BoxGeometry(0.012, 0.17, 0.012), '#b87a35', { at: [coneX(i) + Math.sin(a) * 0.137, RIM - 0.085, ROW.z + Math.cos(a) * 0.137] }]; }),
      ]),
    ]);
    const plates = words.signs(DAYS.map((day, i) => { const { y, z } = slope(0.26); return words.plate(`day:${day}`, 0.385, 0.19).rotateX(-SLOPE).translate(coneX(i), y, z); }));
    piece(at(middle, 0, ROW.z), rack, plates);
    this.counts = DAYS.map((_, i) => { const { y, z } = slope(0.75, 0.02); return new Count(bench, at(coneX(i), y, z), -SLOPE, 0.165); });

    // ---- June counts one day by hand: four weeks, four cups, nothing left out
    const tray = still([
      [block(2.5, 0.05, 0.62, 0.025), WOOD, { at: [TRAY.x + 0.06, 0.035, TRAY.z] }],
      ...[0, 1, 2, 3].flatMap((i): Bit[] => [
        [new CylinderGeometry(0.135, 0.105, 0.15, 16), FROST, { at: [CUP(i), 0.13, TRAY.z - 0.06] }],
        [new CylinderGeometry(0.138, 0.128, 0.045, 16), ICE, { at: [CUP(i), 0.16, TRAY.z - 0.06] }],
        [block(0.32, 0.014, 0.15, 0.01), INK, { at: [CUP(i), 0.095, TRAY.z + 0.2], turn: [0.6, 0, 0] }],
      ]),
      [block(0.44, 0.3, 0.05, 0.02), INK, { at: [TRAY.x + 1.04, 0.22, TRAY.z - 0.02], turn: [-0.35, 0, 0] }],
      [block(0.05, 0.03, 0.3, 0.01), TEAL, { at: [TRAY.x + 1.04, 0.07, TRAY.z - 0.08] }],
      ...[0.03, -0.03].map((z): Bit => [block(0.1, 0.02, 0.024, 0.004), INK, { at: [TRAY.x + 0.76, 0.07, TRAY.z + z] }]),
    ]);
    const label = new Mesh(words.plate('tape:BY HAND', 0.44, 0.17), words.paint);
    label.position.set(TRAY.x + 1.04, 0.44, TRAY.z - 0.1);
    label.rotation.x = -0.35;
    this.handDay = words.sign('day:', 0.4, 0.2);
    this.handDay.position.set(TRAY.x - 0.93, 0.2, TRAY.z + 0.04);
    this.handDay.rotation.set(-0.5, 0.12, 0);
    piece(TRAY, tray, label, this.handDay);
    this.weeks = [0, 1, 2, 3].map((i) => new Count(bench, at(CUP(i), 0.109, TRAY.z + 0.209), -0.97, 0.13));
    this.byHand = new Count(bench, at(TRAY.x + 1.04, 0.235, TRAY.z + 0.014), -0.35, 0.24);
    this.touch.push({ part: hitbox(1.7, 0.4, 0.6, at(TRAY.x + 0.05, 0.2, TRAY.z), this.group), id: 'hand-mon' });

    // ---- the kiosk, with the sign that does what the report says
    const stripes = 8, wide = 1.02;
    const kiosk = still([
      [block(1.08, 0.06, 0.74, 0.02), CREAM, { at: [0, 0.03, 0] }],
      [block(0.98, 0.32, 0.56, 0.04), '#1ba9c6', { at: [0, 0.2, 0] }],
      ...[-1, 0, 1].map((i): Bit => [block(0.26, 0.2, 0.02, 0.02), FROST, { at: [i * 0.31, 0.2, 0.28] }]),
      [block(1.06, 0.05, 0.66, 0.02), WOOD, { at: [0, 0.38, 0.02] }],
      [block(0.94, 0.5, 0.05, 0.02), '#0d6f94', { at: [0, 0.62, -0.25] }],
      ...[-1, 1].map((s): Bit => [new CylinderGeometry(0.022, 0.022, 0.44, 8), CREAM, { at: [s * 0.47, 0.6, 0.26] }]),
      ...Array.from({ length: stripes }, (_, i): Bit => [block(wide / stripes + 0.004, 0.035, 0.7, 0.012), i % 2 ? CREAM : ICE, { at: [((i + 0.5) / stripes - 0.5) * wide, 0.855, 0.03], turn: [0.16, 0, 0] }]),
      ...Array.from({ length: stripes }, (_, i): Bit => [new CylinderGeometry(wide / stripes / 2, wide / stripes / 2, 0.03, 10), i % 2 ? CREAM : ICE, { at: [((i + 0.5) / stripes - 0.5) * wide, 0.79, 0.385], turn: [lying, 0, 0] }]),
      ...[-0.36, 0.2].map((x): Bit => [new CylinderGeometry(0.018, 0.018, 0.24, 8), STEEL, { at: [x, 0.94, 0.1] }, METAL]),
      // Small tubs on the counter.
      ...['#ff9f6b', '#5fd6b0', '#b08cff'].map((color, i): Bit => [new CylinderGeometry(0.055, 0.045, 0.07, 12), color, { at: [0.2 + i * 0.12, 0.44, 0.2] }]),
      // And a cone that is a little too big.
      [new ConeGeometry(0.105, 0.36, 14), WAFFLE, { at: [0.4, 1.05, -0.04], turn: [Math.PI, 0, 0] }],
      [new SphereGeometry(0.115, 14, 9), '#ffb3cf', { at: [0.4, 1.27, -0.04] }],
      [new SphereGeometry(0.095, 14, 9), FROST, { at: [0.4, 1.4, -0.04] }],
    ], KIOSK);
    this.advice = words.sign('advice:', 0.8, 0.4);
    this.advice.position.z = 0.022;
    this.board.add(still([[block(0.86, 0.46, 0.035, 0.02), '#0d6f94']]), this.advice);
    this.board.position.set(KIOSK.x - 0.08, 1.14, KIOSK.z + 0.16);
    this.beacon = new Beacon(paints);
    this.beacon.group.position.set(KIOSK.x - 0.08, 1.36, KIOSK.z + 0.14);
    this.beacon.group.scale.setScalar(1.05);
    this.helper = new Peg(paints, '#5fd6b0', 'cap');
    this.helper.group.scale.setScalar(1.12);
    this.helper.group.position.set(KIOSK.x - 0.16, 0.24, KIOSK.z - 0.05);
    piece(KIOSK, kiosk, this.helper.group, this.board, this.beacon.group);

    // ---- a wedding, with 400 cones for the guests
    this.cake.add(still([
      [new CylinderGeometry(0.36, 0.36, 0.03, 24), STEEL, { at: [0, 0.03, 0] }, METAL],
      ...[[0.3, 0.16, 0.12], [0.215, 0.14, 0.27], [0.13, 0.12, 0.4]].flatMap(([r, high, y]): Bit[] => [
        [new CylinderGeometry(r, r, high, 24), PAPER, { at: [0, y, 0] }],
        ...Array.from({ length: Math.round(r * 40) }, (_, i): Bit => { const a = (i / Math.round(r * 40)) * Math.PI * 2; return [new SphereGeometry(0.028, 6, 5), i % 2 ? '#ffb3cf' : FROST, { at: [Math.sin(a) * r, y + high / 2 - 0.008, Math.cos(a) * r] }]; }),
      ]),
      ...([[-0.05, '#1c3f7a'], [0.05, '#ffffff']] as const).flatMap(([x, coat]): Bit[] => [[turned([[0, 0], [0.045, 0], [0.035, 0.07], [0, 0.1]], 10), coat, { at: [x, 0.46, 0] }], [new SphereGeometry(0.033, 10, 7), '#f0c493', { at: [x, 0.575, 0] }]]),
      [new SphereGeometry(0.036, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2.2), INK, { at: [-0.05, 0.582, -0.004] }],
      [new ConeGeometry(0.045, 0.1, 10), '#ffffff', { at: [0.05, 0.6, -0.022], turn: [-0.5, 0, 0] }],
    ]));
    this.cake.position.copy(CAKE);
    piece(CAKE, this.cake);

    // ---- a cloud that stays over the Tuesdays
    this.cloud.add(still([[0, 0, 0.15], [-0.15, -0.03, 0.11], [0.15, -0.03, 0.115], [0.05, 0.08, 0.1], [-0.08, 0.06, 0.09]].map(([x, y, r]): Bit => [new SphereGeometry(r, 14, 9), '#5b7690', { at: [x, y, 0], size: [1, 0.8, 0.85] }])));
    this.group.add(this.cloud);

    // ---- people and small things
    this.june = new Folk(bench, 'june', ICE);
    this.group.add(this.june.group);
    this.scoops = new Herd(build([
      [turned([[0.13, -0.004], [0.178, 0.004], [0.161, 0.03], [0.146, 0.068], [0.096, 0.112], [0, 0.127]], 13), '#ffffff', {}, COPY],
    ]), paints.toy, 216);
    this.balls = new Herd(build([[new SphereGeometry(0.075, 10, 7), '#ffffff', {}, COPY]]), paints.toy, 24);
    this.papers = new Herd(build([
      [block(0.13, 0.008, 0.2, 0), '#ffffff', {}, COPY],
      ...[-0.05, -0.01, 0.03].map((z, i): Bit => [new BoxGeometry(i === 2 ? 0.05 : 0.09, 0.011, 0.014), INK, { at: [i === 2 ? -0.02 : 0, 0, z] }]),
    ]), paints.toy, 64);
    this.drops = new Herd(build([[turned([[0, -0.03], [0.012, -0.018], [0.008, 0.012], [0, 0.04]], 7), '#7fd6ff']]), paints.toy, 12, false);
    this.group.add(this.scoops.mesh, this.balls.mesh, this.papers.mesh, this.drops.mesh);
    this.towers = DAYS.map((day, i) => { const tower = new Tower(this.scoops, 27, at(coneX(i), RIM - 0.01, ROW.z)); tower.dress(dayColor(day)); return tower; });
    this.cups = [0, 1, 2, 3].map((i) => new Tower(this.scoops, 6, at(CUP(i), 0.19, TRAY.z - 0.06), 0.72));
    for (let i = 0; i < 10; i++) words.field(`digit:${i}`);
    for (let i = 0; i < 12; i++) this.drops.take();
    this.clear();
  }

  // ------------------------------------------------------------------ the show

  play(e: Trace, long: number) {
    if (e.name === 'press' && e.id === 'report') { this.melt(); sound('press'); return; }
    if (e.name === 'heap') return this.heap(e.where === 'card' ? 'card' : 'till', e.count ?? 0, long);
    if (e.name === 'out') return e.where === 'till' ? this.leaveOut(e.day ?? 'Mon', long) : this.throwOut(e.count ?? 0, long);
    if (e.name === 'sum') return this.sum(DAYS.indexOf(e.day ?? ''), e.count ?? 0, long);
    if (e.name === 'sign') return this.flip(e.day ?? '', long);
    if (e.name === 'hand') return this.byHandNow(e, long);
  }

  /** All receipts of one list fly into the bowl. Paper from the till is white, paper from the card machine is blue. */
  private heap(from: 'till' | 'card', count: number, long: number) {
    const { show } = this.bench;
    const many = slips(count), till = from === 'till';
    const start = till ? at(REGISTER.x - 0.18, 0.5, REGISTER.z - 0.1) : at(TERMINAL.x, 0.36, TERMINAL.z - 0.24);
    this.hot.copy(till ? this.spots.till! : this.spots.card!);
    (till ? this.ring : this.beep).kick(7);
    sound(till ? 'coin' : 'tick', 1);
    if (till) show.run(this.drawer, Math.max(0.5, long * 1.3), (t) => { this.drawer.position.z = show.still ? 0 : Math.sin(clamp(t * 1.15) * Math.PI) * 0.2; });
    for (let i = 0; i < many; i++) {
      const slip = this.papers.take(till ? (i % 3 ? PAPER : '#ffe9c2') : i % 3 ? '#a9b1ff' : '#8f98f5');
      const place = this.pile.length;
      this.pile.push(slip);
      slip.size = 0;
      const fly = Math.max(0.24, long * 0.6);
      show.run(slip, fly, (t) => {
        this.rest(slip, place);
        if (show.still || t >= 1) return;
        const { x, y, z } = slip.at;
        slip.at.set(mix(start.x, x, smooth(t)), mix(start.y, y, t) + Math.sin(t * Math.PI) * 0.5, mix(start.z, z, smooth(t)));
        slip.turn.x += (1 - t) * 5;
        slip.turn.z += (1 - t) * 3;
        slip.size = out(clamp(t * 4));
      }, () => { if (place % 6 === 0) this.jump.kick(1.6); }, (i / many) * long * 0.6);
    }
  }
  /** Where a slip lies in the bowl. */
  private rest(slip: Thing, place: number) {
    const a = place * 2.4, r = 0.04 + 0.13 * chance(place + 5);
    slip.at.set(SEAT.x + Math.sin(a) * r, SEAT.y - 0.05 + place * 0.0075, SEAT.z + Math.cos(a) * r);
    slip.turn.set((chance(place) - 0.5) * 0.9, a * 1.7, (chance(place + 9) - 0.5) * 0.9);
    slip.size = 1;
  }
  /** Sales that are not counted after all. */
  private throwOut(count: number, long: number) {
    const { show } = this.bench;
    const gone = this.pile.splice(-Math.min(this.pile.length, slips(count)));
    sound('swoosh', 0.7);
    gone.forEach((slip, i) => this.toss(slip, slip.at.clone(), Math.max(0.24, long * 0.6), (i / gone.length) * long * 0.4));
    show.after(long * 0.9, () => sound('parcel', 0.6));
  }
  private toss(slip: Thing, from: Vector3, long: number, wait: number) {
    const { show } = this.bench;
    show.run(slip, long, (t) => {
      slip.at.set(mix(from.x, BIN.x, smooth(t)), mix(from.y, 0.24, t) + (show.still ? 0 : Math.sin(t * Math.PI) * 0.42), mix(from.z, BIN.z, smooth(t)));
      slip.turn.set(t * 5, t * 3, 0);
      slip.size = 1 - clamp((t - 0.8) * 5) * 0.99;
    }, () => { slip.live = false; }, wait);
  }
  /** A date the report leaves out, because the till was off. */
  private leaveOut(day: string, long: number) {
    const { show, words } = this.bench;
    const word = words.take(`day:${day}`, 0.34);
    const from = at(BOWL.x + 0.1, 0.95, BOWL.z);
    sound('knock', 0.6);
    show.run(word, Math.max(0.45, long * 1.8), (t) => {
      const u = clamp((t - 0.35) / 0.65);
      word.size = (show.still ? 1 : pop(clamp(t * 5))) * (1 - clamp((u - 0.75) * 4));
      word.at.set(mix(from.x, BIN.x, smooth(u)), mix(from.y, 0.28, u) + (show.still ? 0 : Math.sin(u * Math.PI) * 0.2), mix(from.z, BIN.z, smooth(u)));
      word.turn.set(-0.35, 0, u * 1.2);
    }, () => { word.live = false; });
  }

  /** The report has a number for one day: that many scoops go on its cone. */
  private sum(i: number, count: number, long: number) {
    const tower = this.towers[i];
    if (!tower) return;
    const { show, puffs } = this.bench;
    this.work = 0.5;
    this.jump.kick(3);
    this.hot.set(tower.at.x, tower.at.y + 0.3, tower.at.z);
    // The bowl gets empty while the towers grow.
    for (const slip of this.pile.splice(-Math.ceil(this.pile.length / (7 - i)))) show.run(slip, 0.2, (t) => { slip.at.y -= t * 0.02; slip.size = 1 - t; }, () => { slip.live = false; });
    const from = at(BOWL.x + 0.46, 0.46, BOWL.z), grow = Math.max(0.3, long * 1.9);
    if (!show.still) for (let k = 0; k < 3; k++) {
      const ball = this.balls.take(dayColor(DAYS[i]));
      ball.size = 0;
      show.run(ball, grow * 0.7, (t) => {
        ball.at.set(mix(from.x, tower.at.x, t), mix(from.y, tower.at.y + tower.high + 0.05, t) + Math.sin(t * Math.PI) * (0.5 + i * 0.05), mix(from.z, tower.at.z, t));
        ball.size = clamp(t * 5) * (1 - clamp((t - 0.9) * 10));
      }, () => { ball.live = false; }, k * grow * 0.14);
    }
    this.grow(tower, count, grow, grow * 0.3, () => {
      tower.wobble.kick(4 + count * 0.05);
      this.counts[i].say(count);
      sound('pop', 0.55 + Math.min(0.6, count / 160));
      if (count > 90) puffs.spray({ at: [tower.at.x, tower.at.y + tower.high, tower.at.z], count: 12, color: [dayColor(DAYS[i]), PAPER], speed: 0.9, up: 1.2, size: 0.03, long: 0.7 });
    });
  }
  private grow(tower: Tower, count: number, long: number, wait = 0, end?: () => void) {
    const { show } = this.bench;
    show.finish(tower);
    const from = tower.shown;
    if (show.still) { tower.shown = count; end?.(); return; }
    show.run(tower, long, (t) => { tower.shown = mix(from, count, out(t)); }, () => { tower.shown = count; end?.(); }, wait);
  }

  /** The sign turns over and says what the report says. */
  private flip(day: string, long: number) {
    const { show, puffs } = this.bench;
    this.says = day;
    this.hot.copy(this.spots.sign!);
    this.helper.look = at(KIOSK.x - 0.08, 1.1, KIOSK.z + 0.5);
    sound('hammer', 0.7);
    if (show.still) { this.advice.say(`advice:${day}`); return; }
    show.run(this.board, Math.max(0.5, long), (t) => {
      if (t > 0.35) this.advice.say(`advice:${day}`);
      this.board.rotation.x = -(1 - (1 - t) ** 3) * Math.PI * 2;
    }, () => {
      this.board.rotation.x = 0;
      this.helper.jolt();
      puffs.spray({ at: [KIOSK.x - 0.08, 1.14, KIOSK.z + 0.2], count: 8, color: [FROST, PAPER], speed: 0.8, up: 0.8, size: 0.025, long: 0.5 });
    });
  }

  /** Four weeks of one day, counted out of the receipts and the bins, one cup for each week. */
  private byHandNow(e: Trace, long: number) {
    const { show } = this.bench;
    this.emptyTray();
    this.hot.copy(this.spots.tray!);
    const day = e.day ?? '', sold = (e.text ?? '').split(',').map(Number);
    this.handDay.say(`day:${day}`);
    sold.forEach((count, i) => {
      const tower = this.cups[i];
      if (!tower || !Number.isFinite(count)) return;
      show.after(0.12 + i * long * 0.17, () => {
        tower.dress(dayColor(day));
        this.weeks[i].say(count);
        this.june.hop(0.5);
        sound('tick', 0.9);
        this.grow(tower, count, 0.26);
      });
    });
    show.after(0.12 + long * 0.78, () => { this.byHand.say(e.count ?? 0); this.june.hop(1.3); sound('strike', 0.6); });
  }
  /** What is special about a week stands on a piece of tape over its cup. */
  private label(hand: Hand) {
    for (const tag of this.tags) tag.live = false;
    this.tags = hand.weeks.flatMap(({ off, big }, i) => {
      if (!off && !big) return [];
      const word = this.bench.words.take(off ? 'tape:TILL OFF' : 'tape:WEDDING', 0.48, 0.22);
      word.at.set(CUP(i), this.cups[i].at.y + (Math.min(30, hand.weeks[i].sold / SCOOP) > 6 ? 6 : hand.weeks[i].sold / SCOOP) * STEP * 0.72 + 0.17, TRAY.z - 0.06);
      word.turn.set(-0.35, 0, i % 2 ? 0.06 : -0.06);
      this.bench.show.run(word, 0.26, (t) => { word.size = this.bench.show.still ? 1 : pop(t); });
      return [word];
    });
  }
  private emptyTray() {
    this.counted = null;
    for (const cup of this.cups) { this.bench.show.drop(cup); cup.shown = 0; }
    for (const week of this.weeks) week.say(null);
    this.byHand.say(null);
    for (const tag of this.tags) tag.live = false;
    this.tags = [];
    this.handDay.say('day:');
  }

  /** The old report is gone: the towers melt and the sign is empty. */
  private melt() {
    const { show, puffs } = this.bench;
    for (const slip of this.pile) { show.drop(slip); slip.live = false; }
    this.pile = [];
    this.towers.forEach((tower, i) => {
      this.counts[i].say(null);
      if (!tower.shown) return;
      if (tower.shown > 20 && !show.still) puffs.spray({ at: [tower.at.x, tower.at.y + 0.08, tower.at.z], count: 5, color: [dayColor(DAYS[i]), PAPER], speed: 0.7, up: 0.5, size: 0.03, long: 0.45 });
      this.grow(tower, 0, 0.22);
    });
    this.says = '';
    show.finish(this.board);
    this.advice.say('advice:');
    this.helper.look = null;
  }

  // ------------------------------------------------------------------ the truth

  note(table: Table) {
    if (table.kind !== 'bad-count') return;
    // Another month: the old report and the old count are about something that did not happen.
    if (!table.days.length && this.says && !table.sign) this.melt();
    if (!table.hand) { if (this.counted) this.emptyTray(); return; }
  }
  lay(table: Table | null, now: boolean) {
    const truth: Truth = table?.kind === 'bad-count' ? table : { kind: 'bad-count', days: [], sign: '', hand: null };
    const { show } = this.bench;
    for (const slip of this.pile) { show.drop(slip); slip.live = false; }
    this.pile = [];
    this.towers.forEach((tower, i) => {
      const count = truth.days.find(({ day }) => day === DAYS[i])?.count ?? null;
      tower.free = false;
      if (Math.abs(tower.shown - (count ?? 0)) > 0.01) { if (now) { show.drop(tower); tower.shown = count ?? 0; } else this.grow(tower, count ?? 0, 0.25); }
      this.counts[i].say(count);
    });
    const day = truth.sign.slice(0, 3);
    if (this.says !== day || now) { this.says = day; this.advice.say(`advice:${day}`); }
    const { hand } = truth;
    if (!hand) { if (this.counted || this.byHand.now) this.emptyTray(); return; }
    if (this.counted && this.counted.day === hand.day && !now) return;
    this.counted = hand;
    this.handDay.say(`day:${hand.day.slice(0, 3)}`);
    hand.weeks.forEach(({ sold }, i) => { const cup = this.cups[i]; if (!cup) return; cup.dress(dayColor(hand.day.slice(0, 3))); this.weeks[i].say(sold); if (cup.shown !== sold) { if (now) { show.drop(cup); cup.shown = sold; } else this.grow(cup, sold, 0.2); } });
    this.byHand.say(hand.count);
    this.label(hand);
  }
  clear() {
    const { show, words } = this.bench;
    for (const herd of [this.balls, this.papers]) { herd.all.forEach((thing) => show.drop(thing)); herd.clear(); }
    words.clear();
    for (const count of [...this.counts, ...this.weeks, this.byHand]) { show.drop(count); count.forget(); }
    for (const tower of [...this.towers, ...this.cups]) { show.drop(tower); tower.shown = 0; tower.free = false; tower.wobble.set(0); }
    show.drop(this.board);
    this.board.rotation.x = 0;
    this.drawer.position.z = 0;
    this.pile = [];
    this.tags = [];
    this.counted = null;
    this.says = '';
    this.work = 0;
    this.advice.say('advice:');
    this.handDay.say('day:');
    this.helper.look = null;
    this.june.stand(at(TRAY.x - 1.36, 0, TRAY.z - 0.06), 0.5);
    this.june.now(true);
  }
  loose() {
    // From here on the brush moves the scoops, not the towers.
    const all = [...this.towers, ...this.cups];
    for (const tower of all) tower.free = true;
    return [...this.pile, ...all.flatMap((tower) => tower.seen)];
  }
  rough(on: Record<string, boolean>) { for (const id of ['off', 'cards', 'wedding', 'rain'] as const) this.seen[id].goal = on[id] ? 1 : 0; }
  harm(table: Table | null) { return table?.kind === 'bad-count' && table.sign !== ''; }
  alarm(on: boolean) { this.beacon.on = on; if (on) this.helper.jolt(); }
  crash(on: boolean) { if (on && !this.dead) this.jump.kick(9); this.dead = on; }
  spill() { this.jump.kick(5); }

  // ------------------------------------------------------------------ every picture

  update(dt: number, time: number) {
    const { bench, seen } = this;
    const { lights, blobs, show, paints } = bench;
    const power = paints.power.value, alarm = this.beacon.on;
    const grown = (spring: Spring, part: Group) => { const size = show.still ? spring.goal : Math.max(0, spring.update(dt)); if (show.still) spring.set(spring.goal); part.visible = size > 0.01; part.scale.setScalar(Math.max(0.001, size)); return size; };
    grown(seen.off, this.offs);
    const cards = grown(seen.cards, this.terminal);
    const cake = grown(seen.wedding, this.cake);
    const rain = grown(seen.rain, this.cloud);

    for (const tower of this.towers) tower.update(dt, time, show.still);
    for (const cup of this.cups) cup.update(dt, time, show.still);

    // The report maker shakes while it works.
    this.work = Math.max(0, this.work - dt);
    const jump = this.jump.update(dt), shake = this.work > 0 && !show.still ? Math.sin(time * 38) * 0.012 : 0;
    this.maker.scale.set(1 / Math.sqrt(Math.max(0.4, jump)), jump, 1 / Math.sqrt(Math.max(0.4, jump)));
    this.maker.rotation.z = shake;
    for (let i = 0; i < 3; i++) {
      const on = this.dead ? 0.02 : this.work > 0 ? (Math.floor(time * 9) % 3 === i ? 1 : 0.12) : 0.35;
      lights.put(BOWL.x + 0.03 + i * 0.075, 0.27 * jump, BOWL.z + 0.262, 0.42, 0.18, COOL, on * power);
    }
    const ring = this.ring.update(dt), beep = this.beep.update(dt);
    this.register.scale.set(1 / Math.sqrt(Math.max(0.4, ring)), ring, 1);
    if (cards > 0.01) { this.terminal.scale.y *= Math.max(0.4, beep); lights.put(TERMINAL.x + 0.12, 0.33 * cards, TERMINAL.z - 0.14, 0.4, 0.18, COOL, (0.4 + 0.3 * Math.sin(time * 5)) * power * clamp(cards)); }

    // The sign over the kiosk.
    this.beacon.update(dt, time, show.still);
    const beat = 0.5 + 0.5 * Math.sin(time * 12);
    if (alarm) lights.glow(KIOSK.x - 0.08, 1.44, KIOSK.z + 0.16, 1.3, RED, 0.45 + 0.3 * (show.still ? 1 : beat));
    for (let i = 0; i < 5; i++) lights.put(KIOSK.x + (i - 2) * 0.2, 0.76, KIOSK.z + 0.4, 0.4, 0.22, WARM, (0.55 + 0.25 * Math.sin(time * 2 + i * 1.3)) * power);
    this.helper.update(dt, time);
    this.june.update(dt, time);

    // Rain falls on the Tuesdays only.
    const high = this.towers[1].at.y + Math.max(0.5, this.towers[1].high + 0.34);
    this.cloud.position.set(coneX(1) + (show.still ? 0 : Math.sin(time * 0.8) * 0.03), high, ROW.z);
    this.drops.all.forEach((drop, i) => {
      drop.live = rain > 0.5;
      const t = show.still ? chance(i) : (time * 1.7 + chance(i)) % 1;
      drop.at.set(coneX(1) + (chance(i * 5) - 0.5) * 0.4, mix(high - 0.1, RIM - 0.1, t), ROW.z + (chance(i * 11) - 0.5) * 0.26);
      drop.size = Math.min(1, (1 - t) * 6);
    });
    for (const herd of [this.scoops, this.balls, this.papers, this.drops]) herd.draw();

    blobs.put(REGISTER.x, 0, REGISTER.z, 1, 0.9);
    if (cards > 0.05) blobs.put(TERMINAL.x, 0, TERMINAL.z, 0.75 * cards, 0.9);
    blobs.put(BOWL.x, 0, BOWL.z, 0.95, 0.9);
    blobs.put(BIN.x, 0, BIN.z, 0.5);
    for (let i = 0; i < 7; i += 2) blobs.put(coneX(i), 0, ROW.z + 0.1, 1, 0.9);
    blobs.put(TRAY.x - 0.6, 0, TRAY.z, 1.2, 0.7);
    blobs.put(TRAY.x + 0.6, 0, TRAY.z, 1.2, 0.7);
    blobs.put(KIOSK.x, 0, KIOSK.z, 1.4, 1);
    if (cake > 0.05) blobs.put(CAKE.x, 0, CAKE.z, 0.9 * cake, 0.9);
  }
}
