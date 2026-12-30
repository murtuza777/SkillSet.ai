import { CapsuleGeometry, CatmullRomCurve3, Color, CylinderGeometry, Group, Mesh, SphereGeometry, TorusGeometry, TubeGeometry, Vector3, type Object3D } from 'three';

import type { Stop, Table, Trace } from '@/game/types';
import { sound } from '@/ui/sound';

import { build, turned, type Bit } from '../shapes';
import type { Bench, Family, Key, Pull } from './family';
import { COPY, CREAM, INK, LAMP, METAL, MINT, PAPER, PLUM, STEEL, TEAL, UNKNOWN, WOOD, wishColor } from './paint';
import { Beacon, crescent, dashes, Dial, greens, hitbox, mat, Phone } from './parts';
import { Peg } from './peg';
import { block, bounce, chance, clamp, Herd, mix, out, pop, smooth, Spring, type Thing } from './tools';
import { wire, Wires } from './wires';
import type { Sign, Word } from './words';

const at = (x: number, y: number, z: number) => new Vector3(x, y, z);
type Twist = Extract<Table, { kind: 'twice' }>;

const PHONE = at(-2.5, 0, 0.4), MAST = at(-1.42, 0, -0.66), SHOP = at(-0.2, 0, -0.64), RACK = at(-0.2, 0, 0.14), CARD = at(1.14, 0, -0.96), TILL = at(2.2, 0, 0.36), HUT = at(0.92, 0, 1.0), BIN = at(-0.98, 0, 0.42);
/** The four columns of the till. An order keeps its column, so two coins for one order stand on each other. */
const WIDE = 0.305;
const COLUMNS = [0, 1, 2, 3].map((i) => TILL.x + (i - 1.5) * WIDE);
const COIN = 0.282, FOOT = 0.35, ROWS = 4;
const SLOTS = [0, 1, 2, 3, 4, 5].map((i) => at(RACK.x + ((i % 3) - 1) * 0.31, i < 3 ? 0.085 : 0.305, RACK.z + (i < 3 ? 0.16 : -0.12)));
const HANG = 0.25;
const WARM = new Color('#ffb04a'), COOL = new Color('#8fd9ff'), GREEN = new Color('#4fe0b8'), RED = new Color('#ff5a3c');

interface Fly { thing: Thing; kind: 'parcel' | 'answer'; wish: number; tag: string; stop: Stop }
interface Kept { thing: Thing; wish: number; tag: string; later: boolean; word: Word | null; mark: Word | null }
interface Column { wish: number; coins: Thing[]; more: number; ticket: Word | null; sign: Word | null; hop: Spring }

const digits = (tag: string) => (/\d/.test(tag) ? tag.replace(/\D/g, '').slice(0, 3) : tag.slice(0, 2));
const label = (tag: string, later: boolean) => (tag ? `tag:${digits(tag)}${later ? ':moon' : ''}` : later ? 'tag:' : '');

/** "People are charged twice for one order." Parcels ride on a wire, coins stand in a glass till. */
export class Twice implements Family {
  readonly id = 'twice' as const;
  readonly group = new Group();
  readonly pieces: Object3D[] = [];
  readonly keys: Key[] = [
    { id: 'now', color: '#ffc83d', x: -2.2, v: 0.29, r: 0.215, label: 'ORDER' },
    { id: 'later', color: '#8f7be0', x: -1.58, v: 0.29, r: 0.14, label: 'PAY LATER' },
  ];
  readonly pulls: Pull[] = [
    { id: 'waiting', x: -0.92, color: MINT, label: 'WIFI DROPS:WAITING' },
    { id: 'sending', x: -0.3, color: '#ff9f43', label: 'WIFI DROPS:SENDING' },
    { id: 'card', x: 0.32, color: PLUM, label: 'CARD FIRM:SO SLOW' },
    { id: 'closing', x: 0.94, color: '#4d8dff', label: 'SKIP TO:CLOSING', spring: true },
  ];
  readonly spots: Partial<Record<Stop, Vector3>> = { phone: at(PHONE.x, 0.7, PHONE.z), mast: at(MAST.x, 1.2, MAST.z), server: at(RACK.x, 0.4, RACK.z), card: at(CARD.x, 0.7, CARD.z), till: at(TILL.x, 0.7, TILL.z), night: at(HUT.x, 0.4, HUT.z) };
  readonly damage = at(TILL.x - 0.12, 1.72, TILL.z);
  readonly hot = at(PHONE.x, 0.7, PHONE.z);
  readonly touch: Family['touch'] = [];

  private phone: Phone;
  private dial: Dial;
  private cashier: Peg;
  private clerk: Peg;
  private beacon: Beacon;
  private wires: Wires;
  private lines = {
    go: [wire(at(PHONE.x + 0.17, 1.33, PHONE.z - 0.28), at(MAST.x, 1.66, MAST.z + 0.1), '#ffe2a0'), wire(at(MAST.x, 1.66, MAST.z + 0.1), at(RACK.x + 0.02, 1.06, RACK.z + 0.02), '#ffe2a0')],
    back: [wire(at(MAST.x, 1.4, MAST.z + 0.16), at(RACK.x - 0.44, 0.86, RACK.z + 0.02), '#5fe0bd'), wire(at(PHONE.x - 0.17, 1.2, PHONE.z - 0.22), at(MAST.x, 1.4, MAST.z + 0.16), '#5fe0bd')],
    cash: [wire(at(CARD.x + 0.36, 1.62, CARD.z + 0.3), at(TILL.x - 0.12, 1.84, TILL.z), '#f2d9ff', 0.05)],
  };
  private tube = new CatmullRomCurve3([at(RACK.x + 0.52, 0.2, -0.02), at(RACK.x + 0.66, 0.24, -0.06), at(RACK.x + 0.8, 0.6, -0.26), at(CARD.x - 0.44, 0.66, -0.5), at(CARD.x - 0.3, 0.52, -0.58)]);
  private rail = new CatmullRomCurve3([at(HUT.x, 0, HUT.z + 0.02), at(HUT.x - 0.04, 0, 0.74), at(0.72, 0, 0.44), at(0.52, 0, 0.34)]);
  private rack = new Group();
  private till = new Group();
  private card = new Group();
  private parcels: Herd;
  private answers: Herd;
  private slips: Herd;
  private capsules: Herd;
  private coins: Herd;
  private flying = new Map<string, Fly>();
  private kept: Kept[] = [];
  private litter: Thing[] = [];
  private columns: Column[] = COLUMNS.map(() => ({ wish: 0, coins: [], more: 0, ticket: null, sign: null, hop: new Spring(0, 0, 260, 9) }));
  private wanted = 0;
  private count = 0;
  private sum: Sign;
  private nod = new Spring(0, 0, 280, 9);
  private shake = new Spring(0, 0, 300, 7);
  private tillHop = new Spring(0, 0, 320, 10);
  private window = new Spring(0, 0, 200, 16);
  private rough_: Record<string, boolean> = {};
  private slow = false;
  private sparks = 0;
  private snores: { word: Word; age: number }[] = [];
  private snore = 0;
  private night = 0;
  private walk: { t: number } = { t: 0 };
  private point = new Vector3();
  private waves: Thing[];
  private arcs: Herd;
  private calm = 0;

