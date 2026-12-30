import { Color, CylinderGeometry, Group, Mesh, MeshBasicMaterial, SphereGeometry, TorusGeometry, Vector3, type Object3D } from 'three';

import type { Stop, Table, Trace } from '@/game/types';
import { sound } from '@/ui/sound';

import { build, turned, type Bit } from '../shapes';
import type { Bench, Family, Key, Pull } from './family';
import { Folk } from './folk';
import { COPY, CREAM, INK, LAMP, METAL, MINT, PAPER, PLUM, STEEL, TEAL, TOMATO, WOOD, personColor } from './paint';
import { Beacon, Beam, book, dashes, greens, hitbox, mat, Phone } from './parts';
import { Peg } from './peg';
import { block, bounce, clamp, Herd, mix, out, pop, smooth, Spring, type Thing } from './tools';
import type { Word } from './words';

const at = (x: number, y: number, z: number) => new Vector3(x, y, z);
type Truth = Extract<Table, { kind: 'last-one' }>;
type Who = 'You' | 'Ana' | 'Mr Hill';

const YOU = at(-2.6, 0, 0.52), ANA = at(-2.6, 0, -0.86), COUNTER = at(-0.5, 0, -0.62), CARD = at(0.98, 0, -0.98), DESK = at(-0.62, 0, 0.98), TABLE = at(2.3, 0, 0.14), CHAIR = at(1.55, 0, 0.42);
const HOME: Record<Who, Vector3> = { You: at(-1.98, 0, 0.72), Ana: at(-1.98, 0, -0.62), 'Mr Hill': at(0.16, 0, 0.98) };
const DOOR: Record<Who, Vector3> = { You: at(-1.02, 0, 0.12), Ana: at(-1.32, 0, -0.42), 'Mr Hill': at(0.16, 0, 0.98) };
const FACE = 0.42;
const SEAT = at(CHAIR.x + 0.02, 0.0, CHAIR.z + 0.04), SEAT_TURN = 0.5;
const BOOK = at(COUNTER.x + 0.06, 0.6, COUNTER.z + 0.26);
const TOP = 0.42;
const GREEN = new Color('#4fe0b8'), RED = new Color('#ff5a3c'), WARM = new Color('#ffb04a');

/** "Two people got the same table." People run, a clerk writes in a book, and there is only one chair. */
export class LastOne implements Family {
  readonly id = 'last-one' as const;
  readonly group = new Group();
  readonly pieces: Object3D[] = [];
  readonly keys: Key[] = [
    { id: 'you', color: '#ffc83d', x: -2.22, v: 0.29, r: 0.21, label: 'YOU BOOK' },
    { id: 'ana', color: '#4d8dff', x: -1.6, v: 0.29, r: 0.17, label: 'ANA BOOKS' },
    { id: 'both', color: '#fff0cf', x: -0.88, v: 0.29, r: 0.13, wide: 2, label: 'BOTH AT:ONCE' },
    { id: 'phone', color: '#5fd6b0', x: -0.14, v: 0.29, r: 0.17, label: 'MR HILL:CALLS' },
    { id: 'fresh', color: '#8fa5ad', x: 0.44, v: 0.29, r: 0.115, label: 'START:AGAIN' },
  ];
  readonly pulls: Pull[] = [{ id: 'refuse', x: 1.02, color: '#ff9f43', label: 'CARDS GET:REFUSED' }];
  readonly spots: Partial<Record<Stop, Vector3>> = { you: at(YOU.x, 0.6, YOU.z), ana: at(ANA.x, 0.6, ANA.z), phone: at(YOU.x, 0.6, YOU.z), server: at(COUNTER.x, 0.6, COUNTER.z), list: BOOK, card: at(CARD.x, 0.6, CARD.z), desk: at(DESK.x, 0.4, DESK.z), table: at(TABLE.x - 0.3, 0.5, TABLE.z + 0.1) };
  readonly damage = at(TABLE.x, 0.62, TABLE.z);
  readonly hot = at(YOU.x, 0.6, YOU.z);
  readonly touch: Family['touch'] = [];

  private phones: Record<'you' | 'ana', Phone>;
  private folk: Record<Who, Folk>;
  private clerk: Peg;
  private beacon: Beacon;
  private beam: Beam;
  private ring: MeshBasicMaterial;
  private tint = new Color(MINT);
  private card = new Group();
  private set = new Group();
  private bell = new Group();
  private coins: Herd;
  private ticks: Herd;
  private poles: Herd;
  private money = new Map<string, Thing>();
  private lines: { name: string; word: Word }[] = [];
  private notes: { name: string; word: Word }[] = [];
  private flags: { name: string; pole: Thing; word: Word }[] = [];
  private seats: Who[] = [];
  private unpaid: string[] = [];
  private looked = -9;
  private chew = 0;
  private jaw = new Spring(0, 0, 300, 9);
  private wobble = new Spring(0, 0, 240, 6);
  private refuse = false;
  private bad = 0;
  private good = 0;
  private open = new Spring(0, 0, 200, 14);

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

