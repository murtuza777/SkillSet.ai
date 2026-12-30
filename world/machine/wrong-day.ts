import { BoxGeometry, BufferAttribute, BufferGeometry, CircleGeometry, Color, CylinderGeometry, Group, Mesh, SphereGeometry, TorusGeometry, Vector3, type Object3D, type PlaneGeometry } from 'three';

import type { Stop, Table, Trace } from '@/game/types';
import { sound } from '@/ui/sound';

import { build, put, type Bit } from '../shapes';
import type { Bench, Family, Key, Pull } from './family';
import { Folk } from './folk';
import { BRASS, COPY, CREAM, dayColor, INK, LAMP, METAL, MINT, PAPER, STEEL, WOOD } from './paint';
import { Beacon, Beam, book, crescent, dashes, Dial, greens, hitbox, mat, Phone } from './parts';
import { Peg } from './peg';
import { block, bounce, clamp, Herd, mix, out, pop, smooth, Spring, type Thing } from './tools';
import type { Word } from './words';

const at = (x: number, y: number, z: number) => new Vector3(x, y, z);
type Truth = Extract<Table, { kind: 'wrong-day' }>;
type Where = 'here' | 'london';

const PHONE = at(-2.5, 0, 0.42), HERE = at(-0.96, 0, -0.84), LONDON = at(1.02, 0, -0.9), DIARY = at(-0.98, 0, 0.62), PRESS = at(0.6, 0, 0.56), DOOR = at(2.42, 0, -0.32);
/** Where the calendars hang: this is what the clerk or the phone looks at. */
const PAGE: Record<Where, Vector3> = { here: at(-0.24, 0.62, -0.6), london: at(1.68, 0.62, -0.66) };
const OPEN = at(DIARY.x, 0.36, DIARY.z), LEAN = 0.66;
const PIN = at(PRESS.x + 0.66, 0.5, PRESS.z + 0.1);
const YOU = at(-1.96, 0, 0.98), STEP = at(DOOR.x - 0.1, 0, DOOR.z + 0.92), IN = at(DOOR.x - 0.02, 0.04, DOOR.z + 0.3);
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const beside = (day: string, by: number) => { const i = DAYS.indexOf(day); return i < 0 ? '' : DAYS[(i + by + 7) % 7]; };
/** London is five hours ahead. The game says so, and the box counts with it. */
const AHEAD = 5;
const NOW: Truth = { kind: 'wrong-day', diary: '', hour: 0, note: '', here: 11, london: 16, londonDay: 'Thu' };
const WARM = new Color('#ffb04a'), COOL = new Color('#a9c8ff'), RED = new Color('#ff5a3c');

/** A piece of sky that turns with the clock: half of it is day, half is night. */
const skyDisc = (r: number, light: number): Bit[] => [
  [new CylinderGeometry(r * 1.07, r * 1.07, 0.05, 40), BRASS, { at: [0, 0, -0.03], turn: [Math.PI / 2, 0, 0] }, METAL],
  [new CircleGeometry(r, 26, 0, Math.PI), '#7cc9ea', { at: [0, 0, 0] }, light],
  [new CircleGeometry(r, 26, Math.PI, Math.PI), '#1a2a63', { at: [0, 0, 0] }, light],
  [new CylinderGeometry(r * 0.22, r * 0.22, 0.05, 20), '#ffd257', { at: [0, r * 0.64, 0.02], turn: [Math.PI / 2, 0, 0] }, light],
  ...Array.from({ length: 8 }, (_, i): Bit => [new BoxGeometry(r * 0.05, r * 0.13, 0.02), '#ffd257', { at: [Math.sin(i * 0.785) * r * 0.33, r * 0.64 + Math.cos(i * 0.785) * r * 0.33, 0.015], turn: [0, 0, -i * 0.785] }, light]),
  [crescent(r * 0.24), '#fff0c4', { at: [0, -r * 0.64, 0.03], turn: [0, 0, Math.PI] }, light],
  ...[[-0.5, -0.36], [0.46, -0.3], [0.58, -0.56], [-0.62, -0.62], [-0.28, -0.2], [0.2, -0.24]].map(([x, y]): Bit => [new SphereGeometry(r * 0.035, 6, 5), '#fff0c4', { at: [x * r, y * r, 0.012] }, light]),
];
/** A roof with two slopes. */
const gable = (wide: number, high: number, deep: number) => {
  const [x, z] = [wide / 2, deep / 2];
  const corners = [[-x, 0, z], [x, 0, z], [0, high, z], [x, 0, -z], [-x, 0, -z], [0, high, -z]];
  const faces = [[0, 1, 2], [3, 4, 5], [1, 3, 5], [1, 5, 2], [4, 0, 2], [4, 2, 5], [0, 4, 3], [0, 3, 1]];
  const spots = new Float32Array(faces.flatMap((face) => face.flatMap((i) => corners[i])));
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(spots, 3));
  shape.setAttribute('uv', new BufferAttribute(new Float32Array((spots.length / 3) * 2), 2));
  shape.computeVertexNormals();
  return shape;
};

/** A calendar that hangs on a post. A day that is over is torn off and sails away. */
class Leaf {
  day = '';
  private word: Word | null = null;
  constructor(private bench: Bench, private spot: Vector3, private wide: number, private lean = -0.16) {}
  set(day: string, now = false) {
    if (day === this.day) return;
    const { show, words } = this.bench;
    const old = this.word;
    this.day = day;
    this.word = null;
    if (old) {
      if (now || show.still) old.live = false;
      else {
        const { x, y, z } = this.spot;
        old.at.z += 0.012;
        show.run(old, 0.62, (t) => { old.at.set(x + t * t * 0.5, y + Math.sin(t * 2.4) * 0.34 - t * t * 0.5, z + 0.012 + t * 0.55); old.turn.set(this.lean - t * 3.4, t * 1.1, t * 0.9); old.size = 1 - clamp((t - 0.7) * 3.4); }, () => { old.live = false; });
        sound('swoosh', 0.8);
      }
    }
    if (!day) return;
    const word = words.take(`day:${day}`, this.wide, this.wide / 2);
    word.at.copy(this.spot);
    word.turn.set(this.lean, 0, 0);
    this.word = word;
    if (!now) show.run(word, 0.3, (t) => { word.size = show.still ? 1 : mix(0.8, 1, pop(t)); });
  }
  /** The writing was wiped from the table: forget it too. */
  lose() { this.day = ''; this.word = null; }
  /** Somebody reads it. */
  wink() { const { word } = this; if (word && !this.bench.show.still) this.bench.show.run(word, 0.5, (t) => { word.size = 1 + Math.sin(t * Math.PI) * 0.24; }); }
}

