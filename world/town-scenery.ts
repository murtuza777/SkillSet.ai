import { BoxGeometry, Color, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SphereGeometry, TorusGeometry, Vector3, type BufferGeometry, type Material } from 'three';

import type { Assets } from './assets';
import { bitsPaint } from './bits-paint';
import { makeKiosk } from './kiosk';
import { NEW } from './offices';
import { lampPicture, toyPaint, type Glow } from './paint';
import { box, build, drawn, moved, signLetters, type Bit } from './shapes';
import type { CallStop, StopId } from './stage';
import { DEEP, dice, isRoad, isWater, letter, middle, NORTH, roadPiece, STOPS, STUDIO, TILE, TILES, WIDE, type Spot } from './town-map';
import { makePhoneBox } from './van-model';

const QUARTER = Math.PI / 2;
/** Tables and food are a little too big on purpose, so you can see what people eat. */
const TABLE = 0.21;
/** Which house stands on a tile, and how high its roof is. */
const NAMED: Record<string, string> = { R: 'building_E', T: 'building_G', M: 'building_A', P: 'building_H', S: 'building_D', W: 'building_C', J: 'kiosk' };
export const ROOF: Record<string, number> = { building_A: 1.65, building_B: 1.65, building_C: 2.35, building_D: 2.35, building_E: 2.35, building_F: 2.35, building_G: 2.35, building_H: 3.05, kiosk: 1.2 };
export const houseOn = (i: number, j: number) => {
  const what = letter(i, j);
  if (NAMED[what]) return NAMED[what];
  if (what === 'b') return dice(i, j) < 0.5 ? 'building_A' : 'building_B';
  return `building_${'CDEFGH'[Math.floor(dice(i, j) * 6)]}`;
};
/** The houses we built ourselves, by their letter. */
const NEWER: Record<string, keyof typeof NEW> = { 1: 'shop', 2: 'shop', 3: 'shop', 4: 'office', 5: 'office', 6: 'office', o: 'office', 7: 'tower', 8: 'spire' };
/** A house looks at the street, and at the camera when it can. */
const facing = (i: number, j: number) => (isRoad(i, j + 1) ? 0 : isRoad(i + 1, j) ? 1 : isRoad(i - 1, j) ? 3 : isRoad(i, j - 1) ? 2 : 0);

const SIGNS: Record<Exclude<StopId, 'workshop' | 'walt' | CallStop>, { text: string; ink: string; back: string }> = {
  rosa: { text: "Rosa's Diner", ink: '#fff6de', back: '#d63a26' },
  theo: { text: 'Low Tide', ink: '#bfe9ff', back: '#1b4f73' },
  mina: { text: 'Paws & Claws', ink: '#e6fff5', back: '#1f7a66' },
  post: { text: 'Harbour Post', ink: '#f3e6ff', back: '#5b3a8c' },
  june: { text: 'The Cone', ink: '#e2fbff', back: '#0d6f94' },
};

export interface Lamp { at: Spot; turn: number }

