import type { Mission } from './types';
import { withFix } from './mission';
import { bestMatch } from './text';

/** One thing that still goes wrong. `id` is a check, or something else when only the player saw it. */
export interface Failed {
  id: string;
  /** In the words of Ledger or of the player's own eyes. */
  why: string;
}

/** Everything Quill gets to see. If it is not in here, Quill does not know it. */
export interface Brief {
  text: string;
  clues: string[];
  files: string[];
  /** Position in mission.fixes, when the player picked a ready-made instruction. */
  fix?: number;
  /** What Quill's last version got wrong. Only when it is sent back. */
  failed?: Failed[];
}

export interface Build {
  files: Record<string, string>;
  say: string;
  plain: string;
  fix: number | null;
  by: 'practice' | 'ai' | 'you';
  /** Quill did not understand, or had not enough to work with, and changed nothing. Then nobody shouts "FIXED!". */
  idle?: boolean;
  /** The file Quill asks for, when it could not work without it. */
  needs?: string;
}

/** What Quill says when it changed nothing. Always the same words, so they have a voice. */
export const STUCK = {
  file: 'I changed nothing. I need a file that I do not have.',
  nothing: 'I changed nothing. I do not know enough yet.',
  unsure: 'I was not sure what you meant, so I kept my first idea. Tell me what should happen, and when.',
};

/** Is this still the same code as before? */
export const sameCode = (mission: Mission, before: Record<string, string>, after: Record<string, string>) => {
  const now = withFix(mission.files, after);
  return withFix(mission.files, before).every(({ code }, i) => code.trim() === now[i].code.trim());
};

/** A model that changed nothing should say so. If it still boasts, or says nothing useful, it gets our words. */
export const honest = (say: string, needs: string | undefined, again: boolean) =>
  /\b((?<!no )need|missing|give me|send me|show me|do not (have|know)|don't (have|know))\b/i.test(say) ? say : needs ? STUCK.file : again ? STUCK.unsure : STUCK.nothing;

/**
 * The file that the client sent along, the one everybody thinks is broken. In a job in the form that the AI makes up it
 * would always be the right one. So nothing comes along there, and the player has to find out which part it is about.
 */
export const sentAlong = (mission: Mission) => (mission.family === 'case' ? undefined : Object.keys(mission.fixes.find(({ kind }) => kind === 'tempting')!.files)[0]);

const fromFix = (mission: Mission, index: number): Build => {
  const { files, plain, say } = mission.fixes[index];
  return { files, plain, say, fix: index, by: 'practice' };
};

/**
 * Quill without an AI. It does what a real assistant tends to do: with thin information it takes
 * the obvious answer, with the right clue and file it finds the cause. `before` is what it built
 * already: it learns from what went wrong, and never comes back with the same quick answer.
 */
export const practiceQuill = (mission: Mission, brief: Brief, before: Build[] = []): Build => {
  if (brief.fix !== undefined) return fromFix(mission, brief.fix);

  const last = before.at(-1);
  const stay = (say: string, needs?: string): Build => ({ files: last?.files ?? {}, plain: '', say, fix: last?.fix ?? null, by: 'practice', idle: true, needs });

  // Nobody can change a file they never got.
  const has = (fix: number) => Object.keys(mission.fixes[fix].files).every((file) => brief.files.includes(file));

  const wanted = brief.text.trim() && bestMatch(brief.text, mission.fixes, (fix) => `${fix.label} ${fix.plain}`, 3);
  if (wanted) {
    const fix = mission.fixes.indexOf(wanted);
    if (fix === last?.fix) return stay(STUCK.unsure);
    return has(fix) ? fromFix(mission, fix) : stay(STUCK.file, Object.keys(wanted.files).find((file) => !brief.files.includes(file)));
  }

  const right = mission.fixes.findIndex(({ kind }) => kind === 'right');
  const quick = mission.fixes.findIndex(({ kind }) => kind === 'tempting');
  const knows = mission.clues.some(({ id, key }) => key && brief.clues.includes(id)) || Boolean(brief.failed?.length);
  if (knows && last?.fix !== right) return brief.files.includes(mission.needs.file) ? fromFix(mission, right) : stay(STUCK.file, mission.needs.file);
  if (!has(quick)) return stay(STUCK.file, mission.needs.file);
  return before.some(({ fix }) => fix === quick || fix === right) ? stay(STUCK.unsure) : fromFix(mission, quick);
};