  constructor(private bench: Bench) {
    const { paints, show, words, kit } = bench;
    const piece = (home: Vector3, ...parts: Object3D[]) => {
      const group = new Group();
      group.position.set(home.x, 0, home.z);
      group.userData.home = { x: home.x, z: home.z };
      // Parts are placed on the table, not on the piece.
      for (const part of parts) { part.position.x -= home.x; part.position.z -= home.z; group.add(part); }
      this.pieces.push(group);
      this.group.add(group);
      return group;
    };
    const still = (bits: Bit[], home: Vector3) => {
      const mesh = new Mesh(build(bits), paints.toy);
      mesh.position.copy(home);
      mesh.castShadow = mesh.receiveShadow = true;
      return mesh;
    };

    // ---- the board itself: painted ways, mats under the stations, some green
    const ways = still([
      ...dashes([at(-2.16, 0, 0.36), at(-1.5, 0, 0.12), at(-0.8, 0, 0.1)], '#5fa9ab', 0.05),
      ...dashes([at(0.36, 0, -0.12), at(0.8, 0, -0.5)], '#5fa9ab', 0.05),
      ...dashes([at(1.62, 0, -0.62), at(1.84, 0, 0.1)], '#5fa9ab', 0.05),
      mat(PHONE.x, PHONE.z, 0.94, 0.94), mat(-0.2, -0.24, 1.42, 1.5), mat(CARD.x, CARD.z + 0.02, 1.3, 1.0), mat(TILL.x, TILL.z + 0.06, 1.6, 0.9), mat(HUT.x, HUT.z, 0.66, 0.62),
    ], at(0, 0, 0));
    ways.castShadow = false;
    const garden = greens(kit.assets, paints, [['tree_single_A', -2.72, -1.12, 0.62, 0], ['tree_single_B', -2.36, -1.2, 0.5, 1], ['tree_single_A', 0.42, -1.24, 0.5, 2], ['tree_single_B', 2.74, -1.14, 0.66, 0.4], ['tree_single_A', 2.4, -1.26, 0.52, 1.2], ['bush', -0.86, -1.1, 0.9, 0], ['bush', 1.86, -1.16, 0.9, 1], ['bush', 2.86, 0.98, 0.8, 1]]);
    piece(at(0, 0, 0), ways, garden);

    // ---- phone
    this.phone = new Phone(paints, show, '#ffe9bd', 1, 0.3);
    this.phone.group.position.copy(PHONE);
    this.phone.group.rotation.y = 0.12;
    const post = still([
      [new CylinderGeometry(0.022, 0.03, 1.34, 8), STEEL, { at: [0.38, 0.67, -0.24] }, METAL],
      [block(0.56, 0.03, 0.04, 0.01), STEEL, { at: [0.2, 1.3, -0.24] }, METAL],
      [new CylinderGeometry(0.05, 0.05, 0.03, 14), TEAL, { at: [0.17, 1.33, -0.26], turn: [Math.PI / 2, 0, 0] }],
      [new CylinderGeometry(0.04, 0.04, 0.03, 14), MINT, { at: [-0.17, 1.2, -0.22], turn: [Math.PI / 2, 0, 0] }],
      [block(0.02, 0.12, 0.02, 0), STEEL, { at: [-0.06, 1.25, -0.24], turn: [0, 0, 1.0] }, METAL],
    ], PHONE);
    piece(PHONE, this.phone.group, post);
    this.touch.push({ part: hitbox(0.7, 1.2, 0.5, at(PHONE.x, 0.6, PHONE.z), this.group), id: 'now' });

    // ---- mast, with two wires: orders go over, answers come back
    this.wires = new Wires([...this.lines.go, ...this.lines.back, ...this.lines.cash], paints.power);
    const mast = still([
      [turned([[0, 0], [0.3, 0], [0.31, 0.05], [0.24, 0.1], [0.13, 0.13], [0, 0.13]], 22), TEAL],
      ...[0, 1, 2, 3, 4, 5].map((i): Bit => [new CylinderGeometry(0.052 - i * 0.004, 0.056 - i * 0.004, 0.27, 12), i % 2 ? '#ff9f43' : CREAM, { at: [0, 0.24 + i * 0.27, 0] }]),
      [block(0.06, 0.05, 0.34, 0.012), STEEL, { at: [0, 1.66, 0.04] }, METAL],
      [block(0.06, 0.05, 0.4, 0.012), STEEL, { at: [0, 1.4, 0.06] }, METAL],
      [new CylinderGeometry(0.065, 0.065, 0.035, 14), '#ffe2a0', { at: [0, 1.66, 0.12], turn: [Math.PI / 2, 0, 0] }, LAMP.go],
      [new CylinderGeometry(0.055, 0.055, 0.035, 14), '#5fe0bd', { at: [0, 1.4, 0.18], turn: [Math.PI / 2, 0, 0] }, LAMP.back],
      [new SphereGeometry(0.062, 14, 10), '#ffd9a0', { at: [0, 1.9, 0] }, LAMP.mast],
      [new CylinderGeometry(0.012, 0.02, 0.14, 7), STEEL, { at: [0, 1.79, 0] }, METAL],
    ], MAST);
    const arc = build([[new TorusGeometry(0.5, 0.045, 5, 12, 1.5).rotateZ(-0.75), '#ffffff', {}, -3], [new TorusGeometry(0.5, 0.045, 5, 12, 1.5).rotateZ(Math.PI - 0.75), '#ffffff', {}, -3]]);
    this.arcs = new Herd(arc, paints.toy, 3, false);
    this.waves = [0, 1, 2].map(() => this.arcs.take('#8fe9ff'));
    this.wires.mesh.position.set(0, 0, 0);
    piece(MAST, mast, this.wires.mesh, this.arcs.mesh);

    // ---- the shop with its clock, and in front of it the shelf: the list of orders
    const shop = new Mesh(kit.assets.toy('building_E'), paints.sheet);
    shop.scale.setScalar(0.44);
    shop.position.copy(SHOP);
    shop.position.y = -0.03;
    shop.castShadow = shop.receiveShadow = true;
    this.dial = new Dial(paints, show, 0.25, TEAL);
    this.dial.group.position.set(SHOP.x + 0.1, 1.2, SHOP.z + 0.16);
    this.dial.set(19.7);
    const roof = still([[block(0.5, 0.1, 0.16, 0.03), CREAM, { at: [0.1, 0.96, 0.13] }], [new CylinderGeometry(0.03, 0.03, 0.1, 8), STEEL, { at: [0.1, 0.92, 0.13] }, METAL]], SHOP);
    piece(SHOP, shop, roof, this.dial.group);
    this.rack.add(still([
      [block(1.06, 0.07, 0.62, 0.03), WOOD, { at: [0, 0.035, 0.02] }],
      [block(1.02, 0.24, 0.3, 0.025), TEAL, { at: [0, 0.17, -0.14] }],
      [block(1.06, 0.36, 0.05, 0.02), WOOD, { at: [0, 0.42, -0.3] }],
      ...[-1.5, -0.5, 0.5, 1.5].flatMap((i): Bit[] => [[block(0.018, 0.07, 0.27, 0.006), CREAM, { at: [i * 0.31, 0.1, 0.17] }], [block(0.018, 0.08, 0.26, 0.006), CREAM, { at: [i * 0.31, 0.32, -0.12] }]]),
      [block(1.02, 0.05, 0.02, 0.006), CREAM, { at: [0, 0.075, 0.325] }],
      // The post that holds the end of both wires.
      [new CylinderGeometry(0.024, 0.03, 1.1, 8), STEEL, { at: [-0.5, 0.55, -0.2] }, METAL],
      [block(0.58, 0.03, 0.04, 0.01), STEEL, { at: [-0.24, 1.07, -0.14], turn: [0, 0, 0] }, METAL],
      [new CylinderGeometry(0.045, 0.045, 0.03, 12), TEAL, { at: [0.02, 1.06, -0.13], turn: [Math.PI / 2, 0, 0] }],
      [new CylinderGeometry(0.038, 0.038, 0.03, 12), MINT, { at: [-0.44, 0.86, -0.13], turn: [Math.PI / 2, 0, 0] }],
    ], at(0, 0, 0)));
    this.rack.position.copy(RACK);
    const bin = still([
      [turned([[0, 0.01], [0.13, 0.01], [0.17, 0.24], [0.185, 0.24], [0.185, 0.26], [0.155, 0.26], [0.12, 0.03], [0, 0.03]], 16), STEEL],
      [new TorusGeometry(0.17, 0.014, 5, 18), CREAM, { at: [0, 0.255, 0], turn: [Math.PI / 2, 0, 0] }],
    ], BIN);
    piece(RACK, this.rack, bin);

    // ---- the card company: a bank with one big window and a man who needs sleep
    this.cashier = new Peg(paints, '#ff9f43', 'visor');
    this.cashier.group.scale.setScalar(1.42);
    this.cashier.group.position.set(CARD.x, 0.34, CARD.z + 0.14);
    this.card.add(still([
      [block(1.1, 0.1, 0.8, 0.03), '#4b3880', { at: [0, 0.05, 0] }],
      [block(1.0, 0.36, 0.66, 0.03), '#8f7be0', { at: [0, 0.27, 0] }],
      [block(0.13, 0.92, 0.66, 0.02), '#8f7be0', { at: [-0.435, 0.86, 0] }],
      [block(0.13, 0.92, 0.66, 0.02), '#8f7be0', { at: [0.435, 0.86, 0] }],
      [block(0.78, 0.9, 0.05, 0.01), '#ffcf8f', { at: [0, 0.86, -0.27] }, LAMP.window],
      [block(0.86, 0.06, 0.24, 0.02), CREAM, { at: [0, 0.45, 0.34] }],
      ...[0, 1, 2, 3, 4].map((i): Bit => [block(0.186, 0.03, 0.24, 0.012), i % 2 ? CREAM : PLUM, { at: [(i - 2) * 0.186, 1.27, 0.42], turn: [0.42, 0, 0] }]),
      [block(1.1, 0.1, 0.76, 0.03), '#4b3880', { at: [0, 1.35, 0] }],
      // The biggest card in town stands on the roof.
      [block(0.8, 0.5, 0.05, 0.05), '#4d8dff', { at: [-0.12, 1.72, 0.04], turn: [-0.16, 0, 0.1] }],
      [block(0.8, 0.1, 0.056, 0), INK, { at: [-0.13, 1.82, 0.03], turn: [-0.16, 0, 0.1] }],
      [block(0.15, 0.12, 0.065, 0.02), '#d9a24a', { at: [-0.33, 1.65, 0.06], turn: [-0.16, 0, 0.1] }, METAL],
      [block(0.28, 0.035, 0.062, 0), PAPER, { at: [0.08, 1.62, 0.06], turn: [-0.16, 0, 0.1] }],
      [new CylinderGeometry(0.02, 0.02, 0.2, 7), STEEL, { at: [-0.3, 1.45, -0.02] }, METAL],
      [new CylinderGeometry(0.02, 0.02, 0.2, 7), STEEL, { at: [0.08, 1.45, -0.02] }, METAL],
      [new CylinderGeometry(0.022, 0.028, 0.26, 7), STEEL, { at: [0.36, 1.51, 0.28] }, METAL],
      [new CylinderGeometry(0.05, 0.05, 0.03, 12), PLUM, { at: [0.36, 1.63, 0.32], turn: [Math.PI / 2, 0, 0] }],
    ], at(0, 0, 0)));
    this.card.position.copy(CARD);
    const pipe = new Mesh(new TubeGeometry(this.tube, 24, 0.105, 12), paints.glass);
    const cuffs = this.tube.getPoint(0.02), cuffe = this.tube.getPoint(0.98), top = this.tube.getPoint(0.5);
    const collars = still([
      [new TorusGeometry(0.112, 0.024, 6, 16), STEEL, { at: [cuffs.x, cuffs.y, cuffs.z], turn: [0, Math.PI / 2 - 0.4, 0] }, METAL],
      [new TorusGeometry(0.112, 0.024, 6, 16), STEEL, { at: [cuffe.x, cuffe.y, cuffe.z], turn: [0, Math.PI / 2, 0] }, METAL],
      [new TorusGeometry(0.11, 0.016, 6, 16), STEEL, { at: [top.x, top.y, top.z], turn: [0, Math.PI / 2 - 0.4, 0.6] }, METAL],
      [new CylinderGeometry(0.018, 0.024, 0.56, 7), STEEL, { at: [top.x, 0.26, top.z] }, METAL],
    ], at(0, 0, 0));
    pipe.renderOrder = 4;
    piece(CARD, this.card, this.cashier.group, pipe, collars);

    // ---- the till: every order has its own column
    this.sum = words.sign('count:x13', 0.56);
    this.sum.position.set(-0.12, 1.98, 0.1);
    this.sum.visible = false;
    const glass = new Mesh(block(4 * WIDE + 0.06, ROWS * COIN + 0.12, 0.22, 0.03), paints.glass);
    glass.position.set(0, FOOT - COIN / 2 + (ROWS * COIN + 0.12) / 2, 0);
    glass.renderOrder = 5;
    this.beacon = new Beacon(paints);
    const high = FOOT - COIN / 2 + ROWS * COIN + 0.12;
    this.beacon.group.position.set(0.42, high + 0.1, -0.02);
    this.beacon.group.scale.setScalar(1.25);
    this.till.add(still([
      [block(1.46, 0.19, 0.56, 0.04), WOOD, { at: [0, 0.095, 0.02] }],
      [block(1.32, 0.03, 0.32, 0.01), CREAM, { at: [0, 0.195, -0.01] }],
      [block(0.08, high - 0.1, 0.27, 0.02), '#d9a24a', { at: [-0.665, high / 2 + 0.06, 0] }, METAL],
      [block(0.08, high - 0.1, 0.27, 0.02), '#d9a24a', { at: [0.665, high / 2 + 0.06, 0] }, METAL],
      [block(1.26, high - 0.2, 0.03, 0), '#123845', { at: [0, high / 2 + 0.1, -0.11] }],
      ...[-1, 0, 1].map((i): Bit => [block(0.014, ROWS * COIN + 0.06, 0.05, 0), CREAM, { at: [i * WIDE, FOOT + (ROWS * COIN) / 2 - 0.12, -0.07] }]),
      [block(1.46, 0.1, 0.34, 0.03), WOOD, { at: [0, high + 0.05, 0] }],
      // The mouth that eats slips.
      [turned([[0.08, 0], [0.1, 0.02], [0.2, 0.17], [0.21, 0.2], [0.18, 0.2], [0.07, 0.03]], 18), '#d9a24a', { at: [-0.12, high + 0.09, 0] }, METAL],
      // A slanted ledge for the numbers of the orders.
      [block(1.36, 0.02, 0.24, 0.008), CREAM, { at: [0, 0.125, 0.345], turn: [0.95, 0, 0] }],
    ], at(0, 0, 0)), glass, this.beacon.group, this.sum);
    this.till.position.copy(TILL);
    piece(TILL, this.till);

    // ---- the night clerk lives in a small house and only comes out at closing time
    this.clerk = new Peg(paints, '#3a5fb0', 'night');
    this.clerk.group.scale.setScalar(0.92);
    this.clerk.group.rotation.y = 0;
    const hut = still([
      [block(0.46, 0.05, 0.42, 0.02), WOOD, { at: [0, 0.025, 0] }],
      [block(0.05, 0.5, 0.36, 0.015), '#3a5fb0', { at: [-0.2, 0.28, 0] }],
      [block(0.05, 0.5, 0.36, 0.015), '#3a5fb0', { at: [0.2, 0.28, 0] }],
      [block(0.4, 0.5, 0.04, 0.01), '#28427c', { at: [0, 0.28, -0.17] }],
      [new CylinderGeometry(0.03, 0.36, 0.2, 4).rotateY(Math.PI / 4), '#28427c', { at: [0, 0.62, 0], size: [1, 1, 0.92] }],
      [crescent(0.12), '#ffe6a8', { at: [0, 0.83, 0] }, LAMP.moon],
    ], HUT);
    const points = Array.from({ length: 15 }, (_, i) => this.rail.getPoint(i / 14));
    const track = still(points.map((p, i): Bit => [block(0.13, 0.016, 0.028, 0), i % 2 ? CREAM : '#c9d6d0', { at: [p.x, 0.008, p.z], turn: [0, i < 6 ? 0 : 0.75, 0] }]), at(0, 0, 0));
    piece(HUT, hut, track, this.clerk.group);
    this.clerk.group.position.y = 0.05;
    this.place(0);

    // ---- things that move
    this.parcels = new Herd(build([
      [block(0.22, 0.19, 0.22, 0.022), '#ffffff', { at: [0, 0.095, 0] }, COPY],
      [block(0.226, 0.194, 0.05, 0), PAPER, { at: [0, 0.095, 0] }],
      [block(0.05, 0.194, 0.226, 0), PAPER, { at: [0, 0.095, 0] }],
      [new TorusGeometry(0.036, 0.013, 5, 10), PAPER, { at: [-0.034, 0.212, 0], turn: [0.3, 0, 0.5] }],
      [new TorusGeometry(0.036, 0.013, 5, 10), PAPER, { at: [0.034, 0.212, 0], turn: [-0.3, 0, -0.5] }],
    ]), paints.toy, 24);
    this.answers = new Herd(build([
      [block(0.085, 0.17, 0.07, 0.024), '#45dcb2', { at: [-0.075, -0.035, 0], turn: [0, 0, 0.78] }],
      [block(0.085, 0.31, 0.07, 0.024), '#45dcb2', { at: [0.055, 0.02, 0], turn: [0, 0, -0.66] }],
      [new TorusGeometry(0.03, 0.012, 5, 10), '#ffffff', { at: [0.13, 0.17, 0] }, COPY],
    ]), paints.toy, 8);
    this.slips = new Herd(build([
      [block(0.2, 0.26, 0.014, 0), PAPER, { at: [0, -0.13, 0] }],
      [block(0.21, 0.06, 0.03, 0.01), '#ffffff', { at: [0, -0.02, 0] }, COPY],
      ...[0, 1].map((i): Bit => [block(0.13, 0.012, 0.018, 0), '#b9ab8c', { at: [0, -0.195 - i * 0.03, 0] }]),
    ]), paints.toy, 10);
    this.capsules = new Herd(build([
      [new CylinderGeometry(0.06, 0.06, 0.1, 12), '#ffffff', { turn: [Math.PI / 2, 0, 0] }, COPY],
      [new SphereGeometry(0.06, 12, 8), CREAM, { at: [0, 0, 0.05] }],
      [new SphereGeometry(0.06, 12, 8), CREAM, { at: [0, 0, -0.05] }],
    ]), paints.toy, 8, false);
    this.coins = new Herd(build([
      [new CylinderGeometry(COIN / 2, COIN / 2, 0.06, 22), '#ffffff', { turn: [Math.PI / 2, 0, 0] }, COPY],
      [new TorusGeometry(COIN / 2 - 0.02, 0.017, 5, 22), '#ffffff', { at: [0, 0, 0.032] }, COPY],
      [new CapsuleGeometry(0.017, 0.085, 3, 6), PAPER, { at: [0.004, 0, 0.033] }],
      [new CapsuleGeometry(0.014, 0.02, 3, 6), PAPER, { at: [-0.014, 0.043, 0.033], turn: [0, 0, -0.8] }],
      [new CapsuleGeometry(0.014, 0.04, 3, 6), PAPER, { at: [0.004, -0.058, 0.033], turn: [0, 0, Math.PI / 2] }],
    ]), paints.toy, 40);
    this.group.add(...[this.parcels, this.answers, this.slips, this.capsules, this.coins].map(({ mesh }) => mesh));
    // Writing takes time, so the usual words are ready before the first press.
    for (const n of [1, 2, 3, 4]) { words.field(`order:${n}`); words.field(`tag:${n}`); }
  }

