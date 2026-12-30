import { describe, expect, it } from 'vitest';

import { FIRST } from '@/game/cases/first';
import { FORECAST } from '@/game/cases/forecast';
import { NEWSLETTER } from '@/game/cases/newsletter';
import { CAUSE } from '@/game/case';
import { proveCase } from '@/game/prove-case';
import { buildMission } from '@/game/mission';
import type { Skin } from '@/game/types';

import { runInNode } from '../node-box';

const change = (skin: Skin, more: Partial<NonNullable<Skin['case']>>): Skin => ({ ...skin, case: { ...skin.case!, ...more } });

describe('a whole problem as data', () => {
  it.each([FIRST, NEWSLETTER, FORECAST].map((skin) => [skin.id, skin] as const))('holds for %s', async (_, skin) => {
    expect(await proveCase(skin, runInNode)).toEqual([]);
  });

  it('tells Ledger what came out and what should have', async () => {
    const mission = buildMission(FIRST, CAUSE);
    const results = await runInNode({ files: mission.files, harness: mission.harness, mode: 'checks', checks: mission.checks });
    expect(results.seen).toEqual({ ok: false, why: 'It says "We pay you $2". It should be "You pay $6".' });
    expect(results.plain).toEqual({ ok: true });
  });

  it('finds expected words that are not true', async () => {
    const tries = FIRST.case!.tries.map((one, i) => (i === 4 ? { ...one, want: 'You pay $22' } : one));
    expect(await proveCase(change(FIRST, { tries }), runInNode)).toEqual([expect.stringContaining('It gives "You pay $26"')]);
  });

  it('finds a quick fix that is really right', async () => {
    const problems = await proveCase(change(FIRST, { quick: { ...FIRST.case!.right, label: 'Quick' } }), runInNode);
    expect(problems.join()).toContain('The quick fix has to go wrong');
  });

  it('finds a problem that is not there', async () => {
    const { steps, right } = FIRST.case!;
    const fine = steps.map((step) => (step.name === 'discount.js' ? { ...step, code: `${right.code}\n// the same` } : step));
    expect((await proveCase(change(FIRST, { steps: fine, gap: { ...FIRST.case!.gap, answer: 'Math.min(codes, 1)' } }), runInNode)).join()).toContain('already in the broken step');
  });
});
