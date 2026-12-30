import { Group, Raycaster, Vector3, type Object3D } from 'three';

import type { FamilyId, Stop, TraceBatch } from '@/game/types';
import { sound } from '@/ui/sound';

import { Blobs } from './blobs';
import { live } from './live';
import { BadCount } from './machine/bad-count';
import { Case } from './machine/case';
import { BOARD, Chassis } from './machine/chassis';
import type { Bench, Family } from './machine/family';
import { LastOne } from './machine/last-one';
import { haloPaint, makePaints } from './machine/paint';
import { bulb } from './machine/parts';
import { Player } from './machine/player';
import { clamp, Lights, mix, pop, Show } from './machine/tools';
import { Twice } from './machine/twice';
import { Words } from './machine/words';
import { WrongDay } from './machine/wrong-day';
import type { Kit } from './place';
import { Puffs } from './puffs';
import { happen, hear, type MachineState, type StageState } from './stage';

const SETS: Record<FamilyId, new (bench: Bench) => Family> = { twice: Twice, 'last-one': LastOne, 'wrong-day': WrongDay, 'bad-count': BadCount, case: Case };

/** The client's app as a toy on a table: what really happens in the locked box, you see here. */
export class Machine {
  /** Its middle is the middle of the table top. The table is 6 wide (x) and 3 deep (z). */
  readonly group = new Group();
  /** Things a pointer can touch. */
  readonly touch: Object3D[];
  private bench: Bench;
  private chassis: Chassis;
  private player = new Player();
  private sets = new Map<FamilyId, Family>();
  private family: Family | null = null;
  /** How long nothing moved. */
  private quiet = 0;
  private broken = false;
  private crashed = false;
  private power = 1;
  private ray = new Raycaster();
  private looks = 0;
  private hovered: string | null = null;
  private levers: Record<string, boolean> | null = null;
  private runs: MachineState['runs'] | null = null;

  constructor(private kit: Kit) {
    const paints = makePaints(kit);
    const show = new Show();
    this.bench = {
      kit, paints, show, words: new Words(),
      puffs: new Puffs(140), blobs: new Blobs(60, 0.42),
      lights: new Lights(bulb(0.055), paints.toy, haloPaint()),
    };
    this.chassis = new Chassis(this.bench, (kind, id) => happen('touch', { kind, id }), () => happen('again', null));
    this.touch = this.chassis.touch;
    const { floor } = this.chassis;
    floor.add(this.bench.words.mesh, this.bench.puffs.mesh, this.bench.blobs.mesh, this.bench.lights.bulbs, this.bench.lights.halos);
    this.group.add(this.chassis.group);
    hear('trace', (batch) => this.hear(batch));
    hear('reset', () => this.reset());
    hear('again', () => this.again());
  }

  /** Where the harm shows: the till, the table, the door. In the world. */
  damage(out: Vector3) { return this.place(this.family?.damage ?? MIDDLE, out); }
  /** A station by its name, in the world. */
  station(name: Stop, out: Vector3) { return this.place(this.family?.spots[name] ?? MIDDLE, out); }
  /** The newest thing that happened, in the world. A camera can follow it on a small screen. */
  hot(out: Vector3) { return this.place(this.family?.hot ?? MIDDLE, out); }
  /** True while the past is shown slowly. */
  get past() { return this.player.again; }
  private place(spot: Vector3, out: Vector3) { this.group.updateWorldMatrix(true, false); return out.set(spot.x, spot.y + BOARD, spot.z).applyMatrix4(this.group.matrixWorld); }

  private hear(batch: TraceBatch) {
    const was = this.player.again;
    const cut = this.player.hear(batch, this.bench.show.time);
    // A new press ends the film of the past.
    if (was && !this.player.again) { this.wipe(); this.family?.lay(this.player.table, true); }
    if (cut > 0) this.family?.spill(cut);
    this.quiet = 0;
  }

  private again() {
    const film = this.player.rewind(this.bench.show.time);
    if (!film || !this.family) return;
    this.wipe();
    this.family.lay(film.table, true);
    sound('whirr');
  }
  private wipe() { this.bench.show.clear(); this.family?.clear(); this.family?.crash(false); this.crashed = false; }

  private reset() {
    this.player.reset();
    const { family } = this;
    this.broken = this.crashed = false;
    if (!family) return;
    family.crash(false);
    family.alarm(false);
    const things = family.loose();
    if (!things.length || this.bench.show.still) { family.clear(); family.lay(null, true); return; }
    sound('swoosh');
    const gone = new Set<unknown>();
    this.chassis.sweep((x) => {
      for (const thing of things) if (thing.at.x < x && !gone.has(thing)) {
        gone.add(thing);
        const { x: a, y: b, z: c } = thing.at;
        this.bench.show.run(thing, 0.3, (t) => { thing.at.set(a + t * 1.1, b + Math.sin(t * 3) * 0.4, c); thing.turn.z = -t * 6; thing.size = 1 - t * t; });
      }
    }, () => { family.clear(); family.lay(null, true); });
  }

