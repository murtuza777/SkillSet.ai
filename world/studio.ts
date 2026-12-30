import { Color, Fog, MathUtils, Raycaster, Scene, Vector3, type Object3D } from 'three';

import type { Stop } from '@/game/types';
import { sound } from '@/ui/sound';

import { Blobs } from './blobs';
import { BugShow, JarShelf } from './bug-show';
import { Robot } from './crew';
import type { Frame } from './director';
import { live } from './live';
import { Machine } from './machine';
import { makeGlow } from './paint';
import { Papers } from './papers';
import { spot } from './pins';
import type { Kit, Place } from './place';
import { Puffs } from './puffs';
import { BIN, FLOOR, FLOOR_LAMP, PLACES, PRESS, SHELF, TABLE, WINDOW } from './room';
import { growRoom } from './fame';
import { RoomLife } from './room-life';
import { Lights } from './room-light';
import { makeSky } from './sky';
import { happen, hear, type CrewName, type Happenings, type Mood, type Shot, type StageState } from './stage';
import { Torch } from './torch';

const NAMES = ['scout', 'quill', 'ledger'] as const;
const STOPS: Stop[] = ['phone', 'mast', 'server', 'card', 'till', 'night', 'you', 'ana', 'desk', 'table', 'list', 'diary', 'press', 'door', 'here', 'london', 'pile', 'sign', 'tray'];
/** Where a jar stands on the table when it is opened or tied up. */
const OPEN = new Vector3(TABLE.x - 1.42, TABLE.y + 0.14, TABLE.z + 0.62);

const up = (at: Vector3, x: number, y: number, z: number) => at.clone().add(new Vector3(x, y, z));
const shot = (at: Vector3, yaw: number, pitch: number, lens: number, high: number, across: number, wide: [number, number], tall: [number, number], whole?: [number, number]): Frame => ({ at, yaw, pitch, lens, high, across, wide, tall, whole });
const machineAt = up(TABLE, -0.1, 0.35, 0);
/** Every camera in the studio. The words on the page have fixed places, so the cameras leave those free. */
const SHOTS: Record<string, Frame> = {
  room: shot(new Vector3(-0.2, 1.3, -0.4), 0.46, 0.5, 26, 11.6, 9.6, [0.5, 0.5], [0.5, 0.36]),
  machine: shot(machineAt, 0.38, 0.6, 28, 7.9, 6.6, [0.52, 0.54], [0.5, 0.275], [7.2, 5.3]),
  'machine-wide': shot(new Vector3(-0.3, 1.25, -0.4), 0.3, 0.44, 28, 9.2, 8.2, [0.5, 0.52], [0.5, 0.36]),
  table: shot(up(TABLE, 0, 0.2, 0), 0.14, 0.86, 28, 6.4, 6.6, [0.5, 0.5], [0.5, 0.3], [6.7, 5.4]),
  dark: shot(machineAt, 0.3, 0.55, 28, 7.9, 6.4, [0.31, 0.53], [0.5, 0.215], [7.0, 5.1]),
  scout: shot(up(PLACES.scout.at, 0.1, 1.25, 0), 0.04, 0.08, 36, 3.9, 3.3, [0.3, 0.56], [0.5, 0.245]),
  ledger: shot(up(PLACES.ledger.at, 0, 1.1, 0), 0.12, 0.12, 36, 3.4, 2.7, [0.6, 0.6], [0.5, 0.265]),
  shelf: shot(up(SHELF, 0, 1.14, 0), 0.16, 0.06, 26, 5.1, 3.5, [0.65, 0.515], [0.5, 0.36]),
  jar: shot(up(OPEN, 0, 0.45, 0), 0.34, 0.2, 26, 2.7, 2.3, [0.5, 0.52], [0.5, 0.36], [1.9, 1.75]),
  press: shot(up(PRESS, 0, 0.85, 0), 0.62, 0.28, 26, 4.2, 3.4, [0.3, 0.54], [0.5, 0.25]),
};
/** On a phone the words lie over the lower half of the shelf. For a jar on the low board it has to go up. */
const LOW = shot(up(SHELF, 0, 0.1, 0), 0.16, 0.06, 26, 5.1, 3.5, [0.65, 0.719], [0.5, 0.36]);
const quillAt = up(PLACES.quill.at, 0, 1.12, 0);
/** Before Quill has made anything you hand it papers from the left. After that you talk to it, and choose on the right. */
const QUILL_BRIEF = shot(quillAt, 0.1, 0.12, 36, 3.2, 2.65, [0.74, 0.55], [0.5, 0.265]);
const QUILL_DIRECT = shot(quillAt, 0.3, 0.1, 36, 3.1, 2.65, [0.27, 0.6], [0.5, 0.265]);

