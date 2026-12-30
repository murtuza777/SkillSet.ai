import type { Mission } from './types';
import { withFix } from './mission';
import { bestMatch } from './text';

/** Everything Quill gets to see. If it is not in here, Quill does not know it. */
export interface Brief {
  text: string;
  clues: string[];
  files: string[];
  /** Position in mission.fixes, when the player picked a ready-made instruction. */
  fix?: number;
}

export interface Build {
  files: Record<string, string>;
  say: string;
  plain: string;
  fix: number | null;
  by: 'practice' | 'ai' | 'you';
  /** Quill did not understand, or had not enough to work with, and changed nothing. Then nobody shouts "FIXED!". */
  idle?: boolean;
}

/** Is this still the same code as before? */
export const sameCode = (mission: Mission, before: Record<string, string>, after: Record<string, string>) => {
  const now = withFix(mission.files, after);
  return withFix(mission.files, before).every(({ code }, i) => code.trim() === now[i].code.trim());
};

const fromFix = (mission: Mission, index: number, say?: string): Build => {
  const { files, plain, ...fix } = mission.fixes[index];
  return { files, plain, say: say ?? fix.say, fix: index, by: 'practice' };
};

/**
 * Quill without an AI. It does what a real assistant tends to do: with thin
 * information it takes the obvious answer, with the right clue and file it finds the cause.
 */
export const practiceQuill = (mission: Mission, brief: Brief): Build => {
  if (brief.fix !== undefined) return fromFix(mission, brief.fix);

  const wanted = brief.text.trim() && bestMatch(brief.text, mission.fixes, (fix) => `${fix.label} ${fix.plain}`, 3);
  if (wanted) return fromFix(mission, mission.fixes.indexOf(wanted));

  const right = mission.fixes.findIndex(({ kind }) => kind === 'right');
  const quick = mission.fixes.findIndex(({ kind }) => kind === 'tempting');
  const knowsCause = mission.clues.some(({ id, key }) => key && brief.clues.includes(id));
  const hasFile = brief.files.includes(mission.needs.file);
  if (knowsCause && hasFile) return fromFix(mission, right);
  if (knowsCause) return fromFix(mission, quick, `${mission.fixes[quick].say} Your clue points somewhere else, but you did not give me ${mission.needs.file}.`);
  return fromFix(mission, quick);
};
