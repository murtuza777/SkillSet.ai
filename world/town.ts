import { AdditiveBlending, CanvasTexture, Color, CylinderGeometry, DirectionalLight, DoubleSide, DynamicDrawUsage, Fog, HemisphereLight, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, PointLight, RingGeometry, Scene, SpotLight, Vector3 } from 'three';

import { engine as motor, sound, type Sound } from '@/ui/sound';

import { Blobs } from './blobs';
import { BugShow } from './bug-show';
import { bitsPaint } from './bits-paint';
import { CALL_STOPS, Callers, isCall } from './callers';
import { Cinema } from './cinema';
import type { Frame } from './director';
import { alongRoad, drive, newVan, Pilot, wrap, type Bump, type Van, type Want } from './drive';
import { growHouse, PARKED } from './fame';
import { live } from './live';
import { toyPaint } from './paint';
import { Figure } from './people';
import type { Kit, Place } from './place';
import { Puffs } from './puffs';
import { spot } from './pins';
import { build, turned } from './shapes';
import { makeSea, makeSky, NIGHT } from './sky';
import { hear, setStage, steering, type CallStop, type Person, type StageState, type StopId } from './stage';
import { dice, isRoad, isWater, middle, STOPS, STUDIO, tileAt, way, type Spot, type Tile } from './town-map';
import { buildScenery, houseOn, ROOF, shoreLine } from './town-scenery';
import { makeBoat, makeCone, makeLighthouse, makeVan } from './van-model';

export const TOWN_SIZE = 0.25;
const USUAL: Record<Exclude<StopId, CallStop>, Person> = { rosa: 'rosa', theo: 'theo', mina: 'mina', post: 'ines', workshop: 'omar', walt: 'walt', june: 'june' };
/** Who stands at a door. At the doors without a name it is whoever calls. */
const whoAt = (id: StopId, { stop, look, calls }: StageState): Person | null => (stop === id && look) || (isCall(id) ? calls[id]?.look ?? null : USUAL[id]);
const CAR_TOYS = ['car_taxi', 'car_sedan', 'car_hatchback', 'car_stationwagon', 'car_police'] as const;
const STEP = 1 / 60;
const VIEW = { yaw: 0.24, pitch: 0.86 };

interface Loose { x: number; y: number; z: number; vx: number; vy: number; vz: number; rx: number; rz: number; sx: number; sz: number; turn: number; home: Spot; down: boolean; time: number; mine: boolean }
interface Car { path: Spot[]; at: number; x: number; z: number; turn: number; speed: number; wait: number }
interface Walker { figure: Figure; path: Spot[]; at: number; x: number; z: number; y: number; vx: number; vz: number; vy: number; scared: number; turn: number }

/** The town at night. You drive through it, and stand in front of the client's door in it. */
export class Town implements Place {
  readonly scene = new Scene();
  touch: Object3D[] = [];
  private van: Van;
  private model: ReturnType<typeof makeVan>;
  private tilt = { roll: 0, pitch: 0, vr: 0, vp: 0, bob: 0 };
  private pilot: Pilot | null = null;
  private pilotTo: StopId | null = null;
  private scenery: ReturnType<typeof buildScenery>;
  private sky: ReturnType<typeof makeSky>;
  private blobs = new Blobs(70, 0.55);
  private dust: Puffs;
  private cones: Loose[] = [];
  private coneMesh: InstancedMesh;
  private cars: Car[] = [];
  private carMeshes: InstancedMesh[] = [];
  private wheels: InstancedMesh[] = [];
  private walkers: Walker[] = [];
  private clients = new Map<StopId, Figure>();
  private crowd: Figure[] = [];
  private rings: Mesh[] = [];
  private beams: Mesh;
  private moon: DirectionalLight;
  private key: SpotLight;
  private rim: SpotLight;
  private lamps: PointLight[] = [];
  private boat: Mesh;
  private skids: InstancedMesh;
  private skidAt = 0;
  private skidLast: Spot = [0, 0];
  private left = 0;
  private dizzy = 0;
  private strike = 0;
  private signOn = 0;
  private dummy = new Object3D();
  private driver = new Vector3();
  private lead = { x: 0, z: 0 };
  /** 1 when the van stands at a door: the camera comes down to look at the place. */
  private parked = 0;
  private bugs: BugShow;
  private cinema: Cinema;
  private callers: Callers;
  /** What our house has got for being known. */
  private won: ReturnType<typeof growHouse>;
  /** A small barrel for the jar, a month later. */
  private barrel: Mesh;
  private jarAt = new Vector3();
  /** The last letter hangs on one screw. */
  private swing = { at: 0, speed: 0, loose: false };

  constructor(private kit: Kit) {
    const { assets, glow, quality } = kit;
    const { scene } = this;
    scene.fog = new Fog(NIGHT.haze, 24, 74);
    scene.background = new Color(NIGHT.haze);
    this.scenery = buildScenery(assets, glow);
    this.callers = new Callers(glow, quality.shadows);
    this.won = growHouse(glow, ROOF.building_D, quality.shadows);
    this.won.group.position.set(middle(STUDIO)[0], 0, middle(STUDIO)[1]);
    scene.add(this.scenery.group, this.callers.group, this.won.group);
    this.sky = makeSky(new Vector3(-0.55, 0.42, -0.72));
    scene.add(this.sky.sky, makeSea(glow, shoreLine()));

    scene.add(new HemisphereLight('#5b9fd0', '#33304a', 1.15));
    this.moon = new DirectionalLight('#86b8ff', 1.75);
    this.moon.position.set(-9, 15, 8);
    this.moon.castShadow = quality.tier !== 'low';
    const reach = quality.shadows ? 11 : 19;
    Object.assign(this.moon.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 50 });
    this.moon.shadow.mapSize.setScalar(2048);
    this.moon.shadow.bias = -0.0004;
    this.moon.shadow.normalBias = 0.02;
    this.moon.shadow.radius = 3;
    if (!quality.shadows) { this.moon.shadow.autoUpdate = false; this.moon.shadow.needsUpdate = true; }
    scene.add(this.moon, this.moon.target);
    this.key = new SpotLight('#ffd2a0', 0, 6, 0.5, 1, 2);
    this.rim = new SpotLight('#59d6c2', 0, 6, 0.6, 1, 2);
    scene.add(this.key, this.key.target, this.rim, this.rim.target);
    for (let i = 0; i < 2; i++) { const lamp = new PointLight('#ffae5c', 2.6, 4.6, 2); this.lamps.push(lamp); scene.add(lamp); }

