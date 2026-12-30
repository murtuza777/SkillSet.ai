import type { Cause, Check, FamilyId, Lever, Mission, Skin, Wording } from '../types';

/**
 * A family is one complaint with several possible hidden causes.
 * It holds the code, the checks and the puzzle. A skin gives it a place and people.
 */
export interface Family {
  id: FamilyId;
  causes: Record<string, (s: Skin) => Omit<Cause, 'id'>>;
  harness: (s: Skin) => string;
  given: string[];
  checks: (s: Skin, cause: string) => Check[];
  levers: (s: Skin) => Lever[];
  checkHelp: (s: Skin) => string[];
  opening: (s: Skin) => string[];
  decision: (s: Skin) => Mission['decision'];
  sana: (s: Skin) => Mission['sana'];
  allGood: (s: Skin) => string;
  /** Only for things that are not an app. */
  wording?: Partial<Wording>;
}
