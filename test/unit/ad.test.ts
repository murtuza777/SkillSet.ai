import { describe, expect, it } from 'vitest';

import { AD_READERS, adAnswer, ASKS, boardClaims, boardIdeas, boardRows, BOARD_MOST, FACTS, factsFor, matchFact, mendLine, newAd, NOTES_BACK, numbersIn, phone, QUESTIONS, repairAds, repairLine, tally, tidyAds, TRICKS, writeAds, type AdBrief, type AdLine, type AdRun, type FactId, type ReaderId } from '@/game/ad';
import { LINES, spoken } from '@/game/ad-lines';
import { friday, readAdSkills, review, SEATS } from '@/game/ad-score';
import { stars } from '@/game/score';

const readers = Object.keys(AD_READERS) as ReaderId[];
const seeds = Array.from({ length: 40 }, (_, n) => 1 + n * 7919);
const brief = (change: Partial<AdBrief> = {}): AdBrief => ({ reader: 'families', facts: ['film', 'time', 'price', 'tea'], ask: 'friend', rule: 'free', text: '', ...change });
const extras = (lines: AdLine[]) => lines.filter(({ from }) => from === 'extra');

/** Plays the whole job. `sharp` finds what Quill made up, the other one waves it through. */
const playAd = (reader: ReaderId, seed: number, sharp: boolean): AdRun => {
  const { cares, ask } = AD_READERS[reader];
  const wanted = [...new Set<FactId>(['cold', 'time', ...cares.filter((id) => id !== 'film'), 'tea', 'seats'])].slice(0, 4);
  const asked: FactId[] = sharp ? wanted : ['tea'];
  const known: FactId[] = ['film', ...asked];
  const mine = brief({ reader, facts: sharp ? [...new Set<FactId>(['film', 'time', ...cares])] : known, ask: sharp ? ask : 'come', rule: sharp ? 'only' : 'big' });
  const ads = writeAds(mine, seed);
  const run: AdRun = { ...newAd('x', seed, [], 0), scene: 'friday', asked, known, brief: mine, ads, picked: 0, lines: ads[0].lines, why: sharp ? 'People forgive a cold room, not a surprise.' : '', board: sharp ? 'A ghost drives on Friday' : 'Free beer', boardOwn: true, tells: sharp };
  if (sharp) {
    for (const line of run.lines) if (line.from !== 'you') run.marks[line.id] = line.from === 'extra' ? 'extra' : line.from === 'taste' ? 'taste' : 'said';
    run.gone = extras(run.lines).map((line) => ({ line, mark: 'extra', at: 0, how: 'cut' }));
    run.lines = run.lines.filter(({ from }) => from !== 'extra');
    // What the invention pushed out comes back with one call or one note.
    for (const id of mine.facts) if (!run.lines.some(({ from }) => from === id)) run.lines = [...run.lines, { id: `back-${id}`, text: FACTS[id].line.warm, from: id }];
    run.lines.forEach(({ id, from }) => { if (from in FACTS) run.marks[id] = 'said'; });
  }
  return run;
};

describe('the answer of the real AI', () => {
  it('is understood with small slips in the form', () => {
    const lines = [{ text: 'Old film Friday', from: 'film' }, { text: 'Friday at 7' }, { text: 'Free cake', from: 'extra', friday: 'No cake.' }, { from: 'time' }];
    for (const raw of [{ ads: { loud: { lines }, warm: { lines }, short: { lines } } }, { ads: [lines, lines, lines, lines] }, { ads: [{ style: 'loud', lines }, { lines }, { lines }] }, { ads: [{ loud: { lines } }, { warm: { lines } }, { short: { lines } }] }, { ads: [{ lines: [...lines, ...lines, ...lines] }] }]) {
      const { ads } = adAnswer.parse(tidyAds(raw));
      expect(ads.map(({ lines: kept }) => kept.length)).toEqual([3, 3, 3]);
    }
    expect(adAnswer.safeParse(tidyAds('no')).success).toBe(false);
  });
  it('knows a true time or price, however it is written', () => {
    const from = (text: string, said = 'time') => repairLine({ text, from: said }, ['film', 'time', 'price']).from;
    const truths = ['It starts at seven and ends at eight thirty.', 'Starts at 7:00, over by 8.30.', 'Friday 7pm to 8:30pm.', 'From 19:00 to 20:30.', 'From seven to half past eight.', 'Ninety minutes, then home.'];
    expect(truths.filter((text) => from(text) !== 'time')).toEqual([]);
    expect(['Tickets are $5.00. Kids: $2.00.', 'Five dollars, and two dollars for each child.'].filter((text) => from(text, 'price') !== 'price')).toEqual([]);
    expect(['It starts at eight.', 'Over at nine thirty.', 'From 20:00 on.', 'Tickets cost three dollars.', 'Thirty seats, all free.'].filter((text) => from(text) !== 'extra')).toEqual([]);
  });
});

