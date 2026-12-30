import { Group, Mesh, BoxGeometry, Vector3 } from 'three';

import type { FamilyId } from '@/game/types';
import { sound } from '@/ui/sound';

import { Blobs } from './blobs';
import { bugPaint, clamp, hump, inCubic, makeNapkin, mix, outBack, outCubic, puppet, smooth, span, TONES, type Napkin, type Puppet, type Rig } from './bugs';
import { isBug, makeBug } from './grown';
import { Jar, JAR_SCALE, LID_AT } from './jar';
import { live } from './live';
import { spot } from './pins';
import type { Kit } from './place';
import { Puffs } from './puffs';
import { happen, type BugState, type StageState } from './stage';

export { JarShelf } from './jar';

/** The spots a bug can be at. The place it lives in knows them. */
export interface BugSpots {
  /** Under the machine's table. */
  hide?: (out: Vector3) => Vector3;
  /** Where the harm shows. */
  damage?: (out: Vector3) => Vector3;
  /** On top of Quill's head. */
  quill?: (out: Vector3) => Vector3;
  /** Where the jar stands when it is opened: the client's table, or the studio table. */
  open: (out: Vector3) => Vector3;
  /** How big a bug is here. 1 in the studio, about 0.25 in the street. */
  size: number;
  /** The table it runs around on: the middle of its top, and how wide and deep it is. */
  table?: Table;
}
interface Table { x: number; y: number; z: number; wide: number; deep: number }
/** The studio's big table. */
const TABLE: Table = { x: 0, y: 1, z: 0.8, wide: 6.9, deep: 3.44 };

const { sin, cos, abs, min, max, hypot, atan2, random, sign, exp, PI } = Math;
const TAU = PI * 2;
const between = (low: number, high: number) => low + random() * (high - low);
/** The short way around from one direction to another. */
const turnTo = (from: number, to: number) => { const d = (((to - from) % TAU) + TAU) % TAU; return d > PI ? d - TAU : d; };

interface Spring { x: number; v: number }
const pull = (s: Spring, to: number, stiff: number, damp: number, dt: number) => { s.v += ((to - s.x) * stiff - s.v * damp) * dt; s.x += s.v * dt; return s.x; };

/** What a hidden bug does on the table, or on Quill. One after the other, always something new. */
type Move = 'burst' | 'stare' | 'run' | 'tongue' | 'moon' | 'roll' | 'giggle' | 'dive' | 'peek' | 'climb' | 'dodge' | 'tired' | 'poked'
  | 'leap' | 'sit' | 'drum' | 'tug' | 'doze' | 'duck';
const LONG: Record<Move, number> = {
  burst: 0.5, stare: 0.55, run: 9, tongue: 1.15, moon: 1.5, roll: 1.35, giggle: 0.95, dive: 0.62, peek: 1.9, climb: 0.42, dodge: 0.42, tired: 2.3, poked: 0.7,
  leap: 0.62, sit: 1.5, drum: 1.9, tug: 1.7, doze: 2.7, duck: 1.9,
};
/** How each family runs. wrong-day jumps like a second hand, last-one leans far forward. */
const GAIT: Record<FamilyId, { speed: number; hop: number; lean: number; beat: number }> = {
  twice: { speed: 2.9, hop: 0.06, lean: 0.1, beat: 26 }, 'last-one': { speed: 3.3, hop: 0.04, lean: 0.24, beat: 30 }, 'wrong-day': { speed: 2.7, hop: 0.2, lean: 0.06, beat: 13 }, 'bad-count': { speed: 2.5, hop: 0.12, lean: 0.02, beat: 19 }, case: { speed: 2.9, hop: 0.1, lean: 0.08, beat: 22 },
};

/** The show that is on the screen now. It answers when the page asks where the bug is. */
let playing = 0, shows = 0;

/** Plays the bug: hiding, climbing out, sitting on Quill, the jar, the escape. Follows `state.bug`. */
export class BugShow {
  private readonly id = ++shows;
  readonly group = new Group();
  private paint = bugPaint();
  private puffs = new Puffs(70);
  private blobs = new Blobs(4, 0.55);
  /** Holds whoever walks around: the napkin or the bug. */
  private stand = new Group();
  private touch = new Mesh(new BoxGeometry(1, 1, 1));
  private napkin: Napkin | null = null;
  private bug: Rig | null = null;
  private bugId = '';
  private jar: Jar | null = null;
  private mood: Puppet = puppet();

  private what: BugState | null = null;
  private family: FamilyId = 'twice';
  private cause: string | null = null;
  /** Seconds in this state, and one picture before. */
  private t = 0;
  private was = 0;
  /** Time it needs to get to the place where the show begins. */
  private lead = 0;
  /** The jar drops over it here, instead of being opened. */
  private quick = false;
  private still = false;

  private p = new Vector3();
  private old = new Vector3();
  private start = new Vector3();
  private a = new Vector3();
  private b = new Vector3();
  private yaw = 0;
  private lagS: Spring = { x: 0, v: 0 };
  private swingS: Spring = { x: 0, v: 0 };
  private squashS: Spring = { x: 0, v: 0 };

  private move: Move = 'stare';
  private m = 0;
  private then: Move | null = null;
  /** The first picture of a move. */
  private fresh = false;
  /** How high it is above the floor right now. */
  private hopped = 0;
  private bag: Move[] = [];
  /** Its place on the way around the table, where it wants to go, and how fast it is. */
  private lap = 0;
  private lapTo = 0;
  private pace = 0;
  private dodges = 0;
  private rest = 0;
  /** The next surprise: a giggle, a thump, an act. */
  private next = 5;
  private kick = { t: 9, k: 0, side: 1 };
  private act = 9;
  private bang = 9;
  private pointer = { x: 0, y: 0, idle: 9, near: 9, at: new Vector3() };
  private seen = false;
  private head = new Vector3();

  private table: Table;
  /** Half the way from left to right, and from front to back, of the path along the edge. */
  private ax: number;
  private az: number;

  constructor(private kit: Kit, private spots: BugSpots) {
    this.table = spots.table ?? TABLE;
    this.ax = this.table.wide / 2 - 0.3; this.az = this.table.deep / 2 - 0.3;
    this.touch.visible = false;
    this.touch.userData.touch = () => this.poke();
    this.group.add(this.stand, this.puffs.mesh, this.blobs.mesh, this.touch);
    this.puffs.mesh.raycast = this.blobs.mesh.raycast = () => {};
  }

  // -------------------------------------------------------------- who is there
  private cloth() {
    if (this.napkin?.family !== this.family) { this.napkin?.group.removeFromParent(); this.napkin = makeNapkin(this.family, this.paint); this.napkin.mesh.castShadow = this.kit.quality.shadows; }
    return this.napkin!;
  }
  /** The real one. Null as long as nobody may know. */
  private real() {
    const id = `${this.family}/${this.cause}`;
    if (!this.cause || !isBug(id)) return null;
    if (this.bugId !== id) { this.bug?.group.removeFromParent(); this.bug = makeBug(id, this.paint); this.bug.mesh.castShadow = this.kit.quality.shadows; this.bugId = id; }
    return this.bug;
  }
  private glass() {
    if (!this.jar || this.jar.group.userData.family !== this.family) {
      this.jar?.group.removeFromParent();
      this.jar = new Jar(this.family, this.paint, this.kit.quality.shadows);
      this.jar.group.userData.family = this.family;
      this.group.add(this.jar.group);
    }
    return this.jar;
  }
  private put(rig: Rig, parent: Group, size: number, x = 0, y = 0, z = 0) {
    if (rig.group.parent !== parent) parent.add(rig.group);
    rig.group.visible = true;
    rig.group.scale.setScalar(max(0.0001, size)); rig.group.position.set(x, y, z); rig.group.rotation.set(0, 0, 0);
  }

  // -------------------------------------------------------------- the clock
  /** True in the one picture in which this moment goes by. */
  private at(moment: number) { return this.was - this.lead < moment && this.t - this.lead >= moment; }