  // ------------------------------------------------------------------ the show

  play(e: Trace, long: number) {
    const wish = e.wish ?? 0;
    if (e.name === 'tap') return this.tap(wish, Boolean(e.later));
    if (e.name === 'go') {
      if (e.what === 'parcel') return this.parcel(e, long);
      if (e.what === 'answer') return this.answer(e, long);
      if (e.what === 'ask') return this.ask(e, long);
      if (e.what === 'slip') return this.slip(e, long);
      if (e.what === 'clerk') return this.stroll(e.to === 'server', long);
    }
    if (e.name === 'fall') return this.fall(e);
    if (e.name === 'wait') return this.wait(long);
    if (e.name === 'keep') return this.keep(e.id ?? '');
    if (e.name === 'known') return e.where === 'till' ? this.refuse() : this.known(e.id ?? '');
    if (e.name === 'coin') return this.coin(e, long);
    if (e.name === 'skip') return this.skip(e.by ?? 0, long);
    if (e.name === 'shut') { sound('knock'); this.phone.snap(); this.hot.copy(this.spots.phone!); }
  }

  private tap(wish: number, later: boolean) {
    this.phone.jump();
    this.wanted = Math.max(this.wanted, wish);
    this.next = { later };
    if (this.phone.glass.kind !== 'wait') this.phone.glass = { kind: 'send', color: wishColor(wish), part: 0 };
    this.open(wish, later);
  }
  private next = { later: false };

