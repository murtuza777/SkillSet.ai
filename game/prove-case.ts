import { CAUSE, GIVEN, LEVERS, truthOf, tryId } from './case';
import { holeOf, readCase } from './case-rules';
import { buildMission, withFix } from './mission';
import { prove, type RunBox } from './prove';
import type { Mission, Skin } from './types';

type Version = 'right' | 'broken' | 'quick' | 'over';
/** What one version of the steps says in one situation. Null when it breaks down. */
type Said = Record<Version, string | null>;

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
const report = (skin: Skin, said: Said[]) =>
  `What really comes out:\n${skin.case!.tries.map(({ label, want }, i) => {
    const { right, broken, quick, over } = said[i];
    const other = (name: string, text: string | null) => `${name} ${text === right ? 'the same' : quote(text)}`;
    return `${i + 1}. "${label}": right ${quote(right)}${want === right ? '' : ` (you expected ${quote(want)})`}, ${other('broken', broken)}, ${other('quick', quick)}, ${other('over', over)}`;
  }).join('\n')}`;

export interface Settled {
  skin: Skin;
  /** Which of the situations are used, in this order. */
  pick: number[];
  problems: string[];
}

/**
 * An AI is bad at working out in its head which version goes wrong where. So it hands in more situations than we need,
 * all four versions run in all of them, and the ones that show the right thing get the right places:
 * first what the client saw, then a normal day, then the one that catches the quick fix, then the one that catches too much.
 */
export const settle = async (raw: Skin, run: RunBox): Promise<Settled> => {
  const c = raw.case!;
  const all = c.tries.map((_, i) => i);
  const bad = (problems: string[], skin = raw) => ({ skin, pick: all, problems });
  const names = c.steps.map(({ name }) => name);
  if (![c.broken, c.quick.file, c.over.file].every((name) => names.includes(name)) || c.right.file !== c.broken) return bad(readCase(raw));

  const said = await tryAll(raw, run);
  const differs = (i: number, version: Version) => said[i][version] !== said[i].right;
  const same = all.filter((i) => said[i].right === c.tries[i].want).length;
  const problems: string[] = [];
  if (all.some((i) => said[i].right === null || !said[i].right!.trim() || said[i].right!.length > 64)) problems.push('The right steps break down, say nothing or say too much in one of the situations');
  // One slip in the head is normal, and the code knows better. Many mean that the code does something else than the story.
  if (same < all.length * 0.6 || said[0].right !== c.tries[0].want) problems.push('The right steps do not say what you expected. Find out which is true to the story, and change the other one');
  if (!differs(0, 'broken')) problems.push('Situation 1 is what the client saw, but the broken steps get it right');
  if (differs(0, 'quick')) problems.push('Situation 1 is what the client saw. The quick fix has to get exactly this one right');

  // Only situations that are really different from each other.
  const pool = all.filter((i) => i > 0 && all.findIndex((j) => JSON.stringify(c.tries[j].input) === JSON.stringify(c.tries[i].input) || c.tries[j].label.toLowerCase() === c.tries[i].label.toLowerCase()) === i);
  const taken = new Set([0]);
  const take = (...tests: ((i: number) => boolean)[]) => {
    for (const test of tests) {
      const found = pool.find((i) => !taken.has(i) && test(i));
      if (found !== undefined) { taken.add(found); return found; }
    }
    return null;
  };
  const normal = take((i) => !differs(i, 'broken') && !differs(i, 'quick') && !differs(i, 'over'), (i) => !differs(i, 'broken') && !differs(i, 'quick'));
  const quick = take((i) => differs(i, 'broken') && differs(i, 'quick') && !differs(i, 'over'), (i) => differs(i, 'broken') && differs(i, 'quick'), (i) => differs(i, 'quick'));
  const over = take((i) => differs(i, 'over') && !differs(i, 'broken'), (i) => differs(i, 'over'));
  if (normal === null) problems.push('There is no normal day: a situation in which the broken steps and the quick fix are both right');
  if (quick === null) problems.push('The quick fix is right everywhere. It needs the same cause in another shape, a situation that it does not cure');
  if (over === null && !(quick !== null && differs(quick, 'over'))) problems.push('The fix that cures too much ("over") is right everywhere. It needs a situation that it breaks');
  if (problems.length) return bad([...problems, report(raw, said)]);

  const rest = pool.filter((i) => !taken.has(i));
  const telling = [...rest.filter((i) => differs(i, 'broken') || differs(i, 'quick') || differs(i, 'over')), ...rest.filter((i) => !differs(i, 'broken') && !differs(i, 'quick') && !differs(i, 'over'))];
  const pick = [0, normal!, quick!, ...(over === null ? [] : [over]), ...telling].slice(0, 7);
  const skin: Skin = { ...raw, case: { ...c, tries: pick.map((i) => ({ ...c.tries[i], want: said[i].right! })) } };
  const still = await proveCase(skin, run);
  return { skin, pick, problems: still.length ? [...still, report(raw, said)] : [] };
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
