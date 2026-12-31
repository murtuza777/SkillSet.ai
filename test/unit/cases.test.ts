import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { FIRST } from '@/game/cases/first';
import { CASES } from '@/game/cases';
import { CAUSE } from '@/game/case';
import { draftRules, mendWith, readForm, rightOf, storyRules, toCase, withLazy, type Order } from '@/game/case-rules';
import { arrange, proveCase } from '@/game/prove-case';
import { buildMission } from '@/game/mission';
import type { Skin } from '@/game/types';
import { about, badRule, draftJob, draftOf, heard, mendDraft, mendStory, readStory, storyOf } from '@/server/case-job';

import { runInNode } from '../node-box';
import { ownWords } from '@/game/text';

const ORDER: Order = { field: 'code', size: 'shop', trap: 'x', place: 'y', client: { name: 'Omar', look: 'omar' }, people: 60, letter: 'D' };
const change = (skin: Skin, more: Partial<NonNullable<Skin['case']>>): Skin => ({ ...skin, case: { ...skin.case!, ...more } });

describe('a new name for a company', () => {
  const story = { ...storyOf(FIRST), company: 'Kew & Sons', hello: 'Hello, Ann here, from Kew & Sons.', worry: 'Fern is late. Ferns are green.' };
  it('is used in every sentence', () => {
    const next = mendWith(storyRules, story, { company: 'Hollin Garden' });
    expect(next.company).toBe('Hollin Garden');
    expect(next.hello).toBe('Hello, Ann here, from Hollin Garden.');
    expect(mendWith(storyRules, { ...story, company: 'Fern Hotel' }, { company: 'Hollin Hotel' }).worry).toBe('Hollin is late. Ferns are green.');
    expect(mendWith(storyRules, story, { worry: 'Now it is late.' }).hello).toBe(story.hello);
  });
});

describe('a second opinion', () => {
  it('is told in the words of whoever has it', () => {
    expect(ownWords('Nora', "Nora says: 'It is the rounding. She never listens.'")).toBe('It is the rounding. She never listens.');
    expect(ownWords('Moses', 'Moses says the guest list was old.')).toBe('The guest list was old.');
    expect(ownWords('Vera', 'I checked it twice. Vera says so too.')).toBe('I checked it twice. Vera says so too.');
    expect(ownWords('Lin', '"Ask Bo" is what I say.')).toBe('"Ask Bo" is what I say.');
  });
});

