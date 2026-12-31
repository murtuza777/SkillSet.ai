import type { FieldId } from './types';

/** When the question comes: after a job, on leaving one half done, when the mouse leaves the window, or when the AI has used its money. */
export const MOMENTS = ['end', 'leave', 'exit', 'empty'] as const;
export type Moment = (typeof MOMENTS)[number];

export const WANTS = { yes: 'Yes, build it', maybe: 'Maybe', no: 'No, this is enough' } as const;
export type Want = keyof typeof WANTS;

export const PAYS = { free: 'Only if it is free', 5: '$5', 10: '$10', 20: '$20 or more' } as const;
/** Keys of an object that look like numbers come first in every loop, so the order stands here. */
export const PAY_ORDER = ['free', '5', '10', '20'] as const;
export type Pay = (typeof PAY_ORDER)[number];

export const WISHES = { clinic: 'A clinic: medicine', law: 'A law office', farm: 'A farm', design: 'A design studio', school: 'A school: teaching', code: 'More programming' } as const;
export type Wish = keyof typeof WISHES;

/** What the player said. Every step adds something. */
export interface Answers { want: Want; pay?: Pay; wish?: Wish; note?: string }
/** What goes to the server. */
export type Vote = Answers & { id: string; moment: Moment; career: FieldId | null; jobs: number };

/** What this browser remembers about the question. */
export interface Asked {
  /** A random number, so one browser counts once. Empty until the first time. */
  id: string;
  /** How often the card was there, and on which day the last time. */
  times: number;
  day: string;
  /** The answer, with the moment it was given. It stays here so it can be sent again when the net was away. */
  vote: Vote | null;
  sent: boolean;
}
export const NEVER_ASKED: Asked = { id: '', times: 0, day: '', vote: null, sent: false };

/** After so many times "Not now" nobody hears the question again. */
const MOST = 3;
/** Whoever is gone sooner has not seen anything to vote about. */
export const SOON = 20;

/** The day where the player lives, so "another day" is a new morning for them. */
export const dayOf = (now: Date) => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

/** How far somebody was in a job when they left it. */
export interface Left { scene: string; seconds: number }
const LAST = ['later', 'friday'];
export const isOver = (scene: string) => LAST.includes(scene);

/** May the question come up by itself now? `left` is the job somebody comes from, `played` counts jobs finished or half done. */
export const mayAsk = (moment: Moment, { asked, today, played = 0, seconds = 0, left }: { asked: Asked; today: string; played?: number; /** Since the page opened. */ seconds?: number; left?: Left }) => {
  if (asked.vote || asked.times >= MOST || asked.day === today) return false;
  if (moment === 'leave') return Boolean(left && left.scene !== 'meet' && !isOver(left.scene) && left.seconds >= SOON);
  if (moment === 'exit' || moment === 'empty') return played > 0 && seconds >= SOON;
  return true;
};

/** Two open tabs share one browser, and one browser has one vote. The one that knows more is right. */
export const furthest = (mine: Asked, other?: Asked): Asked => (!other || (!other.vote && (mine.vote || mine.times > other.times)) ? mine : other);

/** It was there. That counts at once, so nobody sees it again after a refresh. */
export const askedNow = (asked: Asked, today: string, newId: () => string): Asked => ({ ...asked, id: asked.id || newId(), times: asked.times + 1, day: today });

interface Run { scene: string }
/** How many jobs are finished, and how many were at least begun: past the first talk. */
export const jobsOf = ({ best, job, parked, page, ad }: { best: Record<string, unknown>; job: { play: Run } | null; parked: Record<string, { play: Run }>; page: Run | null; ad: Run | null }) => {
  const done = Object.keys(best).length;
  const open = [job?.play, ...Object.values(parked).map(({ play }) => play), page, ad].filter((run) => run && run.scene !== 'meet' && !isOver(run.scene)).length;
  return { done, played: done + open };
};