  update(dt: number, time: number, state: StageState) {
    void time;
    const { bug } = state, what = bug?.state ?? 'none';
    if (playing !== this.id) { playing = this.id; spot('bug', () => (this.seen ? this.head : null)); }
    this.still = state.still;
    if (bug) { this.cause = bug.cause; if (bug.family !== this.family) { this.family = bug.family; if (this.what !== null) this.what = 'none'; } }
    if (what !== this.what) this.enter(what);
    this.was = this.t; this.t += dt; this.m += dt; this.kick.t += dt; this.act += dt; this.bang += dt; this.rest -= dt; this.next -= dt;
    this.mood.time += this.still ? 0 : dt;
    this.watch(dt);
    this.blobs.begin();
    this.stand.visible = false; this.seen = false;
    if (this.napkin) this.napkin.group.visible = false;
    if (this.bug) this.bug.group.visible = false;
    if (this.jar) this.jar.group.visible = what === 'boxed' || what === 'caught' || what === 'loose';
    // For people who want quiet, things only fade in.
    this.paint.fade.value = this.still ? span(this.t, 0, 0.25) : 1;
    if (what !== 'hidden') this.light(1, 1, 1, dt, 8);
    if (what === 'hidden') this.hidden(dt);
    if (what === 'out') this.out(dt);
    if (what === 'quill') this.onQuill(dt);
    if (what === 'shown') this.shown(dt);
    if (what === 'boxed') this.boxed(dt);
    if (what === 'caught') this.caught(dt);
    if (what === 'loose') this.loose(dt);
    this.touch.layers.mask = this.seen ? 1 : 0;
    this.blobs.end();
    this.puffs.update(dt);
  }

  private enter(what: BugState) {
    const from = this.what, first = from === null, { spots } = this;
    this.what = what;
    // A bug that got away wore the lid as a hat. The next show needs it back on the jar.
    if (this.jar && this.jar.lid.parent !== this.jar.turn) this.jar.turn.add(this.jar.lid);
    // The page was opened in the middle: everything has already happened.
    this.t = this.was = first ? 99 : 0;
    this.lead = 0; this.quick = false; this.then = null; this.bag = []; this.dodges = 0;
    this.kick.t = this.act = this.bang = 9; this.next = first ? between(2, 4) : between(6, 9);
    const roaming = from === 'out' || from === 'quill' || from === 'shown' || from === 'hidden';
    this.start.copy(this.p);
    if (what === 'hidden') { if (!roaming || first) this.t = this.was = 99; this.next = between(1.5, 3); }
    // A parcel that stands there when we come in was wrapped long ago.
    if (what === 'boxed' && !roaming) this.t = this.was = 99;
    if (what === 'out') {
      if (from === 'quill') this.lap = this.nearest(this.p, false);
      else { (spots.damage ?? spots.open)(this.p); this.lap = this.nearest(this.p, true); }
      if (first) { this.lane(this.lap, this.p); this.go('stare'); this.m = 0.4; } else this.go(from === 'quill' ? 'climb' : 'burst');
      this.yaw = this.toCamera();
    }
    if (what === 'quill') { if (first || !roaming) { (spots.quill ?? spots.open)(this.p); this.go('sit'); } else { this.go('leap'); sound('pop'); } }
    if (what === 'shown' || what === 'boxed' || what === 'caught' || what === 'loose') {
      const goal = spots.open(this.a);
      if (!first && !roaming && what === 'shown') { (spots.damage ?? spots.open)(this.start); }
      const far = this.start.distanceTo(goal) / spots.size;
      const jumps = !first && (roaming || what === 'shown') && far > 0.3 && from !== 'boxed';
      this.lead = jumps ? clamp(far / 8, 0.28, 0.6) : 0;
      this.quick = what === 'caught' && roaming;
      if (!jumps) this.p.copy(goal);
      this.yaw = this.toCamera();
      this.jar?.home();
    }
    this.old.copy(this.p);
  }

  private go(move: Move) {
    this.move = move; this.m = 0; this.fresh = true;
    this.start.copy(this.p).setY(this.p.y - this.hopped);
    const loud = 1 / (1 + this.dodges * 0.2);
    if (move === 'giggle' || move === 'tongue' || move === 'moon') sound('giggle', move === 'giggle' ? 1 : 0.7);
    if (move === 'dodge' || move === 'poked') sound('pop', loud);
  }

  // -------------------------------------------------------------- the player
  private watch(dt: number) {
    const { camera } = this.kit.director, { pointer } = live, now = this.pointer;
    now.idle = pointer.x === now.x && pointer.y === now.y ? now.idle + dt : 0;
    now.x = pointer.x; now.y = pointer.y;
    // The point on the pointer's line of sight that is closest to the bug.
    this.a.set(pointer.x, pointer.y, 0.5).unproject(camera).sub(camera.position).normalize();
    this.b.copy(this.p); this.b.y += 0.3 * this.spots.size;
    const far = max(0.1, this.b.sub(camera.position).dot(this.a));
    now.at.copy(this.a).multiplyScalar(far).add(camera.position);
    this.b.copy(this.p); this.b.y += 0.3 * this.spots.size;
    now.near = now.at.distanceTo(this.b) / this.spots.size;
    // It looks at something between itself and you, or its eyes would only slide to the side.
    now.at.lerp(camera.position, 0.35);
  }
  private get watching() { return !this.still && this.pointer.idle < 2.5; }
  private toCamera() { const { position } = this.kit.director.camera; return atan2(position.x - this.p.x, position.z - this.p.z); }
  /** Turns the eyes to a spot in the world, seen from a body that faces `yaw`. */
  private eyes(to: Vector3, high: number) {
    const [x, y, z] = [to.x - this.p.x, to.y - this.p.y - high * this.spots.size, to.z - this.p.z];
    this.mood.yaw = clamp(turnTo(this.yaw, atan2(x, z)), -0.95, 0.95); this.mood.pitch = clamp(-atan2(y, hypot(x, z)), -0.6, 0.5);
  }

  private poke() {
    happen('touch', { kind: 'bug', id: this.family });
    if (this.still) return;
    if (this.what === 'out') { if (this.move !== 'dive' && this.move !== 'peek') { this.go('poked'); this.dust(6); } }
    else if (this.what === 'quill') this.go('duck');
    else if (this.what === 'hidden') { this.next = 0; }
    else if (this.what === 'shown') { if (this.act > 2.4) { this.act = 0; sound('pop'); } }
    else { this.shake(1); sound('jar'); if (this.what === 'caught') this.act = -0.5; if (this.what === 'loose' && this.t > 7) this.next = min(this.next, 0.3); }
  }
  private shake(k: number) { this.kick.t = 0; this.kick.k = k; this.kick.side = random() < 0.5 ? -1 : 1; }
  private dust(count: number, y = 0, color: string | string[] = ['#ffe9c4', '#d9b98c', '#fff6e0'], up = 0.6) {
    const { x, z } = this.p, { size } = this.spots;
    this.puffs.spray({ at: [x, this.p.y + (y + 0.03) * size, z], count, color, speed: 1.3 * size, up: up * size, size: 0.05 * size, grow: 1.6, fall: 0.9 * size, long: 0.55, spread: 0.25 * size });
  }
  private light(shade: number, rim: number, shine: number, dt: number, fast: number) {
    const k = 1 - exp(-fast * dt), { paint } = this;
    paint.shade.value = mix(paint.shade.value, shade, k); paint.rim.value = mix(paint.rim.value, rim, k); paint.shine.value = mix(paint.shine.value, shine, k);
  }