  /** Takes the old app off the table and builds up the new one, piece by piece. */
  private change(id: FamilyId) {
    const { show, puffs } = this.bench;
    const old = this.family;
    if (old?.id === id) return;
    this.player.reset();
    show.clear();
    let next = this.sets.get(id);
    if (!next) {
      next = new SETS[id](this.bench);
      this.sets.set(id, next);
      this.chassis.floor.add(next.group);
      for (const { part, id: key } of next.touch) part.userData.touch = () => happen('touch', { kind: 'button', id: key });
    }
    const set = next;
    old?.clear();
    for (const one of old?.touch ?? []) this.touch.splice(this.touch.indexOf(one.part), 1);
    this.touch.push(...set.touch.map(({ part }) => part));
    this.family = set;
    set.alarm(false);
    set.clear();
    set.lay(null, true);
    this.chassis.fit(set);
    this.levers = null;
    const early = old ? 0.26 : 0;
    if (old) {
      if (show.still) old.group.visible = false;
      else show.run(old, 0.24, (t) => { old.pieces.forEach((piece, i) => { const p = clamp(t * 1.7 - (i / old.pieces.length) * 0.7); piece.scale.setScalar(Math.max(0.001, 1 - p * p)); piece.position.y = -0.5 * p * p; }); }, () => { old.group.visible = false; old.pieces.forEach((piece) => { piece.scale.setScalar(1); piece.position.y = 0; }); });
    }
    set.group.visible = true;
    if (show.still) return;
    set.pieces.forEach((piece, i) => {
      piece.scale.setScalar(0.001);
      show.run(piece, 0.36, (t) => { const s = Math.max(0.001, pop(t)); piece.scale.set(2 - s > 0.6 ? s : 0.6, s, s); piece.position.y = (1 - t) * 0.5 * Math.sin(t * Math.PI); }, () => {
        piece.scale.setScalar(1);
        piece.position.y = 0;
        const { x, z } = piece.userData.home as { x: number; z: number };
        if (old) puffs.spray({ at: [x, 0.03, z], count: 5, color: '#dfe9e2', speed: 0.9, up: 0.35, size: 0.035, grow: 1.2, fall: 0.6, long: 0.5, spread: 0.3 });
        this.chassis.bump(0.5);
      }, early + (i / set.pieces.length) * 0.32);
    });
  }

  private follow(state: StageState) {
    const { machine } = state;
    this.bench.show.still = state.still;
    if (!machine) { if (!this.family) this.change('twice'); return; }
    this.change(machine.family);
    if (machine.runs !== this.runs) { this.chassis.paint(machine.runs === 'after', this.runs === null && machine.runs === 'before'); this.runs = machine.runs; }
    if (machine.levers !== this.levers) { this.levers = machine.levers; this.chassis.levers(machine.levers); this.family!.rough(machine.levers); }
    if (machine.broken === this.broken) return;
    this.broken = machine.broken;
    this.family!.alarm(this.broken);
    if (this.broken) this.chassis.bump(3);
    // The alarm is on but nothing on the table explains it: the app itself has stopped.
    this.crashed = this.broken && !this.family!.harm(this.player.table);
    this.family!.crash(this.crashed);
    if (this.crashed) this.smoke();
  }
  private smoke() {
    const { hot } = this.family!;
    const { puffs, show } = this.bench;
    sound('fall', 2);
    puffs.spray({ at: [hot.x, hot.y, hot.z], count: 14, color: ['#ffd97a', '#ff9f43', '#fff6e0'], speed: 1.6, up: 1.8, size: 0.028, long: 0.5 });
    for (let i = 0; i < 9; i++) show.after(i * 0.16, () => puffs.spray({ at: [hot.x, hot.y, hot.z], count: 3, color: ['#5d6d74', '#3d4c53', '#82929a'], speed: 0.22, up: 0.9, size: 0.085, grow: 1.6, fall: -0.4, long: 1.5, spread: 0.12 }));
  }

  /** Buttons and levers grow a little under the pointer. */
  private point() {
    if (this.looks++ % 4) return;
    this.ray.setFromCamera(live.pointer, this.kit.director.camera);
    const hit = this.ray.intersectObjects(this.touch, false)[0]?.object;
    const key = !hit ? null : (hit.userData.key as string | undefined) ?? 'again';
    if (key === this.hovered) return;
    this.hovered = key;
    this.chassis.over(key);
  }

  update(dt: number, time: number, state: StageState) {
    const { bench, chassis, player } = this;
    const { show, paints } = bench;
    this.follow(state);
    const family = this.family!;
    show.update(dt);
    player.next(show.time, ({ event, table, long }) => {
      this.quiet = 0;
      if (table) family.note?.(table);
      if (!event) return;
      if (event.name === 'press' && event.id) { chassis.dip(event.id); if (player.again) sound('press'); }
      if (event.name === 'lever' && event.id && event.on) chassis.pull(event.id);
      family.play(event, long);
    });
    if (show.busy || player.waiting) this.quiet = 0; else this.quiet += dt;
    // The show is over. If something got lost on the way, the table is put right.
    if (this.quiet > 0.35 && !player.again && !this.crashed) family.lay(player.table, false);

    const lit = state.machine?.lit ?? null;
    const current = this.crashed ? 0.12 : lit !== null ? 0.1 + lit * 0.18 : state.power ? 1 : 0;
    this.power = mix(this.power, current, 1 - Math.exp(-(current < this.power ? 16 : 5) * dt));
    paints.power.value = this.power;
    this.group.updateWorldMatrix(true, false);
    paints.floor.value = this.group.matrixWorld.elements[13] + BOARD;

    chassis.turning = mix(chassis.turning, player.again ? 1 : 0, 1 - Math.exp(-6 * dt));
    bench.blobs.begin();
    bench.lights.begin();
    family.update(dt, time);
    bench.blobs.end();
    this.point();
    chassis.update(dt, time, lit, this.broken && !player.again);
    bench.lights.end();
    bench.words.draw();
    bench.puffs.update(dt);
  }
}
const MIDDLE = new Vector3(0, 0.3, 0);
