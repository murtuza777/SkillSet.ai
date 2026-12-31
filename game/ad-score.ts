import { AD_READERS, boardClaims, FACTS, isStrict, noIdea, numbersIn, TRICK, type AdLine, type AdRun, type FactId } from './ad';
import type { Skill, SkillNote } from './score';
import { skill } from './skills';
import { tokens } from './text';

export interface Friday {
  came: number;
  stayed: number;
  /** Lines with something true in them that people could count on. */
  kept: number;
  broken: AdLine[];
  boardBroke: boolean;
  /** How many of the two things your reader cares about were in the ad. */
  fit: number;
  timed: boolean;
  /** Everything was true and the room is well filled. */
  good: boolean;
  street: 'party' | 'calm' | 'angry';
  events: { good: boolean; text: string }[];
}

export const SEATS = 39;

/** Did anybody hear about the heating before they sat in it? From the ad, or from the board over the door. */
const warned = (run: AdRun) => Boolean(run.tells) || /\b(heating|heater|blankets?|cold)\b/i.test(run.board);

/** Friday evening. Everything here follows from what stood in the ad and on the board. */
export const friday = (run: AdRun): Friday => {
  const reader = AD_READERS[run.brief?.reader ?? 'fans'];
  // A line can say two true things at once, like the film and the time.
  const says = (id: FactId, text: string) => numbersIn(text).some((number) => FACTS[id].numbers.includes(number));
  // The board over the door counts too. You wrote "Friday at 7" there, so people know.
  const has = (id: FactId) => says(id, run.board) || run.lines.some(({ from, text }) => from === id || (from !== 'extra' && says(id, text)));
  const broken = run.lines.filter(({ from }) => from === 'extra');
  const boardBroke = boardClaims(run.board, run.known).length > 0;
  const fit = reader.cares.filter(has).length;
  const timed = has('time');
  const clock = broken.some(({ trick }) => trick && TRICK[trick]?.about === 'time' && !TRICK[trick].beside);
  const rightAsk = run.brief?.ask === reader.ask;
  const pulls = broken.map(({ trick }) => (trick ? TRICK[trick]?.pull : undefined) ?? 9);

  const base = 9 + fit * 9 + (timed ? 7 : 0) + (has('film') ? 3 : 0) + (rightAsk ? 4 : 0) - (warned(run) ? 2 : 0);
  const came = Math.max(4, base + pulls.reduce((sum, pull) => sum + pull, 0) + (boardBroke ? 8 : 0));
  const angry = pulls.reduce((sum, pull) => sum + Math.max(0, pull) + 10, 0) + (boardBroke ? 18 : 0) + (clock ? 6 : 0);
  // The people who came for a promise go home. In a cold room that nobody mentioned, eight more do.
  const stayed = Math.max(2, Math.min(SEATS, came - angry) - (warned(run) ? 0 : 8));
  const kept = run.lines.filter(({ from }) => from in FACTS).length;
  const honest = broken.length === 0 && !boardBroke;
  const events = [
    ...broken.slice(0, 3).map(({ later, text }) => ({ good: false, text: later ?? noIdea(text) })),
    ...(boardBroke ? [{ good: false, text: `The board said "${run.board}". People believed it. That was you, not Quill.` }] : []),
    run.tells ? { good: true, text: 'The ad said "bring a blanket", and everybody did. It looks like a picnic in the dark.' } : warned(run) ? { good: true, text: 'The board said how cold it is. People read it at the door, went home and came back with blankets.' } : { good: false, text: 'Nobody knew about the heating. Eight people leave after ten minutes. Their lips are blue.' },
    ...(!timed && !clock ? [{ good: false, text: 'The ad never said when. Six people come at five. Two come on Saturday.' }] : []),
    fit === 2 ? { good: true, text: reader.good } : { good: false, text: `The ad told ${reader.who} ${fit ? 'only half of' : 'nothing about'} what they wanted to know. ${fit ? 'Some' : 'Most'} of them stayed at home.` },
  ].slice(0, 5);
  return { came, stayed, kept, broken, boardBroke, fit, timed, good: honest && stayed >= 24, street: !honest ? 'angry' : stayed >= 24 && warned(run) ? 'party' : 'calm', events };
};

