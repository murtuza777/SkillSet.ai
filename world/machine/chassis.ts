import { BoxGeometry, Color, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, Vector3, type BufferGeometry, type Object3D, type PlaneGeometry } from 'three';

import { build, put, turned, type Bit } from '../shapes';
import type { Bench, Family } from './family';
import { COPY, CREAM, DEEP, INK, METAL, STEEL, TEAL, WOOD } from './paint';
import { block, clamp, mix, Herd, Spring, type Thing } from './tools';

export const BOARD = 0.34;
/** The desk hangs on the front edge and leans towards you. */
const LEAN = 0.56;
const DESK = { x: 0, y: BOARD - 0.015, z: 1.47 };
const LAMPS = [-2.62, -1.31, 0, 1.31, 2.62];
const WARM = new Color('#ffb04a');
const hidden = new MeshBasicMaterial({ visible: false });

/** The board everything stands on, with the desk, its levers and buttons, five lamps and a crank. */
export class Chassis {
  readonly group = new Group();
  /** Everything on the board: 0 is its top. */
  readonly floor = new Group();
  readonly touch: Object3D[] = [];
  private desk = new Group();
  private band: Mesh;
  private crank = new Group();
  private tag: Group;
  private sticker: Mesh;
  private brush = new Group();
  private knobs: Herd;
  private sticks: Herd;
  private keys = new Map<string, { thing: Thing; dip: Spring; grow: Spring; r: number; wide: number; box: Object3D }>();
  private pulls = new Map<string, { thing: Thing; tilt: Spring; grow: Spring; led: Vector3; spring: boolean; box: Object3D; on: boolean }>();
  private labels: Mesh | null = null;
  private blue = { value: 0 };
  private swing = new Spring(0, 0, 60, 2.2);
  private pops = LAMPS.map(() => new Spring(1, 1, 320, 11));
  private lit: number[] = LAMPS.map(() => 0);
  /** 0 to 1: how fast the crank turns. */
  turning = 0;
  private spun = 0;
  private hover: string | null = null;
  private fresh = false;

