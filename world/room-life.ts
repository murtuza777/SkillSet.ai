import { AdditiveBlending, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Points, ShaderMaterial, SphereGeometry, TubeGeometry, Vector3 } from 'three';

import { bitsPaint } from './bits-paint';
import type { Glow } from './paint';
import type { Kit } from './place';
import { BEACON, buildRoom, CUP, FISH, FLOOR, FLOOR_LAMP, makeBeacon, makeBowl, makeCurtain, makePendant, makePhone, makePress, makeWing, PENDANT, PHONE, PRESS, SHELF, TABLE, WINDOW } from './room';
import { beamPaint, Glows, Pools } from './room-light';
import { drawn } from './shapes';

/** How bright a lamp is that stands this far from the table, 0 to 1. */
export type LevelAt = (far: number) => number;

const WARM = ['#ffb45c', '#ffc27a', '#ffb45c', '#7fd8c0', '#ffb45c', '#ffc27a', '#ff9a6b', '#ffb45c', '#8fb0ff'];

/** Everything in the studio that moves by itself: cloth, steam, a fish, dust, bulbs, a phone. */
export class RoomLife {
  readonly group = new Group();
  private glows = new Glows(150);
  private pools = new Pools(24);
  /** Lamps with their glow and their light on the wall: [kind, number, brightness, metres from the table]. */
  private lamps: ['glow' | 'pool', number, number, number][] = [];
  private bulbs: InstancedMesh;
  private bulbColors: Color[] = [];
  private bulbFar: number[] = [];
  private wings: Mesh[];
  private wingBang = 0;
  private curtainTime = { value: 0 };
  private gust = { value: 0 };
  private fish: Mesh;
  private phone: Mesh;
  private horn: Mesh;
  private ringing = 0;
  private dome: Mesh;
  private domePaint: MeshStandardMaterial;
  private beams = new Group();
  private alarm = 0;
  private beaconGlow: number;
  private moonPool: number[];
  private cone: Mesh;
  private pendant: Group = new Group();
  private roller: Mesh[];
  private wheel: Mesh;
  private pressed = 0;
  private press = new Group();
  private tape: Mesh;
  private dust: Points;
  private steam: Mesh;
  private paint = new Color();
  private haze: (level: number) => void;

