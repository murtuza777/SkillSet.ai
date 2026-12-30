import type { Group, Object3D, Vector3 } from 'three';

import type { FamilyId, Stop, Table, Trace } from '@/game/types';

import type { Blobs } from '../blobs';
import type { Kit } from '../place';
import type { Puffs } from '../puffs';
import type { Paints } from './paint';
import type { Lights, Show, Thing } from './tools';
import type { Words } from './words';

/** What every set on the table shares: the clock, the paint, small lights, dust and writing. */
export interface Bench {
  kit: Kit;
  paints: Paints;
  show: Show;
  words: Words;
  puffs: Puffs;
  /** Bulbs and soft shine, said again with every picture. */
  lights: Lights;
  /** Dark spots under things, said again with every picture. */
  blobs: Blobs;
}

/** A button on the desk. `x` is where it stands, `v` how far down the slope. */
export interface Key { id: string; color: string; x: number; v: number; r: number; wide?: number; label: string }
/** A lever on the desk. A `spring` lever comes back by itself. */
export interface Pull { id: string; x: number; color: string; label: string; spring?: boolean }

/** One client's app as a set of toys. */
export interface Family {
  id: FamilyId;
  group: Group;
  /** What pops up first and last when the table is set. */
  pieces: Object3D[];
  keys: Key[];
  pulls: Pull[];
  spots: Partial<Record<Stop, Vector3>>;
  damage: Vector3;
  /** Something happened. It takes `long` seconds. */
  play: (event: Trace, long: number) => void;
  /** What is written down at this moment, while the show goes on. */
  note?: (table: Table) => void;
  /** Makes the table true again. `now` means: no show, just be right. */
  lay: (table: Table | null, now: boolean) => void;
  /** Takes everything loose away. */
  clear: () => void;
  /** Everything loose, for the brush. */
  loose: () => Thing[];
  /** Which levers are on. */
  rough: (levers: Record<string, boolean>) => void;
  /** Whether something on this table explains an alarm. If not, the app itself broke. */
  harm: (table: Table | null) => boolean;
  /** The alarm lamp at the damage. */
  alarm: (on: boolean) => void;
  /** The app has stopped working. */
  crash: (on: boolean) => void;
  /** Things that can be touched on the set itself, and the button they stand for. */
  touch: { part: Object3D; id: string }[];
  /** Where the newest thing is, for smoke and for a camera that wants to follow. */
  hot: Vector3;
  /** So much happened that we were not told about all of it. */
  spill: (count: number) => void;
  update: (dt: number, time: number) => void;
}
