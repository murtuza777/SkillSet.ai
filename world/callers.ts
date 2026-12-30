import { AdditiveBlending, CanvasTexture, Color, Euler, Group, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, Quaternion, TorusGeometry, Vector3, type BufferGeometry, type Material } from 'three';

import type { FieldId } from '@/game/types';

import { bitsPaint } from './bits-paint';
import { BOARDS, DOOR, makeBoard, PANE, WALL } from './offices';
import { lowered, type Glow } from './paint';
import { makePhone } from './room';
import { box, build, type Bit } from './shapes';
import { Slate, write } from './slate';
import type { Caller, CallStop, StageState, StopId } from './stage';
import { middle, STOPS } from './town-map';

/** The colour of a career, on the board, on the phone and on the pavement. */
const TONES: Record<FieldId, { board: string; ink: string; phone: string }> = {
  code: { board: '#1d62ad', ink: '#e6f5ff', phone: '#6cc0ff' },
  marketing: { board: '#bd2f72', ink: '#ffe9f3', phone: '#ff7fb6' },
  business: { board: '#1c7a4c', ink: '#e8ffee', phone: '#62dd96' },
};
export const isCall = (id: StopId): id is CallStop => /\d$/.test(id);
export const CALL_STOPS = (Object.keys(STOPS) as StopId[]).filter(isCall);
const kindOf = (id: CallStop) => BOARDS[id.slice(0, -1) as keyof typeof BOARDS];
/** Two rings, then a breath. */
const BEAT = 2.3;

const NOWHERE = new Matrix4().makeScale(0, 0, 0);
const [AT, SIZE, SPIN, TURN, MATRIX] = [new Vector3(), new Vector3(), new Quaternion(), new Euler(), new Matrix4()];
const matrix = (at: [number, number, number], size: number | [number, number, number] = 1, turn: [number, number, number] = [0, 0, 0]) => {
  if (typeof size === 'number') SIZE.setScalar(size); else SIZE.set(...size);
  return MATRIX.compose(AT.set(...at), SPIN.setFromEuler(TURN.set(...turn)), SIZE);
};

/** Behind the window: light, a table lamp, a plant and papers. In the door: only light. */
const makeInside = () => build([
  [new PlaneGeometry(0.82, 0.52), '#ffd08a', { at: [PANE, 0.65, WALL + 0.042] }, 0.8], [new PlaneGeometry(0.42, 0.75), '#ffc476', { at: [DOOR, 0.475, WALL + 0.042] }, 0.8],
  ...([[0.82, 0.07, 0, -0.225, '#6b3a22'], [0.02, 0.15, -0.24, -0.12, '#3b2418'], [0.17, 0.09, -0.24, -0.02, '#d9472f'], [0.13, 0.09, 0.23, -0.15, '#8a4a2c'], [0.24, 0.17, 0.23, -0.04, '#2f7a55'], [0.16, 0.05, 0, -0.17, '#fff6e0']] as [number, number, number, number, string][])
    .map(([wide, high, x, y, color]): Bit => [new PlaneGeometry(wide, high), color, { at: [PANE + x, 0.65 + y, WALL + 0.047] }, 0.5]),
]);
/** The door leaf. It hangs on its right side. */
const makeLeaf = () => build([
  [box(0.42, 0.75, 0.035, 0.012, 1), '#ffffff', { at: [-0.21, 0.375, 0] }], [box(0.24, 0.26, 0.045, 0.012, 1), '#4a6470', { at: [-0.21, 0.53, 0] }], [box(0.05, 0.05, 0.07, 0.02, 1), '#ffc83d', { at: [-0.36, 0.33, 0] }],
]);
/** The phone of the studio in white, so that every career can give it its own colour. */
const makeRinger = () => {
  const { base, horn } = makePhone();
  const phone = build([[base, '#ffffff'], [horn, '#ffffff', { at: [0, 0.345, 0] }], [new PlaneGeometry(0.2, 0.2), '#22313c', { at: [0, 0.215, 0.152], turn: [-0.87, 0, 0] }, 0]]);
  // It shines a little by itself. A phone nobody sees at night is no use.
  phone.attributes.light.array.fill(0.35);
  return phone;
};
/** Three small arcs on each side: the only way to see a sound. */
const makeWaves = () => build([0, 1].flatMap((side) => [0, 1].map((n): Bit => [new TorusGeometry(0.36 + n * 0.13, 0.022, 5, 10, 0.9), '#ffffff', { turn: [0, 0, side * Math.PI - 0.45] }, 1.6])));