    this.van = newVan([middle(STUDIO)[0] - 0.2, middle(STUDIO)[1] + 1.55], Math.PI / 2);
    this.model = makeVan(glow);
    scene.add(this.model.group);
    // Headlights: a soft wedge on the road.
    this.beams = new Mesh(new PlaneGeometry(1.5, 2.6).rotateX(-Math.PI / 2).translate(0, 0, 1.75), new MeshBasicMaterial({ color: '#ffe6ae', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, blending: AdditiveBlending }));
    this.beams.material = beamPaint();
    this.beams.renderOrder = 2;
    scene.add(this.beams);

    this.dust = new Puffs(180);
    scene.add(this.dust.mesh, this.blobs.mesh);
    this.skids = new InstancedMesh(new PlaneGeometry(0.05, 0.17).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: '#0a121a', transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 160);
    this.skids.frustumCulled = false;
    this.dummy.scale.setScalar(0);
    this.dummy.updateMatrix();
    for (let i = 0; i < 160; i++) this.skids.setMatrixAt(i, this.dummy.matrix);
    scene.add(this.skids);

    // Ten cones across the road. Nobody can drive past them.
    const [sx, sz] = middle([STUDIO[0] + 2, STUDIO[1] + 1]);
    for (const [r, n] of [[0, 1], [1, 2], [2, 3], [3, 4]]) for (let i = 0; i < n; i++) this.cones.push(loose([sx + 0.3 + r * 0.24, sz + (i - (n - 1) / 2) * 0.27 + 0.1]));
    const [px, pz] = middle([5, 9]);
    for (let i = 0; i < 6; i++) this.cones.push(loose([px + i * 0.42 - 1, pz + 0.72 + (i % 2) * 0.12]));
    this.coneMesh = new InstancedMesh(makeCone(), bitsPaint(glow, { roughness: 0.6 }), this.cones.length);
    this.coneMesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.coneMesh.castShadow = quality.shadows;
    this.coneMesh.frustumCulled = false;
    scene.add(this.coneMesh);

    this.buildCars();
    this.buildPeople();
    this.cinema = new Cinema(kit, (id) => this.figure(id));
    scene.add(this.cinema.group);

    const lighthouse = new Mesh(makeLighthouse(), bitsPaint(glow));
    lighthouse.position.set(11.5, -0.5, shoreLine() + 5.5);
    lighthouse.castShadow = false;
    this.boat = new Mesh(makeBoat(), bitsPaint(glow));
    this.boat.position.set(-7, -0.42, shoreLine() + 2.4);
    this.boat.rotation.y = 1.1;
    scene.add(lighthouse, this.boat);
    this.shine = new Mesh(new CylinderGeometry(0.12, 1.5, 15, 20, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 7.5), shinePaint());
    this.shine.position.set(11.5, 2.78, shoreLine() + 5.5);
    scene.add(this.shine);

    this.barrel = new Mesh(build([
      [turned([[0, 0], [0.085, 0], [0.108, 0.07], [0.112, 0.12], [0.108, 0.17], [0.088, 0.24], [0, 0.24]], 14), '#8a5a3c'],
      [new CylinderGeometry(0.111, 0.107, 0.022, 14, 1, true), '#26323a', { at: [0, 0.065, 0] }],
      [new CylinderGeometry(0.107, 0.111, 0.022, 14, 1, true), '#26323a', { at: [0, 0.175, 0] }],
    ]), bitsPaint(glow, { roughness: 0.8, side: DoubleSide }));
    this.barrel.castShadow = this.barrel.receiveShadow = true;
    this.barrel.visible = false;
    this.bugs = new BugShow(kit, { open: (out) => out.copy(this.jarAt), size: 0.27 });
    scene.add(this.barrel, this.bugs.group);