export const buildScenery = (assets: Assets, glow: Glow) => {
  const group = new Group();
  const many = new Map<string, Matrix4[]>();
  const add = (toy: string, matrix: Matrix4) => { const list = many.get(toy); if (list) list.push(matrix); else many.set(toy, [matrix]); };
  const lamps: Lamp[] = [];
  const trees: Spot[] = [];

  const built = new Map<keyof typeof NEW, Matrix4[]>();
  for (const [i, j] of TILES) {
    const what = letter(i, j);
    const [x, z] = middle([i, j]);
    if (what === '~') continue;
    if (what === '#') {
      const { piece, turns } = roadPiece(i, j);
      const crossing = piece === 'road_straight' && (roadPiece(i, j - 1).piece === 'road_junction' || dice(i, j, 3) < 0.09);
      add(crossing ? 'road_straight_crossing' : piece, moved(x, 0, z, turns * QUARTER));
      if (piece === 'road_straight' && (i + j) % 2 === 0) {
        const side = (i + j) % 4 === 0 ? 1 : -1;
        // In front of a door the lamp stands aside, or it hides the client from the camera.
        const aside = Object.values(STOPS).some(({ road }) => road[0] === i && road[1] === j) ? 0.95 : 0;
        lamps.push(turns ? { at: [x + aside, z + side * 0.9], turn: side > 0 ? QUARTER : -QUARTER } : { at: [x + side * 0.9, z + aside], turn: side > 0 ? Math.PI : 0 });
      }
      continue;
    }
    if (what === 'd') continue;
    add('base', moved(x, 0, z));
    if (what === 't' || what === 'p') {
      const count = what === 't' ? 3 : 1 + Math.floor(dice(i, j, 5) * 2);
      for (let n = 0; n < count; n++) {
        const [tx, tz] = [x + (dice(i, j, n + 10) - 0.5) * 1.3, z + (dice(i, j, n + 20) - 0.5) * 1.3];
        add(dice(i, j, n + 30) < 0.5 ? 'tree_single_A' : 'tree_single_B', moved(tx, 0.18, tz, dice(i, j, n) * 6, 0.72 + dice(i, j, n + 40) * 0.35));
        if (what === 'p') trees.push([tx, tz]);
      }
      if (what === 'p') { add('bench', moved(x + 0.55, 0.1, z + 0.5, dice(i, j, 8) * 6)); add('bush', moved(x - 0.6, 0.1, z + 0.62)); }
      continue;
    }
    if (what === 's') {
      if (dice(i, j, 1) < 0.5) add('bench', moved(x + 0.2, 0.1, z + 0.5, Math.PI));
      if (dice(i, j, 2) < 0.4) { add('tree_single_B', moved(x - 0.55, 0.12, z - 0.4, i, 0.62)); trees.push([x - 0.55, z - 0.4]); }
      if (j === DEEP - 3 && i % 3 === 1) lamps.push({ at: [x, z + 0.8], turn: QUARTER });
      continue;
    }
    if (what === 'X') continue;
    // June has no house, only her kiosk.
    if (what === 'J') continue;
    const shape = NEWER[what] ?? (what === 'k' ? (dice(i, j) < 0.5 ? 'tower' : 'spire') : null);
    if (shape) {
      // Where nobody calls a house may be smaller, so the towers with a door stay the tallest.
      const matrix = moved(x, 0, z).scale(what === 'k' ? new Vector3(0.94, 0.62 + dice(i, j, 6) * 0.26, 0.94) : what === 'o' ? new Vector3(1, 0.82 + dice(i, j, 6) * 0.3, 1) : new Vector3(1, 1, 1));
      const list = built.get(shape);
      if (list) list.push(matrix); else built.set(shape, [matrix]);
      continue;
    }
    const turn = facing(i, j);
    add(houseOn(i, j), moved(x, 0, z, turn * QUARTER));
    const [ox, oz] = [Math.round(Math.sin(turn * QUARTER)), Math.round(Math.cos(turn * QUARTER))];
    const corner = (n: number, far = 0.88): Spot => [x + ox * far + oz * n, z + oz * far + ox * n];
    if (!NAMED[what]) {
      const pick = dice(i, j, 7);
      const [bx, bz] = corner(0.72);
      if (pick < 0.3) add('bush', moved(bx, 0.1, bz));
      else if (pick < 0.42) add('firehydrant', moved(bx, 0.1, bz));
      else if (pick < 0.55) add('dumpster', moved(...([corner(-0.6)[0], 0.1, corner(-0.6)[1]] as [number, number, number]), turn * QUARTER));
      if (dice(i, j, 9) < 0.25) add('watertower', moved(x + 0.3, ROOF[houseOn(i, j)] - 0.05, z - 0.2, dice(i, j) * 6, 0.9));
    }
  }
  // The lamp of this model hangs to its left, so it is turned around.
  for (const { at, turn } of lamps) add('streetlight', moved(at[0], 0.1, at[1], turn + Math.PI, 1.15));

  // The set is a little greyer than the people in it, so faces stand out.
  const plain = toyPaint(glow, assets.toySheet, { color: '#c3d0d8' });
  const house = toyPaint(glow, assets.toySheet, { color: '#b4c4cf' }, true);
  const place = (geometry: BufferGeometry, material: Material, list: Matrix4[], shadow = true) => {
    const mesh = new InstancedMesh(geometry, material, list.length);
    list.forEach((matrix, n) => mesh.setMatrixAt(n, matrix));
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
    return mesh;
  };
  const flat = /^(road_|base$)/;
  for (const [toy, list] of many) place(assets.toy(toy), /^(building_|watertower)/.test(toy) ? house : plain, list, !flat.test(toy));
  const own = toyPaint(glow, null, { color: '#b4c4cf', vertexColors: true }, true);
  for (const [shape, list] of built) {
    const mesh = place(NEW[shape](), own, list);
    // The same house, but every one has its own colour of stone.
    list.forEach((_, n) => mesh.setColorAt(n, new Color(['#ffffff', '#cfe3e0', '#ffdcc8', '#d9d6f2', '#f3e6c4'][n % 5])));
  }

  // The heads of the street lamps, and the light they throw.
  const heads = lamps.map(({ at, turn }) => moved(at[0] + Math.cos(turn) * 0.21, 1.075, at[1] - Math.sin(turn) * 0.21, turn));
  const bulb = build([[box(0.13, 0.035, 0.062, 0.01), '#ffd79a', {}, 5]]);
  place(bulb, bitsPaint(glow), heads, false);
  const north = middle([0, -NORTH])[1];
  const wide = Math.max(WIDE, DEEP + NORTH) * TILE + 4;
  const corner: Spot = [-wide / 2, north - 2];
  const shops = (Object.keys(SIGNS) as (keyof typeof SIGNS)[]).map((id) => ({ at: [STOPS[id].person[0] - 0.2, STOPS[id].person[1]] as Spot, size: 2, color: { rosa: '#ff7a52', theo: '#5fb7ff', mina: '#5fe0b8', post: '#b98aff', june: '#6fe3ff' }[id], strength: 0.8 }));
  const [px, pz] = middle(STOPS.workshop.tile);
  glow.lamps.value = lampPicture([
    ...lamps.map(({ at, turn }) => ({ at: [at[0] + Math.cos(turn) * 0.4, at[1] - Math.sin(turn) * 0.4] as Spot, size: 2.7, color: '#ffa347' })),
    ...shops, { at: STOPS.walt.person, size: 2.4, color: '#ffc36a', strength: 0.9 }, { at: [px, pz], size: 1.9, color: '#ff6a4a', strength: 0.9 },
    { at: [middle(STUDIO)[0], middle(STUDIO)[1] + 1.1], size: 2.6, color: '#ffd45e' },
  ], corner, wide);
  glow.area.value.set(corner[0], corner[1], 1 / wide);

  // Shop signs stand on the roofs. They glow a little, so you find them at night.
  for (const [id, { text, ink, back }] of Object.entries(SIGNS) as [keyof typeof SIGNS, (typeof SIGNS)[keyof typeof SIGNS]][]) {
    const picture = drawn(512, 128, (pen) => {
      pen.fillStyle = back;
      pen.fillRect(0, 0, 512, 128);
      pen.strokeStyle = ink;
      pen.lineWidth = 7;
      pen.strokeRect(12, 12, 488, 104);
      pen.fillStyle = ink;
      pen.font = "68px 'Dela Gothic One', sans-serif";
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      pen.fillText(text, 256, 68, 452);
    });
    const [x, z] = middle(STOPS[id].tile);
    const roof = ROOF[NAMED[letter(...STOPS[id].tile)]];
    const board = new Group();
    const back1 = new Mesh(new BoxGeometry(1.46, 0.4, 0.07), new MeshStandardMaterial({ color: '#1b2a33', roughness: 0.7 }));
    const front = new Mesh(new PlaneGeometry(1.4, 0.35), new MeshStandardMaterial({ map: picture, emissive: '#ffffff', emissiveMap: picture, emissiveIntensity: 0.85 }));
    front.position.z = 0.037;
    back1.castShadow = true;
    board.add(back1, front);
    board.position.set(x, roof + 0.27, z + 0.5);
    board.name = `sign-${id}`;
    group.add(board);
  }

  // Neon over the door, and what stands in front of it.
  const inside = toyPaint(glow, assets.toySheet, { color: '#e6ecef' });
  const small = new Map<string, Matrix4[]>();
  const stand = (toy: string, id: StopId, right: number, up: number, front: number, turn = 0, size = TABLE) => {
    const { tile, out } = STOPS[id];
    const [x, z] = middle(tile);
    const face = Math.atan2(out[0], out[1]);
    const matrix = moved(x + Math.cos(face) * right + Math.sin(face) * front, 0.1 + up, z - Math.sin(face) * right + Math.cos(face) * front, face + turn, size);
    const list = small.get(toy);
    if (list) list.push(matrix); else small.set(toy, [matrix]);
  };
  const table = (id: StopId, right: number, front: number, on: [string, number, number][]) => {
    stand('table_round_A', id, right, 0, front);
    stand('cafe_chair', id, right - 0.17, 0, front, Math.PI / 2);
    stand('cafe_chair', id, right + 0.17, 0, front, -Math.PI / 2);
    for (const [toy, dx, dz] of on) stand(toy, id, right + dx * 0.84, 0.21, front + dz * 0.84, dx * 9);
  };
  table('rosa', 0.78, 0.9, [['food_burger', -0.05, 0.02], ['ketchup', 0.05, -0.04], ['mustard', 0.08, 0.01]]);
  table('rosa', -0.72, 0.9, [['plate', 0, 0.02], ['menu', 0.05, -0.05]]);
  table('theo', 0.72, 0.9, [['food_dinner', 0, 0.02], ['menu', 0.07, -0.05]]);
  table('theo', -0.72, 0.9, [['plate', 0.03, 0.02]]);
  stand('Barrel_A', 'theo', -0.98, 0, 0.78, 0, 0.2);
  stand('bush', 'mina', -0.42, 0, 0.86, 0, 1);
  stand('crate', 'mina', 0.86, 0, 0.8, 0.3, 0.2);
  stand('Pallet_Small', 'post', 0.7, 0, 0.86, 0.1, 0.2);
  stand('parcel_B', 'post', 0.66, 0.04, 0.86, 0.2, 0.25);
  stand('parcel_C', 'post', 0.8, 0.04, 0.88, 0.7, 0.25);
  for (const [toy, list] of small) place(assets.toy(toy), inside, list);
  const dog = makeDog(glow);
  {
    const { tile, out } = STOPS.mina, [x, z] = middle(tile), face = Math.atan2(out[0], out[1]);
    dog.group.position.set(x + Math.cos(face) * 0.86 + Math.sin(face) * 0.8, 0.13, z - Math.sin(face) * 0.86 + Math.cos(face) * 0.8);
    dog.group.rotation.y = face + 0.12;
    group.add(dog.group);
  }

  const neon: Record<keyof typeof SIGNS, [string, string]> = { rosa: ["Rosa's", '#ff7a5c'], theo: ['Low Tide', '#74c8ff'], mina: ['Paws', '#6ff0c6'], post: ['POST', '#c9a2ff'], june: ['Ice!', '#7fe6ff'] };
  for (const [id, [word, color]] of Object.entries(neon) as [keyof typeof SIGNS, [string, string]][]) {
    const picture = drawn(512, 192, (pen) => {
      pen.font = "110px 'Kalam', 'Dela Gothic One', sans-serif";
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      pen.lineJoin = 'round';
      pen.shadowColor = color;
      for (const [blur, wide, ink] of [[46, 16, color], [22, 10, color], [0, 4, '#fff4ea']] as [number, number, string][]) {
        pen.shadowBlur = blur;
        pen.strokeStyle = ink;
        pen.lineWidth = wide;
        pen.strokeText(word, 256, 104, 470);
      }
    });
    const [x, z] = middle(STOPS[id].tile);
    const sign = new Mesh(new PlaneGeometry(1.25, 0.47), new MeshBasicMaterial({ map: picture, transparent: true, depthWrite: false, fog: false, color: new Color(1.5, 1.5, 1.5) }));
    sign.position.set(x + { rosa: 0.16, theo: -0.1, mina: 0.12, post: -0.05, june: 0.1 }[id], 1.0, z + { rosa: 0.82, theo: 0.84, mina: 0.84, post: 0.8, june: 0.84 }[id]);
    sign.name = `neon-${id}`;
    group.add(sign);
  }

  const kiosk = makeKiosk(glow);
  kiosk.position.set(middle(STOPS.june.tile)[0], 0.1, middle(STOPS.june.tile)[1]);
  group.add(kiosk);

  // The studio's own sign: real letters on the roof, one by one.
  const roofSign = new Group();
  const letters = signLetters('SKILLSET');
  const total = letters.at(-1)!.at + letters.at(-1)!.wide;
  const signs = letters.map(({ geometry, at, wide: letterWide }) => {
    geometry.translate(-letterWide / 2, 0, -0.08);
    const material = new MeshStandardMaterial({ color: '#ffc83d', emissive: '#ffa51f', emissiveIntensity: 0, roughness: 0.4 });
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.position.x = at + letterWide / 2 - total / 2;
    roofSign.add(mesh);
    return mesh;
  });
  const size = 0.41;
  roofSign.scale.setScalar(size);
  const [sx, sz] = middle(STUDIO);
  roofSign.position.set(sx, ROOF.building_D + 0.12, sz + 0.55);
  group.add(roofSign);
  const frame = new Mesh(build([
    [new CylinderGeometry(0.018, 0.018, total * size, 6), '#26323a', { turn: [0, 0, QUARTER], at: [0, -0.02, 0] }],
    [new CylinderGeometry(0.018, 0.018, total * size, 6), '#26323a', { turn: [0, 0, QUARTER], at: [0, 0.2, -0.06] }],
    ...[-1.1, -0.4, 0.4, 1.1].map((x) => [new CylinderGeometry(0.014, 0.014, 0.5, 6), '#26323a', { at: [x, 0.02, -0.12], turn: [0.35, 0, 0] }] as [BufferGeometry, string, object]),
  ]), bitsPaint());
  frame.position.copy(roofSign.position);
  group.add(frame);

  // Phone box, pier, land, and what stands in the water.
  const phoneBox = new Mesh(makePhoneBox(), bitsPaint(glow));
  phoneBox.position.set(px, 0.1, pz);
  phoneBox.rotation.y = -QUARTER;
  phoneBox.castShadow = true;
  group.add(phoneBox);

  const planks: Matrix4[] = [];
  const posts: Matrix4[] = [];
  for (let j = DEEP - 3; j < DEEP; j++) for (let n = 0; n < 6; n++) {
    const [x, z] = middle([letterColumn('d'), j]);
    planks.push(moved(x + (dice(n, j) - 0.5) * 0.04, 0.03, z - 0.84 + n * 0.336, (dice(n, j, 2) - 0.5) * 0.03));
    if (n % 3 === 0) posts.push(moved(x - 0.8, -0.2, z - 0.7 + n * 0.336), moved(x + 0.8, -0.2, z - 0.7 + n * 0.336));
  }
  const wood = bitsPaint(glow, { roughness: 0.9 });
  place(build([[box(1.7, 0.07, 0.3, 0.02), '#8a5a3c']]), wood, planks);
  place(build([[new CylinderGeometry(0.07, 0.07, 0.8, 8), '#5e3a24']]), wood, posts);

  const deep = (DEEP - 2 + NORTH) * TILE;
  const land = new Mesh(new BoxGeometry(WIDE * TILE + 0.5, 0.9, deep + 0.5), new MeshStandardMaterial({ color: '#6a6f78', roughness: 1 }));
  land.position.set(0, -0.46, north - TILE / 2 + deep / 2);
  land.receiveShadow = true;
  group.add(land);

  // Hills far away, so the town does not end at a table's edge.
  const hills: Matrix4[] = [];
  for (let n = 0; n < 26; n++) {
    const angle = Math.PI * (0.96 + (n / 25) * 1.08), far = 34 + dice(n, 1) * 14;
    const hill = moved(Math.cos(angle) * far * 1.25, -1.5, Math.sin(angle) * far * 0.9 - 2 - NORTH * 1.6, dice(n, 2) * 6);
    hills.push(hill.scale(new Vector3(7 + dice(n, 3) * 6, 2.6 + dice(n, 4) * 3.4, 7 + dice(n, 5) * 4)));
  }
  place(new SphereGeometry(1, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), new MeshStandardMaterial({ color: '#1c4a4a', roughness: 1, flatShading: true }), hills, false);
  const ground = new Mesh(new PlaneGeometry(170, 70).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: '#173d3f', roughness: 1 }));
  ground.position.set(0, -0.3, -46);
  group.add(ground);

  return { group, trees, signs, roofSign, lamps, dog, moonAt: new Vector3(-16, 20, 9) };
};