const spill = () => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const pen = canvas.getContext('2d')!;
  const light = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
  light.addColorStop(0, '#fff');
  light.addColorStop(0.4, '#777');
  light.addColorStop(1, '#000');
  pen.fillStyle = light;
  pen.fillRect(0, 0, 64, 64);
  return new MeshBasicMaterial({ alphaMap: new CanvasTexture(canvas), transparent: true, opacity: 0.55, depthWrite: false, blending: AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3 });
};

interface Door { id: CallStop; x: number; z: number; caller: Caller | null; low: number; open: number; sign: Slate | null }

/**
 * The eight doors nobody owns. When somebody calls from one, its board says who it is, the window is lit,
 * the door stands open and a phone jumps over the board. A call that ends takes all of it away again.
 */
export class Callers {
  readonly group = new Group();
  private doors: Door[];
  private boards: InstancedMesh;
  private inside: InstancedMesh;
  private leaves: InstancedMesh;
  private phones: InstancedMesh;
  private waves: InstancedMesh;
  private pools: InstancedMesh;
  /** What the doors show already. */
  private seen: { calls?: StageState['calls']; shot?: StageState['shot']; last?: CallStop | null } = {};

  constructor(private glow: Glow, shadows: boolean) {
    this.doors = CALL_STOPS.map((id) => {
      const [x, z] = middle(STOPS[id].tile);
      return { id, x, z, caller: null, low: 1, open: 0, sign: null };
    });
    const many = (geometry: BufferGeometry, paint: Material, shown: boolean) => {
      const mesh = new InstancedMesh(geometry, paint, CALL_STOPS.length);
      CALL_STOPS.forEach((_, n) => mesh.setMatrixAt(n, NOWHERE));
      mesh.frustumCulled = false;
      mesh.visible = shown;
      this.group.add(mesh);
      return mesh;
    };
    this.boards = many(makeBoard(), bitsPaint(glow, { roughness: 0.8 }), true);
    this.inside = many(makeInside(), bitsPaint(glow), false);
    this.leaves = many(makeLeaf(), bitsPaint(glow, { roughness: 0.7 }), true);
    this.phones = many(makeRinger(), bitsPaint(glow), false);
    this.waves = many(makeWaves(), bitsPaint(glow, { transparent: true }), false);
    this.pools = many(new PlaneGeometry(3.2, 2.4).rotateX(-Math.PI / 2), spill(), false);
    this.pools.renderOrder = 2;
    this.phones.castShadow = shadows;
    this.doors.forEach((door, n) => {
      this.leaves.setColorAt(n, new Color({ s: '#3f9480', m: '#b8743a', b: '#a98a3a' }[door.id[0]]));
      this.settle(door, n);
    });
  }

  /** The height above a door where a name can hang. */
  top(id: CallStop) { return (kindOf(id).y + 0.95) * this.doors[CALL_STOPS.indexOf(id)].low; }

  /** `last` keeps the light on while we talk to somebody whose call we have just taken. */
  private show({ calls, shot }: StageState, last: CallStop | null) {
    if (calls === this.seen.calls && shot === this.seen.shot && last === this.seen.last) return;
    this.seen = { calls, shot, last };
    this.doors.forEach((door, n) => {
      const caller = calls[door.id] ?? (last === door.id ? door.caller : null);
      if (caller?.name === door.caller?.name && caller?.field === door.caller?.field) return;
      door.caller = caller;
      if (caller) {
        const tone = TONES[caller.field];
        door.sign ??= this.hang(door);
        door.sign.say(caller.name, caller.field);
        this.phones.setColorAt(n, new Color(tone.phone));
        this.waves.setColorAt(n, new Color(tone.phone));
        this.pools.setColorAt(n, new Color(tone.phone));
        for (const mesh of [this.phones, this.waves, this.pools]) mesh.instanceColor!.needsUpdate = true;
      }
      if (door.sign) door.sign.mesh.visible = Boolean(caller);
      this.settle(door, n);
    });
    const any = this.doors.some(({ caller }) => caller);
    this.inside.visible = this.pools.visible = any;
    // On the title the phones would jump around behind our own name.
    this.phones.visible = this.waves.visible = any && shot !== 'title';
  }