    hear('honk', () => this.honk());
    spot('van', () => this.driver.set(this.van.x, 0.9, this.van.z));
    spot('client-head', () => { const { stop, look } = this.state!; const { person } = STOPS[stop]; void look; return this.driver.set(person[0], 0.1 + 2.05 * TOWN_SIZE, person[1]); });
    for (const id of Object.keys(STOPS) as StopId[]) {
      const { tile, person } = STOPS[id];
      const [x, z] = middle(tile);
      if (isCall(id)) { spot(`stop-${id}`, () => this.driver.set(x, this.callers.top(id), z + 0.7)); continue; }
      const roof = id === 'workshop' ? 1.4 : ROOF[houseOn(...tile)];
      spot(`stop-${id}`, () => this.driver.set(id === 'workshop' ? person[0] : x, roof + (id === 'workshop' ? 0.1 : 0.62), z + 0.4));
    }
  }

  private shine: Mesh;
  private state: StageState | null = null;

  private buildCars() {
    const { assets, glow, quality } = this.kit;
    const loops: Tile[][] = [
      [[1, 1], [5, 1], [5, 5], [1, 5]],
      [[5, 5], [9, 5], [9, 9], [5, 9]],
      [[9, 1], [13, 1], [13, 9], [9, 9]],
      [[5, -4], [9, -4], [9, -1], [5, -1]],
    ];
    const paths = loops.map((corners) => {
      const tiles = corners.flatMap((corner, n) => way(corner, corners[(n + 1) % corners.length]).slice(0, -1));
      return tiles.map((tile, n): Spot => {
        const [x, z] = middle(tile);
        const next = tiles[(n + 1) % tiles.length], past = tiles[(n + tiles.length - 1) % tiles.length];
        const [dx, dz] = [(next[0] - past[0]) / 2, (next[1] - past[1]) / 2];
        return [x - dz * 0.42, z + dx * 0.42];
      });
    });
    const plan: [number, number][] = [[0, 0], [1, 0.4], [2, 0.2], [2, 0.7], [3, 0.55]];
    const paint = toyPaint(glow, assets.toySheet, { roughness: 0.45 });
    plan.forEach(([loop, part], n) => {
      const path = paths[loop];
      const at = Math.floor(path.length * part);
      this.cars.push({ path, at: (at + 1) % path.length, x: path[at][0], z: path[at][1], turn: 0, speed: 1.6, wait: 0 });
      const name = CAR_TOYS[n];
      const body = new InstancedMesh(assets.toy(name), paint, 1);
      const parts = (['front_left', 'front_right', 'rear_left', 'rear_right'] as const).map((where) => `${name}_wheel_${where}`);
      const wheel = new InstancedMesh(assets.toy(parts[0]), paint, 4);
      parts.forEach((part) => assets.toy(part));
      wheel.userData.at = parts.map((part) => assets.partAt(part));
      for (const mesh of [body, wheel]) { mesh.castShadow = quality.shadows; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(DynamicDrawUsage); this.scene.add(mesh); }
      this.carMeshes.push(body);
      this.wheels.push(wheel);
    });
  }

  private figure(id: Person) {
    const figure = new Figure(this.kit.assets, id);
    figure.group.scale.setScalar(TOWN_SIZE);
    this.scene.add(figure.group);
    return figure;
  }

  /** Puts somebody in front of a door. Who stood there before goes home. */
  private seat(id: StopId, who: Person) {
    const { person, out } = STOPS[id];
    const before = this.clients.get(id), figure = this.figure(who);
    figure.group.position.set(person[0], 0.1, person[1]);
    figure.group.rotation.y = Math.atan2(out[0], out[1]);
    before?.group.removeFromParent();
    before?.dispose();
    this.clients.set(id, figure);
    return figure;
  }

  private buildPeople() {
    const { quality } = this.kit;
    for (const id of Object.keys(STOPS) as StopId[]) {
      const { out } = STOPS[id];
      const ring = new Mesh(new RingGeometry(0.62, 0.74, 40).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: '#ffc83d', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5 }));
      const [rx, rz] = middle(STOPS[id].road);
      ring.position.set(rx + (out[1] ? 0 : 0.3 * -out[0]), 0.115, rz - 0.3 * out[1]);
      ring.userData.id = id;
      ring.renderOrder = 3;
      this.rings.push(ring);
      this.scene.add(ring);
      if (!isCall(id)) this.seat(id, USUAL[id]);
    }
    const strollers: Person[] = ['guest1', 'kofi', 'guest2', 'guest4', 'guest3', 'guest1', 'guest4'];
    const walks: Tile[][] = [[[2, 4], [4, 4], [4, 2], [2, 2]], [[6, 8], [8, 8], [8, 6], [6, 6]], [[10, 8], [12, 8], [12, 6], [10, 6]], [[6, 4], [8, 4], [8, 2], [6, 2]], [[0, 10], [14, 10]], [[13, 10], [2, 10]], [[10, 4], [12, 4], [12, 2], [10, 2]]];
    strollers.slice(0, quality.walkers).forEach((id, n) => {
      const corners = walks[n];
      // The pavement runs around the outside of a block of houses.
      const [is, js] = [corners.map(([i]) => i), corners.map(([, j]) => j)];
      const [x0, z0] = middle([Math.min(...is), Math.min(...js)]), [x1, z1] = middle([Math.max(...is), Math.max(...js)]);
      const out = 0.93;
      const path: Spot[] = corners.length === 2 ? [[x0, z0 + 0.45], [x1, z0 + 0.45]] : [[x0 - out, z1 + out], [x1 + out, z1 + out], [x1 + out, z0 - out], [x0 - out, z0 - out]];
      const figure = this.figure(id);
      figure.play('Walking_A', 0, 1.15);
      const start = path[n % path.length];
      this.walkers.push({ figure, path, at: (n + 1) % path.length, x: start[0], z: start[1], y: 0.1, vx: 0, vz: 0, vy: 0, scared: 0, turn: 0 });
    });
  }

  /** Six people who come to the client's street a month later. */
  private gather(on: boolean) {
    if (on && !this.crowd.length) this.crowd = (['guest1', 'guest2', 'june', 'guest3', 'kofi', 'guest4'] as Person[]).map((id) => this.figure(id));
    this.crowd.forEach((figure) => { figure.group.visible = on; });
  }

  private noise(name: Sound, hard = 1) { sound(name, hard); }

  honk() {
    this.noise('horn');
    if (Math.hypot(this.van.x - middle(STUDIO)[0], this.van.z - middle(STUDIO)[1]) < 4) this.swing.speed += 5;
    this.tilt.vp -= 1.4;
    for (const walker of this.walkers) if (Math.hypot(walker.x - this.van.x, walker.z - this.van.z) < 3.4 && walker.scared <= 0) this.scare(walker, walker.x - this.van.x, walker.z - this.van.z, 0.5);
  }

  private scare(walker: Walker, dx: number, dz: number, hard = 1) {
    const far = Math.hypot(dx, dz) || 1;
    walker.scared = 1.5;
    walker.vx = (dx / far) * 1.9 * hard;
    walker.vz = (dz / far) * 1.9 * hard;
    walker.vy = 1.5;
    walker.figure.once('Jump_Full_Short', 0.05, 1.6);
  }

  change(state: StageState, before: StageState) {
    this.cinema.change(state, before);
    if (state.drive && state.drive !== before.drive) {
      const { road, out } = STOPS[state.drive.to];
      const [x, z] = middle(road);
      this.pilotTo = state.drive.to;
      this.pilot = new Pilot(this.van, road, [x + (out[1] ? 0 : -0.3 * out[0]), z - 0.3 * out[1]]);
    }
    if (state.stop !== before.stop || state.look !== before.look) {
      const who = whoAt(state.stop, state);
      if (who && (this.clients.get(state.stop)?.id ?? who) !== who) this.seat(state.stop, who);
    }
    if (state.place !== 'town') motor(null);
    if (state.stop !== before.stop || state.shot !== before.shot) {
      const { person, out } = STOPS[state.stop];
      this.barrel.visible = state.shot === 'later' && state.stop !== 'walt';
      this.barrel.position.set(person[0] + (out[1] ? -0.36 : out[0] * 0.12), 0.1, person[1] + (out[1] ? 0.12 : -0.36));
      this.jarAt.copy(this.barrel.position).setY(0.34);
      // Our van moves up a little, or you would talk to its side.
      const { van } = this;
      if (close(state) && Math.hypot(van.x - person[0], van.z - person[1]) < 2.4) {
        const [rx, rz] = middle(STOPS[state.stop].road);
        this.van = newVan(out[1] ? [person[0] + 1.75, rz - 0.3 * out[1]] : [rx - 0.3 * out[0], person[1] + 1.75], out[1] ? Math.PI / 2 : 0);
        this.pilot = null;
      }
    }
    if (state.street !== before.street || state.shot !== before.shot) {
      // The cinema has its own guests.
      const party = state.shot === 'later' && state.street !== 'calm' && state.stop !== 'walt';
      this.gather(party);
      // Nobody can stand in the crowd and in front of it.
      this.crowd.forEach((figure) => { if (figure.id === this.clients.get(state.stop)?.id) figure.group.visible = false; });
      if (party) {
        const { person, out } = STOPS[state.stop];
        this.crowd.forEach((figure, n) => {
          // They stand in a half circle, and leave the client and the jar free.
          const side = [-1.3, -0.88, -0.72, 0.8, 1.1, 1.5][n], away = [0.12, 0.34, -0.04, 0.02, 0.36, 0.06][n];
          figure.group.position.set(person[0] + (out[1] ? side : out[0] * away), 0.1, person[1] + (out[1] ? away * out[1] : side));
          figure.group.rotation.y = Math.atan2(person[0] - figure.group.position.x, person[1] - figure.group.position.z) + (state.street === 'party' ? Math.PI * 0.8 : 0);
          figure.play(state.street === 'party' ? 'Cheer' : n % 2 ? 'Interact' : 'Block', 0.2, 0.9 + (n % 3) * 0.12);
        });
      }
    }
  }

  /** The way you steer, as a direction in the world. */
  private wanted(state: StageState): Want {
    if (state.shot !== 'drive') return { x: 0, z: 0, brake: true };
    const { x, y, touch } = steering;
    if (Math.hypot(x, y) > 0.12) {
      this.pilot = null;
      this.pilotTo = null;
      const [c, s] = [Math.cos(VIEW.yaw * 0.6), Math.sin(VIEW.yaw * 0.6)];
      return alongRoad(this.van, { x: x * c - y * s, z: -x * s - y * c });
    }
    if (touch) {
      const tile = tileAt(touch.x, touch.z);
      steering.touch = null;
      let best: Tile | null = isRoad(...tile) ? tile : null;
      if (!best) for (const [i, j] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) if (isRoad(tile[0] + i, tile[1] + j)) { best = [tile[0] + i, tile[1] + j]; break; }
      if (best) { this.pilotTo = null; this.pilot = new Pilot(this.van, best); }
    }
    if (this.pilot) {
      const want = this.pilot.steer(this.van);
      if (this.pilot.done) { this.pilot = null; this.pilotTo = null; }
      return want;
    }
    return { x: 0, z: 0 };
  }

  update(dt: number, time: number, state: StageState) {
    this.state = state;
    const { glow, quality } = this.kit;
    this.sky.tick(time);
    const want = this.wanted(state);
    const stands = state.shot === 'drive' && state.near !== null && (state.free.right < 0.9 || state.free.bottom < 0.8);
    this.parked = Math.min(1, Math.max(0, this.parked + (stands ? dt / 1.25 : -dt / 0.7)));
    this.left = Math.min(0.1, this.left + dt);
    while (this.left >= STEP) {
      this.left -= STEP;
      const before = this.van.wet;
      const bump = drive(this.van, want, STEP);
      if (bump && bump.hard > 0.7) this.bumped(bump);
      if (!before && this.van.wet) { this.noise('splash'); this.dust.spray({ at: [this.van.x, -0.2, this.van.z], count: 46, color: ['#cdefff', '#7fc4e8', '#ffffff'], speed: 1.5, up: 3.6, size: 0.075, fall: 9, long: 1 }); }
      if (this.van.wet > 1.7) this.rescue();
    }
    this.moveVan(dt, time);
    this.moveCars(dt);
    if (state.fame) this.push(middle(STUDIO)[0] + PARKED.x, middle(STUDIO)[1] + PARKED.z);
    this.moveWalkers(dt, time, state);
    this.callers.update(dt, time, state, isCall(state.stop) && close(state) ? state.stop : null);
    this.won.grow(state.fame);
    this.moveCones(dt);
    this.stops(dt, time, state);
    this.light(dt, time, state);
    this.cinema.update(dt, time, state);
    this.dust.update(dt);
    this.bugs.update(dt, time, state);
    motor(state.shot === 'drive' && !this.van.wet ? Math.min(1, Math.hypot(this.van.vx, this.van.vz) / 5.5) : null);

    glow.bump.value.z += dt;
    const { yaw } = VIEW;
    glow.hero.value.set(this.van.x, this.van.z, Math.sin(yaw), Math.cos(yaw));
    const duck = state.shot === 'drive' ? 1 : 0;
    glow.duck.value += (duck - glow.duck.value) * (1 - Math.exp(-7 * dt));
    this.boat.position.y = -0.44 + Math.sin(time * 1.1) * 0.03;
    this.boat.rotation.z = Math.sin(time * 0.9) * 0.05;
    this.shine.rotation.y = time * 0.5;

    this.blobs.begin();
    if (!this.van.wet) this.blobs.put(this.van.x, 0.105, this.van.z, 0.72, 1.24, this.van.turn);
    if (state.fame) this.blobs.put(middle(STUDIO)[0] + PARKED.x, 0.105, middle(STUDIO)[1] + PARKED.z, 0.72, 1.24, PARKED.turn);
    for (const { x, z, turn } of this.cars) this.blobs.put(x, 0.105, z, 0.66, 1.2, turn);
    for (const { x, z, y, figure } of this.walkers) if (figure.group.visible) this.blobs.put(x, 0.105, z, 0.34 - (y - 0.1) * 0.2);
    for (const { group } of [...this.clients.values(), ...this.crowd, ...this.cinema.people]) if (group.visible) this.blobs.put(group.position.x, 0.105, group.position.z, 0.36);
    for (const { x, z, y, down } of this.cones) this.blobs.put(x, 0.105, z, down ? 0.2 : 0.24 - Math.min(0.1, y * 0.1));
    this.blobs.end();

    Object.assign(live.van, { x: this.van.x, z: this.van.z, speed: Math.hypot(this.van.vx, this.van.vz), drift: this.van.drift });
    if (quality.shadows) {
      // The shadow follows the picture, in whole steps, so its edges do not crawl.
      const [cx, cz] = state.shot === 'drive' ? [this.van.x, this.van.z] : state.shot === 'title' ? [middle(STUDIO)[0], middle(STUDIO)[1] + 2] : STOPS[state.stop].person;
      const texel = 22 / 2048 * 8;
      const x = Math.round(cx / texel) * texel, z = Math.round(cz / texel) * texel;
      this.moon.position.set(x - 9, 15, z + 8);
      this.moon.target.position.set(x, 0, z);
    }
  }

  private bumped({ x, z, hard, tile }: Bump) {
    this.noise('bump', hard);
    this.kit.director.shake(Math.min(0.7, hard * 0.13));
    this.dust.spray({ at: [x, 0.25, z], count: 7, color: ['#d9d3c5', '#b7ab98'], speed: 0.8, up: 0.8, size: 0.05, grow: 1.4, fall: 1, long: 0.6 });
    if (hard > 1.6) {
      const [bx, bz] = middle(tile);
      this.kit.glow.bump.value.set(bx, bz, 0, Math.min(1.6, hard * 0.4));
      this.noise('hey');
    }
  }

  private rescue() {
    const [x, z] = middle([STUDIO[0], STUDIO[1] + 1]);
    this.van = newVan([x, z + 0.42], Math.PI / 2);
    this.van.y = 2.6;
    this.pilot = null;
    this.dizzy = 1;
  }

  private moveVan(dt: number, time: number) {
    const { van, tilt, model } = this;
    const ahead = van.vx * Math.sin(van.turn) + van.vz * Math.cos(van.turn);
    const speed = Math.abs(ahead);
    const lift = dt > 0 ? (ahead - this.speedBefore) / Math.max(dt, 0.008) : 0;
    this.speedBefore = ahead;
    // Two springs: one leans into corners, one nods when it brakes.
    tilt.vr += (-120 * (tilt.roll - Math.max(-0.15, Math.min(0.15, van.spin * speed * 0.009))) - 10 * tilt.vr) * dt;
    tilt.vp += (-120 * (tilt.pitch - Math.max(-0.09, Math.min(0.09, -lift * 0.008))) - 9 * tilt.vp) * dt;
    tilt.roll += tilt.vr * dt;
    tilt.pitch += tilt.vp * dt;
    const asleep = this.state?.shot === 'title';
    const breath = asleep ? 1 + 0.035 * Math.sin(time * 2.6) : 1 + Math.sin(time * 58) * 0.0025 * (1 + speed);
    model.group.position.set(van.x, 0.1 + Math.max(van.y, -1.4), van.z);
    model.group.rotation.set(van.wet ? Math.min(0.9, van.wet) : 0, van.turn, 0, 'YXZ');
    model.body.rotation.set(tilt.pitch, 0, tilt.roll);
    model.body.scale.set(1 / Math.sqrt(breath), breath, 1 / Math.sqrt(breath));
    for (const { holder, tyre, front } of model.wheels) {
      tyre.rotation.x += (ahead / 0.095) * dt;
      if (front) holder.rotation.y = Math.max(-0.5, Math.min(0.5, van.spin * 0.16));
    }
    this.beams.position.set(van.x, 0.118, van.z);
    this.beams.rotation.y = van.turn;
    this.beams.visible = !van.wet && !asleep;
    if (van.drift && !van.y && Math.hypot(van.x - this.skidLast[0], van.z - this.skidLast[1]) > 0.13) {
      this.skidLast = [van.x, van.z];
      for (const side of [-0.19, 0.19]) {
        this.dummy.position.set(van.x + Math.cos(van.turn) * side - Math.sin(van.turn) * 0.28, 0.112, van.z - Math.sin(van.turn) * side - Math.cos(van.turn) * 0.28);
        this.dummy.rotation.set(0, Math.atan2(van.vx, van.vz), 0);
        this.dummy.scale.setScalar(1);
        this.dummy.updateMatrix();
        this.skids.setMatrixAt(this.skidAt++ % 160, this.dummy.matrix);
      }
      this.skids.instanceMatrix.needsUpdate = true;
      this.dust.spray({ at: [van.x - Math.sin(van.turn) * 0.35, 0.14, van.z - Math.cos(van.turn) * 0.35], count: 2, color: '#cfd8dc', speed: 0.35, up: 0.5, size: 0.07, grow: 1.8, fall: 0.2, long: 0.6 });
    }
    if (this.dizzy > 0 && van.y <= 0) { this.dizzy = 0; this.noise('bump', 3); this.dust.spray({ at: [van.x, 0.12, van.z], count: 18, color: '#cfd8dc', speed: 1.4, up: 0.5, size: 0.08, grow: 1.4, fall: 0.6, long: 0.7 }); }
  }
  private speedBefore = 0;

  /** A bump with something as big as a car pushes the van away. True when it was a hard one. */
  private push(x: number, z: number) {
    const { van } = this;
    const [dx, dz] = [van.x - x, van.z - z];
    const near = Math.hypot(dx, dz);
    if (near >= 0.62 || near < 0.01 || van.wet) return false;
    van.x += (dx * (0.62 - near)) / near; van.z += (dz * (0.62 - near)) / near;
    const hard = Math.hypot(van.vx, van.vz);
    if (hard <= 1.2) return false;
    this.noise('bump', hard);
    this.kit.director.shake(0.25);
    van.vx *= 0.4; van.vz *= 0.4;
    return true;
  }

  private moveCars(dt: number) {
    const { dummy, van } = this;
    // Nobody drives through the picture while people talk.
    const talking = this.state && close(this.state) ? STOPS[this.state.stop].person : null;
    const inWay = (car: Car, fx: number, fz: number, [px, pz]: Spot) => {
      const [ox, oz] = [px - car.x, pz - car.z];
      const far = Math.hypot(ox, oz);
      return far > 3 && far < 4.4 && (ox * fx + oz * fz) / far > 0.75;
    };
    this.cars.forEach((car, n) => {
      const [tx, tz] = car.path[car.at];
      const [dx, dz] = [tx - car.x, tz - car.z];
      const far = Math.hypot(dx, dz);
      if (far < 0.3) car.at = (car.at + 1) % car.path.length;
      const turn = Math.atan2(dx, dz);
      car.turn = wrap(car.turn + wrap(turn - car.turn) * (1 - Math.exp(-7 * dt)));
      // It waits behind you, and behind other cars.
      const [fx, fz] = [Math.sin(car.turn), Math.cos(car.turn)];
      const blocked = [van, ...this.cars].some((other) => {
        if (other === car) return false;
        const [ox, oz] = [other.x - car.x, other.z - car.z];
        const ahead = ox * fx + oz * fz;
        return ahead > 0 && ahead < 1.5 && Math.abs(ox * fz - oz * fx) < 0.42;
      }) || (talking !== null && inWay(car, fx, fz, talking));
      car.speed += ((blocked ? 0 : 1.7) - car.speed) * (1 - Math.exp(-(blocked ? 9 : 2) * dt));
      car.wait = blocked ? car.wait + dt : 0;
      if (car.wait > 1.4 && Math.hypot(van.x - car.x, van.z - car.z) < 2) { car.wait = -4; this.noise('horn', 0.4); }
      car.x += fx * car.speed * dt;
      car.z += fz * car.speed * dt;
      // Who is pushed from behind hurries out of the way, or our van would stand behind a slow car for ever.
      const behind = (van.x - car.x) * fx + (van.z - car.z) * fz < -0.3;
      if (this.push(car.x, car.z)) car.speed = behind ? 5 : 0;
      dummy.position.set(car.x, 0.1, car.z);
      dummy.rotation.set(0, car.turn, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      const body = this.carMeshes[n], wheel = this.wheels[n];
      body.setMatrixAt(0, dummy.matrix);
      body.instanceMatrix.needsUpdate = true;
      CARMAT.copy(dummy.matrix);
      (wheel.userData.at as [number, number, number][]).forEach(([x, y, z], i) => {
        dummy.position.set(x, y, z);
        dummy.rotation.set((car.x + car.z) * 9, 0, 0);
        dummy.updateMatrix();
        wheel.setMatrixAt(i, WHEELMAT.multiplyMatrices(CARMAT, dummy.matrix));
      });
      wheel.instanceMatrix.needsUpdate = true;
    });
  }

  private moveWalkers(dt: number, time: number, state: StageState) {
    const { van } = this;
    const fast = Math.hypot(van.vx, van.vz);
    // Nobody walks through a talk.
    const [px, pz] = STOPS[state.stop].person;
    const talking = close(state);
    for (const walker of this.walkers) {
      const { figure } = walker;
      figure.group.visible = !talking || Math.hypot(walker.x - px, walker.z - pz) > 3.2;
      const [dx, dz] = [walker.x - van.x, walker.z - van.z];
      const near = Math.hypot(dx, dz);
      if (walker.scared <= 0 && fast > 1.6 && near < 0.95 && dx * van.vx + dz * van.vz > 0) { this.scare(walker, dx, dz); this.noise('hey'); }
      if (walker.scared > 0) {
        walker.scared -= dt;
        walker.vy -= 9 * dt;
        walker.y = Math.max(0.1, walker.y + walker.vy * dt);
        if (walker.y > 0.1) { walker.x += walker.vx * dt; walker.z += walker.vz * dt; }
        figure.look = this.driver.set(van.x, 0.5, van.z);
        if (walker.scared <= 0) { figure.look = null; figure.play('Walking_A', 0.2, 1.15); }
      } else {
        const [tx, tz] = walker.path[walker.at];
        const [ax, az] = [tx - walker.x, tz - walker.z];
        const far = Math.hypot(ax, az);
        if (far < 0.12) walker.at = (walker.at + 1) % walker.path.length;
        else { walker.x += (ax / far) * 0.36 * dt; walker.z += (az / far) * 0.36 * dt; }
        walker.turn = walker.turn + wrap(Math.atan2(ax, az) - walker.turn) * (1 - Math.exp(-8 * dt));
      }
      figure.group.position.set(walker.x, walker.y, walker.z);
      figure.group.rotation.y = walker.turn;
      figure.update(dt, time);
    }
    // Whoever calls comes to the door when the van is close. Until then nobody has to be drawn.
    for (const id of CALL_STOPS) {
      const { person } = STOPS[id], here = talking && state.stop === id;
      const comes = here || (state.calls[id] && Math.hypot(van.x - person[0], van.z - person[1]) < 7.5);
      const who = comes ? whoAt(id, state) : null, there = this.clients.get(id);
      if (who && there?.id !== who) this.seat(id, who);
      else if (there) there.group.visible = Boolean(comes);
    }
    for (const [id, figure] of this.clients) {
      const { person } = STOPS[id];
      const talks = state.talking === figure.id && state.stop === id;
      figure.voice = talks ? live.voice : 0;
      const talk = close(state);
      const far = Math.hypot(van.x - person[0], van.z - person[1]);
      figure.wave = !talk && openAt(id, state) && far < 7;
      figure.look = talk && state.stop === id ? this.eye : far < 4 ? this.seen.set(van.x, 0.5, van.z) : null;
      if (figure.group.visible) figure.update(dt, time);
    }
    this.eye.copy(this.kit.director.camera.position);
    this.crowd.forEach((figure) => { if (figure.group.visible) figure.update(dt, time); });
    if (state.shot === 'later' && state.street === 'party' && Math.random() < dt * 9) {
      const { person } = STOPS[state.stop];
      this.dust.spray({ at: [person[0] + (Math.random() - 0.5) * 2, 1.5, person[1] + 0.4], count: 7, color: ['#ffc83d', '#e4503a', '#3ec6a4', '#6f9bff', '#ff5fa2'], speed: 0.7, up: 0.7, size: 0.028, fall: 1.3, long: 2.2 });
    }
  }
  private eye = new Vector3();
  private seen = new Vector3();

  private moveCones(dt: number) {
    const { van, dummy } = this;
    this.cones.forEach((cone, n) => {
      const [dx, dz] = [cone.x - van.x, cone.z - van.z];
      const [fx, fz] = [Math.sin(van.turn), Math.cos(van.turn)];
      const ahead = dx * fx + dz * fz, side = dx * fz - dz * fx;
      const speed = Math.hypot(van.vx, van.vz);
      if (Math.abs(ahead) < 0.55 && Math.abs(side) < 0.3 && cone.y < 0.3 && speed > 0.5 && !van.wet) {
        const far = Math.hypot(dx, dz) || 1;
        cone.vx = van.vx * 1.15 + (dx / far) * 1.1;
        cone.vz = van.vz * 1.15 + (dz / far) * 1.1;
        cone.vy = 1.7 + speed * 0.32 + dice(n, 1) * 0.8;
        cone.sx = (dice(n, 2) - 0.5) * 17;
        cone.sz = (dice(n, 3) - 0.5) * 17;
        if (!cone.down) { this.noise('cone'); van.vx *= 0.985; van.vz *= 0.985; }
        cone.down = cone.mine = true;
        cone.time = 0;
      }
      // Other drivers are not careful either.
      if (!cone.down) for (const car of this.cars) {
        const [ox, oz] = [cone.x - car.x, cone.z - car.z];
        if (car.speed < 0.4 || Math.abs(ox) > 0.6 || Math.abs(oz) > 0.6) continue;
        const [cx, cz] = [Math.sin(car.turn), Math.cos(car.turn)];
        if (Math.abs(ox * cx + oz * cz) > 0.5 || Math.abs(ox * cz - oz * cx) > 0.27) continue;
        const across = Math.sign(ox * cz - oz * cx) || 1;
        Object.assign(cone, { down: true, mine: false, time: 0, vx: cx * car.speed + cz * across * 0.9, vz: cz * car.speed - cx * across * 0.9, vy: 1.6, sx: (dice(n, 2) - 0.5) * 12, sz: (dice(n, 3) - 0.5) * 12 });
      }
      if (cone.down) {
        cone.time += dt;
        cone.vy -= 12 * dt;
        cone.x += cone.vx * dt;
        cone.z += cone.vz * dt;
        cone.y += cone.vy * dt;
        cone.rx += cone.sx * dt;
        cone.rz += cone.sz * dt;
        const floor = isWater(...tileAt(cone.x, cone.z)) ? -0.5 : 0;
        if (cone.y < floor) {
          cone.y = floor;
          cone.vy = -cone.vy * 0.38;
          cone.vx *= 0.7; cone.vz *= 0.7; cone.sx *= 0.6; cone.sz *= 0.6;
          if (Math.abs(cone.vy) < 0.5) { cone.vy = 0; cone.rx += (Math.PI / 2 - (cone.rx % Math.PI)) * 0.3; cone.sx = cone.sz = 0; cone.vx *= 0.8; cone.vz *= 0.8; }
        }
        // They stand up again when nobody looks.
        if (cone.time > 14 && Math.hypot(cone.home[0] - van.x, cone.home[1] - van.z) > 6) Object.assign(cone, { x: cone.home[0], z: cone.home[1], y: 1.4, vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, down: false, mine: false });
      } else { if (cone.y > 0) { cone.vy -= 12 * dt; cone.y = Math.max(0, cone.y + cone.vy * dt); } }
      dummy.position.set(cone.x, 0.1 + cone.y + (cone.down ? 0.07 : 0), cone.z);
      dummy.rotation.set(cone.rx, cone.turn, cone.rz);
      dummy.scale.setScalar(1.15);
      dummy.updateMatrix();
      this.coneMesh.setMatrixAt(n, dummy.matrix);
    });
    this.coneMesh.instanceMatrix.needsUpdate = true;
    const mine = this.cones.slice(0, 10).filter((cone) => cone.mine).length;
    if (mine > 7 && this.strike === 0) { this.strike = 2.2; this.noise('strike'); }
    if (mine === 0) this.strike = 0;
  }

  private stops(dt: number, time: number, state: StageState) {
    let near: StopId | null = null;
    for (const ring of this.rings) {
      const id = ring.userData.id as StopId;
      const open = openAt(id, state);
      const paint = ring.material as MeshBasicMaterial;
      ring.visible = open && (state.shot === 'drive' || state.shot === 'title');
      const beat = (time * 0.9) % 1;
      ring.scale.setScalar(1 + beat * 0.35);
      paint.opacity = 0.95 * (1 - beat);
      const [x, z] = [ring.position.x, ring.position.z];
      const far = Math.hypot(this.van.x - x, this.van.z - z);
      // Who is there may roll on a little without leaving. Nobody is at a new door until somebody calls from there.
      if ((open || !isCall(id)) && far < (state.near === id ? 1.5 : 0.85) && Math.hypot(this.van.vx, this.van.vz) < 2.6 && !(this.pilot && this.pilotTo !== id)) near = id;
    }
    if (near !== state.near) { setStage({ near }); if (near) this.noise('arrive'); }
    void dt;
  }

  private light(dt: number, time: number, state: StageState) {
    this.scenery.dog.live(time, state.stop === 'mina' && close(state) ? (state.street === 'angry' ? 0 : 1) : 0.2);
    // The roof sign wakes up letter by letter. The second S never sits quite right.
    this.signOn += dt;
    this.scenery.signs.forEach((letterMesh, n) => {
      const paint = letterMesh.material as MeshStandardMaterial;
      const on = this.signOn - 0.5 - n * 0.09;
      let glow = on < 0 ? 0 : on < 0.35 ? (Math.sin(on * 90) > 0 ? 1 : 0.15) : 1;
      if (n === 5 && Math.sin(time * 1.7) > 0.93) glow *= Math.sin(time * 60) > 0 ? 1 : 0.2;
      if (this.strike > 0.01) glow *= Math.sin(time * 26) > 0 ? 1.6 : 0.2;
      paint.emissiveIntensity = glow * (this.kit.quality.glow ? 1.5 : 2.4) * this.kit.glow.power.value;
    });
    // The T slips off its screw and scares the van awake.
    const { swing } = this;
    if (!swing.loose && this.signOn > 2.1) { swing.loose = true; swing.speed = 1; this.noise('knock'); this.tilt.vp = -1.8; this.tilt.vr = 1.2; this.van.y = 0.01; this.van.vy = 1.5; }
    if (swing.loose) {
      swing.speed += (-34 * Math.sin(swing.at - 0.2) - 1.5 * swing.speed) * dt;
      swing.at += swing.speed * dt;
      // It turns around the screw at its top left.
      const tee = this.scenery.signs.at(-1)!;
      const home = (tee.userData.home ??= tee.position.clone()) as Vector3;
      const [c, s] = [Math.cos(swing.at), Math.sin(swing.at)];
      tee.rotation.z = -swing.at;
      tee.position.set(home.x - 0.3 + 0.3 * c - 0.9 * s, home.y + 0.9 - 0.3 * s - 0.9 * c, home.z);
    }
    if (this.strike > 0.02) this.strike = Math.max(0.01, this.strike - dt);
    const near = close(state);
    const { person, out } = STOPS[state.stop];
    const face = Math.atan2(out[0], out[1]);
    const place = (light: SpotLight, right: number, up: number, front: number) => {
      light.position.set(person[0] + Math.cos(face) * right + Math.sin(face) * front, up, person[1] - Math.sin(face) * right + Math.cos(face) * front);
      light.target.position.set(person[0], 0.5, person[1]);
    };
    place(this.key, 0.75, 1.25, 1.55);
    place(this.rim, -1.05, 1.2, -0.55);
    const t = 1 - Math.exp(-5 * dt);
    this.key.intensity += ((near ? 9 : 0) - this.key.intensity) * t;
    this.rim.intensity += ((near ? 9 : 0) - this.rim.intensity) * t;
    // Two real lamps: they stand where the picture is.
    const [hx, hz] = near ? person : [this.van.x, this.van.z];
    const nearest = this.scenery.lamps.map((lamp) => ({ lamp, far: Math.hypot(lamp.at[0] - hx, lamp.at[1] - hz) })).sort((a, b) => a.far - b.far);
    this.lamps.forEach((light, n) => {
      const { lamp, far } = nearest[n];
      light.position.set(lamp.at[0] + Math.cos(lamp.turn) * 0.25, 1.05, lamp.at[1] - Math.sin(lamp.turn) * 0.25);
      light.intensity = 2.8 * Math.max(0, 1 - far / 3.2) * this.kit.glow.power.value;
    });
  }

  frame(state: StageState): { frame: Frame; moves?: boolean } {
    const { person, out } = STOPS[state.stop];
    const face = Math.atan2(out[0], out[1]);
    switch (state.shot) {
      case 'drive': {
        this.lead.x += (this.van.vx * 0.32 - this.lead.x) * 0.06;
        this.lead.z += (this.van.vz * 0.32 - this.lead.z) * 0.06;
        const speed = Math.hypot(this.van.vx, this.van.vz);
        const t = this.parked, part = t * t * (3 - 2 * t);
        const door: Frame = { at: new Vector3(this.van.x * 0.4 + person[0] * 0.6, 0.95, this.van.z * 0.4 + person[1] * 0.6), yaw: VIEW.yaw + Math.atan2(Math.sin(face - VIEW.yaw), Math.cos(face - VIEW.yaw)) * 0.55, pitch: STEEP[state.stop.slice(0, 3)] ?? 0.5, lens: 28, high: 4.4, across: 3.4, wide: [0.3, 0.5], tall: [0.5, 0.3], whole: [3.5, 4.1] };
        return { moves: true, frame: { toward: { frame: door, part }, at: new Vector3(this.van.x + this.lead.x, 0.2, this.van.z + this.lead.z), yaw: VIEW.yaw, pitch: VIEW.pitch, lens: 30 + speed * 0.35, high: 8.6, across: 6.6, wide: [0.52, 0.54], tall: [0.5, 0.48] } };
      }
      case 'client':
        return { frame: { at: new Vector3(person[0], 0.47, person[1]), yaw: face - 0.5, pitch: 0.05, lens: 28, high: 1.36, across: 1.02, wide: [0.33, 0.52], tall: [0.5, 0.3], most: ACROSS } };
      case 'client-close':
        return { frame: { at: new Vector3(person[0], 0.52, person[1]), yaw: face - 0.28, pitch: 0.02, lens: 25, high: 0.92, across: 0.74, wide: [0.3, 0.47], tall: [0.5, 0.29] } };
      case 'marquee':
        return { frame: { at: new Vector3(person[0] - 0.34, 1.0, person[1]), yaw: face - 0.12, pitch: 0.03, lens: 32, high: 1.5, across: 1.9, wide: [0.3, 0.44], tall: [0.5, 0.3], whole: [1.96, 1.2] } };
      case 'later':
        if (state.stop === 'walt') return { frame: { at: new Vector3(person[0] - 0.2, 0.78, person[1]), yaw: face - 0.12, pitch: 0.06, lens: 28, high: 2.5, across: 2.2, wide: [0.4, 0.5], tall: [0.5, 0.32], most: ACROSS } };
        // First the whole street, then the jar.
        if (state.bug && (state.bug.state === 'caught' || state.bug.state === 'loose')) return { moves: true, frame: { at: new Vector3((person[0] + this.jarAt.x) / 2, 0.44, (person[1] + this.jarAt.z) / 2), yaw: face - 0.1, pitch: 0.12, lens: 26, high: 1.16, across: 1.02, wide: [0.4, 0.5], tall: [0.5, 0.33], most: ACROSS } };
        return { frame: { at: new Vector3(person[0] - 0.1 * out[1], 0.55, person[1]), yaw: face - 0.12, pitch: 0.16, lens: 28, high: 2.1, across: 2.1, wide: [0.42, 0.54], tall: [0.5, 0.34], most: ACROSS }, moves: true };
      default: {
        const [x, z] = middle(STUDIO);
        return { frame: { at: new Vector3(x + 0.1, 1.6, z + 0.6), yaw: 0.36, pitch: 0.2, lens: 32, high: 4.7, across: 3.5, wide: [0.66, 0.46], tall: [0.5, 0.3] } };
      }
    }
  }
}
/** Houses across the street stand in the way of these doors, so the camera looks over them. */
const STEEP: Record<string, number> = { sho: 0.62, mid: 0.62, big: 0.74 };
/** Lamps and houses on the other side of the street begin right behind this. */
const ACROSS = 2.3;
/** Something is to do here. A door without a name is open as long as somebody calls from it. */
const openAt = (id: StopId, { open, calls }: StageState) => (isCall(id) ? Boolean(calls[id]) : open.includes(id));
/** The camera stands in front of somebody. */
const close = ({ shot }: StageState) => shot === 'client' || shot === 'client-close' || shot === 'later' || shot === 'marquee';
const CARMAT = new Matrix4();
const WHEELMAT = new Matrix4();
const loose = (home: Spot): Loose => ({ x: home[0], y: 0, z: home[1], vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, sx: 0, sz: 0, turn: dice(home[0], home[1]) * 6, home, down: false, time: 0, mine: false });