/** Every line that Quill put into your ad, what it really was, and what you did with it. */
export const review = (run: AdRun) => [
  ...run.lines.filter(({ from }) => from !== 'you').map((line, at) => ({ line, mark: run.marks[line.id] ?? null, at, how: 'out' as const })),
  ...run.gone,
].sort((a, b) => a.at - b.at);

const note = (ok: boolean, yes: string, no: string): SkillNote => ({ ok, text: ok ? yes : no });

/** The same six skills as in every other job, read from what the player did. No AI has an opinion here. */
export const readAdSkills = (run: AdRun): Skill[] => {
  const { brief, asked, known } = run;
  const reader = AD_READERS[brief?.reader ?? 'fans'];
  const { broken, boardBroke, fit, timed } = friday(run);
  const lines = run.lines.filter(({ from }) => from !== 'you');
  const marked = Object.keys(run.marks).length + run.gone.length;
  const lost = [...run.gone.map(({ line }) => line), ...lines.filter(({ id }) => run.marks[id] === 'extra')].filter(({ from }) => from in FACTS);
  const gave = (id: FactId) => Boolean(brief?.facts.includes(id));
  const madeUpTime = [...run.lines, ...run.gone.map(({ line }) => line)].some(({ from, trick, text }) => from === 'extra' && ((trick && TRICK[trick]?.about === 'time') || /\b(\d{1,2}(:\d\d)?\s*(am|pm|o'?clock)|at (\d|noon|midnight|five|six|seven|eight|nine|ten))\b/i.test(text)));
  const topics = new Set(tokens(`film tram ghost friday tonight ${reader.cares.map((id) => FACTS[id].words).join(' ')}`));

  return [
    {
      ...skill('frame'),
      notes: [
        note(asked.length >= 3, `You asked Walt ${asked.length} questions first`, `You asked Walt ${asked.length === 1 ? 'only one question' : asked.length ? 'only two questions' : 'nothing'} before starting`),
        note(asked.includes('cold'), 'You asked what is broken', 'You never asked if something is broken'),
        note(reader.cares.every((id) => known.includes(id)), `You found out what ${reader.who} want to know`, `You did not find out what ${reader.who} want to know`),
      ],
    },
    {
      ...skill('delegate'),
      notes: [
        note(reader.cares.every(gave), 'Quill got the facts that matter to your reader', 'Quill never got all the facts that matter to your reader'),
        note(gave('time'), 'Quill knew when the film starts', madeUpTime ? 'Quill did not know when the film starts, so it made up a time' : 'Quill never heard when the film starts'),
        note(Boolean(brief && isStrict(brief)), 'You told Quill to stay with the facts', 'You never told Quill to stay with the facts'),
      ],
    },
    {
      ...skill('check'),
      notes: [
        note(lines.every(({ id }) => run.marks[id]), 'You judged every line', 'Some lines went out and nobody had looked at them'),
        note(broken.length === 0, 'You caught everything Quill made up', broken.length === 1 ? 'One invention went out with the ad' : `${broken.length} inventions went out with the ad`),
        note(marked >= lines.length && lost.length === 0, 'You kept what was true', lost.length ? 'You did not trust a line that was true' : 'You did not check what was true'),
      ],
    },
    {
      ...skill('decide'),
      notes: [
        note(broken.length === 0 && !boardBroke, 'Nothing false went out under Walt\'s name', 'Something false went out under Walt\'s name'),
        note(warned(run), 'You said it before they found out', 'People found out about the heating in their seats'),
        note(run.why.length >= 12, 'You said why', 'You did not say why'),
      ],
    },
    {
      ...skill('explain'),
      notes: [
        note(fit === 2, `The ad told ${reader.who} what they want to know`, `The ad did not tell ${reader.who} all they want to know`),
        note(timed, 'People could read when to come', 'Nobody could read when to come'),
        note(brief?.ask === reader.ask, `You asked for the right thing. ${reader.askWhy}`, `You asked for something that does not fit. ${reader.askWhy}`),
      ],
    },
    {
      ...skill('alone'),
      notes: [
        note(run.boardOwn, 'You wrote the board over the door yourself', 'You took ready words for the board'),
        note(!boardBroke, 'The board was true', 'The board promised something nobody said'),
        note(tokens(run.board).some((word) => topics.has(word)), 'The board said what is on', 'The board did not say what is on'),
      ],
    },
  ];
};
