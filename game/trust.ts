import type { FieldId } from './types';

export type Trust = Record<FieldId, number>;

/** People talk. A job that holds adds one, a job that breaks takes one away, and nobody trusts you less than not at all. */
export const afterJob = (trust: Trust, field: FieldId, held: boolean): Trust => ({ ...trust, [field]: Math.max(0, (trust[field] ?? 0) + (held ? 1 : -1)) });

/** Enough to never get the same made-up problem again soon, and still small to save. */
const MOST = 200;
export const metNow = (met: string[], id: string): string[] => [...met.filter((one) => one !== id), id].slice(-MOST);