/** Two of the lamps are free to move. Near somebody they become a film maker's lights: warm from the front, cool along the edge. */
interface Rig { warm: Vector3; warmth: number; side: Vector3; edge: number; tint: string }
const AT_HOME: Rig = { warm: new Vector3(FLOOR_LAMP.x + 0.25, 2.5, FLOOR_LAMP.z + 0.1), warmth: 26, side: new Vector3(SHELF.x, 3.5, -2.7), edge: 17, tint: '#ffb769' };
const near = (at: Vector3): Rig => ({ warm: up(at, 1.5, 2.3, 2.3), warmth: 11, side: new Vector3(at.x - 0.7, at.y + 2.7, WINDOW.z - 0.9), edge: 20, tint: '#5fd8d0' });
const RIGS: Partial<Record<Shot, Rig>> = { quill: near(PLACES.quill.at), scout: near(PLACES.scout.at), ledger: near(PLACES.ledger.at), press: { ...near(PRESS), side: up(PRESS, -1.4, 2.4, -1.2), edge: 9, warm: up(PRESS, 0.6, 2.6, 2.6), warmth: 26 } };

/** Close to a robot the machine would stand in front of the camera. It folds flat into the table, like a page of a pop-up book. */
const FOLDED = new Set<Shot>(['quill', 'scout', 'ledger']);

/** Our studio at night: three robots, a big table with the machine on it, and a shelf with jars. */
export class Studio implements Place {
  readonly scene = new Scene();
  readonly touch: Object3D[] = [];
  private machine: Machine;
  private bugs: BugShow;
  private shelf: JarShelf;
  private crew: Record<CrewName, Robot>;
  private looks: Record<CrewName, Vector3>;
  private pokes: Record<CrewName, number> = { scout: 0, quill: 0, ledger: 0 };
  /** The studio's own light and time. The machine and the crew use the shared one. */
  private glow = makeGlow();
  private lights: Lights;
  private life: RoomLife;
  /** Cups, brass and a better view, for being known. */
  private won: ReturnType<typeof growRoom>;
  private torch: Torch;
  private papers: Papers;
  private puffs = new Puffs(150);
  private blobs = new Blobs(4, 0.5);
  private sky = makeSky(new Vector3(-0.32, 0.2, -0.9));
  private here = false;
  private townLamps = 0;
  private on = true;
  /** Seconds since the power went or came back. */
  private since = 99;
  private woke = new Set<CrewName>(NAMES);
  private pointer = new Vector3();
  private ray = new Raycaster();
  private pointed = 99;
  private last = { x: 0, y: 0 };
  private broken = 0;
  private flight: 'leave' | 'back' | null = null;
  private away = false;
  private papersLeft = 0;
  private toss = 1.5;
  /** How far the machine is unfolded, and how fast it goes. */
  private fold = { at: 1, speed: 0 };
  private a = new Vector3();
  private b = new Vector3();
  private paint = new Color();