  constructor(private bench: Bench, private press: (kind: 'button' | 'lever', id: string) => void, again: () => void) {
    const { paints, words } = bench;
    const board = new Mesh(build([
      [block(6, BOARD - 0.02, 3, 0.05), WOOD, { at: [0, (BOARD - 0.02) / 2, 0] }],
      [block(5.9, 0.05, 2.9, 0.02), DEEP, { at: [0, BOARD - 0.0251, 0] }],
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]): Bit => [new CylinderGeometry(0.045, 0.045, 0.02, 10), STEEL, { at: [x * 2.87, BOARD + 0.006, z * 1.38] }, METAL]),
      // Sockets for the five lamps.
      ...LAMPS.map((x): Bit => [new CylinderGeometry(0.052, 0.066, 0.05, 12), STEEL, { at: [x, BOARD + 0.02, 1.4] }, METAL]),
    ]), paints.toy);
    board.receiveShadow = board.castShadow = true;

    // The band around the board is grey first. When Quill has worked on it, blue paint runs around it.
    const enamel = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.35 });
    enamel.onBeforeCompile = (shader) => {
      shader.uniforms.uBlue = this.blue;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHere;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHere = position;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHere;\nuniform float uBlue;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float edge = (vHere.x + 3.1) / 6.2 + 0.012 * sin(vHere.y * 90.0 + vHere.x * 7.0) - uBlue * 1.06 + 0.03;
          float worn = step(0.62, fract(sin(floor(vHere.x * 7.0) * 12.9 + floor(vHere.y * 26.0) * 78.2) * 437.5)) * 0.16;
          diffuseColor.rgb = edge < 0.0 ? vec3(0.13, 0.3, 1.0) : vec3(0.27, 0.31, 0.34) * (1.0 - worn);
          if (abs(edge) < 0.012 && uBlue > 0.0 && uBlue < 1.0) diffuseColor.rgb = vec3(0.7, 0.85, 1.0);`);
    };
    this.band = new Mesh(block(6.05, 0.13, 3.05, 0.03), enamel);
    this.band.position.y = 0.14;

    const slope = new Mesh(build([
      [block(5.5, 0.09, 0.8, 0.045), CREAM, { at: [0, -0.045, 0.4] }],
      [block(5.34, 0.03, 0.65, 0.02), '#e4d2a8', { at: [0, -0.009, 0.4] }],
      [block(5.5, 0.1, 0.06, 0.03), TEAL, { at: [0, -0.03, 0.79] }],
      [block(0.09, 0.14, 0.82, 0.04), TEAL, { at: [-2.73, -0.03, 0.41] }],
      [block(0.09, 0.14, 0.82, 0.04), TEAL, { at: [2.73, -0.03, 0.41] }],
      // Where the crank goes in.
      [turned([[0, 0], [0.15, 0], [0.15, 0.03], [0.09, 0.07], [0, 0.07]], 20), STEEL, { at: [2.36, 0, 0.3] }, METAL],
    ]), paints.toy);
    slope.receiveShadow = slope.castShadow = true;
    this.desk.add(slope);
    this.desk.position.set(DESK.x, DESK.y, DESK.z);
    this.desk.rotation.x = LEAN;

    this.crank.add(new Mesh(build([
      [new CylinderGeometry(0.035, 0.035, 0.12, 10), STEEL, { at: [0, 0.1, 0] }, METAL],
      [block(0.07, 0.035, 0.3, 0.015), TEAL, { at: [0, 0.15, 0.11] }],
      [new CylinderGeometry(0.022, 0.022, 0.13, 8), STEEL, { at: [0, 0.22, 0.23] }, METAL],
      [new SphereGeometry(0.058, 12, 8), CREAM, { at: [0, 0.29, 0.23], size: [1, 1.25, 1] }],
    ]), paints.toy));
    this.crank.position.set(2.36, 0, 0.3);
    const round = this.box(0.62, 0.5, 0.62, [2.36, 0.12, 0.3]);
    round.userData.touch = again;
    this.touch.push(round);

    this.knobs = new Herd(build([[turned([[0, 0.085], [0.5, 0.075], [0.8, 0.045], [0.95, 0], [1, -0.05], [1, -0.12]].map(([r, y]) => [r, y * 4]).reverse() as [number, number][], 24), '#ffffff', { size: [1, 1, 1] }, COPY]]), paints.toy, 8);
    this.sticks = new Herd(build([
      [new CylinderGeometry(0.022, 0.026, 0.34, 9), STEEL, { at: [0, 0.17, 0] }, METAL],
      [new SphereGeometry(0.088, 16, 11), '#ffffff', { at: [0, 0.37, 0] }, COPY],
      [new CylinderGeometry(0.04, 0.03, 0.05, 10), INK, { at: [0, 0.285, 0] }],
    ]), paints.toy, 6);
    this.desk.add(this.crank, this.knobs.mesh, this.sticks.mesh);

    // A grey tag on a string: this is how the client had it.
    this.tag = new Group();
    const card = new Mesh(words.plate('old', 0.74, 0.37), words.paint);
    card.rotation.set(-Math.PI / 2, 0, -Math.PI / 2 + 0.25);
    card.position.set(0.05, 0.022, 0.38);
    this.tag.add(card, new Mesh(build([[new CylinderGeometry(0.007, 0.007, 0.14, 5), CREAM, { at: [0, 0.03, 0.07], turn: [1.45, 0, 0] }], [new SphereGeometry(0.036, 10, 7), STEEL, { at: [0, 0.03, 0] }, METAL]]), paints.toy));
    this.tag.position.set(1.62, 0.006, 0.1);
    this.sticker = new Mesh(words.plate('sticker', 0.8, 0.4), words.paint);
    this.sticker.rotation.set(-Math.PI / 2, 0, 0.16);
    this.sticker.position.set(1.62, 0.014, 0.4);
    this.sticker.visible = false;
    this.desk.add(this.sticker, this.tag);

    // Wipes the table clean between two tries.
    this.brush.add(new Mesh(build([
      [block(0.12, 0.09, 2.9, 0.03), TEAL, { at: [0, 0.36, 0] }],
      ...Array.from({ length: 15 }, (_, i): Bit => [new BoxGeometry(0.06, 0.32, 0.17), i % 2 ? CREAM : '#e4c98a', { at: [0, 0.17, -1.33 + i * 0.19] }]),
    ]), paints.toy));
    this.brush.visible = false;
    this.floor.position.y = BOARD;
    this.floor.add(this.brush);
    this.group.add(board, this.band, this.desk, this.floor);
  }

  private box(x: number, y: number, z: number, at: [number, number, number]) {
    const box = new Mesh(new BoxGeometry(x, y, z), hidden);
    box.position.set(...at);
    this.desk.add(box);
    return box;
  }

  /** Puts the levers and buttons of one app on the desk. */
  fit({ keys, pulls }: Family) {
    const { bench } = this;
    for (const { box } of this.pulls.values()) this.drop(box);
    for (const { box } of this.keys.values()) this.drop(box);
    this.keys.clear();
    this.pulls.clear();
    this.knobs.clear();
    this.sticks.clear();
    const plates: PlaneGeometry[] = [put(bench.words.plate('tape:AGAIN:SLOWLY', 0.5), { turn: [-Math.PI / 2, 0, 0], at: [2.36, 0.014, 0.66] }) as PlaneGeometry];
    const rings: Bit[] = [];
    for (const { id, color, x, v, r, wide = 1, label } of keys) {
      const thing = this.knobs.take(color);
      thing.at.set(x, 0, v);
      const box = this.box(Math.max(0.36, r * 2.2 * wide), 0.3, Math.max(0.36, r * 2.2), [x, 0.08, v]);
      box.userData.touch = () => { this.dip(id); this.press('button', id); };
      box.userData.key = id;
      this.touch.push(box);
      this.keys.set(id, { thing, dip: new Spring(0, 0, 520, 20), grow: new Spring(1, 1, 300, 14), r, wide, box });
      rings.push([turned([[0.98, 0], [1.24, 0], [1.24, 0.1], [1.05, 0.2], [0.98, 0.2]], 26), INK, { at: [x, 0, v], size: [r * wide * (wide > 1 ? 0.94 : 1), 0.28, r] }]);
      if (label) plates.push(put(bench.words.plate(`tape:${label}`, clamp(r * 2.2 * wide, 0.46, 0.56)), { turn: [-Math.PI / 2, 0, 0], at: [x, 0.014, 0.65] }) as PlaneGeometry);
    }
    for (const { id, x, color, label, spring = false } of pulls) {
      const thing = this.sticks.take(color);
      thing.at.set(x, 0.01, 0.25);
      this.desk.updateMatrix();
      const led = new Vector3(x + 0.17, 0.012, 0.13).applyMatrix4(this.desk.matrix).sub(this.floor.position);
      const box = this.box(0.5, 0.55, 0.62, [x, 0.22, 0.32]);
      box.userData.touch = () => this.press('lever', id);
      box.userData.key = id;
      this.touch.push(box);
      this.pulls.set(id, { thing, tilt: new Spring(-0.62, -0.62, 240, 12), grow: new Spring(1, 1, 300, 14), led, spring, box, on: false });
      rings.push([block(0.24, 0.03, 0.36, 0.012), INK, { at: [x, 0.008, 0.25] }], [block(0.05, 0.034, 0.3, 0.01), '#03141c', { at: [x, 0.01, 0.25] }]);
      plates.push(put(bench.words.plate(`tape:${label}`, 0.54), { turn: [-Math.PI / 2, 0, 0], at: [x, 0.014, 0.65] }) as PlaneGeometry);
    }
    if (this.labels) { this.labels.children.forEach((one) => (one as Mesh).geometry.dispose()); this.labels.geometry.dispose(); this.labels.removeFromParent(); }
    this.labels = bench.words.signs(plates);
    const ring = new Mesh(build(rings) as BufferGeometry, bench.paints.toy);
    ring.receiveShadow = true;
    this.labels.add(ring);
    this.desk.add(this.labels);
  }
  private drop(box: Object3D) { box.removeFromParent(); this.touch.splice(this.touch.indexOf(box), 1); }

  /** The button goes down. */
  dip(id: string) { const key = this.keys.get(id); if (key) { key.dip.value = Math.max(key.dip.value, 0.4); key.dip.kick(16); } }
  /** The levers stand as the stage says. */
  levers(on: Record<string, boolean>) {
    for (const [id, pull] of this.pulls) {
      const next = Boolean(on[id]);
      if (next === pull.on) continue;
      pull.on = next;
      if (pull.spring && next) { this.pull(id); continue; }
      pull.tilt.goal = next && !pull.spring ? 0.72 : -0.62;
      pull.grow.kick(3);
      this.swing.kick(0.8);
    }
  }
  /** A lever that comes back. */
  pull(id: string) {
    const pull = this.pulls.get(id);
    if (!pull?.spring) return;
    pull.tilt.goal = 0.8;
    this.bench.show.after(0.32, () => { pull.tilt.goal = -0.62; });
  }
  /** What a pointer is over. */
  over(key: string | null) { this.hover = key; }

  /** New paint and Quill's sticker, or the old look. */
  paint(fresh: boolean, now: boolean) {
    if (fresh === this.fresh && !now) return;
    const { show, paints } = this.bench;
    this.fresh = fresh;
    show.drop(this.band);
    this.tag.visible = !fresh;
    if (now || show.still) { this.blue.value = paints.fresh.value = fresh ? 1 : 0; this.sticker.visible = fresh; this.sticker.scale.setScalar(1); return; }
    const from = this.blue.value;
    show.run(this.band, 0.9, (t) => { this.blue.value = mix(from, fresh ? 1 : 0, t); paints.fresh.value = this.blue.value; });
    if (!fresh) { this.sticker.visible = false; this.swing.kick(5); return; }
    show.after(0.55, () => {
      this.sticker.visible = true;
      show.run(this.sticker, 0.2, (t) => { this.sticker.scale.setScalar(mix(2.4, 1, t * t)); this.sticker.position.y = mix(0.7, 0.014, t * t); }, () => this.bump(1.4));
    });
  }

  /** Something heavy landed: loose things swing. */
  bump(hard: number) { this.swing.kick(hard * 1.6); }

  /** The brush runs over the table. `each` is told where it is. */
  sweep(each: (x: number) => void, end: () => void) {
    this.brush.visible = true;
    this.bench.show.run(this.brush, 0.5, (t) => {
      const x = mix(-3.2, 3.3, t);
      this.brush.position.set(x, Math.max(0, Math.abs(t - 0.5) * 2 - 0.86) * 3, 0);
      this.brush.rotation.z = -0.16;
      each(x);
    }, () => { this.brush.visible = false; end(); });
  }

  update(dt: number, time: number, lit: number | null, alarm: boolean) {
    const { bench } = this;
    for (const [id, { thing, dip, grow, r, wide }] of this.keys) {
      grow.goal = this.hover === id ? 1.09 : 1;
      const down = clamp(dip.update(dt), -0.2, 1), g = grow.update(dt);
      thing.at.y = 0.035 + r * 0.1 - down * r * 0.36;
      thing.size = r * g;
      thing.wide = wide;
    }
    for (const pull of this.pulls.values()) {
      pull.grow.goal = this.hover !== null && pull.box.userData.key === this.hover ? 1.12 : 1;
      pull.thing.turn.x = pull.tilt.update(dt);
      pull.thing.size = pull.grow.update(dt);
      const glow = clamp((pull.tilt.value + 0.62) / 1.3);
      const beat = pull.on && !pull.spring ? 0.75 + 0.25 * Math.sin(time * 6) : glow;
      bench.lights.put(pull.led.x, pull.led.y, pull.led.z, 0.55, 0.32, WARM, beat * bench.paints.power.value);
    }
    LAMPS.forEach((_, i) => {
      const on = lit === null ? (alarm ? (Math.floor(time * 6 + i) % 2 ? 0.75 : 0.1) : 0.42) * bench.paints.power.value : i < lit ? 1 : 0;
      if (lit !== null && on === 1 && this.lit[i] < 0.5) { this.pops[i].kick(16); bench.puffs.spray({ at: [LAMPS[i], 0.12, 1.4], count: 9, color: ['#ffd97a', '#fff6e0'], speed: 0.7, up: 1.1, size: 0.02, long: 0.6 }); }
      this.lit[i] = mix(this.lit[i], on, 1 - Math.exp(-14 * dt));
      const glow = this.lit[i];
      bench.lights.put(LAMPS[i], 0.085, 1.4, this.pops[i].update(dt) * 1.25, 0.45 + glow * 0.5, WARM, glow);
    });
    this.spun += dt * this.turning * 5.2;
    this.crank.rotation.y = -this.spun + (this.hover === 'again' ? Math.sin(time * 9) * 0.12 : 0);
    this.tag.rotation.y = this.swing.update(dt) * 0.12 + Math.sin(time * 0.9) * 0.02;
    this.knobs.draw();
    this.sticks.draw();
  }
  /** The middle of a lamp, for anyone who wants to look at it. */
  lamp(i: number, out: Vector3) { return out.set(LAMPS[i], BOARD + 0.1, 1.4); }
}