/** "The reminder is one day late." Two clocks, two calendars, and somebody who looks at one of them. */
export class WrongDay implements Family {
  readonly id = 'wrong-day' as const;
  readonly group = new Group();
  readonly pieces: Object3D[] = [];
  readonly keys: Key[] = [
    { id: 'morning', color: '#ffc83d', x: -2.26, v: 0.29, r: 0.165, label: 'FRIDAY:10.00' },
    { id: 'afternoon', color: '#ffc83d', x: -1.67, v: 0.29, r: 0.165, label: 'FRIDAY:17.30' },
    { id: 'evening', color: '#ffc83d', x: -1.08, v: 0.29, r: 0.165, label: 'FRIDAY:19.00' },
    { id: 'tomorrow', color: '#fff0cf', x: -0.36, v: 0.29, r: 0.135, wide: 1.8, label: 'TOMORROW:10.00' },
    { id: 'move', color: '#4d8dff', x: 0.34, v: 0.29, r: 0.15, label: 'MOVE IT TO:THURSDAY' },
  ];
  readonly pulls: Pull[] = [{ id: 'late', x: 0.98, color: '#8f6bff', label: 'IT IS 20.00:NOW' }];
  readonly spots: Partial<Record<Stop, Vector3>> = {
    phone: at(PHONE.x, 0.6, PHONE.z), diary: OPEN, press: at(PRESS.x, 0.5, PRESS.z), door: at(DOOR.x - 0.1, 0.6, DOOR.z + 0.5),
    here: PAGE.here, london: PAGE.london,
  };
  readonly damage = at(DOOR.x - 0.1, 0.7, DOOR.z + 0.62);
  readonly hot = at(PHONE.x, 0.6, PHONE.z);
  readonly touch: Family['touch'] = [];

  private phone: Phone;
  private clerk: Peg;
  private you: Folk;
  private beacon: Beacon;
  private beam: Beam;
  private dials: Record<Where, Dial>;
  private skies: Record<Where, Group>;
  private leaves: Record<Where, Leaf>;
  private page: Leaf;
  private drum = new Group();
  private door = new Group();
  private leaf = new Group();
  private cards: Herd;
  private papers: Herd;
  private poles: Herd;
  /** Cards on their way: the one with the wish, and the copy for the press. */
  private moving = new Map<string, Thing>();
  /** What the clerk or the phone has read from a calendar and now holds up. */
  private held: { who: string; thing: Thing; word: Word; day: string } | null = null;
  private pinned: { day: string; thing: Thing } | null = null;
  private letter: Thing | null = null;
  private flag: Thing | null = null;
  private time: Word | null = null;
  private truth: Truth = NOW;
  private shown = NOW.here;
  private looked: Record<Where, number> = { here: 0, london: 0 };
  private wrong = false;
  private open = new Spring(0, 0, 120, 12);
  private bang = new Spring(0, 0, 260, 9);
  private roll = new Spring(0, 0, 200, 12);
  private flip = new Spring(0, 0, 260, 10);
  private lamps = { hut: 1, door: 0.1 };