  // -------------------------------------------------------------- the way around the table
  /** A spot on the edge of the table: 0 is the front left corner, then to the right and around. */
  private lane(s: number, out: Vector3) {
    const { ax, az } = this, { x, y, z } = this.table, round = 4 * (ax + az);
    s = ((s % round) + round) % round;
    if (s < 2 * ax) return out.set(x - ax + s, y, z + az);
    s -= 2 * ax;
    if (s < 2 * az) return out.set(x + ax, y, z + az - s);
    s -= 2 * az;
    if (s < 2 * ax) return out.set(x + ax - s, y, z - az);
    return out.set(x - ax, y, z - az + s - 2 * ax);
  }
  private nearest(from: Vector3, front: boolean) {
    const { ax, az } = this, { x } = this.table;
    if (front) return clamp(from.x - x + ax, 0.2, 2 * ax - 0.2);
    let [best, far] = [0, 99];
    for (let s = 0; s < 4 * (ax + az); s += 0.2) { const d = this.lane(s, this.b).distanceToSquared(from); if (d < far) { far = d; best = s; } }
    return best;
  }
  /** Which way is off the table from here. */
  private outwards(out: Vector3) {
    const { ax, az } = this, { x, z } = this.table;
    const [dx, dz] = [(this.p.x - x) / ax, (this.p.z - z) / az];
    return abs(dx) > abs(dz) ? out.set(sign(dx), 0, 0) : out.set(0, 0, sign(dz));
  }

  /** Draws the napkin with everything that swings behind it. */
  private wear(dt: number, size = 1, tilt = 0, spin = 0) {
    const napkin = this.cloth(), { mood, stand, p, old } = this, step = max(dt, 0.001), { size: big } = this.spots;
    const [vx, vy, vz] = [(p.x - old.x) / step / big, (p.y - old.y) / step / big, (p.z - old.z) / step / big];
    old.copy(p);
    const ahead = vx * sin(this.yaw) + vz * cos(this.yaw), aside = vx * cos(this.yaw) - vz * sin(this.yaw);
    mood.lag = clamp(pull(this.lagS, clamp(ahead * 0.17, -0.5, 0.6), 150, 9, dt), -0.8, 0.8);
    mood.swing = clamp(pull(this.swingS, clamp(aside * 0.2, -0.6, 0.6), 150, 8, dt), -0.8, 0.8);
    mood.squash = clamp(pull(this.squashS, clamp(-abs(vy) * 0.05, -0.3, 0), 260, 14, dt), -0.4, 0.5);
    napkin.empty(false);
    napkin.pose(mood);
    this.put(napkin, stand, size);
    napkin.group.rotation.set(tilt, spin, 0);
    stand.visible = true; stand.position.copy(p); stand.rotation.y = this.yaw; stand.scale.setScalar(big);
    this.seen = true;
    this.head.copy(p); this.head.y += (napkin.high + 0.18) * big;
    this.touch.position.copy(p); this.touch.position.y += napkin.high * 0.5 * big; this.touch.scale.setScalar(big).multiply(this.a.set(0.95, napkin.high + 0.35, 0.8)); this.touch.rotation.y = this.yaw;
  }
  /** Moves every number of the mood towards what this moment wants. */
  private feel(want: Partial<Puppet>, dt: number, fast = 14) {
    const k = 1 - exp(-fast * dt), { mood } = this;
    const go = (name: 'run' | 'sit' | 'tongue' | 'ears' | 'drum' | 'grip' | 'laugh' | 'open' | 'pupil' | 'dizzy', rest: number) => { mood[name] += ((want[name] ?? rest) - mood[name]) * k; };
    go('run', 0); go('sit', 0); go('tongue', 0); go('ears', 0); go('drum', 0); go('grip', 0); go('laugh', 0); go('open', 1); go('pupil', 1); go('dizzy', 0);
  }
  private face(to: number, dt: number, fast = 12) { this.yaw += turnTo(this.yaw, to) * (1 - exp(-fast * dt)); }

  // -------------------------------------------------------------- hidden: something is under the table
  private hidden(dt: number) {
    const { spots, mood, p } = this, { size } = spots, home = (spots.hide ?? spots.open)(this.b);
    const tall = this.cloth().high;
    if (this.t < 0.85) {
      // Over the edge, down, and into the dark.
      const t = this.t, away = this.outwards(this.a).multiplyScalar(0.62 * size);
      const [u, fall, slip] = [span(t, 0.08, 0.36), inCubic(span(t, 0.3, 0.6)), smooth(span(t, 0.55, 0.85))];
      p.copy(this.start).addScaledVector(away, u); p.y += 0.4 * size * sin(PI * u); p.y = mix(p.y, home.y, fall);
      p.lerp(home, slip);
      if (this.at(0.6)) { this.dust(8); sound('thump', 0.5); }
      this.light(mix(1, 0.1, slip), 1 - slip, 1 + slip, dt, 20);
      this.feel({ run: 1, open: 1.3 }, dt); mood.stride += dt * 26;
      this.face(atan2(away.x, away.z), dt);
      this.wear(dt);
      return;
    }
    // Every few seconds it cannot keep it in: it peeks out with its napkin and laughs.
    if (this.next < -2.2) this.next = between(6, 10);
    const t = -this.next, out = this.still ? 0.35 : smooth(span(t, 0, 0.3)) * (1 - smooth(span(t, 1.75, 1.98)));
    if (!this.still && this.next < 0 && this.next + dt >= 0) sound('giggle');
    p.copy(home);
    this.yaw = this.toCamera();
    p.x += sin(this.yaw) * 0.72 * out * size; p.z += cos(this.yaw) * 0.72 * out * size;
    // A twitch in between, so the dark is never empty.
    const twitch = this.still ? 0 : hump(mood.time % 3.7, 3.1, 3.3) + hump(mood.time % 3.7, 3.35, 3.5);
    p.x += twitch * 0.05 * size;
    const laugh = t > 0.35 && t < 1.7 ? 1 : 0;
    this.feel({ laugh, open: 1 + 0.2 * twitch, run: t > 1.7 && t < 2 ? 1 : 0 }, dt);
    mood.stride += dt * 26;
    if (this.watching) this.eyes(this.pointer.at, 0.35);
    else { mood.yaw = 0.7 * sin(mood.time * 0.9) * (1 - out); mood.pitch = -0.2; }
    this.light(mix(0.06, 1, out), out, mix(3.6, 1, out), dt, 14);
    this.wear(dt);
    // The table is low. Tall ones have to bend.
    if (tall > 0.7) this.stand.scale.y = size * 0.62;
    this.blobs.put(p.x, home.y + 0.01, p.z, 0.9 * size * out, 0.7 * size * out, this.yaw);
  }

  // -------------------------------------------------------------- out: it runs around on the table
  /** What comes next. After every joke it runs somewhere else. */
  private choose() {
    if (this.then) { const next = this.then; this.then = null; this.go(next); return; }
    if (this.move !== 'run' && this.move !== 'dodge' && this.move !== 'climb') { this.runTo(); return; }
    if (!this.bag.length) this.bag = (['tongue', 'giggle', 'moon', 'roll', 'dive', 'stare'] as Move[]).sort(() => random() - 0.5);
    const next = this.bag.pop()!;
    if (next === 'dive') {
      // It hides behind the far edge, where the table covers it.
      const { ax, az } = this;
      this.runTo(2 * ax + 2 * az + between(0.5, 2 * ax - 0.5)); this.then = 'dive';
    } else this.go(next);
  }
  private runTo(s?: number) {
    const { ax, az } = this, round = 4 * (ax + az);
    // Mostly it stays in front, where you can see it.
    let to = s ?? (random() < 0.72 ? between(0.25, 2 * ax - 0.25) : between(0, round));
    let way = ((to - this.lap) % round + round) % round;
    if (way > round / 2) way -= round;
    if (s === undefined && abs(way) < 1.2) way = (way < 0 ? -1 : 1) * between(1.4, 2.6);
    if (abs(way) > 5.5 && s === undefined) way = sign(way) * 5.5;
    to = this.lap + way;
    this.lapTo = to; this.pace = 0;
    this.go('run');
  }

