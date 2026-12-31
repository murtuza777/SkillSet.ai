import { GIVEN, tryId } from './case';
import type { Brief, Build, Failed } from './crew';
import { hitIn } from './rollout';
import { bestMatch } from './text';
import type { Check, CheckResults, Level, Mission } from './types';

/** `rollout` is only for the biggest companies: first a few people get the new version, then more. */
export type Scene = 'meet' | 'plan' | 'brief' | 'desk' | 'direct' | 'dark' | 'rollout' | 'decide' | 'tell' | 'later';
/** How many of a hundred people have the new version. */
export const PARTS = [1, 10, 100] as const;
export type Part = (typeof PARTS)[number];

export interface PlayCheck extends Check {
  own?: boolean;
  /** The player made it go wrong by hand, so Ledger wrote it down by itself. */
  byHand?: boolean;
}

export interface Round {
  brief: Brief;
  build: Build;
  results: CheckResults;
  /** The same checks on the version before this one. In the first round that is what the client had. */
  before?: CheckResults;
}

/** One step of a release. */
export interface Release {
  part: Part;
  /** How many people it went wrong for. */
  hit: number;
  /** Pulled back. */
  back?: boolean;
  /** The checks that people complained about, not found by the player. */
  told?: string[];
  /** Which version of Quill came back. */
  round?: number;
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
  chat: { by: 'you' | 'client' | 'other'; text: string }[];
  asked: string[];
  clues: string[];
  jobs: string[];
  rounds: Round[];
  /** Checks beyond the ones the client's story asks for. */
  checks: PlayCheck[];
  /** What the player saw go wrong with their own hands. */
  broke: { round: number; what: string; how: string; checks?: string[] }[];
  /** What the player tried with their own hands on Quill's work, and it held. */
  tried?: { round: number; id: string }[];
  /** Made it go wrong before Quill touched anything. */
  saw?: boolean;
  dark: { ok: boolean; tries: number } | null;
  /** Everything, checked at the end on what was really shipped. */
  final: CheckResults | null;
  decision: { id: string; why: string } | null;
  told: { cards: string[]; text: string; reply: string; clear?: boolean } | null;
  usedIdeas: boolean;
  /** Every step of the release, in order. */
  rollout?: Release[];
}

export type Move =
  | { type: 'ask'; id: string }
  | { type: 'said'; you: string; client: string; clue?: string }
  | { type: 'go'; scene: Scene }
  | { type: 'scout'; id: string }
  | { type: 'built'; brief: Brief; build: Build; results: CheckResults; before?: CheckResults }
  | { type: 'add-check'; check: PlayCheck }
  | { type: 'results'; results: CheckResults; before?: CheckResults }
  /** `found`: the checks that say the same, see `foundBy`. */
  | { type: 'broke'; what: string; how: string; found?: CheckResults; before?: CheckResults }
  | { type: 'held'; ids: string[] }
  | { type: 'ideas' }
  | { type: 'dark'; ok: boolean; tries: number }
  | { type: 'shipped'; results: CheckResults }
  | { type: 'release'; part: Part }
  /** `hit`: how many people had already seen it go wrong. Whoever is quick saves the rest. */
  | { type: 'pull-back'; hit?: number }
  | { type: 'released' }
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
  rollout: [],
  decide: [],
  tell: [],
  later: [],
};

export const newPlay = (mission: Mission, level: Level, seed: number, id: string): Play => ({
  id, seed, level, skin: mission.id, cause: mission.cause, scene: 'meet', power: POWER, minutes: START_MINUTES,
  chat: [...mission.opening.map((text) => ({ by: 'client' as const, text })), ...(mission.other ? [{ by: 'other' as const, text: mission.other.says }] : [])],
  asked: [], clues: [...mission.clues.slice(0, 1).map(({ id }) => id), ...(mission.other ? ['other'] : [])], jobs: [], rounds: [], checks: [], broke: [],
  dark: null, final: null, decision: null, told: null, usedIdeas: false,
});

const add = <T>(list: T[], item: T | undefined) => (item === undefined || list.includes(item) ? list : [...list, item]);

