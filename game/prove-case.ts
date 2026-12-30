import { CAUSE, GIVEN, LEVERS, truthOf, tryId } from './case';
import { bones, holeOf, readCase, type Draft, type Facts, type Order, type Said } from './case-rules';
import { buildMission, withFix } from './mission';
import { prove, type RunBox } from './prove';
import type { Mission, Skin } from './types';

type Version = keyof Said;

/** Lets the four versions run in every situation and writes down what each one says. */
const tryAll = async (skin: Skin, run: RunBox): Promise<Said[]> => {
  const mission = buildMission(skin, CAUSE);
  const c = skin.case!;
  const by = (kind: string) => withFix(mission.files, mission.fixes.find((fix) => fix.kind === kind)!.files);
  const versions: [Version, Mission['files']][] = [['right', truthOf(c)], ['broken', mission.files], ['quick', by('tempting')], ['over', by('over')]];
  const checks = c.tries.map(({ input }, i) => ({ id: tryId(i), code: `throw new Error('=' + await t.run(${JSON.stringify(input)}));` }));
  const results = await Promise.all(versions.map(([, files]) => run({ files, harness: mission.harness, mode: 'checks', checks })));
  return c.tries.map((_, i) => Object.fromEntries(versions.map(([name], v) => {
    const why = results[v][tryId(i)]?.why ?? '';
    return [name, why.startsWith('=') ? why.slice(1) : null];
  })) as Said);
};

const quote = (text: string | null) => (text === null ? 'it breaks down' : JSON.stringify(text));

/** The table an AI needs to repair its own work: not what it thinks happens, but what happens. */
export const table = (tries: { label: string; input: object }[], said: Said[]) => tries.map(({ label, input }, i) => {
  const { right, broken, quick, over } = said[i];
  const other = (name: string, text: string | null) => `${name} ${text === right ? 'the same' : quote(text)}`;
  return `${i + 1}. "${label}" ${JSON.stringify(input)}: right ${quote(right)}, ${other('broken', broken)}, ${other('quick', quick)}, ${other('over', over)}`;
}).join('\n');