  private out(dt: number): void {
    const { p, mood, table, family } = this, { size } = this.spots, m = this.m, gait = GAIT[family], first = this.fresh;
    this.fresh = false;
    if (this.still) {
      this.lane(this.lap, p); this.yaw = this.toCamera(); this.eyes(this.kit.director.camera.position, 0.35);
      this.feel({}, 1); this.wear(dt); this.blobs.put(p.x, table.y, p.z, 0.95 * size, 0.7 * size, this.yaw);
      return;
    }
    let [grow, tilt, spin, hop, floor] = [1, 0, 0, 0, table.y];
    const camera = this.toCamera(), move = this.move;
    const free = move === 'run' || move === 'stare' || move === 'tongue' || move === 'giggle' || move === 'moon';
    // Too close! But it gets tired, so you always win in the end.
    if (free && this.pointer.near < 0.7 && this.pointer.idle < 0.12 && this.rest < 0) {
      this.dodges++; this.rest = 0.75;
      if (this.dodges > 3) { this.dodges = 0; this.go('tired'); this.rest = 3.4; } else {
        const right = this.pointer.at.x > p.x ? 1 : -1, front = this.p.z > table.z ? 1 : -1;
        this.lapTo = this.lap - right * front * between(0.9, 1.4); this.then = random() < 0.5 ? 'tongue' : 'giggle';
        this.go('dodge'); this.dust(5);
      }
      return this.out(0);
    }
    if (m >= LONG[move]) { this.choose(); return this.out(0); }
    switch (move) {
      case 'burst': {
        // It shakes first, then it is there, and it is bigger than it should be for a moment.
        const up = outBack(span(m, 0.1, 0.36));
        if (m >= 0.1 && m - dt < 0.1) { this.dust(20, 0, undefined, 1.6); sound('pop'); happen('shake', 0.3); this.squashS.v = -4; }
        grow = max(0.001, up); hop = 0.55 * hump(m, 0.1, 0.44);
        (this.spots.damage ?? this.spots.open)(p); floor = p.y;
        p.x += 0.02 * sin(m * 90) * (m < 0.1 ? 1 : 0);
        if (m + dt >= LONG.burst) { this.squashS.v = 5; this.then = 'stare'; }
        this.face(camera, dt, 20); this.eyes(this.kit.director.camera.position, 0.35);
        this.feel({ open: 1.35, pupil: 0.6 }, dt, 30);
        break;
      }
      case 'stare': {
        // Two seconds of nothing would be long. Half a second is a joke.
        floor = this.start.y;
        this.face(camera, dt, 16); this.eyes(this.watching ? this.pointer.at : this.kit.director.camera.position, 0.35);
        this.feel({ open: m < 0.3 ? 1.35 : 1.05, pupil: mix(0.6, 1.2, span(m, 0.2, 0.5)) }, dt, 18);
        break;
      }
      case 'run': {
        const left = this.lapTo - this.lap;
        this.pace = min(1, this.pace + dt * 6);
        const goal = this.lane(this.lap, this.a), far = hypot(goal.x - p.x, goal.z - p.z);
        const speed = gait.speed * this.pace * (0.55 + 0.45 * span(abs(left), 0, 0.5));
        // It waits for itself on the first metres, when it comes from the middle of the table.
        if (far < 0.55) this.lap += sign(left) * min(abs(left), speed * dt);
        const step = min(1, (speed * 1.35 * dt) / max(0.001, far));
        this.b.copy(p); p.x = mix(p.x, goal.x, step); p.z = mix(p.z, goal.z, step);
        const [dx, dz] = [p.x - this.b.x, p.z - this.b.z];
        if (hypot(dx, dz) > 0.002) this.face(atan2(dx, dz), dt, 14);
        mood.stride += dt * gait.beat;
        hop = gait.hop * abs(sin(mood.stride * 0.5)); tilt = gait.lean * this.pace;
        // On the way it looks back to see if you follow.
        const back = sin(m * 2.2) > 0.55;
        if (back) this.eyes(this.watching ? this.pointer.at : this.kit.director.camera.position, 0.35); else { mood.yaw *= 0.8; mood.pitch = 0; }
        this.feel({ run: 1, open: 1.1, tongue: back ? 0.4 : 0 }, dt, 20);
        if (random() < dt * 9) this.dust(1, 0, undefined, 0.3);
        if (abs(left) < 0.02 && far < 0.05) { this.dust(6); this.squashS.v = 2.5; this.choose(); }
        floor = mix(p.y - this.hopped, table.y, 1 - exp(-12 * dt));
        break;
      }
      case 'tongue': {
        this.face(camera + 0.16 * sin(m * 13), dt, 22); this.eyes(this.watching ? this.pointer.at : this.kit.director.camera.position, 0.35);
        const on = m > 0.08 && m < 1 ? 1 : 0;
        this.feel({ tongue: on, ears: on, open: 1.05 }, dt, 22);
        hop = 0.07 * abs(sin(m * 12)) * on; mood.pitch -= 0.1;
        break;
      }
      case 'moon': {
        // It shows you its back side.
        const turned = m < 1.05;
        this.face(camera + (turned ? PI : 0), dt, turned ? 14 : 24);
        if (turned && m > 0.25) { this.swingS.v += cos(m * 21) * 3.4; hop = 0.05 * abs(sin(m * 10.5)); }
        this.eyes(this.kit.director.camera.position, 0.35);
        this.feel({ tongue: turned ? 0 : 1, laugh: 0, open: 1.1 }, dt, 20);
        break;
      }
      case 'roll': {
        const u = span(m, 0.08, 0.55);
        if (first) { this.lapTo = this.lap + (this.lap % 2 > 1 ? 1 : -1) * 0.8; this.lane(this.lapTo, this.old); this.face(atan2(this.old.x - p.x, this.old.z - p.z), 1, 99); this.old.copy(p); }
        p.lerpVectors(this.start, this.lane(this.lapTo, this.a), smooth(u)); this.lap = this.lapTo;
        hop = 0.34 * sin(PI * u); tilt = TAU * smooth(u);
        if (m >= 0.55 && m - dt < 0.55) { this.dust(10); this.squashS.v = 6; sound('thump', 0.5); }
        if (m > 0.6) this.face(camera, dt, 10);
        this.feel({ dizzy: m > 0.55 ? 1 : 0, open: 1.2 }, dt, 24);
        break;
      }
      case 'giggle': {
        this.face(camera, dt, 16); this.eyes(this.watching ? this.pointer.at : this.kit.director.camera.position, 0.35);
        this.feel({ laugh: m < 0.8 ? 1 : 0 }, dt, 24);
        break;
      }
      case 'dive': {
        const away = this.outwards(this.a), u = span(m, 0.12, 0.5);
        this.squashS.v += m < 0.12 ? dt * 60 : 0;
        p.copy(this.start).addScaledVector(away, 0.6 * u);
        hop = 0.4 * sin(PI * min(1, u * 1.25)) - 1.15 * inCubic(u); tilt = 2.2 * u;
        this.face(atan2(away.x, away.z), dt, 20); this.feel({ run: 1, open: 1.3 }, dt); mood.stride += dt * 26;
        if (m + dt >= LONG.dive) { this.then = 'peek'; }
        break;
      }
      case 'peek': {
        if (first) {
          // It comes up at another place, of course.
          const { ax, az } = this, [low, high] = [2 * ax + 2 * az + 0.4, 4 * ax + 2 * az - 0.4];
          this.lap = clamp(this.lap + (random() < 0.5 ? -1 : 1) * between(0.9, 2), low, high);
        }
        this.lane(this.lap, p); this.outwards(this.a); p.addScaledVector(this.a, 0.52);
        const up = smooth(span(m, 0.35, 0.6)) + 0.35 * hump(m, 1.35, 1.8);
        hop = mix(-0.95, 0.1 - this.cloth().eyeHigh, up);
        this.yaw = atan2(-this.a.x, -this.a.z);
        mood.yaw = m < 1.3 ? 0.9 * clamp(3 * sin((m - 0.6) * 6)) - 0.45 : mix(mood.yaw, 0, 0.2); mood.pitch = 0.05;
        this.feel({ grip: 1, laugh: m > 1.3 ? 0.6 : 0, open: 1.1 }, dt, 20);
        if (m >= 1.3 && m - dt < 1.3) sound('giggle', 0.6);
        if (m + dt >= LONG.peek) this.then = 'climb';
        break;
      }
      case 'climb': {
        const u = span(m, 0.04, 0.38), goal = this.lane(this.lap, this.a);
        p.lerpVectors(this.start, goal, smooth(u)); p.y = this.start.y + (table.y - this.start.y) * outCubic(u); floor = p.y; hop = 0.42 * sin(PI * u);
        this.face(camera, dt, 10); this.feel({ open: 1.2 }, dt);
        if (m + dt >= LONG.climb) { this.dust(8); this.squashS.v = 5; }
        break;
      }
      case 'dodge': {
        const u = outCubic(span(m, 0.02, 0.36));
        p.lerpVectors(this.start, this.lane(this.lapTo, this.a), u); this.lap = mix(this.lap, this.lapTo, u);
        hop = 0.42 * sin(PI * span(m, 0.02, 0.36)); this.face(camera, dt, 20); this.eyes(this.pointer.at, 0.35);
        this.feel({ open: 1.4, pupil: 0.6, run: 1 }, dt, 40); mood.stride += dt * 30;
        if (m + dt >= LONG.dodge) { this.dust(5); this.squashS.v = 4; }
        break;
      }
      case 'tired': {
        // Enough. It sits down with its tongue out.
        const breath = 0.5 + 0.5 * sin(m * 15);
        this.face(camera, dt, 14); mood.yaw = 0.15 * sin(m * 2); mood.pitch = 0.12;
        this.feel({ sit: 1, tongue: 0.7 + 0.5 * breath, open: 0.55 }, dt, 18); this.squashS.v += (breath - 0.5) * 1.6; hop = 0.02;
        if (random() < dt * 5) this.dust(1, 0.5, '#9fd8ff', 1.4);
        break;
      }
      case 'poked': {
        hop = 0.6 * sin(PI * span(m, 0, 0.5)); spin = TAU * outCubic(span(m, 0, 0.5));
        this.feel({ open: 1.5, pupil: 0.45, laugh: m > 0.5 ? 0.8 : 0 }, dt, 40); this.face(camera, dt, 16); this.eyes(this.kit.director.camera.position, 0.35);
        if (m >= 0.5 && m - dt < 0.5) { this.dust(8); this.squashS.v = 6; }
        break;
      }
      default: this.go('stare');
    }
    this.hopped = hop * size;
    p.y = floor + this.hopped;
    this.wear(dt, grow, tilt, spin);
    const over = abs(p.x - table.x) < table.wide / 2 && abs(p.z - table.z) < table.deep / 2;
    if (over) this.blobs.put(p.x, floor, p.z, (0.95 - 0.5 * hop) * size * grow, (0.72 - 0.4 * hop) * size * grow, this.yaw);
  }