  constructor(private kit: Kit) {
    const { scene } = this;
    const { quality } = kit;
    scene.background = new Color('#0b2b3d');
    scene.fog = new Fog('#123f4c', 30, 84);
    scene.add(this.sky.sky);
    this.lights = new Lights(scene, quality.tier === 'high' ? 2048 : quality.shadows ? 1536 : 0);
    this.life = new RoomLife(kit, this.glow);
    this.won = growRoom(this.glow, quality.shadows);
    this.torch = new Torch(this.glow);
    this.papers = new Papers(this.glow, quality.shadows);
    this.machine = new Machine(kit);
    this.machine.group.position.copy(TABLE);
    this.crew = { scout: new Robot(kit, 'scout'), quill: new Robot(kit, 'quill'), ledger: new Robot(kit, 'ledger') };
    this.looks = { scout: new Vector3(0, 1, 3), quill: new Vector3(0, 1, 3), ledger: new Vector3(0, 1, 3) };
    this.shelf = new JarShelf(kit);
    this.shelf.group.position.copy(SHELF);
    this.bugs = new BugShow(kit, {
      size: 1,
      hide: (out) => out.set(TABLE.x + 1.7, 0.02, TABLE.z + 1.1),
      damage: (out) => this.machine.damage(out),
      quill: (out) => out.copy(this.crew.quill.head),
      open: (out) => out.copy(OPEN),
      // It runs along the edge of the machine's board, where the fewest things stand.
      table: { x: TABLE.x, y: TABLE.y + 0.14, z: TABLE.z, wide: 6.4, deep: 2.9 },
    });
    scene.add(this.life.group, this.won.group, this.torch.group, this.papers.group, this.puffs.mesh, this.blobs.mesh, this.machine.group, this.bugs.group, this.shelf.group);
    for (const name of NAMES) {
      const { group } = this.crew[name];
      group.position.copy(PLACES[name].at);
      group.rotation.y = PLACES[name].turn;
      group.userData.touch = () => this.poke(name);
      scene.add(group);
      this.touch.push(group);
      spot(`${name}-head`, () => (this.here && !(name === 'scout' && this.away) ? this.crew[name].head : null));
    }
    this.touch.push(...this.machine.touch, this.bugs.group, this.shelf.group);
    spot('damage', () => (this.here ? this.machine.damage(this.a) : null));
    for (const name of STOPS) spot(`station-${name}`, () => (this.here ? this.machine.station(name, this.a) : null));

    hear('handover', (n) => this.handover(n));
    hear('scout', (way) => this.send(way));
    hear('act', ({ who, what }) => { if (this.here) this.crew[who].act(what); });
    hear('burst', (what) => { if (this.here) this.burst(what); });
    hear('reset', () => this.papers.clear());
  }

  frame(state: StageState): { frame: Frame } {
    if (state.shot === 'quill') return { frame: state.stop !== 'post' && state.stop !== 'walt' && state.machine?.runs !== 'after' ? QUILL_BRIEF : QUILL_DIRECT };
    if (state.shot === 'shelf' && (state.pick ?? state.jars.at(-1))?.startsWith('case/')) return { frame: LOW };
    return { frame: SHOTS[state.shot as Shot] ?? SHOTS.room };
  }

  /** The shared paint knows the town's lamps and its power. While we are in here it must forget the lamps. */
  private enter(state: StageState) {
    this.here = true;
    const { area } = this.kit.glow;
    this.townLamps = area.value.z;
    area.value.z = 0;
    this.on = state.power;
    this.since = 99;
    this.away = state.scoutAway;
    this.flight = null;
    for (const name of NAMES) this.woke.add(name);
  }
  private leave() {
    if (!this.here) return;
    this.here = false;
    this.kit.glow.area.value.z = this.townLamps;
    this.kit.glow.power.value = 1;
  }

  change(state: StageState, before: StageState) {
    if (state.place !== 'studio') { this.leave(); return; }
    if (!this.here) this.enter(state);
    if (state.power !== this.on) {
      this.on = state.power;
      this.since = 0;
      if (!state.power) { this.woke.clear(); this.burst({ where: 'machine', kind: 'spark' }); }
    }
    if (state.scoutAway !== before.scoutAway) this.send(state.scoutAway ? 'leave' : 'back');
    // A client who talks while we are in the studio is on the phone.
    if (state.talking && state.talking !== before.talking && !NAMES.includes(state.talking as CrewName)) this.life.ring(0.6);
  }

  /** How bright the lamps are at this distance from the table. The light dies at once, and comes back from the middle. */
  private level = (far: number) => {
    const t = this.since;
    if (!this.on) return t < 0.03 ? 0.75 : t < 0.045 ? 0.1 : t < 0.08 ? 0.6 : 0;
    if (t > 1.4) return 1;
    const front = (t / 0.7) * 9;
    const come = MathUtils.clamp((front - far) / 1.4, 0, 1);
    // Old bulbs jump past their brightness first.
    return come + Math.sin(come * Math.PI) * 0.35;
  };