  /** An order gets its column and a ticket with its number. */
  private open(wish: number, later: boolean) {
    const column = this.columns[(wish - 1) % 4];
    if (!column || column.wish === wish) return;
    this.empty(column);
    column.wish = wish;
    column.ticket = this.bench.words.take(`order:${wish}${later ? ':moon' : ''}`, 0.46, 0.23);
    column.ticket.at.set(COLUMNS[(wish - 1) % 4], 0.14, TILL.z + 0.358);
    column.ticket.turn.set(-0.62, 0, 0);
    const { ticket } = column;
    this.bench.show.run(ticket, 0.3, (t) => { ticket.size = this.bench.show.still ? 1 : pop(t); });
  }
  /** The floor of a column opens and its coins drop into the drawer. */
  private empty(column: Column) {
    const { show } = this.bench;
    for (const coin of column.coins) {
      const y = coin.at.y;
      show.run(coin, 0.25, (t) => { coin.at.y = y - t * t * 0.9; coin.size = 1 - clamp(t * 2 - 1); }, () => { coin.live = false; });
    }
    if (column.ticket) column.ticket.live = false;
    if (column.sign) column.sign.live = false;
    Object.assign(column, { wish: 0, coins: [], more: 0, ticket: null, sign: null });
  }

  private parcel(e: Trace, long: number) {
    const { show, words } = this.bench;
    const id = e.id ?? '', wish = e.wish ?? 0, tag = e.tag ?? '';
    this.hot.copy(this.spots.phone!);
    if (e.from === 'phone') {
      this.gone(id);
      const thing = this.parcels.take(wishColor(wish));
      const name = label(tag, this.next.later);
      if (name) this.stick(thing, name);
      this.flying.set(id, { thing, kind: 'parcel', wish, tag, stop: 'phone' });
      const from = this.phone.spot(0.5, 0.35, new Vector3(), 0.16), to = this.hang(this.lines.go[0], 0.12, new Vector3());
      this.bench.show.finish(this.phone);
      this.phone.jump(0.9);
      sound('parcel');
      this.phone.glass = { kind: 'send', color: wishColor(wish), part: 0 };
      this.ride(thing, long, (t) => {
        if (t < 0.32) {
          const u = t / 0.32;
          thing.at.lerpVectors(from, to, smooth(u));
          thing.at.y += Math.sin(u * Math.PI) * 0.14;
          thing.at.z += Math.sin(u * Math.PI) * 0.2;
          thing.size = mix(0.25, 1, out(u));
          thing.turn.set(-0.5 * (1 - u), (1 - u) * 1.4, 0);
        } else this.along(thing, this.lines.go[0], mix(0.12, 1, (t - 0.32) / 0.68), 1);
        if (this.phone.glass.kind === 'send') this.phone.glass.part = Math.min(1, t * 1.5);
      });
      return;
    }
    const fly = this.flying.get(id);
    if (!fly) return;
    fly.stop = 'server';
    this.ride(fly.thing, long, (t) => this.along(fly.thing, this.lines.go[1], t, 1), () => this.hot.copy(this.spots.server!));
    void words;
    void show;
  }