  constructor(private bench: Bench) {
    const { paints, show, kit, words } = bench;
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
    const post = (where: Where): Bit[] => {
      const { x, y, z } = PAGE[where];
      return [
        [new CylinderGeometry(0.022, 0.026, y, 8), STEEL, { at: [x, y / 2, z - 0.05] }, METAL],
        [new CylinderGeometry(0.1, 0.12, 0.03, 14), STEEL, { at: [x, 0.02, z - 0.05] }, METAL],
        [block(0.62, 0.36, 0.05, 0.02), WOOD, { at: [x, y - 0.004, z - 0.04], turn: [-0.16, 0, 0] }],
        [block(0.5, 0.26, 0.03, 0.01), PAPER, { at: [x + 0.012, y - 0.014, z - 0.022], turn: [-0.16, 0, 0.02] }],
        ...[-0.13, 0.13].map((dx): Bit => [new TorusGeometry(0.03, 0.009, 5, 12), STEEL, { at: [x + dx, y + 0.14, z - 0.035], turn: [0, Math.PI / 2, 0] }, METAL]),
      ];
    };

    const ways = still([
      ...dashes([at(-2.1, 0, 0.5), at(-1.7, 0, 0.62), at(-1.5, 0, 0.62)], '#e7bd52', 0.045),
      ...dashes([at(-0.46, 0, 0.62), at(-0.1, 0, 0.6), at(0.08, 0, 0.58)], '#5fa9ab', 0.045),
      ...dashes([at(1.34, 0, 0.62), at(1.8, 0, 0.78), at(2.2, 0, 0.72)], '#5fa9ab', 0.045),
      mat(PHONE.x + 0.02, PHONE.z + 0.02, 0.86, 0.86), mat(HERE.x + 0.24, HERE.z + 0.06, 1.7, 1.0, '#3a7f5c'), mat(LONDON.x + 0.28, LONDON.z + 0.08, 1.7, 0.96, '#54609c'),
      mat(DIARY.x, DIARY.z, 1.04, 0.74), mat(PRESS.x + 0.2, PRESS.z + 0.02, 1.52, 0.86), mat(DOOR.x - 0.08, DOOR.z + 0.4, 0.98, 1.36),
    ]);
    ways.castShadow = false;
    const garden = greens(kit.assets, paints, [['tree_single_A', -1.98, -1.16, 0.7, 0], ['tree_single_B', -2.4, -0.94, 0.52, 1], ['bush', -1.66, -1.24, 0.9, 1], ['bush', 0.24, -1.3, 0.8, 2], ['tree_single_B', 2.02, -1.22, 0.46, 2], ['bush', 2.86, 0.98, 0.9, 0], ['tree_single_A', -2.76, -1.2, 0.56, 2]]);
    piece(at(0, 0, 0), ways, garden);

    // ---- the phone people book with
    this.phone = new Phone(paints, show, '#ffc83d', 0.94, 0.3);
    this.phone.group.position.copy(PHONE);
    this.phone.group.rotation.y = 0.2;
    // On its first page: a small calendar.
    this.phone.picturePlate = (pen, x, y) => {
      pen.fillStyle = PAPER;
      pen.beginPath(); pen.roundRect(x - 40, y - 42, 80, 84, 10); pen.fill();
      pen.fillStyle = '#8f6bff';
      pen.fillRect(x - 40, y - 34, 80, 20);
      for (let i = 0; i < 9; i++) { pen.fillStyle = i === 5 ? '#ffc83d' : '#b9c6bd'; pen.fillRect(x - 30 + (i % 3) * 22, y - 6 + Math.floor(i / 3) * 15, 16, 10); }
    };
    piece(PHONE, this.phone.group);
    this.touch.push({ part: hitbox(0.7, 1.1, 0.46, at(PHONE.x, 0.55, PHONE.z), this.group), id: 'morning' });

    // ---- our own house, with our own clock, our own sky and our own calendar
    const house = still([
      [block(0.86, 0.5, 0.56, 0.03), '#e8a05c', { at: [0, 0.25, 0] }],
      [block(0.9, 0.06, 0.6, 0.02), CREAM, { at: [0, 0.03, 0] }],
      [gable(1.0, 0.42, 0.68), '#2f7fa8', { at: [0, 0.5, 0] }],
      [block(0.13, 0.26, 0.13, 0.02), '#b96d48', { at: [0.3, 0.8, -0.1] }],
      [block(0.18, 0.32, 0.03, 0.02), '#7a4a33', { at: [0, 0.17, 0.285] }],
      ...[-0.29, 0.29].flatMap((x): Bit[] => [[block(0.21, 0.21, 0.03, 0.01), CREAM, { at: [x, 0.27, 0.28] }], [new BoxGeometry(0.15, 0.15, 0.03), '#ffcf8f', { at: [x, 0.27, 0.286] }, LAMP.hut], [new BoxGeometry(0.02, 0.15, 0.036), CREAM, { at: [x, 0.27, 0.287] }]]),
      ...[-0.29, 0.29].map((x): Bit => [block(0.24, 0.05, 0.07, 0.015), MINT, { at: [x, 0.145, 0.31] }]),
    ], HERE);
    const signs = words.signs([
      put(words.plate('tape:HERE', 0.44), { at: [HERE.x, 0.1, HERE.z + 0.36] }) as PlaneGeometry,
      put(words.plate('tape:LONDON', 0.54), { at: [LONDON.x, 0.13, LONDON.z + 0.33] }) as PlaneGeometry,
    ]);
    const disc = (where: Where, x: number, y: number, z: number, r: number, light: number) => {
      const group = new Group();
      group.position.set(x, y, z);
      group.rotation.x = -0.08;
      const face = new Mesh(build(skyDisc(r, light)), paints.toy);
      face.castShadow = true;
      const turning = new Group();
      turning.add(face);
      group.add(turning);
      return { group, turning, where };
    };
    const skyHere = disc('here', HERE.x, 0.72, HERE.z - 0.38, 0.66, LAMP.here), skyThere = disc('london', LONDON.x, 0.86, LONDON.z - 0.36, 0.66, LAMP.london);
    this.skies = { here: skyHere.turning, london: skyThere.turning };
    this.dials = { here: new Dial(paints, show, 0.17, '#1e5c6b'), london: new Dial(paints, show, 0.215, BRASS, LAMP.base, true) };
    this.dials.here.group.position.set(HERE.x, 0.69, HERE.z + 0.37);
    this.dials.london.group.position.set(LONDON.x, 1.04, LONDON.z + 0.29);
    piece(HERE, skyHere.group, house, still(post('here')), this.dials.here.group);

    // ---- the tower in London, five hours ahead of us
    const tower = still([
      [block(0.62, 0.12, 0.6, 0.02), '#8d7f6a', { at: [0, 0.06, 0] }],
      [block(0.48, 1.24, 0.48, 0.02), '#d8b784', { at: [0, 0.7, 0] }],
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([x, z]): Bit[] => [[block(0.08, 1.3, 0.08, 0.02), '#c09c67', { at: [x * 0.235, 0.71, z * 0.235] }], [new CylinderGeometry(0, 0.055, 0.16, 6), '#3f5f73', { at: [x * 0.235, 1.44, z * 0.235] }]]),
      [block(0.58, 0.06, 0.58, 0.02), '#c09c67', { at: [0, 0.76, 0] }], [block(0.6, 0.07, 0.6, 0.02), '#c09c67', { at: [0, 1.33, 0] }],
      [new CylinderGeometry(0.02, 0.36, 0.42, 4, 1).rotateY(Math.PI / 4), '#3f5f73', { at: [0, 1.57, 0] }],
      [new SphereGeometry(0.03, 8, 6), BRASS, { at: [0, 1.79, 0] }, METAL],
      ...[-0.11, 0.11].flatMap((x) => [0.3, 0.52].map((y): Bit => [new BoxGeometry(0.1, 0.15, 0.02), '#ffcf8f', { at: [x, y, 0.243] }, LAMP.window])),
    ], LONDON);
    piece(LONDON, skyThere.group, tower, still(post('london')), this.dials.london.group);
    piece(at(0, 0, -0.5), signs);

