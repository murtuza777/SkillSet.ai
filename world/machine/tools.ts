import { BoxGeometry, Color, DynamicDrawUsage, Euler, InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, Quaternion, Vector3, type BufferGeometry, type Material } from 'three';

import { box } from '../shapes';

/** Boxes with a soft edge, but few corners: there are many of them. */
export const block = (x: number, y: number, z: number, round = 0.03) => (round ? box(x, y, z, round, 1) : new BoxGeometry(x, y, z));

export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const out = (t: number) => 1 - (1 - t) ** 3;
export const into = (t: number) => t * t;
/** Shoots over its goal and comes back. */
export const pop = (t: number) => { const s = 1.9, u = t - 1; return u * u * ((s + 1) * u + s) + 1; };
export const bounce = (t: number) => {
  const n = 7.5625, d = 2.75;
  if (t < 1 / d) return n * t * t;
  if (t < 2 / d) return n * (t - 1.5 / d) ** 2 + 0.75;
  if (t < 2.5 / d) return n * (t - 2.25 / d) ** 2 + 0.9375;
  return n * (t - 2.625 / d) ** 2 + 0.984375;
};
/** Always the same "chance" for the same number. */
export const chance = (n: number) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

/** A number on a spring. Kick it and it swings back. */
export class Spring {
  speed = 0;
  constructor(public value = 0, public goal = value, private stiff = 260, private soft = 13) {}
  kick(speed: number) { this.speed += speed; }
  set(value: number) { this.value = this.goal = value; this.speed = 0; }
  update(dt: number) {
    // Two half steps keep it calm when a picture takes long.
    for (let i = 0; i < 2; i++) {
      const h = Math.min(dt, 0.05) / 2;
      this.speed += ((this.goal - this.value) * this.stiff - this.speed * this.soft) * h;
      this.value += this.speed * h;
    }
    return this.value;
  }
}

interface Run { key: object | null; start: number; long: number; step: (t: number) => void; end?: () => void }

/** The clock of the show. Things are planned here and happen when their time comes. */
export class Show {
  time = 0;
  /** People who asked for less movement: nothing travels, it is simply there. */
  still = false;
  private runs: Run[] = [];
  private jobs: { at: number; go: () => void }[] = [];

  /** Something that takes time. The same `key` can only do one thing: the old one is finished first. */
  run(key: object | null, long: number, step: (t: number) => void, end?: () => void, wait = 0) {
    if (key) this.finish(key);
    if (wait <= 0) step(0);
    this.runs.push({ key, start: this.time + wait, long: Math.max(0.001, long), step, end });
  }
  /** Jumps to the end of what this thing was doing. */
  finish(key: object) {
    const now = this.runs.filter((run) => run.key === key);
    if (!now.length) return;
    this.runs = this.runs.filter((run) => run.key !== key);
    for (const run of now) { run.step(1); run.end?.(); }
  }
  /** Forgets what this thing was doing. */
  drop(key: object) { this.runs = this.runs.filter((run) => run.key !== key); }
  after(seconds: number, go: () => void) { this.jobs.push({ at: this.time + seconds, go }); }
  clear() { this.runs = []; this.jobs = []; }
  get busy() { return this.runs.length > 0 || this.jobs.length > 0; }

  update(dt: number) {
    this.time += dt;
    if (this.jobs.length) {
      const due = this.jobs.filter(({ at }) => at <= this.time);
      if (due.length) { this.jobs = this.jobs.filter(({ at }) => at > this.time); for (const { go } of due) go(); }
    }
    if (!this.runs.length) return;
    const ended: Run[] = [];
    for (const run of [...this.runs]) {
      const t = (this.time - run.start) / run.long;
      if (t < 0) continue;
      run.step(Math.min(1, t));
      if (t >= 1) ended.push(run);
    }
    if (!ended.length) return;
    this.runs = this.runs.filter((run) => !ended.includes(run));
    for (const run of ended) run.end?.();
  }
}