  /** The first call at a door hangs up its sign. It stays there, and is painted again only for a new name. */
  private hang({ id, x, z }: Door) {
    const { y, z: front } = kindOf(id);
    const sign = new Slate(1.5, 0.42, 512, (pen, wide, high, [name, field]) => {
      const { board, ink } = TONES[field as FieldId];
      pen.fillStyle = board;
      pen.fillRect(0, 0, wide, high);
      pen.strokeStyle = ink;
      pen.lineWidth = 6;
      pen.strokeRect(10, 10, wide - 20, high - 20);
      write(pen, name, { x: wide / 2, y: high / 2, wide: wide - 52, high: high - 34, rows: 2, big: 72, small: 34, fill: ink });
    }, { emissiveIntensity: 0.6 });
    sign.mesh.position.set(x, y, z + front + 0.044);
    this.group.add(sign.mesh);
    return sign;
  }

  /** Puts everything that belongs to one door in its place. Only when it opens, closes, or the house ducks. */
  private settle({ id, x, z, caller, low, open, sign }: Door, n: number) {
    const { y, z: front } = kindOf(id);
    this.boards.setMatrixAt(n, matrix([x, y * low, z + front], [1, low, 1]));
    this.inside.setMatrixAt(n, caller ? matrix([x, 0, z], [1, low, 1]) : NOWHERE);
    this.leaves.setMatrixAt(n, matrix([x + DOOR + 0.21, 0.1 * low, z + WALL + 0.055], [1, low, 1], [0, open * 1.85, 0]));
    this.pools.setMatrixAt(n, caller ? matrix([x, 0.113, z + 1.5]) : NOWHERE);
    for (const mesh of [this.boards, this.inside, this.leaves, this.pools]) mesh.instanceMatrix.needsUpdate = true;
    if (sign) { sign.mesh.scale.y = low; sign.mesh.position.y = y * low; }
  }

  update(dt: number, time: number, state: StageState, last: CallStop | null) {
    this.show(state, last);
    const { still } = state;
    let rings = false;
    this.doors.forEach((door, n) => {
      const { id, x, z, caller } = door;
      const low = lowered(this.glow, x, z), open = door.open + ((caller ? 1 : 0) - door.open) * (1 - Math.exp(-7 * dt));
      if (Math.abs(low - door.low) > 0.002 || Math.abs(open - door.open) > 0.001) { door.low = low; door.open = open; this.settle(door, n); }
      if (!caller) { this.phones.setMatrixAt(n, NOWHERE); this.waves.setMatrixAt(n, NOWHERE); return; }
      rings = true;
      const beat = (time + n * 0.83) % BEAT, loud = still ? 0 : beat < 0.55 || (beat > 0.75 && beat < 1.3) ? 1 : 0;
      const part = beat < 0.7 ? beat / 0.55 : (beat - 0.75) / 0.55;
      const hop = loud * Math.sin(part * Math.PI) * 0.22;
      const y = (kindOf(id).y + 0.3) * low + hop;
      this.phones.setMatrixAt(n, matrix([x, y, z + kindOf(id).z], 0.95, [0.12, loud * Math.sin(time * 41) * 0.12, loud * Math.sin(time * 53) * 0.13]));
      const wide = still ? 1 : 0.75 + part * 0.5;
      this.waves.setMatrixAt(n, loud || still ? matrix([x, y + 0.22, z + kindOf(id).z], [wide, wide, 1]) : NOWHERE);
    });
    if (rings) this.phones.instanceMatrix.needsUpdate = this.waves.instanceMatrix.needsUpdate = true;
  }
}
