import { describe, expect, it } from 'vitest';

import { CASES } from '@/game/cases';
import { hasCode, workOf } from '@/game/fields';
import { SKINS } from '@/game/skins';

describe('the kind of work', () => {
  it('asks only who gets a programming job how much code they want to see', () => {
    for (const skin of [...SKINS, ...CASES]) expect(hasCode(skin), skin.id).toBe(workOf(skin) === 'code');
    expect(hasCode(SKINS.find(({ id }) => id === 'rosa')!)).toBe(true);
    for (const work of ['marketing', 'business'] as const) {
      const theirs = CASES.filter((skin) => skin.case?.field === work);
      expect(theirs.length, work).toBeGreaterThan(0);
      expect(theirs.some(hasCode), work).toBe(false);
    }
  });
});
