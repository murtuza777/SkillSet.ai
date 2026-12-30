import { Color, CylinderGeometry, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, ShaderMaterial, Vector3 } from 'three';

import { mix } from './tools';

/** One span of wire between two posts. */
export interface Wire {
  from: Vector3;
  to: Vector3;
  /** How deep it hangs in the middle. */
  sag: number;
  /** Where something hangs on it, 0 to 1, and how heavy it is. */
  load: number;
  heavy: number;
  /** 0 is dead, 1 is alive. A dead wire is dark and hangs low. */
  alive: number;
  color: string;
  /** A light that runs along it, 0 to 1. Below 0: none. */
  spark: number;
  /** Seconds since it was plucked. */
  pluck: number;
}

const GLSL = `
  attribute vec3 a, b; attribute vec4 how; attribute vec4 more;
  varying float vAlong, vUp; varying vec4 vHow, vMore; varying vec3 vPaint;
  uniform float time;
  void main() {
    float t = position.x;
    float dead = 1.0 - how.w;
    float sag = how.x * (1.0 + dead * 1.6) * 4.0 * t * (1.0 - t);
    float dip = how.z * exp(-pow((t - how.y) / 0.16, 2.0)) * sin(3.1416 * clamp(t, 0.0, 1.0));
    float ring = sin(t * 9.42) * sin(more.y * 38.0) * exp(-more.y * 5.0) * 0.035;
    vec3 along = normalize(b - a);
    vec3 side = normalize(cross(along, vec3(0.0, 1.0, 0.0)));
    vec3 up = cross(side, along);
    vec3 at = mix(a, b, t) - vec3(0.0, sag + dip + ring, 0.0) + (side * position.z + up * position.y);
    vAlong = t; vUp = position.y / 0.013; vHow = how; vMore = more; vPaint = instanceColor;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
  }`;
const PAINT = `
  varying float vAlong, vUp; varying vec4 vHow, vMore; varying vec3 vPaint;
  uniform float power, time;
  void main() {
    vec3 color = mix(vec3(0.03, 0.05, 0.06), vPaint * (0.62 + 0.3 * vUp), 0.12 + 0.88 * vHow.w) * (0.3 + 0.7 * power);
    // Small lights keep running along a wire that works.
    float beads = smoothstep(0.86, 1.0, sin((vAlong * vMore.z - time * vMore.w) * 6.283)) * vHow.w * power;
    float spark = exp(-pow((vAlong - vMore.x) / 0.05, 2.0)) * step(0.0, vMore.x) * vHow.w;
    gl_FragColor = vec4(color + vPaint * (beads * 0.9 + spark * 3.0), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** All wires of a table in one go. Things ride on them. */
export class Wires {
  readonly mesh: InstancedMesh;
  private a: InstancedBufferAttribute;
  private b: InstancedBufferAttribute;
  private how: InstancedBufferAttribute;
  private more: InstancedBufferAttribute;
  private tint = new Color();

  constructor(readonly all: Wire[], private power: { value: number }) {
    const tube = new CylinderGeometry(0.013, 0.013, 1, 5, 18, true).rotateZ(-Math.PI / 2).translate(0.5, 0, 0);
    const n = all.length;
    const make = (size: number) => { const one = new InstancedBufferAttribute(new Float32Array(n * size), size); one.setUsage(DynamicDrawUsage); return one; };
    tube.setAttribute('a', (this.a = make(3)));
    tube.setAttribute('b', (this.b = make(3)));
    tube.setAttribute('how', (this.how = make(4)));
    tube.setAttribute('more', (this.more = make(4)));
    this.mesh = new InstancedMesh(tube, new ShaderMaterial({ vertexShader: GLSL, fragmentShader: PAINT, uniforms: { power, time: { value: 0 } } }), n);
    this.mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(n * 3), 3);
    this.mesh.frustumCulled = false;
    all.forEach((wire, i) => { this.a.setXYZ(i, ...wire.from.toArray()); this.b.setXYZ(i, ...wire.to.toArray()); this.mesh.setColorAt(i, this.tint.set(wire.color)); });
  }

  /** A spot on the wire. */
  point({ from, to, sag, load, heavy, alive }: Wire, t: number, out: Vector3) {
    out.lerpVectors(from, to, t);
    out.y -= sag * (1 + (1 - alive) * 1.6) * 4 * t * (1 - t) + heavy * Math.exp(-(((t - load) / 0.16) ** 2)) * Math.sin(Math.PI * t);
    return out;
  }

  update(dt: number, time: number) {
    (this.mesh.material as ShaderMaterial).uniforms.time.value = time;
    this.all.forEach((wire, i) => {
      wire.pluck = Math.min(9, wire.pluck + dt);
      wire.heavy = mix(wire.heavy, 0, 1 - Math.exp(-6 * dt));
      this.how.setXYZW(i, wire.sag, wire.load, wire.heavy, wire.alive);
      this.more.setXYZW(i, wire.spark, wire.pluck, 5, 1.1);
    });
    this.how.needsUpdate = this.more.needsUpdate = true;
  }
}
export const wire = (from: Vector3, to: Vector3, color: string, sag = 0.06): Wire => ({ from, to, sag, load: 0.5, heavy: 0, alive: 1, color, spark: -1, pluck: 9 });
