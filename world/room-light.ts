import { AdditiveBlending, BufferAttribute, Color, DirectionalLight, DoubleSide, DynamicDrawUsage, HemisphereLight, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, PointLight, Quaternion, Scene, ShaderMaterial, SpotLight, Vector3, type IUniform } from 'three';

import { drawn } from './shapes';

/**
 * The studio has five real lights and never more. Everything else that seems to shine is a soft
 * spot of colour on top of the picture: cheap, and it looks the same on a phone.
 */
export class Lights {
  /** The big warm one. In a power cut the same light is your torch, so there is only ever one shadow. */
  readonly key = new SpotLight('#ffc98a', 0, 40, 0.75, 0.8, 2);
  readonly sky = new HemisphereLight('#3f86a8', '#4a2c34', 0.8);
  readonly moon = new DirectionalLight('#6fb0ea', 0.8);
  /** The floor lamp by the armchair. In a power cut it stands behind the footlights that are on again. */
  readonly warm = new PointLight('#ffab57', 0, 11, 2);
  /** The lamp above the shelf, the alarm, or the other footlights. */
  readonly side = new PointLight('#ffab57', 0, 11, 2);

  constructor(scene: Scene, shadow: number) {
    this.moon.position.set(-9, 9, -5);
    const { key } = this;
    key.castShadow = shadow > 0;
    if (shadow) key.shadow.mapSize.setScalar(shadow);
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.03;
    key.shadow.radius = 2.5;
    key.shadow.camera.near = 1.5;
    scene.add(this.sky, this.moon, key, key.target, this.warm, this.side);
  }
}

/** Round soft lights that always look at the camera: bulbs, stars of light, tiny lamps on machines. One draw call. */
export class Glows {
  readonly mesh: Mesh;
  private spots: InstancedBufferAttribute;
  private colors: InstancedBufferAttribute;
  private base: Color[] = [];
  private geometry = new InstancedBufferGeometry();
  private count = 0;

  constructor(most: number) {
    const flat = new PlaneGeometry(1, 1);
    this.geometry.index = flat.index;
    this.geometry.setAttribute('position', flat.attributes.position as BufferAttribute);
    this.spots = new InstancedBufferAttribute(new Float32Array(most * 4), 4);
    this.colors = new InstancedBufferAttribute(new Float32Array(most * 3), 3);
    this.spots.setUsage(DynamicDrawUsage);
    this.colors.setUsage(DynamicDrawUsage);
    this.geometry.setAttribute('spot', this.spots);
    this.geometry.setAttribute('shine', this.colors);
    this.geometry.instanceCount = 0;
    this.mesh = new Mesh(this.geometry, new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false,
      vertexShader: `attribute vec4 spot; attribute vec3 shine; varying vec2 vAt; varying vec3 vShine;
        void main() { vAt = position.xy * 2.0; vShine = shine;
          vec4 p = viewMatrix * vec4(spot.xyz, 1.0);
          p.xyz += normalize(-p.xyz) * min(0.25, spot.w * 0.4);
          p.xy += position.xy * spot.w; gl_Position = projectionMatrix * p; }`,
      fragmentShader: `varying vec2 vAt; varying vec3 vShine;
        void main() { float d = length(vAt); if (d > 1.0) discard;
          float soft = pow(1.0 - d, 2.6) * 0.75 + smoothstep(0.2, 0.0, d) * 0.6;
          gl_FragColor = vec4(vShine * soft, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
  }

  add(at: Vector3 | [number, number, number], color: string, size: number, power = 1) {
    const n = this.count++;
    const [x, y, z] = at instanceof Vector3 ? [at.x, at.y, at.z] : at;
    this.spots.setXYZW(n, x, y, z, size);
    this.base.push(new Color(color));
    this.geometry.instanceCount = this.count;
    this.power(n, power);
    return n;
  }

  power(n: number, power: number) {
    const { r, g, b } = this.base[n];
    this.colors.setXYZ(n, r * power, g * power, b * power);
    this.colors.needsUpdate = true;
  }

  move(n: number, at: Vector3) { this.spots.setXYZ(n, at.x, at.y, at.z); this.spots.needsUpdate = true; }
}

/** Light that lies on a floor or a wall. One draw call for all of them. */
export class Pools {
  readonly mesh: InstancedMesh;
  private base: Color[] = [];
  private paint = new Color();
  private count = 0;

  constructor(most: number) {
    const soft = drawn(128, 128, (pen) => {
      const light = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
      for (const [at, value] of [[0, 1], [0.2, 0.72], [0.45, 0.32], [0.7, 0.1], [1, 0]]) light.addColorStop(at, `rgba(255,255,255,${value})`);
      pen.fillStyle = '#000';
      pen.fillRect(0, 0, 128, 128);
      pen.fillStyle = light;
      pen.fillRect(0, 0, 128, 128);
    });
    this.mesh = new InstancedMesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), most);
    this.mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(most * 3), 3);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  /** `face`: up from the floor, out of the back wall, or out of the left wall. */
  add(at: [number, number, number], face: 'floor' | 'back' | 'left', wide: number, high: number, color: string, power = 1) {
    const n = this.count++;
    const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), face === 'floor' ? new Vector3(0, 1, 0) : face === 'back' ? new Vector3(0, 0, 1) : new Vector3(1, 0, 0));
    this.mesh.setMatrixAt(n, new Matrix4().compose(new Vector3(...at), turn, new Vector3(wide, high, 1)));
    this.base.push(new Color(color));
    this.mesh.count = this.count;
    this.power(n, power);
    return n;
  }

  power(n: number, power: number) { this.mesh.setColorAt(n, this.paint.copy(this.base[n]).multiplyScalar(power)); this.mesh.instanceColor!.needsUpdate = true; }
}

/** The paint of a beam in dusty air: strong at the lamp, gone at the end, soft at its sides. */
export const beamPaint = (color: string, strength: number, dust: IUniform<number>) => new ShaderMaterial({
  transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
  uniforms: { color: { value: new Color(color) }, strength: { value: strength }, time: dust },
  vertexShader: `varying vec3 vWay, vFace; varying float vAlong; varying vec3 vSpot;
    void main() { vAlong = uv.y; vec4 p = modelViewMatrix * vec4(position, 1.0); vWay = normalize(-p.xyz); vFace = normalize(normalMatrix * normal); vSpot = position; gl_Position = projectionMatrix * p; }`,
  fragmentShader: `uniform vec3 color; uniform float strength, time; varying vec3 vWay, vFace, vSpot; varying float vAlong;
    void main() {
      float edge = pow(abs(dot(normalize(vWay), normalize(vFace))), 1.7);
      float haze = 0.86 + 0.14 * sin(vSpot.x * 3.1 + time * 0.5) * sin(vSpot.y * 2.3 - time * 0.4 + vSpot.z * 2.7);
      gl_FragColor = vec4(color * strength * edge * haze * pow(vAlong, 1.6), 1.0);
      #include <colorspace_fragment>
    }`,
});
