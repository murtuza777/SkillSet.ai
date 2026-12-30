import { DoubleSide, DynamicDrawUsage, Euler, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshStandardMaterial, PlaneGeometry, Quaternion, Vector3 } from 'three';

import { bitsPaint } from './bits-paint';
import type { Glow } from './paint';
import { makeBall } from './room';
import { drawn } from './shapes';

interface Flight {
  used: boolean; ball: boolean; stays: boolean;
  from: Vector3; to: Vector3;
  /** Seconds since the throw. Below zero it still waits for its turn. */
  time: number; long: number; high: number; spin: number; turn: number; size: number;
  land?: () => void;
}
interface Throw { from: Vector3; to: Vector3; delay?: number; long?: number; high?: number; stays?: boolean; ball?: boolean; turn?: number; size?: number; land?: () => void }

const MOST = 22;
const BALLS = 6;

/** Paper that flies: from you to Quill, from Scout to the table, from Quill into the basket. */
export class Papers {
  readonly group = new Group();
  private sheets: InstancedMesh;
  private balls: InstancedMesh;
  private all: Flight[] = [];
  private at = new Vector3();
  private turned = new Quaternion();
  private angles = new Euler();
  private grown = new Vector3();
  private matrix = new Matrix4();
  still = false;

  constructor(glow: Glow, shadow: boolean) {
    const lines = drawn(96, 128, (pen) => {
      pen.fillStyle = '#fff8e6';
      pen.fillRect(0, 0, 96, 128);
      pen.fillStyle = '#ffc83d';
      pen.fillRect(12, 12, 34, 9);
      pen.fillStyle = '#5b7288';
      [66, 72, 58, 70, 40, 68, 74, 52].forEach((long, i) => pen.fillRect(12, 32 + i * 11, long, 4));
    });
    // A sheet is never flat while it flies: it bows like a sail.
    const sheet = new PlaneGeometry(0.42, 0.56, 4, 6).rotateX(-Math.PI / 2);
    const { position } = sheet.attributes;
    for (let i = 0; i < position.count; i++) position.setY(i, 0.5 * position.getX(i) ** 2 + 0.16 * Math.max(0, position.getZ(i)) ** 2);
    sheet.computeVertexNormals();
    this.sheets = new InstancedMesh(sheet, new MeshStandardMaterial({ map: lines, side: DoubleSide, roughness: 0.9, emissive: '#fff1d2', emissiveMap: lines, emissiveIntensity: 0.12 }), MOST);
    this.balls = new InstancedMesh(makeBall(), bitsPaint(glow, { roughness: 0.9 }), BALLS);
    for (const mesh of [this.sheets, this.balls]) {
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.castShadow = shadow;
      mesh.visible = false;
      this.group.add(mesh);
    }
    this.sheets.instanceColor = new InstancedBufferAttribute(new Float32Array(MOST * 3).fill(1), 3);
    for (let i = 0; i < MOST + BALLS; i++) this.all.push({ used: false, ball: i >= MOST, stays: false, from: new Vector3(), to: new Vector3(), time: 0, long: 1, high: 1, spin: 0, turn: 0, size: 1 });
  }

  /** Throws one thing. It says when it lands. */
  fly({ from, to, delay = 0, long = 0.62, high = 0.9, stays = false, ball = false, turn = 0, size = 1, land }: Throw) {
    // The oldest paper on the table makes room when everything is in use.
    const free = this.all.find((one) => one.ball === ball && !one.used) ?? this.all.find((one) => one.ball === ball && one.time > one.long);
    if (!free) { land?.(); return; }
    free.used = true;
    free.from.copy(from);
    free.to.copy(to);
    Object.assign(free, { time: this.still ? long : -delay, long, high, stays, turn, size, spin: 5 + Math.random() * 4, land });
  }

  /** The table is swept. */
  clear() { for (const one of this.all) if (one.stays && one.time >= one.long) one.used = false; }

  update(dt: number) {
    let [sheets, balls] = [false, false];
    this.all.forEach((one, i) => {
      const mesh = one.ball ? this.balls : this.sheets;
      if (one.used) {
        one.time += dt;
        if (one.ball) balls = true; else sheets = true;
      }
      const t = Math.min(1, Math.max(0, one.time / one.long));
      if (one.used && one.time >= one.long) {
        const { land } = one;
        one.land = undefined;
        if (!one.stays) one.used = false;
        land?.();
      }
      const seen = one.used && one.time >= 0;
      // Fast out of the hand, slow over the top, fast down.
      const part = t * 0.72 + t * t * (3 - 2 * t) * 0.28;
      this.at.lerpVectors(one.from, one.to, part);
      this.at.y += 4 * one.high * part * (1 - part);
      const wild = one.ball ? 1 : Math.sin(part * Math.PI);
      if (one.ball) this.angles.set(t * one.spin * 1.6, t * one.spin, 0);
      else this.angles.set(wild * (Math.sin(t * one.spin) * 0.7 - 0.9), one.turn + (1 - part) * one.spin * 0.5, wild * Math.sin(t * one.spin * 1.4 + i) * 0.6);
      this.turned.setFromEuler(this.angles);
      const shrink = one.stays ? 1 : 1 - 0.75 * Math.max(0, (part - 0.82) / 0.18);
      this.grown.setScalar(seen ? one.size * shrink * Math.min(1, 0.4 + t * 5) : 0);
      // A paper that lies on the table is flat again.
      if (one.stays && t === 1) this.grown.y = 0.12;
      mesh.setMatrixAt(one.ball ? i - MOST : i, this.matrix.compose(this.at, this.turned, this.grown));
    });
    for (const [mesh, some] of [[this.sheets, sheets], [this.balls, balls]] as const) {
      if (some || mesh.visible) mesh.instanceMatrix.needsUpdate = true;
      mesh.visible = some;
    }
  }
}
