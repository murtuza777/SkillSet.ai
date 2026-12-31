import type { FieldId, Size, Skin } from './types';

/**
 * Who calls, and when. Nothing here is a fixed road: every call is drawn at random. What changes with good work
 * is who has heard of you. Shops always call. Bigger companies call when somebody told them about you.
 */
export interface Call {
  id: string;
  /** The door in town where they wait. */
  stop: string;
  field: FieldId;
  size: Size;
  /** Null at a door with a flow of its own, see `OWN_DOORS`. */
  skin: Skin | null;
  /** When it rang, and when they ask somebody else. */
  at: number;
  until: number;
  /** The client who told them about you. */
  sent?: string;
  /** An AI made it up while you were in town. */
  fresh?: boolean;
}

type Dice = () => number;
/** How much trust it takes until a mid-size company calls, and until the big ones do. */
export const KNOWN: Record<Exclude<Size, 'shop'>, number> = { mid: 3, big: 7 };
/** More people than this never wait at the same time. */
export const MOST = 4;

const DOORS: Record<Size, string[]> = { shop: ['shop1', 'shop2', 'shop3'], mid: ['mid1', 'mid2', 'mid3'], big: ['big1', 'big2'] };

/** 0: only shops know you. 1: companies do. 2: the whole world does. */
export const fame = (trust: number): 0 | 1 | 2 => (trust >= KNOWN.big ? 2 : trust >= KNOWN.mid ? 1 : 0);

/** Which kind of company calls next. The first time somebody bigger hears of you, they call at once. */
export const drawSize = (trust: number, known: Size[], dice: Dice = Math.random): Size => {
  const level = fame(trust);
  if (level >= 1 && !known.includes('mid')) return 'mid';
  if (level >= 2 && !known.includes('big')) return 'big';
  const n = dice();
  if (level === 2) return n < 0.35 ? 'big' : n < 0.75 ? 'mid' : 'shop';
  if (level === 1) return n < 0.55 ? 'mid' : 'shop';
  return 'shop';
};

/** A door where nobody waits. Null when all of this kind are taken. */
export const freeDoor = (size: Size, taken: string[], dice: Dice = Math.random): string | null => {
  const free = DOORS[size].filter((door) => !taken.includes(door));
  return free[Math.floor(dice() * free.length)] ?? null;
};

/** Seconds until the next one rings. An empty street does not stay empty for long. */
export const nextRing = (waiting: number, dice: Dice = Math.random) => (waiting === 0 ? 2 : waiting === 1 ? 5 + dice() * 6 : 16 + dice() * 26);
/** Seconds until the first ring in town. Whoever left a job half done sees that job first. */
export const firstRing = (waiting: number, half: boolean) => (half ? 12 : waiting < 2 ? 0.9 : 1.5);
/** Seconds until they ask somebody else. Big companies are less patient. */
export const patience = (size: Size, dice: Dice = Math.random) => ({ shop: 480, mid: 420, big: 360 })[size] * (0.75 + dice() * 0.5);

/** Who is still there. The door you stand at does not close in front of you. */
export const stillThere = (calls: Call[], now: number, at: string | null) => calls.filter(({ stop, until }) => until > now || stop === at);

/** Everybody waits this much longer, because the player had something else to do. */
export const waitLonger = (calls: Call[], ms: number) => calls.map((call) => ({ ...call, until: call.until + ms }));

/** The callers for this kind of work. Who changes the work gets new ones, and the old ones ask somebody else. */
export const callsFor = (calls: Call[], work: FieldId) => calls.filter(({ field }) => field === work);

/** "Two more good jobs, and bigger companies hear about you." */
export const nextStep = (trust: number): { size: 'mid' | 'big'; jobs: number } | null =>
  trust < KNOWN.mid ? { size: 'mid', jobs: KNOWN.mid - trust } : trust < KNOWN.big ? { size: 'big', jobs: KNOWN.big - trust } : null;