  private answer(e: Trace, long: number) {
    const id = e.id ?? '', wish = e.wish ?? 0;
    if (e.from === 'server') {
      const old = this.flying.get(id);
      if (old?.kind === 'parcel') this.gone(id);
      const thing = this.answers.take(wishColor(wish));
      this.flying.set(id, { thing, kind: 'answer', wish, tag: '', stop: 'mast' });
      this.ride(thing, long, (t) => { this.along(thing, this.lines.back[0], 1 - t, -1); thing.size = Math.min(1.25, 0.3 + t * 5); });
      return;
    }
    const fly = this.flying.get(id);
    if (!fly) return;
    const { thing } = fly;
    const to = this.phone.spot(0.5, 0.6, new Vector3(), 0.06), from = this.hang(this.lines.back[1], 0.1, new Vector3());
    this.ride(thing, long, (t) => {
      if (t < 0.74) this.along(thing, this.lines.back[1], mix(1, 0.1, t / 0.74), -1);
      else { const u = (t - 0.74) / 0.26; thing.at.lerpVectors(from, to, u); thing.at.z += Math.sin(u * Math.PI) * 0.2; thing.size = 1.25 - u * 0.8; }
    }, () => {
      this.gone(id);
      this.phone.glass = { kind: 'yes' };
      this.calm = 1.1;
      this.phone.jump(0.7);
      sound('tick', 1.4);
      this.puff(to, [MINT, PAPER], 7, 0.8);
    });
  }

  private ask(e: Trace, long: number) {
    if (this.capsules.all.every(({ live }) => live)) return;
    const { show } = this.bench;
    const thing = this.capsules.take(wishColor(e.wish ?? 0));
    const ahead = new Vector3();
    this.ride(thing, long, (t) => {
      const u = smooth(clamp(t * 1.1 - 0.05));
      this.tube.getPoint(u, thing.at);
      this.tube.getTangent(Math.min(0.999, u), ahead);
      thing.turn.set(-Math.asin(clamp(ahead.y, -1, 1)), Math.atan2(ahead.x, ahead.z), 0, 'YXZ');
      thing.size = t < 0.06 ? t / 0.06 : 1;
    }, () => {
      thing.live = false;
      this.hot.copy(this.spots.card!);
      this.window.kick(9);
      if (this.cashier.asleep) { this.cashier.asleep = false; show.after(0.5, () => { this.cashier.asleep = Boolean(this.rough_.card); }); }
      this.cashier.stamp();
      this.puff(this.tube.getPoint(1), [PAPER], 4, 0.5);
    });
  }

  private slip(e: Trace, long: number) {
    const { show, words } = this.bench;
    if (this.slips.all.every(({ live }) => live)) return;
    const thing = this.slips.take(wishColor(e.wish ?? 0));
    const number = digits(e.tag ?? '');
    if (number) { const word = words.take(`tag:${number}`, 0.24, 0.12, thing); word.at.set(0, -0.11, 0.012); }
    this.cashier.asleep = false;
    this.cashier.stamp();
    this.window.kick(6);
    this.hot.copy(this.spots.card!);
    const line = this.lines.cash[0];
    const start = at(CARD.x + 0.12, 0.75, CARD.z + 0.5), end = this.hang(line, 0.97, new Vector3(), 0.02);
    const first = this.hang(line, 0.02, new Vector3(), 0.02);
    line.pluck = 0;
    this.ride(thing, long, (t) => {
      if (t < 0.3) { const u = t / 0.3; thing.at.lerpVectors(start, first, smooth(u)); thing.at.z += Math.sin(u * Math.PI) * 0.12; thing.size = mix(0.3, 1.4, out(u)); }
      else if (t < 0.86) { const u = (t - 0.3) / 0.56; this.along(thing, line, u, 1, 0.02); thing.size = 1.4; thing.turn.z = -0.35 * Math.sin(u * Math.PI); }
      else { const u = (t - 0.86) / 0.14; thing.at.copy(end); thing.at.y -= u * 0.12; thing.size = 1.4 * (1 - u); }
    }, () => { thing.live = false; this.tillHop.kick(1.6); this.hot.copy(this.spots.till!); });
    void show;
  }
  /** The till has seen this number before: the paper comes out again, torn. */
  private refuse() {
    const { show } = this.bench;
    const thing = this.slips.take('#c9d2d6');
    const from = at(TILL.x - 0.12, 1.85, TILL.z), to = at(TILL.x + 0.28, 0.03, TILL.z + 0.62);
    this.shake.kick(10);
    sound('knock', 0.7);
    show.run(thing, 0.8, (t) => {
      thing.at.lerpVectors(from, to, t);
      thing.at.y = mix(from.y, to.y, t * t) + Math.sin(t * Math.PI) * 0.35;
      thing.turn.set(-1.45 * t, Math.sin(t * 9) * 0.7, Math.sin(t * 7) * 0.8);
    });
    this.drop(thing);
  }

  private fall(e: Trace) {
    const fly = this.flying.get(e.id ?? '');
    const { show, puffs } = this.bench;
    this.sparks = 0.5;
    this.zap();
    if (!fly) return;
    this.flying.delete(e.id ?? '');
    const { thing } = fly;
    show.finish(thing);
    const n = this.litter.length + this.parcels.all.indexOf(thing) * 3 + (fly.kind === 'answer' ? 50 : 0);
    const from = thing.at.clone(), low = fly.kind === 'parcel' ? 0.0 : 0.03;
    const to = at(MAST.x - 0.1 + (chance(n) - 0.5) * 0.7, low, 0.2 + chance(n + 9) * 0.42);
    const spin = 5 + chance(n + 4) * 3, end = fly.kind === 'parcel' ? Math.PI / 2 : -Math.PI / 2;
    this.hot.copy(to);
    if (show.still) { thing.at.copy(to); thing.turn.set(end, 0, 0.5); } else {
      let hit = false;
      show.run(thing, 0.95, (t) => {
        const y = bounce(t);
        thing.at.set(mix(from.x, to.x, out(t)), mix(from.y, to.y, y) + (fly.kind === 'parcel' ? 0.1 * Math.sin(Math.min(1, t * 1.02) * Math.PI) : 0), mix(from.z, to.z, out(t)));
        const left = (1 - t) ** 1.5;
        thing.turn.set(end + spin * left, 0.5 * left, 0.6 + spin * 0.7 * left);
        thing.tall = 1 - 0.25 * Math.max(0, 1 - Math.abs(t - 0.36) * 14);
        if (!hit && t > 0.36) { hit = true; sound('fall'); puffs.spray({ at: [to.x, 0.03, to.z], count: 8, color: '#cfdcd8', speed: 0.8, up: 0.5, size: 0.035, grow: 1, fall: 1, long: 0.5 }); }
      });
    }
    this.drop(thing);
  }
  /** Lost things stay where they fell, but not for ever. */
  private drop(thing: Thing) {
    this.litter.push(thing);
    if (this.litter.length <= 5) return;
    const old = this.litter.shift()!;
    this.bench.show.run(old, 0.3, (t) => { old.size = 1 - t; }, () => { old.live = false; });
  }
  private zap() {
    this.bench.puffs.spray({ at: [MAST.x, 1.55, MAST.z + 0.15], count: 9, color: ['#fff3b0', '#8fe9ff', '#ffc83d'], speed: 1.5, up: 1.2, size: 0.022, long: 0.45, spread: 0.1 });
  }

  /** The phone hears nothing. A ring runs around. In the end it tries again, all by itself. */
  private wait(long: number) {
    const color = wishColor(this.wanted);
    this.phone.glass = { kind: 'wait', color, part: 0 };
    let ticks = 0;
    this.bench.show.run(this.phone, long, (t) => {
      this.phone.glass = { kind: 'wait', color, part: t };
      if (Math.floor(t * 5) > ticks) { ticks++; sound('tick', 0.6); }
      if (t > 0.86 && !this.bench.show.still) this.phone.group.rotation.z = Math.sin(t * 260) * 0.035;
    }, () => { this.phone.group.rotation.z = 0; if (this.phone.glass.kind === 'wait') { this.phone.glass = { kind: 'no' }; this.calm = 0.9; } });
  }