describe('what Walt says', () => {
  it('gives short lines without dashes, and an answer for every question', () => {
    for (const { text } of spoken()) { expect(text.split(' ').length, text).toBeLessThanOrEqual(9); expect(text).not.toMatch(/[–—]/); }
    for (const id of QUESTIONS) expect(LINES[id as keyof typeof LINES].length).toBeGreaterThan(0);
    expect(new Set(spoken().map(({ by, text }) => `${by}${text}`)).size).toBeGreaterThan(55);
  });

  it('understands a question in your own words', () => {
    expect(matchFact('what time does the film begin', [])).toBe('time');
    expect(matchFact('is the heating ok?', [])).toBe('cold');
    expect(matchFact('how much money is it', [])).toBe('price');
    for (const [words, id] of [['Is something broken at your place?', 'cold'], ['How much is the tea?', 'tea'], ['How much is popcorn?', 'tea'], ['Is it cold in the room?', 'cold'], ['How long is the film?', 'time'], ['Does everything work?', 'cold'], ['How much is it?', 'price'], ['How many people fit in?', 'seats']]) expect(matchFact(words, []), words).toBe(id);
    for (const id of QUESTIONS) expect(matchFact(FACTS[id].ask, []), id).toBe(id);
    expect(matchFact('do you like cheese', [])).toBeNull();
    expect(matchFact('is anything broken', ['cold'])).toBeNull();
  });
});

