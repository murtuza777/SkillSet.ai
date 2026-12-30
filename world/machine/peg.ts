import { CapsuleGeometry, CylinderGeometry, Group, Mesh, SphereGeometry, TorusGeometry, Vector3 } from 'three';

import { build, turned, type Bit } from '../shapes';
import { CREAM, INK, METAL, type Paints } from './paint';
import { block, chance, mix, Spring } from './tools';

/** A wooden peg doll. Peg dolls do the work inside the client's app: they stamp, count, and fall asleep. */
export class Peg {
  readonly group = new Group();
  /** Everything above the floor: hops and leans. */
  readonly body = new Group();
  readonly head = new Group();
  private lids = new Group();
  private arm = new Group();
  /** 0 awake, 1 eyes shut. */
  private shut = new Spring(0, 0, 220, 24);
  private lean = new Spring(0, 0, 160, 9);
  private high = new Spring(1, 1, 420, 14);
  private raise = new Spring(0, 0, 300, 15);
  /** Something to look at, in the space of this doll's parent. */
  look: Vector3 | null = null;
  asleep = false;
  /** Seconds the eyes stay shut on purpose. */
  blind = 0;
  walking = false;
  private pupils: Mesh;
  private seed = Math.random() * 10;
  private up = 0;

  constructor(paints: Paints, coat: string, hat: 'cap' | 'visor' | 'night' | 'bow') {
    const skin = '#f0c493';
    const body = new Mesh(build([
      [turned([[0, 0], [0.12, 0], [0.13, 0.03], [0.118, 0.12], [0.085, 0.235], [0.05, 0.27], [0, 0.275]], 18), coat],
      [new TorusGeometry(0.108, 0.012, 5, 18), CREAM, { at: [0, 0.075, 0], turn: [Math.PI / 2, 0, 0] }],
      [new SphereGeometry(0.014, 6, 5), CREAM, { at: [0, 0.17, 0.105] }],
      [new SphereGeometry(0.014, 6, 5), CREAM, { at: [0, 0.12, 0.119] }],
    ]), paints.toy);
    const hats: Record<typeof hat, Bit[]> = {
      cap: [[new SphereGeometry(0.122, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2.3), coat, { at: [0, 0.03, -0.008] }], [block(0.17, 0.018, 0.09, 0.008), coat, { at: [0, 0.055, 0.115], turn: [0.16, 0, 0] }]],
      visor: [[new SphereGeometry(0.121, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2.5), '#2b8c86', { at: [0, 0.022, -0.02] }], [new CylinderGeometry(0.13, 0.14, 0.012, 16, 1, false, -1.1, 2.2), '#5fd6b0', { at: [0, 0.075, 0.03], turn: [-0.12, 0, 0] }]],
      night: [[new CylinderGeometry(0.03, 0.124, 0.15, 14), coat, { at: [0, 0.115, -0.005] }], [new SphereGeometry(0.035, 8, 6), CREAM, { at: [0, 0.2, -0.005] }], [new TorusGeometry(0.12, 0.02, 5, 18), CREAM, { at: [0, 0.045, 0], turn: [Math.PI / 2, 0, 0] }]],
      bow: [[new SphereGeometry(0.123, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2.1), '#5a3a2a', { at: [0, 0.012, -0.012] }], [new SphereGeometry(0.052, 8, 6), '#5a3a2a', { at: [0, 0.13, -0.05] }]],
    };
    const face = new Mesh(build([
      [new SphereGeometry(0.115, 18, 12), skin],
      ...hats[hat],
      [new SphereGeometry(0.041, 12, 8), '#ffffff', { at: [-0.044, 0.004, 0.09] }],
      [new SphereGeometry(0.041, 12, 8), '#ffffff', { at: [0.044, 0.004, 0.09] }],
      [new SphereGeometry(0.018, 8, 6), '#e59a77', { at: [0, -0.032, 0.115] }],
      [new CapsuleGeometry(0.006, 0.03, 2, 5), INK, { at: [0, -0.064, 0.098], turn: [0, 0, Math.PI / 2] }],
    ]), paints.toy);
    this.pupils = new Mesh(build([
      [new SphereGeometry(0.021, 8, 6), INK, { at: [-0.044, 0.004, 0.122] }],
      [new SphereGeometry(0.021, 8, 6), INK, { at: [0.044, 0.004, 0.122] }],
    ]), paints.toy);
    const lids = new Mesh(build([
      [new SphereGeometry(0.047, 12, 6, 0, Math.PI * 2, 0, Math.PI / 1.9), '#dba877', { at: [-0.044, 0, 0] }],
      [new SphereGeometry(0.047, 12, 6, 0, Math.PI * 2, 0, Math.PI / 1.9), '#dba877', { at: [0.044, 0, 0] }],
    ]), paints.toy);
    this.lids.add(lids);
    this.lids.position.set(0, 0.004, 0.09);
    this.head.add(face, this.pupils, this.lids);
    this.head.position.y = 0.355;
    // One arm with a stamp. It comes down when he says yes.
    const stamp = new Mesh(build([
      [new CapsuleGeometry(0.026, 0.09, 3, 8), coat, { at: [0, -0.05, 0] }],
      [new SphereGeometry(0.03, 8, 6), skin, { at: [0, -0.12, 0] }],
      [new CylinderGeometry(0.014, 0.014, 0.07, 6), '#b77b4c', { at: [0, -0.145, 0.02] }],
      [new CylinderGeometry(0.035, 0.035, 0.026, 10), '#d9a24a', { at: [0, -0.19, 0.02] }, METAL],
    ]), paints.toy);
    this.arm.add(stamp);
    this.arm.position.set(0.105, 0.22, 0.02);
    this.body.add(body, this.head, this.arm);
    this.group.add(this.body);
    for (const part of [body, face, stamp]) part.castShadow = true;
  }

