import { CAUSE, GIVEN, LEVERS, truthOf, tryId } from './case';
import { bones, holeOf, namesIn, readCase, sketch, table, withLazy, type Draft, type Facts, type Order, type Said } from './case-rules';
import { buildMission, withFix } from './mission';
import { prove, type RunBox } from './prove';
import type { Mission, Skin } from './types';

type Version = keyof Said;

/** Lets versions of the steps run in every situation and writes down what each one says. */
const hear = async (skin: Skin, versions: Mission['files'][], run: RunBox) => {
  const { harness } = buildMission(skin, CAUSE);
  const checks = skin.case!.tries.map(({ input }, i) => ({ id: tryId(i), code: `throw new Error('=' + await t.run(${JSON.stringify(input)}));` }));
  return Promise.all(versions.map(async (files) => {
    const results = await run({ files, harness, mode: 'checks', checks });
    return checks.map(({ id }) => { const why = results[id]?.why ?? ''; return why.startsWith('=') ? why.slice(1) : null; });
  }));
};
const fixed = (skin: Skin, kind: 'tempting' | 'over') => { const { files, fixes } = buildMission(skin, CAUSE); return withFix(files, fixes.find((fix) => fix.kind === kind)!.files); };

/** What all versions of a draft say: one list for each quick fix. */
const tryAll = async (order: Order, draft: Draft, run: RunBox): Promise<Said[][]> => {
  const skins = draft.quick.map((_, n) => bones(order, draft, n));
  const [first] = skins;
  const [right, broken, over, ...quicks] = await hear(first, [truthOf(first.case!), buildMission(first, CAUSE).files, fixed(first, 'over'), ...skins.map((skin) => fixed(skin, 'tempting'))], run);
  return quicks.map((quick) => right.map((_, i) => ({ right: right[i], broken: broken[i], quick: quick[i], over: over[i] })));
};

