import { CanvasTexture, Color, CylinderGeometry, DoubleSide, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2 } from 'three';

import { ACROSS, boardRows, ROWS } from '@/game/ad';

import { bitsPaint } from './bits-paint';
import type { Figure } from './people';
import type { Kit } from './place';
import { box, build, drawn, moved, type Bit } from './shapes';
import { stage, type Person, type StageState } from './stage';
import { dice, middle, STOPS } from './town-map';
import { houseOn, ROOF } from './town-scenery';

const [WIDE, HIGH] = [1.62, 0.5];
const PIXELS: [number, number] = [1024, 316];
/** The middle of the letter board, seen from the middle of the tile. */
const AT = { up: 1.06, front: 1.0 };
const GUESTS: Person[] = ['guest1', 'theo', 'guest2', 'kofi', 'guest4', 'mina', 'guest3', 'june', 'omar', 'rosa', 'ines'];
/** Where they stand, seen from Walt. He and his popcorn stay free. */
const SPOTS: [side: number, front: number][] = [[-1, 0.34], [0.62, 0.16], [0.36, -0.12], [-0.8, -0.08], [1.0, 0.34], [-1.5, 0.1], [1.42, 0.08], [-1.86, 0.36], [1.84, 0.36], [2.2, 0.14], [-2.2, 0.12]];

interface Guest { figure: Figure; blanket: Mesh; x: number; z: number; goal: [number, number]; there: boolean }

/** The Lantern: an old cinema with a letter board over the door, one bag of popcorn, and on Friday its guests. */
export class Cinema {
  readonly group = new Group();
  private pen: CanvasRenderingContext2D;
  private picture: CanvasTexture;
  private face: MeshStandardMaterial;
  private bulbs: MeshBasicMaterial[] = [];
  private guests: Guest[] = [];
  private rows: string[] = [];
  /** How many letters are lit. On Friday they come one by one. */
  private shown = 99;
  private since = 0;
  private lamp = new Color('#ffd27a');
  private x: number;
  private z: number;