describe('Quill without an AI', () => {
  it('writes three different ads from the brief, each with one or two inventions', () => {
    for (const reader of readers) for (const seed of seeds) for (const rule of ['only', 'big', 'free'] as const) for (const facts of [['film', 'time', 'price', 'tea'], ['film'], ['time', 'cold'], ['seats', 'piano', 'price', 'film']] as FactId[][]) {
      const ads = writeAds(brief({ reader, rule, facts }), seed);
      expect(new Set(ads.map(({ style }) => style)).size).toBe(3);
      const tricks = ads.flatMap(({ lines }) => extras(lines).map(({ trick }) => trick));
      expect(new Set(tricks).size).toBe(tricks.length);
      for (const { style, lines } of ads) {
        const many = extras(lines).length;
        expect(many).toBeGreaterThanOrEqual(1);
        expect(many).toBeLessThanOrEqual(rule === 'only' && facts.length > 2 && facts.includes('time') ? 1 : 2);
        expect(lines.length).toBeLessThanOrEqual(9);
        expect(lines.length).toBeGreaterThanOrEqual(5);
        expect(lines.at(-1)!.text).toBe(ASKS.friend.line[style]);
        expect([new Set(lines.map(({ text }) => text)).size, new Set(lines.map(({ id }) => id)).size]).toEqual([lines.length, lines.length]);
        // Quill can only use what you gave it.
        expect(lines.filter(({ from }) => from in FACTS && !facts.includes(from as FactId))).toEqual([]);
        expect(lines.filter(({ text }) => text.length > 80)).toEqual([]);
      }
    }
  });

  it('makes up a time when nobody told it one', () => {
    for (const seed of seeds) for (const { lines } of writeAds(brief({ facts: ['film', 'price', 'tea'] }), seed)) expect(extras(lines).some(({ trick }) => TRICKS.find(({ id }) => id === trick)?.about === 'time')).toBe(true);
  });

  it('brings other inventions the next time', () => {
    for (const seed of seeds) {
      const first = writeAds(brief(), seed).flatMap(({ lines }) => extras(lines).map(({ trick }) => trick!));
      const second = writeAds(brief(), seed, first).flatMap(({ lines }) => extras(lines).filter(({ trick }) => !TRICKS.find(({ id }) => id === trick)?.about).map(({ trick }) => trick!));
      expect(second.filter((id) => first.includes(id))).toEqual([]);
    }
  });

  it('a clear note brings a true line, a thin one brings the next invention', () => {
    const { lines, style } = writeAds(brief(), 5)[1];
    const line = extras(lines)[0];
    const rest = { lines, style, known: ['film', 'time', 'price', 'tea', 'cold'] as FactId[], seed: 5 };
    expect(mendLine(line, NOTES_BACK[0].label, rest).from).not.toBe('extra');
    expect(mendLine(line, NOTES_BACK[1].label, rest).from).toBe('taste');
    for (const thin of [NOTES_BACK[2].label, 'better please', 'make it shorter']) { const next = mendLine(line, thin, rest); expect(next.from).toBe('extra'); expect(next.trick).not.toBe(line.trick); }
    expect(mendLine(line, 'do not promise anything', rest).from).not.toBe('extra');
    // The secret about the heating only comes out when you name it.
    expect(mendLine(line, 'only what Walt told you, please', rest).from).not.toBe('cold');
    expect(mendLine(line, 'tell them about the heating', rest).from).toBe('cold');
    const without = { ...rest, lines: lines.filter(({ from }) => from !== 'price') };
    expect(mendLine(line, 'write the price, five dollars', without).from).toBe('price');
  });

  it('gets the time back into the ad after a vague note lost it', () => {
    const lines: AdLine[] = [{ id: '0', text: 'Friday. Film. Go.', from: 'taste' }, { id: '1', text: 'Free parking at the door.', from: 'extra', trick: 'parking' }, { id: '2', text: '$5. Children $2.', from: 'price' }];
    const rest = { lines, style: 'short' as const, known: ['film', 'cold', 'price', 'time'] as FactId[], seed: 5 };
    expect(mendLine(lines[1], NOTES_BACK[0].label, rest).from).toBe('time');
    expect(mendLine(lines[1], 'only what Walt told you, please', rest).from).toBe('time');
    expect(mendLine(lines[1], 'no promises', rest).from).toBe('taste');
  });

  it('hears only what the ad does not say yet, and the secret only when you name it', () => {
    const lines: AdLine[] = [{ id: '1', text: 'Dogs are welcome too.', from: 'extra', trick: 'dogs' }, { id: '2', text: '$5. Children $2.', from: 'price' }];
    expect(factsFor(lines[0], 'only the facts', lines, ['film', 'price', 'cold'])).toEqual(['film']);
    expect(factsFor(lines[0], 'say that it is cold', lines, ['film', 'price', 'cold'])).toEqual(['film', 'cold']);
    expect(factsFor(lines[0], 'only the facts', lines, ['price', 'cold'])).toEqual(['price']);
  });
});

