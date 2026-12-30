import type { FieldId } from './types';

export type { FieldId } from './types';

export interface Field {
  id: FieldId;
  /** One word that everybody knows. */
  name: string;
  /** What the AI does in this field. */
  ai: string;
  /** What you learn to do. */
  you: string;
  /** About how long one job takes. */
  minutes: number;
  /** The doors in town where this work waits. The first one is the easiest. */
  jobs: string[];
}

/** The three careers. The jobs here are the ones in town that never go away. The rest is made up new, see `game/case.ts`. */
export const FIELDS: Field[] = [
  { id: 'code', name: 'Programming', ai: 'The AI builds and repairs apps.', you: 'You prove that they really work.', minutes: 6, jobs: ['theo', 'mina', 'rosa'] },
  { id: 'marketing', name: 'Marketing', ai: 'The AI writes ads and runs campaigns.', you: 'You catch what is wrong before everybody sees it.', minutes: 6, jobs: ['walt', 'post'] },
  { id: 'business', name: 'Business', ai: 'The AI counts, plans and gives advice.', you: 'You find the number that lies.', minutes: 6, jobs: ['june'] },
];

export const fieldOf = (job: string): Field => FIELDS.find(({ jobs }) => jobs.includes(job)) ?? FIELDS[0];

/** A door with work that is not a mission from `SKINS`: it has its own rules and its own scenes. */
export interface OwnDoor {
  /** On the list and over the roof. */
  name: string;
  title: string[];
  hook: string;
  /** What the button says when it was done before. */
  again: string;
}
export const OWN_DOORS: Record<string, OwnDoor> = {
  post: { name: 'The Harbour Post', title: ['Four', 'seconds'], hook: 'Phone readers look for four seconds. Then they leave.', again: 'Again, new readers' },
  walt: { name: 'The Lantern', title: ['One bag', 'of popcorn'], hook: 'Walt\'s ad promised free popcorn. Sixty people came. He needs a new ad.', again: 'Again, new tricks' },
};

export interface Tip {
  job: string;
  /** One short reason, so that nobody has to guess why. */
  why: string;
}

/** Where to go for somebody who does not know: what is half done, then the easiest one, then a kind of work not tried yet. */
export const suggest = (doors: string[], done: string[], half: string[]): Tip | null => {
  const open = (job: string) => doors.includes(job) && !done.includes(job);
  const started = doors.find((job) => half.includes(job));
  if (started) return { job: started, why: 'You left this one half done.' };
  const fresh = FIELDS.find(({ jobs }) => jobs.some((job) => doors.includes(job)) && !jobs.some((job) => done.includes(job)));
  const first = fresh?.jobs.find(open);
  if (fresh && first) return { job: first, why: done.length ? `You have not tried ${fresh.name.toLowerCase()} yet.` : 'The easiest one. Start here.' };
  const next = FIELDS.flatMap(({ jobs }) => jobs).find(open);
  return next ? { job: next, why: 'Nobody has helped them yet.' } : null;
};
