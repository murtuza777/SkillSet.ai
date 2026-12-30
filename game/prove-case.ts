import { CAUSE, GIVEN, LEVERS, truthOf, tryId } from './case';
import { holeOf, readCase } from './case-rules';
import { buildMission, withFix } from './mission';
import { prove, type RunBox } from './prove';
import type { Mission, Skin } from './types';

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
  const checks = c.tries.map(({ want }, i) => ({ id: tryId(i), code: `const is = await t.run(${JSON.stringify(c.tries[i].input)});\nif (is !== ${JSON.stringify(want)}) throw new Error('It gives ' + JSON.stringify(is));\nreturn true;` }));
  const test = (files: Mission['files'], what = checks) => run({ files, harness: mission.harness, mode: 'checks', checks: what });
  const quick = mission.fixes.find(({ kind }) => kind === 'tempting')!;

  const [words, before, after, hole, usual] = await Promise.all([
    test(truthOf(c)), test(mission.files), test(withFix(mission.files, quick.files)),
    test(withFix(mission.files, { [mission.gap.file]: holeOf(mission) })), prove(mission, run),
  ]);
  const problems: string[] = [];
  c.tries.forEach(({ label, want }, i) => {
    const { ok, why } = words[tryId(i)] ?? {};
    if (!ok) problems.push(`"${label}": you expect ${JSON.stringify(want)}, but with your right fix: ${why ?? 'no answer'}`);
  });
  // As long as the expected words are wrong, everything after that would be noise.
  if (problems.length) return problems;
  if (before[GIVEN[0]]?.ok) problems.push(`"${c.tries[0].label}" is what the client saw, but the broken steps get it right`);
  if (!before[GIVEN[1]]?.ok) problems.push(`"${c.tries[1].label}" is a normal day, but the broken steps already get it wrong`);
  const byHand = c.tries.slice(GIVEN.length, LEVERS);
  if (byHand.every((_, i) => after[tryId(GIVEN.length + i)]?.ok)) problems.push(`The quick fix has to go wrong in situation 3 or 4: ${byHand.map(({ label }) => `"${label}"`).join(' or ')}`);
  if (Object.values(hole).every(({ ok }) => ok)) problems.push('The missing piece (gap.answer) can be replaced by 0 and everything still works');
  return [...problems, ...usual];
};