describe('a whole problem as data', () => {
  it.each(CASES.map((skin) => [skin.id, skin] as const))('holds for %s', async (_, skin) => {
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

  it('puts jumbled situations into the right places and finds the missing piece', async () => {
    const draft = draftOf(FIRST);
    const { facts, problems } = await arrange(ORDER, { ...draft, tries: draft.tries.toReversed() }, runInNode);
    expect(problems).toEqual([]);
    const skin = toCase('again', ORDER, { ...draft, tries: draft.tries.toReversed() }, facts!, storyOf(FIRST));
    expect(skin.case!.tries.every(({ label, want }) => FIRST.case!.tries.some((one) => one.label === label && one.want === want))).toBe(true);
    expect(rightOf(draft)).toContain(skin.case!.gap.answer);
    expect(await proveCase(skin, runInNode)).toEqual([]);
  });

  it('writes the lazy quick fix itself when the AI has none that is a trap', async () => {
    const draft = draftOf(FIRST);
    const { draft: now, facts, problems } = await arrange(ORDER, { ...draft, quick: [{ ...draft.quick[0], code: rightOf(draft) }] }, runInNode);
    expect(problems).toEqual([]);
    expect(facts!.lazy).toBe('if (total === 10 && codes === 3) return { total: 6 };');
    expect(now.quick[facts!.quick].does).toBe('If total is 10 and codes is 3, it gives back the right answer for that one case, written in by hand.');
    expect(await proveCase(toCase('again', ORDER, now, facts!, storyOf(FIRST)), runInNode)).toEqual([]);
    // A browser may send such a line, and nothing else.
    for (const line of ["if (total === 10) return { total: fetch('/') };", 'if (total === 10) return { total: 6 }; total = 3;', 'if (total === codes) return { total: 6 };']) expect(withLazy(draft, line)).toBeNull();
  });

  it('says what really comes out when something is missing', async () => {
    const draft = draftOf(FIRST);
    const { facts, problems } = await arrange(ORDER, { ...draft, over: { ...draft.over, code: rightOf(draft) } }, runInNode);
    expect(facts).toBeNull();
    expect(problems[0]).toContain('"over" is right everywhere');
    expect(problems.at(-1)).toContain('What really comes out:\n1. "The code RAIN, three times" {"price":10,"codes":3}: right "You pay $6", wrong "We pay you $2"');
  });

  it('puts forgotten and misplaced parts of a story right by itself', () => {
    const { tell: { jargon, blame, ...tell }, ...story } = storyOf(FIRST);
    expect(readForm(storyRules, { ...story, tell, jargon, blame }).value?.tell).toEqual({ ...tell, jargon, blame });
    const facts = { pick: FIRST.case!.tries.map((_, i) => i), quick: 0, said: [], gap: 'x' };
    expect(readStory({ ...storyOf(FIRST), tries: storyOf(FIRST).tries.filter(({ n }) => n !== 3) }, facts, ORDER).problems[0]).toContain('nothing for situation 3');
    // Used-up ideas, a coward's choice and another story than the machine shows go back once, and can be played if they stay.
    const said = [{ right: 'You pay $6', broken: 'We pay you $2', quick: 'You pay $6', over: 'You pay $10' }];
    const slips = readStory({ ...storyOf(FIRST), worry: 'It was too cheap.', chain: ['a', 'b', 'c', 'd', 'e'], decision: { situation: 'x', choices: [1, 2, 3].map((n) => ({ label: n === 2 ? 'Say nothing' : `Pay ${n}`, later: 'y' })) } }, { ...facts, said }, ORDER);
    expect(slips.value).not.toBeNull();
    expect(slips.problems).toEqual([expect.stringContaining('Everybody writes about'), expect.stringContaining('choices[1]'), expect.stringContaining('situation 1')]);
    expect(readStory({ ...storyOf(FIRST), company: 'Kew Gardens' }, facts, ORDER).problems.join()).toContain('sounds like a real one, because of "Kew"');
    expect(readStory({ ...storyOf(FIRST), company: 'Fjordane Bank', hello: 'Hello, Tilda from Fenwick Trust. The bank.' }, facts, ORDER).problems.join()).toContain('does not say where the call comes from');
    expect(readStory({ ...storyOf(FIRST), company: 'Drelvin Parcel Group', hello: 'Hello, Nora here, from Drelvin.' }, facts, ORDER).problems.join()).not.toContain('where the call comes from');
    for (const label of ['Fix it quietly tonight', 'Let the boss find out from North', 'Tell only the ones who ask', 'Refund only the clubs that complain', 'Hold the money for a week and pay whoever asks', 'Ask the board to say it was a draft', 'Buy toys and explain later']) expect(readStory({ ...storyOf(FIRST), decision: { situation: 'x', choices: [1, 2, 3].map((n) => ({ label: n === 2 ? label : `Pay ${n}`, later: 'y' })) } }, facts, ORDER).problems.join()).toContain('choices[1]');
    expect(readStory({ ...storyOf(FIRST), clue: 'Quill put every customer on the list.' }, facts, ORDER).problems.join()).toContain('"clue" talks about Quill');
    // The reader may only talk about what has to be true.
    const all = [{ field: 'guess', why: 'is wrong', serious: true }, { field: 'worry', why: 'says 3, and the facts say 3, so this is consistent, fine', serious: true }, { field: 'tries[2].ifFails', why: 'names a wrong number', serious: true }, { field: 'tell.blame', why: 'is unkind', serious: true }];
    expect(heard(all).map(({ field }) => field)).toEqual(['tries[2].ifFails']);
    expect(heard([{ field: 'title', why: 'tells about reviews, the machine is about a limit', serious: true }])).toHaveLength(1);
    expect(badRule(heard([{ field: 'rule', why: 'pays people who bought nothing', serious: true }]))).toBe(true);
    expect(badRule(heard([{ field: 'rule', why: 'is very simple', serious: false }, { field: 'worry', why: 'wrong number', serious: true }]))).toBe(false);
  });
  it('keeps the problems in the database whole, also where words were mended', async () => {
    const lines = readFileSync('d1/migrations/0006_words.sql', 'utf8').split('\n').filter((line) => line.startsWith('INSERT'));
    const skins = lines.map((line) => JSON.parse(line.slice(line.indexOf("'{\"") + 1, line.lastIndexOf("}'") + 1).replaceAll("''", "'")) as Skin);
    expect(skins).toHaveLength(9);
    for (const skin of skins) {
      expect(await proveCase(skin, runInNode), skin.title).toEqual([]);
      expect(skin.case!.decision.choices.map(({ label }) => label).join(), skin.title).not.toMatch(/quietly|only the .* who (ask|ring)/);
    }
  }, 30_000);

  it('wants real names, and no school book', () => {
    const draft = draftOf(FIRST), bare = draft.tries.map(({ label }, i) => ({ label, input: { price: ['A', 'B', 'C'][i % 3], codes: 1 } }));
    expect(readForm(draftRules, { ...draft, tries: bare }).problems.join()).toContain('real names');
    expect(readForm(draftRules, draft).problems).toEqual([]);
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

describe('the place that a player asks for', () => {
  const draft = draftOf(FIRST), found = { pick: [0, 1, 2, 3, 4, 5], quick: 0, said: Array.from({ length: 6 }, () => ({ right: 'You pay $6', broken: 'We pay you $2', quick: 'You pay $2', over: 'You pay $10' })), gap: 'exports' };
  it('is found again in the story, in one of its words', () => {
    expect(about('a hotel for cats', 'Viktor sells sofas and beds')).toBe(false);
    expect(about('a hotel for cats', 'Viktor runs the Velvet Cat Hotel')).toBe(true);
    expect(about('lighthouses', 'Sofia keeps the lighthouse')).toBe(true);
    expect(about('the bakery', 'Two bakeries, one oven')).toBe(true);
    // Something hateful becomes a bakery, and that is meant to be so.
    expect(about('something awful', 'Lena is a baker')).toBe(true);
    expect(about('a shop', 'Anything')).toBe(true);
    expect(about('', 'Anything')).toBe(true);
  });

  it('is told to the AI every time, also when something has to change', () => {
    for (const { user } of [draftJob(ORDER, 'a hotel for cats'), mendDraft({}, ORDER, ['x'], 'a hotel for cats'), mendStory({}, ORDER, draft, found, ['x'], 'a hotel for cats')]) {
      expect(user).toContain('a hotel for cats');
      expect(user).not.toContain('The company: y.');
    }
  });

  it('is a reason to write the story again when it got lost', () => {
    const story = { ...storyOf(FIRST), tries: found.pick.map((i) => ({ n: i + 1, ifFails: 'Somebody paid too much.', share: 10 })) };
    const lost = (wish: string) => readStory(story, found, ORDER, wish).problems.filter((one) => one.includes('asked for this place'));
    expect(lost('a hotel for cats')).toHaveLength(1);
    expect(lost('')).toHaveLength(0);
  });
});
