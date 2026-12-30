import { AnimationMixer, CanvasTexture, Color, Euler, Group, LoopOnce, LoopRepeat, MeshStandardMaterial, Quaternion, SRGBColorSpace, Vector3, type AnimationAction, type AnimationClip, type Object3D } from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';

import { isSkinned, type Assets } from './assets';
import type { Person } from './stage';

/** Fields of the colour sheets, as "column,row", and the colour they get. */
type Cells = Record<string, string>;
type Head = 'Rogue' | 'Mage' | 'Knight' | 'Barbarian';
type Body = 'Mage' | 'Knight' | 'Rogue';
interface Recipe { head: Head; skin: string; hair: string; body: Body; cloth: Cells }

const apron = (shirt: string, shade: string, front: string, dark: string): Cells => ({ '0,1': shirt, '1,1': shirt, '7,1': shade, '0,2': front, '3,0': front, '4,0': front, '5,0': front, '2,2': front, '3,2': dark, '5,1': dark, '6,1': dark, '6,0': dark });
const jacket = (main: string): Cells => ({ '2,0': '#26323a', '3,0': main, '4,0': main, '7,0': main, '5,0': '#2b4a55', '6,0': '#2b4a55', '0,1': '#e4503a', '1,1': '#ffffff', '2,1': main, '3,1': main, '4,1': '#ffffff', '5,1': '#2b4a55', '6,1': '#26323a', '7,1': '#2b4a55', '0,2': main, '1,2': '#2b4a55', '2,2': '#e4503a', '3,2': '#2b4a55', '4,2': main, '5,2': main });

export const RECIPES: Record<Person, Recipe> = {
  you: { head: 'Mage', skin: '#8d5a3b', hair: '#1c1614', body: 'Knight', cloth: jacket('#ffc83d') },
  rosa: { head: 'Rogue', skin: '#b9764a', hair: '#2a1a17', body: 'Mage', cloth: apron('#f4f6f5', '#dfe5e4', '#e4503a', '#7a3a2c') },
  theo: { head: 'Barbarian', skin: '#e2ac86', hair: '#5a4032', body: 'Mage', cloth: apron('#e9eef0', '#c9d5d9', '#1e4553', '#14323d') },
  mina: { head: 'Rogue', skin: '#f0c9a2', hair: '#191a20', body: 'Mage', cloth: apron('#f7fafa', '#dbe9e6', '#2fa58a', '#1f7a66') },
  ines: { head: 'Mage', skin: '#c98c5e', hair: '#3a2218', body: 'Mage', cloth: apron('#8a5bc7', '#6a419f', '#6a419f', '#432a66') },
  omar: { head: 'Knight', skin: '#a9714c', hair: '#1f1a1a', body: 'Mage', cloth: apron('#3f6fd8', '#2d52a3', '#2d52a3', '#22314a') },
  june: { head: 'Mage', skin: '#f1c6a6', hair: '#b5482a', body: 'Rogue', cloth: { '0,1': '#2fa58a', '1,1': '#1f7a66', '1,2': '#fff0c9' } },
  walt: { head: 'Barbarian', skin: '#edc3a2', hair: '#ecebe5', body: 'Rogue', cloth: { '0,1': '#7a5b3c', '1,1': '#5e442b', '1,2': '#d9b04a' } },
  kofi: { head: 'Knight', skin: '#5f3d2a', hair: '#15110f', body: 'Rogue', cloth: { '0,1': '#ff9f43', '1,1': '#e07f1e', '1,2': '#14323d' } },
  guest1: { head: 'Knight', skin: '#f0c09a', hair: '#7c4a2a', body: 'Mage', cloth: apron('#3f7f8c', '#2f5f6a', '#2f5f6a', '#22434b') },
  guest2: { head: 'Rogue', skin: '#e8b48f', hair: '#d8a24a', body: 'Rogue', cloth: { '0,1': '#c4553c', '1,1': '#8d3426', '1,2': '#f2d9a0' } },
  guest3: { head: 'Barbarian', skin: '#a9714c', hair: '#3b2c25', body: 'Mage', cloth: apron('#6a7f3a', '#55662f', '#55662f', '#39441f') },
  guest4: { head: 'Mage', skin: '#f1c6a6', hair: '#4a2d22', body: 'Rogue', cloth: { '0,1': '#d9dfe0', '1,1': '#f0f3f3', '1,2': '#30444c' } },
};

const SHEETS: Record<Head, number> = { Rogue: 0, Mage: 1, Knight: 2, Barbarian: 3 };
const tone = (color: string, light: number) => {
  const hsl = { h: 0, s: 0, l: 0 };
  const paint = new Color(color);
  paint.getHSL(hsl);
  return `#${paint.setHSL(hsl.h, hsl.s, Math.min(1, hsl.l * light)).getHexString()}`;
};

const repaint = (sheet: HTMLImageElement, which: Head, cells: Cells) => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const pen = canvas.getContext('2d')!;
  pen.drawImage(sheet, SHEETS[which] * 256, 0, 256, 256, 0, 0, 256, 256);
  for (const [cell, color] of Object.entries(cells)) {
    const [i, j] = cell.split(',').map(Number);
    const fill = pen.createLinearGradient(0, j * 64, 0, j * 64 + 64);
    fill.addColorStop(0, tone(color, 1.12));
    fill.addColorStop(1, tone(color, 0.72));
    pen.fillStyle = fill;
    pen.fillRect(i * 32, j * 64, 32, 64);
  }
  const picture = new CanvasTexture(canvas);
  picture.flipY = false;
  picture.colorSpace = SRGBColorSpace;
  return new MeshStandardMaterial({ map: picture, roughness: 0.85 });
};