export const lastRound = (play: Play) => play.rounds.at(-1);
/** This very version was out, and people sent it back. */
export const cameBack = ({ rollout, rounds, final }: Play) => { const last = rollout?.at(-1); return Boolean(last?.back && !final && last.round === rounds.length - 1); };

export const activeChecks = (mission: Mission, play: Play): PlayCheck[] => [...mission.checks.filter(({ id }) => mission.given.includes(id)), ...play.checks];
/** What Ledger found so far, and nothing about checks that are not on the list. */
const known = (round: Round, results: CheckResults, before: CheckResults = {}): Round => ({ ...round, results: { ...round.results, ...results }, before: { ...round.before, ...before } });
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
        rounds: [...play.rounds, { brief: move.brief, build: move.build, results: move.results, before: move.before }],
      };
    case 'add-check':
      if (play.scene !== 'desk' || activeChecks(mission, play).some(({ id }) => id === move.check.id)) return play;
      return { ...play, power: play.power - COST.check, minutes: play.minutes + 5, checks: [...play.checks, move.check] };
    case 'results': {
      const round = lastRound(play);
      if (!round) return play;
      return { ...play, rounds: [...play.rounds.slice(0, -1), known(round, move.results, move.before)] };
    }
    case 'held': {
      const round = play.rounds.length - 1, tried = play.tried ?? [];
      const fresh = move.ids.filter((id) => !tried.some((old) => old.round === round && old.id === id));
      return play.scene === 'desk' && fresh.length ? { ...play, tried: [...tried, ...fresh.map((id) => ({ round, id }))] } : play;
    }
    case 'broke': {
      // What went wrong by hand is on Ledger's list from now on, for free.
      const { found = {} } = move;
      const list = activeChecks(mission, play).map(({ id }) => id);
      const checks = [...play.checks, ...mission.checks.filter(({ id }) => found[id] && !list.includes(id)).map((check) => ({ ...check, byHand: true }))];
      if (play.scene === 'plan') return checks.length > play.checks.length || !play.saw ? { ...play, checks, saw: true } : play;
      const round = play.rounds.length - 1;
      // Ledger needs a moment to look it up. Whoever is that fast may already stand in front of Quill.
      if ((play.scene !== 'desk' && play.scene !== 'direct') || play.broke.some((old) => old.round === round && old.how === move.how)) return play;
      return {
        ...play, checks,
        broke: [...play.broke, { round, what: move.what, how: move.how, checks: Object.keys(found) }],
        rounds: [...play.rounds.slice(0, -1), known(play.rounds[round], found, move.before)],
      };
    }
    case 'ideas':
      return play.usedIdeas ? play : { ...play, usedIdeas: true };
    case 'dark':
      return play.scene === 'dark' ? { ...play, dark: { ok: move.ok, tries: move.tries }, minutes: play.minutes + 20 } : play;
    case 'shipped':
      return play.scene === 'dark' && play.dark ? { ...play, scene: mission.size === 'big' ? 'rollout' : 'decide', final: move.results } : play;
    case 'release': {
      const last = play.rollout?.at(-1);
      if (play.scene !== 'rollout' || !play.final || (last && !last.back && move.part <= last.part)) return play;
      return { ...play, minutes: play.minutes + 10, rollout: [...(play.rollout ?? []), { part: move.part, hit: hitIn(mission, play.final, move.part) }] };
    }
    // Back to the studio, before more people get hurt. What they reported is on Ledger's list from now on.
    case 'pull-back': {
      const last = play.rollout?.at(-1);
      if (play.scene !== 'rollout' || !last || last.back) return play;
      const failing = mission.checks.filter(({ id }) => play.final && !play.final[id]?.ok);
      const reported = failing.filter(({ id }) => !activeChecks(mission, play).some((check) => check.id === id));
      const round = lastRound(play)!;
      return {
        ...play, scene: 'desk', minutes: play.minutes + 15, checks: [...play.checks, ...reported], final: null,
        rounds: [...play.rounds.slice(0, -1), known(round, Object.fromEntries(reported.map(({ id }) => [id, play.final![id]])))],
        rollout: [...play.rollout!.slice(0, -1), { ...last, hit: Math.max(0, Math.min(last.hit, Math.round(move.hit ?? last.hit))), back: true, told: reported.map(({ id }) => id), round: play.rounds.length - 1 }],
      };
    }
    case 'released':
      return play.scene === 'rollout' && play.rollout?.at(-1)?.part === 100 && !play.rollout.at(-1)!.back ? { ...play, scene: 'decide' } : play;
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

