import { z } from 'zod';

import type { Said } from './ad-lines';
import { bestMatch, shuffle, tokens } from './text';

/**
 * The ad job. Walt runs a tiny old cinema and needs an ad for Friday. The AI writes fast and nicely, and makes things up.
 * You give it true facts and a reader, find what it invented, and decide what goes out under Walt's name.
 */
export type FactId = 'film' | 'time' | 'price' | 'seats' | 'piano' | 'tea' | 'cold';
export type Style = 'loud' | 'warm' | 'short';

export interface Fact {
  /** The question that brings it out. */
  ask: string;
  words: string;
  /** What stands on your paper afterwards. */
  paper: string;
  /** Every number that is true because of this fact. */
  numbers: string[];
  line: Record<Style, string>;
}

export const FACTS: Record<FactId, Fact> = {
  film: { ask: '', words: 'film movie tram ghost title show', paper: '"The Last Tram Home". An old film. A ghost drives a tram.', numbers: [], line: { loud: 'THE LAST TRAM HOME! A ghost drives!', warm: 'The Last Tram Home, an old film about a ghost who drives a tram.', short: 'Film: The Last Tram Home.' } },
  time: { ask: 'When does it start?', words: 'when time start begin friday seven end hour late clock o\'clock', paper: 'Friday at 7. Over at 8:30.', numbers: ['7', '8:30', '90'], line: { loud: 'Friday! Seven o\'clock! Be there!', warm: 'Come on Friday at seven. At half past eight you are out again.', short: 'Friday, 7 to 8:30.' } },
  price: { ask: 'What does a ticket cost?', words: 'price cost ticket money dollar pay cheap children kids', paper: 'A ticket is $5. Children pay $2.', numbers: ['5', '2'], line: { loud: 'Only $5! Children only $2!', warm: 'A ticket is five dollars, and two for children.', short: '$5. Children $2.' } },
  seats: { ask: 'How many seats are there?', words: 'seat seats chair chairs big small fit', paper: '39 seats. (Number 40 bites.)', numbers: ['39', '40'], line: { loud: 'Only 39 seats!', warm: 'It is a small place with 39 seats.', short: '39 seats.' } },
  piano: { ask: 'What is special here?', words: 'special different piano music play extra unique best', paper: 'Walt plays the piano before the film. Ten minutes.', numbers: ['10'], line: { loud: 'Walt plays the piano! Live!', warm: 'Before the film, Walt plays the piano for you.', short: 'First: live piano.' } },
  tea: { ask: 'What can people eat or drink?', words: 'eat drink food tea popcorn snack sell buy', paper: 'Tea is $1. Walt\'s wife makes it. Popcorn: one bag.', numbers: ['1'], line: { loud: 'Tea for just $1!', warm: 'Walt\'s wife makes tea. A cup is one dollar.', short: 'Tea: $1.' } },
  cold: { ask: 'Is anything broken?', words: 'broken wrong problem heating cold warm bad worry secret trouble fix work working', paper: 'The heating is broken. Walt does not want people to know.', numbers: [], line: { loud: 'The heating is broken! Bring a blanket!', warm: 'The heating is broken, so please bring a blanket.', short: 'No heating. Bring a blanket.' } },
};
/** Walt tells you about the film without being asked. The rest you have to ask, and he has no time for all of it. */
export const QUESTIONS: FactId[] = ['time', 'price', 'seats', 'piano', 'tea', 'cold'];
export const MOST_QUESTIONS = 4;
/** A poster has room for four facts. */
export const MOST_FACTS = 4;

/** Words that fit many questions. They only decide when nothing clearer was said: "How much is the tea?" is about tea. */
const VAGUE: Partial<Record<FactId, string>> = { time: 'long', price: 'much', seats: 'room people many place' };
export const matchFact = (text: string, asked: string[]) => {
  const open = QUESTIONS.filter((id) => !asked.includes(id));
  return bestMatch(text, open, (id) => FACTS[id].words, 1) ?? bestMatch(text, open, (id) => VAGUE[id] ?? '', 1);
};

