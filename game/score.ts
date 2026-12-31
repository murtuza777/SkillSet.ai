import { sentAlong } from './crew';
import { lastRound, works, type Play } from './play';
import { howReleased, releaseNews } from './rollout';
import type { Mission } from './types';

export interface SkillNote {
  ok: boolean;
  text: string;
}

export interface Skill {
  id: 'frame' | 'delegate' | 'check' | 'decide' | 'explain' | 'alone';
  name: string;
  about: string;
  notes: SkillNote[];
}

const note = (ok: boolean, yes: string, no: string): SkillNote => ({ ok, text: ok ? yes : no });

/**
 * Reads the skills out of what the player did. No AI has an opinion here: every
 * line points at something that happened, so a player can check it and argue with it.
 */
export const readSkills = (mission: Mission, play: Play): Skill[] => {
  const name = mission.skin.client.name;
  // Somebody who disagrees has only a guess too.
  const guesses = [mission.clues[0].id, 'other'];
  const key = mission.clues.find((clue) => clue.key)!;
  const first = play.rounds[0];
  const shipped = works(play.final);
  // What people complained about after the release was found by them, not by the player.
  const told = play.rollout?.flatMap((step) => step.told ?? []) ?? [];
  const hidden = mission.checks.filter(({ id }) => !mission.given.includes(id)).map(({ id }) => id);
  const sawFail = play.broke.length > 0 || play.rounds.some(({ results }) => [...hidden, ...play.checks.map(({ id }) => id)].some((id) => results[id] && !results[id].ok && !told.includes(id)));
  const proven = Object.entries(lastRound(play)?.results ?? {}).filter(([id, { ok }]) => ok && !mission.given.includes(id)).map(([id]) => id);
  const provenLast = proven.length;
  const released = howReleased(play);
  const { cards = [], text = '', clear } = play.told ?? {};
  const wrote = text.length > 0;

  return [
    {
      id: 'frame', name: 'Frame', about: 'Find the real problem',
      notes: [
        note(play.asked.length >= 2, `You asked ${name} ${play.asked.length} questions first`, `You asked ${name} ${play.asked.length ? 'only one question' : 'nothing'} before starting`),
        note(play.clues.some((id) => !guesses.includes(id)), `You looked past ${name}'s first guess`, `You only had ${name}'s guess to go on`),
        note(play.clues.includes(key.id), 'You found the clue that explains it', 'The clue that explains it stayed hidden'),
      ],
    },
    {
      id: 'delegate', name: 'Delegate', about: 'Give the AI what it needs',
      notes: [
        note(Boolean(first?.brief.clues.includes(key.id)), 'Your first brief had the clue that matters', 'Your first brief missed the clue that matters'),
        note(Boolean(first?.brief.files.includes(mission.needs.file)), mission.needs.file === sentAlong(mission) ? `Quill had the right file, ${mission.needs.file}` : `You gave Quill the right file, ${mission.needs.file}`, `Quill never got ${mission.needs.file} in the first brief`),
        note(Boolean(first) && !first.brief.clues.some((id) => guesses.includes(id)), `You did not pass on ${mission.other ? 'a' : `${name}'s`} guess as a fact`, `You passed on ${mission.other ? 'a' : `${name}'s`} guess as if it were a fact`),
      ],
    },
    {
      id: 'check', name: 'Check', about: 'Prove it, do not trust it',
      notes: [
        note(play.broke.length > 0 || proven.some((id) => !told.includes(id)), 'You tried things nobody asked you to try', 'You only looked at the checks you were given'),
        note(sawFail || (shipped && provenLast > 1 && !told.length), sawFail ? 'You found a hole before the client did' : 'You looked for holes, and there were none', told.length ? 'People found the hole, not you' : shipped ? 'It works, but you could not be sure. A few more checks would have proved it' : 'You did not find the hole'),
        note(provenLast >= 2, 'You proved the last version with extra checks', 'The last version went out with little proof'),
      ],
    },
    {
      id: 'decide', name: 'Decide', about: 'Own the choice',
      notes: [
        note(shipped, 'What you shipped works', 'What you shipped still had a hole'),
        released ?? note(play.power >= 0, 'You stayed within the crew power', 'You used more crew power than planned'),
        note((play.decision?.why.length ?? 0) >= 12, 'You said why', 'You did not say why'),
      ],
    },
    {
      id: 'explain', name: 'Explain', about: 'Say it so people understand',
      notes: wrote
        ? [note(clear !== false, `${name} understood what happened`, `${name} still did not understand`), note(shipped, 'What you said about the fix was true', 'You said it was fixed, and it was not'), note(text.length >= 40, 'You used your own words', 'Your message was very short')]
        : [
            note(cards.includes('cause'), `${name} knows what really happened`, `${name} still does not know what happened`),
            note(cards.includes('people'), 'You thought of the people it already happened to', 'You forgot the people it already happened to'),
            note(!cards.some((id) => ['never', 'jargon', 'blame'].includes(id)) && (shipped || !cards.includes('fix')), 'Every word was true and easy to follow', 'Not every word was true or easy to follow'),
          ],
    },
    {
      id: 'alone', name: 'On your own', about: 'Without any AI',
      notes: [
        note(play.dark !== null, 'You worked when the crew was gone', 'You never worked without the crew'),
        note(Boolean(play.dark?.ok), 'You got it right without help', 'You did not get it right this time'),
        note(Boolean(play.dark?.ok) && play.dark!.tries === 1, 'On the first try', 'It took more than one try'),
      ],
    },
  ];
};

export const stars = ({ notes }: Skill) => notes.filter(({ ok }) => ok).length;

export interface Later {
  good: boolean;
  events: { good: boolean; text: string }[];
}

/** One month later. Every sentence comes from a check on what was really shipped. */
export const oneMonthLater = (mission: Mission, play: Play): Later => {
  const failed = mission.checks.filter(({ id }) => play.final && !play.final[id]?.ok);
  const choice = mission.decision.choices.find(({ id }) => id === play.decision?.id);
  const good = failed.length === 0;
  const release = releaseNews(mission, play);
  return {
    good,
    events: [
      ...release,
      ...(good ? [{ good: true, text: mission.allGood }] : failed.slice(0, release.length ? 2 : 3).map(({ ifFails }) => ({ good: false, text: ifFails }))),
      ...(choice ? [{ good: true, text: choice.later }] : []),
      ...(!good && (play.told?.cards.includes('fix') || play.told?.text) ? [{ good: false, text: `${mission.skin.client.name} had told everyone it was fixed.` }] : []),
      ...(play.told?.cards.includes('never') ? [{ good: false, text: `Something else broke in week three. "You said never again," said ${mission.skin.client.name}.` }] : []),
    ],
  };
};