  constructor(private kit: Kit, private figure: (id: Person) => Figure) {
    const { glow } = kit;
    const { tile } = STOPS.walt;
    [this.x, this.z] = middle(tile);
    const { group, x, z } = this;
    group.position.set(x, 0.1, z);
    const paint = bitsPaint(glow, { roughness: 0.6 });
    const add = (mesh: Mesh, at: [number, number, number], turn = 0) => { mesh.position.set(...at); mesh.rotation.y = turn; group.add(mesh); return mesh; };
    const solid = (bits: Bit[], at: [number, number, number], turn = 0) => { const mesh = add(new Mesh(build(bits), paint), at, turn); mesh.castShadow = mesh.receiveShadow = true; return mesh; };

    // The roof over the door. The board is its front, the lamps under it light the step.
    solid([
      [box(WIDE + 0.16, HIGH + 0.14, 0.42, 0.03), '#5a2036', { at: [0, 0, -0.23] }],
      [box(WIDE + 0.24, 0.05, 0.5, 0.02), '#e9a83a', { at: [0, HIGH / 2 + 0.09, -0.22] }],
      [box(WIDE + 0.24, 0.05, 0.5, 0.02), '#e9a83a', { at: [0, -HIGH / 2 - 0.09, -0.22] }],
      [box(WIDE - 0.1, 0.015, 0.3, 0.005), '#fff0c4', { at: [0, -HIGH / 2 - 0.12, -0.24] }, 1.6],
      // Chains from the wall, as on every old cinema.
      ...[-0.52, 0.52].map((side): Bit => [new CylinderGeometry(0.012, 0.012, 0.4, 6), '#8d5d1c', { at: [side, HIGH / 2 + 0.24, -0.14], turn: [-0.75, 0, 0] }]),
    ], [0, AT.up, AT.front]);
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = PIXELS;
    this.pen = canvas.getContext('2d')!;
    this.picture = new CanvasTexture(canvas);
    this.picture.colorSpace = SRGBColorSpace;
    this.picture.anisotropy = 8;
    this.face = new MeshStandardMaterial({ map: this.picture, emissive: '#ffffff', emissiveMap: this.picture, emissiveIntensity: 0.8, roughness: 0.6 });
    add(new Mesh(new PlaneGeometry(WIDE, HIGH), this.face), [0, AT.up, AT.front - 0.012]);

    // Bulbs run around the board: three groups, one after the other.
    const places: Matrix4[][] = [[], [], []];
    const [w, h] = [WIDE / 2 + 0.05, HIGH / 2 + 0.045];
    const around = 40, whole = 4 * (w + h);
    for (let n = 0; n < around; n++) {
      const far = (n / around) * whole;
      const [bx, by] = far < 2 * w ? [far - w, h] : far < 2 * w + 2 * h ? [w, h - (far - 2 * w)] : far < 4 * w + 2 * h ? [w - (far - 2 * w - 2 * h), -h] : [-w, -h + (far - 4 * w - 2 * h)];
      places[n % 3].push(moved(bx, by, 0));
    }
    const bulb = new SphereGeometry(0.021, 8, 6);
    for (const list of places) {
      const shine = new MeshBasicMaterial({ color: '#ffd27a', fog: false });
      const mesh = new InstancedMesh(bulb, shine, list.length);
      list.forEach((matrix, n) => mesh.setMatrixAt(n, matrix));
      mesh.position.set(0, AT.up, AT.front);
      mesh.frustumCulled = false;
      this.bulbs.push(shine);
      group.add(mesh);
    }

    // The name on the roof, and a lantern that is much too big.
    const roof = ROOF[houseOn(...tile)] - 0.1;
    const name = drawn(512, 128, (pen) => {
      pen.fillStyle = '#3a1526';
      pen.fillRect(0, 0, 512, 128);
      pen.strokeStyle = '#ffd98a';
      pen.lineWidth = 7;
      pen.strokeRect(12, 12, 488, 104);
      pen.fillStyle = '#ffe9b8';
      pen.font = "66px 'Dela Gothic One', sans-serif";
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      pen.fillText('The Lantern', 256, 68, 452);
    });
    add(new Mesh(new PlaneGeometry(1.4, 0.35), new MeshStandardMaterial({ map: name, emissive: '#ffffff', emissiveMap: name, emissiveIntensity: 0.85 })), [0, roof + 0.27, 0.537]);
    solid([
      [box(1.46, 0.4, 0.07, 0.01), '#26151d', { at: [0, 0.27, 0.5] }],
      [new CylinderGeometry(0.17, 0.2, 0.05, 6), '#c98a2c', { at: [0, 0.5, 0.44] }],
      [new CylinderGeometry(0.135, 0.155, 0.27, 6), '#ffcf6b', { at: [0, 0.66, 0.44] }, 2.4],
      ...[0, 1, 2, 3, 4, 5].map((n): Bit => { const a = (n * Math.PI) / 3; return [box(0.022, 0.3, 0.022, 0.004), '#8d5d1c', { at: [Math.sin(a) * 0.155, 0.66, 0.44 + Math.cos(a) * 0.155] }]; }),
      [new CylinderGeometry(0.05, 0.21, 0.12, 6), '#c98a2c', { at: [0, 0.86, 0.44] }],
      [new TorusGeometry(0.05, 0.012, 6, 14), '#8d5d1c', { at: [0, 0.96, 0.44] }],
    ], [0, roof, 0]);

    // One bag of popcorn has this whole cart for itself.
    solid(cart(), [-0.36, 0, 0.8], 0.28);
    solid(reels(), [0.86, 0, 0.76], -0.4);
    // Warm light behind the doors.
    solid([
      [box(0.46, 0.56, 0.05, 0.015), '#3a1526', { at: [0, 0.28, 0] }],
      ...[-0.105, 0.105].flatMap((side): Bit[] => [[box(0.18, 0.44, 0.03, 0.01), '#ffc46b', { at: [side, 0.27, 0.018] }, 0.9], [box(0.18, 0.04, 0.02, 0.005), '#3a1526', { at: [side, 0.2, 0.034] }], [box(0.016, 0.1, 0.02, 0.005), '#e9a83a', { at: [side * 0.3, 0.26, 0.044] }]]),
    ], [-0.02, 0, WALL - 0.02]);
    const poster = drawn(256, 384, drawPoster);
    const sheet = new MeshStandardMaterial({ map: poster, emissive: '#ffffff', emissiveMap: poster, emissiveIntensity: 0.32, roughness: 0.8 });
    for (const side of [-0.42, 0.42]) add(new Mesh(new PlaneGeometry(0.3, 0.45), sheet), [side, 0.46, WALL]);

    // After a reload the words are there before the house is.
    this.write(stage().board);
  }

