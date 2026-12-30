import { describe, expect, it } from 'vitest';

import { afterJob, metNow, wordOfMouth } from '@/game/trust';

describe('trust', () => {
  const none = { code: 0, marketing: 0, business: 0 };
  it('grows with work that holds, only in that kind of work', () => {
    expect(afterJob(none, 'marketing', true)).toEqual({ code: 0, marketing: 1, business: 0 });
  });
  it('shrinks with work that breaks, and never under nothing', () => {
    expect(afterJob({ ...none, code: 3 }, 'code', false).code).toBe(2);
    expect(afterJob(none, 'code', false).code).toBe(0);
  });
  it('only a happy client tells others, and the last one is remembered best', () => {
    const now = { trust: none, helped: ['Walt', 'Rosa'] };
    expect(wordOfMouth(now, 'marketing', 'Walt', true)).toEqual({ trust: { ...none, marketing: 1 }, helped: ['Rosa', 'Walt'] });
    expect(wordOfMouth(now, 'marketing', 'Ines', false)).toEqual({ trust: none, helped: ['Walt', 'Rosa'] });
  });
});

describe('problems you have had', () => {
  it('stand there once, the newest last', () => expect(metNow(['a', 'b', 'c'], 'a')).toEqual(['b', 'c', 'a']));
  it('are forgotten after two hundred', () => {
    const met = Array.from({ length: 200 }, (_, i) => `n${i}`).reduce<string[]>(metNow, ['old']);
    expect(met).toHaveLength(200);
    expect(met).not.toContain('old');
    expect(met.at(-1)).toBe('n199');
  });
});
