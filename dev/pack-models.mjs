/**
 * Packs the free KayKit models (CC0) into the two small files the game loads.
 *
 *   node dev/pack-models.mjs <folder with the KayKit packs> public/models
 *
 * toys.glb    Every still thing. All of them share one colour sheet (toys.webp), so a whole
 *             street can be drawn with one material. Vertex colour is not colour here:
 *             red = soft shade baked into corners, green = a random number per window or
 *             lamp, blue = 0 plain, 128 lamp, 255 window.
 * people.glb  One skeleton, three bodies, four heads and the moves we use. The game mixes
 *             a body and a head and repaints their colour sheet (people.webp).
 */
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

import { Accessor, Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { dedup, meshopt, prune } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { BufferAttribute, BufferGeometry, DoubleSide, Matrix4, Quaternion, Ray, Vector3 } from 'three';
import { MeshBVH } from 'three-mesh-bvh';

const [from, to] = process.argv.slice(2);
if (!from || !to) throw new Error('Usage: node dev/pack-models.mjs <KayKit folder> <output folder>');
mkdirSync(to, { recursive: true });
await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

/** Pack folder, its colour sheet, where that sheet sits on the shared one, and what we take. */
const SHEET = { wide: 3, high: 2, cell: 512 };
const PACKS = {
  city: {
    at: [0, 0], folder: 'City-Builder', sheet: 'citybits_texture.png',
    take: ['base', 'bench', 'bush', 'box_A', 'box_B', 'dumpster', 'firehydrant', 'streetlight', 'trafficlight_A', 'trash_A', 'trash_B', 'watertower', 'road_corner', 'road_corner_curved', 'road_junction', 'road_straight', 'road_straight_crossing', 'road_tsplit', 'car_hatchback', 'car_police', 'car_sedan', 'car_stationwagon', 'car_taxi', ...'ABCDEFGH'.split('').map((x) => `building_${x}_withoutBase`)],
  },
  home: {
    at: [1, 0], folder: 'Furniture', sheet: 'furniturebits_texture.png',
    take: ['table_medium_long', 'table_medium', 'table_low', 'table_small', 'couch_pillows', 'armchair_pillows', 'lamp_standing', 'lamp_table', 'cabinet_medium_decorated', 'cabinet_small_decorated', 'shelf_B_large_decorated', 'shelf_B_small_decorated', 'shelf_A_big', 'rug_rectangle_B', 'rug_rectangle_stripes_A', 'rug_oval_A', 'cactus_medium_A', 'cactus_medium_B', 'cactus_small_A', 'chair_A', 'chair_B', 'book_set', 'book_single', 'pictureframe_large_A', 'pictureframe_medium', 'pictureframe_small_A', 'pictureframe_small_C'],
  },
  food: {
    at: [2, 0], folder: 'Restaurant', sheet: 'restaurantbits_texture.png',
    take: ['food_burger', 'food_dinner', 'plate', 'menu', 'crate', 'table_round_A', 'chair_A', 'chair_stool', 'jar_A_medium', 'wall_orderwindow_decorated', 'kitchencounter_straight_A', 'mustard', 'ketchup'],
    as: { chair_A: 'cafe_chair' },
  },
  proto: { at: [0, 1], folder: 'Prototype', sheet: 'prototypebits_texture.png', take: ['Box_A', 'Box_B', 'Box_C', 'Barrel_A', 'Pallet_Small', 'Coin_A'], as: { Box_A: 'parcel_A', Box_B: 'parcel_B', Box_C: 'parcel_C' } },
  land: {
    at: [1, 1], folder: 'Medieval', sheet: 'hexagons_medieval.png',
    take: ['tree_single_A', 'tree_single_B', 'trees_A_medium', 'rock_single_A', 'rock_single_C', 'rock_single_E', 'building_windmill_red', 'building_home_A_yellow', 'building_home_A_blue', 'cloud_big', 'cloud_small', 'fence_wood_straight', 'waterplant_A'],
  },
};
/** Parts that turn are kept apart. */
const APART = /_fan_|_wheel_/;

const find = (folder, name) => execSync(`find ${JSON.stringify(from)} -path '*${folder}*' -name ${JSON.stringify(name)}`).toString().split('\n')[0];
const kb = (path) => `${basename(path)} ${Math.round(statSync(path).size / 1024)} KB`;

/** How much sky each corner of a model sees, from 0 to 1. The floor counts, so feet get dark. */
const shade = (position, normal, index) => {
  const geometry = new BufferGeometry();
  const floor = position.length / 3;
  const low = Math.min(...Array.from({ length: floor }, (_, i) => position[i * 3 + 1]));
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([...position, -9, low, -9, 9, low, -9, 9, low, 9, -9, low, 9]), 3));
  geometry.setIndex([...index, floor, floor + 2, floor + 1, floor, floor + 3, floor + 2]);
  geometry.computeBoundingBox();
  const size = geometry.boundingBox.getSize(new Vector3());
  const reach = Math.min(1.1, Math.max(0.12, size.y * 0.55));
  const bvh = new MeshBVH(geometry);
  const rays = 64;
  const up = new Vector3(0, 0, 1);
  const out = new Uint8Array(floor);
  const point = new Vector3(), way = new Vector3(), face = new Vector3(), turn = new Quaternion(), ray = new Ray();
  for (let i = 0; i < floor; i++) {
    point.fromArray(position, i * 3);
    face.fromArray(normal, i * 3).normalize();
    turn.setFromUnitVectors(up, face);
    let open = 0;
    for (let k = 0; k < rays; k++) {
      const r = Math.sqrt((k + 0.5) / rays), angle = k * 2.399963;
      way.set(r * Math.cos(angle), r * Math.sin(angle), Math.sqrt(1 - r * r)).applyQuaternion(turn);
      ray.origin.copy(point).addScaledVector(face, 0.012);
      ray.direction.copy(way);
      const hit = bvh.raycastFirst(ray, DoubleSide);
      open += !hit || hit.distance > reach ? 1 : hit.distance / reach;
    }
    out[i] = Math.round(255 * Math.min(1, open / rays));
  }
  return out;
};