/** One copy in a herd: a parcel, a coin, a bulb. Move it by hand. */
export class Thing {
  readonly at = new Vector3();
  readonly turn = new Euler();
  readonly color = new Color('#ffffff');
  size = 1;
  /** Squash: above 1 is tall and thin, below 1 is flat and wide. */
  tall = 1;
  /** Stretch from left to right. */
  wide = 1;
  live = false;
  /** When it was taken from the pool, to know the oldest. */
  born = 0;
  readonly matrix = new Matrix4();
}
const TURN = new Quaternion();
const SIZE = new Vector3();

/** Many copies of one toy, drawn in one go. */
export class Herd {
  readonly mesh: InstancedMesh;
  readonly all: Thing[];
  private count = 0;

  constructor(geometry: BufferGeometry, paint: Material, most: number, shadow = true) {
    this.mesh = new InstancedMesh(geometry, paint, most);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(most * 3).fill(1), 3);
    this.mesh.instanceColor.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = shadow;
    this.mesh.count = 0;
    this.all = Array.from({ length: most }, () => new Thing());
  }

  /** Takes a free copy. When there is none, the oldest one starts a new life. */
  take(color: string | null = null) {
    const free = this.all.find(({ live }) => !live) ?? this.all.reduce((a, b) => (a.born < b.born ? a : b));
    free.live = true;
    free.born = ++this.count;
    free.size = 1;
    free.tall = free.wide = 1;
    free.turn.set(0, 0, 0);
    if (color) free.color.set(color);
    return free;
  }
  clear() { for (const thing of this.all) thing.live = false; }

  draw() {
    let n = 0;
    for (const thing of this.all) {
      if (!thing.live || thing.size <= 0.001) continue;
      const wide = thing.size / Math.sqrt(Math.max(0.2, thing.tall));
      thing.matrix.compose(thing.at, TURN.setFromEuler(thing.turn), SIZE.set(wide * thing.wide, thing.size * thing.tall, wide));
      this.mesh.setMatrixAt(n, thing.matrix);
      this.mesh.setColorAt(n++, thing.color);
    }
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    if (!n) return;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
}

/** Bulbs and the shine around them. They are said again with every picture, so nothing stays on by mistake. */
export class Lights {
  readonly bulbs: InstancedMesh;
  readonly halos: InstancedMesh;
  private n = [0, 0];
  private matrix = new Matrix4();
  private tint = new Color();

  constructor(shape: BufferGeometry, paint: Material, halo: Material, private most = 40) {
    const make = (geometry: BufferGeometry, material: Material) => {
      const mesh = new InstancedMesh(geometry, material, most);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(most * 3), 3);
      mesh.instanceColor.setUsage(DynamicDrawUsage);
      mesh.frustumCulled = false;
      return mesh;
    };
    this.bulbs = make(shape, paint);
    this.halos = make(new PlaneGeometry(1, 1), halo);
    this.halos.renderOrder = 7;
  }
  begin() { this.n[0] = this.n[1] = 0; }
  private add(which: 0 | 1, x: number, y: number, z: number, size: number) {
    const mesh = which ? this.halos : this.bulbs;
    if (size <= 0 || this.n[which] >= this.most) return;
    this.matrix.makeScale(size, size, size).setPosition(x, y, z);
    mesh.setMatrixAt(this.n[which], this.matrix);
    mesh.setColorAt(this.n[which]++, this.tint);
  }
  /** A bulb of this size with a halo. `on` is how bright, 0 to about 1. */
  put(x: number, y: number, z: number, size: number, halo: number, color: Color, on: number) {
    this.tint.copy(color).multiplyScalar(0.07 + 2.6 * on);
    this.add(0, x, y, z, size);
    if (on < 0.02) return;
    this.tint.copy(color).multiplyScalar(on * 0.85);
    this.add(1, x, y, z, halo);
  }
  /** Only the shine. */
  glow(x: number, y: number, z: number, halo: number, color: Color, on: number) {
    if (on < 0.02) return;
    this.tint.copy(color).multiplyScalar(on);
    this.add(1, x, y, z, halo);
  }
  end() {
    [this.bulbs, this.halos].forEach((mesh, i) => {
      mesh.count = this.n[i];
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true;
    });
  }
}
