import { Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, MeshBasicMaterial, Object3D, SphereGeometry, type BufferGeometry, type Material } from 'three';

interface Puff { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; long: number; size: number; grow: number; fall: number; spin: number }
export interface Spray { at: [number, number, number]; count: number; color: string | string[]; speed?: number; up?: number; size?: number; grow?: number; fall?: number; long?: number; spread?: number }

/** One pool of small flying bits: dust, sparks, confetti, water. One draw call for all of them. */
export class Puffs {
  readonly mesh: InstancedMesh;
  private all: Puff[] = [];
  private free = 0;
  private dummy = new Object3D();
  private paint = new Color();

  constructor(private most = 160, geometry: BufferGeometry = new SphereGeometry(1, 7, 5), material: Material = new MeshBasicMaterial({ transparent: true, opacity: 0.85 })) {
    this.mesh = new InstancedMesh(geometry, material, most);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(most * 3).fill(1), 3);
    this.mesh.frustumCulled = false;
    this.dummy.scale.setScalar(0);
    this.dummy.updateMatrix();
    for (let i = 0; i < most; i++) { this.mesh.setMatrixAt(i, this.dummy.matrix); this.all.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, long: 1, size: 0, grow: 0, fall: 0, spin: 0 }); }
    this.mesh.visible = false;
  }

  spray({ at, count, color, speed = 1, up = 1, size = 0.05, grow = 0, fall = 6, long = 0.7, spread = 0.05 }: Spray) {
    const colors = Array.isArray(color) ? color : [color];
    for (let n = 0; n < count; n++) {
      const i = this.free;
      this.free = (this.free + 1) % this.most;
      const angle = Math.random() * Math.PI * 2, push = speed * (0.4 + Math.random() * 0.8);
      Object.assign(this.all[i], {
        x: at[0] + (Math.random() - 0.5) * spread, y: at[1] + Math.random() * spread, z: at[2] + (Math.random() - 0.5) * spread,
        vx: Math.cos(angle) * push, vz: Math.sin(angle) * push, vy: up * (0.5 + Math.random() * 0.8),
        long: long * (0.6 + Math.random() * 0.6), life: 0.0001, size: size * (0.6 + Math.random() * 0.8), grow, fall, spin: (Math.random() - 0.5) * 14,
      });
      this.mesh.setColorAt(i, this.paint.set(colors[n % colors.length]));
    }
    this.mesh.instanceColor!.needsUpdate = true;
    this.mesh.visible = true;
  }

  update(dt: number) {
    if (!this.mesh.visible) return;
    let alive = false;
    this.all.forEach((puff, i) => {
      if (!puff.life) return;
      puff.life += dt;
      const part = puff.life / puff.long;
      if (part >= 1) { puff.life = 0; this.dummy.scale.setScalar(0); } else {
        alive = true;
        puff.vy -= puff.fall * dt;
        puff.x += puff.vx * dt; puff.y += puff.vy * dt; puff.z += puff.vz * dt;
        if (puff.fall > 2 && puff.y < 0.02) { puff.y = 0.02; puff.vy *= -0.4; puff.vx *= 0.7; puff.vz *= 0.7; }
        this.dummy.position.set(puff.x, puff.y, puff.z);
        this.dummy.rotation.set(puff.life * puff.spin, puff.life * puff.spin * 0.7, 0);
        this.dummy.scale.setScalar(puff.size * (1 + puff.grow * part) * (1 - part * part));
      }
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.visible = alive;
  }
}