  // -------------------------------------------------------------- on Quill's head
  private onQuill(dt: number): void {
    const { spots, p, mood, m, move } = this, { size } = spots, seat = (spots.quill ?? spots.open)(this.b), small = 0.8;
    if (this.still) { p.copy(seat); this.yaw = this.toCamera(); this.eyes(this.kit.director.camera.position, 0.3); this.feel({ sit: 1 }, 1); this.wear(dt, small); return; }
    if (m >= LONG[move]) {
      if (!this.bag.length) this.bag = (['drum', 'tug', 'tongue', 'doze', 'giggle', 'drum'] as Move[]).sort(() => random() - 0.5);
      this.go(move === 'sit' || move === 'duck' ? this.bag.pop()! : 'sit');
      return this.onQuill(0);
    }
    let [hop, spin] = [0, 0];
    this.face(this.toCamera(), dt, 6);
    const you = this.watching ? this.pointer.at : this.kit.director.camera.position;
    p.copy(seat);
    switch (move) {
      case 'leap': {
        const u = span(m, 0.05, 0.55);
        p.lerpVectors(this.start, seat, smooth(u)); hop = 0.9 * sin(PI * u); spin = TAU * smooth(u);
        this.feel({ open: 1.4, run: 1, tongue: 0.6 }, dt, 30);
        if (m >= 0.55 && m - dt < 0.55) { this.dust(8); this.squashS.v = 7; sound('thump', 0.6); }
        break;
      }
      case 'drum': {
        this.eyes(you, 0.3); mood.pitch = 0.1; this.feel({ sit: 1, drum: 1, open: 0.8 }, dt, 16); this.swingS.v += cos(m * 7.5) * 0.9; hop = 0.02 * abs(sin(m * 15));
        const beat = (at: number) => Math.floor((at * 15) / PI);
        if (m > 0.2 && m < 1.7 && beat(m) !== beat(m - dt)) sound('knock', 0.12);
        break;
      }
      case 'tug': {
        // It pulls at the feeler next to it. The feeler wins.
        const hold = smooth(span(m, 0.15, 0.4)) * (1 - span(m, 1.1, 1.16)), strain = hold * (0.7 + 0.3 * sin(m * 30));
        this.swingS.v += (-7 * strain + (m > 1.1 && m < 1.16 ? 60 : 0)) * dt * 9; mood.yaw = -0.8 * hold; mood.pitch = -0.3 * hold;
        this.feel({ sit: 1, drum: 0, grip: hold, open: 1 - 0.5 * hold, dizzy: m > 1.16 ? 1 : 0 }, dt, 20); p.x += 0.12 * size * strain * cos(this.yaw); p.z -= 0.12 * size * strain * sin(this.yaw);
        if (m >= 1.12 && m - dt < 1.12) { sound('pop', 0.6); this.squashS.v = 6; }
        break;
      }
      case 'tongue': { this.eyes(you, 0.3); const on = m < 1 ? 1 : 0; this.feel({ sit: 1, tongue: on, ears: on }, dt, 22); hop = 0.03 * abs(sin(m * 12)); break; }
      case 'giggle': { this.eyes(you, 0.3); this.feel({ sit: 1, laugh: m < 0.8 ? 1 : 0 }, dt, 24); break; }
      case 'doze': {
        // It nods off, nearly falls, and pretends that nothing happened.
        const down = smooth(span(m, 0.3, 1.7)), up = span(m, 1.8, 1.9);
        this.lagS.v -= down * (1 - up) * dt * 30; mood.pitch = 0.3 * down * (1 - up); mood.yaw = up ? 0.7 * sign(sin(m * 9)) : 0;
        this.feel({ sit: 1, open: up ? 1.4 : 1 - 0.9 * down, pupil: up ? 0.7 : 1 }, dt, up ? 40 : 10); hop = 0.16 * hump(m, 1.78, 2);
        break;
      }
      case 'duck': {
        // Gone behind the head. Then two eyes. Then all of it again.
        const down = outCubic(span(m, 0, 0.16)) - 0.55 * smooth(span(m, 0.8, 1)) - 0.45 * outBack(span(m, 1.6, 1.9));
        p.x -= sin(this.yaw) * 0.34 * down * size; p.z -= cos(this.yaw) * 0.34 * down * size; hop = -0.62 * down;
        this.eyes(you, 0.3); this.feel({ sit: 1 - down, open: 1.2, grip: m > 0.75 && m < 1.6 ? 1 : 0 }, dt, 24);
        break;
      }
      default: this.eyes(you, 0.3); this.feel({ sit: 1 }, dt);
    }
    p.y += hop * size;
    this.wear(dt, small, 0, spin);
  }