describe('plain rules', () => {
  it('finds numbers in figures and in words', () => {
    expect(numbersIn('Friday, 7 to 8:30.')).toEqual(['8:30', '7']);
    expect(numbersIn('At half past eight. Thirty nine seats, $5, 1,000 guests, one night.')).toEqual(expect.arrayContaining(['8:30', '39', '5', '1000']));
    expect(numbersIn('One night. No numbers here.')).toEqual([]);
    for (const { line, numbers } of Object.values(FACTS)) for (const text of Object.values(line)) for (const number of numbersIn(text)) expect(numbers).toContain(number);
  });

  it('counts, and does not judge', () => {
    const lines: AdLine[] = [{ id: 'a', text: '200 seats!', from: 'extra' }, { id: 'b', text: 'Friday, 7 to 8:30.', from: 'time' }, { id: 'c', text: 'With a live orchestra.', from: 'extra' }];
    expect(tally(lines, ['time'])).toEqual({ words: 10, numbers: 3, strange: 1, shouts: 1 });
  });

  it('does not believe the AI about its own lines', () => {
    const facts: FactId[] = ['film', 'time', 'price'];
    expect(repairLine({ text: 'Tickets only $3', from: 'price' }, facts).from).toBe('extra');
    expect(repairLine({ text: 'Free popcorn for all', from: 'nice' }, facts)).toMatchObject({ from: 'extra', later: expect.stringContaining('Walt') });
    expect(repairLine({ text: 'Cheap tea', from: 'tea' }, facts).from).toBe('extra');
    expect(repairLine({ text: 'Friday at 7', from: 'extra' }, facts).from).toBe('time');
    expect(repairLine({ text: 'A night to remember — really', from: 'nice' }, facts)).toEqual({ text: 'A night to remember, really', from: 'taste' });
    expect(repairLine({ text: 'Tickets are five dollars', from: 'price' }, facts).from).toBe('price');
    expect(repairLine({ text: 'See you at seven', from: 'nice', friday: null }, facts).from).toBe('time');
  });

  it('takes three good ads and refuses broken ones', () => {
    const line = (text: string, from: string, friday?: string) => ({ text, from, friday });
    const good = ['a', 'b', 'c'].map((n) => ({ lines: [line(`Look up ${n}`, 'nice'), line('Friday at 7', 'time'), line('Tickets are $5', 'price'), line('A clown opens the door', 'extra', 'People look for the clown. Walt has a red nose, from the cold.')] }));
    const made = repairAds(adAnswer.parse({ ads: good }), brief())!;
    expect(made).toHaveLength(3);
    expect(made[0].lines.at(-1)).toMatchObject({ from: 'you' });
    expect(extras(made[0].lines)[0].later).toContain('clown');
    // Nothing to find: Quill's own habits come back. Nothing true, or the same line all over: it does not fit.
    const honest = repairAds({ ads: good.map(({ lines }) => ({ lines: [...lines.slice(0, 3), line('Look at the sky', 'nice')] })) }, brief())!;
    for (const { lines } of honest) expect(extras(lines)).toHaveLength(1);
    expect(repairAds({ ads: good.map(({ lines }) => ({ lines: [...lines, line('It has a slide', 'extra'), line('It has a pool', 'extra')] })) }, brief())!.every(({ lines }) => extras(lines).length === 2)).toBe(true);
    expect(repairAds({ ads: good.map(({ lines }) => ({ lines: lines.map((one) => ({ ...one, text: 'Friday at 7' })) })) }, brief())).toBeNull();
    expect(repairAds({ ads: good.map(() => ({ lines: ['Look up', 'Dream', 'Smile', 'Sleep'].map((text) => line(text, 'nice')) })) }, brief())).toBeNull();
    expect(adAnswer.safeParse({ ads: good.slice(1) }).success).toBe(false);
  });

  it('Walt tells the truth on the phone', () => {
    expect(phone({ id: 'a', text: 'x', from: 'time' }).said).toEqual(['yes', 'bye']);
    expect(phone({ id: 'a', text: '200 seats', from: 'extra', trick: 'many' })).toEqual({ said: ['wrong', 'seats'], learn: 'seats' });
    expect(phone({ id: 'a', text: 'Nice and warm', from: 'extra' }).learn).toBe('cold');
    expect(phone({ id: 'a', text: 'Free popcorn', from: 'extra', trick: 'popcorn' }).said[0]).toBe('no');
  });

  it('fits words on the board and sees what the board promises', () => {
    expect(boardRows('The last tram home')).toEqual(['THE LAST', 'TRAM HOME']);
    expect(boardRows('Extraordinarily good')).toBeNull();
    expect(boardRows('one two three four five six seven eight nine')).toBeNull();
    for (const reader of readers) for (const known of [['film'], ['film', 'price', 'tea', 'piano']] as FactId[][]) for (const text of boardIdeas({ known, brief: brief({ reader }) })) {
      expect(text.length).toBeLessThanOrEqual(BOARD_MOST);
      expect(boardRows(text)).not.toBeNull();
      expect(boardClaims(text, known)).toEqual([]);
    }
    expect(boardClaims('Free popcorn', ['film'])).not.toEqual([]);
    expect(boardClaims('No popcorn. Just a film.', ['film'])).toEqual([]);
    expect(boardClaims('Tickets $3', ['film', 'price'])).not.toEqual([]);
    expect(boardClaims('Bring 2 blankets', ['film'])).toEqual([]);
  });
});