  private keep(id: string) {
    const fly = this.flying.get(id);
    if (!fly) return;
    this.flying.delete(id);
    const { show } = this.bench;
    const { thing } = fly;
    show.finish(thing);
    if (this.kept.length >= 6) this.shift();
    const slot = SLOTS[this.kept.length];
    const kept: Kept = { thing, wish: fly.wish, tag: fly.tag, later: this.next.later, word: this.sticks.get(thing) ?? null, mark: null };
    this.kept.push(kept);
    const from = thing.at.clone();
    let hit = false;
    this.travel(thing, 0.34, (t) => {
      thing.at.lerpVectors(from, slot, out(Math.min(1, t * 1.6)));
      thing.at.y = mix(from.y, slot.y, bounce(t));
      thing.turn.set(0, mix(thing.turn.y, 0, t), 0);
      thing.tall = 1 + 0.3 * Math.sin(Math.min(1, t * 2.4) * Math.PI) - 0.3 * Math.max(0, 1 - Math.abs(t - 0.42) * 8);
      if (!hit && t > 0.36) { hit = true; this.nod.kick(2.6); sound('parcel', 0.6); this.puff(slot, ['#e8dcc0'], 5, 0.6); }
    }, () => { thing.at.copy(slot); thing.tall = 1; });
  }
  private sticks = new Map<Thing, Word>();
  private stick(thing: Thing, name: string) {
    const word = this.bench.words.take(name, 0.24, 0.12, thing);
    word.at.set(0, 0.1, 0.1155);
    this.sticks.set(thing, word);
  }
  /** The oldest order leaves the shelf, the others move up. */
  private shift() {
    const { show } = this.bench;
    const old = this.kept.shift()!;
    const x = old.thing.at.x;
    show.run(old.thing, 0.25, (t) => { old.thing.at.x = x - t * 0.5; old.thing.size = 1 - t; }, () => { old.thing.live = false; });
    this.kept.forEach(({ thing }, i) => {
      const from = thing.at.clone(), to = SLOTS[i];
      this.travel(thing, 0.25, (t) => { thing.at.lerpVectors(from, to, smooth(t)); thing.at.y += Math.sin(t * Math.PI) * 0.12; });
    });
  }

  /** "I have this one": the shelf shakes its head and the copy lands in the bin. */
  private known(id: string) {
    const fly = this.flying.get(id);
    if (!fly) return;
    this.flying.delete(id);
    const { show } = this.bench;
    const { thing } = fly;
    show.finish(thing);
    this.shake.kick(12);
    sound('knock');
    const twin = this.kept.find(({ tag, wish }) => (fly.tag ? tag === fly.tag : wish === fly.wish));
    if (twin && !show.still) show.run(twin, 0.5, (t) => { twin.thing.at.y = SLOTS[Math.max(0, this.kept.indexOf(twin))].y + Math.abs(Math.sin(t * Math.PI * 2)) * 0.12 * (1 - t); });
    const from = thing.at.clone(), over = at(RACK.x - 0.2, 0.62, RACK.z + 0.42), to = at(BIN.x, 0.12, BIN.z);
    this.travel(thing, 0.72, (t) => {
      if (t < 0.45) { const u = t / 0.45; thing.at.lerpVectors(from, over, smooth(u)); thing.turn.z = Math.sin(u * 14) * 0.25 * (1 - u); }
      else { const u = (t - 0.45) / 0.55; thing.at.lerpVectors(over, to, u); thing.at.y = mix(over.y, to.y, u * u) + Math.sin(u * Math.PI) * 0.34; thing.turn.z = u * 5; thing.size = 1 - 0.3 * u; }
    }, () => { thing.live = false; sound('parcel', 0.5); this.puff(at(BIN.x, 0.26, BIN.z), ['#cfdcd8'], 6, 0.6); });
  }

  /** Money. It rolls to the column of its order and stays there. */
  private coin(e: Trace, long: number) {
    const wish = e.wish ?? 0;
    this.count = Math.max(this.count + 1, e.count ?? 0);
    this.tally();
    const index = wish > 0 ? (wish - 1) % 4 : Math.max(0, (this.wanted - 1) % 4);
    const column = this.columns[index];
    if (wish > 0 && column.wish !== wish) this.open(wish, false);
    const mouth = at(TILL.x - 0.12, 1.78, TILL.z);
    if (e.from === 'night') { this.clerk.stamp(); this.clerk.nod(); }
    if (column.coins.length >= ROWS) { this.over(column, index); sound('coin', 1); return; }
    const thing = this.coins.take(wish ? wishColor(wish) : UNKNOWN);
    const row = column.coins.push(thing) - 1;
    const goal = at(COLUMNS[index], FOOT + row * COIN, TILL.z);
    this.hot.copy(this.spots.till!);
    const owner = this.kept.find((one) => one.wish === wish);
    const start = e.from === 'night' ? (owner?.thing.at.clone() ?? SLOTS[0].clone()).add(at(0, 0.24, 0)) : mouth;
    if (e.from === 'night' && owner && !this.bench.show.still) this.bench.show.run(owner, 0.35, (t) => { owner.thing.at.y = SLOTS[Math.max(0, this.kept.indexOf(owner))].y + Math.sin(t * Math.PI) * 0.2; owner.thing.turn.y = t * Math.PI * 2; });
    const top = FOOT + ROWS * COIN + 0.02;
    const far = e.from === 'night' ? 0.62 : 0.12;
    let hit = false;
    this.travel(thing, long * (e.from === 'night' ? 1.5 : 1.35), (t) => {
      if (t < far) {
        const u = t / far;
        thing.at.lerpVectors(start, mouth, u);
        if (e.from === 'night') { thing.at.y += Math.sin(u * Math.PI) * 0.6; thing.turn.set(u * 12, 0, 0); thing.size = mix(0.5, 1.15, out(u)); } else thing.size = out(u);
        return;
      }
      const u = (t - far) / (1 - far), across = clamp(u / 0.3), down = clamp((u - 0.16) / 0.84);
      thing.size = 1;
      thing.at.set(mix(mouth.x, goal.x, smooth(across)), mix(top, goal.y, bounce(down)), TILL.z);
      thing.turn.set(0, 0, (mouth.x - goal.x) * 6 * (1 - across));
      if (!hit && down > 0.36) {
        hit = true;
        sound('coin', 1 + row * 0.5);
        this.tillHop.kick(-1.8);
        column.hop.kick(row ? 3.4 : 1.6);
        this.puff(at(goal.x, goal.y - COIN / 2, TILL.z + 0.14), [wish ? wishColor(wish) : UNKNOWN, PAPER], row ? 14 : 8, 1);
      }
    }, () => { thing.at.copy(goal); thing.turn.set(0, 0, 0); });
  }
  private over(column: Column, index: number) {
    column.more++;
    this.write(column, index);
    column.hop.kick(1.4);
  }
  private write(column: Column, index: number) {
    if (column.sign) column.sign.live = false;
    column.sign = this.bench.words.take(`count:x${column.coins.length + column.more}`, 0.34, 0.17);
    column.sign.at.set(COLUMNS[index], FOOT + ROWS * COIN - 0.02, TILL.z + 0.17);
  }
  private tally() {
    this.sum.visible = this.count > 12;
    if (this.count > 12) this.sum.say(`count:x${this.count}`);
  }

  private skip(by: number, long: number) {
    sound('whirr');
    this.dial.spin(this.dial.hours + by / 3600000, Math.max(long, 0.5), 1);
    if (by > 3600000) { this.night = 1; this.hot.copy(this.spots.night!); } else this.cashier.jolt();
  }

  /** The night clerk walks to the shelf, or home. */
  private stroll(there: boolean, long: number) {
    const { show } = this.bench;
    const from = there ? 0 : 1, to = there ? 1 : 0;
    this.clerk.walking = !show.still;
    show.run(this.walk, long, (t) => this.place(mix(from, to, smooth(show.still ? 1 : t))), () => {
      this.clerk.walking = false;
      if (there) this.clerk.look = SLOTS[1];
      else { this.clerk.look = null; this.night = 0.35; this.clerk.group.rotation.y = 0; }
    });
    this.hot.copy(this.spots.server!);
  }
  private place(t: number) {
    this.rail.getPoint(t, this.point);
    const { group } = this.clerk;
    const dx = this.point.x - group.position.x - (group.parent?.position.x ?? 0), dz = this.point.z - group.position.z - (group.parent?.position.z ?? 0);
    group.position.set(this.point.x - (group.parent?.position.x ?? 0), mix(0.05, 0, clamp(t * 6)), this.point.z - (group.parent?.position.z ?? 0));
    if (t > 0.98) group.rotation.y = -1.9;
    else if (Math.abs(dx) + Math.abs(dz) > 0.0005) group.rotation.y = Math.atan2(dx, dz);
  }

