import { ConeGeometry, CylinderGeometry, Group, MathUtils, Mesh, Vector3, type PerspectiveCamera, type SpotLight } from 'three';

import { bitsPaint } from './bits-paint';
import type { Glow } from './paint';
import { beamPaint } from './room-light';
import { box, build, turned } from './shapes';

/** Your torch in a power cut. It sticks into the picture from below, and the light goes where you point. */
export class Torch {
  readonly group = new Group();
  private beam: Mesh;
  private hand = new Vector3();
  private aim = new Vector3(0, 1.2, 0);
  private side = new Vector3();
  private up = new Vector3();
  private ahead = new Vector3();
  /** 0 is off, 1 is on. It blinks twice before it stays on. */
  level = 0;
  private lit = 0;

  constructor(glow: Glow) {
    // Its own light never dies with the house.
    const own: Glow = { ...glow, power: { value: 1 } };
    const body = new Mesh(build([
      [new CylinderGeometry(0.1, 0.1, 0.62, 16), '#ffc83d', { turn: [Math.PI / 2, 0, 0], at: [0, 0, -0.32] }],
      [new CylinderGeometry(0.106, 0.106, 0.05, 16), '#26323a', { turn: [Math.PI / 2, 0, 0], at: [0, 0, -0.14] }],
      [new CylinderGeometry(0.106, 0.106, 0.05, 16), '#26323a', { turn: [Math.PI / 2, 0, 0], at: [0, 0, -0.56] }],
      [turned([[0.1, 0], [0.12, 0.05], [0.19, 0.17], [0.2, 0.24], [0.17, 0.24], [0.1, 0.1]], 20), '#f2b930', { turn: [Math.PI / 2, 0, 0] }],
      [new CylinderGeometry(0.165, 0.165, 0.012, 20), '#fff0c8', { turn: [Math.PI / 2, 0, 0], at: [0, 0, 0.19] }, 5],
      [box(0.07, 0.05, 0.13, 0.02, 1), '#e4503a', { at: [0, 0.11, -0.3] }],
    ]), bitsPaint(own, { roughness: 0.42, emissive: '#ffc83d', emissiveIntensity: 0.16 }));
    // A cone of length 1: it is stretched to where the light falls.
    this.beam = new Mesh(new ConeGeometry(1, 1, 28, 6, true).rotateX(-Math.PI / 2).translate(0, 0, 0.5), beamPaint('#ffd9a0', 0.16, glow.time));
    this.beam.frustumCulled = false;
    this.beam.renderOrder = 7;
    this.group.add(body, this.beam);
    this.group.visible = false;
  }

  /** `light` is the one spot light of the room. `spot` is where the pointer is, or where the torch wanders by itself. */
  update(dt: number, time: number, on: boolean, camera: PerspectiveCamera, far: number, spot: Vector3, light: SpotLight, still: boolean) {
    this.lit = on ? this.lit + dt : 0;
    const blink = this.lit < 0.05 ? 0.8 : this.lit < 0.12 ? 0 : this.lit < 0.17 ? 0.6 : this.lit < 0.24 ? 0.1 : 1;
    this.level = on ? (still ? 1 : blink) : 0;
    this.group.visible = on;
    if (!on) { this.aim.copy(spot); return; }
    this.aim.lerp(spot, 1 - Math.exp(-(still ? 30 : 9) * dt));

    camera.matrixWorld.extractBasis(this.side, this.up, this.ahead);
    // On a tall screen there is less room at the sides, so the torch comes in from the middle.
    const reach = far * 0.36;
    const high = Math.tan(MathUtils.degToRad(camera.fov) / 2) * reach;
    const wide = high * camera.aspect;
    const { offsetX = 0, offsetY = 0, fullWidth = 1, fullHeight = 1 } = camera.view ?? {};
    this.hand.copy(camera.position).addScaledVector(this.ahead, -reach)
      .addScaledVector(this.side, wide * ((camera.aspect < 1 ? 0.62 : -0.62) + (2 * offsetX) / fullWidth) + Math.sin(time * 1.3) * 0.01 * reach)
      .addScaledVector(this.up, high * ((camera.aspect < 1 ? 0.1 : -0.86) - (2 * offsetY) / fullHeight) + Math.sin(time * 1.7) * 0.01 * reach);
    const { group } = this;
    group.position.copy(this.hand);
    group.lookAt(this.aim);
    const size = high * 0.42;
    group.scale.setScalar(size);
    const long = this.hand.distanceTo(this.aim);
    const angle = 0.19;
    this.beam.scale.set(Math.tan(angle) * long / size, Math.tan(angle) * long / size, (long * 0.94) / size);
    (this.beam.material as ReturnType<typeof beamPaint>).uniforms.strength.value = 0.13 * this.level;

    light.position.copy(this.hand);
    light.target.position.copy(this.aim);
    light.color.set('#ffdca0');
    light.angle = angle;
    light.penumbra = 0.5;
    // As bright at the other end of the room as it is near you.
    light.decay = 1;
    light.intensity = 8.5 * long * this.level;
  }
}
