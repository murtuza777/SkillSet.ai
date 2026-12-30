import { isOpen, isRoad, isWater, letter, middle, tileAt, TILE, way, type Spot, type Tile } from './town-map';

/** The van, as plain numbers. No 3D in here, so the driving can be tested. */
export interface Van {
  x: number;
  z: number;
  /** Where the nose points: 0 is south, towards the camera. */
  turn: number;
  vx: number;
  vz: number;
  /** Turning speed, for the body to lean into. */
  spin: number;
  drift: boolean;
  /** Height above the road: hops, kerbs, and falling into the sea. */
  y: number;
  vy: number;
  /** Seconds since it went into the water. 0 is dry. */
  wet: number;
}

export interface Want {
  /** The direction to go, as x and z. Length 0 to 1. */
  x: number;
  z: number;
  /** Stop here, gently: a client is waiting. */
  brake?: boolean;
  /** Top speed, when not the usual one. */
  top?: number;
}

const TOP = 5.5, PUSH = 9, TURN = 5, SHARP = 9, GRIP = 10, SLIDE = 4, BRAKE = 16, COAST = 1.8;
const LANE = 0.42;
const clamp = (value: number, least: number, most: number) => Math.min(most, Math.max(least, value));
export const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

export const newVan = ([x, z]: Spot, turn = Math.PI / 2): Van => ({ x, z, turn, vx: 0, vz: 0, spin: 0, drift: false, y: 0, vy: 0, wet: 0 });

/** How big a house is on its tile, so the van can use the pavement. */
const SHOP: [number, number] = [0.88, 0.76], OFFICE: [number, number] = [0.9, 0.78], TOWER: [number, number] = [0.95, 0.8];
const HALF: Record<string, [number, number]> = { b: [0.78, 0.78], B: [0.98, 0.82], R: [0.98, 0.8], T: [0.98, 0.78], M: [0.82, 0.74], P: [1, 0.82], S: [0.98, 0.86], t: [0.55, 0.55], X: [0.26, 0.26], 1: SHOP, 2: SHOP, 3: SHOP, 4: OFFICE, 5: OFFICE, 6: OFFICE, o: OFFICE, 7: TOWER, 8: TOWER, k: TOWER, h: [1, 1] };

export interface Bump { x: number; z: number; hard: number; tile: Tile }

/** A push that follows the streets: close to a street's direction it snaps to it and keeps to the right lane. */
export const alongRoad = (van: Van, want: Want): Want => {
  const size = Math.hypot(want.x, want.z);
  if (size < 0.1) return want;
  const [i, j] = tileAt(van.x, van.z);
  if (!isRoad(i, j)) return want;
  const angle = Math.atan2(want.x, want.z);
  const street = Math.round(angle / (Math.PI / 2)) * (Math.PI / 2);
  if (Math.abs(wrap(angle - street)) > 0.4) return want;
  const [sx, sz] = [Math.round(Math.sin(street)), Math.round(Math.cos(street))];
  if (!isRoad(i + sx, j + sz)) return want;
  const [mx, mz] = middle([i, j]);
  // The lane is to the right of the way you are going.
  const off = sx ? van.z - (mz + sx * LANE) : van.x - (mx - sz * LANE);
  const pull = clamp(-0.9 * off, -0.5, 0.5);
  const x = sx + (sz ? pull : 0), z = sz + (sx ? pull : 0);
  const long = Math.hypot(x, z);
  return { ...want, x: (x / long) * size, z: (z / long) * size };
};