  // -------------------------------------------------------------- the jump to the place of the show
  /** From where it was to where the camera waits. True while it is in the air. */
  private arrive(dt: number) {
    if (this.t >= this.lead) return false;
    const { spots, p } = this, u = this.t / this.lead, goal = spots.open(this.b);
    p.lerpVectors(this.start, goal, smooth(u)); p.y += 0.75 * spots.size * sin(PI * u);
    this.face(this.toCamera(), dt, 14); this.feel({ open: 1.4, run: 1 }, dt, 30); this.mood.stride += dt * 28;
    const rig = this.what === 'shown' || !this.unveiled ? null : this.real();
    if (rig) { rig.play('idle', 0.6, dt); rig.lids(1.4); this.bare(rig, 1); this.stand.rotation.y = this.yaw + TAU * u; } else this.wear(dt, 1, 0, TAU * smooth(u));
    if (u + dt / this.lead >= 1) { this.dust(8); this.squashS.v = 6; }
    return true;
  }
  /** The napkin is off already. */
  private unveiled = false;
  /** The real bug, standing free. */
  private bare(rig: Rig, size: number, x = 0, y = 0, z = 0) {
    const { stand, p } = this, { size: big } = this.spots;
    this.put(rig, stand, size, x - rig.middle * size, y, z);
    stand.visible = true; stand.position.copy(p); stand.rotation.y = this.yaw; stand.scale.setScalar(big);
    this.seen = true; this.head.copy(p); this.head.y += 1.15 * big;
    this.touch.position.copy(p); this.touch.position.y += 0.5 * big; this.touch.scale.setScalar(1.15 * big); this.touch.rotation.y = this.yaw;
    return rig;
  }

  // -------------------------------------------------------------- shown: this is who it was
  private shown(dt: number) {
    if (this.arrive(dt)) { this.unveiled = false; return; }
    const { p, spots } = this, { size } = spots, t = this.t - this.lead, rig = this.real(), floor = spots.open(this.b).y;
    spots.open(p); this.face(this.toCamera(), dt, 8);
    this.unveiled = true;
    this.blobs.put(p.x, floor, p.z, 0.95 * size, 0.7 * size, this.yaw);
    if (!rig || t < 0.16) {
      // It holds the napkin with both hands. It knows.
      this.feel({ open: 1.4, grip: 1, pupil: 0.5 }, dt, 30); if (t < 0.16) this.squashS.v += dt * 45; this.wear(dt); return;
    }
    const { still } = this, frozen = t < 1.02;
    if (this.at(0.16)) { sound('pop'); this.dust(16, 0.3, [TONES[this.family].light, '#fff6e0', TONES[this.family].main], 1.6); happen('shake', 0.25); }
    if (this.at(1.12)) this.act = 0;
    // Later it does its act again now and then, or jumps when you come close.
    if (t > 4 && this.next < 0 && !still) { this.next = between(4, 7); this.act = 0; }
    const acting = !still && !frozen && this.act < 2.4;
    if (still) rig.play('idle', 0.6, dt); else if (acting) rig.play('act', this.act, dt, 0.5); else rig.play('idle', frozen ? 0.6 : this.mood.time, dt);
    const pop = still ? 1 : outBack(span(t, 0.14, 0.34));
    if (frozen && !still) {
      // Caught in the light: nothing moves but the shiver.
      rig.lids(1.5); rig.pupils(0.45 + 0.5 * span(t, 0.8, 1)); rig.look(0, -0.1); for (const name of rig.eyes) rig.bones[name].scale.setScalar(1 + 0.32 * outBack(span(t, 0.16, 0.36)) * (1 - span(t, 0.9, 1.02)));
    } else if (!acting && this.watching) { this.eyes(this.pointer.at, 0.4); rig.look(this.mood.yaw, this.mood.pitch, 0.85); if (this.pointer.near < 0.8) rig.lids(1.3); }
    this.bare(rig, pop, frozen && !still ? 0.012 * sin(t * 80) * span(t, 0.3, 0.4) : 0, frozen ? 0.2 * hump(t, 0.16, 0.4) : 0);
    if (!still) this.fly(t - 0.16, dt);
  }

  /** The empty napkin: up, two turns, and then slowly down to the table, where it stays. */
  private fly(t: number, dt: number) {
    if (t > 7) return;
    const napkin = this.cloth(), up = outCubic(span(t, 0, 0.5)), down = smooth(span(t, 0.5, 1.9)), flat = smooth(span(t, 1.7, 2.1)), gone = 1 - span(t, 6.4, 6.9);
    this.mood.open = 1; this.feel({}, dt); napkin.pose(this.mood); napkin.empty(true);
    for (const foot of ['footL', 'footR', 'handL', 'handR']) napkin.bones[foot].scale.setScalar(0.001);
    this.put(napkin, this.stand, gone, 0.95 * up + 0.22 * sin(t * 4.2) * (1 - down), 1.25 * up * (1 - down) + 0.02, -0.12 + 0.3 * down);
    napkin.group.rotation.set(0.7 * sin(t * 5) * (1 - flat), 4 * PI * outCubic(span(t, 0, 0.7)) + t * 0.5 * (1 - flat), (0.5 * sin(t * 4.2) + 0.3) * (1 - flat));
    napkin.group.scale.y = gone * mix(1, 0.14, flat) + 0.0001; napkin.group.scale.x *= 1 + 0.12 * flat;
  }

  // -------------------------------------------------------------- jars
  /** The jar at its place, turned to you. Gives its shake. */
  private stage(): Jar {
    const jar = this.glass(), { spots } = this, { size } = spots, at = spots.open(this.b);
    jar.home();
    jar.group.position.copy(at); jar.group.scale.setScalar(size); jar.group.rotation.y = this.yaw = this.toCamera();
    this.p.copy(at); this.seen = true; this.head.copy(at); this.head.y += 1.45 * size;
    this.touch.position.copy(at); this.touch.position.y += 0.6 * size; this.touch.scale.setScalar(1.25 * size); this.touch.rotation.y = this.yaw;
    if (!this.still) jar.rattle(this.kick.t, this.kick.k, this.kick.side);
    return jar;
  }
  private get throb() { return this.still ? 0 : this.kick.k * exp(-5 * this.kick.t); }
  /** Dust in a ring around the jar's foot. */
  private land(k: number) { this.shake(k); sound(k > 0.6 ? 'jar' : 'thump', k); }

  private inJar(rig: Rig, jar: Jar, x = 0, y = 0, z = 0, k = JAR_SCALE) {
    const e = this.throb, t = this.kick.t;
    this.put(rig, jar.rock, k, x - rig.middle * k + (rig === this.napkin ? 0 : -0.12 * e * sin(34 * t + 1)), 0.05 + y + 0.1 * e * abs(sin(17 * t + 0.6)), z);
  }