  private poke(name: CrewName) {
    happen('touch', { kind: 'crew', id: name });
    const n = this.pokes[name]++ % 3;
    this.crew[name].act((['nod', 'jump', 'hide'] as const)[n]);
  }

  private handover(n: number) {
    if (!this.here) return;
    const { camera } = this.kit.director;
    const to = this.b.copy(this.crew.quill.group.position).add(this.a.set(0.1, 1.12, 0.3));
    const many = Math.min(12, n);
    this.papersLeft += many;
    for (let i = 0; i < many; i++) {
      // They come out of your hands: from below the picture, on the side where Quill is not.
      const from = this.a.set(-0.7 + (i % 3) * 0.14, -1.02, 0.5).unproject(camera).sub(camera.position).normalize().multiplyScalar(camera.position.distanceTo(to) * 0.5).add(camera.position);
      this.papers.fly({ from, to: to.clone().add(new Vector3((i % 3) * 0.06 - 0.06, (i % 2) * 0.1, 0)), delay: i * 0.13, long: 0.62 + (i % 2) * 0.06, high: 0.5 + (i % 3) * 0.16, turn: 0.3 - (i % 3) * 0.3, size: 0.9,
        land: () => {
          this.papersLeft--;
          sound('paper');
          const { x, y, z } = this.crew.quill.group.position;
          this.puffs.spray({ at: [x + 0.05, y + 1.1, z + 0.35], count: 5, color: ['#fff6e0', '#6f9bff'], speed: 0.8, up: 0.9, size: 0.03, fall: 3, long: 0.45 });
          this.crew.quill.act(this.papersLeft > 0 ? 'nod' : 'jump');
        } });
    }
  }

  private burst({ where, kind }: Happenings['burst']) {
    if (where === 'client') { this.life.ring(); return; }
    const at = where === 'machine' || where === 'bug' ? this.machine.damage(this.a) : this.a.copy(this.crew[where].head);
    const spot: [number, number, number] = [at.x, at.y + 0.1, at.z];
    if (kind === 'spark') this.puffs.spray({ at: spot, count: 22, color: ['#ffe9a8', '#ffc83d', '#fff6e0'], speed: 2.4, up: 2.6, size: 0.028, fall: 8, long: 0.6 });
    if (kind === 'star') this.puffs.spray({ at: spot, count: 16, color: ['#ffc83d', '#fff6e0'], speed: 1.5, up: 2.4, size: 0.05, fall: 4, long: 0.9 });
    if (kind === 'confetti') this.puffs.spray({ at: spot, count: 46, color: ['#ffc83d', '#3ec6a4', '#6f9bff', '#ff8a5c', '#fff6e0'], speed: 1.9, up: 4.4, size: 0.055, fall: 6, long: 1.6, spread: 0.3 });
    if (kind === 'smoke') this.puffs.spray({ at: spot, count: 14, color: ['#8fa1ad', '#5f7480', '#b8c4cb'], speed: 0.5, up: 1.1, size: 0.12, grow: 1.6, fall: -0.4, long: 1.3, spread: 0.3 });
  }

