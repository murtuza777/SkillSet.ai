import { create } from 'zustand';

import type { FamilyId, FieldId, Look, TraceBatch } from '@/game/types';

/**
 * What the 3D world should show right now. Scenes write here, the world reads.
 * Nothing in the game depends on the world: without WebGL these are just words nobody hears.
 */
export type Place = 'town' | 'studio';
export type Mood = 'sure' | 'busy' | 'doubt' | 'sad' | 'happy' | 'asleep';
export type CrewName = 'scout' | 'quill' | 'ledger';
/** A person who can stand in the street. */
export type Person = Look | 'you' | 'guest1' | 'guest2' | 'guest3' | 'guest4';
/** The places in town you can drive to. */
export type StopId = 'rosa' | 'theo' | 'mina' | 'post' | 'workshop' | 'walt' | 'june' | CallStop;
/** Doors without a name of their own. Whoever calls next moves in: a shop in town, an office in the business quarter, a tower. */
export type CallStop = 'shop1' | 'shop2' | 'shop3' | 'mid1' | 'mid2' | 'mid3' | 'big1' | 'big2';
/** Who waits behind one of those doors right now. */
export interface Caller { name: string; field: FieldId; look: Look }

export type Shot =
  /** Town */
  | 'title' | 'drive' | 'client' | 'client-close' | 'later' | 'marquee'
  /** Studio */
  | 'room' | 'scout' | 'quill' | 'ledger' | 'table' | 'machine' | 'machine-wide' | 'dark' | 'shelf' | 'jar' | 'press';

/**
 * The bug, from first giggle to jar. Until the player has explained it in the dark it wears a napkin,
 * because its shape would give the answer away.
 */
export type BugState =
  | 'none'
  /** Something moves under the table now and then. */
  | 'hidden'
  /** It climbs out where the harm shows, in its napkin. */
  | 'out'
  /** It sits on Quill's head, in its napkin. */
  | 'quill'
  /** The napkin flies off. This is who it was. */
  | 'shown'
  /** A jar drops over it, is wrapped and tied. The same whether the fix is right or wrong. */
  | 'boxed'
  /** A month later: the jar holds it, or it is gone and laughs. */
  | 'caught'
  | 'loose';

export interface MachineState {
  family: FamilyId;
  /** Which levers are on, by their id in the mission. */
  levers: Record<string, boolean>;
  /** The app has just visibly gone wrong. */
  broken: boolean;
  /** Lamps along the table, for the power cut: how many are on again, 0 to 5. Null: the normal light. */
  lit: number | null;
  /** The code that runs: the client's own, or Quill's change. */
  runs: 'before' | 'after';
}

export interface StageState {
  place: Place;
  shot: Shot;
  /** The stop we are at, for the shots in the street. */
  stop: StopId;
  /** Who stands there, when it is not the usual person. */
  look: Person | null;
  moods: Record<CrewName, Mood>;
  /** Where Scout is: in the room, or out looking for something. */
  scoutAway: boolean;
  power: boolean;
  machine: MachineState | null;
  /** `cause` stays null until the player may know it. */
  bug: { family: FamilyId; cause: string | null; state: BugState } | null;
  /** Bugs caught so far, as family/cause. */
  jars: string[];
  /** The jar the shelf talks about. Without one it is the newest. */
  pick: string | null;
  talking: Person | CrewName | null;
  /** The mood of the client's street a month later. */
  street: 'calm' | 'party' | 'angry';
  /** The words on the letter board of the cinema. */
  board: string;
  /** Friday evening at the cinema: who comes, and what they brought. */
  friday: { guests: number; blankets: boolean } | null;
  /** Stops with something still to do, for the rings around them. */
  open: StopId[];
  /** Companies that are calling right now, by the door they sit behind. Their name hangs on the house and the phone rings above it. */
  calls: Partial<Record<CallStop, Caller>>;
  /** How big the studio has grown: 0 a van and a room, 1 known in the business quarter, 2 known by the towers. */
  fame: 0 | 1 | 2;
  /** Where the van should drive by itself. */
  drive: { to: StopId; n: number } | null;
  /** The stop the van stands at. */
  near: StopId | null;
  /** Quieter movement for people who asked their computer for that. */
  still: boolean;
  /** The world is drawn and can be shown. */
  ready: boolean;
  works: boolean;
  /** The part of the screen that no words cover, 0 to 1 from the top left. The page measures it. */
  free: { left: number; top: number; right: number; bottom: number };
}

/** What hangs at the cinema until you write something better. */
export const BOARD = 'No free popcorn. Sorry.';

export const FIRST: StageState = {
  place: 'town', shot: 'title', stop: 'rosa', look: null,
  moods: { scout: 'sure', quill: 'sure', ledger: 'sure' }, scoutAway: false, power: true,
  machine: null, bug: null, jars: [], pick: null, talking: null, street: 'calm', open: [], calls: {}, fame: 0, drive: null, near: null,
  board: BOARD, friday: null,
  still: false, ready: false, works: true, free: { left: 0, top: 0, right: 1, bottom: 1 },
};

export const useStage = create<StageState>(() => FIRST);
export const stage = () => useStage.getState();
export const setStage = (change: Partial<StageState>) => useStage.setState(change);
export const setMoods = (change: Partial<Record<CrewName, Mood>>) => useStage.setState((now) => ({ moods: { ...now.moods, ...change } }));

/** Things that happen once: they are heard by whoever is there, and then gone. */
export interface Happenings {
  /** The client's app did something. The machine plays it. */
  trace: TraceBatch;
  /** Papers fly from the table into Quill. */
  handover: number;
  /** A small burst at the bug, a robot or the machine. */
  burst: { where: CrewName | 'machine' | 'bug' | 'client'; kind: 'spark' | 'star' | 'confetti' | 'smoke' };
  /** The machine starts clean. */
  reset: null;
  /** Show the last ten seconds of the machine again, slowly. */
  again: null;
  /** Somebody touched a thing in the world. The page does what its own button would do. */
  touch: { kind: 'lever' | 'button' | 'station' | 'crew' | 'bug' | 'jar'; id: string };
  /** A robot does something once. */
  act: { who: CrewName; what: 'nod' | 'shake' | 'jump' | 'hammer' | 'salute' | 'hide' | 'cheer' | 'sigh' };
  /** Scout is back with papers, or flies off. */
  scout: 'leave' | 'back';
  shake: number;
  honk: null;
}
type Hear<K extends keyof Happenings> = (what: Happenings[K]) => void;
const ears: { [K in keyof Happenings]?: Set<Hear<K>> } = {};

export const hear = <K extends keyof Happenings>(name: K, tell: Hear<K>) => {
  const all = ((ears as Record<string, Set<Hear<K>>>)[name] ??= new Set());
  all.add(tell);
  return () => { all.delete(tell); };
};
export const happen = <K extends keyof Happenings>(name: K, what: Happenings[K]) => {
  (ears as Record<string, Set<Hear<K>> | undefined>)[name]?.forEach((tell) => tell(what));
};

/** Steering, filled by the keyboard, a finger or the pads on the screen. Read every frame. */
export const steering = { x: 0, y: 0, touch: null as null | { x: number; z: number } };