  /** A jar drops over it, turns over, and gets its lid. The first 1.6 seconds of being caught. */
  private drop(t: number, dt: number, jar: Jar) {
    const covered = t > 0.43, { still } = this;
    const veiled = !this.unveiled || !this.real(), rig = veiled && (t < 1.12 || !this.real()) ? this.cloth() : this.real()!;
    if (this.at(0.43)) { this.shake(0.5); sound('jar', 1.4); happen('shake', 0.45); this.dust(18, 0, undefined, 0.5); }
    // It throws itself at the glass, left, right, left.
    [0.6, 0.82, 1].forEach((moment, i) => { if (this.at(moment)) { this.shake([1, 0.7, 0.5][i]); this.kick.side = i % 2 ? -1 : 1; sound('thump', [1, 0.7, 0.5][i]); happen('shake', [0.25, 0.16, 0.1][i]); } });
    const fall = inCubic(span(t, 0.25, 0.43)), turn = smooth(span(t, 1.1, 1.38)), hop = 0.75 * hump(t, 1.08, 1.42);
    jar.group.visible = t > 0.24;
    jar.turn.rotation.x = PI * (1 - turn) - 0.25 * hump(t, 1.36, 1.6); jar.turn.position.y = 0.5 + 2.4 * (1 - fall) + hop;
    jar.turn.scale.set(1 + 0.1 * hump(t, 0.43, 0.55), 1 - 0.12 * hump(t, 0.43, 0.55), 1 + 0.1 * hump(t, 0.43, 0.55));
    if (this.at(1.42)) { this.shake(0.4); sound('jar', 0.6); }
    // The lid comes down and screws itself on.
    jar.lid.visible = t > 1.3; jar.lid.position.y = LID_AT - 0.5 + 0.9 * (1 - inCubic(span(t, 1.3, 1.46))) + 0.05 * (1 - span(t, 1.46, 1.6)); jar.lid.rotation.y = -4 * PI * (1 - outCubic(span(t, 1.34, 1.62)));
    if (this.at(1.6)) { sound('knock'); this.shake(0.3); }

    const jump = [0.6, 0.82, 1].reduce((sum, moment, i) => sum + (i % 2 ? -1 : 1) * hump(t, moment - 0.1, moment + 0.1), 0);
    const tight = 1 - outBack(span(t, 0.43, 0.55)), k = mix(JAR_SCALE, 1, tight);
    // Before the glass is down it runs on the spot. It has seen the shadow.
    if (rig === this.napkin) { this.feel({ run: covered ? 0.3 : 1, open: 1.4, pupil: 0.6 }, dt, 30); this.mood.stride += dt * 34; this.mood.pitch = covered ? 0 : -0.5; this.mood.yaw = 0; this.napkin.empty(false); this.napkin.pose(this.mood); } else {
      rig.play('idle', still ? 0.6 : 0.6 + 0.4 * t, dt); rig.lids(1.45); rig.pupils(0.6); rig.look(0, covered ? 0 : -0.6);
    }
    this.inJar(rig, jar, 0.17 * jump + (covered ? 0 : 0.05 * sin(t * 50)), hop * 0.95 + 0.06 * abs(jump) - (covered ? 0 : 0.05), 0, k);
    rig.group.rotation.x = -TAU * smooth(span(t, 1.1, 1.42)); rig.group.rotation.z = -0.35 * jump;
    if (this.at(1.12) && veiled && this.real()) this.dust(10, 0.5, [TONES[this.family].light, '#fff6e0'], 1.5);
    const near = span(t, 0.05, 0.43);
    this.blobs.put(this.p.x, this.p.y, this.p.z, (0.6 + 0.65 * near) * this.spots.size);
  }

  /** The tied parcel, and what still moves in it. */
  private parcel(jar: Jar, up: number, tied: number, dt: number) {
    jar.string.visible = jar.tag.visible = true;
    const poke = this.still ? 0 : hump(this.kick.t, 0, 0.2) * this.kick.k * 1.6;
    jar.wrap(up, tied, 0, min(1.2, poke));
    jar.tag.rotation.z = -0.1 + 0.6 * this.throb * sin(this.kick.t * 15);
    this.blobs.put(this.p.x, this.p.y, this.p.z, 1.35 * this.spots.size);
    void dt;
  }

  private boxed(dt: number) {
    if (this.arrive(dt)) { if (this.jar) this.jar.group.visible = false; return; }
    const t = this.t - this.lead, jar = this.stage();
    if (this.still || t > 3.2) {
      // From time to time somebody in there remembers that he wants to get out.
      if (this.next < 0 && !this.still) { this.next = random() < 0.4 ? 0.35 : between(4, 8); this.shake(between(0.3, 0.55)); sound('thump', 0.4); }
      this.parcel(jar, 1, 1, dt);
      return;
    }
    if (t < 1.98) this.drop(t, dt, jar);
    if (t < 1.6) return;
    // Paper comes up around it, the string snaps tight, the tag is slapped on.
    const up = outCubic(span(t, 1.6, 1.86)), tied = outBack(span(t, 1.9, 2.02));
    this.parcel(jar, up, clamp(tied, 0, 1.12), dt);
    if (this.at(1.6)) sound('paper');
    if (this.at(1.94)) { sound('pop', 0.7); this.shake(0.25); }
    if (this.at(2.16)) { sound('thump', 0.5); this.shake(0.2); }
    if (this.at(2.7)) { this.shake(0.75); sound('thump'); happen('shake', 0.12); }
    jar.string.visible = t > 1.86; jar.string.scale.setScalar(mix(3, 1, outBack(span(t, 1.86, 2))));
    const slap = span(t, 2.06, 2.18);
    jar.tag.visible = slap > 0; jar.tag.scale.setScalar(mix(2.2, 1, outCubic(slap))); jar.tag.position.z = 0.2 + 0.7 * (1 - slap);
    jar.tag.rotation.z += 0.5 * exp(-5 * max(0, t - 2.18)) * sin((t - 2.18) * 15) * (slap >= 1 ? 1 : 0);
    if (this.bug && t > 1.9) this.bug.group.visible = false;
    this.next = max(this.next, 4);
  }

  /** The string goes, the paper falls. The first 1.1 seconds of opening it. */
  private unwrap(t: number, jar: Jar) {
    if (this.at(0.32)) { this.shake(0.35); sound('thump', 0.4); }
    if (this.at(0.6)) sound('pop', 0.6);
    if (this.at(0.8)) sound('paper');
    const off = outCubic(span(t, 0.6, 1.05));
    jar.string.visible = t < 1.05; jar.string.position.set(0.9 * off, 1.25 + 0.75 * off - 0.5 * off * off, 0.4 * off); jar.string.rotation.set(5 * off, 0, -7 * off); jar.string.scale.setScalar(max(0.001, 1 - inCubic(off)));
    const drop = smooth(span(t, 0.62, 1));
    // The tag stays on the table. It did what it said.
    jar.tag.visible = true; jar.tag.position.set(-0.78 * drop, mix(1.21, 0.045, inCubic(drop)) + 0.3 * sin(PI * drop), mix(0.2, 0.72, drop)); jar.tag.rotation.set(mix(-0.82, -PI / 2 + 0.03, drop), 0, mix(-0.1, 0.3, drop));
    const loose = span(t, 0.68, 0.8), fall = smooth(span(t, 0.76, 1.12));
    jar.wrap(1, 1 - loose, fall);
    jar.cover.position.set(0, 0, 0); jar.cover.rotation.set(0, 0, 0);
    if (t < 0.6) jar.cover.rotation.copy(jar.rock.rotation);
    this.blobs.put(this.p.x, this.p.y, this.p.z, 1.35 * this.spots.size);
  }

  // -------------------------------------------------------------- caught: it is still in there
  private caught(dt: number) {
    if (this.arrive(dt)) { if (this.jar) this.jar.group.visible = false; return; }
    const t = this.t - this.lead, jar = this.stage(), rig = this.real() ?? this.cloth(), { still } = this;
    let sits = 1;
    if (this.quick) { if (t < 1.7 && !still) { this.drop(t, dt, jar); return; } this.unveiled = true; sits = 1.9; this.blobs.put(this.p.x, this.p.y, this.p.z, 1.25 * this.spots.size); } else if (still) { jar.tag.visible = false; } else {
      jar.leaf.visible = true; this.unwrap(t, jar);
      if (t < 0.66) return;
    }
    if (t > sits + 2 && this.next < 0 && !still) { this.next = between(3.5, 6); if (random() < 0.5) this.bang = 0; else { this.act = 0; } }
    if (this.at(sits + 0.9)) this.bang = 0;
    // The face on the glass, and slowly down.
    const b = this.bang, press = still ? 0 : outCubic(span(b, 0, 0.1)) * (1 - smooth(span(b, 0.75, 0.95)));
    if (!still && b >= 0.09 && b - dt < 0.09) { this.shake(0.7); sound('thump'); happen('shake', 0.14); }
    const dizzy = still ? 0 : 1 - span(this.kick.t, 0.3, 1.6), hard = this.kick.k > 0.9 && this.kick.t < 1.6;
    if (rig === this.napkin) {
      this.feel({ open: 1.1, laugh: 0, dizzy: hard ? dizzy : 0 }, dt); this.eyes(this.watching ? this.pointer.at : this.kit.director.camera.position, 0.3);
      this.mood.swing = -0.5 * this.throb * sin(34 * this.kick.t); this.mood.lag = 0; this.napkin.empty(false); this.napkin.pose(this.mood);
    } else {
      const acting = !still && this.act >= 0 && this.act < 2.4;
      if (still) rig.play('idle', 0.6, dt); else if (acting) rig.play('act', this.act, dt, 0.12); else rig.play('idle', t < sits + 0.9 && t < 50 ? 0.6 : this.mood.time, dt);
      if (!acting) {
        // Two slow blinks, and then it sees who is there.
        const early = t < sits + 0.9 ? 1 - hump(t, sits, sits + 0.14) - hump(t, sits + 0.35, sits + 0.49) : 0;
        if (early) rig.lids(max(0, early)); else if (press > 0.05) { rig.lids(1.4); rig.pupils(1 + 0.25 * press); }
        if (this.watching || t < sits + 0.9) { this.eyes(this.watching ? this.pointer.at : this.kit.director.camera.position, 0.3); rig.look(this.mood.yaw, this.mood.pitch, 0.85); }
      }
      if (hard) { rig.dizzy(this.mood.time, dizzy); rig.lids(1.2); }
    }
    this.inJar(rig, jar, 0, 0.1 * press * (1 - span(b, 0.15, 0.7)), 0.17 * press);
    const { scale } = rig.group; scale.set(scale.x * (1 + 0.16 * press), scale.y * (1 + 0.05 * press), scale.z * (1 - 0.4 * press));
    if (hard) rig.group.rotation.z = -0.6 * this.throb * sin(30 * this.kick.t);
  }