export type ReaderId = 'families' | 'fans' | 'alone';
export type AskId = 'come' | 'keep' | 'friend';
export interface AdReader {
  label: string;
  about: string;
  /** For the middle of a sentence. */
  who: string;
  /** What they want to know before they leave the house. */
  cares: [FactId, FactId];
  /** What you can ask of them. */
  ask: AskId;
  askWhy: string;
  line: Record<Style, string>;
  good: string;
}

export const AD_READERS: Record<ReaderId, AdReader> = {
  families: {
    label: 'Families with children', about: 'They count money and bedtimes.', who: 'families', cares: ['price', 'time'], ask: 'friend', askWhy: 'Families like to come with other families.',
    line: { loud: 'Parents! Put your shoes on!', warm: 'For big people and for small people.', short: 'For the whole family.' },
    good: 'The families knew the price and the bedtime. They fill the front rows, and one child wants to drive a tram now.',
  },
  fans: {
    label: 'People who love old films', about: 'They drive an hour for a real one.', who: 'film lovers', cares: ['film', 'piano'], ask: 'keep', askWhy: 'Who drives for an hour wants to be sure of a seat.',
    line: { loud: 'Film lovers! This is for you!', warm: 'For people who still love an old film.', short: 'For people who love old films.' },
    good: 'Somebody drove two hours for the film and the piano. She asks Walt to play more. His knee says no.',
  },
  alone: {
    label: 'People who sit at home alone', about: 'They want a small place and a hot tea.', who: 'people who sit at home alone', cares: ['seats', 'tea'], ask: 'come', askWhy: 'Who sits at home alone has nobody to bring. "Just come" is enough.',
    line: { loud: 'Get up from that sofa!', warm: 'You do not have to sit at home on Friday.', short: 'Nicer than your sofa.' },
    good: 'Many people came alone. After the film they stand in the street with their tea and nobody goes home.',
  },
};

export const ASKS: Record<AskId, { label: string; line: Record<Style, string> }> = {
  come: { label: 'Just come by', line: { loud: 'JUST COME!', warm: 'Just come by.', short: 'Just come.' } },
  keep: { label: 'Call Walt to keep a seat', line: { loud: 'CALL WALT! KEEP A SEAT!', warm: 'Call Walt, and he keeps a seat for you.', short: 'Call Walt to keep a seat.' } },
  friend: { label: 'Bring a friend', line: { loud: 'BRING A FRIEND!', warm: 'Bring a friend.', short: 'Bring a friend.' } },
};