/** One small step in time. Returns what it hit, if anything. */
export const drive = (van: Van, want: Want, dt: number): Bump | null => {
  if (van.wet > 0) {
    van.wet += dt;
    van.vy -= 5 * dt;
    van.y = Math.max(-1.4, van.y + van.vy * dt);
    van.vx *= 0.96;
    van.vz *= 0.96;
    van.x += van.vx * dt;
    van.z += van.vz * dt;
    return null;
  }
  const size = Math.min(1, Math.hypot(want.x, want.z));
  const [fx, fz] = [Math.sin(van.turn), Math.cos(van.turn)];
  let ahead = van.vx * fx + van.vz * fz;
  let side = van.vx * fz - van.vz * fx;
  const speed = Math.hypot(van.vx, van.vz);
  let spin = 0;
  const top = want.top ?? TOP;
  if (want.brake) ahead *= Math.exp(-7 * dt);
  else if (size < 0.1) ahead *= Math.exp(-COAST * dt);
  else {
    const turn = wrap(Math.atan2(want.x, want.z) - van.turn);
    spin = clamp(turn * SHARP, -TURN, TURN) * (0.35 + 0.65 * Math.min(1, speed / 1.5));
    if (Math.abs(turn) > 2.3 && ahead > 0.8) ahead -= BRAKE * dt;
    else ahead += PUSH * size * Math.max(0.25, Math.cos(turn)) * (1 - (Math.max(0, ahead) / top) ** 2) * dt;
  }
  van.drift = Math.abs(spin) > 2.4 && ahead > 3.4;
  side *= Math.exp(-(van.drift ? SLIDE : GRIP) * dt);
  van.turn = wrap(van.turn + spin * dt);
  van.spin = spin;
  van.vx = fx * ahead + fz * side;
  van.vz = fz * ahead - fx * side;
  van.x += van.vx * dt;
  van.z += van.vz * dt;
  if (van.y > 0 || van.vy > 0) {
    van.vy -= 12 * dt;
    van.y += van.vy * dt;
    if (van.y <= 0) { van.y = 0; van.vy = van.vy < -1.6 ? -van.vy * 0.3 : 0; }
  }

  let bump: Bump | null = null;
  for (const part of [0.25, -0.25]) {
    const [px, pz] = [van.x + Math.sin(van.turn) * part, van.z + Math.cos(van.turn) * part];
    const [ci, cj] = tileAt(px, pz);
    for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
      const what = letter(i, j);
      const half = HALF[what];
      if (!half) continue;
      const [mx, mz] = middle([i, j]);
      const nx = clamp(px, mx - half[0], mx + half[0]), nz = clamp(pz, mz - half[1], mz + half[1]);
      let [dx, dz] = [px - nx, pz - nz];
      let far = Math.hypot(dx, dz);
      if (far >= 0.22) continue;
      if (far < 1e-4) { [dx, dz] = [px - mx || 0.01, pz - mz]; far = Math.hypot(dx, dz); }
      const [ox, oz] = [dx / far, dz / far];
      van.x += ox * (0.22 - Math.min(0.22, far));
      van.z += oz * (0.22 - Math.min(0.22, far));
      const into = -(van.vx * ox + van.vz * oz);
      if (into > 0) {
        van.vx += ox * into * 1.3;
        van.vz += oz * into * 1.3;
        if (!bump || into > bump.hard) bump = { x: nx, z: nz, hard: into, tile: [i, j] };
      }
    }
  }
  const at = tileAt(van.x, van.z);
  if (isWater(...at) && van.y <= 0) { van.wet = dt; van.vy = 1.2; }
  return bump;
};

export const canStand = (x: number, z: number) => isOpen(...tileAt(x, z)) && !isWater(...tileAt(x, z));

/** Drives by itself, over the roads, to a tile. */
export class Pilot {
  private path: Spot[] = [];
  private at = 0;
  done = false;

  constructor(van: Van, to: Tile, private end: Spot = middle(to)) {
    const from = tileAt(van.x, van.z);
    const start = isRoad(...from) ? from : [...nearest(van.x, van.z)] as Tile;
    const tiles = way(start, to);
    this.path = tiles.map((tile, n) => {
      const [x, z] = middle(tile);
      const other = tiles[n + 1] ?? tiles[n - 1];
      if (!other) return [x, z];
      const sign = tiles[n + 1] ? 1 : -1;
      const [dx, dz] = [(other[0] - tile[0]) * sign, (other[1] - tile[1]) * sign];
      const past = tiles[n - 1];
      const [bx, bz] = past ? [tile[0] - past[0], tile[1] - past[1]] : [dx, dz];
      // Right lane on the way in and on the way out, so corners come out round.
      return [x - ((dz + bz) / 2) * LANE, z + ((dx + bx) / 2) * LANE] as Spot;
    });
    this.path.push(this.end);
    if (!tiles.length) this.done = true;
  }

  steer(van: Van): Want {
    const last = this.path.length - 1;
    while (this.at < last && Math.hypot(this.path[this.at][0] - van.x, this.path[this.at][1] - van.z) < 1.25) this.at++;
    const [x, z] = this.path[this.at];
    const [dx, dz] = [x - van.x, z - van.z];
    const left = Math.hypot(dx, dz);
    const rest = left + (last - this.at) * TILE;
    if (this.at === last && left < 0.3) { this.done = true; return { x: 0, z: 0, brake: true }; }
    const next = this.path[Math.min(last, this.at + 1)];
    const corner = Math.abs(wrap(Math.atan2(next[0] - x, next[1] - z) - Math.atan2(dx, dz))) > 0.6 && left < 1.7;
    return { x: dx / (left || 1), z: dz / (left || 1), top: Math.max(0.9, Math.min(6.5, corner ? 3.6 : 9, Math.sqrt(14 * rest))) };
  }
}

const nearest = (x: number, z: number): Tile => {
  const [i, j] = tileAt(x, z);
  let best: Tile = [i, j];
  let least = Infinity;
  for (let b = j - 3; b <= j + 3; b++) for (let a = i - 3; a <= i + 3; a++) {
    if (!isRoad(a, b)) continue;
    const [mx, mz] = middle([a, b]);
    const far = (mx - x) ** 2 + (mz - z) ** 2;
    if (far < least) { least = far; best = [a, b]; }
  }
  return best;
};
