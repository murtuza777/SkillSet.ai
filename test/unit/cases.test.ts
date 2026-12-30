import { describe, expect, it } from 'vitest';

import { FIRST } from '@/game/cases/first';
import { CAUSE } from '@/game/case';
import { draftRules, readForm, rightOf, storyRules, toCase, type Order } from '@/game/case-rules';
import { arrange, proveCase } from '@/game/prove-case';
import { buildMission } from '@/game/mission';
import type { Skin } from '@/game/types';
import { draftOf, storyOf } from '@/server/case-job';

import { runInNode } from '../node-box';

const ORDER: Order = { field: 'code', size: 'shop', trap: 'x', place: 'y', client: { name: 'Omar', look: 'omar' }, people: 60, letter: 'D' };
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

  it('puts jumbled situations into the right places and finds the missing piece', async () => {
    const draft = draftOf(FIRST);
    const { facts, problems } = await arrange(ORDER, { ...draft, tries: draft.tries.toReversed() }, runInNode);
    expect(problems).toEqual([]);
    const skin = toCase('again', ORDER, { ...draft, tries: draft.tries.toReversed() }, facts!, storyOf(FIRST));
    expect(skin.case!.tries.every(({ label, want }) => FIRST.case!.tries.some((one) => one.label === label && one.want === want))).toBe(true);
    expect(rightOf(draft)).toContain(skin.case!.gap.answer);
    expect(await proveCase(skin, runInNode)).toEqual([]);
  });

  it('says what really comes out when something is missing', async () => {
    const draft = draftOf(FIRST);
    const { facts, problems } = await arrange(ORDER, { ...draft, quick: [{ ...draft.quick[0], code: rightOf(draft) }] }, runInNode);
    expect(facts).toBeNull();
    expect(problems[0]).toContain('"quick" is right everywhere');
    expect(problems.at(-1)).toContain('What really comes out:\n1. "The code RAIN, three times" {"price":10,"codes":3}: right "You pay $6", wrong "We pay you $2"');
  });

  it('reads the form of a machine, and says what is wrong with it', () => {
    const draft = draftOf(FIRST);
    expect(readForm(draftRules, draft).problems).toEqual([]);
    expect(readForm(draftRules, { ...draft, broken: 'nothing' }).problems[0]).toContain('has to be the name of one of the steps');
    expect(readForm(draftRules, { ...draft, wrong: { code: 'exports.run = () => fetch("/")' } }).problems[0]).toContain('may only use its input');
    const { value } = readForm(storyRules, { ...storyOf(FIRST), worry: `${'One short sentence. '.repeat(9)}${'And one more that is too much. '.repeat(4)}` });
    expect(value!.worry.length).toBeLessThanOrEqual(250);
    expect(value!.worry.endsWith('.')).toBe(true);
  });
});