  /** Puts the words on the rails, row by row. */
  private write(text: string) {
    this.rows = boardRows(text) ?? [];
    this.draw();
  }

  private draw() {
    const { pen, rows } = this;
    const [wide, high] = PIXELS;
    pen.fillStyle = '#fff1c9';
    pen.fillRect(0, 0, wide, high);
    const step = high / ROWS;
    pen.fillStyle = '#c9b487';
    for (let row = 1; row <= ROWS; row++) pen.fillRect(0, row * step - 9, wide, 5);
    pen.textAlign = 'center';
    pen.textBaseline = 'alphabetic';
    pen.font = "82px 'Dela Gothic One', sans-serif";
    const cell = (wide - 40) / ACROSS;
    const above = rows.length < ROWS ? (ROWS - rows.length) / 2 : 0;
    let count = 0;
    rows.forEach((row, j) => {
      const start = wide / 2 - ((row.length - 1) * cell) / 2;
      [...row].forEach((char, i) => {
        if (char === ' ' || count++ >= this.shown) return;
        pen.save();
        // Nobody ever hung these letters quite straight.
        pen.translate(start + i * cell, (Math.floor(above) + j + 1) * step - 14);
        pen.rotate((dice(i, j, 4) - 0.5) * 0.07);
        pen.fillStyle = dice(i, j, 6) < 0.16 ? '#a8261b' : '#1d1418';
        pen.fillText(char, 0, 0, cell - 6);
        pen.restore();
      });
    });
    this.picture.needsUpdate = true;
  }

  change(state: StageState, before: StageState) {
    if (state.board !== before.board) this.write(state.board);
    if (state.friday === before.friday) return;
    this.since = 0;
    this.shown = state.friday && !state.still ? 0 : 99;
    this.draw();
    const { friday } = state;
    const many = friday ? Math.min(friday.guests, this.kit.quality.tier === 'low' ? 7 : GUESTS.length) : 0;
    while (this.guests.length < many) this.guests.push(this.guest(this.guests.length));
    const { person } = STOPS.walt;
    this.guests.forEach((guest, n) => {
      const { figure, blanket } = guest;
      figure.group.visible = n < many;
      if (!friday || n >= many) return;
      blanket.visible = friday.blankets;
      const [side, front] = SPOTS[n];
      guest.goal = [person[0] + side, person[1] + front];
      guest.there = false;
      // They come from both ends of the street. Who asked for less movement finds them there already.
      guest.x = state.still ? guest.goal[0] : guest.goal[0] + Math.sign(side) * (2.2 + n * 0.34);
      guest.z = guest.goal[1];
      if (!state.still) figure.play('Walking_A', 0, 1.5);
    });
  }