    // ---- the diary lies open for everybody
    const stand = still([
      [block(0.9, 0.05, 0.56, 0.02), INK, { at: [0, 0.03, 0.02] }],
      [block(0.14, 0.3, 0.14, 0.03), WOOD, { at: [0, 0.18, -0.02] }],
      [block(0.8, 0.045, 0.06, 0.015), WOOD, { at: [0, 0.2, 0.2], turn: [LEAN, 0, 0] }],
    ], DIARY);
    this.leaf.add(still(book(0.92, 0.54, '#7d4a68')));
    this.leaf.position.copy(OPEN);
    this.leaf.rotation.x = LEAN;
    piece(DIARY, stand, this.leaf);

    // ---- the press, its clerk, and the board where the finished reminder hangs
    this.clerk = new Peg(paints, '#6b58b8', 'visor');
    this.clerk.group.scale.setScalar(1.62);
    this.clerk.group.position.set(PRESS.x, 0.2, PRESS.z - 0.3);
    const press = still([
      [block(1.0, 0.09, 0.62, 0.03), INK, { at: [0, 0.045, 0.06] }],
      [block(0.92, 0.3, 0.44, 0.07), '#5b7fd6', { at: [0, 0.23, 0.08] }],
      [block(0.84, 0.05, 0.3, 0.02), '#86a4ea', { at: [0, 0.375, 0.02] }],
      ...Array.from({ length: 12 }, (_, i): Bit => [new CylinderGeometry(0.028, 0.03, 0.035, 9), i % 5 ? CREAM : '#ffc83d', { at: [-0.3 + (i % 6) * 0.12, 0.3 - Math.floor(i / 6) * 0.085, 0.3 + Math.floor(i / 6) * 0.03], turn: [0.9, 0, 0] }]),
      [block(1.0, 0.24, 0.12, 0.02), INK, { at: [0, 0.12, -0.32] }],
      // The board next to it.
      [block(0.06, 0.62, 0.06, 0.02), WOOD, { at: [0.66, 0.31, 0] }],
      [block(0.62, 0.44, 0.05, 0.02), WOOD, { at: [0.66, 0.5, 0.05], turn: [-0.12, 0, 0] }],
      [block(0.54, 0.36, 0.05, 0.01), '#d8a86a', { at: [0.66, 0.5, 0.058], turn: [-0.12, 0, 0] }],
      [block(0.34, 0.06, 0.3, 0.02), INK, { at: [0.66, 0.03, 0.02] }],
    ], PRESS);
    const drum = new Mesh(build([
      [new CylinderGeometry(0.095, 0.095, 0.7, 18), INK, { turn: [0, 0, Math.PI / 2] }],
      ...[-1, 1].map((s): Bit => [new CylinderGeometry(0.065, 0.075, 0.08, 12), BRASS, { at: [s * 0.42, 0, 0], turn: [0, 0, Math.PI / 2] }, METAL]),
      ...Array.from({ length: 4 }, (_, i): Bit => [new BoxGeometry(0.6, 0.012, 0.012), STEEL, { at: [0, Math.cos(i * 1.57) * 0.096, Math.sin(i * 1.57) * 0.096] }, METAL]),
    ]), paints.toy);
    this.drum.add(drum);
    this.drum.position.set(PRESS.x, 0.46, PRESS.z + 0.02);
    piece(PRESS, press, this.drum, this.clerk.group);

    // ---- the client's own door. It opens on the right day only
    const shop = still([
      [block(0.96, 1.06, 0.5, 0.03), '#5c8f86', { at: [0, 0.53, -0.1] }],
      [block(1.04, 0.09, 0.62, 0.02), CREAM, { at: [0, 1.08, -0.08] }],
      [block(0.5, 0.78, 0.06, 0.02), CREAM, { at: [-0.12, 0.4, 0.16] }],
      [new BoxGeometry(0.38, 0.68, 0.02), '#ffc27a', { at: [-0.12, 0.36, 0.185] }, LAMP.door],
      [block(0.22, 0.34, 0.05, 0.02), CREAM, { at: [0.32, 0.5, 0.16] }],
      [new BoxGeometry(0.16, 0.28, 0.02), '#ffc27a', { at: [0.32, 0.5, 0.178] }, LAMP.door],
      [block(0.7, 0.05, 0.42, 0.02), CREAM, { at: [-0.1, 0.025, 0.36] }],
      ...[0, 1, 2, 3, 4, 5].map((i): Bit => [block(0.17, 0.045, 0.32, 0.012), i % 2 ? PAPER : '#8f6bff', { at: [-0.43 + i * 0.172, 0.9, 0.28], turn: [0.42, 0, 0] }]),
    ], DOOR);
    this.door.add(still([
      [block(0.38, 0.68, 0.04, 0.015), '#3a5f7a', { at: [0.19, 0.34, 0] }],
      [block(0.26, 0.22, 0.05, 0.015), '#53809e', { at: [0.19, 0.5, 0] }], [block(0.26, 0.22, 0.05, 0.015), '#53809e', { at: [0.19, 0.2, 0] }],
      [new SphereGeometry(0.026, 8, 6), BRASS, { at: [0.33, 0.35, 0.035] }, METAL],
    ]));
    this.door.position.set(DOOR.x - 0.31, 0.03, DOOR.z + 0.215);
    this.beacon = new Beacon(paints);
    this.beacon.group.position.set(DOOR.x + 0.3, 1.13, DOOR.z - 0.02);
    this.beacon.group.scale.setScalar(1.5);
    piece(at(DOOR.x, 0, DOOR.z), shop, this.door, this.beacon.group);

