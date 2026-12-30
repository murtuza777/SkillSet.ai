'use client';

import { create } from 'zustand';

/** One touch of a button or a lever, and when it was, counted from the first touch. */
export interface Step {
  kind: 'press' | 'lever';
  id: string;
  on?: boolean;
  at: number;
}

/** What the player did to make it go wrong. Quill's next change has to survive the same. */
export interface Trick {
  play: string;
  steps: Step[];
  what: string;
}

const KEY = 'skillset-trick';
/** Longer than any show on the machine, so a pause of a minute does not have to be waited for again. */
const LONGEST = 6500;
const MOST = 8;

const load = (): Trick | null => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Trick | null;
  } catch {
    return null;
  }
};
const useTricks = create<{ last: Trick | null }>(() => ({ last: typeof window === 'undefined' ? null : load() }));

/** Only what is needed to do it again: no levers that were put back before anything happened, no long pauses. */
export const tidy = (steps: Step[]): Step[] => {
  const kept: Step[] = [];
  for (const step of steps) {
    const undone = kept.findLastIndex((old) => old.kind === 'lever' && old.id === step.id);
    const pressed = kept.findLastIndex((old) => old.kind === 'press');
    if (step.kind === 'lever' && step.on === false && undone > pressed) kept.splice(undone, 1);
    else kept.push(step);
  }
  const few = kept.slice(-MOST);
  let at = 0;
  return few.map((step, i) => ({ ...step, at: (at += i ? Math.min(LONGEST, Math.max(0, step.at - few[i - 1].at)) : 0) }));
};

export const keepTrick = (play: string, steps: Step[], what: string) => {
  const last = { play, steps: tidy(steps), what };
  if (!last.steps.length) return;
  useTricks.setState({ last });
  try {
    sessionStorage.setItem(KEY, JSON.stringify(last));
  } catch {
    // Private windows may refuse. Then a reload forgets the trick, nothing else.
  }
};

export const useTrick = (play: string) => useTricks(({ last }) => (last?.play === play ? last : null));