  constructor(kit: Kit, private glow: Glow) {
    const room = buildRoom(kit, glow);
    this.haze = room.haze;
    const { paint } = room;
    const { quality } = kit;
    const add = (mesh: Mesh, shadow = false) => { mesh.castShadow = shadow && quality.shadows; mesh.receiveShadow = true; this.group.add(mesh); return mesh; };
    this.group.add(room.group, this.glows.mesh, this.pools.mesh);

    // A string of lights along both walls.
    const wire: Vector3[] = [];
    const spots: Vector3[] = [];
    const hang = (from: Vector3, to: Vector3, bulbs: number, low: number) => {
      for (let i = 0; i <= bulbs; i++) {
        const t = i / bulbs;
        const at = from.clone().lerp(to, t);
        at.y -= Math.sin(t * Math.PI) * low;
        wire.push(at);
        if (i < bulbs) spots.push(at.clone().setY(at.y - 0.07));
      }
    };
    const [left, back] = [-6.86, -4.46];
    hang(new Vector3(left, 3.98, 6.2), new Vector3(left, 3.98, 1), 9, 0.42);
    hang(new Vector3(left, 3.98, 1), new Vector3(left, 3.98, back), 9, 0.42);
    hang(new Vector3(left, 3.98, back), new Vector3(-2, 4.02, back), 8, 0.26);
    hang(new Vector3(-2, 4.02, back), new Vector3(3.55, 4.02, back), 10, 0.42);
    add(new Mesh(tintless(new TubeGeometry(new CatmullRomCurve3(wire), wire.length * 3, 0.014, 4)), new MeshStandardMaterial({ color: '#0f2029' })));
    this.bulbs = new InstancedMesh(new SphereGeometry(0.052, 8, 6), new MeshBasicMaterial(), spots.length);
    spots.forEach((at, n) => {
      const color = WARM[n % WARM.length];
      this.bulbs.setMatrixAt(n, new Matrix4().setPosition(at));
      this.bulbs.setColorAt(n, this.paint.set(color));
      this.bulbColors.push(new Color(color));
      const far = this.farFrom(at);
      this.bulbFar.push(far);
      this.lamps.push(['glow', this.glows.add(at, color, 0.62), 0.3, far]);
    });
    this.group.add(this.bulbs);

    // Lamps: a glow around the bulb and warm light on the wall and the floor near it.
    const lamp = (at: [number, number, number], size: number, power: number, color = '#ffb866') => this.lamps.push(['glow', this.glows.add(at, color, size), power, this.farFrom(new Vector3(...at))]);
    const pool = (at: [number, number, number], face: 'floor' | 'back' | 'left', wide: number, high: number, power: number, color = '#ff9d45') => this.lamps.push(['pool', this.pools.add(at, face, wide, high, color), power, this.farFrom(new Vector3(...at))]);
    lamp([FLOOR_LAMP.x, 2.42, FLOOR_LAMP.z], 2.6, 0.42);
    pool([-6.98, 2.4, FLOOR_LAMP.z], 'left', 4.6, 4.2, 0.5);
    pool([FLOOR_LAMP.x + 0.3, 0.02, FLOOR_LAMP.z], 'floor', 4.6, 4.6, 0.34);
    lamp([-2.62, 1.5 + FLOOR, -4.0], 1.5, 0.4);
    pool([-2.5, 1.7 + FLOOR, -4.58], 'back', 2.8, 2.3, 0.55);
    pool([-1.9, 1.012 + FLOOR, -3.8], 'floor', 2.2, 1.1, 0.35);
    // The strip of light above the jars.
    lamp([SHELF.x, 3.82, -4.2], 1.6, 0.35);
    pool([SHELF.x, 3.0, -4.58], 'back', 4.2, 3.4, 0.42);
    lamp([-1.9, 1.52 + FLOOR, -3.7], 1.3, 0.12, '#6fb0ff');
    // Moonlight on the floor under the window. It is always there, but you only notice it when the power goes.
    this.moonPool = [this.pools.add([-3.5, 0.02, -1.2], 'floor', 3, 2.6, '#4f8fd6', 0.2), this.pools.add([-4.05, FLOOR + 0.01, -3.1], 'floor', 2.6, 2, '#4f8fd6', 0.2)];

    // The lamps of the town, far behind the window. Too many to be real, so each is one soft dot.
    for (let i = 0; i < 46; i++) {
      const [a, b, c] = [(i * 0.6180) % 1, (i * 0.7548) % 1, (i * 0.5698) % 1];
      const at = new Vector3(-26 + a * 44, -5 + b * 4.8, -20 - c * 26);
      this.lamps.push(['glow', this.glows.add(at, ['#ffb45c', '#ffc98a', '#ff9d5c', '#ffd9a0', '#8fc4ff'][i % 5], 0.5 + c * 0.9), 0.55 + b * 0.5, 9 + c * 6]);
    }

    this.pendant.position.copy(PENDANT);
    const hat = new Mesh(makePendant(), bitsPaint(glow, { roughness: 0.35, side: DoubleSide }));
    this.pendant.add(hat);
    this.cone = new Mesh(new CylinderGeometry(0.6, 3.5, 3.9, 40, 6, true).translate(0, -1.95, 0), beamPaint('#ffb45e', 0.1, glow.time));
    this.cone.renderOrder = 5;
    this.pendant.add(this.cone);
    this.group.add(this.pendant);
    lamp([PENDANT.x, PENDANT.y + 0.02, PENDANT.z], 2.4, 0.5);

    const wing = makeWing();
    this.wings = [0, 1].map((n) => { const one = add(new Mesh(wing, paint)); one.position.set(n ? WINDOW.right : WINDOW.left, WINDOW.low + 0.02, WINDOW.z - 0.16); return one; });

    // Curtains blow into the room, most at their hem.
    const cloth = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: DoubleSide });
    cloth.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uTime: this.curtainTime, uGust: this.gust });
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uGust;')
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
          float fold = position.x * 26.0;
          objectNormal = normalize(vec3(-cos(fold) * 0.75, 0.0, 1.0));`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float loose = clamp(-position.y / 2.6, 0.0, 1.0);
          transformed.z += sin(fold) * 0.045 + loose * loose * ((0.16 + uGust) * (0.6 + 0.4 * sin(uTime * 1.1 + modelMatrix[3].x)) + 0.05 * sin(uTime * 2.7 + position.y * 3.0 + position.x * 4.0));
          transformed.x += loose * 0.06 * sin(uTime * 0.9 + position.y * 2.0 + modelMatrix[3].x);`);
    };
    const curtain = makeCurtain();
    for (const x of [WINDOW.left - 0.24, WINDOW.right + 0.24]) { const one = add(new Mesh(curtain, cloth)); one.position.set(x, WINDOW.high + 0.31, WINDOW.z + 0.2); }

    const bowl = makeBowl();
    add(new Mesh(bowl.inside, paint)).position.copy(FISH);
    this.fish = add(new Mesh(bowl.fish, bitsPaint(glow, { emissive: '#ff9d2e', emissiveIntensity: 0.25 })));
    const glass = new Mesh(bowl.glass, new MeshStandardMaterial({ color: '#bfe9ff', transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.1, depthWrite: false, side: DoubleSide }));
    glass.position.copy(FISH);
    glass.renderOrder = 3;
    this.group.add(glass);

    const phone = makePhone();
    this.phone = add(new Mesh(phone.base, paint), true);
    this.horn = add(new Mesh(phone.horn, paint), true);
    this.phone.rotation.y = this.horn.rotation.y = 0.7;

    const beacon = makeBeacon();
    add(new Mesh(beacon.base, paint)).position.copy(BEACON);
    this.domePaint = bitsPaint(glow, { roughness: 0.25, emissive: '#ff3a24', emissiveIntensity: 0.12 });
    this.dome = add(new Mesh(beacon.dome, this.domePaint));
    this.dome.position.copy(BEACON).setY(BEACON.y + 0.1);
    this.beaconGlow = this.glows.add([BEACON.x, BEACON.y + 0.24, BEACON.z + 0.2], '#ff4a30', 3, 0);
    const ray = new CylinderGeometry(0.06, 1.25, 6.5, 20, 4, true).rotateX(-Math.PI / 2).translate(0, 0, 3.25);
    this.beams.add(...[0, Math.PI].map((turn) => { const one = new Mesh(ray, beamPaint('#ff3a24', 0.3, glow.time)); one.rotation.y = turn; one.renderOrder = 7; return one; }));
    this.beams.position.copy(BEACON).setY(BEACON.y + 0.24);
    this.beams.visible = false;
    this.group.add(this.beams);

    const press = makePress();
    const machine = this.press;
    machine.position.copy(PRESS);
    machine.rotation.y = 0.32;
    const body = new Mesh(press.body, paint);
    body.castShadow = quality.shadows;
    body.receiveShadow = true;
    this.roller = [1.12, 0.62].map((y) => { const one = new Mesh(press.roller, paint); one.position.set(0, y === 1.12 ? 1.2 : 0.62, 0.02); machine.add(one); return one; });
    this.wheel = new Mesh(press.wheel, paint);
    this.wheel.rotation.order = 'YXZ';
    this.wheel.position.set(0.98, 1.05, 0);
    this.wheel.rotation.y = Math.PI / 2;
    machine.add(body, this.wheel);
    this.group.add(machine);

    // Ledger's paper roll. The numbers on it run while it counts.
    const numbers = drawn(64, 256, (pen) => {
      pen.fillStyle = '#fff8e6';
      pen.fillRect(0, 0, 64, 256);
      for (let i = 0; i < 16; i++) { pen.fillStyle = '#5b7288'; pen.fillRect(8, i * 16 + 5, 14 + ((i * 7) % 15), 5); pen.fillStyle = i % 5 === 3 ? '#ff8a5c' : '#2c7c86'; pen.fillRect(44, i * 16 + 5, 12, 5); }
    });
    numbers.wrapT = 1000;
    const strip: Vector3[] = [new Vector3(0, 1.36, -0.17), new Vector3(0, 1.58, 0), new Vector3(0, 1.4, 0.17), new Vector3(0, 1.12, 0.42), new Vector3(0, 1.05, 0.55), new Vector3(0, 0.8, 0.58), new Vector3(0, 0.3, 0.58), new Vector3(0, 0.04, 0.68), new Vector3(0, 0.03, 0.98), new Vector3(0, 0.12, 1.2)];
    this.tape = add(new Mesh(ribbon(strip, 0.44), new MeshStandardMaterial({ map: numbers, side: DoubleSide, roughness: 0.9 })));
    this.tape.position.set(1.38, FLOOR, -3.86);
    const roll = add(new Mesh(new CylinderGeometry(0.16, 0.16, 0.46, 18).rotateZ(Math.PI / 2), new MeshStandardMaterial({ color: '#efe3c8', roughness: 0.9 })));
    roll.position.set(1.38, 1.42 + FLOOR, -3.86);

    this.dust = makeDust(quality.tier === 'low' ? 36 : 80, glow);
    this.steam = makeSteam(glow);
    this.steam.position.copy(CUP).setY(CUP.y + 0.16);
    this.group.add(this.dust, this.steam);
  }

  private farFrom(at: Vector3) { return Math.hypot(at.x - TABLE.x, at.z - TABLE.z); }

  /** The window bangs when somebody flies through it. */
  bang() { this.wingBang = 1; }
  ring(seconds = 2.6) { this.ringing = Math.max(this.ringing, seconds); }

  /** Where the red light is right now, for the real light that washes the walls. */
  readonly wash = new Vector3();
  get alarmed() { return this.alarm; }

  update(dt: number, time: number, level: LevelAt, broken: boolean, busy: { count: boolean; print: boolean }, still: boolean, shelf: boolean) {
    const calm = still ? 0.15 : 1;
    for (const [kind, n, power, far] of this.lamps) (kind === 'glow' ? this.glows : this.pools).power(n, power * level(far));
    this.bulbColors.forEach((color, n) => {
      const wink = 1.5 + 0.5 * Math.sin(time * calm * (0.7 + (n % 5) * 0.23) + n * 1.7);
      this.bulbs.setColorAt(n, this.paint.copy(color).multiplyScalar(0.06 + wink * level(this.bulbFar[n])));
    });
    this.bulbs.instanceColor!.needsUpdate = true;
    const dark = 1 - level(0);
    this.haze(level(9));
    this.pools.power(this.moonPool[0], 0.14 + dark * 0.4);
    this.pools.power(this.moonPool[1], 0.12 + dark * 0.3);
    (this.cone.material as ReturnType<typeof beamPaint>).uniforms.strength.value = 0.085 * level(0);
    this.pendant.rotation.z = Math.sin(time * 0.8) * 0.012 * calm;

    this.wingBang *= Math.exp(-1.6 * dt);
    const wind = Math.sin(time * 0.7) * 0.05 * calm + Math.sin(time * 13) * this.wingBang * 0.35;
    this.wings[0].rotation.y = 2.15 + wind;
    this.wings[1].rotation.y = Math.PI - 2.3 - wind * 0.8;
    this.curtainTime.value = time * calm;
    this.gust.value = this.wingBang * 0.5 + 0.06 * Math.max(0, Math.sin(time * 0.31));

    const lap = time * (level(4) > 0.5 ? 0.9 : 0.25) * (still ? 0.3 : 1);
    this.fish.position.set(FISH.x + Math.cos(lap) * 0.14, FISH.y + 0.21 + Math.sin(lap * 2.3) * 0.035, FISH.z + Math.sin(lap) * 0.14);
    this.fish.rotation.set(0, -lap, Math.sin(time * 9 * calm) * 0.06);

    this.ringing = Math.max(0, this.ringing - dt);
    // Two short rings, a pause, two short rings.
    const beat = (this.ringing % 1.3) / 1.3;
    const ring = this.ringing > 0 && beat > 0.45 ? 1 : 0;
    const jump = still ? 0 : ring * Math.abs(Math.sin(time * 34)) * 0.045;
    this.phone.position.set(PHONE.x, PHONE.y + jump * 0.5, PHONE.z);
    this.phone.rotation.z = still ? 0 : ring * Math.sin(time * 47) * 0.05;
    this.horn.position.set(PHONE.x, PHONE.y + 0.345 + jump * 2.6, PHONE.z);
    this.horn.rotation.z = still ? 0 : ring * Math.sin(time * 53) * 0.14;

    this.alarm = MathUtils.damp(this.alarm, broken ? 1 : 0, broken ? 14 : 5, dt);
    this.beams.visible = this.alarm > 0.02;
    const around = time * (still ? 1.2 : 5.2);
    this.beams.rotation.set(0.12, around, 0);
    for (const one of this.beams.children) ((one as Mesh).material as ReturnType<typeof beamPaint>).uniforms.strength.value = 0.34 * this.alarm;
    this.wash.set(BEACON.x + Math.sin(around) * 3.4, BEACON.y - 0.2, BEACON.z + 1.5 + Math.cos(around) * 1.2);
    const toward = 0.55 + 0.45 * Math.max(0, Math.cos(around)) + 0.45 * Math.max(0, -Math.cos(around));
    this.glows.power(this.beaconGlow, this.alarm * toward);
    this.domePaint.emissiveIntensity = 0.12 * level(4) + this.alarm * (2 + 1.6 * toward);

    this.pressed = MathUtils.damp(this.pressed, busy.print ? 1 : 0, 3, dt);
    this.roller[0].rotation.x += dt * 5 * this.pressed * calm;
    this.roller[1].rotation.x -= dt * 5 * this.pressed * calm;
    this.wheel.rotation.x += dt * 2.6 * this.pressed * calm;
    // It ducks when you look at the shelf behind it.
    this.press.scale.y = MathUtils.damp(this.press.scale.y, shelf ? 0.001 : 1, 8, still ? 9 : dt);
    this.press.visible = this.press.scale.y > 0.02;
    if (busy.count) (this.tape.material as MeshStandardMaterial).map!.offset.y += dt * 0.35 * calm;

    (this.dust.material as ShaderMaterial).uniforms.level.value = 0.55 * level(0);
    this.steam.visible = level(3) > 0.2;
    this.glow.time.value = time;
  }
}

