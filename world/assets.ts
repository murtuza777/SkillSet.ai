import { AnimationClip, BufferAttribute, BufferGeometry, NearestFilter, SkinnedMesh, SRGBColorSpace, TextureLoader, type Bone, type InterleavedBufferAttribute, type Mesh, type Object3D, type Texture } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

import files from './models.json';

/** Everything the world is built from. Made by `dev/pack-models.mjs`, served by us. */
export interface Assets {
  toy: (name: string) => BufferGeometry;
  /** Where a loose part, such as a wheel, sits on its model. */
  partAt: (name: string) => [number, number, number];
  toySheet: Texture;
  people: { root: Object3D; clips: Record<string, AnimationClip>; sheet: HTMLImageElement };
}

type Attribute = BufferAttribute | InterleavedBufferAttribute;

/** Packed numbers become plain ones, so pieces can be moved, joined and copied freely. */
const plain = (source: Attribute, size: number) => {
  const out = new Float32Array(source.count * size);
  for (let i = 0; i < source.count; i++) for (let k = 0; k < size; k++) out[i * size + k] = source.getComponent(i, k);
  return new BufferAttribute(out, size);
};

const unpack = (mesh: Mesh) => {
  const { attributes, index } = mesh.geometry;
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', plain(attributes.position, 3));
  geometry.setAttribute('normal', plain(attributes.normal, 3));
  geometry.setAttribute('uv', plain(attributes.uv, 2));
  geometry.setAttribute('info', plain(attributes.color, 4));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  return geometry;
};

const load = async (): Promise<Assets> => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const pictures = new TextureLoader();
  const [toys, toySheet, people, peopleSheet] = await Promise.all([
    loader.loadAsync(files['toys.glb']),
    pictures.loadAsync(files['toys.webp']),
    loader.loadAsync(files['people.glb']),
    pictures.loadAsync(files['people.webp']),
  ]);
  toySheet.colorSpace = SRGBColorSpace;
  toySheet.flipY = false;
  toySheet.anisotropy = 4;
  // The sheet is fields of flat colour. Tiny copies of it would mix neighbours.
  toySheet.minFilter = NearestFilter;
  toySheet.generateMipmaps = false;

  const places: Record<string, [number, number, number]> = {};
  const ready = new Map<string, BufferGeometry>();
  const meshes = new Map<string, Mesh>();
  toys.scene.updateMatrixWorld(true);
  toys.scene.traverse((node) => { if ((node as Mesh).isMesh) meshes.set(node.name, node as Mesh); });
  return {
    toy: (name) => {
      let geometry = ready.get(name);
      if (!geometry) {
        const mesh = meshes.get(name);
        if (!mesh) throw new Error(`There is no toy called ${name}`);
        geometry = unpack(mesh);
        const wheel = /_wheel_|_fan_/.test(name);
        if (wheel) {
          // A loose part turns around its own middle.
          geometry.applyMatrix4(mesh.matrixWorld);
          geometry.computeBoundingBox();
          const box = geometry.boundingBox!;
          const middle: [number, number, number] = [(box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, (box.min.z + box.max.z) / 2];
          geometry.translate(-middle[0], -middle[1], -middle[2]);
          places[name] = middle;
        } else geometry.applyMatrix4(mesh.matrixWorld);
        geometry.computeBoundingSphere();
        ready.set(name, geometry);
      }
      return geometry;
    },
    partAt: (name) => places[name] ?? [0, 0, 0],
    toySheet,
    people: { root: people.scene, clips: Object.fromEntries(people.animations.map((clip) => [clip.name, clip])), sheet: peopleSheet.image as HTMLImageElement },
  };
};

let once: Promise<Assets> | null = null;
/** Starts the download on the first call and hands out the same promise after that. */
export const loadAssets = () => (once ??= load());

export const join = (parts: BufferGeometry[]) => {
  const flat = parts.map((part) => (part.index ? part.toNonIndexed() : part));
  const all = mergeGeometries(flat, false);
  if (!all) throw new Error('These pieces do not fit together');
  return all;
};

export const isSkinned = (node: Object3D): node is SkinnedMesh => (node as SkinnedMesh).isSkinnedMesh;
export const isBone = (node: Object3D): node is Bone => (node as Bone).isBone;