/** Corners that belong to one pane of glass get the same number. */
const panes = (count, index, chosen) => {
  const parent = Array.from({ length: count }, (_, i) => i);
  const top = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  for (let i = 0; i < index.length; i += 3) for (const j of [1, 2]) if (chosen[index[i]] && chosen[index[i + j]]) parent[top(index[i])] = top(index[i + j]);
  return (i) => (top(i) * 7919 + 131) % 251;
};

const packToys = async () => {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const scene = doc.createScene();
  const sheets = [];
  for (const [pack, { at, folder, sheet, take, as = {} }] of Object.entries(PACKS)) {
    sheets.push({ input: await sharp(find(folder, sheet)).resize(SHEET.cell, SHEET.cell).toBuffer(), left: at[0] * SHEET.cell, top: at[1] * SHEET.cell });
    for (const file of take) {
      const source = await io.read(find(`${folder}*/gltf`, `${file}.gltf`) || find(folder, `${file}.gltf`));
      const groups = {};
      for (const node of source.getRoot().listNodes()) {
        const mesh = node.getMesh();
        if (!mesh) continue;
        const own = APART.test(node.getName());
        const key = own ? node.getName() : as[file] ?? file.replace('_withoutBase', '');
        const group = (groups[key] ??= { position: [], normal: [], uv: [], index: [], at: own ? node.getWorldTranslation() : [0, 0, 0] });
        const matrix = new Matrix4().fromArray(node.getWorldMatrix());
        if (own) matrix.setPosition(0, 0, 0);
        for (const part of mesh.listPrimitives()) {
          const first = group.position.length / 3;
          const read = (name) => part.getAttribute(name);
          const vector = new Vector3(), e = [];
          for (let i = 0; i < read('POSITION').getCount(); i++) {
            group.position.push(...vector.fromArray(read('POSITION').getElement(i, e)).applyMatrix4(matrix));
            group.normal.push(...vector.fromArray(read('NORMAL').getElement(i, e)).transformDirection(matrix));
            const [u, v] = read('TEXCOORD_0').getElement(i, e);
            group.uv.push(u, v);
          }
          for (const corner of part.getIndices().getArray()) group.index.push(first + corner);
        }
      }
      for (const [name, { position, normal, uv, index, at: place }] of Object.entries(groups)) {
        const count = position.length / 3;
        const dark = shade(position, normal, index);
        // The city sheet has one field for glass and one for lamps.
        const glass = [], lamp = [];
        for (let i = 0; i < count; i++) {
          const [u, v] = [uv[i * 2], uv[i * 2 + 1]];
          glass.push(pack === 'city' && v > 0.75 && u < 0.25 && name.startsWith('building'));
          lamp.push(pack === 'city' && v > 0.75 && u > 0.25 && u < 0.375);
        }
        const number = panes(count, index, glass);
        const colour = new Uint8Array(count * 4);
        for (let i = 0; i < count; i++) colour.set([dark[i], glass[i] ? number(i) : 0, glass[i] ? 255 : lamp[i] ? 128 : 0, 255], i * 4);
        const moved = uv.map((value, i) => (i % 2 ? (at[1] + value) / SHEET.high : (at[0] + value) / SHEET.wide));
        const make = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
        const primitive = doc.createPrimitive()
          .setAttribute('POSITION', make(Accessor.Type.VEC3, new Float32Array(position)))
          .setAttribute('NORMAL', make(Accessor.Type.VEC3, new Float32Array(normal)))
          .setAttribute('TEXCOORD_0', make(Accessor.Type.VEC2, new Float32Array(moved)))
          .setAttribute('COLOR_0', make(Accessor.Type.VEC4, colour).setNormalized(true))
          .setIndices(make(Accessor.Type.SCALAR, count > 65535 ? new Uint32Array(index) : new Uint16Array(index)));
        scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(primitive)).setTranslation(place));
      }
    }
  }
  await doc.transform(dedup(), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 13, quantizeNormal: 8, quantizeTexcoord: 13 }));
  await io.write(join(to, 'toys.glb'), doc);
  await sharp({ create: { width: SHEET.wide * SHEET.cell, height: SHEET.high * SHEET.cell, channels: 3, background: '#808080' } }).composite(sheets).webp({ quality: 88 }).toFile(join(to, 'toys.webp'));
  console.log(scene.listChildren().length, 'toys:', scene.listChildren().map((node) => node.getName()).join(' '));
};

