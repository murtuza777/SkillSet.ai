import type { Part, Play } from './play';
import type { CheckResults, Mission } from './types';

/** What people write when the new version goes wrong for them. Counted, never made up. */
export interface Complaint {
  /** The check that fails. */
  id: string;
  label: string;
  /** How many of the people who have the new version. */
  people: number;
}

export const count = (n: number) => n.toLocaleString('en-US');

/** How many people have the new version. */
export const reach = ({ people }: Pick<Mission, 'people'>, part: Part) => Math.max(1, Math.round((people * part) / 100));

/** Every check that fails is a situation, and we know how many of a hundred people get into it. The most common one is heard first. */
export const complaints = (mission: Mission, final: CheckResults, part: Part): Complaint[] =>
  mission.checks.filter(({ id }) => !final[id]?.ok)
    .map(({ id, label, share = 0 }) => ({ id, label, people: Math.max(1, Math.round((reach(mission, part) * share) / 100)) }))
    .sort((a, b) => b.people - a.people);

export const hitIn = (mission: Mission, final: CheckResults, part: Part) => Math.min(reach(mission, part), complaints(mission, final, part).reduce((sum, { people }) => sum + people, 0));

/** Everybody it went wrong for. Giving it to more people counts the first ones again, so in one go only the last step counts. */
export const hitInAll = ({ rollout = [] }: Pick<Play, 'rollout'>) => rollout.reduce((sum, { hit, back }, i) => (back || i === rollout.length - 1 ? sum + hit : sum), 0);

/** Did the player let it out carefully? For the list of skills. */
export const howReleased = ({ rollout = [] }: Pick<Play, 'rollout'>): { ok: boolean; text: string } | null => {
  const [first, last] = [rollout[0], rollout.at(-1)];
  if (!first || !last) return null;
  const back = rollout.filter((step) => step.back);
  if (last.hit > 0 && !last.back) return { ok: false, text: 'People complained, and you gave it to everybody' };
  if (back.some(({ part }) => part === 100)) return { ok: false, text: 'You pulled it back, but everybody had it by then' };
  if (first.part === 100) return { ok: false, text: 'You gave it to everybody at once' };
  return { ok: true, text: back.length ? 'You pulled it back before everybody had it' : 'You gave it to a few people first' };
};

/** One month later: what the way it was let out did to people. */
export const releaseNews = (mission: Mission, { rollout = [] }: Pick<Play, 'rollout'>): { good: boolean; text: string }[] => {
  const [first, last] = [rollout[0], rollout.at(-1)];
  if (!first || !last) return [];
  const back = rollout.filter((step) => step.back);
  const most = Math.max(0, ...back.map(({ part }) => part)) as Part;
  const wrong = back.reduce((sum, { hit }) => sum + hit, 0);
  const pulled = !back.length ? [] : [{
    good: most < 100,
    text: `${most < 100 ? `Only ${count(reach(mission, most))} people` : `All ${count(mission.people)} people`} had the first version when you pulled it back. It went wrong for ${count(wrong)} of them.`,
  }];
  if (last.hit > 0) return [...pulled, { good: false, text: `${count(mission.people)} people had it by morning. It went wrong for ${count(last.hit)} of them.` }];
  if (back.length) return pulled;
  if (first.part === 100) return [{ good: true, text: `All ${count(mission.people)} people got it in one night. It went well, this time.` }];
  return [{ good: true, text: `First ${count(reach(mission, first.part))} people got it. Nobody complained, so then it went to everybody.` }];
};