/** A long strip of paper that follows a line. */
const ribbon = (line: Vector3[], wide: number) => {
  const points = new CatmullRomCurve3(line).getSpacedPoints(48);
  const [spots, sheet, order]: number[][] = [[], [], []];
  points.forEach((p, i) => {
    for (const side of [-1, 1]) { spots.push(p.x + (side * wide) / 2, p.y, p.z); sheet.push((side + 1) / 2, 1 - i / 24); }
    if (i) order.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(spots), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(sheet), 2));
  geometry.setIndex(order);
  geometry.computeVertexNormals();
  return geometry;
};

const tintless = (geometry: BufferGeometry) => { geometry.deleteAttribute('uv'); return geometry; };

/** Dust that hangs in the light of the pendant. It moves in the shader, so it costs nothing. */
const makeDust = (count: number, glow: Glow) => {
  const geometry = new BufferGeometry();
  const spots = new Float32Array(count * 3), seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const [angle, r] = [i * 2.4, Math.sqrt((i + 0.5) / count) * 3.1];
    spots.set([TABLE.x + Math.cos(angle) * r, 1.3 + ((i * 0.618) % 1) * 3, TABLE.z + Math.sin(angle) * r], i * 3);
    seeds[i] = (i * 0.7548) % 1;
  }
  geometry.setAttribute('position', new BufferAttribute(spots, 3));
  geometry.setAttribute('seed', new BufferAttribute(seeds, 1));
  const dust = new Points(geometry, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { time: glow.time, level: { value: 0.5 } },
    vertexShader: `attribute float seed; uniform float time; varying float vSee;
      void main() { vec3 p = position; float t = time * (0.05 + seed * 0.05);
        p.y = 1.2 + mod(p.y - 1.2 - t * 1.6, 3.2); p.x += sin(t * 5.0 + seed * 40.0) * 0.35; p.z += cos(t * 4.0 + seed * 60.0) * 0.35;
        vSee = (0.45 + 0.55 * sin(time * (0.8 + seed) + seed * 90.0)) * smoothstep(4.4, 3.4, p.y) * smoothstep(1.2, 1.6, p.y);
        vec4 q = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * q; gl_PointSize = (0.011 + seed * 0.013) * projectionMatrix[1][1] * 500.0 / max(6.0, -q.z); }`,
    fragmentShader: `uniform float level; varying float vSee;
      void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard;
        gl_FragColor = vec4(vec3(1.0, 0.78, 0.48) * (1.0 - d) * max(0.0, vSee) * level, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  dust.frustumCulled = false;
  dust.renderOrder = 6;
  return dust;
};

/** Steam from the cup: four soft puffs that rise, grow and vanish, all in the shader. */
const makeSteam = (glow: Glow) => {
  const many = 5;
  const mesh = new InstancedMesh(new PlaneGeometry(1, 1), new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time: glow.time },
    vertexShader: `attribute float turn; uniform float time; varying vec2 vAt; varying float vSee;
      void main() { float t = fract(time * 0.22 + turn); vAt = position.xy * 2.0; vSee = sin(t * 3.14159) * 0.16;
        vec4 p = modelViewMatrix * vec4(sin(t * 5.0 + turn * 9.0) * 0.05 * (0.4 + t), t * 0.62, 0.0, 1.0);
        p.xy += position.xy * (0.11 + t * 0.24); gl_Position = projectionMatrix * p; }`,
    fragmentShader: `varying vec2 vAt; varying float vSee;
      void main() { float d = length(vAt); gl_FragColor = vec4(1.0, 0.93, 0.84, smoothstep(1.0, 0.0, d) * vSee); 
        #include <colorspace_fragment>
      }`,
  }), many);
  mesh.geometry.setAttribute('turn', new InstancedBufferAttribute(new Float32Array(Array.from({ length: many }, (_, i) => i / many)), 1));
  for (let i = 0; i < many; i++) mesh.setMatrixAt(i, new Matrix4());
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  return mesh;
};