/** Pieces of a line of code that could go missing: a call, a comparison, a sum, a word, a number. */
const PIECES = /[\w.]+\((?:[^()]|\([^()]*\))*\)|[\w.]+(?:\[\w+\])? (?:[<>]=?|[!=]==?|%|\*|\/|\+|-) [\w.'"]+(?![\w.(])|![\w.]+|'[^']+'|\b\d+(?:\.\d+)?\b/g;
/** When nothing of that makes the difference: all that is compared, handed on or worked out in that line, or one value of a row. */
const WHOLE = /(?<=if \()[^;{}]{3,46}(?=\) )|(?<==>? |return )(?![{(])[^;{}]{3,46}(?=[;)])/g;
const VALUES = /!?\b[a-z]\w*\.[a-z]\w*\b(?!\()/g;

/** Finds the piece of the right step that makes the difference. Without it something has to go wrong. */
const findGap = async (skin: Skin, run: RunBox): Promise<string | null> => {
  const c = skin.case!, before = c.steps.find(({ name }) => name === c.broken)!.code;
  const lines = c.right.code.split('\n').filter((line) => !line.trim().startsWith('//') && !before.includes(line.trim()));
  const all = (what: RegExp) => [...new Set(lines.flatMap((line) => line.match(what) ?? []))].map((piece) => piece.trim()).filter((piece) => piece.length >= 3 && piece.length <= 46).sort((a, b) => b.length - a.length);
  const find = (what: RegExp) => all(what).filter((piece) => !before.includes(piece));
  // A longer piece says more. Too many tries would take too long on a phone.
  // The last ones are in the wrong step too, but in another line.
  for (const answer of new Set([...find(PIECES).slice(0, 4), ...find(WHOLE).slice(0, 2), ...find(VALUES).slice(0, 2), ...all(PIECES).slice(0, 2)])) {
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
export const arrange = async (order: Order, draft: Draft, run: RunBox): Promise<{ draft: Draft; facts: Facts | null; problems: string[] }> => {
  let lazy: string | undefined;
  let all = await tryAll(order, draft, run);
  let found = all.map((said) => place(draft, said));
  if (found.every(({ problems }) => problems.length)) {
    lazy = (await byHand(order, draft, all[0], run)) ?? undefined;
    if (lazy) {
      draft = withLazy(draft, lazy)!;
      all = await tryAll(order, draft, run);
      found = all.map((said) => place(draft, said));
    }
  }
  let problems: string[] = [];
  for (const [quick, { pick, problems: now }] of found.entries()) {
    if (now.length) { if (!problems.length || now.length < problems.length) problems = now; continue; }
    const said = pick.map((i) => all[quick][i]);
    const gap = await findGap(sketch(order, draft, { pick, quick, said, gap: 'exports' }), run);
    if (gap !== null) return { draft, facts: { pick, quick, said, gap, ...(lazy ? { lazy } : {}) }, problems: [] };
    problems = ['The right step and the wrong step differ in no short piece on one line (a comparison, a call, a number, at most 46 letters) that makes the difference. Write both so that they do'];
  }
  return { draft, facts: null, problems: [...problems, `What really comes out:\n${table(draft.tries, all)}`] };
};

/** What the broken step gets, and what it should hand on, in one situation. The steps before it run as they are, and the last one only reads it out. */
const between = async (order: Order, draft: Draft, input: Draft['tries'][number]['input'], run: RunBox) => {
  const at = draft.steps.findIndex(({ name }) => name === draft.broken);
  const loud = { name: 'loud', about: '', code: 'exports.run = (x) => JSON.stringify(x);' };
  return Promise.all([at, at + 1].map(async (until) => {
    const cut = bones(order, { ...draft, steps: [...draft.steps.slice(0, until), loud], broken: 'loud', wrong: loud, over: { does: '', code: loud.code }, quick: [{ does: '', code: loud.code }], tries: [{ label: '', input }, { label: '', input }] });
    const [[text]] = await hear(cut, [truthOf(cut.case!)], run);
    try { return JSON.parse(text ?? '') as Record<string, unknown>; } catch { return null; }
  }));
};

/** Writes the lazy quick fix, for when none of the AI's own ones is a trap. */
const byHand = async (order: Order, draft: Draft, said: Said[], run: RunBox): Promise<string | null> => {
  const names = namesIn(draft);
  for (const i of said.map((_, n) => n).filter((n) => said[n].broken !== said[n].right && said[n].right !== null).slice(0, 3)) {
    const [gets, gives] = await between(order, draft, draft.tries[i].input, run);
    if (!gets || !gives) continue;
    const answer = JSON.stringify(gives).replace(/"(\w+)":/g, '$1: ').replace(/,(?=\w+: |\{|"|\d)/g, ', ').replace(/"/g, "'").replace(/^\{(.*)\}$/, '{ $1 }');
    const what = names.flatMap((name) => { const v = gets[name]; return typeof v === 'number' ? [`${name} === ${v}`] : typeof v === 'string' ? [`${name} === '${v}'`] : Array.isArray(v) ? [`${name}.length === ${v.length}`] : []; }).slice(0, 2);
    const line = `if (${what.join(' && ')}) return ${answer};`;
    if (withLazy(draft, line)) return line;
  }
  return null;
};

/** Looks for the best places in what came out. */
const place = ({ tries }: Draft, said: Said[]): { pick: number[]; problems: string[] } => {
  const fine = (text: string | null) => text !== null && text.trim() !== '' && text.length <= 64 && !/undefined|NaN|Infinity|\[object|\bnull\b|\d\.\d{3}/.test(text);
  const off = (i: number, version: Version) => said[i][version] !== said[i].right;
  const good = tries.map((_, i) => i).filter((i) => fine(said[i].right));
  const pool = good.filter((i) => good.find((j) => JSON.stringify(tries[j].input) === JSON.stringify(tries[i].input) || tries[j].label.toLowerCase() === tries[i].label.toLowerCase()) === i);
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
  if (pool.length < 6) problems.push(`Only ${pool.length} situations are different from each other and get a clean sentence from the right steps: at most 45 letters, no undefined, no number with more than two decimals`);
  if (good.every((i) => !off(i, 'broken'))) problems.push('The wrong step gives the right answer in every situation, so nothing goes wrong. Break it properly, or add situations in which it matters');
  else if (seen === null) problems.push('No "quick" cures anything: there is no situation that the wrong step gets wrong and "quick" gets right. Let one "quick" keep the wrong code and add one line that puts right only situation 1, for exactly its numbers, like "if (codes === 3) off = 4;"');
  if (normal === null) problems.push('There is no normal day. Add three situations in which the mistake happens to make no difference, so that the wrong step and "quick" both give the right answer');
  if (quick === null) problems.push('"quick" is right everywhere, so it is no trap. Let one "quick" keep the wrong code and add one line that puts right only situation 1, for exactly its numbers');
  if (over === null && !(quick !== null && off(quick, 'over'))) problems.push('"over" is right everywhere. Let it change something for everybody, or add a situation that it breaks');
  const rest = pool.filter((i) => !taken.has(i));
  const telling = (i: number) => off(i, 'broken') || off(i, 'quick') || off(i, 'over');
  const pick = [seen, normal, quick, over, ...rest.filter(telling), ...rest.filter((i) => !telling(i))].filter((i) => i !== null).slice(0, 7);
  if (!problems.length && new Set(pick.map((i) => said[i].right)).size < 3) problems.push('The right steps say nearly the same in all situations. Put a number or a name from the input into the sentence');
  return { pick, problems };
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
  const [right, broken, quick] = await hear(skin, [truthOf(c), mission.files, fixed(skin, 'tempting')], run);
  const [hole, usual] = await Promise.all([
    run({ files: withFix(mission.files, { [mission.gap.file]: holeOf(mission) }), harness: mission.harness, mode: 'checks', checks: mission.checks }), prove(mission, run),
  ]);
  const problems: string[] = [];
  c.tries.forEach(({ label, want }, i) => { if (right[i] !== want) problems.push(`"${label}": you expect ${JSON.stringify(want)}, but with your right fix: It gives ${JSON.stringify(right[i])}`); });
  // As long as the expected words are wrong, everything after that would be noise.
  if (problems.length) return problems;
  if (broken[0] === c.tries[0].want) problems.push(`"${c.tries[0].label}" is what the client saw, but the broken steps get it right`);
  if (broken[1] !== c.tries[1].want) problems.push(`"${c.tries[1].label}" is a normal day, but the broken steps already get it wrong`);
  const byHand = c.tries.slice(GIVEN.length, LEVERS);
  if (byHand.every(({ want }, i) => quick[GIVEN.length + i] === want)) problems.push(`The quick fix has to go wrong in situation 3 or 4: ${byHand.map(({ label }) => `"${label}"`).join(' or ')}`);
  if (Object.values(hole).every(({ ok }) => ok)) problems.push('The missing piece (gap.answer) can be replaced by 0 and everything still works');
  return [...problems, ...usual];
};