/** Buttons and levers that have another name than the check that does the same. */
const ALSO: Record<string, string[]> = { now: ['again'], both: ['together'], phone: ['called'], refuse: ['refused'], move: ['moved'], report: ['plain'] };

/** What the player did with their hands, as Ledger would write it down. Only checks that really fail now can say the same. */
export const foundBy = (mission: Mission, touched: string[], results: CheckResults): CheckResults => {
  const failing = (ids: string[]) => [...new Set(ids)].filter((id) => results[id] && !results[id].ok);
  const pick = (): string[] => {
    if (mission.family !== 'case') { const same = failing(touched); return same.length ? same : failing(touched.flatMap((id) => ALSO[id] ?? [])).slice(0, 1); }
    // After somebody touched a line on the phone it is their own idea, and that is not on any list.
    const last = touched.findLast((id) => id !== 'go');
    return failing(last === undefined ? [GIVEN[1]] : /^s\d+$/.test(last) ? [tryId(Number(last.slice(1)))] : []);
  };
  return Object.fromEntries(pick().map((id) => [id, results[id]]));
};

/** The same for what held: the situations somebody went through by hand that no given check covers. An idea of their own has no name. */
export const heldBy = (mission: Mission, touched: string[]): string[] => {
  if (mission.family === 'case') {
    const last = touched.findLast((id) => id !== 'go') ?? '';
    return (last.startsWith('k-') ? ['own'] : /^s\d+$/.test(last) ? [tryId(Number(last.slice(1)))] : []).filter((id) => !mission.given.includes(id));
  }
  const known = new Set(mission.checks.map(({ id }) => id));
  return [...new Set(touched.flatMap((id) => (known.has(id) ? [id] : (ALSO[id] ?? []).slice(0, 1))))].filter((id) => known.has(id) && !mission.given.includes(id));
};

/** What Quill hears when its work comes back: what the player saw first, then the rest of Ledger's list. The server reads four. */
export const stillWrong = (mission: Mission, play: Play): Failed[] => {
  const round = lastRound(play);
  if (!round) return [];
  const seen = play.broke.filter((one) => one.round === play.rounds.length - 1);
  const list = activeChecks(mission, play).filter(({ id }) => round.results[id] && !round.results[id].ok);
  const mine = seen.filter(({ checks }) => !checks?.length).map(({ what }, i) => ({ id: `seen-${i}`, why: what }));
  const theirs = list.map(({ id, label, own }) => ({ id, why: [own ? label : '', round.results[id].why ?? seen.find(({ checks }) => checks?.includes(id))?.what ?? ''].filter(Boolean).join('. ') }));
  const byHand = (id: string) => (seen.some(({ checks }) => checks?.includes(id)) ? 0 : 1);
  return [...mine, ...theirs.sort((a, b) => byHand(a.id) - byHand(b.id))].slice(0, 4).map(({ id, why }) => ({ id, why: why.slice(0, 160) }));
};

/** What one round of work did to Ledger's list. */
export type Turned = 'better' | 'worse' | 'same';
export const turned = (id: string, { results, before = {} }: Round): Turned => (!results[id] || !before[id] || results[id].ok === before[id].ok ? 'same' : results[id].ok ? 'better' : 'worse');

/** Ledger's one sentence about it. */
export const summary = (mission: Mission, play: Play) => {
  const round = lastRound(play)!;
  const list = activeChecks(mission, play).filter(({ id }) => round.results[id]);
  const count = (results: CheckResults) => list.filter(({ id }) => results[id]?.ok).length;
  const now = `${count(round.results)} of ${list.length} ${count(round.results) === 1 ? 'holds' : 'hold'}`;
  if (round.build.idle) return `Nothing changed. ${now}.`;
  if (!round.before || list.some(({ id }) => !round.before![id])) return `${now} now.`;
  if (list.every(({ id }) => turned(id, round) === 'same')) return `${now}. It was the same before.`;
  return `${now} now. Before it was ${count(round.before)}.`;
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