const letterColumn = (what: string) => TILES.find((tile) => letter(...tile) === what)![0];
export const shoreLine = () => middle([0, DEEP - 2])[1] - TILE / 2 + 0.25;
export { isWater };

/** Mina's patient. It sits in the crate, listens with its head on one side, and is happy about everybody. */
const makeDog = (glow: Glow) => {
  const paint = bitsPaint(glow, { roughness: 0.85 });
  const fur = '#e2954a', dark = '#7c4424', light = '#fff0d6', ink = '#1d1412';
  const ball = (size: number) => new SphereGeometry(size, 18, 14);
  const body = new Mesh(build([
    [ball(0.1), fur, { at: [0, 0.09, -0.02], size: [1, 1.25, 0.95] }], [ball(0.07), light, { at: [0, 0.11, 0.045], size: [0.9, 1.2, 0.7] }],
    // Two paws on the edge of the crate.
    [box(0.05, 0.035, 0.075, 0.016), light, { at: [-0.06, 0.105, 0.135] }], [box(0.05, 0.035, 0.075, 0.016), light, { at: [0.06, 0.105, 0.135] }],
    [new TorusGeometry(0.066, 0.013, 8, 22), '#e4503a', { at: [0, 0.2, 0], turn: [Math.PI / 2 - 0.12, 0, 0] }], [new CylinderGeometry(0.018, 0.018, 0.008, 12), '#ffc83d', { at: [0, 0.18, 0.075], turn: [Math.PI / 2, 0, 0] }, 0.3],
  ]), paint);
  const head = new Mesh(build([
    [box(0.19, 0.165, 0.16, 0.07, 5), fur, { at: [0, 0.085, 0] }], [box(0.06, 0.13, 0.03, 0.014), light, { at: [0, 0.115, 0.07] }],
    [box(0.112, 0.082, 0.1, 0.036, 4), light, { at: [0, 0.05, 0.09] }], [box(0.05, 0.034, 0.03, 0.013), ink, { at: [0, 0.083, 0.137] }],
    [box(0.036, 0.05, 0.012, 0.006), '#ff7f8c', { at: [0.012, 0.004, 0.122], turn: [0.35, 0, 0] }],
    ...[-1, 1].flatMap((side): Bit[] => [
      [ball(0.0165), ink, { at: [side * 0.049, 0.108, 0.077], size: [1, 1.25, 0.6] }], [ball(0.005), '#ffffff', { at: [side * 0.049 + 0.005, 0.116, 0.087] }, 0.6],
      [box(0.036, 0.13, 0.085, 0.016), dark, { at: [side * 0.104, 0.082, 0.004], turn: [0, 0, side * 0.2] }],
    ]),
  ]), paint);
  head.position.set(0, 0.2, 0.012);
  const tail = new Mesh(build([[box(0.034, 0.15, 0.034, 0.016), fur, { at: [0, 0.07, 0] }], [ball(0.021), light, { at: [0, 0.145, 0] }]]), paint);
  tail.position.set(0, 0.11, -0.1);
  const group = new Group();
  group.scale.setScalar(1.12);
  group.add(body, head, tail);
  for (const mesh of [body, head, tail]) { mesh.castShadow = true; mesh.receiveShadow = true; }
  return {
    group,
    /** `joy` 0 to 1: how glad it is right now. */
    live: (time: number, joy: number) => {
      const lean = Math.sin(time * 0.8) + Math.sin(time * 0.37) * 0.7;
      head.rotation.set(Math.sin(time * 1.3) * 0.05 - joy * 0.08, Math.sin(time * 0.53) * 0.28, Math.max(-1, Math.min(1, lean * 2.4)) * 0.24);
      head.position.y = 0.2 + Math.abs(Math.sin(time * 5.2)) * 0.02 * joy;
      tail.rotation.set(-0.35, 0, Math.sin(time * (9 + joy * 9)) * (0.35 + joy * 0.35));
    },
  };
};