    const ways = still([
      ...dashes([at(-1.8, 0, 0.6), at(-1.3, 0, 0.3), at(-1.05, 0, 0.2)], '#e7bd52', 0.045),
      ...dashes([at(-1.8, 0, -0.6), at(-1.45, 0, -0.5)], '#5d95ea', 0.045),
      ...dashes([at(-0.6, 0, 0.3), at(0.4, 0, 0.42), at(1.2, 0, 0.46)], '#5fa9ab', 0.045),
      ...dashes([at(0.36, 0, 0.98), at(0.8, 0, 0.8), at(1.24, 0, 0.62)], '#62c4a6', 0.045),
      mat(-2.36, 0.56, 1.1, 0.98), mat(-2.36, -0.8, 1.1, 0.98), mat(COUNTER.x, COUNTER.z + 0.1, 1.5, 1.2), mat(CARD.x, CARD.z + 0.02, 0.96, 0.8), mat(DESK.x, DESK.z, 1.2, 0.62),
    ]);
    ways.castShadow = false;
    const garden = greens(kit.assets, paints, [['tree_single_A', 1.86, -1.18, 0.6, 0], ['tree_single_B', 2.3, -1.24, 0.5, 1], ['tree_single_A', 2.72, -1.1, 0.72, 2], ['bush', 1.56, -1.28, 0.9, 0], ['bush', -1.4, -1.26, 0.9, 1], ['tree_single_B', -1.72, -1.3, 0.42, 0], ['bush', 2.84, 1.0, 0.9, 1]]);
    piece(at(0, 0, 0), ways, garden);

    // ---- two phones. Each keeps its own photo of the table
    this.phones = { you: new Phone(paints, show, '#ffc83d', 0.86, 0.3), ana: new Phone(paints, show, '#4d8dff', 0.86, 0.3) };
    for (const [phone, home, id] of [[this.phones.you, YOU, 'you'], [this.phones.ana, ANA, 'ana']] as const) {
      phone.group.position.copy(home);
      phone.group.rotation.y = 0.2;
      phone.glass = { kind: 'photo', free: true };
      piece(home, phone.group);
      this.touch.push({ part: hitbox(0.62, 1, 0.42, at(home.x, 0.52, home.z), this.group), id });
    }

    // ---- the counter with the one true list
    this.clerk = new Peg(paints, '#2f7fa8', 'bow');
    this.clerk.group.scale.setScalar(1.62);
    this.clerk.group.position.set(COUNTER.x, 0.22, COUNTER.z - 0.24);
    const counter = still([
      [block(1.3, 0.08, 0.66, 0.03), INK, { at: [0, 0.04, 0.12] }],
      [block(1.24, 0.42, 0.5, 0.04), TEAL, { at: [0, 0.27, 0.16] }],
      [block(1.34, 0.07, 0.6, 0.03), WOOD, { at: [0, 0.5, 0.16] }],
      ...[-1, 0, 1].map((i): Bit => [block(0.34, 0.27, 0.03, 0.02), '#38a49c', { at: [i * 0.4, 0.27, 0.41] }]),
      [block(1.24, 0.24, 0.12, 0.02), INK, { at: [0, 0.12, -0.3] }],
      // A stand that shows the open book to everybody.
      [block(0.5, 0.1, 0.12, 0.02), WOOD, { at: [0.06, 0.57, 0.12] }],
      // A bell to ring.
      [new SphereGeometry(0.06, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), '#d9a24a', { at: [-0.5, 0.54, 0.26] }, METAL],
      [new SphereGeometry(0.014, 6, 5), '#d9a24a', { at: [-0.5, 0.608, 0.26] }, METAL],
    ], COUNTER);
    const pages = still(book(0.78, 0.46, PLUM));
    pages.position.copy(BOOK);
    pages.rotation.x = 0.62;
    piece(COUNTER, counter, pages, this.clerk.group);