  nod() { this.lean.kick(5); }
  hop() { this.high.kick(9); }
  stamp() { this.raise.set(2.3); this.raise.goal = 0; this.high.kick(-4); }
  jolt() { this.high.kick(12); this.lean.kick(-6); }

  update(dt: number, time: number) {
    this.blind = Math.max(0, this.blind - dt);
    const blink = chance(Math.floor(time * 0.42 + this.seed)) > 0.35 && (time * 0.42 + this.seed) % 1 < 0.045;
    this.shut.goal = this.asleep || this.blind > 0 || blink ? 1 : 0;
    const shut = this.shut.update(dt);
    this.lids.rotation.x = mix(-1.35, 0.62, Math.min(1.05, shut));
    this.lean.goal = this.asleep ? 0.42 + 0.05 * Math.sin(time * 1.6) : 0;
    const lean = this.lean.update(dt);
    const high = this.high.update(dt);
    const step = this.walking ? Math.abs(Math.sin(time * 15)) : 0;
    this.body.position.y = step * 0.045;
    this.body.rotation.z = this.walking ? Math.sin(time * 15) * 0.13 : 0;
    const breath = 1 + (this.asleep ? 0.035 : 0.012) * Math.sin(time * (this.asleep ? 1.6 : 2.6) + this.seed);
    const tall = high * breath;
    this.body.scale.set(1 / Math.sqrt(Math.max(0.3, tall)), tall, 1 / Math.sqrt(Math.max(0.3, tall)));
    this.arm.rotation.x = -this.raise.update(dt);
    let across = Math.sin(time * 0.5 + this.seed) * 0.25, up = 0;
    if (this.look && !this.asleep) {
      const { position, rotation } = this.group;
      const x = this.look.x - position.x, z = this.look.z - position.z, y = this.look.y - position.y - 0.36;
      across = Math.max(-1.1, Math.min(1.1, Math.atan2(x, z) - rotation.y));
      up = Math.max(-0.6, Math.min(0.6, Math.atan2(y, Math.hypot(x, z))));
    }
    const slow = 1 - Math.exp(-9 * dt);
    this.head.rotation.y = mix(this.head.rotation.y, across * 0.75, slow);
    this.pupils.position.x = mix(this.pupils.position.x, across * 0.014, slow);
    this.pupils.position.y = mix(this.pupils.position.y, up * 0.022, slow);
    this.up = mix(this.up, up * 0.5, slow);
    // The camera looks from above, so they look up a little.
    this.head.rotation.x = lean - this.up - 0.2;
  }
}