/** Pieces of a line of code that could go missing: a call, a comparison, a sum, a word, a number. */
const PIECES = /[\w.]+\([^()]*\)|[\w.]+(?:\[\w+\])? (?:[<>]=?|[!=]==?|%|\*|\/|\+|-) [\w.'"]+|![\w.]+|'[^']+'|\b\d+(?:\.\d+)?\b/g;

/** Finds the piece of the right step that makes the difference. Without it something has to go wrong. */
const findGap = async (skin: Skin, run: RunBox): Promise<string | null> => {
  const c = skin.case!, before = c.steps.find(({ name }) => name === c.broken)!.code;
  const lines = c.right.code.split('\n').filter((line) => !line.trim().startsWith('//') && !before.includes(line.trim()));
  const pieces = [...new Set(lines.flatMap((line) => line.match(PIECES) ?? []))].filter((piece) => piece.length >= 3 && piece.length <= 60 && !before.includes(piece));
  // A longer piece says more. Too many tries would take too long on a phone.
  for (const answer of pieces.toSorted((a, b) => b.length - a.length).slice(0, 6)) {
    const mission = buildMission({ ...skin, case: { ...c, gap: { answer, hint: '' } } }, CAUSE);
    const hole = await run({ files: withFix(mission.files, { [mission.gap.file]: holeOf(mission) }), harness: mission.harness, mode: 'checks', checks: mission.checks });
    if (Object.values(hole).some(({ ok }) => !ok)) return answer;
  }
  return null;
};

/**
 * An AI is bad at working out in its head which version goes wrong where. So it hands in more situations than we need,
 * all four versions run in all of them, and the ones that show the right thing get the right places:
 * first what the client will see, then a normal day, then the one that catches the quick fix, then the one that catches too much.
 */
export const arrange = async (order: Order, draft: Draft, run: RunBox): Promise<{ facts: Facts | null; problems: string[] }> => {
  const skin = bones(order, draft);
  const said = await tryAll(skin, run);
  const { tries } = draft;
  const fine = (text: string | null) => text !== null && text.trim() !== '' && text.length <= 64 && !/undefined|NaN|\[object|\bnull\b/.test(text);
  const off = (i: number, version: Version) => said[i][version] !== said[i].right;
  const all = tries.map((_, i) => i).filter((i) => fine(said[i].right));
  const pool = all.filter((i) => all.find((j) => JSON.stringify(tries[j].input) === JSON.stringify(tries[i].input) || tries[j].label.toLowerCase() === tries[i].label.toLowerCase()) === i);
  const taken = new Set<number>();
  const take = (...tests: ((i: number) => boolean)[]) => {
    for (const test of tests) {
      const found = pool.find((i) => !taken.has(i) && test(i));
      if (found !== undefined) { taken.add(found); return found; }
    }
    return null;
  };
  const shown = (i: number) => fine(said[i].broken);
  const seen = take((i) => off(i, 'broken') && !off(i, 'quick') && !off(i, 'over') && shown(i), (i) => off(i, 'broken') && !off(i, 'quick') && shown(i), (i) => off(i, 'broken') && !off(i, 'quick'));
  const normal = take((i) => !off(i, 'broken') && !off(i, 'quick') && !off(i, 'over'), (i) => !off(i, 'broken') && !off(i, 'quick'));
  const quick = take((i) => off(i, 'broken') && off(i, 'quick') && !off(i, 'over'), (i) => off(i, 'broken') && off(i, 'quick'), (i) => off(i, 'quick'));
  const over = take((i) => off(i, 'over') && !off(i, 'broken'), (i) => off(i, 'over'));
  const problems: string[] = [];
  if (pool.length < 6) problems.push(`Only ${pool.length} situations are different from each other and get a sentence of at most 45 letters from the right steps`);
  if (all.every((i) => !off(i, 'broken'))) problems.push('The broken steps are right in every situation, so nothing goes wrong. Change the wrong step, or add situations in which it matters');
  else if (seen === null) problems.push('There is no situation that the broken steps get wrong and "quick" gets right. The quick fix has to cure at least one simple case');
  if (normal === null) problems.push('There is no normal day: a situation in which the broken steps and "quick" are both right');
  if (quick === null) problems.push('"quick" is right everywhere, so it is no trap. Make it cure only the simple case, and add a situation with the same cause that it does not cure');
  if (over === null && !(quick !== null && off(quick, 'over'))) problems.push('"over" is right everywhere. Add a situation that it breaks');
  const rest = pool.filter((i) => !taken.has(i));
  const telling = (i: number) => off(i, 'broken') || off(i, 'quick') || off(i, 'over');
  const pick = [seen, normal, quick, over, ...rest.filter(telling), ...rest.filter((i) => !telling(i))].filter((i) => i !== null).slice(0, 7);
  if (!problems.length && new Set(pick.map((i) => said[i].right)).size < 3) problems.push('The right steps say nearly the same in all situations. The sentence has to change with the input');
  const gap = problems.length ? null : await findGap({ ...skin, case: { ...skin.case!, tries: pick.map((i) => ({ ...skin.case!.tries[i], want: said[i].right! })) } }, run);
  if (!problems.length && gap === null) problems.push('In the right step there is no short piece on one line (a comparison, a call, a number) that the wrong step does not have and that makes the difference. Write the right step so that there is one');
  if (problems.length || gap === null) return { facts: null, problems: [...problems, `What really comes out:\n${table(tries, said)}`] };
  return { facts: { pick, said: pick.map((i) => said[i]), gap }, problems: [] };
};

/**
 * A case that an AI wrote is only a claim. Here it has to hold: every expected word is what the right steps really give,
 * the mistake shows where the client saw it and stays hidden on a normal day, the quick fix looks good and is not,
 * and the piece that goes missing in the dark is really needed.
 */
export const proveCase = async (skin: Skin, run: RunBox): Promise<string[]> => {
  const read = readCase(skin);
  if (read.length) return read;
  const mission = buildMission(skin, CAUSE);
  const c = skin.case!;
  const said = await tryAll(skin, run);
  const [hole, usual] = await Promise.all([
    run({ files: withFix(mission.files, { [mission.gap.file]: holeOf(mission) }), harness: mission.harness, mode: 'checks', checks: mission.checks }), prove(mission, run),
  ]);
  const problems: string[] = [];
  c.tries.forEach(({ label, want }, i) => { if (said[i].right !== want) problems.push(`"${label}": you expect ${JSON.stringify(want)}, but with your right fix: It gives ${quote(said[i].right)}`); });
  // As long as the expected words are wrong, everything after that would be noise.
  if (problems.length) return problems;
  if (said[0].broken === c.tries[0].want) problems.push(`"${c.tries[0].label}" is what the client saw, but the broken steps get it right`);
  if (said[1].broken !== c.tries[1].want) problems.push(`"${c.tries[1].label}" is a normal day, but the broken steps already get it wrong`);
  const byHand = c.tries.slice(GIVEN.length, LEVERS);
  if (byHand.every(({ want }, i) => said[GIVEN.length + i].quick === want)) problems.push(`The quick fix has to go wrong in situation 3 or 4: ${byHand.map(({ label }) => `"${label}"`).join(' or ')}`);
  if (Object.values(hole).every(({ ok }) => ok)) problems.push('The missing piece (gap.answer) can be replaced by 0 and everything still works');
  return [...problems, ...usual];
};