  /** Scout's way out of the window, and home again over the table. It hovers a metre and a half above these spots. */
  private paths = {
    leave: [PLACES.scout.at, up(PLACES.scout.at, 0.1, 0.1, 0.5), new Vector3(WINDOW.x, 0.72, WINDOW.z), new Vector3(WINDOW.x - 0.8, 1.6, -8), new Vector3(-9, 5, -22)],
    back: [new Vector3(-8, 4.4, -20), new Vector3(WINDOW.x + 0.3, 1.1, -7.5), new Vector3(WINDOW.x, 0.72, WINDOW.z), new Vector3(-3.4, 1.5, -1.6), new Vector3(-1.6, 1.75, 0.5), new Vector3(-3.3, 1.6, 0.8), new Vector3(-4.6, 1.1, -1.3), PLACES.scout.at],
  };
  private send(way: 'leave' | 'back') {
    const out = way === 'leave';
    if (!this.here || out === (this.away || this.flight === 'leave') || this.flight === way) return;
    const { scout } = this.crew;
    if (this.kit.director.still) { this.away = out; if (!out) this.drop(); return; }
    this.flight = way;
    this.away = false;
    const path = this.paths[way];
    if (!out) { scout.group.position.copy(path[0]); scout.carry(true); }
    void scout.fly(out ? path : path.slice(1), out ? 1.7 : 3).then(() => {
      // Somebody may have called it back, or left the room, while it was in the air.
      if (this.flight !== way) return;
      this.flight = null;
      this.away = out;
      scout.carry(false);
      if (!out) scout.act('salute');
    });
  }
  private dropped = 0;
  /** Scout lets go of its paper above the table. It lands on the edge, where nothing else stands. */
  private drop() {
    const n = this.dropped++ % 3;
    this.crew.scout.carry(false);
    this.papers.fly({ from: this.a.copy(this.crew.scout.group.position).add(this.b.set(0, 1.15, 0.1)), to: new Vector3(TABLE.x - 3.2 + (n % 2) * 0.1, TABLE.y + 0.02 + n * 0.006, TABLE.z - 1.2 + n * 0.62), long: 0.85, high: 0.12, stays: true, turn: 0.5 - n * 0.4, land: () => sound('paper') });
  }

  /** What happens around Scout while it flies: the window bangs, the paper falls. */
  private followScout() {
    const { group } = this.crew.scout;
    group.visible = !this.away;
    const { x, z } = group.position;
    if (this.flight && (z - WINDOW.z) * (this.scoutWas.z - WINDOW.z) < 0) {
      this.life.bang();
      sound('swoosh');
      this.puffs.spray({ at: [WINDOW.x, 1.6, WINDOW.z + 0.3], count: 9, color: ['#fff6e0', '#3ec6a4'], speed: 1.2, up: 1, size: 0.04, fall: 2, long: 0.8 });
    }
    if (this.flight === 'back' && z > 0.2 && this.scoutWas.z <= 0.2) this.drop();
    if (!this.flight && !this.away) group.position.copy(PLACES.scout.at);
    this.scoutWas.set(x, 0, z);
  }
  private scoutWas = PLACES.scout.at.clone();

  /** Whom a robot looks at: the trouble, whoever talks, your pointer, or something that caught its eye. */
  private lookFor(name: CrewName, state: StageState, time: number) {
    const goal = this.a;
    const { talking } = state;
    const other = talking && talking !== name && NAMES.includes(talking as CrewName) ? (talking as CrewName) : null;
    if (this.broken > 0 && this.broken < 3) this.machine.damage(goal);
    else if (other && !(other === 'scout' && this.away)) goal.copy(this.crew[other].head);
    else if (this.pointed < 5 || talking === name) goal.copy(this.pointer);
    else {
      const n = NAMES.indexOf(name);
      const what = Math.floor(time * 0.16 + n * 0.37) % 4;
      if (what === 0) goal.copy(TABLE).setX(Math.sin(time * 0.5 + n) * 2);
      else if (what === 1) goal.copy(this.crew[NAMES[(n + 1) % 3]].head);
      else if (what === 2) goal.copy(this.kit.director.camera.position);
      else goal.set(WINDOW.x, 2, WINDOW.z);
    }
    return this.looks[name].lerp(goal, 0.12);
  }

