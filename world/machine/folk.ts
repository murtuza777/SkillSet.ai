import { CanvasTexture, Color, CylinderGeometry, Mesh, MeshStandardMaterial, SRGBColorSpace, Vector3 } from 'three';

import { isSkinned } from '../assets';
import { Figure } from '../people';
import { build, turned } from '../shapes';
import type { Person } from '../stage';
import type { Bench } from './family';
import { CREAM } from './paint';
import { smooth, Spring } from './tools';

/** How big people are on the table. */
export const SMALL = 0.27;

/** Gives the clothes of somebody another colour: the colour says who they are on this table. */
const dress = (figure: Figure, fields: [number, number][], color: string) => {
  figure.group.traverse((node) => {
    if (!isSkinned(node) || !node.name.startsWith('body_')) return;
    const old = node.material as MeshStandardMaterial;
    const from = old.map!.image as HTMLCanvasElement;
    const canvas = document.createElement('canvas');
    canvas.width = from.width;
    canvas.height = from.height;
    const pen = canvas.getContext('2d')!;
    pen.drawImage(from, 0, 0);
    const [wide, high] = [canvas.width / 8, canvas.height / 4];
    const dark = `#${new Color(color).multiplyScalar(0.55).getHexString()}`;
    for (const [i, j] of fields) {
      const fill = pen.createLinearGradient(0, j * high, 0, (j + 1) * high);
      fill.addColorStop(0, color);
      fill.addColorStop(1, dark);
      pen.fillStyle = fill;
      pen.fillRect(i * wide, j * high, wide, high);
    }
    const picture = new CanvasTexture(canvas);
    picture.flipY = false;
    picture.colorSpace = SRGBColorSpace;
    node.material = new MeshStandardMaterial({ map: picture, roughness: 0.8 });
  });
};

/** A small person on a round base, like in a board game. The base has their colour. */
export class Folk {
  readonly figure: Figure;
  readonly at = new Vector3();
  private high = new Spring(1, 1, 300, 12);
  private base: Mesh;
  private grown = 1;
  /** Where the base is not wanted: on a chair. */
  sits = false;
  seen = true;

  constructor(private bench: Bench, person: Person, readonly color: string, clothes = false) {
    this.figure = new Figure(bench.kit.assets, person);
    if (clothes) dress(this.figure, [[0, 1], [1, 1]], color);
    this.base = new Mesh(build([
      [turned([[0, 0], [0.62, 0], [0.62, 0.08], [0.52, 0.15], [0, 0.15]], 22), color],
      [new CylinderGeometry(0.5, 0.5, 0.02, 20), CREAM, { at: [0, 0.15, 0] }],
    ]), bench.paints.toy);
    this.base.castShadow = true;
    this.figure.group.add(this.base);
    this.figure.group.scale.setScalar(SMALL);
  }
  get group() { return this.figure.group; }

  stand(spot: Vector3, turn = 0) { this.bench.show.drop(this); this.at.copy(spot); this.group.rotation.set(0, turn, 0); this.sits = false; this.figure.play('Idle'); }
  /** Runs along a curve over `via`. Without movement: is simply there. */
  go(to: Vector3, via: Vector3 | null, long: number, turn: number, end?: () => void) {
    const { show } = this.bench;
    show.finish(this);
    const from = this.at.clone(), start = this.group.rotation.y;
    this.sits = false;
    if (show.still) { this.stand(to, turn); this.grow(true); end?.(); return; }
    const far = from.distanceTo(to) + (via ? 0.2 : 0);
    const speed = far / Math.max(0.1, long);
    this.figure.play(speed > 1.4 ? 'Running_A' : 'Walking_A', 0.1, Math.min(2.2, Math.max(0.9, speed * (speed > 1.4 ? 0.62 : 1.5))));
    const middle = via ?? from.clone().lerp(to, 0.5);
    const before = new Vector3();
    show.run(this, long, (t) => {
      const u = t < 0.12 ? (t * t) / 0.24 : t - 0.06 + Math.max(0, t - 0.88) * 0.5;
      const w = Math.min(1, u), v = 1 - w;
      before.copy(this.at);
      this.at.set(v * v * from.x + 2 * v * w * middle.x + w * w * to.x, v * v * from.y + 2 * v * w * middle.y + w * w * to.y, v * v * from.z + 2 * v * w * middle.z + w * w * to.z);
      const dx = this.at.x - before.x, dz = this.at.z - before.z;
      const way = Math.hypot(dx, dz) > 0.0004 ? Math.atan2(dx, dz) : t === 0 ? start : this.group.rotation.y;
      this.group.rotation.y = this.group.rotation.y + near(way - this.group.rotation.y) * 0.3;
    }, () => {
      this.at.copy(to);
      this.figure.play('Idle', 0.15);
      const last = this.group.rotation.y;
      show.run(this, 0.2, (t) => { this.group.rotation.y = last + near(turn - last) * smooth(t); });
      end?.();
    });
  }
  sit(spot: Vector3, turn: number) { this.bench.show.drop(this); this.at.copy(spot); this.group.rotation.set(0, turn, 0); this.sits = true; this.figure.play('Sit_Chair_Idle', 0.12); this.high.kick(-6); }
  hop(hard = 1) { this.high.kick(8 * hard); }
  /** Comes out of nothing, or goes back there. */
  grow(seen: boolean) {
    if (this.seen === seen) return;
    this.seen = seen;
    const { show } = this.bench;
    if (show.still) { this.grown = seen ? 1 : 0; return; }
    const from = this.grown, to = seen ? 1 : 0;
    show.run(this.base, seen ? 0.34 : 0.2, (t) => { this.grown = from + (to - from) * smooth(t); if (seen && t > 0.6) this.grown = 1 + Math.sin((t - 0.6) * 7.85) * 0.14; }, () => { this.grown = to; });
  }
  now(seen: boolean) { this.seen = seen; this.grown = seen ? 1 : 0; this.bench.show.drop(this.base); }

  update(dt: number, time: number) {
    const { group } = this;
    group.visible = this.grown > 0.01;
    this.base.visible = !this.sits;
    if (!group.visible) return;
    const tall = this.high.update(dt), size = SMALL * this.grown;
    group.position.copy(this.at);
    group.position.y += this.sits ? 0 : 0.14 * size;
    group.scale.set(size / Math.sqrt(Math.max(0.4, tall)), size * tall, size / Math.sqrt(Math.max(0.4, tall)));
    this.figure.update(dt, time);
    if (!this.sits) this.bench.blobs.put(this.at.x, 0, this.at.z, 0.5 * this.grown);
  }
}
const near = (turn: number) => Math.atan2(Math.sin(turn), Math.cos(turn));
