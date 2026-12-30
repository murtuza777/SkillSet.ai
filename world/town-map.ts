import type { StopId } from './stage';

/**
 * The town as letters. One letter is one tile of 2 x 2.
 *   #  road          b  low house      B  tall house     t  trees
 *   p  park          s  paved square   ~  sea            d  wooden pier
 *   R T M P S        Rosa, Theo, Mina, the Harbour Post, our studio
 *   W                Walt's cinema
 *   J                June's ice cream kiosk
 *   X                the phone box where new clients call
 *   1 2 3            shops that can call   4 5 6  offices   7 8  towers
 *   o k              an office and a tower that never call
 */
export const MAP = [
  // The street of the towers and the business quarter.
  'ttktktktkttkttt',
  'tks7sokpss8sktt',
  't#############t',
  'b#psp#pps#psp#b',
  'o#s4s#o5s#s6o#b',
  'b#############b',
  // The old town. This is row 0.
  'tBBbb#3bb#BbbBt',
  'b#############B',
  'b#bbb#bbb#bbt#b',
  'B#Btb#BbB#BpB#b',
  'b#Mp2#bPb#bJB#B',
  't#############t',
  'b#bpb#psp#bbb#b',
  'B#BtB#Xsp#BtB#b',
  'b#RbW#pSp#1Tb#t',
  't#############s',
  'ssssssssdssssss',
  '~~~~~~~~d~~~~~~',
  '~~~~~~~~d~~~~~~',
];
export const TILE = 2;
/** The town grew to the north. Rows up there count down from 0, so nothing old ever moves. */
export const NORTH = 6;
export const WIDE = MAP[0].length;
/** The rows from 0 to the end of the pier. */
export const DEEP = MAP.length - NORTH;

export type Tile = [column: number, row: number];
export type Spot = [x: number, z: number];

/** The middle of a tile. The middle of the old town is 0, 0. */
export const middle = ([i, j]: Tile): Spot => [(i - (WIDE - 1) / 2) * TILE, (j - (DEEP - 3) / 2) * TILE];
export const tileAt = (x: number, z: number): Tile => [Math.round(x / TILE + (WIDE - 1) / 2), Math.round(z / TILE + (DEEP - 3) / 2)];
export const TILES: Tile[] = MAP.flatMap((row, n) => [...row].map((_, i): Tile => [i, n - NORTH]));
/** Around the old town lies the sea, around the new part there are only hills. */
export const letter = (i: number, j: number) => MAP[j + NORTH]?.[i] ?? (j < 0 ? 'h' : '~');
export const isRoad = (i: number, j: number) => letter(i, j) === '#';
/** The van may go anywhere flat. Houses stop it. The sea does not, and that is its own problem. */
export const isOpen = (i: number, j: number) => '#psd~'.includes(letter(i, j)) || letter(i, j) === 'X';
export const isWater = (i: number, j: number) => letter(i, j) === '~';

const find = (what: string): Tile => TILES.find((tile) => letter(...tile) === what)!;

export interface Stop {
  id: StopId;
  tile: Tile;
  /** The road tile where the van stops. */
  road: Tile;
  /** Where the client stands. */
  person: Spot;
  /** From the building to the street, as x and z. */
  out: Spot;
}

const stop = (id: StopId, what: string, out: Spot): Stop => {
  const tile = find(what);
  const [x, z] = middle(tile);
  return { id, tile, road: [tile[0] + out[0], tile[1] + out[1]], out, person: [x + out[0] * 0.84 + (out[1] ? 0.34 : 0), z + out[1] * 0.84 + (out[0] ? 0.34 : 0)] };
};

export const STOPS: Record<StopId, Stop> = {
  rosa: stop('rosa', 'R', [0, 1]),
  theo: stop('theo', 'T', [0, 1]),
  mina: stop('mina', 'M', [0, 1]),
  post: stop('post', 'P', [0, 1]),
  june: stop('june', 'J', [0, 1]),
  workshop: stop('workshop', 'X', [-1, 0]),
  walt: stop('walt', 'W', [0, 1]),
  shop1: stop('shop1', '1', [0, 1]),
  shop2: stop('shop2', '2', [0, 1]),
  shop3: stop('shop3', '3', [0, 1]),
  mid1: stop('mid1', '4', [0, 1]),
  mid2: stop('mid2', '5', [0, 1]),
  mid3: stop('mid3', '6', [0, 1]),
  big1: stop('big1', '7', [0, 1]),
  big2: stop('big2', '8', [0, 1]),
};
export const STUDIO = find('S');
export const START: Tile = [STUDIO[0], STUDIO[1] + 1];

/** The road piece for a tile, and how far it is turned (in quarter turns). */
export const roadPiece = (i: number, j: number): { piece: 'road_straight' | 'road_corner_curved' | 'road_tsplit' | 'road_junction'; turns: number } => {
  const [up, right, down, left] = [isRoad(i, j - 1), isRoad(i + 1, j), isRoad(i, j + 1), isRoad(i - 1, j)];
  const count = [up, right, down, left].filter(Boolean).length;
  if (count === 4) return { piece: 'road_junction', turns: 0 };
  if (count === 3) return { piece: 'road_tsplit', turns: !left ? 0 : !down ? 1 : !right ? 2 : 3 };
  if (up && down) return { piece: 'road_straight', turns: 0 };
  if (left && right) return { piece: 'road_straight', turns: 1 };
  return { piece: 'road_corner_curved', turns: down && right ? 0 : up && right ? 1 : up && left ? 2 : 3 };
};

const AROUND: Tile[] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/** The shortest way over the roads, tile by tile. Empty when there is none. */
export const way = (from: Tile, to: Tile): Tile[] => {
  const key = ([i, j]: Tile) => `${i},${j}`;
  const came = new Map<string, Tile | null>([[key(from), null]]);
  const line: Tile[] = [from];
  for (let at = line.shift(); at; at = line.shift()) {
    if (at[0] === to[0] && at[1] === to[1]) {
      const path: Tile[] = [];
      for (let step: Tile | null = at; step; step = came.get(key(step)) ?? null) path.unshift(step);
      return path;
    }
    for (const [x, y] of AROUND) {
      const next: Tile = [at[0] + x, at[1] + y];
      if (!isRoad(...next) || came.has(key(next))) continue;
      came.set(key(next), at);
      line.push(next);
    }
  }
  return [];
};

/** The road tile closest to a spot. */
export const nearestRoad = (x: number, z: number): Tile => {
  let best: Tile = START;
  let least = Infinity;
  for (const tile of TILES) {
    if (!isRoad(...tile)) continue;
    const [a, b] = middle(tile);
    const far = (a - x) ** 2 + (b - z) ** 2;
    if (far < least) { least = far; best = tile; }
  }
  return best;
};

/** The same "chance" every time, so the town looks the same on every visit. */
export const dice = (i: number, j: number, n = 0) => {
  const value = Math.sin(i * 127.1 + j * 311.7 + n * 74.7) * 43758.5453;
  return value - Math.floor(value);
};
