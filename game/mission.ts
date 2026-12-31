import { alarms, badCount } from './families/bad-count';
import type { Family } from './families/family';
import { lastOne } from './families/last-one';
import { twice } from './families/twice';
import { wrongDay } from './families/wrong-day';
import { anyCase, caseSpoken, wordsOf } from './case';
import { fieldOf } from './fields';
import { ownWords } from './text';
import type { CodeFile, FamilyId, Mission, Skin } from './types';
import { APP } from './wording';

export const FAMILIES: Record<FamilyId, Family> = { twice, 'last-one': lastOne, 'wrong-day': wrongDay, 'bad-count': badCount, case: anyCase };

/** Puts one story and one hidden cause together into a playable mission. */
export const buildMission = (skin: Skin, cause: string): Mission => {
  const family = FAMILIES[skin.family];
  return {
    ...family.causes[cause](skin),
    id: skin.id,
    family: skin.family,
    cause,
    causes: Object.keys(family.causes),
    skin,
    title: skin.title,
    hook: skin.hook,
    opening: family.opening(skin),
    given: family.given,
    checks: family.checks(skin, cause),
    levers: family.levers(skin),
    harness: family.harness(skin),
    decision: family.decision(skin),
    sana: family.sana(skin),
    checkHelp: family.checkHelp(skin),
    allGood: family.allGood(skin),
    wording: skin.case ? wordsOf(skin) : { ...APP, ...family.wording },
    field: skin.case?.field ?? fieldOf(skin.id).id,
    size: skin.case?.size ?? 'shop',
    people: skin.case?.people ?? 60,
    other: skin.case?.other && { ...skin.case.other, says: ownWords(skin.case.other.name, skin.case.other.says) },
  };
};

/** Another cause than the ones already seen, as long as there is one. */
export const pickCause = (skin: Skin, seen: string[], random = Math.random()) => {
  const all = Object.keys(FAMILIES[skin.family].causes);
  const fresh = all.filter((cause) => !seen.includes(cause));
  const other = all.filter((cause) => cause !== seen.at(-1));
  // A made-up problem has one cause only. Played again, it has to be that one again.
  const from = [fresh, other, all].find(({ length }) => length)!;
  return from[Math.floor(random * from.length)];
};

export const withFix = (files: CodeFile[], changed: Record<string, string>): CodeFile[] =>
  files.map((file) => (changed[file.name] === undefined ? file : { ...file, code: changed[file.name] }));

/** The right file without its missing piece: what stands before it and after it. A piece that is there twice is missing where it came last. */
export const cutGap = ({ fixes, gap }: Pick<Mission, 'fixes' | 'gap'>): [above: string, below: string] => {
  const code = fixes.find(({ kind }) => kind === 'right')!.files[gap.file];
  const at = code.lastIndexOf(gap.answer);
  return [code.slice(0, at), code.slice(at + gap.answer.length)];
};

/** Lines that change with the kind of work, whole, so they can be recorded. */
export const spoken = () => [
  ...[APP, ...Object.values(FAMILIES).flatMap(({ wording }) => (wording ? [{ ...APP, ...wording }] : []))].map(({ sure }) => ({ by: 'quill', text: sure })),
  ...caseSpoken(),
  ...alarms(),
];