  // -------------------------------------------------------------- loose: it is gone, and it laughs
  private loose(dt: number) {
    if (this.t < this.lead) this.t = this.lead;
    const t = this.t - this.lead, jar = this.stage(), { still, p } = this, { size } = this.spots, rig = this.real(), napkin = this.cloth();
    if (still) jar.tag.visible = false; else this.unwrap(t, jar);
    // The jar falls over, the lid rolls away, and in the glass is only a napkin.
    const over = still ? 1 : clamp(inCubic(span(t, 1.08, 1.36)) - 0.09 * hump(t, 1.36, 1.5) + 0.0 * t), lying = (over * PI) / 2, roll = still || t < 1.36 ? 0 : 0.12 * exp(-3 * (t - 1.36)) * sin((t - 1.36) * 9);
    if (this.at(1.36)) { sound('jar'); sound('thump', 0.7); this.dust(12); happen('shake', 0.25); }
    const e = this.throb;
    jar.rock.rotation.set(0, 0.12 * over + roll, -lying); jar.rock.position.set(0.46 - 0.46 * cos(lying) - 0.86 * over + roll + 0.04 * e * sin(this.kick.t * 23), 0.46 * sin(lying) + 0.04 * e * abs(sin(this.kick.t * 17)), 0.12 * over);
    this.mood.open = 1; this.mood.swing = this.mood.lag = 0; this.feel({}, dt); napkin.pose(this.mood); napkin.empty(true);
    for (const part of ['footL', 'footR', 'handL', 'handR']) napkin.bones[part].scale.setScalar(0.001);
    this.put(napkin, jar.inside, t > 0.7 ? 0.62 : 0.001, -0.1 * over, 0.02, 0); napkin.group.scale.y *= mix(0.9, 0.55, over); napkin.group.rotation.z = 0.5 * over;

    const hats = 3.55, gone = 4.45, done = gone + 1.8, lid = jar.lid;
    const hat = rig && !still ? outCubic(span(t, hats, hats + 0.28)) : 0, table = this.lidDown;
    const slide = still ? 1 : span(t, 1.16, 1.6);
    if (lid.parent !== jar.group && lid.parent !== jar.turn) jar.group.add(lid);
    if (t < 1.16 && !still) { if (lid.parent !== jar.turn) jar.turn.add(lid); } else {
      if (lid.parent !== jar.group) jar.group.add(lid);
      table.set(0.62 + 0.2 * slide, 0.02 + 0.55 * sin(PI * min(1, slide * 1.15)) * (1 - slide), 0.62 * slide);
      lid.position.copy(table); lid.rotation.set(PI * 2 * slide * (1 - slide), 9 * slide, 0.2 * (1 - slide) + 0.16 * hump(t, 1.5, 1.9)); lid.scale.setScalar(1);
    }
    if (this.at(1.6)) sound('knock', 0.6);
    if (this.at(1.75)) sound('giggle');
    if (!rig || still) return;

    // It was behind the jar the whole time. It does its act twice as fast, sees you, and takes the lid.
    this.unveiled = true;
    const seat = 0.9, up = span(t, 1.85, 2.2), free = JAR_SCALE * 1.25;
    let [x, y, z, turned] = [0, 0, 0, 0];
    if (t < 1.85) { rig.group.visible = false; return; }
    if (t < done) {
      if (this.at(1.85)) sound('pop');
      if (this.at(2.2)) this.shake(0.4);
      x = -0.1; z = mix(-0.75, 0.02, smooth(up)); y = seat * outCubic(up) + 0.45 * sin(PI * up); turned = TAU * (1 - smooth(up)) * 0.5;
      if (t >= gone) rig.play('escape', t - gone, dt, 1); else if (t < 2.25) rig.play('idle', 0.6, dt); else if (t < 3.4) rig.play('act', min(2.39, (t - 2.25) * 2.08), dt, 0.1); else rig.play('idle', this.mood.time, dt);
      if (t > 3.15 && t < hats + 0.1) { rig.lids(1.5); rig.pupils(0.5); rig.look(0, 0); }
      if (t > hats + 0.28 && t < gone) { const laugh = abs(sin(t * 19)); y += 0.05 * laugh; rig.lids(0.5); this.eyes(this.kit.director.camera.position, 1.2); rig.look(this.mood.yaw, this.mood.pitch); }
      if (this.at(3.95)) sound('giggle');
      if (this.at(gone + 0.45)) { sound('pop'); this.dust(14, 0.9); }
      if (this.at(hats + 0.28)) { sound('knock'); this.squashS.v = 4; }
    } else {
      // Now and then it looks over the jar, with its new hat. Then the dust settles again.
      if (this.next < -1.9) this.next = between(6, 10);
      const s = -this.next;
      if (t < done + 1.2 && t < 50) this.next = max(this.next, 2.5);
      if (s < 0) { rig.group.visible = false; lid.visible = false; return; }
      if (s < dt * 1.5) sound('giggle', 0.8);
      x = 0.16 * sin(s * 2); z = -0.62; y = mix(-0.75, 0.3, smooth(span(s, 0, 0.25)) * (1 - smooth(span(s, 1.55, 1.8))));
      rig.play('idle', this.mood.time, dt); rig.lids(0.62); this.eyes(this.watching ? this.pointer.at : this.kit.director.camera.position, 0.9); rig.look(this.mood.yaw, this.mood.pitch, 0.9); y += 0.03 * abs(sin(s * 19));
    }
    this.put(rig, jar.group, free, x - rig.middle * free, y, z); rig.group.rotation.y = turned;
    if (hat > 0) {
      const { on, at, size: wide = 0.6 } = rig.hat, bone = rig.bones[on];
      if (hat >= 1 || t >= done) { if (lid.parent !== bone) bone.add(lid); lid.position.set(...at); lid.rotation.set(0.05, 0, 0.16); lid.scale.setScalar(wide); } else {
        // Through the air onto the head.
        jar.group.updateWorldMatrix(true, true);
        const to = jar.group.worldToLocal(bone.localToWorld(this.a.set(...at)));
        lid.position.lerpVectors(table, to, hat); lid.position.y += 0.55 * sin(PI * hat); lid.rotation.set(TAU * hat, 0, 0.16 * hat); lid.scale.setScalar(mix(1, wide * free, hat));
      }
    }
    void p; void size;
  }
  private lidDown = new Vector3();
}