  update(dt: number, time: number, state: StageState) {
    if (!this.here) this.enter(state);
    this.won.grow(state.fame);
    const { still } = state;
    this.papers.still = still;
    this.since += dt;
    this.broken = state.machine?.broken ? this.broken + dt : 0;
    const { camera, pose } = this.kit.director;

    // Where the pointer points: at the table, the wall behind it, or the floor.
    const { pointer } = live;
    this.pointed = Math.abs(pointer.x - this.last.x) + Math.abs(pointer.y - this.last.y) > 0.002 ? 0 : this.pointed + dt;
    this.last.x = pointer.x;
    this.last.y = pointer.y;
    this.ray.setFromCamera(pointer, camera);
    this.touchRoom(this.b);
    // Robots look at a point in the air between them and you.
    const { origin, direction } = this.ray.ray;
    this.pointer.copy(direction).multiplyScalar(Math.min((0.4 - origin.z) / Math.min(-0.05, direction.z), 30)).add(origin);

    const base = this.level(0);
    const { glow } = this.kit;
    glow.power.value = base;
    this.glow.power.value = this.on ? Math.min(1, this.since < 1.6 ? this.since / 1.1 : 1) : base * 0.6;
    this.shine(dt, time, state, base);
    this.torchOn(dt, time, state, camera, pose?.far ?? 12);

    this.life.update(dt, time, this.level, Boolean(state.machine?.broken), { count: state.moods.ledger === 'busy', print: state.shot === 'press' || state.moods.quill === 'busy' && (state.stop === 'post' || state.stop === 'walt') }, still, state.shot === 'shelf');
    this.sky.tick(time);
    this.unfold(dt, FOLDED.has(state.shot), still);
    this.blobs.begin();
    NAMES.forEach((name, n) => {
      const robot = this.crew[name];
      if (this.on && !this.woke.has(name) && this.since > 0.34 + [1, 0, 2][n] * 0.09) { this.woke.add(name); robot.act('jump'); }
      const mood: Mood = this.woke.has(name) ? state.moods[name] : 'asleep';
      robot.update(dt, time, mood, mood === 'asleep' ? null : this.lookFor(name, state, time), state.talking === name ? live.voice : 0);
      const { x, y, z } = robot.group.position;
      const floor = z < -2.1 && z > WINDOW.z ? FLOOR + 0.03 : Math.abs(x) < 3.4 && Math.abs(z - TABLE.z) < 1.6 ? TABLE.y + 0.15 : 0.03;
      if (robot.group.visible && z > WINDOW.z) this.blobs.put(x, floor, z, name === 'scout' ? 0.85 : 1.05 - (y - FLOOR) * 0.4);
    });
    this.blobs.end();
    this.followScout();
    this.throwAway(dt, state);
    this.papers.update(dt);
    this.puffs.update(dt);
    this.machine.update(dt, time, state);
    this.bugs.update(dt, time, state);
    this.shelf.update(dt, time, state);
  }

  private unfold(dt: number, flat: boolean, still: boolean) {
    const { fold } = this;
    if (still || dt <= 0) Object.assign(fold, { at: flat ? 0 : 1, speed: 0 });
    else if (flat) { fold.speed = 0; fold.at = Math.max(0, fold.at - dt * 3.4); }
    else {
      // A spring: it jumps up a little too far and shakes itself straight.
      fold.speed += ((1 - fold.at) * 190 - fold.speed * 15) * Math.min(dt, 0.02);
      fold.at += fold.speed * Math.min(dt, 0.02);
    }
    const { group } = this.machine;
    group.visible = fold.at > 0.01;
    group.scale.y = Math.max(0.01, fold.at);
  }

  /** While Quill works, ideas that did not work fly into the basket. Some miss. */
  private throwAway(dt: number, state: StageState) {
    if (state.moods.quill !== 'busy' || !this.on || state.still) return;
    this.toss -= dt;
    if (this.toss > 0) return;
    this.toss = 1.1 + Math.random() * 1.6;
    const miss = Math.random() < 0.3;
    const from = this.a.copy(this.crew.quill.group.position).add(this.b.set(-0.3, 1.1, 0.15));
    this.papers.fly({ ball: true, from, to: new Vector3(BIN.x + (miss ? 0.42 : 0), BIN.y + (miss ? 0.1 : 0.42), BIN.z + (miss ? 0.3 : 0)), long: 0.7, high: 0.75, stays: miss });
  }

  /** The first thing in the room that the pointer meets. */
  private touchRoom(out: Vector3) {
    const { origin, direction } = this.ray.ray;
    let best = 60;
    const plane = (away: number, along: number) => { const t = away / along; return t > 0.2 ? t : 99; };
    const table = plane(TABLE.y + 0.25 - origin.y, direction.y);
    const [tx, tz] = [origin.x + direction.x * table, origin.z + direction.z * table];
    if (Math.abs(tx - TABLE.x) < 3.5 && Math.abs(tz - TABLE.z) < 1.9) best = table;
    best = Math.min(best, plane(0.05 - origin.y, direction.y), plane(-4.4 - origin.z, direction.z), plane(-6.8 - origin.x, direction.x));
    return out.copy(direction).multiplyScalar(best).add(origin);
  }

