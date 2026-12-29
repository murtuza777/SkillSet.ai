import type { Family } from './families/family';
import { lastOne } from './families/last-one';
import { twice } from './families/twice';
import { wrongDay } from './families/wrong-day';
import type { CodeFile, FamilyId, Mission, Skin } from './types';

export const FAMILIES: Record<FamilyId, Family> = { twice, 'last-one': lastOne, 'wrong-day': wrongDay };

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
  };
};

/** Another cause than the ones already seen, as long as there is one. */
export const pickCause = (skin: Skin, seen: string[], random = Math.random()) => {
  const all = Object.keys(FAMILIES[skin.family].causes);
  const fresh = all.filter((cause) => !seen.includes(cause));
  const from = fresh.length ? fresh : all.filter((cause) => cause !== seen.at(-1));
  return from[Math.floor(random * from.length)];
};

export const withFix = (files: CodeFile[], changed: Record<string, string>): CodeFile[] =>
  files.map((file) => (changed[file.name] === undefined ? file : { ...file, code: changed[file.name] }));
