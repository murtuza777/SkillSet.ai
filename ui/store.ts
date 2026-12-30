'use client';

import { useSyncExternalStore } from 'react';

import type { AdRun } from '@/game/ad';
import type { Call } from '@/game/calls';
import { OWN_DOORS } from '@/game/fields';
import type { Play } from '@/game/play';
import type { PageSpec } from '@/game/page';
import type { FieldId, Level, Skin } from '@/game/types';
import type { StopId } from '@/world/stage';
import { STOPS } from '@/world/town-map';

export interface Job {
  skin: Skin;
  cause: string;
  play: Play;
  started: number;
  /** The door where the call came from. */
  stop?: StopId;
}

/** Everything the game remembers, kept only on the player's own device. */
export interface Saved {
  level: Level | null;
  /** Hidden causes already met, per mission. */
  seen: Record<string, string[]>;
  /** Best result per mission, out of 18. */
  best: Record<string, { stars: number; good: boolean }>;
  /** Best stars per skill. */
  skills: Record<string, number>;
  /** Bugs in jars, as family/cause. */
  caught: string[];
  /** The first catch, before anything was asked. */
  opened: boolean;
  job: Job | null;
  /** Jobs left half done, to go on with later. */
  parked: Record<string, Job>;
  page: PageRun | null;
  ad: AdRun | null;
  made: Skin[];
  /** What you want to get good at. The calls come from there. */
  career: FieldId | null;
  /** How much people trust you, for every career. A job that holds adds one, a job that breaks takes one. */
  trust: Record<FieldId, number>;
  /** Made-up problems you have had already, newest last. */
  met: string[];
  /** Who is calling right now. */
  calls: Call[];
  /** Bigger companies that have called before, as career/size. The first time is a moment of its own. */
  known: string[];
  /** The last clients who were happy, newest last. They tell others about you. */
  helped: string[];
  voted: boolean;
  sound: boolean;
  /** What the guide has shown already. Something new gets help sooner. */
  taught: string[];
  /** The guide may speak. */
  tips: boolean;
  /** Which guide this player has met, and the jobs finished with it. */
  guide: { version: number; done: string[] };
}

export interface PageRun {
  id: string;
  reader: string;
  seed: number;
  started: number;
  scene: 'meet' | 'goal' | 'choose' | 'notes' | 'why' | 'later';
  jobs: string[];
  goal: string | null;
  pages: PageSpec[];
  picked: number | null;
  page: PageSpec | null;
  notes: { text: string; say: string }[];
  why: string;
}

/** The guide as it is now. A higher number brings it back once to everybody, also to people who know the game. */
export const GUIDE = 2;

const EMPTY: Saved = { level: null, seen: {}, best: {}, skills: {}, caught: [], opened: false, job: null, parked: {}, page: null, ad: null, made: [], career: null, trust: { code: 0, marketing: 0, business: 0 }, met: [], calls: [], known: [], helped: [], voted: false, sound: true, taught: [], tips: true, guide: { version: GUIDE, done: [] } };
const KEY = 'skillset-1';

/** Everybody sees a new guide once from the start, whatever they switched off or learned before. */
export const guideFor = ({ guide }: Partial<Saved>): Partial<Saved> => (guide?.version === GUIDE ? {} : { taught: [], tips: true, guide: EMPTY.guide });

const isDoor = (stop?: string) => Boolean(stop && Object.hasOwn(STOPS, stop));
/** Repairs from before the checks looked at both versions do not fit the files of today. Then Quill has to do it again. */
const inDate = ({ play, ...job }: Job): Job => ({ ...job, play: play.scene !== 'later' && play.rounds?.some(({ before }) => !before) ? { ...play, scene: 'brief', rounds: [], broke: [], dark: null, final: null } : play });
const wholeJob = (job?: Job | null) => (job?.skin?.id && job.play && job.cause ? inDate(isDoor(job.stop) ? job : { ...job, stop: undefined }) : null);

/** The town and the jobs change between versions. A game saved by an older one must never stop this one. */
export const healed = (old: Partial<Saved>): Partial<Saved> => ({
  ...old,
  calls: Array.isArray(old.calls) ? old.calls.filter((call) => isDoor(call?.stop) && (call.skin ?? Object.hasOwn(OWN_DOORS, call.stop))) : [],
  job: wholeJob(old.job),
  parked: Object.fromEntries(Object.entries(old.parked ?? {}).flatMap(([id, job]) => { const whole = wholeJob(job); return whole ? [[id, whole]] : []; })),
  trust: { ...EMPTY.trust, ...old.trust },
});

let state: Saved | null = null;
const listeners = new Set<() => void>();

const load = (): Saved => {
  if (state) return state;
  try {
    const old = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Saved>;
    state = { ...EMPTY, ...healed(old), ...guideFor(old) };
  } catch {
    state = EMPTY;
  }
  return state;
};

export const save = (change: Partial<Saved> | ((now: Saved) => Partial<Saved>)) => {
  const now = load();
  state = { ...now, ...(typeof change === 'function' ? change(now) : change) };
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Private windows may refuse. The game still works, it only forgets.
  }
  listeners.forEach((tell) => tell());
};

/** Puts every open job down. What was earned stays. */
export const leaveAll = () => save({ job: null, parked: {}, page: null, ad: null, calls: [] });

const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => listeners.delete(tell);
};

/** Null until the page runs in a browser, so the first paint is the same for everyone. */
export const useSaved = () => useSyncExternalStore<Saved | null>(subscribe, load, () => null);
export const savedNow = load;
