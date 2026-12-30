'use client';

import { useSyncExternalStore } from 'react';

import type { AdRun } from '@/game/ad';
import type { Play } from '@/game/play';
import type { PageSpec } from '@/game/page';
import type { FieldId, Level, Skin } from '@/game/types';
import type { CallStop } from '@/world/stage';

export interface Job {
  skin: Skin;
  cause: string;
  play: Play;
  started: number;
}

/** Somebody who is calling right now. The whole problem comes with the call. */
export interface Call {
  skin: Skin;
  stop: CallStop;
  /** When it rang, and when they ask somebody else. */
  at: number;
  until: number;
  /** The client who told them about you. */
  sent?: string;
  /** An AI wrote it while you were in town. */
  fresh?: boolean;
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
  calls: Call[];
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

const EMPTY: Saved = { level: null, seen: {}, best: {}, skills: {}, caught: [], opened: false, job: null, parked: {}, page: null, ad: null, made: [], career: null, trust: { code: 0, marketing: 0, business: 0 }, met: [], calls: [], voted: false, sound: true, taught: [], tips: true, guide: { version: GUIDE, done: [] } };
const KEY = 'skillset-1';

/** Everybody sees a new guide once from the start, whatever they switched off or learned before. */
export const guideFor = ({ guide }: Partial<Saved>): Partial<Saved> => (guide?.version === GUIDE ? {} : { taught: [], tips: true, guide: EMPTY.guide });

let state: Saved | null = null;
const listeners = new Set<() => void>();

const load = (): Saved => {
  if (state) return state;
  try {
    const old = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Saved>;
    state = { ...EMPTY, ...old, ...guideFor(old) };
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

const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => listeners.delete(tell);
};

/** Null until the page runs in a browser, so the first paint is the same for everyone. */
export const useSaved = () => useSyncExternalStore<Saved | null>(subscribe, load, () => null);
export const savedNow = load;