  // ------------------------------------------------------------------ helpers

  private gone(id: string) { const fly = this.flying.get(id); if (!fly) return; this.bench.show.drop(fly.thing); fly.thing.live = false; this.flying.delete(id); }
  private puff(spot: Vector3, color: string[], count: number, speed: number) { this.bench.puffs.spray({ at: [spot.x, spot.y, spot.z], count, color, speed, up: speed, size: 0.022, long: 0.5, fall: 5 }); }
  private hang(line: (typeof this.lines.go)[number], t: number, spot: Vector3, low = HANG) { this.wires.point(line, t, spot); spot.y -= low; return spot; }
  /** Rides on a wire and swings a little. */
  private along(thing: Thing, line: (typeof this.lines.go)[number], t: number, way: number, low = HANG) {
    const u = smooth(clamp(t));
    line.load = u;
    line.heavy = low > 0.1 ? 0.09 : 0.03;
    this.hang(line, u, thing.at, low);
    thing.turn.set(0, 0, -way * Math.sin(u * Math.PI) * 0.5 + Math.sin(u * 9) * 0.06);
    thing.size = way > 0 ? 1 : 1.25;
  }
  /** Moves a thing. Without movement it is simply there, with a short fade. */
  private travel(thing: Thing, long: number, step: (t: number) => void, end?: () => void) {
    const { show } = this.bench;
    if (!show.still) { show.run(thing, long, step, end); return; }
    show.finish(thing);
    step(1);
    const { size } = thing;
    show.run(thing, Math.min(0.2, long), (t) => { thing.size = size * t; }, end);
  }
  private ride(thing: Thing, long: number, step: (t: number) => void, end?: () => void) { this.travel(thing, long, step, end); }

  // ------------------------------------------------------------------ the truth

  lay(table: Table | null, now: boolean) {
    const truth: Twist = table?.kind === 'twice' ? table : { kind: 'twice', wanted: 0, count: 0, slow: false, rack: [], till: [] };
    const { show } = this.bench;
    this.slow = truth.slow;
    this.wanted = truth.wanted;
    this.count = truth.count;
    this.tally();
    for (const id of [...this.flying.keys()]) this.gone(id);
    // The shelf.
    const same = this.kept.length === truth.rack.length && this.kept.every((one, i) => one.wish === truth.rack[i].wish && one.tag === truth.rack[i].tag);
    if (!same) {
      this.kept.forEach(({ thing }) => { show.drop(thing); thing.live = false; });
      this.kept = truth.rack.map(({ wish, tag, later }, i) => {
        const thing = this.parcels.take(wishColor(wish));
        thing.at.copy(SLOTS[i]);
        const name = label(tag, later);
        if (name) this.stick(thing, name);
        if (!now) show.run(thing, 0.25, (t) => { thing.size = show.still ? 1 : pop(t); });
        return { thing, wish, tag, later, word: null, mark: null };
      });
    }
    this.kept.forEach((one, i) => {
      if (truth.rack[i].paid && !one.mark) { one.mark = this.bench.words.take('mark:yes', 0.26, 0.13, one.thing); one.mark.at.set(0.075, 0.2, 0.125); }
    });
    // The till.
    const wishes = new Map<number, number>();
    for (const { wish } of truth.till) wishes.set(wish, (wishes.get(wish) ?? 0) + 1);
    const hidden = Math.max(0, truth.count - truth.till.length);
    this.columns.forEach((column, i) => {
      let wish = 0;
      for (let w = Math.max(1, truth.wanted - 3); w <= truth.wanted; w++) if ((w - 1) % 4 === i) wish = w;
      if (column.wish !== wish) { if (now) this.scrap(column); else this.empty(column); if (wish) this.open(wish, false); }
      if (!wish) return;
      const newest = wish === truth.wanted;
      const own = wishes.get(wish) ?? 0, grey = newest ? (wishes.get(0) ?? 0) : 0;
      const extra = newest && own + grey > 0 && truth.wanted === 1 ? hidden : 0;
      const goal = own + grey + extra, have = column.coins.length + column.more;
      if (goal === have) return;
      for (let row = column.coins.length; row < Math.min(ROWS, goal); row++) {
        const thing = this.coins.take(row < own ? wishColor(wish) : UNKNOWN);
        thing.at.set(COLUMNS[i], FOOT + row * COIN, TILL.z);
        if (!now) show.run(thing, 0.25, (t) => { thing.size = show.still ? 1 : pop(t); });
        column.coins.push(thing);
      }
      while (column.coins.length > goal) column.coins.pop()!.live = false;
      column.more = Math.max(0, goal - ROWS);
      if (column.more) this.write(column, i); else if (column.sign) { column.sign.live = false; column.sign = null; }
    });
  }
  private scrap(column: Column) {
    for (const coin of column.coins) { this.bench.show.drop(coin); coin.live = false; }
    if (column.ticket) column.ticket.live = false;
    if (column.sign) column.sign.live = false;
    Object.assign(column, { wish: 0, coins: [], more: 0, ticket: null, sign: null });
  }

  clear() {
    this.columns.forEach((column) => this.scrap(column));
    for (const herd of [this.parcels, this.answers, this.slips, this.capsules, this.coins]) { herd.all.forEach((thing) => this.bench.show.drop(thing)); herd.clear(); }
    this.bench.words.clear();
    this.sticks.clear();
    this.snores = [];
    this.flying.clear();
    this.kept = [];
    this.litter = [];
    this.wanted = this.count = 0;
    this.sum.visible = false;
    this.phone.glass = { kind: 'ready' };
    this.phone.group.rotation.z = 0;
    this.clerk.walking = false;
    this.clerk.look = null;
    this.place(0);
    this.clerk.group.rotation.y = 0;
    this.night = 0;
    this.dial.set(19.7);
    this.cashier.asleep = Boolean(this.rough_.card);
  }
  loose() { return [...this.litter, ...this.kept.map(({ thing }) => thing), ...[...this.flying.values()].map(({ thing }) => thing), ...this.columns.flatMap(({ coins }) => coins)]; }

  rough(on: Record<string, boolean>) {
    const before = this.rough_;
    this.rough_ = on;
    if ((on.waiting && !before.waiting) || (on.sending && !before.sending)) { this.zap(); this.sparks = 0.4; sound('fall', 0.4); }
    this.cashier.asleep = Boolean(on.card);
  }
  harm(table: Table | null) {
    if (table?.kind !== 'twice') return false;
    // A parcel that hangs on the wire and never moves on: the code behind it stopped.
    if ([...this.flying.values()].some(({ stop }) => stop === 'server')) return false;
    return table.count !== table.wanted;
  }
  crash(on: boolean) { this.phone.glass = { kind: on ? 'dead' : 'ready' }; if (on) this.phone.shake(); }
  spill(cut: number) {
    const n = Math.min(10, cut);
    for (let i = 0; i < n; i++) {
      const thing = this.coins.take(i % 3 ? wishColor(Math.max(1, this.wanted)) : '#d9a24a');
      const to = at(TILL.x - 0.7 + chance(i + cut) * 1.3, 0.03, TILL.z + 0.45 + chance(i * 3 + cut) * 0.5);
      this.bench.show.run(thing, 0.7 + chance(i) * 0.3, (t) => { thing.at.set(mix(TILL.x, to.x, t), mix(1.8, to.y, bounce(t)) + Math.sin(Math.min(1, t * 2.7) * Math.PI) * 0.4, mix(TILL.z, to.z, t)); thing.turn.set(-Math.PI / 2 * t + (1 - t) * 9, 0, i); }, undefined, i * 0.03);
      this.drop(thing);
    }
    sound('coin', 3);
  }

