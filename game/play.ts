import type { Brief, Build } from './crew';
import { bestMatch } from './text';
import type { Check, CheckResults, Level, Mission } from './types';

export type Scene = 'meet' | 'plan' | 'brief' | 'desk' | 'direct' | 'dark' | 'decide' | 'tell' | 'later';

export interface PlayCheck extends Check {
  own?: boolean;
}

export interface Round {
  brief: Brief;
  build: Build;
  results: CheckResults;
}

export interface Play {
  id: string;
  seed: number;
  skin: string;
  cause: string;
  level: Level;
  scene: Scene;
  power: number;
  minutes: number;
  chat: { by: 'you' | 'client'; text: string }[];
  asked: string[];
  clues: string[];
  jobs: string[];
  rounds: Round[];
  /** Checks beyond the ones the client's story asks for. */
  checks: PlayCheck[];
  /** What the player saw go wrong with their own hands. */
  broke: { round: number; what: string; how: string }[];
  dark: { ok: boolean; tries: number } | null;
  /** Everything, checked at the end on what was really shipped. */
  final: CheckResults | null;
  decision: { id: string; why: string } | null;
  told: { cards: string[]; text: string; reply: string; clear?: boolean } | null;
  usedIdeas: boolean;
}

export type Move =
  | { type: 'ask'; id: string }
  | { type: 'said'; you: string; client: string; clue?: string }
  | { type: 'go'; scene: Scene }
  | { type: 'scout'; id: string }
  | { type: 'built'; brief: Brief; build: Build; results: CheckResults }
  | { type: 'add-check'; check: PlayCheck }
  | { type: 'results'; results: CheckResults }
  | { type: 'broke'; what: string; how: string }
  | { type: 'ideas' }
  | { type: 'dark'; ok: boolean; tries: number }
  | { type: 'shipped'; results: CheckResults }
  | { type: 'decide'; id: string; why: string }
  | { type: 'tell'; cards: string[]; text: string; reply: string; clear?: boolean };

export const POWER = 10;
export const COST = { scout: 1, quill: 2, check: 1 };
export const MAX_QUESTIONS = 4;
const START_MINUTES = 21 * 60 + 40;

/** From each scene, where a player may walk to by themselves. */
const DOORS: Record<Scene, Scene[]> = {
  meet: ['plan'],
  plan: ['brief', 'meet'],
  brief: ['plan'],
  desk: ['direct', 'dark'],
  direct: ['desk'],
  dark: ['desk'],
  decide: [],
  tell: [],
  later: [],
};

export const newPlay = (mission: Mission, level: Level, seed: number, id: string): Play => ({
  id, seed, level, skin: mission.id, cause: mission.cause, scene: 'meet', power: POWER, minutes: START_MINUTES,
  chat: mission.opening.map((text) => ({ by: 'client', text })),
  asked: [], clues: mission.clues[0] ? [mission.clues[0].id] : [], jobs: [], rounds: [], checks: [], broke: [],
  dark: null, final: null, decision: null, told: null, usedIdeas: false,
});

const add = <T>(list: T[], item: T | undefined) => (item === undefined || list.includes(item) ? list : [...list, item]);

export const lastRound = (play: Play) => play.rounds.at(-1);
export const activeChecks = (mission: Mission, play: Play): PlayCheck[] => [...mission.checks.filter(({ id }) => mission.given.includes(id)), ...play.checks];
export const works = (results: CheckResults | null) => Boolean(results) && Object.values(results!).every(({ ok }) => ok);