const BODIES = ['Mage', 'Knight', 'Rogue'];
const HEADS = ['Rogue', 'Mage', 'Knight', 'Barbarian'];
const MOVES = ['Idle', 'Unarmed_Idle', 'Walking_A', 'Running_A', 'Cheer', 'Interact', 'Use_Item', 'PickUp', 'Throw', 'Hit_A', 'Jump_Full_Short', 'Sit_Chair_Idle', 'Sit_Floor_Idle', 'Lie_Idle', 'Spellcast_Raise', 'Spellcasting', 'Block', 'Dodge_Backward'];

const packPeople = async () => {
  const read = (name) => io.read(find('Character-Pack-Adventures', `${name}.glb`));
  const doc = await read('Rogue');
  const root = doc.getRoot();
  const skin = root.listSkins()[0];
  const buffer = root.listBuffers()[0];
  const rig = root.listNodes().find((node) => node.getName() === 'Rig');
  for (const node of root.listNodes()) if (node.getMesh()) node.dispose();
  const join1 = async (who, parts, name) => {
    const source = await read(who);
    const lists = { POSITION: [], NORMAL: [], TEXCOORD_0: [], JOINTS_0: [], WEIGHTS_0: [] };
    const index = [];
    for (const node of source.getRoot().listNodes()) {
      if (!node.getMesh() || !parts.includes(node.getName().replace(`${who}_`, ''))) continue;
      for (const part of node.getMesh().listPrimitives()) {
        const first = lists.POSITION.length / 3;
        for (const [key, list] of Object.entries(lists)) { const all = part.getAttribute(key), e = []; for (let i = 0; i < all.getCount(); i++) list.push(...all.getElement(i, e)); }
        for (const corner of part.getIndices().getArray()) index.push(first + corner);
      }
    }
    const make = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
    const primitive = doc.createPrimitive()
      .setAttribute('POSITION', make('VEC3', new Float32Array(lists.POSITION))).setAttribute('NORMAL', make('VEC3', new Float32Array(lists.NORMAL)))
      .setAttribute('TEXCOORD_0', make('VEC2', new Float32Array(lists.TEXCOORD_0))).setAttribute('JOINTS_0', make('VEC4', new Uint8Array(lists.JOINTS_0)))
      .setAttribute('WEIGHTS_0', make('VEC4', new Float32Array(lists.WEIGHTS_0))).setIndices(make('SCALAR', new Uint16Array(index)));
    rig.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(primitive)).setSkin(skin));
  };
  for (const who of BODIES) await join1(who, ['ArmLeft', 'ArmRight', 'Body', 'LegLeft', 'LegRight'], `body_${who}`);
  for (const who of HEADS) await join1(who, ['Head'], `head_${who}`);
  // Helper bones move nothing by themselves. The rest is written again at 20 steps a second.
  const helper = /IK|control|^Rig$/;
  for (const clip of root.listAnimations()) {
    const keep = MOVES.includes(clip.getName()) ? doc.createAnimation(`${clip.getName()} `) : null;
    const channels = clip.listChannels().filter((channel) => keep && channel.getTargetNode() && !helper.test(channel.getTargetNode().getName()) && channel.getTargetPath() !== 'scale');
    const long = Math.max(0, ...channels.map((channel) => channel.getSampler().getInput().getMax([0])[0]));
    const steps = Math.max(2, Math.round(long * 20) + 1);
    const times = keep && doc.createAccessor().setType('SCALAR').setArray(Float32Array.from({ length: steps }, (_, i) => (i * long) / (steps - 1))).setBuffer(buffer);
    for (const channel of channels) {
      const path = channel.getTargetPath(), node = channel.getTargetNode(), turn = path === 'rotation', wide = turn ? 4 : 3;
      const at = channel.getSampler().getInput().getArray(), to = channel.getSampler().getOutput();
      const values = new Float32Array(steps * wide), a = [], b = [];
      for (let i = 0; i < steps; i++) {
        const time = (i * long) / (steps - 1);
        let k = 0;
        while (k < at.length - 2 && at[k + 1] < time) k++;
        const part = at.length < 2 ? 0 : Math.min(1, Math.max(0, (time - at[k]) / (at[k + 1] - at[k])));
        to.getElement(k, a);
        to.getElement(Math.min(at.length - 1, k + 1), b);
        const sign = turn && a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1;
        const mixed = a.map((value, j) => value + (b[j] * sign - value) * part);
        const size = turn ? Math.hypot(...mixed) : 1;
        values.set(mixed.map((value) => value / size), i * wide);
      }
      const rest = turn ? node.getRotation() : node.getTranslation();
      const still = rest.every((value, j) => { for (let i = 0; i < steps; i++) if (Math.abs(values[i * wide + j] - value) > (turn ? 0.004 : 0.003)) return false; return true; });
      if (still) continue;
      const array = turn ? Int16Array.from(values, (value) => Math.round(value * 32767)) : values;
      const output = doc.createAccessor().setType(turn ? 'VEC4' : 'VEC3').setArray(array).setNormalized(turn).setBuffer(buffer);
      const sampler = doc.createAnimationSampler().setInput(times).setOutput(output);
      keep.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(sampler));
    }
    for (const sampler of clip.listSamplers()) sampler.dispose();
    for (const channel of clip.listChannels()) channel.dispose();
    clip.dispose();
  }
  for (const clip of root.listAnimations()) clip.setName(clip.getName().trim());
  for (const material of root.listMaterials()) material.dispose();
  for (const texture of root.listTextures()) texture.dispose();
  await doc.transform(prune({ keepLeaves: true }), dedup(), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 13, quantizeNormal: 8, quantizeTexcoord: 12 }));
  await io.write(join(to, 'people.glb'), doc);
  const names = ['rogue', 'mage', 'knight', 'barbarian'];
  await sharp({ create: { width: 1024, height: 256, channels: 3, background: '#808080' } })
    .composite(await Promise.all(names.map(async (name, i) => ({ input: await sharp(find('Character-Pack-Adventures', `${name}_texture.png`)).resize(256, 256).toBuffer(), left: i * 256, top: 0 }))))
    .webp({ quality: 90 }).toFile(join(to, 'people.webp'));
  console.log('people:', root.listMeshes().map((mesh) => mesh.getName()).join(' '), '|', root.listAnimations().map((clip) => clip.getName()).join(' '));
};

await packToys();
await packPeople();
// Browsers keep these files for a year, so their address changes whenever they do.
const files = ['toys.glb', 'toys.webp', 'people.glb', 'people.webp'];
writeFileSync(new URL('../world/models.json', import.meta.url), `${JSON.stringify(Object.fromEntries(files.map((name) => [name, `/models/${name}?v=${createHash('sha256').update(readFileSync(join(to, name))).digest('hex').slice(0, 10)}`])), null, 2)}\n`);
console.log(['toys.glb', 'toys.webp', 'people.glb', 'people.webp'].map((name) => kb(join(to, name))).join(', '));