  private free = { warm: AT_HOME.warm.clone(), side: AT_HOME.side.clone(), warmth: AT_HOME.warmth, edge: AT_HOME.edge, tint: new Color(AT_HOME.tint) };
  private fogs = { day: new Color('#123f4c'), dark: new Color('#081a2c') };
  private shine(dt: number, time: number, state: StageState, base: number) {
    const { lights, scene } = this;
    const { alarmed } = this.life;
    const dim = 1 - 0.55 * alarmed;
    const dark = 1 - Math.min(1, base);
    lights.sky.intensity = MathUtils.lerp(0.78, 0.2, dark) * dim;
    lights.moon.intensity = MathUtils.lerp(0.85, 0.5, dark);
    scene.fog!.color.lerpColors(this.fogs.day, this.fogs.dark, dark);
    scene.environmentIntensity = MathUtils.lerp(0.3, 0.05, dark);
    if (this.on) {
      const { key } = lights;
      // The light opens like an eye over the table.
      const open = Math.min(1, this.since / 0.7);
      key.position.set(2.6, 8.2, 7.4);
      key.target.position.set(-0.7, 0.4, -1.1);
      key.color.set('#ffc890');
      key.decay = 2;
      key.angle = 0.1 + 0.58 * (1 - (1 - open) ** 2);
      key.penumbra = 0.75;
      key.intensity = 620 * base * dim;
    }
    const lit = state.power ? 0 : state.machine?.lit ?? 0;
    if (!state.power && this.since > 0.1) {
      lights.warm.position.set(TABLE.x - 1.4, 1.72, TABLE.z + 1.75);
      lights.side.position.set(TABLE.x + 1.6, 1.72, TABLE.z + 1.75);
      lights.warm.color.set('#ffb35c');
      lights.side.color.set('#ffb35c');
      lights.warm.intensity = MathUtils.damp(lights.warm.intensity, Math.min(lit, 3) * 1.5, 9, dt);
      lights.side.intensity = MathUtils.damp(lights.side.intensity, Math.max(0, lit - 2) * 1.5, 9, dt);
      return;
    }
    const rig = RIGS[state.shot] ?? AT_HOME;
    // They glide while the camera flies. After a power cut they jump, because nobody can see them move.
    const glide = this.since < 0.3 ? 1 : 1 - Math.exp(-6 * dt);
    this.free.warm.lerp(rig.warm, glide);
    this.free.side.lerp(rig.side, glide);
    this.free.warmth += (rig.warmth - this.free.warmth) * glide;
    this.free.edge += (rig.edge - this.free.edge) * glide;
    this.free.tint.lerp(this.paint.set(rig.tint), glide);
    lights.warm.position.copy(this.free.warm);
    lights.warm.color.set('#ffa552');
    lights.warm.intensity = this.free.warmth * this.level(6) * dim;
    lights.side.position.copy(this.free.side);
    lights.side.color.copy(this.free.tint);
    lights.side.intensity = this.free.edge * this.level(7);
    if (alarmed > 0.01) {
      lights.side.position.lerp(this.life.wash, alarmed);
      lights.side.color.lerp(this.paint.set('#ff2a18'), alarmed);
      lights.side.intensity = MathUtils.lerp(lights.side.intensity, 75 * (state.still ? 0.7 : 0.75 + 0.25 * Math.sin(time * 5.2)), alarmed);
    }
  }

  private torchOn(dt: number, time: number, state: StageState, camera: typeof this.kit.director.camera, far: number) {
    const on = !this.on && this.since > 0.5;
    if (this.pointed > 6) {
      // Nobody points: the torch looks along the table by itself, slowly.
      const slow = state.still ? 0 : time * 0.35;
      this.b.set(TABLE.x + Math.sin(slow) * 2.3, TABLE.y + 0.3, TABLE.z + Math.sin(slow * 1.7) * 0.6);
    }
    this.torch.update(dt, time, on, camera, far, this.b, this.lights.key, state.still);
    if (!this.on && !on) this.lights.key.intensity = 620 * this.level(0);
  }
}