const beamPaint = () => new MeshBasicMaterial({ color: '#ffdf9e', transparent: true, depthWrite: false, opacity: 0.5, blending: AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, map: null, alphaMap: wedge() });
const wedge = () => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const pen = canvas.getContext('2d')!;
  const data = pen.createImageData(128, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
    // The top of the picture lies at the van, the bottom far ahead of it.
    const far = y / 127, side = Math.abs(x / 127 - 0.5) * 2;
    const wide = 0.3 + far * 0.62;
    const v = Math.max(0, 1 - (side / wide) ** 2) * (1 - far) ** 1.2 * Math.min(1, far * 9);
    data.data.set([v * 255, v * 255, v * 255, 255], (y * 128 + x) * 4);
  }
  pen.putImageData(data, 0, 0);
  return new CanvasTexture(canvas);
};

/**
 * The light of the lighthouse: a cone of air that is bright near the lamp. It turns right through the place where we look from.
 * Close to the eye it has to be gone, or it lies over the whole town like a grey wedge.
 */
const shinePaint = () => {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 64;
  const pen = canvas.getContext('2d')!;
  const fade = pen.createLinearGradient(0, 0, 0, 64);
  fade.addColorStop(0, '#5a5a5a');
  fade.addColorStop(1, '#000');
  pen.fillStyle = fade;
  pen.fillRect(0, 0, 1, 64);
  const paint = new MeshBasicMaterial({ color: '#ffe7b0', transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, alphaMap: new CanvasTexture(canvas), opacity: 0.5, fog: false });
  paint.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSeen;').replace('#include <project_vertex>', '#include <project_vertex>\nvSeen = mvPosition.xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSeen;').replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\ndiffuseColor.a *= smoothstep(9.0, 17.0, length(vSeen));');
  };
  return paint;
};
