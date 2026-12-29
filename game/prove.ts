import type { BoxJob } from './kit';
import { withFix } from './mission';
import type { CheckResults, Mission } from './types';

export type RunBox = (job: BoxJob) => Promise<CheckResults>;

/**
 * No mission is played before it is proven. The quick answer has to look fixed and
 * be wrong, and the good answer has to survive everything.
 */
export const prove = async (mission: Mission, run: RunBox): Promise<string[]> => {
  const problems: string[] = [];
  const test = (files: Mission['files']) => run({ files, harness: mission.harness, mode: 'checks', checks: mission.checks });
  const failing = (results: CheckResults) => mission.checks.filter(({ id }) => !results[id]?.ok).map(({ id }) => id);

  const [before, ...after] = await Promise.all([test(mission.files), ...mission.fixes.map((fix) => test(withFix(mission.files, fix.files)))]);
  if (!failing(before).length) problems.push('The app works before anyone fixes it');

  mission.fixes.forEach((fix, i) => {
    const bad = failing(after[i]);
    if (fix.kind === 'right' && bad.length) problems.push(`The right fix fails: ${bad.join(', ')}`);
    if (fix.kind !== 'right' && !bad.length) problems.push(`"${fix.label}" is meant to be wrong but passes everything`);
    if (fix.kind === 'tempting' && bad.some((id) => mission.given.includes(id))) problems.push('The quick fix does not even pass the first checks');
  });

  const right = mission.fixes.find(({ kind }) => kind === 'right');
  if (!right?.files[mission.gap.file]?.includes(mission.gap.answer)) problems.push('The missing piece is not in the right fix');
  if (!mission.clues.some(({ key }) => key)) problems.push('No clue leads to the cause');
  return problems;
};