    // ---- everything that moves
    this.you = new Folk(bench, 'you', '#ffc83d');
    this.group.add(this.you.group);
    this.cards = new Herd(build([[block(0.56, 0.3, 0.035, 0.016), '#ffffff', {}, COPY]]), paints.toy, 8);
    this.papers = new Herd(build([[block(0.5, 0.36, 0.016, 0.006), PAPER], [new BoxGeometry(0.34, 0.016, 0.018), '#b7a98a', { at: [0, 0.13, 0] }], [new SphereGeometry(0.03, 10, 7), '#8f6bff', { at: [0, 0.165, 0.02] }]]), paints.toy, 6);
    this.poles = new Herd(build([
      [new CylinderGeometry(0.014, 0.014, 0.74, 7), STEEL, { at: [0, 0.37, 0] }, METAL],
      [new CylinderGeometry(0.08, 0.095, 0.03, 14), '#ffffff', { at: [0, 0.015, 0] }, COPY],
      [new SphereGeometry(0.03, 8, 6), '#ffffff', { at: [0, 0.76, 0] }, COPY],
    ]), paints.toy, 2);
    this.beam = new Beam(paints, '#ffe9a8', 0.13);
    this.group.add(this.cards.mesh, this.papers.mesh, this.poles.mesh, this.beam.mesh);
    this.leaves = { here: new Leaf(bench, at(PAGE.here.x, PAGE.here.y - 0.006, PAGE.here.z + 0.004), 0.5), london: new Leaf(bench, at(PAGE.london.x, PAGE.london.y - 0.006, PAGE.london.z + 0.004), 0.5) };
    const left = this.onPage(-0.223);
    this.page = new Leaf(bench, left, 0.38, LEAN - Math.PI / 2);
    for (const day of ['Thu', 'Fri', 'Sat']) words.field(`day:${day}`);
    this.clear();
  }
  /** A spot on the open diary. */
  private onPage(x: number) {
    const y = 0.072, z = -0.01;
    return at(OPEN.x + x, OPEN.y + y * Math.cos(LEAN) - z * Math.sin(LEAN), OPEN.z + z * Math.cos(LEAN) + y * Math.sin(LEAN));
  }

  // ------------------------------------------------------------------ the show

  play(e: Trace, long: number) {
    if (e.name === 'press') return this.begin(e.id ?? '');
    if (e.name === 'look') return this.look(e.who === 'phone' ? 'phone' : 'press', e.where === 'london' ? 'london' : 'here', e.day ?? '', e.hour ?? 0, long);
    if (e.name === 'turn') return this.turn(e.where === 'phone' ? 'phone' : 'press', e.by ?? 1, e.day ?? '', long);
    if (e.name === 'write') return this.write(e.day ?? '', e.hour ?? 0, long);
    if (e.name === 'pin') return this.pin(e.day ?? '', long);
    if (e.name === 'fall') return this.refuse(long);
    if (e.name !== 'go') return;
    if (e.id === 'card') return this.send('card', this.phoneTop(), at(OPEN.x, OPEN.y + 0.16, OPEN.z + 0.1), e.day ?? '', e.hour ?? 0, long);
    if (e.id === 'copy') return this.send('copy', at(OPEN.x + 0.1, OPEN.y + 0.16, OPEN.z), at(PRESS.x, 0.62, PRESS.z + 0.16), e.day ?? '', e.hour ?? 0, long);
    if (e.id === 'note') return this.remind(e.day ?? '', e.want ?? '', long);
  }
  private phoneTop() { return this.phone.spot(0.5, 0.86, new Vector3()); }

  /** Somebody presses a button: the last visit is over. */
  private begin(id: string) {
    const { show } = this.bench;
    this.wrong = false;
    this.phone.jump(0.7);
    this.phone.glass = { kind: 'ready' };
    this.you.hop(0.5);
    this.open.goal = 0;
    if (this.letter) { const { letter } = this; show.finish(letter); show.run(letter, 0.2, (t) => { letter.size = 1 - t; }, () => { letter.live = false; }); this.letter = null; }
    if (this.flag) { const { flag } = this; show.finish(flag); show.run(flag, 0.2, (t) => { flag.size = 1 - t; }, () => { flag.live = false; }); this.flag = null; }
    if (this.you.at.distanceTo(YOU) > 0.1) this.home();
    // A new visit starts with an empty page. Moving a visit does not: the old one is still written there.
    if (this.shown !== this.truth.here) this.today(0.45);
    if (id !== 'move') { this.page.set('', true); this.clock(null); if (this.pinned) this.drop(); }
  }
  private home() { this.you.grow(false); this.bench.show.after(this.bench.show.still ? 0 : 0.22, () => { this.you.stand(YOU, 0.7); this.you.grow(true); }); }

  /** A card with a day on it hops from one place to the next. */
  private send(id: string, from: Vector3, to: Vector3, day: string, hour: number, long: number) {
    const { words } = this.bench;
    const thing = this.cards.take(dayColor(day));
    const time = hour ? `:${clockText(hour)}` : '';
    const word = words.take(`day:${day}${time}`, 0.54, 0.27, thing);
    word.at.set(0, 0, 0.0185);
    this.moving.set(id, thing);
    if (this.held?.who === 'phone' && id === 'card') this.letGo();
    if (id === 'card') { this.phone.glass = { kind: 'day', day, color: dayColor(day), time: clockText(hour) }; this.phone.jump(0.5); sound('swoosh'); }
    this.travel(thing, long, (t) => {
      const u = smooth(t);
      thing.at.lerpVectors(from, to, u);
      thing.at.y += Math.sin(t * Math.PI) * 0.62;
      thing.turn.set(-0.3 - Math.sin(t * Math.PI) * 0.5, Math.sin(t * Math.PI * 2) * 0.5, 0);
      thing.size = Math.min(1, out(clamp(t * 5))) * (1 - clamp((t - 0.86) * 4) * 0.35);
      this.hot.copy(thing.at);
    }, () => {
      sound('parcel', 1.2);
      if (id === 'card') this.flip.kick(6);
      if (id === 'copy') { this.roll.goal += Math.PI; this.clerk.hop(); }
      this.bench.show.run(thing, 0.16, (t) => { thing.size = (1 - t) * 0.65; }, () => { thing.live = false; this.moving.delete(id); });
    });
  }

  private write(day: string, hour: number, long: number) {
    const { show, puffs } = this.bench;
    this.flip.kick(9);
    this.hot.copy(OPEN);
    show.after(long * 0.25, () => { this.page.set(day); this.clock(hour); sound('tick'); puffs.spray({ at: [OPEN.x, OPEN.y + 0.16, OPEN.z + 0.05], count: 5, color: [PAPER, dayColor(day)], speed: 0.5, up: 0.9, size: 0.02, long: 0.4 }); });
  }
  /** The time on the right page. */
  private clock(hour: number | null) {
    if (this.time) this.time.live = false;
    this.time = null;
    if (hour === null) return;
    const word = this.bench.words.take(`time:${clockText(hour)}`, 0.36, 0.18);
    word.at.copy(this.onPage(0.223));
    word.turn.set(LEAN - Math.PI / 2, 0, 0);
    this.time = word;
  }

  /** Both clocks run to the moment that somebody asks about. Then the light goes to the calendar they really read. */
  private look(who: string, where: Where, day: string, hour: number, long: number) {
    const { show } = this.bench;
    const here = where === 'here' ? hour : hour - AHEAD;
    this.run(here, long * 0.55);
    // The same moment has one day here and maybe another one in London.
    const ours = where === 'here' ? day : beside(day, here < 0 ? -1 : 0), theirs = where === 'london' ? day : beside(day, hour + AHEAD >= 24 ? 1 : 0);
    show.after(show.still ? 0 : long * 0.3, () => { this.leaves.here.set(ours); this.leaves.london.set(theirs); });
    const page = PAGE[where];
    const eyes = who === 'phone' ? this.phone.spot(0.5, 0.9, new Vector3()) : at(PRESS.x, 0.86, PRESS.z - 0.14);
    if (who === 'press') { this.clerk.look = page; this.clerk.nod(); }
    this.looked[where] = 1.4;
    this.hot.copy(page);
    sound('whirr', 0.8);
    show.run(this.beam, long * 1.25, (t) => this.beam.aim(eyes, page, show.still ? 1 : out(clamp((t - 0.28) * 4)) * (1 - clamp((t - 0.86) * 7))), () => { this.beam.off(); this.clerk.look = null; });
    // What was read comes back as a card.
    show.after(long * 0.6, () => { this.leaves[where].wink(); this.hold(who, day, at(page.x, page.y + 0.1, page.z + 0.12), long * 0.4); });
  }
  private hold(who: string, day: string, from: Vector3 | null, long: number) {
    const { words } = this.bench;
    this.letGo();
    const thing = this.cards.take(dayColor(day));
    const word = words.take(`day:${day}`, 0.5, 0.25, thing);
    word.at.set(0, 0, 0.0185);
    const home = who === 'phone' ? at(PHONE.x + 0.12, 1.3, PHONE.z - 0.1) : at(PRESS.x - 0.02, 1.22, PRESS.z - 0.2);
    this.held = { who, thing, word, day };
    this.travel(thing, Math.max(0.12, long), (t) => { thing.at.lerpVectors(from ?? home, home, smooth(t)); thing.at.y += from ? Math.sin(t * Math.PI) * 0.2 : 0; thing.turn.set(-0.3, 0, 0); thing.size = mix(from ? 0.6 : 0, 1, t); }, () => sound('tick', 1.3));
  }
  private letGo() { const { held } = this; if (!held) return; this.bench.show.drop(held.thing); held.thing.live = false; held.word.live = false; this.held = null; }

  /** One day on, or one day back: the card rolls over. */
  private turn(who: string, by: number, day: string, long: number) {
    const { show, words } = this.bench;
    if (!this.held || this.held.who !== who) this.hold(who, beside(day, -by), null, 0.1);
    const { thing, word } = this.held!;
    show.finish(thing);
    if (who === 'press') this.roll.goal += by * Math.PI;
    let done = false;
    sound('whirr', 1.4);
    show.run(thing, long, (t) => {
      const u = show.still ? t : smooth(t);
      thing.turn.x = -0.3 - by * u * Math.PI * 2;
      thing.size = 1 + Math.sin(t * Math.PI) * 0.25;
      if (u > 0.5 && !done) { done = true; word.field = words.field(`day:${day}`); thing.color.set(dayColor(day)); }
    }, () => { thing.turn.x = -0.3; if (this.held) this.held.day = day; sound('knock', 1.3); });
  }

  /** The reminder is printed and hangs on the board. */
  private pin(day: string, long: number) {
    const { puffs } = this.bench;
    if (this.pinned) this.drop();
    this.clerk.stamp();
    this.roll.goal += Math.PI;
    sound('knock');
    const from = this.held?.who === 'press' ? this.held.thing.at.clone() : at(PRESS.x, 0.62, PRESS.z + 0.1);
    this.letGo();
    const thing = this.paper(day);
    this.pinned = { day, thing };
    this.hot.copy(PIN);
    this.travel(thing, long, (t) => { thing.at.lerpVectors(from, PIN, smooth(t)); thing.at.y += Math.sin(t * Math.PI) * 0.25; thing.turn.set(-0.12, 0, (1 - t) * 0.8); thing.size = mix(0.5, 0.92, pop(t)); }, () => { sound('tick', 0.7); puffs.spray({ at: [PIN.x, PIN.y + 0.16, PIN.z + 0.08], count: 6, color: [PAPER, '#8f6bff'], speed: 0.6, up: 0.7, size: 0.02, long: 0.4 }); });
  }
  private paper(day: string) {
    const thing = this.papers.take();
    const word = this.bench.words.take(`day:${day}`, 0.42, 0.21, thing);
    word.at.set(0, -0.045, 0.0095);
    return thing;
  }
  /** The old reminder falls off the board. */
  private drop() {
    const { pinned } = this;
    if (!pinned) return;
    this.pinned = null;
    const { thing } = pinned, { show } = this.bench;
    show.finish(thing);
    const { x, y, z } = thing.at;
    show.run(thing, 0.45, (t) => { thing.at.set(x + t * 0.12, y - bounce(t) * (y - 0.06), z + t * 0.3); thing.turn.x = -0.12 - t * 1.4; thing.size = 0.92 * (1 - clamp((t - 0.65) * 2.9)); }, () => { thing.live = false; });
  }

  /** The reminder reaches a person. They come on the day it says. */
  private remind(day: string, want: string, long: number) {
    const { show, puffs, words } = this.bench;
    const { you } = this;
    this.wrong = day !== want;
    // Their real day stands at the door.
    const pole = this.poles.take(dayColor(want));
    if (this.flag) this.flag.live = false;
    this.flag = pole;
    const sign = words.take(`day:${want}`, 0.5, 0.25, pole);
    sign.at.set(0, 0.6, 0.02);
    const goal = at(DOOR.x + 0.5, 0, DOOR.z + 0.72);
    show.run(pole, 0.45, (t) => { pole.at.set(goal.x, show.still ? 0 : (1 - bounce(t)) * 0.9, goal.z); pole.size = show.still ? 1 : clamp(t * 6); pole.turn.y = show.still ? 0 : (1 - t) * 2; });
    // The note itself stays on the board: this is a copy that flies.
    const thing = this.paper(day);
    this.letter = thing;
    const from = at(PIN.x, PIN.y + 0.1, PIN.z + 0.1), over = at(STEP.x - 0.28, 1.02, STEP.z);
    show.drop(you);
    you.stand(at(STEP.x - 0.5, 0, STEP.z + 0.1), 0.9);
    you.now(false);
    you.grow(true);
    puffs.spray({ at: [STEP.x - 0.5, 0.2, STEP.z + 0.1], count: 8, color: [PAPER, you.color], speed: 0.8, up: 1, size: 0.03, long: 0.5 });
    sound('swoosh', 1.2);
    this.travel(thing, long, (t) => { thing.at.lerpVectors(from, over, smooth(t)); thing.at.y += Math.sin(t * Math.PI) * 0.35; thing.turn.set(-0.25, Math.sin(t * 6) * 0.3 * (1 - t), Math.sin(t * 5) * 0.2 * (1 - t)); thing.size = mix(0.8, 0.95, t); this.hot.copy(thing.at); }, () => {
      this.hot.copy(this.damage);
      if (this.wrong) this.locked(); else this.welcome();
    });
  }
  private welcome() {
    const { show, puffs } = this.bench;
    this.open.goal = 1;
    sound('coin');
    this.you.go(IN, null, 0.5, Math.PI * 0.94, () => { this.you.hop(1.1); this.you.figure.once('Cheer'); puffs.spray({ at: [DOOR.x - 0.1, 0.8, DOOR.z + 0.4], count: 16, color: ['#ffc83d', '#5fd6b0', '#fff0cf', '#8f6bff'], speed: 1.3, up: 1.7, size: 0.03, long: 0.9 }); });
    const { letter } = this;
    if (letter) show.after(0.1, () => { const { x, y, z } = letter.at; show.run(letter, 0.5, (t) => { letter.at.set(mix(x, IN.x - 0.42, t), y + t * 0.16, mix(z, IN.z + 0.24, t)); }); });
  }
  private locked() {
    this.you.go(at(STEP.x - 0.04, 0, STEP.z - 0.16), null, 0.4, Math.PI * 0.96, () => {
      const knock = () => { this.bang.kick(8); this.you.hop(0.5); sound('knock', 0.8); };
      knock();
      this.bench.show.after(0.22, knock);
      this.bench.show.after(0.7, () => { this.you.group.rotation.y = 0.35; this.you.figure.once('Hit_A'); });
    });
  }

  /** The app says no. The card falls on the floor. */
  private refuse(long: number) {
    const { show, words } = this.bench;
    this.wrong = true;
    this.letGo();
    this.phone.shake();
    this.phone.glass = { kind: 'no' };
    sound('fall');
    const thing = this.moving.get('card') ?? this.cards.take('#c9d2d6');
    if (!this.moving.has('card')) { const word = words.take('mark:no', 0.4, 0.2, thing); word.at.set(0, 0, 0.0185); }
    this.moving.delete('card');
    show.drop(thing);
    thing.live = true;
    const from = this.phoneTop();
    this.travel(thing, Math.max(0.6, long * 1.5), (t) => { thing.at.set(from.x + 0.1 + t * 0.62, mix(from.y + Math.sin(Math.min(1, t * 2) * Math.PI) * 0.1, 0.05, bounce(clamp(t * 1.1))), from.z + 0.2 + t * 0.34); thing.turn.set(-t * 1.5, 0, t * 5); thing.size = 0.95; }, () => { show.run(thing, 1.6, (t) => { thing.size = 0.95 * (1 - clamp((t - 0.7) * 3.4)); }, () => { thing.live = false; }); });
    this.you.figure.once('Hit_A');
  }

  // ------------------------------------------------------------------ the truth

  /** Clocks, sky and light in the windows go to an hour of our day. It may be yesterday or tomorrow there. */
  private run(here: number, long: number) {
    this.shown = here;
    this.dials.here.spin(near(this.dials.here.hours, here), long);
    this.dials.london.spin(near(this.dials.here.hours, here) + AHEAD, long);
  }
  note(table: Table) {
    if (table.kind !== 'wrong-day') return;
    const jump = table.here !== this.truth.here;
    this.truth = table;
    // Somebody moved the time itself.
    if (jump) { sound('whirr'); this.today(0.9); }
  }
  private today(long: number) {
    const { here, londonDay } = this.truth;
    this.run(here, long);
    this.leaves.here.set('Thu', long === 0);
    this.leaves.london.set(londonDay, long === 0);
  }
  lay(table: Table | null, now: boolean) {
    this.truth = table?.kind === 'wrong-day' ? table : { ...NOW };
    const { diary, hour, note, here } = this.truth;
    // While somebody stands at the door, the clocks stay at the moment it is about.
    if ((now || !this.letter) && (this.shown !== here || this.leaves.london.day !== this.truth.londonDay || this.leaves.here.day !== 'Thu')) this.today(now ? 0 : 0.8);
    if (now) { this.dials.here.set(here); this.dials.london.set(here + AHEAD); }
    if (this.page.day !== diary) { this.page.set(diary, now); this.clock(diary ? hour : null); }
    if (this.held) this.letGo();
    if ((this.pinned?.day ?? '') === note) return;
    if (this.pinned) this.drop();
    if (!note) return;
    const thing = this.paper(note);
    thing.at.copy(PIN);
    thing.turn.set(-0.12, 0, 0);
    thing.size = 0.92;
    this.pinned = { day: note, thing };
  }
  clear() {
    const { show, words } = this.bench;
    for (const herd of [this.cards, this.papers, this.poles]) { herd.all.forEach((thing) => show.drop(thing)); herd.clear(); }
    words.clear();
    for (const leaf of [this.leaves.here, this.leaves.london, this.page]) leaf.lose();
    this.moving.clear();
    this.held = this.pinned = null;
    this.letter = this.flag = this.time = null;
    this.wrong = false;
    this.shown = -99;
    this.open.set(0);
    this.beam.off();
    this.clerk.look = null;
    this.phone.glass = { kind: 'ready' };
    this.you.stand(YOU, 0.7);
    this.you.now(true);
  }
  loose() { return [...this.moving.values(), ...[this.letter, this.flag, this.pinned?.thing ?? null].filter((thing) => thing !== null)]; }
  rough() {}
  /** Somebody came on the wrong day, or the app sent them away. */
  harm() { return this.wrong; }
  alarm(on: boolean) { this.beacon.on = on; }
  crash(on: boolean) { this.phone.glass = { kind: on ? 'dead' : 'ready' }; if (on) this.phone.shake(); }
  spill() { this.bang.kick(8); this.flip.kick(8); }
  /** Moves a thing. Without movement it is simply there. */
  private travel(thing: Thing, long: number, step: (t: number) => void, end?: () => void) {
    const { show } = this.bench;
    if (!show.still) { show.run(thing, long, step, end); return; }
    show.run(thing, long, (t) => { if (t >= 1) step(1); }, end);
  }

  // ------------------------------------------------------------------ every picture

  update(dt: number, time: number) {
    const { bench } = this;
    const { lights, blobs, show, paints } = bench;
    const { lamps } = paints, power = paints.power.value, ease = 1 - Math.exp(-7 * dt);
    const dark = (hour: number) => { const h = ((hour % 24) + 24) % 24; return clamp(Math.abs(h - 13) - 5); };

    for (const where of ['here', 'london'] as const) {
      const dial = this.dials[where];
      dial.update(dt);
      // Noon stands on top.
      this.skies[where].rotation.z = -((dial.hours - 12) / 24) * Math.PI * 2;
      this.looked[where] = Math.max(0, this.looked[where] - dt);
      const seen = clamp(this.looked[where] * 2);
      const lamp = where === 'here' ? LAMP.here : LAMP.london;
      lamps[lamp] = mix(lamps[lamp], 0.42 + seen * 0.4, ease);
      lights.glow(PAGE[where].x, PAGE[where].y, PAGE[where].z + 0.14, 1.25, WARM, seen * 0.42 * power);
      lights.glow(dial.group.position.x + (where === 'here' ? HERE.x : LONDON.x), dial.group.position.y, (where === 'here' ? HERE.z : LONDON.z) + 0.4, where === 'here' ? 0.7 : 0.9, where === 'here' ? WARM : COOL, 0.2 * power);
    }
    this.lamps.hut = mix(this.lamps.hut, 0.12 + dark(this.dials.here.hours) * 0.9, ease);
    lamps[LAMP.hut] = this.lamps.hut;
    lamps[LAMP.window] = mix(lamps[LAMP.window], 0.12 + dark(this.dials.london.hours) * 0.9, ease);
    lamps[LAMP.base] = 1;

    // The door: warm and wide open on the right day, dark on every other.
    const open = this.open.update(dt), bang = this.bang.update(dt);
    this.door.rotation.y = -clamp(open, 0, 1.1) * 1.9 + (show.still ? 0 : bang * 0.02);
    this.lamps.door = mix(this.lamps.door, this.open.goal ? 1.15 : 0.03, ease);
    lamps[LAMP.door] = this.lamps.door;
    lights.glow(DOOR.x - 0.12, 0.42, DOOR.z + 0.34, 1.5, WARM, this.lamps.door * 0.4 * power);
    this.beacon.update(dt, time, show.still);
    if (this.beacon.on) lights.glow(DOOR.x + 0.3, 1.24, DOOR.z, 1.5, RED, show.still ? 0.6 : 0.45 + 0.3 * Math.sin(time * 12));

    // The diary and the press never quite stand still.
    const flip = this.flip.update(dt);
    this.leaf.rotation.x = LEAN - (show.still ? 0 : flip * 0.02);
    this.drum.rotation.x = this.roll.update(dt);
    this.clerk.update(dt, time);
    if (this.held && !show.still && !bench.show.busy) this.held.thing.at.y += Math.sin(time * 4) * 0.0006;
    this.phone.update(dt, time);
    this.you.update(dt, time);
    for (const herd of [this.cards, this.papers, this.poles]) herd.draw();

    blobs.put(PHONE.x, 0, PHONE.z, 0.95, 0.6);
    blobs.put(HERE.x, 0, HERE.z, 1.3, 1);
    blobs.put(LONDON.x, 0, LONDON.z, 0.95, 1);
    blobs.put(PAGE.here.x, 0, PAGE.here.z, 0.4, 0.5);
    blobs.put(PAGE.london.x, 0, PAGE.london.z, 0.4, 0.5);
    blobs.put(DIARY.x, 0, DIARY.z, 1.15, 0.8);
    blobs.put(PRESS.x, 0, PRESS.z, 1.3, 0.9);
    blobs.put(PRESS.x + 0.66, 0, PRESS.z + 0.02, 0.6, 0.6);
    blobs.put(DOOR.x, 0, DOOR.z, 1.3, 1);
    if (this.flag) blobs.put(this.flag.at.x, 0, this.flag.at.z, 0.35, 0.7);
  }
}
const clockText = (hour: number) => `${Math.floor(hour)}.${hour % 1 ? '30' : '00'}`;
/** The nearest way from one hour to another, so the hands never spin back through half a day. */
const near = (from: number, hour: number) => { let to = hour; while (to < from - 12) to += 24; while (to > from + 12) to -= 24; return to; };