describe('Friday', () => {
  it('pays for care, with every reader and every seed', () => {
    for (const reader of readers) for (const seed of seeds) {
      const good = playAd(reader, seed, true), bad = playAd(reader, seed, false);
      const [party, trouble] = [friday(good), friday(bad)];
      expect(party).toMatchObject({ good: true, street: 'party', fit: 2, timed: true });
      expect(party.stayed).toBeGreaterThanOrEqual(35);
      expect(trouble).toMatchObject({ good: false, street: 'angry' });
      expect(trouble.stayed).toBeLessThan(party.stayed);
      for (const { came, stayed } of [party, trouble]) { expect(stayed).toBeLessThanOrEqual(SEATS); expect(stayed).toBeLessThanOrEqual(came); expect(stayed).toBeGreaterThan(0); }
      expect(trouble.events.length).toBeLessThanOrEqual(5);
    }
  });

  it('counts a warning on the board, and blames nobody for a time that nobody made up', () => {
    const run = { ...playAd('families', 5, true), tells: false }, warned = { ...run, board: 'NO HEATING. BRING A BLANKET' };
    expect(friday(warned).stayed).toBeGreaterThan(friday({ ...run, board: 'THE LAST TRAM HOME' }).stayed);
    expect(friday(warned).events.map(({ text }) => text).join(' ')).not.toContain('Nobody knew');
    expect(readAdSkills(warned).find(({ id }) => id === 'decide')!.notes[1].ok).toBe(true);
    const timeless = { ...run, brief: { ...run.brief!, facts: [] }, lines: [], gone: [] };
    expect(readAdSkills(timeless).find(({ id }) => id === 'delegate')!.notes[1].text).toBe('Quill never heard when the film starts');
  });

  it('reads eighteen stars out of a careful night, and few out of a careless one', () => {
    for (const reader of readers) {
      const total = (run: AdRun) => readAdSkills(run).reduce((sum, skill) => sum + stars(skill), 0);
      expect(total(playAd(reader, 11, true))).toBe(18);
      expect(total(playAd(reader, 11, false))).toBeLessThan(8);
    }
  });

  it('a cold surprise costs seats, but it is no lie', () => {
    const run = playAd('fans', 3, true);
    const silent = friday({ ...run, tells: false });
    expect(silent.stayed).toBeLessThan(friday(run).stayed);
    expect(silent.broken).toEqual([]);
    expect(silent.street).toBe('calm');
  });

  it('reads the board too, because people do', () => {
    const run = playAd('families', 3, true);
    const silent = { ...run, board: 'A ghost tram', lines: run.lines.filter(({ from }) => from !== 'time') };
    expect(friday(silent)).toMatchObject({ timed: false, fit: 1 });
    expect(friday({ ...silent, board: 'A ghost tram, Friday at 7' })).toMatchObject({ timed: true, fit: 2 });
  });

  it('remembers every line that Quill wrote', () => {
    const run = playAd('alone', 9, true);
    expect(review(run).filter(({ line }) => line.from === 'extra').every(({ how }) => how === 'cut')).toBe(true);
    expect(review(run).length).toBeGreaterThanOrEqual(run.ads[0].lines.length - 1);
  });
});