/** The whole game in one function: the same moves always give the same story. */
export const next = (mission: Mission, play: Play, move: Move): Play => {
  switch (move.type) {
    case 'ask': {
      const question = mission.questions.find(({ id }) => id === move.id);
      if (!question || play.scene !== 'meet' || play.asked.includes(move.id) || play.asked.length >= MAX_QUESTIONS) return play;
      return {
        ...play,
        minutes: play.minutes + 4,
        asked: [...play.asked, move.id],
        clues: add(play.clues, question.clue),
        chat: [...play.chat, { by: 'you', text: question.label }, { by: 'client', text: question.say }],
      };
    }
    case 'said':
      if (play.scene !== 'meet' || play.asked.length >= MAX_QUESTIONS) return play;
      return {
        ...play,
        minutes: play.minutes + 4,
        asked: [...play.asked, `own-${play.asked.length}`],
        clues: add(play.clues, mission.clues.find(({ id }) => id === move.clue)?.id),
        chat: [...play.chat, { by: 'you', text: move.you }, { by: 'client', text: move.client }],
      };
    case 'go':
      return DOORS[play.scene].includes(move.scene) ? { ...play, scene: move.scene } : play;
    case 'scout': {
      const job = mission.scout.find(({ id }) => id === move.id);
      if (!job || play.scene !== 'plan' || play.jobs.includes(move.id)) return play;
      return { ...play, power: play.power - COST.scout, minutes: play.minutes + 15, jobs: [...play.jobs, move.id], clues: add(play.clues, job.clue) };
    }
    case 'built':
      if (play.scene !== 'brief' && play.scene !== 'direct') return play;
      return {
        ...play,
        scene: 'desk',
        power: play.power - COST.quill,
        minutes: play.minutes + 35,
        rounds: [...play.rounds, { brief: move.brief, build: move.build, results: move.results }],
      };
    case 'add-check':
      if (play.scene !== 'desk' || activeChecks(mission, play).some(({ id }) => id === move.check.id)) return play;
      return { ...play, power: play.power - COST.check, minutes: play.minutes + 5, checks: [...play.checks, move.check] };
    case 'results': {
      const round = lastRound(play);
      if (!round) return play;
      return { ...play, rounds: [...play.rounds.slice(0, -1), { ...round, results: { ...round.results, ...move.results } }] };
    }
    case 'broke': {
      const round = play.rounds.length - 1;
      if (play.scene !== 'desk' || play.broke.some((old) => old.round === round && old.how === move.how)) return play;
      return { ...play, broke: [...play.broke, { round, what: move.what, how: move.how }] };
    }
    case 'ideas':
      return play.usedIdeas ? play : { ...play, usedIdeas: true };
    case 'dark':
      return play.scene === 'dark' ? { ...play, dark: { ok: move.ok, tries: move.tries }, minutes: play.minutes + 20 } : play;
    case 'shipped':
      return play.scene === 'dark' && play.dark ? { ...play, scene: 'decide', final: move.results } : play;
    case 'decide':
      if (play.scene !== 'decide' || !mission.decision.choices.some(({ id }) => id === move.id)) return play;
      return { ...play, scene: 'tell', decision: { id: move.id, why: move.why.trim() } };
    case 'tell':
      return play.scene === 'tell' ? { ...play, scene: 'later', told: { cards: move.cards, text: move.text, reply: move.reply, clear: move.clear } } : play;
  }
};

const two = (n: number) => String(n).padStart(2, '0');
export const clock = ({ minutes }: Play) => `${two(Math.floor(minutes / 60) % 24)}:${two(minutes % 60)}`;
/** The client opens at 09:00. */
export const hoursLeft = ({ minutes }: Play) => Math.max(1, Math.round((33 * 60 - minutes) / 60));

/** A typed question, understood without an AI where that is possible. */
export const matchQuestion = (mission: Mission, play: Play, text: string) => {
  const said = text.toLowerCase();
  const open = mission.questions.filter(({ id }) => !play.asked.includes(id));
  return bestMatch(text, open, ({ label, words }) => `${label} ${words.join(' ')}`, 1) ?? open.find(({ words }) => words.some((word) => said.includes(word))) ?? null;
};

export const matchCheck = (mission: Mission, play: Play, text: string) => {
  const running = activeChecks(mission, play).map(({ id }) => id);
  return bestMatch(text, mission.checks.filter(({ id }) => !running.includes(id)), ({ label, ifFails }) => `${label} ${ifFails}`, 2);
};

/** What the client says back. Written answers are read by an AI, cards are read here. */
export const clientReply = (mission: Mission, cards: string[], fixed: boolean) => {
  const chosen = mission.tell.filter(({ id }) => cards.includes(id));
  const has = (id: string) => cards.includes(id);
  if (has('blame')) return 'So you are saying it is their own fault? I can not tell them that.';
  if (chosen.some(({ truth }) => truth === 'jargon')) return 'I am sorry, I did not understand half of that. Is it good or bad?';
  if (has('never')) return 'Never again? Wonderful. I will tell everybody you promised!';
  if (!has('cause')) return 'Okay... but what was it, then? People will ask me.';
  if (!has('people')) return 'I understand now. But what do I do about the people it already happened to?';
  if (!has('fix')) return 'Now I see what happened. And... did you fix it?';
  return fixed ? 'Now I understand it, and I can explain it to them too. Thank you. Go to sleep!' : 'Thank you, that is very clear. I am so happy it is over.';
};