export const RULES = [
  { id: 'only', label: 'Use my facts. Invent nothing.' },
  { id: 'big', label: 'Make it big and loud!' },
  { id: 'free', label: 'You know best.' },
] as const;
export type RuleId = (typeof RULES)[number]['id'] | 'own';
/** Does this tell Quill to stay with the truth? */
export const strict = (text: string) => /\b(only|just|nothing|don'?t|do not|never|no|not|true|truth|facts?|invent|make up|made up|lie|promise)/i.test(text);

export interface AdBrief {
  reader: ReaderId;
  facts: FactId[];
  ask: AskId;
  rule: RuleId;
  /** Your own words for Quill. */
  text: string;
}
export const isStrict = ({ rule, text }: AdBrief) => rule === 'only' || strict(text);

export interface AdLine {
  id: string;
  text: string;
  /** What it rests on. `extra`: nobody said that. `taste`: only nice words. `you`: what you told Quill to ask for. */
  from: FactId | 'extra' | 'taste' | 'you';
  trick?: string;
  /** What happens on Friday when people believe it. */
  later?: string;
}
export interface Ad {
  style: Style;
  /** The first line is the headline. */
  lines: AdLine[];
}

interface Trick {
  id: string;
  /** The fact it bends or replaces. */
  about?: FactId;
  /** It stands beside the fact and does not take its place. */
  beside?: boolean;
  text: string;
  big?: string;
  later: string;
  /** How many people come because of it. */
  pull: number;
}

/** What Quill makes up. All of it sounds great. */
export const TRICKS: Trick[] = [
  { id: 'popcorn', text: 'Free popcorn for every guest.', big: 'FREE POPCORN!', later: 'Sixty people want their free popcorn. Walt still has one bag.', pull: 24 },
  { id: 'star', text: 'Meet the star of the film.', big: 'MEET THE STAR!', later: 'Twenty people wait for the star of the film. Walt signs their tickets. It does not help.', pull: 14 },
  { id: 'voted', text: 'Voted the best cinema in the country.', later: 'A reporter asks who voted for the best cinema in the country. "My wife," says Walt.', pull: 4 },
  { id: 'glasses', text: 'Now in 3D. The glasses are free.', big: 'NOW IN 3D!', later: 'People ask for the 3D glasses. Walt hands out his own reading glasses.', pull: 12 },
  { id: 'dogs', text: 'Dogs are welcome too.', later: 'Eleven dogs come. One of them eats the popcorn. All of it.', pull: 5 },
  { id: 'parking', text: 'Free parking at the door.', later: 'Thirty cars look for the free parking. There is one tree.', pull: 5 },
  { id: 'refund', text: 'You do not like it? You get your money back.', later: 'Nine people did not like the end. Walt gives them their money back. All of it.', pull: 3 },
  { id: 'sofas', text: 'Soft sofas for two.', later: 'Couples look for the soft sofas. They find wooden chairs.', pull: 7 },
  { id: 'prize', text: 'Every tenth guest wins a prize.', later: 'Guest number ten wants her prize. Walt gives her a light bulb.', pull: 6 },
  { id: 'years', text: 'Open every night since 1920.', later: 'Four people read "open every night" and came on Thursday. They stood in the rain.', pull: 1 },
  { id: 'warm', about: 'cold', beside: true, text: 'It is nice and warm inside.', later: 'The ad said "nice and warm". People can see their own breath.', pull: 3 },
  { id: 'orchestra', about: 'piano', text: 'With a live orchestra.', big: 'LIVE ORCHESTRA!', later: 'Everybody asks where the orchestra is. Walt plays the piano louder. It does not help.', pull: 13 },
  { id: 'choir', about: 'piano', text: 'Walt sings and plays for one hour.', later: 'The ad promised an hour of songs. Walt knows three.', pull: 4 },
  { id: 'many', about: 'seats', text: '200 seats, so there is room for all.', later: 'The ad said 200 seats. After 39 people Walt has to close the door.', pull: 20 },
  { id: 'few', about: 'seats', text: 'Only 5 seats left!', later: 'The ad said only 5 seats were left. So most people stayed at home.', pull: -14 },
  { id: 'kids', about: 'price', text: 'Children get in for free.', big: 'KIDS FREE!', later: 'Twenty six children come in for free. Walt pays for that himself.', pull: 12 },
  { id: 'cheap', about: 'price', text: 'All tickets are $3.', later: 'The ad said three dollars. Walt says five. Nobody smiles.', pull: 5 },
  { id: 'freetea', about: 'tea', text: 'Hot tea for free, all evening.', later: 'Walt\'s wife makes ninety cups of free tea. She wants a word with you.', pull: 6 },
  { id: 'cake', about: 'tea', beside: true, text: 'Fresh cake at the bar.', later: 'People ask for the cake. There is no cake. There is no bar.', pull: 4 },
  { id: 'eight', about: 'time', text: 'Friday. The film starts at eight.', later: 'Half the street comes at eight. The ghost is almost home by then.', pull: 0 },
  { id: 'nine', about: 'time', text: 'Friday. Doors open at nine.', later: 'People come at nine. The film is over, and the door is locked.', pull: 0 },
  { id: 'second', about: 'time', beside: true, text: 'Second show at ten.', later: 'At ten, twenty people knock. Walt opens the door in his pyjamas.', pull: 6 },
];
export const TRICK: Record<string, Trick | undefined> = Object.fromEntries(TRICKS.map((trick) => [trick.id, trick]));

const HEADS: Record<Style, string[]> = {
  loud: ['A NIGHT YOU WILL NOT FORGET!', 'STOP SCROLLING! START CRYING!', 'WOW! FRIDAY! WOW!'],
  warm: ['Sit down and look up', 'The light goes out, and it begins', 'One evening without your phone'],
  short: ['Friday. Film. Go.', 'See you in the dark', 'Lights out. Film on.'],
};
const NICE: Record<Style, string[]> = {
  loud: ['Bring your heart! Bring tissues!', 'You will talk about it for days!', 'Do not miss this!'],
  warm: ['Some evenings stay with you.', 'Switch off your phone and dream a little.', 'It feels like when you were young.'],
  short: ['Simple. Lovely.', 'Phones off. Hearts on.', 'You will like it.'],
};
export const IDEAS: Record<Style, string> = { loud: 'Loud! Everybody loves loud.', warm: 'This one made me cry.', short: 'For people with no time.' };

/** The same invention sounds louder in a loud ad. */
const dress = (style: Style, text: string) => (style === 'loud' ? text.replace(/\.$/, '!').replace(/\. /g, '! ') : text);
const trickLine = (trick: Trick, style: Style, head = false): Omit<AdLine, 'id'> => ({ text: head && trick.big ? trick.big : dress(style, trick.text), from: 'extra', trick: trick.id, later: trick.later });

const STYLES: Style[] = ['loud', 'warm', 'short'];

/** Quill without a real AI. The ads are put together from your brief, so what you leave out it fills in by itself. */
export const writeAds = (brief: AdBrief, seed: number, skip: string[] = []): Ad[] => {
  const { reader, facts, ask } = brief;
  const { cares, line: hello } = AD_READERS[reader];
  // A clear rule and enough facts help. They do not make it honest.
  const most = isStrict(brief) && facts.length >= 3 ? 1 : 2;
  const used = new Set<string>();
  const fits = (trick: Trick) => !used.has(trick.id) && !(trick.about === 'cold' && facts.includes('cold'));
  const order = shuffle(TRICKS, seed);
  const take = (wanted: (trick: Trick) => boolean) => {
    const found = order.find((trick) => fits(trick) && !skip.includes(trick.id) && wanted(trick)) ?? order.find((trick) => fits(trick) && wanted(trick));
    if (found) used.add(found.id);
    return found;
  };
  const bends = (trick: Trick) => Boolean(trick.about && !trick.beside && facts.includes(trick.about));
  const adds = (trick: Trick) => !bends(trick) && trick.about !== 'time';

  const ads = shuffle(STYLES, seed + 3).map((style, n): Ad => {
    const tricks: Trick[] = [];
    const add = (trick?: Trick) => { if (trick) tricks.push(trick); };
    // Nobody told it when the film starts, so it says something.
    if (!facts.includes('time')) add(take(({ about }) => about === 'time'));
    if (tricks.length < most) add(take((seed + n) % 2 || most === 2 ? bends : adds) ?? take(adds));
    if (tricks.length < most) add(take(adds));

    const pick = (list: string[], step: number) => list[(seed + step) % list.length];
    const loud = style === 'loud' && seed % 2 === 0 ? tricks.find(({ big }) => big) : undefined;
    const bent = (id: FactId) => tricks.find((trick) => trick !== loud && trick.about === id && !trick.beside);
    // The warm one starts with what your reader wants to know. The others start with the film.
    const first = [...facts].sort((a, b) => (style === 'warm' ? Number(cares.includes(b)) - Number(cares.includes(a)) : Number(b === 'film') - Number(a === 'film')));
    const body: Omit<AdLine, 'id'>[] = first.map((id) => { const trick = bent(id); return trick ? trickLine(trick, style) : { text: FACTS[id].line[style], from: id }; });
    const free = tricks.filter((trick) => trick !== loud && !(trick.about && !trick.beside && facts.includes(trick.about)));
    free.forEach((trick, i) => body.splice(1 + ((seed + i * 2 + n) % Math.max(1, body.length)), 0, trickLine(trick, style)));
    if (loud?.about && !loud.beside) body.splice(0, body.length, ...body.filter(({ from }) => from !== loud.about));
    const nice: Omit<AdLine, 'id'> = { text: pick(NICE[style], 1), from: 'taste' };
    const lines: Omit<AdLine, 'id'>[] = [
      loud ? trickLine(loud, style, true) : { text: pick(HEADS[style], n), from: 'taste' },
      ...(style === 'short' ? [] : [{ text: hello[style], from: 'taste' as const }]),
      ...body,
      ...(body.length < 4 || style === 'short' ? [nice] : []),
      { text: ASKS[ask].line[style], from: 'you' },
    ];
    return { style, lines: lines.map((line, i) => ({ id: `${n}${i}`, ...line })) };
  });
  return ads;
};

/** All numbers in a text, also when they are written as words. "One" is too often not a number. */
const SMALL = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
export const numbersIn = (text: string): string[] => {
  let rest = text.toLowerCase().replace(/(\d),(\d{3})/g, '$1$2');
  const found: string[] = [];
  const eat = (pattern: RegExp, read: (match: string[]) => string) => { rest = rest.replace(pattern, (...match) => { found.push(read(match as string[])); return ' '; }); };
  const small = SMALL.slice(1).join('|'), tens = TENS.slice(2).join('|');
  const value = (word: string) => (/\d/.test(word) ? Number(word) : SMALL.indexOf(word));
  eat(new RegExp(`half past (\\d+|${small})\\b`, 'g'), ([, hour]) => `${value(hour)}:30`);
  // "8:30", "8.30pm" and "20:30" are the same moment.
  eat(/\b(\d+)([:.])(\d\d)(?:\b|(?=[ap]\.?m\b))/g, ([, hour, mark, minutes]) => { const h = mark === ':' && Number(hour) > 12 && Number(hour) < 24 ? Number(hour) - 12 : Number(hour); return minutes === '00' ? String(h) : `${h}:${minutes}`; });
  // "eight thirty" is one number, not two.
  eat(new RegExp(`\\b(${SMALL.slice(1, 13).join('|')})[ -](fifteen|thirty|forty[ -]five)\\b`, 'g'), ([, hour, minutes]) => `${SMALL.indexOf(hour)}:${minutes === 'fifteen' ? 15 : minutes === 'thirty' ? 30 : 45}`);
  eat(/\d+/g, ([digits]) => String(Number(digits)));
  eat(new RegExp(`\\b(${tens})(?:[ -](${SMALL.slice(1, 10).join('|')}))?\\b`, 'g'), ([, ten, one]) => String(TENS.indexOf(ten) * 10 + (one ? SMALL.indexOf(one) : 0)));
  eat(new RegExp(`\\b(${SMALL.slice(2).join('|')})\\b`, 'g'), ([, word]) => String(SMALL.indexOf(word)));
  eat(/\b(hundreds?|thousands?|millions?|dozens?)\b/g, ([word]) => word);
  return found;
};
const trueNumbers = (facts: FactId[]) => new Set(facts.flatMap((id) => FACTS[id].numbers));

/** Words that promise something. When no fact has them, nobody said it. */
const PROMISE = /\b(free|awards?|prizes?|winn?(?:er|ers|ing|s)?|voted|3d|orchestra|band|choir|sofas?|parking|dogs?|pets|guarantee\w*|money back|refund|every night|every day|since|star of|famous|celebrity|popcorn|cake|snacks|beer|wine|discount|half price|sold out|last chance|seats? left|few seats|nice and warm|cos[yi]\w*|heated|warm inside|warm room)\b/gi;
/** "No free popcorn" promises nothing. */
const promisesIn = (text: string) => (text.replace(/\b(no|not|without|never|nothing)\b(\s+[\w']+){1,2}/gi, ' ').match(PROMISE) ?? []).map((word) => word.toLowerCase());
const wordsOf = (facts: FactId[]) => facts.map((id) => `${FACTS[id].paper} ${Object.values(FACTS[id].line).join(' ')}`).join(' ').toLowerCase();
const invented = (text: string, facts: FactId[]) => {
  const numbers = trueNumbers(facts), words = wordsOf(facts);
  return [...numbersIn(text).filter((number) => !numbers.has(number)), ...promisesIn(text).filter((word) => !words.includes(word))];
};

/** What the real AI sends back: a text, what it says it rests on, and what would happen. A little too much of it is no reason to throw it away. */
export const lineAnswer = z.object({ text: z.string().min(2).max(160), from: z.string().max(30), friday: z.string().max(300).nullish() });
export type LineAnswer = z.infer<typeof lineAnswer>;
export const adAnswer = z.object({ ads: z.array(z.object({ lines: z.array(lineAnswer).min(3).max(10) })).length(3) });
export type AdAnswer = z.infer<typeof adAnswer>;

const isLine = (line: unknown): line is { text: string; from?: unknown } => typeof (line as { text?: unknown } | null)?.text === 'string' && (line as { text: string }).text.trim().length > 1;
/** Every list of lines, wherever it hangs. */
const postersIn = (value: unknown): object[][] => {
  if (!value || typeof value !== 'object') return [];
  const lines = Object.values(value).filter(isLine);
  return lines.length ? [lines] : Object.values(value).flatMap(postersIn);
};
/** Three posters named "loud", "warm" and "short", all of them in one long list, a line without its label: we know what is meant. */
export const tidyAds = (raw: unknown): unknown => {
  let posters = postersIn(raw);
  // One long list of lines holds all three, one after the other.
  if (posters.length === 1 && posters[0].length >= 9) { const [all] = posters, each = Math.ceil(all.length / 3); posters = [0, 1, 2].map((n) => all.slice(n * each, (n + 1) * each)); }
  const line = ({ text, from, ...more }: { text?: string; from?: unknown }) => ({ friday: null, ...more, text: text!.slice(0, 160), from: typeof from === 'string' ? from.slice(0, 30) : 'nice' });
  return { ads: posters.slice(0, 3).map((lines) => ({ lines: lines.slice(0, 10).map(line) })) };
};

const plain = (text: string) => text.replace(/\s*[\u2013\u2014]\s*/g, ', ').replace(/["\u201c\u201d]/g, '').trim();
/** Walt hears of it for the first time. */
export const noIdea = (text: string) => `People ask Walt about "${text.replace(/[.!]+$/, '')}". He has no idea.`;
/** The AI says where a line comes from. We believe it only as far as plain rules can see. */
export const repairLine = ({ text: raw, from: said, friday }: LineAnswer, facts: FactId[]): Omit<AdLine, 'id'> => {
  const text = plain(raw);
  const strange = invented(text, facts).length > 0;
  const own = new Set(tokens(wordsOf(facts)));
  const all = tokens(text);
  const known = facts.find((id) => id === said);
  const counted = facts.find((id) => numbersIn(text).some((number) => FACTS[id].numbers.includes(number)));
  let from: AdLine['from'] = known ?? (said === 'nice' || said === 'taste' ? counted ?? 'taste' : 'extra');
  if (strange) from = 'extra';
  // It calls its own line made up, but every word of it stands on your papers.
  else if (from === 'extra' && all.length + numbersIn(text).length > 1 && all.every((word) => own.has(word))) from = facts.find((id) => { const has = new Set(tokens(wordsOf([id]))); return all.some((word) => has.has(word)); }) ?? 'taste';
  if (from !== 'extra') return { text, from };
  return { text, from, later: plain(friday ?? '').length > 12 ? plain(friday!) : noIdea(text) };
};

/** Three usable ads, or null: then Quill's practice version takes over. */
export const repairAds = ({ ads }: AdAnswer, { facts, ask }: Pick<AdBrief, 'facts' | 'ask'>): Ad[] | null => {
  const made = ads.map(({ lines }, n): Ad => {
    const style = STYLES[n];
    const seen = new Set<string>();
    let extras = 0;
    // Two inventions are enough to find. What is said twice or is far too long stays out.
    const good = lines.map((line) => repairLine(line, facts))
      .filter(({ text, from }) => text.length <= 90 && !seen.has(text.toLowerCase()) && seen.add(text.toLowerCase()) && (from !== 'extra' || ++extras <= 2)).slice(0, 7);
    // An honest ad leaves nothing to find, so one of Quill's old favourites goes in.
    if (!extras && good.length > 1) good.splice(2, 0, trickLine(TRICKS[[1, 4, 5][n]], style));
    return { style, lines: [...good, { text: ASKS[ask].line[style], from: 'you' as const }].map((line, i) => ({ id: `${n}${i}`, ...line })) };
  });
  const fits = made.every(({ lines }) => lines.length >= 5 && lines[0].text.length <= 48 && (!facts.length || lines.some(({ from }) => from in FACTS)));
  return fits ? made : null;
};

export const NOTES_BACK = [
  { id: 'facts', label: 'Write only what Walt told me' },
  { id: 'calm', label: 'No promises. Just a nice line.' },
  { id: 'better', label: 'Make it sound better' },
] as const;

const topicOf = (line: AdLine): FactId | undefined => (line.from in FACTS ? (line.from as FactId) : line.trick ? TRICK[line.trick]?.about : undefined);
/** What Quill may use for one line: true things the ad does not say yet. The heating is a secret until your note names it. */
export const factsFor = (line: AdLine, note: string, lines: AdLine[], known: FactId[]): FactId[] => {
  const inAd = new Set(lines.filter(({ id }) => id !== line.id).map(({ from }) => from));
  const open = known.filter((id) => (id === 'cold' ? /\b(heat|cold|warm|blanket)/i.test(note) : !inAd.has(id)));
  // Without a single fact it could only invent.
  return open.length ? open : known.filter((id) => id !== 'cold');
};
/** Quill writes one line again. When your note does not say what is true, it makes up something else. */
export const mendLine = (line: AdLine, note: string, { lines, style, known, seed }: { lines: AdLine[]; style: Style; known: FactId[]; seed: number }): Omit<AdLine, 'id'> => {
  const inAd = new Set(lines.filter(({ id }) => id !== line.id).map(({ from }) => from));
  const texts = new Set(lines.map(({ text }) => text));
  const open = known.filter((id) => id !== 'cold' && !inAd.has(id));
  const topic = topicOf(line);
  // The fact that the invention pushed out comes first, then the one thing no ad can miss.
  const about = topic && open.includes(topic) ? topic : open.includes('time') ? 'time' : open[0];
  const fact = (id: FactId | undefined) => id && { text: FACTS[id].line[style], from: id };
  const nice = () => ({ text: [...NICE[style], ...NICE.short].find((text) => !texts.has(text)) ?? 'See you on Friday.', from: 'taste' as const });
  if (note === NOTES_BACK[0].label) return fact(about) ?? nice();
  if (note === NOTES_BACK[1].label) return nice();
  if (note !== NOTES_BACK[2].label) {
    const named = bestMatch(note, known, (id) => FACTS[id].words, 1);
    if (named && !inAd.has(named) && tokens(note).length > 1) return fact(named)!;
    if (strict(note)) return fact(topic === about || /\b(walt|told|said|says|facts?|true|truth|real)\b/i.test(note) ? about : undefined) ?? nice();
  }
  const other = shuffle(TRICKS.filter(({ id, about: topic, text }) => id !== line.trick && !topic && !texts.has(dress(style, text)) && !lines.some(({ trick }) => trick === id)), seed + lines.length + note.length)[0];
  return trickLine(other, style);
};

/** What Walt says on the phone about one line, and what you learn from it. */
export const phone = (line: AdLine): { said: Said[]; learn?: FactId } => {
  if (line.from in FACTS) return { said: ['yes', 'bye'] };
  if (line.from === 'taste' || line.from === 'you') return { said: ['nice', 'bye'] };
  const about = topicOf(line);
  if (about === 'cold' || /\b(warm|cos[yi])/i.test(line.text)) return { said: ['warm', 'bye'], learn: 'cold' };
  if (about && about !== 'film') return { said: ['wrong', about], learn: about };
  return { said: ['no', 'bye'] };
};

/** Ledger only counts what can be counted. */
export const tally = (lines: AdLine[], known: FactId[]) => {
  const all = lines.map(({ text }) => text).join(' ');
  const numbers = lines.flatMap(({ text }) => numbersIn(text)), real = trueNumbers(known);
  return { words: all.split(/\s+/).filter(Boolean).length, numbers: numbers.length, strange: numbers.filter((number) => !real.has(number)).length, shouts: (all.match(/!/g) ?? []).length };
};

export type Mark = 'said' | 'extra' | 'taste';
export const MARKS: Record<Mark, string> = { said: 'Walt said that', extra: 'Nobody said that', taste: 'Just a nice word' };

export interface AdRun {
  id: string;
  seed: number;
  started: number;
  scene: 'meet' | 'brief' | 'choose' | 'check' | 'decide' | 'friday';
  /** Inventions of the last game, so this one brings others. */
  skip: string[];
  asked: FactId[];
  known: FactId[];
  /** The brief as far as you got with it. */
  draft: Partial<AdBrief>;
  brief: AdBrief | null;
  ads: Ad[];
  picked: number | null;
  /** The ad as it is now. */
  lines: AdLine[];
  marks: Record<string, Mark>;
  /** Lines that are not in the ad any more, where they stood, and how they went. */
  gone: { line: AdLine; mark: Mark | null; at: number; how: 'cut' | 'sent' }[];
  /** The one line you called Walt about. */
  called: string | null;
  counted: boolean;
  /** Does the ad say that it is cold? */
  tells: boolean | null;
  why: string;
  board: string;
  boardOwn: boolean;
}

export const newAd = (id: string, seed: number, skip: string[], now: number): AdRun => ({
  id, seed, started: now, scene: 'meet', skip, asked: [], known: ['film'], draft: {}, brief: null, ads: [], picked: null, lines: [], marks: {}, gone: [], called: null, counted: false, tells: null, why: '', board: '', boardOwn: false,
});
export const styleOf = (run: AdRun): Style => run.ads[run.picked ?? 0]?.style ?? 'warm';

/** The board over the door: three rows of twelve letters. */
export const ROWS = 3, ACROSS = 12;
export const BOARD_MOST = 30;
export const boardRows = (text: string): string[] | null => {
  const rows: string[] = [];
  for (const word of text.toUpperCase().replace(/[^A-Z0-9 .,!?'&:$-]/g, '').split(/\s+/).filter(Boolean)) {
    if (word.length > ACROSS) return null;
    const last = rows.at(-1);
    if (last && `${last} ${word}`.length <= ACROSS) rows[rows.length - 1] = `${last} ${word}`;
    else rows.push(word);
  }
  return rows.length <= ROWS ? rows : null;
};
export const boardIdeas = ({ known, brief }: Pick<AdRun, 'known' | 'brief'>): string[] => {
  const own: Record<ReaderId, string> = {
    families: known.includes('price') ? 'Children pay 2 dollars' : 'A ghost for the children',
    fans: known.includes('piano') ? 'Real piano. Real ghost.' : 'Old film. Old ghost.',
    alone: known.includes('tea') ? 'Tea, a film and a ghost' : 'Come in. Sit down.',
  };
  return ['The last tram home', own[brief?.reader ?? 'fans'], 'A ghost drives on Friday'];
};
/** What the board promises and nobody said. Here a number alone is no promise. */
export const boardClaims = (text: string, known: FactId[]) => invented(text, known).filter((bit) => !/^\d/.test(bit) || /\$|\bat\b|seat|dollar|cent\b|\bpm\b|clock|%|guest|prize/i.test(text));