  /** Checked, like every blanket that lives in a car. */
  private wool = drawn(128, 64, (pen) => {
    pen.fillStyle = '#fff';
    pen.fillRect(0, 0, 128, 64);
    pen.fillStyle = 'rgba(40, 24, 40, 0.34)';
    for (let n = 0; n < 128; n += 32) pen.fillRect(n, 0, 13, 64);
    for (let n = 6; n < 64; n += 22) pen.fillRect(0, n, 128, 9);
  });

  private guest(n: number): Guest {
    const figure = this.figure(GUESTS[n]);
    const blanket = new Mesh(SHAWL, new MeshStandardMaterial({ map: this.wool, color: ['#5b9bd0', '#e8a34a', '#6db985', '#a57cc4', '#d8736a'][n % 5], roughness: 1, side: DoubleSide }));
    blanket.castShadow = true;
    figure.group.add(blanket);
    return { figure, blanket, x: 0, z: 0, goal: [0, 0], there: false };
  }

  /** Everybody who stands in the street, for their shadows. */
  get people() { return this.guests.map(({ figure }) => figure); }

  update(dt: number, time: number, state: StageState) {
    this.since += dt;
    if (this.shown < 60) {
      // A letter every tenth of a second, after a moment of dark.
      const now = Math.max(0, Math.floor((this.since - 0.7) * 11));
      if (now !== this.shown) { this.shown = now; this.draw(); }
    }
    const power = this.kit.glow.power.value;
    const wakes = state.friday && this.since < 0.6 ? (Math.sin(this.since * 70) > 0.2 ? 1 : 0.15) : 1;
    this.face.emissiveIntensity = (this.kit.quality.glow ? 0.72 : 0.9) * power * wakes;
    this.bulbs.forEach((shine, n) => {
      const on = state.still ? 0.8 : Math.max(0, Math.cos(time * (state.friday ? 7 : 2.4) - n * 2.1));
      shine.color.copy(this.lamp).multiplyScalar((0.35 + on * 1.5) * power * wakes);
    });
    const { friday } = state;
    if (!friday) return;
    const [px, pz] = STOPS.walt.person;
    this.guests.forEach((guest, n) => {
      const { figure, goal } = guest;
      if (!figure.group.visible) return;
      if (!guest.there) {
        const far = goal[0] - guest.x;
        const step = 1.15 * dt;
        figure.group.rotation.y = (Math.sign(far) * Math.PI) / 2;
        if (Math.abs(far) > step) guest.x += Math.sign(far) * step;
        else {
          guest.x = goal[0];
          guest.there = true;
          const look = Math.atan2(px - goal[0], pz - goal[1]);
          // Happy people turn to the street, the others to the man who owes them popcorn.
          figure.group.rotation.y = state.street === 'party' ? look * 0.25 : state.street === 'angry' ? look : look + 0.5;
          figure.play(state.street === 'party' ? (n % 3 ? 'Cheer' : 'Idle') : state.street === 'angry' ? (n % 2 ? 'Interact' : 'Block') : 'Idle', 0.25, 0.9 + (n % 3) * 0.12);
        }
      }
      figure.group.position.set(guest.x, 0.1, guest.z);
      figure.update(dt, time);
    });
  }
}

/** The front wall of the house, seen from the middle of the tile. */
const WALL = 0.79;
const SHAWL = new LatheGeometry([[0.62, 0.42], [0.66, 0.62], [0.6, 0.9], [0.44, 1.12], [0.28, 1.24]].map(([r, y]) => new Vector2(r, y)), 14);

