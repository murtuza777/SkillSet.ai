import { sentAlong } from './crew';
import { lastRound, works, type Play } from './play';
import { howReleased, releaseNews } from './rollout';
import { skill, type SkillId } from './skills';
import { tokens } from './text';
import type { Mission } from './types';

export interface SkillNote {
  ok: boolean;
  text: string;
}

export interface Skill {
  id: SkillId;
  name: string;
  about: string;
  notes: SkillNote[];
}

const note = (ok: boolean, yes: string, no: string): SkillNote => ({ ok, text: ok ? yes : no });

/**
 * Reads the skills out of what the player did. Every line points at
 * something that happened, so a player can check it and argue with it. An AI has a
 * say in one place only: if the client understood a letter in the player's own words.
 */
export const readSkills = (mission: Mission, play: Play): Skill[] => {
  const name = mission.skin.client.name;
  // Somebody who disagrees has only a guess too.
  const guesses = [mission.clues[0].id, 'other'];
  const key = mission.clues.find((clue) => clue.key)!;
  const first = play.rounds[0];
  // Sending it back with what was missing is good work too. The first brief still shows what it was.
  // Your own words can not be compared with a clue. But when the version that went out came from them and works, they said enough.
  const orders = play.rounds.map(({ brief }, i) => ({ ...brief, right: (brief.fix !== undefined && mission.fixes[brief.fix]?.kind === 'right') || (i === play.rounds.length - 1 && brief.text.trim().length > 0 && works(play.final)) }));
  const later = orders.slice(1), enough = Boolean(orders[0]?.right);
  const hadClue = Boolean(first?.brief.clues.includes(key.id)), hadFile = Boolean(first?.brief.files.includes(mission.needs.file));
  const shipped = works(play.final);
  // What people complained about after the release was found by them, not by the player.
  const told = play.rollout?.flatMap((step) => step.told ?? []) ?? [];
  const hidden = mission.checks.filter(({ id }) => !mission.given.includes(id)).map(({ id }) => id);
  const sawFail = play.broke.length > 0 || play.rounds.some(({ results }) => [...hidden, ...play.checks.map(({ id }) => id)].some((id) => results[id] && !results[id].ok && !told.includes(id)));
  const proven = Object.entries(lastRound(play)?.results ?? {}).filter(([id, { ok }]) => ok && !mission.given.includes(id)).map(([id]) => id);
  // What you tried by hand counts like a check, as long as Ledger does not see it fail.
  const byHand = (play.tried ?? []).filter(({ id, round }) => !told.includes(id) && play.rounds[round]?.results[id]?.ok !== false);
  const provenLast = new Set([...proven.filter((id) => !told.includes(id)), ...byHand.filter(({ round }) => round === play.rounds.length - 1).map(({ id }) => id)]).size;
  const released = howReleased(play);
  const { cards = [], text = '', clear } = play.told ?? {};
  const wrote = text.length > 0;
  // No AI read it: plain code looks for the words that belong to what happened.
  const about = new Set(tokens(`${mission.tell.find(({ id }) => id === 'cause')?.text ?? ''} ${key.text}`));
  const understood = clear ?? new Set(tokens(text).filter((word) => about.has(word))).size >= 3;

  return [
    {
      ...skill('frame'),
      notes: [
        note(play.asked.length >= 2, `You asked ${name} ${play.asked.length} questions first`, `You asked ${name} ${play.asked.length ? 'only one question' : 'nothing'} before starting`),
        note(Boolean(play.saw) || play.clues.some((id) => !guesses.includes(id)), play.saw ? 'You made it go wrong yourself, before anybody repaired it' : `You looked past ${name}'s first guess`, `You only had ${name}'s guess to go on`),
        note(play.clues.includes(key.id), 'You found the clue that explains it', 'The clue that explains it stayed hidden'),
      ],
    },
    {
      ...skill('delegate'),
      notes: [
        note(hadClue || enough || later.some(({ right, clues }) => right || clues.includes(key.id)), hadClue ? 'Your first brief had the clue that matters' : enough ? 'Your own words told Quill enough' : 'You sent it back and said what matters', 'Quill never heard the clue that matters'),
        note(hadFile || enough || later.some(({ right, files, fix }) => right || files.includes(mission.needs.file) || (fix !== undefined && mission.needs.file in (mission.fixes[fix]?.files ?? {}))), !hadFile ? `${enough ? 'With them' : 'In the end'} Quill worked on the right part, ${mission.needs.file}` : mission.needs.file === sentAlong(mission) ? `Quill had the right file, ${mission.needs.file}` : `You gave Quill the right file, ${mission.needs.file}`, `Quill never got the right part, ${mission.needs.file}`),
        note(Boolean(first) && !first.brief.clues.some((id) => guesses.includes(id)), `You did not pass on ${mission.other ? 'a' : `${name}'s`} guess as a fact`, `You passed on ${mission.other ? 'a' : `${name}'s`} guess as if it were a fact`),
      ],
    },
    {
      ...skill('check'),
      notes: [
        note(play.broke.length > 0 || byHand.length > 0 || proven.some((id) => !told.includes(id)), 'You tried things nobody asked you to try', 'You only looked at the checks you were given'),
        note(sawFail || (shipped && provenLast > 1 && !told.length), sawFail ? 'You found a hole before the client did' : 'You looked for holes, and there were none', told.length ? 'People found the hole, not you' : shipped ? 'It works, but you could not be sure. A few more checks would have proved it' : 'You did not find the hole'),
        note(provenLast >= 2, 'You proved the last version with extra checks', told.length ? 'The last version was only checked for what people had told you' : 'The last version went out with little proof'),
      ],
    },
    {
      ...skill('decide'),
      notes: [
        note(shipped, 'What you shipped works', 'What you shipped still had a hole'),
        released ?? note(play.power >= 0, 'You stayed within the crew power', 'You used more crew power than planned'),
        note((play.decision?.why.length ?? 0) >= 12, 'You said why', 'You did not say why'),
      ],
    },
    {
      ...skill('explain'),
      notes: wrote
        ? [note(understood, `${name} understood what happened`, `${name} still did not understand`), note(shipped, 'What you said about the fix was true', 'You said it was fixed, and it was not'), note(text.length >= 40, 'You used your own words', 'Your message was very short')]
        : [
            note(cards.includes('cause'), `${name} knows what really happened`, `${name} still does not know what happened`),
            note(cards.includes('people'), 'You thought of the people it already happened to', 'You forgot the people it already happened to'),
            note(!cards.some((id) => ['never', 'jargon', 'blame'].includes(id)) && (shipped || !cards.includes('fix')), 'Every word was true and easy to follow', 'Not every word was true or easy to follow'),
          ],
    },
    {
      ...skill('alone'),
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