    // ---- the card machine chews on every coin
    this.card.add(still([
      [block(0.78, 0.1, 0.56, 0.03), '#4b3880', { at: [0, 0.05, 0] }],
      [block(0.68, 0.78, 0.4, 0.07), '#8f7be0', { at: [0, 0.46, 0] }],
      [block(0.5, 0.2, 0.03, 0.02), INK, { at: [0, 0.68, 0.2] }],
      ...[0, 1, 2, 3, 4, 5].map((i): Bit => [block(0.11, 0.07, 0.04, 0.012), i === 5 ? MINT : CREAM, { at: [((i % 3) - 1) * 0.15, 0.4 - Math.floor(i / 3) * 0.11, 0.205] }]),
      [block(0.42, 0.045, 0.06, 0.01), INK, { at: [0, 0.18, 0.2] }],
      [block(0.4, 0.05, 0.14, 0.02), '#d9a24a', { at: [0, 0.86, 0.02] }, METAL],
      [block(0.28, 0.056, 0.05, 0), '#03141c', { at: [0, 0.865, 0.02] }],
    ]));
    this.card.position.copy(CARD);
    piece(CARD, this.card);

    // ---- an old telephone, and next to it a notebook of its own
    this.bell.add(still([
      [turned([[0, 0], [0.17, 0], [0.18, 0.03], [0.11, 0.12], [0.08, 0.13], [0, 0.13]], 18), '#7d4a68', {}],
      [new CylinderGeometry(0.075, 0.075, 0.03, 16), CREAM, { at: [0, 0.095, 0.1], turn: [0.95, 0, 0] }],
      [new CylinderGeometry(0.03, 0.03, 0.04, 10), INK, { at: [0, 0.1, 0.108], turn: [0.95, 0, 0] }],
    ]), still([
      [new CylinderGeometry(0.026, 0.026, 0.3, 8), '#7d4a68', { at: [0, 0.18, 0], turn: [0, 0, Math.PI / 2] }],
      [new SphereGeometry(0.055, 10, 7), '#7d4a68', { at: [-0.15, 0.155, 0] }],
      [new SphereGeometry(0.055, 10, 7), '#7d4a68', { at: [0.15, 0.155, 0] }],
    ]));
    this.bell.position.set(DESK.x - 0.28, 0.33, DESK.z);
    this.bell.scale.setScalar(1.15);
    const desk = still([
      [block(1.02, 0.05, 0.44, 0.02), WOOD, { at: [0, 0.3, 0] }],
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]): Bit => [block(0.05, 0.29, 0.05, 0.01), '#a87b4b', { at: [x * 0.46, 0.145, z * 0.17] }]),
    ], DESK);
    const notebook = still(book(0.44, 0.3, '#7d4a68'));
    notebook.position.set(DESK.x + 0.2, 0.36, DESK.z + 0.02);
    notebook.rotation.x = 0.5;
    piece(DESK, desk, this.bell, notebook);
    this.touch.push({ part: hitbox(1.05, 0.5, 0.5, at(DESK.x, 0.32, DESK.z), this.group), id: 'phone' });

    // ---- the table, and the only chair
    const [table, chair] = (['table_round_A', 'cafe_chair'] as const).map((name) => { const mesh = new Mesh(kit.assets.toy(name), paints.sheet); mesh.castShadow = mesh.receiveShadow = true; return mesh; });
    table.scale.set(0.34, TOP, 0.34);
    chair.scale.setScalar(0.5);
    chair.rotation.y = SEAT_TURN;
    this.set.add(chair);
    this.set.position.copy(CHAIR);
    table.position.copy(TABLE);
    this.ring = new MeshBasicMaterial({ color: MINT });
    const ring = new Mesh(new TorusGeometry(0.98, 0.034, 8, 48).rotateX(Math.PI / 2), this.ring);
    ring.position.set(TABLE.x - 0.34, 0.016, TABLE.z + 0.12);
    ring.scale.z = 0.86;
    const plate = still([[new CylinderGeometry(0.97, 0.97, 0.014, 40), '#2a6f7d', { at: [0, 0, 0], size: [1, 1, 0.86] }], [new CylinderGeometry(0.12, 0.13, 0.03, 14), STEEL, { at: [0.72, 0.01, -0.5] }, METAL]], at(TABLE.x - 0.34, 0, TABLE.z + 0.12));
    this.beacon = new Beacon(paints);
    this.beacon.group.position.set(TABLE.x + 0.38, 0.02, TABLE.z - 0.38);
    this.beacon.group.scale.setScalar(1.3);
    piece(at(TABLE.x - 0.34, 0, TABLE.z), plate, ring, table, this.set, this.beacon.group);

    // ---- people and small things
    this.folk = { You: new Folk(bench, 'you', personColor('You')), Ana: new Folk(bench, 'june', personColor('Ana'), true), 'Mr Hill': new Folk(bench, 'walt', personColor('Mr Hill'), true) };
    for (const one of Object.values(this.folk)) this.group.add(one.group);
    this.coins = new Herd(build([
      [new CylinderGeometry(0.11, 0.11, 0.045, 22), '#ffffff', { turn: [Math.PI / 2, 0, 0] }, COPY],
      [new TorusGeometry(0.094, 0.013, 5, 22), '#ffffff', { at: [0, 0, 0.024] }, COPY],
      [new TorusGeometry(0.094, 0.013, 5, 22), '#ffffff', { at: [0, 0, -0.024] }, COPY],
      [block(0.022, 0.09, 0.056, 0), PAPER],
    ]), paints.toy, 6);
    this.ticks = new Herd(build([
      [block(0.07, 0.13, 0.06, 0.02), '#45dcb2', { at: [-0.06, -0.03, 0], turn: [0, 0, 0.78] }],
      [block(0.07, 0.24, 0.06, 0.02), '#45dcb2', { at: [0.042, 0.015, 0], turn: [0, 0, -0.66] }],
    ]), paints.toy, 6);
    this.poles = new Herd(build([
      [new CylinderGeometry(0.012, 0.012, 0.46, 6), STEEL, { at: [0, 0.23, 0] }, METAL],
      [new CylinderGeometry(0.06, 0.07, 0.025, 12), '#ffffff', { at: [0, 0.012, 0] }, COPY],
      [new SphereGeometry(0.024, 8, 6), '#ffffff', { at: [0, 0.47, 0] }, COPY],
    ]), paints.toy, 8);
    this.beam = new Beam(paints, '#ffe9a8', 0.1);
    this.group.add(this.coins.mesh, this.ticks.mesh, this.poles.mesh, this.beam.mesh);
    for (const name of ['You', 'Ana', 'Mr Hill']) { words.field(`name:${name}`); words.field(`line:${name}`); }
    for (const mark of ['yes', 'no']) words.field(`mark:${mark}`);
    this.clear();
  }

  // ------------------------------------------------------------------ the show

  play(e: Trace, long: number) {
    const who = (e.who ?? 'You') as Who;
    if (e.name === 'press' && e.id === 'fresh') { this.clear(); sound('swoosh'); return; }
    if (e.name === 'look') return this.look(e.who ?? '', Boolean(e.free), long);
    if (e.name === 'ring') return this.call(who, long);
    if (e.name === 'letgo') return this.letGo(who);
    if (e.name === 'shut') return this.shut(who, e.where === 'ana' ? 'ana' : 'you');
    if (e.name !== 'go') return;
    if (e.what === 'person') return this.come(who, long);
    if (e.what === 'coin') return this.pay(e.id ?? '', who, long);
    if (e.what === 'ok' || e.what === 'no') { if (e.from === 'card') return this.answer(e.id ?? '', who, e.what === 'ok', long); }
    if (e.what === 'yes') return this.sit(who, long);
    if (e.what === 'no') return this.home(who, long);
  }

  /** Somebody looks at the list. The light shows who, the mark shows what they saw. */
  private look(who: string, free: boolean, long: number) {
    const { show } = this.bench;
    const eyes = who === 'you' ? this.phones.you.spot(0.5, 0.8, new Vector3()) : who === 'ana' ? this.phones.ana.spot(0.5, 0.8, new Vector3()) : who === 'desk' ? at(DESK.x - 0.28, 0.6, DESK.z) : at(COUNTER.x, 0.86, COUNTER.z - 0.06);
    const goal = at(BOOK.x, BOOK.y + 0.06, BOOK.z + 0.02);
    if (who === 'server') { this.looked = show.time; this.clerk.look = BOOK; this.clerk.nod(); }
    if (who === 'you' || who === 'ana') {
      const phone = this.phones[who];
      phone.photo();
      phone.glass = { kind: 'photo', free };
    }
    this.open.kick(6);
    sound('tick');
    show.run(this.beam, Math.max(0.5, long * 1.3), (t) => this.beam.aim(eyes, goal, show.still ? 1 : out(clamp(t * 4)) * (1 - clamp((t - 0.8) * 5))), () => this.beam.off());
    if (who === 'server' || who === 'desk') this.mark(free ? 'yes' : 'no', at(BOOK.x, BOOK.y + 0.42, BOOK.z), 0.9);
  }
  private mark(kind: 'yes' | 'no', spot: Vector3, long: number, wide = 0.42) {
    const { show, words } = this.bench;
    const word = words.take(`mark:${kind}`, wide);
    word.at.copy(spot);
    show.run(word, long, (t) => { word.size = show.still ? 1 : pop(clamp(t * 5)) * (1 - clamp((t - 0.82) * 5.5)); word.at.y = spot.y + (show.still ? 0 : smooth(t) * 0.1); word.turn.x = -0.4; }, () => { word.live = false; });
  }

  private come(who: Who, long: number) {
    const folk = this.folk[who];
    this.leave(who);
    folk.hop(0.8);
    this.phones[who === 'Ana' ? 'ana' : 'you'].jump(0.5);
    folk.go(DOOR[who], null, long, FACE + 1.1, () => { this.clerk.look = at(DOOR[who].x, 0.4, DOOR[who].z); });
    this.hot.copy(this.spots.server!);
  }

  /** A coin rolls to the card company. If nobody looked at the list before, the clerk stamps with his eyes shut. */
  private pay(id: string, who: Who, long: number) {
    const { show } = this.bench;
    if (show.time - this.looked > 0.6) this.clerk.blind = 1.5;
    this.clerk.stamp();
    const thing = this.coins.take(personColor(who));
    this.money.set(id, thing);
    const from = at(this.folk[who].at.x + 0.1, 0.62, this.folk[who].at.z), slot = at(CARD.x, 0.98, CARD.z + 0.02);
    this.hot.copy(this.spots.card!);
    const fly = Math.min(0.32, 0.55 / Math.max(0.6, long));
    let in_ = false;
    this.travel(thing, long, (t) => {
      if (t < fly) { const u = t / fly; thing.at.lerpVectors(from, slot, smooth(u)); thing.at.y += Math.sin(u * Math.PI) * 0.62; thing.turn.set(0, u * 9, 0); thing.size = out(clamp(u * 4)); return; }
      const u = clamp((t - fly) / 0.08);
      thing.turn.set(0, 0, 0);
      thing.at.copy(slot);
      thing.at.y -= u * 0.2;
      thing.size = 1 - u * 0.4;
      if (!in_) { in_ = true; this.chew++; this.jaw.kick(-5); sound('coin', 0.7); }
      if (u >= 1) thing.size = 0;
    });
  }
  private answer(id: string, who: Who, ok: boolean, long: number) {
    const { puffs } = this.bench;
    const coin = this.money.get(id);
    this.money.delete(id);
    const wait = 0.68;
    const slot = at(CARD.x, 0.98, CARD.z + 0.02);
    const back = ok ? at(COUNTER.x + 0.4, 0.86, COUNTER.z + 0.2) : at(this.folk[who].at.x + 0.12, 0.6, this.folk[who].at.z);
    const thing = ok ? this.ticks.take() : (coin ?? this.coins.take(personColor(who)));
    if (ok && coin) coin.live = false;
    thing.live = true;
    let said = false;
    this.travel(thing, long, (t) => {
      if (t < wait) { thing.size = 0; thing.at.copy(slot); return; }
      if (!said) {
        said = true;
        this.chew = Math.max(0, this.chew - 1);
        this.jaw.kick(9);
        if (ok) { this.good = 0.9; sound('tick', 2); } else { this.bad = 1.1; sound('knock'); }
        puffs.spray({ at: [slot.x, slot.y, slot.z], count: 8, color: ok ? [MINT, PAPER] : ['#5d6d74', '#8fa5ad'], speed: 0.8, up: 1.2, size: 0.025, long: 0.5 });
      }
      const u = (t - wait) / (1 - wait);
      thing.at.lerpVectors(slot, back, smooth(u));
      thing.at.y += Math.sin(u * Math.PI) * 0.6;
      thing.turn.set(ok ? 0 : u * 10, ok ? u * Math.PI * 2 : 0, 0);
      thing.size = (ok ? 1.2 : 1) * (1 - clamp((u - 0.88) * 8.4));
    }, () => {
      thing.live = false;
      if (ok) this.clerk.hop(); else { this.clerk.nod(); this.mark('no', at(this.folk[who].at.x, 0.95, this.folk[who].at.z), 0.8, 0.36); this.folk[who].figure.once('Hit_A'); }
    });
  }

  /** "Booked": to the table. If somebody sits there already, there is still only one chair. */
  private sit(who: Who, long: number) {
    const folk = this.folk[who];
    const { show, puffs } = this.bench;
    this.mark('yes', at(folk.at.x, 1.0, folk.at.z), 0.7, 0.36);
    const near_ = at(CHAIR.x - 0.12, 0, CHAIR.z + 0.34);
    this.hot.copy(this.spots.table!);
    folk.go(near_, who === 'Mr Hill' ? null : at(0.1, 0, 0.72), Math.max(0.35, long * 1.35), 0.4, () => {
      if (!this.seats.includes(who)) this.seats.push(who);
      const place = this.seats.indexOf(who);
      const seat = this.seat(place), from = folk.at.clone();
      const land = () => {
        folk.sit(seat, SEAT_TURN);
        this.wobble.kick(place ? 14 : 5);
        sound(place ? 'knock' : 'parcel', place ? 1.4 : 0.6);
        if (place) { this.seats.slice(0, place).forEach((one) => this.folk[one].hop(-0.8)); puffs.spray({ at: [seat.x, 0.35, seat.z], count: 10, color: ['#fff6e0', this.folk[who].color], speed: 1.1, up: 1.2, size: 0.03, long: 0.6 }); }
      };
      if (show.still) { land(); return; }
      show.run(folk, 0.24, (t) => { folk.at.lerpVectors(from, seat, t); folk.at.y += Math.sin(t * Math.PI) * (0.25 + place * 0.1); folk.sits = t > 0.2; }, land);
    });
  }
  private seat(place: number) { return at(SEAT.x + (place % 2) * 0.03, SEAT.y + 0.085 + place * 0.2, SEAT.z + place * 0.085); }

  private home(who: Who, long: number) {
    const folk = this.folk[who];
    this.leave(who);
    this.mark('no', at(folk.at.x, 1.0, folk.at.z), 0.8, 0.36);
    sound('knock', 0.7);
    if (who === 'Mr Hill') { this.bench.show.after(0.35, () => folk.grow(false)); return; }
    folk.go(HOME[who], null, Math.max(0.4, long * 1.7), 0.5);
  }
  /** The page itself says no: nobody has to walk. */
  private shut(who: Who, where: 'you' | 'ana') {
    this.phones[where].shake();
    const folk = this.folk[who];
    folk.figure.once('Hit_A');
    this.mark('no', at(folk.at.x, 1.02, folk.at.z), 0.9);
    sound('knock');
  }
  private call(who: Who, long: number) {
    const { show, puffs } = this.bench;
    const folk = this.folk[who];
    this.leave(who);
    this.hot.copy(this.spots.desk!);
    show.drop(folk);
    folk.stand(HOME[who], 0.2);
    folk.now(false);
    sound('whirr', 0.6);
    show.run(this.bell, long, (t) => { this.bell.rotation.z = show.still ? 0 : Math.sin(t * 70) * 0.13 * (Math.sin(t * Math.PI * 2) > -0.4 ? 1 : 0); this.bell.position.y = 0.33 + (show.still ? 0 : Math.abs(Math.sin(t * 35)) * 0.03); }, () => { this.bell.rotation.z = 0; this.bell.position.y = 0.33; });
    show.after(long * 0.55, () => { folk.grow(true); folk.hop(1.4); puffs.spray({ at: [HOME[who].x, 0.2, HOME[who].z], count: 9, color: [PAPER, folk.color], speed: 0.9, up: 1.1, size: 0.03, long: 0.5 }); });
  }

  private leave(who: Who) { const i = this.seats.indexOf(who); if (i < 0) return; this.seats.splice(i, 1); this.folk[who].sits = false; this.folk[who].at.y = 0; this.seats.forEach((one, k) => this.folk[one].sit(this.seat(k), SEAT_TURN)); }
  private letGo(who: string) {
    const i = this.flags.findIndex(({ name }) => name === who);
    if (i < 0) return;
    const { show } = this.bench;
    const [{ pole, word }] = this.flags.splice(i, 1);
    const x = pole.at.x;
    sound('fall', 0.7);
    show.run(pole, 0.5, (t) => { pole.turn.z = -t * 1.7; pole.at.x = x + t * 0.3; pole.at.y = TOP - bounce(t) * TOP + 0.02; pole.size = 1 - clamp((t - 0.7) * 3.3); }, () => { pole.live = word.live = false; });
    this.settle();
  }

  // ------------------------------------------------------------------ what is written down

  note(table: Table) {
    if (table.kind !== 'last-one') return;
    this.book(this.lines, table.list, (i) => this.line(i, BOOK, 0.62, 0.78, 0.46, 0.3));
    this.book(this.notes, table.notes, (i) => this.line(i, at(DESK.x + 0.2, 0.36, DESK.z + 0.02), 0.5, 0.44, 0.3, 0.2));
    this.unpaid = table.unpaid;
    // A name on a list is a flag on the table, paid or not.
    const have = this.flags.map(({ name }) => name), want = [...table.a];
    for (const name of have) { const i = want.indexOf(name); if (i >= 0) want.splice(i, 1); else this.letGo(name); }
    for (const name of want.slice(0, 6 - this.flags.length)) this.plant(name);
  }
  private line(i: number, spot: Vector3, lean: number, wide: number, deep: number, size: number) {
    const side = i < 3 ? -1 : 1, row = (i % 3) - 1;
    const z = row * deep * 0.27 - deep * 0.04, y = 0.066;
    return { x: spot.x + side * wide * 0.242, y: spot.y + y * Math.cos(lean) - z * Math.sin(lean), z: spot.z + z * Math.cos(lean) + y * Math.sin(lean), lean: lean - Math.PI / 2, size };
  }
  private book(lines: { name: string; word: Word }[], names: string[], where: (i: number) => ReturnType<LastOne['line']>) {
    const same = lines.length <= names.length && lines.every(({ name }, i) => name === names[i]);
    if (!same) { for (const { word } of lines) word.live = false; lines.length = 0; }
    for (let i = lines.length; i < Math.min(6, names.length); i++) {
      const { x, y, z, lean, size } = where(i);
      const word = this.bench.words.take(`line:${names[i]}`, size, size / 2);
      word.at.set(x, y, z);
      word.turn.set(lean, 0, 0);
      lines.push({ name: names[i], word });
      this.bench.show.run(word, 0.3, (t) => { word.size = this.bench.show.still ? 1 : pop(t); });
      if (same) sound('tick', 0.8);
    }
  }
  private plant(name: string) {
    const { show, words } = this.bench;
    const pole = this.poles.take(personColor(name));
    const word = words.take(`name:${name}`, 0.44, 0.22, pole);
    word.at.set(0.2, 0.37, 0.004);
    this.flags.push({ name, pole, word });
    const i = this.flags.length - 1;
    const goal = this.spot(i);
    show.run(pole, 0.42, (t) => { pole.at.set(goal.x, goal.y + (show.still ? 0 : (1 - bounce(t)) * 0.8), goal.z); pole.size = show.still ? 1 : clamp(t * 6); pole.turn.y = (1 - t) * 2; });
    show.after(0.16, () => sound('knock', 0.5));
    this.settle();
  }
  private spot(i: number) { return at(TABLE.x - 0.24 + (i % 2) * 0.12 + Math.floor(i / 2) * 0.1, TOP, TABLE.z + 0.2 - i * 0.2); }
  private settle() {
    this.flags.forEach(({ pole }, i) => {
      const goal = this.spot(i), from = pole.at.clone();
      if (Math.abs(from.z - goal.z) < 0.01 || i === this.flags.length - 1) return;
      this.bench.show.run(pole, 0.25, (t) => pole.at.lerpVectors(from, goal, smooth(t)));
    });
  }

  // ------------------------------------------------------------------ the truth

  lay(table: Table | null, now: boolean) {
    const truth: Truth = table?.kind === 'last-one' ? table : { kind: 'last-one', a: [], b: [], list: [], notes: [], unpaid: [], photo: { you: true, ana: true } };
    this.note(truth);
    for (const id of ['you', 'ana'] as const) if (this.phones[id].glass.kind !== 'dead') this.phones[id].glass = { kind: 'photo', free: truth.photo[id] };
    for (const who of ['You', 'Ana', 'Mr Hill'] as const) {
      const folk = this.folk[who];
      const owns = truth.a.includes(who) && !truth.unpaid.includes(who);
      if (owns) {
        if (this.seats.includes(who)) continue;
        this.seats.push(who);
        folk.now(true);
        folk.sit(this.seat(this.seats.length - 1), SEAT_TURN);
        continue;
      }
      if (this.seats.includes(who)) this.leave(who);
      if (who === 'Mr Hill') { if (now) folk.now(false); else folk.grow(false); continue; }
      folk.now(true);
      if (now) folk.stand(HOME[who], 0.5);
      else if (folk.at.distanceTo(HOME[who]) > 0.1) folk.go(HOME[who], null, 0.6, 0.5);
    }
  }
  clear() {
    const { show } = this.bench;
    for (const herd of [this.coins, this.ticks, this.poles]) { herd.all.forEach((thing) => show.drop(thing)); herd.clear(); }
    this.bench.words.clear();
    this.lines = [];
    this.notes = [];
    this.flags = [];
    this.seats = [];
    this.unpaid = [];
    this.money.clear();
    this.chew = this.good = this.bad = 0;
    this.beam.off();
    this.clerk.look = null;
    this.clerk.blind = 0;
    for (const who of ['You', 'Ana', 'Mr Hill'] as const) { this.folk[who].stand(HOME[who], 0.5); this.folk[who].now(who !== 'Mr Hill'); }
  }
  loose() { return [...this.flags.map(({ pole }) => pole), ...this.money.values()]; }
  rough(on: Record<string, boolean>) { const refuse = Boolean(on.refuse); if (refuse && !this.refuse) { this.jaw.kick(8); this.bad = 0.8; } this.refuse = refuse; }
  harm(table: Table | null) { return table?.kind === 'last-one' && (table.a.length > 1 || (table.a.length === 1 && table.unpaid.includes(table.a[0]))); }
  alarm(on: boolean) { this.beacon.on = on; }
  crash(on: boolean) { for (const phone of Object.values(this.phones)) { phone.glass = on ? { kind: 'dead' } : { kind: 'photo', free: true }; if (on) phone.shake(); } }
  spill() { this.wobble.kick(10); }
  /** Moves a thing. Without movement it is simply there. */
  private travel(thing: Thing, long: number, step: (t: number) => void, end?: () => void) {
    const { show } = this.bench;
    if (!show.still) { show.run(thing, long, step, end); return; }
    show.run(thing, long, (t) => { if (t >= 1) step(1); }, end);
  }

  // ------------------------------------------------------------------ every picture

  update(dt: number, time: number) {
    const { bench } = this;
    const { lights, blobs, show } = bench;
    const power = bench.paints.power.value;
    const taken = this.flags.length;
    const alarm = this.beacon.on;

    // The ring around the table: free, somebody's, or a fight.
    const beat = 0.5 + 0.5 * Math.sin(time * 12);
    if (alarm) this.tint.set(TOMATO).multiplyScalar(show.still ? 1.4 : 0.4 + 1.6 * beat);
    else if (!taken) this.tint.set(MINT).multiplyScalar(1.15);
    else this.tint.set(this.flags[taken > 1 ? Math.floor(time * 2.4) % taken : 0].pole.color).multiplyScalar(1.25);
    this.ring.color.lerp(this.tint.multiplyScalar(0.15 + 0.85 * power), 1 - Math.exp(-14 * dt));
    this.beacon.update(dt, time, show.still);
    if (alarm) lights.glow(this.beacon.group.position.x + TABLE.x - 0.34, 0.24, this.beacon.group.position.z + TABLE.z, 1.3, RED, 0.45 + 0.3 * beat);

    // Someone holds the table without paying: the flag hangs.
    for (const { name, pole } of this.flags) {
      const lazy = this.unpaid.includes(name) && this.flags.length === 1;
      if (!lazy && pole.turn.z === 0) continue;
      pole.turn.z = mix(pole.turn.z, lazy ? -0.5 + 0.05 * Math.sin(time * 2) : 0, 1 - Math.exp(-5 * dt));
    }

    // The card machine chews, says yes, or says no.
    const jaw = this.jaw.update(dt);
    this.good = Math.max(0, this.good - dt);
    this.bad = Math.max(0, this.bad - dt);
    const chewing = this.chew > 0 && !show.still ? Math.sin(time * 17) : 0;
    this.card.scale.set(1 - jaw * 0.03 + chewing * 0.012, 1 + jaw * 0.05 - chewing * 0.02, 1);
    this.card.rotation.z = this.bad > 0 && !show.still ? Math.sin(time * 26) * 0.1 * this.bad : 0;
    for (let i = 0; i < 5; i++) {
      const on = this.good > 0 ? 1 : this.bad > 0 ? 0.05 : this.chew > 0 ? (Math.floor(time * 7) % 5 === i ? 1 : 0.12) : this.refuse ? 0.02 : 0.22;
      lights.put(CARD.x + (i - 2) * 0.085, 0.68 * (1 + jaw * 0.05), CARD.z + 0.225, 0.52, 0.2, this.good > 0 ? GREEN : WARM, on * power);
    }

    // The clerk and the book.
    this.clerk.update(dt, time);
    lights.glow(BOOK.x, BOOK.y + 0.1, BOOK.z + 0.1, 1.1, WARM, clamp(this.open.update(dt), 0, 0.6) * 0.6 * power);
    bench.paints.lamps[LAMP.page] = 1;

    const wobble = this.wobble.update(dt);
    this.set.rotation.z = wobble * 0.05;
    this.seats.forEach((who, i) => { const { group } = this.folk[who]; group.rotation.z = wobble * 0.04 * (i + 1) + (this.seats.length > 1 && !show.still ? Math.sin(time * 5 + i * 2.4) * 0.05 : 0); });
    for (const phone of Object.values(this.phones)) phone.update(dt, time);
    for (const folk of Object.values(this.folk)) folk.update(dt, time);
    for (const herd of [this.coins, this.ticks, this.poles]) herd.draw();

    for (const home of [YOU, ANA]) blobs.put(home.x, 0, home.z, 0.85, 0.6);
    blobs.put(COUNTER.x, 0, COUNTER.z + 0.1, 1.7, 1);
    blobs.put(CARD.x, 0, CARD.z, 1.05, 0.8);
    blobs.put(DESK.x, 0, DESK.z, 1.3, 0.6);
    blobs.put(TABLE.x, 0.01, TABLE.z, 1.1, 1);
    blobs.put(CHAIR.x, 0.01, CHAIR.z, 0.55);
  }
}
