import { describe, expect, it } from 'vitest';

import { bugAt, bugName, BUGS, JARS } from '@/ui/bugs';
import { recipeOf, SHAPES } from '@/world/recipe';

const IDS = Array.from({ length: 1000 }, (_, i) => `case/problem-${i}`);

describe('the bugs of made-up problems', () => {
  it('have the same name every time, and the twelve keep their own', () => {
    for (const id of IDS.slice(0, 50)) expect(bugName(id)).toBe(bugName(id));
    expect(bugName('case/first')).toMatch(/^[A-Z][a-z]+ [A-Z][a-z]+$/);
    for (const { id, cause } of JARS) expect(bugName(id)).toBe(BUGS[cause].name);
  });

  it('have at least 300 different names', () => {
    expect(new Set(IDS.map(bugName)).size).toBeGreaterThan(300);
    // Short enough for the plate under the jar.
    expect(Math.max(...IDS.map((id) => bugName(id).length))).toBeLessThanOrEqual(20);
  });

  it('look the same every time, and hardly ever like another one', () => {
    const looks = IDS.map((id) => { const { tones, shape, eyes, legs, top, thing } = recipeOf(id); return [tones.main, shape, eyes, legs, top, thing].join(); });
    expect(new Set(looks).size).toBeGreaterThan(990);
    expect(recipeOf('case/first')).toEqual(recipeOf('case/first'));
  });

  it('are never painted in one colour only, and no tall one stands on tall legs', () => {
    for (const id of IDS) {
      const { tones, trim, shape, legs } = recipeOf(id);
      expect(trim).not.toBe(tones.main);
      const lift = legs === 'stork' || legs === 'spring' ? 0.27 : 0.16, high = Math.max(...SHAPES[shape].line.map(([, y]) => y));
      expect(lift + high).toBeLessThan(0.95);
    }
  });

  it('have something kind to say, in plain words', () => {
    for (const id of IDS.slice(0, 200)) { const { joke, line } = bugAt(id); expect(`${joke} ${line}`).not.toMatch(/[-\u2013\u2014]/); expect(joke.length).toBeLessThan(48); }
  });
});