const cart = (): Bit[] => [
  [box(0.36, 0.16, 0.24, 0.02), '#c23b2e', { at: [0, 0.17, 0] }],
  [box(0.37, 0.03, 0.25, 0.01), '#ffe9b8', { at: [0, 0.255, 0] }],
  ...[-0.16, 0.16].flatMap((x) => [-0.1, 0.1].map((z): Bit => [box(0.016, 0.24, 0.016, 0.004), '#e9a83a', { at: [x, 0.38, z] }])),
  [box(0.38, 0.05, 0.27, 0.02), '#c23b2e', { at: [0, 0.515, 0] }],
  [box(0.3, 0.012, 0.18, 0.004), '#fff0c4', { at: [0, 0.485, 0] }, 2.6],
  // The bag.
  [new CylinderGeometry(0.05, 0.036, 0.1, 10), '#fff6de', { at: [0, 0.32, 0.02] }],
  ...[0, 1, 2, 3].map((n): Bit => { const a = n * 1.57 + 0.3; return [box(0.016, 0.1, 0.008, 0.002), '#d63a26', { at: [Math.sin(a) * 0.044, 0.32, 0.02 + Math.cos(a) * 0.044], turn: [0, a, 0] }]; }),
  ...[[0, 0.375, 0.02], [0.024, 0.37, 0.034], [-0.024, 0.372, 0.03], [0.006, 0.372, 0.052], [-0.012, 0.386, 0.03]].map((at): Bit => [new SphereGeometry(0.021, 7, 5), '#ffdf8a', { at: at as [number, number, number] }]),
  ...[-0.19, 0.19].map((x): Bit => [new TorusGeometry(0.075, 0.012, 6, 16), '#26323a', { at: [x, 0.09, 0], turn: [0, Math.PI / 2, 0] }]),
];

const reel = (at: [number, number, number], turn: [number, number, number], size = 1): Bit[] => [
  [new TorusGeometry(0.13, 0.014, 6, 22), '#aeb9bf', { at, turn, size }],
  [new CylinderGeometry(0.105, 0.105, 0.03, 18), '#2a2226', { at, turn: [turn[0] + Math.PI / 2, turn[1], turn[2]], size }],
  [new CylinderGeometry(0.04, 0.04, 0.05, 10), '#dfe6e9', { at, turn: [turn[0] + Math.PI / 2, turn[1], turn[2]], size }],
];
/** Film reels that did not fit inside any more. */
const reels = (): Bit[] => [
  [box(0.34, 0.12, 0.24, 0.02), '#8a5a3c', { at: [0, 0.06, 0] }],
  ...reel([-0.03, 0.27, -0.04], [-0.16, 0, 0]),
  ...reel([0.12, 0.23, 0.06], [-0.32, 0, 0], 0.8),
];

/** The ghost at the wheel of the last tram. */
const drawPoster = (pen: CanvasRenderingContext2D) => {
  pen.fillStyle = '#17324a';
  pen.fillRect(0, 0, 256, 384);
  pen.fillStyle = '#f4d98b';
  pen.beginPath();
  pen.arc(182, 82, 34, 0, 7);
  pen.fill();
  pen.fillStyle = '#c4452f';
  pen.fillRect(34, 150, 188, 128);
  pen.fillStyle = '#fff1c9';
  pen.fillRect(34, 240, 188, 12);
  pen.fillStyle = '#0d1c2a';
  pen.fillRect(52, 168, 152, 58);
  pen.fillStyle = '#f7fbff';
  pen.beginPath();
  pen.moveTo(98, 226);
  pen.quadraticCurveTo(96, 170, 128, 170);
  pen.quadraticCurveTo(160, 170, 158, 226);
  pen.fill();
  pen.fillStyle = '#0d1c2a';
  for (const x of [118, 138]) { pen.beginPath(); pen.arc(x, 194, 5, 0, 7); pen.fill(); }
  pen.fillStyle = '#ffd97a';
  for (const x of [62, 194]) { pen.beginPath(); pen.arc(x, 264, 9, 0, 7); pen.fill(); }
  pen.fillStyle = '#fff1c9';
  pen.font = "27px 'Dela Gothic One', sans-serif";
  pen.textAlign = 'center';
  pen.fillText('THE LAST', 128, 322, 220);
  pen.fillText('TRAM HOME', 128, 354, 220);
};