  // ------------------------------------------------------------------ every picture

  update(dt: number, time: number) {
    const { bench } = this;
    const { lamps, power } = bench.paints;
    const { lights, blobs, show } = bench;
    const { waiting = false, sending = false, card = false } = this.rough_;
    const ease = 1 - Math.exp(-8 * dt);

    // Wires and mast. A cut wire is dark and hangs low.
    this.sparks = Math.max(0, this.sparks - dt);
    const flicker = chance(Math.floor(time * 11)) > 0.93 ? 0.5 : 0;
    for (const one of this.lines.go) one.alive = mix(one.alive, sending ? flicker : 1, ease);
    for (const one of this.lines.back) one.alive = mix(one.alive, waiting ? flicker : 1, ease);
    const bad = waiting || sending;
    lamps[LAMP.go] = mix(lamps[LAMP.go], sending ? flicker * 0.5 : 0.9, ease);
    lamps[LAMP.back] = mix(lamps[LAMP.back], waiting ? flicker * 0.5 : 0.9, ease);
    lamps[LAMP.mast] = bad ? flicker * 0.7 : 0.9 + 0.35 * Math.sin(time * 3);
    if (bad && !show.still && chance(Math.floor(time * 3) + 0.5) > 0.86 && Math.floor(time * 3) !== Math.floor((time - dt) * 3)) this.zap();
    lights.glow(MAST.x, 1.9, MAST.z, 0.55, WARM, lamps[LAMP.mast] * 0.55 * power.value);
    lights.glow(MAST.x, 1.66, MAST.z + 0.16, 0.26, WARM, lamps[LAMP.go] * 0.4 * power.value);
    lights.glow(MAST.x, 1.4, MAST.z + 0.22, 0.26, GREEN, lamps[LAMP.back] * 0.4 * power.value);
    this.waves.forEach((wave, i) => {
      const t = show.still ? (i + 1) / 3.4 : (time * 0.55 + i / 3) % 1;
      wave.at.set(MAST.x, 1.9, MAST.z);
      wave.size = bad ? 0 : 0.22 + t * 0.62;
      wave.tall = 1;
      wave.color.set('#8fe9ff').multiplyScalar((1 - t) * 0.75 * power.value);
    });
    this.arcs.draw();
    this.wires.update(show.still ? 0 : dt, time);

    // The bank.
    const window = this.window.update(dt);
    const asleep = this.cashier.asleep;
    lamps[LAMP.window] = mix(lamps[LAMP.window], asleep ? 0.1 : 0.62, ease) + clamp(window, -0.05, 0.6) * 0.5;
    if (!asleep) lights.glow(CARD.x, 0.85, CARD.z + 0.3, 1.1, WARM, 0.16 * power.value);
    this.card.scale.set(1 - window * 0.03, 1 + window * 0.05, 1 - window * 0.03);
    this.cashier.look = this.hot;
    this.cashier.update(dt, time);
    this.snore += dt;
    if (asleep && this.snore > 0.85 && !show.still) {
      this.snore = 0;
      const word = bench.words.take('z:Z', 0.42, 0.21);
      word.at.set(CARD.x + 0.2, 1.1, CARD.z + 0.5);
      this.snores.push({ word, age: 0 });
    }
    this.snores = this.snores.filter((one) => {
      one.age += dt / 1.9;
      const { word, age } = one;
      word.at.set(CARD.x + 0.2 + age * 0.34 + Math.sin(age * 8) * 0.06, 1.05 + age * 0.9, CARD.z + 0.5);
      word.turn.z = Math.sin(age * 6) * 0.3;
      word.size = Math.sin(Math.min(1, age) * Math.PI) * (0.6 + age * 0.7);
      if (age >= 1) word.live = false;
      return age < 1;
    });

    // The shelf nods, shakes its head, and carries its parcels along.
    const nod = this.nod.update(dt), shake = this.shake.update(dt);
    this.rack.position.y = -Math.abs(nod) * 0.05;
    this.rack.rotation.y = shake * 0.03;
    this.rack.rotation.x = nod * 0.03;

    // The till.
    const hop = this.tillHop.update(dt);
    this.till.scale.set(1 - hop * 0.05, 1 + hop * 0.08, 1);
    this.columns.forEach((column, i) => {
      const jump = Math.max(0, column.hop.update(dt)) * 0.22;
      const n = column.coins.length + column.more;
      const twice = n > 1, lost = this.beacon.on && column.wish > 0 && n === 0;
      const alarm = this.beacon.on && (twice || lost);
      column.coins.forEach((coin, row) => {
        if (coin.at.y > FOOT + row * COIN + 0.16) return;
        coin.at.x = COLUMNS[i] + (twice && alarm && !show.still ? Math.sin(time * 40 + row * 2) * 0.006 : 0);
        coin.at.z = TILL.z + jump * 0.3;
      });
      if (!column.wish) return;
      const beat = 0.5 + 0.5 * Math.sin(time * 12);
      lights.put(COLUMNS[i], 0.225, TILL.z + 0.17, 0.46, 0.24, alarm ? RED : n === 1 ? GREEN : WARM, (alarm ? (show.still ? 1 : beat) : n ? 0.7 : 0.12) * power.value);
      if (alarm && column.ticket) column.ticket.size = 1 + (show.still ? 0 : beat * 0.12);
    });
    this.beacon.update(dt, time, show.still);
    if (this.beacon.on) lights.glow(TILL.x + 0.42, 1.82, TILL.z + 0.05, 1.3, RED, 0.5 + 0.3 * Math.sin(time * 14));

    // Closing time: the moon sign and the lantern.
    const late = this.night;
    lamps[LAMP.moon] = mix(lamps[LAMP.moon], late > 0.9 ? 1.3 : 0.35 + late * 0.5, ease);
    lights.glow(HUT.x, 0.8, HUT.z + 0.04, 0.5, WARM, lamps[LAMP.moon] * 0.42 * power.value);
    const clerk = this.clerk.group.position, hut = this.clerk.group.parent!.position;
    this.clerk.update(dt, time);
    if (late > 0.9) lights.put(clerk.x + hut.x - 0.14, 0.16 + Math.sin(time * 8) * 0.01, clerk.z + hut.z + 0.1, 0.62, 0.6, WARM, 0.9 * power.value);
    this.dial.update(dt);
    lights.glow(SHOP.x + 0.1, 1.2, SHOP.z + 0.26, 0.85, COOL, 0.1 * power.value);

    // The phone rests again after a yes or a no.
    if (this.calm > 0) { this.calm -= dt; if (this.calm <= 0 && (this.phone.glass.kind === 'yes' || this.phone.glass.kind === 'no')) this.phone.glass = { kind: 'ready' }; }
    this.phone.update(dt, time);
    void card;

    for (const herd of [this.parcels, this.answers, this.slips, this.capsules, this.coins]) herd.draw();
    for (const thing of this.parcels.all) if (thing.live) blobs.put(thing.at.x, thing.at.y > 0.5 || thing.at.y < 0.05 ? 0 : -1, thing.at.z, 0.34 * thing.size);
    for (const thing of this.litter) if (thing.live) blobs.put(thing.at.x, 0, thing.at.z, 0.3);
    blobs.put(PHONE.x, 0, PHONE.z, 0.95, 0.7);
    blobs.put(MAST.x, 0, MAST.z, 0.85);
    blobs.put(SHOP.x, 0, SHOP.z + 0.3, 1.45, 1.6);
    blobs.put(CARD.x, 0, CARD.z, 1.35, 1.05);
    blobs.put(TILL.x, 0, TILL.z, 1.5, 0.8);
    blobs.put(HUT.x, 0, HUT.z, 0.65);
    blobs.put(BIN.x, 0, BIN.z, 0.45);
    blobs.put(clerk.x + hut.x, 0, clerk.z + hut.z, 0.32);
  }
  /** The alarm. */
  alarm(on: boolean) { this.beacon.on = on; }
}
