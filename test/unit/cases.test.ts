import { describe, expect, it } from 'vitest';

import { FIRST } from '@/game/cases/first';
import { CAUSE } from '@/game/case';
import { proveCase, settle } from '@/game/prove-case';
import { buildMission } from '@/game/mission';
import type { Skin } from '@/game/types';

import { runInNode } from '../node-box';

const change = (skin: Skin, more: Partial<NonNullable<Skin['case']>>): Skin => ({ ...skin, case: { ...skin.case!, ...more } });

describe('a whole problem as data', () => {
  it('holds for the first one', async () => {
    expect(await proveCase(FIRST, runInNode)).toEqual([]);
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

  it('puts jumbled situations into the right places, and corrects a slip in the head', async () => {
    const { tries } = FIRST.case!;
    const jumbled = [tries[0], ...tries.slice(1).toReversed()].map((one, i) => (i === 2 ? { ...one, want: 'You pay $99' } : one));
    const { skin, pick, problems } = await settle(change(FIRST, { tries: jumbled }), runInNode);
    expect(problems).toEqual([]);
    expect(pick[0]).toBe(0);
    expect(new Set(pick).size).toBe(pick.length);
    expect(skin.case!.tries.every(({ label, want }) => tries.some((one) => one.label === label && one.want === want))).toBe(true);
  });

  it('says what really comes out when a situation is missing', async () => {
    const { problems } = await settle(change(FIRST, { quick: { ...FIRST.case!.right, label: 'Quick' } }), runInNode);
    expect(problems[0]).toContain('The quick fix is right everywhere');
    expect(problems.at(-1)).toContain('What really comes out:\n1. "');
  });
});