const paints = new Map<string, MeshStandardMaterial>();
const paintFor = (sheet: HTMLImageElement, id: Person, part: 'head' | 'body') => {
  const key = `${id}-${part}`;
  let paint = paints.get(key);
  if (!paint) {
    const { head, body, skin, hair, cloth } = RECIPES[id];
    paint = part === 'head' ? repaint(sheet, head, { '0,0': skin, '1,0': hair }) : repaint(sheet, body, { '0,0': skin, '7,2': skin, ...cloth });
    paints.set(key, paint);
  }
  return paint;
};

export type Move = 'Idle' | 'Unarmed_Idle' | 'Walking_A' | 'Running_A' | 'Cheer' | 'Interact' | 'Use_Item' | 'PickUp' | 'Throw' | 'Hit_A' | 'Jump_Full_Short' | 'Sit_Chair_Idle' | 'Sit_Floor_Idle' | 'Lie_Idle' | 'Spellcast_Raise' | 'Spellcasting' | 'Block' | 'Dodge_Backward';

/** The heads and bodies come from different toys, so a walk without its forward slide fits everyone. */
export class Figure {
  readonly group = new Group();
  private mixer: AnimationMixer;
  private clips: Record<string, AnimationClip>;
  private now: AnimationAction | null = null;
  private base: Move = 'Idle';
  private head: Object3D | null = null;
  private arm: Object3D | null = null;
  private waved = 0;
  /** Waves with one arm, whatever the rest of the body does. */
  wave = false;
  /** World spot this person looks at. */
  look: Vector3 | null = null;
  /** 0 to 1: how loud they are right now. Moves the head. */
  voice = 0;
  private turned = new Quaternion();
  /** The movement as it was recorded. The mixer leaves a joint alone when nothing changed, so ours must come off first. */
  private headWas = new Quaternion();
  private armWas = new Quaternion();

  constructor(assets: Assets, readonly id: Person) {
    const { head, body } = RECIPES[id];
    const rig = clone(assets.people.root);
    const away: Object3D[] = [];
    rig.traverse((node) => {
      if (node.name === 'head') this.head = node;
      if (node.name === 'upperarmr' || node.name === 'upperarm.r') this.arm = node;
      if (!isSkinned(node)) return;
      if (node.name === `body_${body}`) node.material = paintFor(assets.people.sheet, id, 'body');
      else if (node.name === `head_${head}`) node.material = paintFor(assets.people.sheet, id, 'head');
      else { away.push(node); return; }
      node.castShadow = true;
      node.receiveShadow = true;
      node.frustumCulled = false;
    });
    away.forEach((node) => node.removeFromParent());
    this.group.add(rig);
    this.clips = assets.people.clips;
    this.mixer = new AnimationMixer(rig);
    if (this.head) this.headWas.copy(this.head.quaternion);
    if (this.arm) this.armWas.copy(this.arm.quaternion);
    this.play('Idle', 0);
    this.mixer.update(Math.random() * 2);
  }

  /** Goes on until something else is asked. */
  play(move: Move, fade = 0.2, speed = 1) {
    this.base = move;
    this.start(move, fade, speed, false);
  }

  /** Happens once, then the old movement goes on. */
  once(move: Move, fade = 0.12, speed = 1) { this.start(move, fade, speed, true); }

  private start(move: Move, fade: number, speed: number, once: boolean) {
    const clip = this.clips[move];
    if (!clip) return;
    const action = this.mixer.clipAction(clip);
    if (this.now === action && !once) { action.timeScale = speed; return; }
    const before = this.now;
    action.reset();
    action.timeScale = speed;
    action.setLoop(once ? LoopOnce : LoopRepeat, once ? 1 : Infinity);
    action.clampWhenFinished = once;
    action.play();
    if (before && before !== action) before.crossFadeTo(action, fade, false);
    this.now = action;
    if (once) {
      const done = (event: { action: AnimationAction }) => {
        if (event.action !== action) return;
        this.mixer.removeEventListener('finished', done);
        if (this.now === action) this.start(this.base, 0.25, 1, false);
      };
      this.mixer.addEventListener('finished', done);
    }
  }

  update(dt: number, time: number) {
    if (this.head) this.head.quaternion.copy(this.headWas);
    if (this.arm) this.arm.quaternion.copy(this.armWas);
    this.mixer.update(dt);
    if (this.head) this.headWas.copy(this.head.quaternion);
    if (this.arm) this.armWas.copy(this.arm.quaternion);
    this.waved += ((this.wave ? 1 : 0) - this.waved) * (1 - Math.exp(-7 * dt));
    if (this.arm && this.waved > 0.01) this.arm.quaternion.slerp(AIM.setFromEuler(LEAN.set(0.3 + 0.35 * Math.sin(time * 11), 0.2, -2.7)), this.waved);
    if (!this.head) return;
    if (this.look) {
      const at = this.group.worldToLocal(TARGET.copy(this.look));
      const across = Math.max(-0.9, Math.min(0.9, Math.atan2(at.x, at.z)));
      const up = Math.max(-0.4, Math.min(0.5, Math.atan2(at.y - 1.7, Math.hypot(at.x, at.z))));
      this.turned.slerp(AIM.setFromEuler(LEAN.set(-up, across, 0)), 1 - Math.exp(-6 * dt));
    } else this.turned.slerp(AIM.identity(), 1 - Math.exp(-4 * dt));
    this.head.quaternion.premultiply(this.turned);
    if (this.voice > 0.01) this.head.quaternion.multiply(AIM.setFromEuler(LEAN.set(-0.16 * this.voice, 0, 0.05 * Math.sin(time * 9) * this.voice)));
  }

  dispose() { this.mixer.stopAllAction(); }
}
const TARGET = new Vector3();
const AIM = new Quaternion();
const LEAN = new Euler();
