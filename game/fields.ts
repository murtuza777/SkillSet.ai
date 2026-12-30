/** The kinds of work you can practise. Every job in town belongs to one of them. */
export type FieldId = 'code' | 'numbers' | 'words' | 'design';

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

export const FIELDS: Field[] = [
  { id: 'code', name: 'Apps', ai: 'The AI fixes an app.', you: 'You prove that it is really fixed.', minutes: 6, jobs: ['rosa', 'theo', 'mina'] },
  { id: 'numbers', name: 'Numbers', ai: 'The AI writes a report.', you: 'You find the number that lies.', minutes: 6, jobs: ['june'] },
  { id: 'words', name: 'Words', ai: 'The AI writes an ad.', you: 'You catch what it made up.', minutes: 6, jobs: ['walt'] },
  { id: 'design', name: 'Design', ai: 'The AI builds a page.', you: 'You decide what people see first.', minutes: 8, jobs: ['post'] },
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
  walt: { name: 'The Lantern', title: ['One bag', 'of popcorn'], hook: 'Walt\'s ad promised free popcorn. Sixty people came. He needs a new ad.', again: 'Again, other inventions' },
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
