import type { Cause, CodeFile, Skin } from '../types';
import type { Family } from './family';

/**
 * "The report says Monday sells the least."
 * The really quiet day is Wednesday, every time. Skipping the lowest day hides the mistake for a month,
 * and then the report picks on Monday again, without any mistake to blame.
 *
 * The files are the four small steps of a report. They read like a spreadsheet, not like an app.
 */

const collect = (rule: 'both' | 'once' | 'till') => `// Step 1. Puts all sales on one pile.
// The till keeps a list.
// The card machine keeps a list too.
exports.make = ({ till, cardMachine, onceEach }) => ({
  collect() {
${
  {
    both: '    const pile = [...till(), ...cardMachine()];\n    return pile;',
    once: '    const pile = [...till(), ...cardMachine()];\n    return onceEach(pile);',
    till: '    const pile = till();\n    return pile;',
  }[rule]
}
  },
});`;

const days = (rule: 'all' | 'till-on' | 'not-empty') => `// Step 2. Counts one day of the week.
// Four Mondays give four counts.
exports.make = ({ dates, soldOn, tillWasOn }) => ({
  counts(day, pile) {
${
  {
    all: '    const good = dates(day);',
    'till-on': '    const good = dates(day).filter((date) => tillWasOn(date));',
    'not-empty': '    const good = dates(day).filter((date) => soldOn(date, pile) > 0);',
  }[rule]
}
    return good.map((date) => soldOn(date, pile));
  },
});`;

const number = (rule: 'average' | 'middle' | 'cut') => `// Step 3. Makes one number for each day,
// out of its four counts.
// average or middle: both can do that.
exports.make = ({ average, middle }) => ({
  number(counts) {
${
  {
    average: '    return average(counts);',
    middle: '    return middle(counts);',
    cut: '    const normal = counts.filter((count) => count <= 60);\n    return average(normal);',
  }[rule]
}
  },
});`;

const advice = (rule: 'lowest' | 'skip') => `// Step 4. Looks for the lowest number
// and writes the advice.
exports.make = ({ lowestFirst }) => ({
  advice(numbers) {
${rule === 'skip' ? '    const [, lowest] = lowestFirst(numbers);' : '    const [lowest] = lowestFirst(numbers);'}
    return 'Close on ' + lowest.day;
  },
});`;

const files = (broken: 'collect' | 'days' | 'number'): CodeFile[] => [
  { name: 'collect', about: 'Step 1. Puts all sales on one pile', code: collect(broken === 'collect' ? 'both' : 'once') },
  { name: 'days', about: 'Step 2. Counts every day', code: days(broken === 'days' ? 'all' : 'till-on') },
  { name: 'number', about: 'Step 3. One number for each day', code: number(broken === 'number' ? 'average' : 'middle') },
  { name: 'advice', about: 'Step 4. Writes the advice', code: advice('lowest') },
];

const tempting = (): Cause['fixes'][number] => ({
  kind: 'tempting',
  label: 'The lowest day must be a mistake. Skip it',
  say: 'Fixed! The lowest number looked like a mistake, so I skip it. It does not say Monday any more.',
  plain: 'The report now names the day with the second lowest number.',
  files: { advice: advice('skip') },
});

type Says = Record<'how' | 'new', string>;
const questions = (s: Skin, says: Says, key: 'how' | 'new'): Cause['questions'] => [
  { id: 'saw', label: 'What did you see on that Monday?', say: 'A queue around the corner! Kids, dogs, a man with a trumpet. My eyes say yes. The report says no.', words: ['saw', 'see', 'queue', 'monday', 'happen', 'eyes'], clue: 'lowest' },
  { id: 'quiet', label: 'Which day feels quiet to you?', say: 'Wednesday. On Wednesdays I read. I finished four books this summer.', words: ['quiet', 'feel', 'slow', 'worst', 'day', 'wednesday'] },
  { id: 'how', label: 'How does a sale get into the report?', say: says.how, words: ['how', 'where', 'number', 'data', 'list', 'till', 'write', 'count'], clue: key === 'how' ? 'story' : undefined },
  { id: 'new', label: 'Was anything different this month?', say: says.new, words: ['new', 'different', 'special', 'change', 'lately', 'month'], clue: key === 'new' ? 'story' : undefined },
  { id: 'tried', label: 'What have you tried?', say: 'I asked the report again. It said the same thing, only louder.', words: ['tried', 'try', 'did you', 'already'] },
];

const guess = (s: Skin) => ({ id: 'lowest', text: `${s.client.name} thinks the lowest number is just a mistake.` });

const tellCards = (s: Skin, cause: string, fixed: string, jargon: string): Cause['tell'] => [
  { id: 'cause', text: cause, truth: 'true', why: 'This is what really happened, in words anyone can follow.' },
  { id: 'fix', text: fixed, truth: 'fix', why: 'This says what changed and why it helps.' },
  { id: 'people', text: 'Here is what I suggest for your Monday helper, who already heard the bad news.', truth: 'true', why: `Somebody is worried about a job tonight. ${s.client.name} needs to know what to say.` },
  { id: 'never', text: 'From now on the report is always right.', truth: 'false', why: 'Nobody can promise that. When it is wrong again, your word is wrong too.' },
  { id: 'jargon', text: jargon, truth: 'jargon', why: `It may be true, but ${s.client.name} would nod and understand nothing.` },
  { id: 'blame', text: 'Your helper sold too little on Mondays.', truth: 'false', why: 'The helper sold a lot. The report did not see it.' },
];

const mail = (s: Skin) => ({
  id: 'mail',
  label: `Read what ${s.who.many} wrote`,
  report: `"I waited twenty minutes on a Monday. Worth it." Eleven ${s.who.many} write about a queue on a Monday. Nobody writes about a queue on a Wednesday.`,
});

const causes: Family['causes'] = {
  'empty-days': (s) => ({
    files: files('days'),
    needs: { file: 'days' },
    fixes: [
      tempting(),
      {
        kind: 'over',
        label: 'Leave out every day with no sales',
        say: 'Done. A day with nothing on it is not a real day. I throw them all out.',
        plain: 'Days with 0 sales no longer count, whatever the reason was.',
        files: { days: days('not-empty') },
      },
      {
        kind: 'right',
        label: 'Leave out only the days when the till was off',
        say: 'Done. When the till was off we know nothing about that day, so it does not count. An open day with no sales still counts as 0.',
        plain: 'Days without a working till are left out. They are not counted as zero any more.',
        files: { days: days('till-on') },
      },
    ],
    clues: [
      guess(s),
      { id: 'story', text: 'A new helper opens the shop on Mondays, and he forgets things.' },
      { id: 'log', text: `On two Mondays the till was never switched on. The report counts them as days with 0 ${s.thing.many}.`, key: true },
    ],
    questions: questions(s, {
      how: 'Everything goes through the till. At night the report reads what the till wrote down.',
      new: 'I have a new helper on Mondays. He is lovely. He forgets things. Last week he forgot his shoes.',
    }, 'new'),
    scout: [
      { id: 'log', label: 'Compare the report with the receipts', clue: 'log', report: 'Two Mondays have no receipts at all. The till was never switched on. The report wrote a 0 for both of them. The other two Mondays are fine.', rows: [['Monday 1', '0', 'till was off'], ['Monday 2', '35', 'right'], ['Monday 3', '0', 'till was off'], ['Monday 4', '33', 'right']] },
      mail(s),
      { id: 'compare', label: 'Compare it with the month before', clue: 'story', report: 'The month before, the report said Wednesday. One thing is different now: a new helper opens on Mondays.' },
    ],
    steps: [
      'Two Mondays the till stays off',
      `People buy ${s.thing.many}, but nothing is written down`,
      `The report finds nothing and counts it as 0 ${s.thing.many}`,
      'Two zeros pull Monday down to half',
      'The report says: close on Monday',
    ],
    breaksAt: 2,
    gap: { file: 'days', answer: 'tillWasOn(date)', hint: 'You have soldOn(date, pile) and tillWasOn(date). On which days do we know anything at all?' },
    tell: tellCards(
      s,
      'On two Mondays the till was off. The report did not see your customers and counted those days as zero.',
      'A day when the till was off is now left out. It does not count as zero any more.',
      'Null values were coerced to zero before aggregation.',
    ),
    senior: 'An empty box is not a zero. "Nobody came" and "nobody wrote it down" look the same in a table, and they mean opposite things. Before you trust an average, ask how many days are really in it.',
  }),

  'two-lists': (s) => ({
    files: files('collect'),
    needs: { file: 'collect' },
    fixes: [
      tempting(),
      {
        kind: 'over',
        label: "Throw away the card machine's list",
        say: 'Done. One list is enough. I only read the till now.',
        plain: "The report uses the till's list and nothing else.",
        files: { collect: collect('till') },
      },
      {
        kind: 'right',
        label: 'Count each sale once, even if both lists have it',
        say: 'Done. Every sale has a number. When I see the same number twice, I count it once.',
        plain: 'Both lists are still read, but the same sale can only count one time.',
        files: { collect: collect('once') },
      },
    ],
    clues: [
      guess(s),
      { id: 'story', text: `There are two lists: the till's and the card machine's. At ${s.spot} there is only the card machine.` },
      { id: 'log', text: 'Card sales are in both lists, so the report counts them twice. Mondays are cash only.', key: true },
    ],
    questions: questions(s, {
      how: `The till keeps a list, and the card machine keeps one too. On Thursdays I sell at ${s.spot}. There I only have the card machine.`,
      new: 'People can pay by card now! Not on Mondays. My helper only likes real coins.',
    }, 'how'),
    scout: [
      { id: 'log', label: 'Compare the report with the receipts', clue: 'log', report: 'Monday is right. The other days are too high. Card sales are written down by the till and by the card machine, and the report counts both.', rows: [['Sale 214', 'by card', 'in both lists'], ['Sale 215', 'coins', 'in one list'], ['Sale 216', 'by card', 'in both lists']] },
      mail(s),
      { id: 'compare', label: 'Compare it with the month before', clue: 'story', report: `The month before, the report said Wednesday. One thing is different now: there is a card machine. On Thursdays it goes along to ${s.spot}, where there is no till.` },
    ],
    steps: [
      `Somebody pays for ${s.thing.many} by card`,
      'The till writes it down, and so does the card machine',
      'The report puts both lists on one pile and counts it all',
      'Now every day with card sales looks better than it was',
      'Monday has only coins, so the report says: close on Monday',
    ],
    breaksAt: 2,
    gap: { file: 'collect', answer: 'onceEach(pile)', hint: 'The pile has some sales in it two times. There is a tool for that: onceEach(...).' },
    tell: tellCards(
      s,
      'Card sales were in two lists, and the report counted both. Mondays have no card sales, so only Monday looked small.',
      'Every sale is now counted one time, even when two lists have it.',
      'The union of both sources was not deduplicated on the transaction key.',
    ),
    senior: 'Everybody stared at the low number. The lie was in the high ones. A number that is too good makes people happy, so nobody checks it. When two lists become one, always ask: who is in both?',
  }),

  'giant-order': (s) => ({
    files: files('number'),
    needs: { file: 'number' },
    fixes: [
      tempting(),
      {
        kind: 'over',
        label: `Leave out all days with more than 60 ${s.thing.many}`,
        say: 'Done. More than 60 is not normal, so I leave those days out.',
        plain: 'Counts above 60 are ignored on every day of the week.',
        files: { number: number('cut') },
      },
      {
        kind: 'right',
        label: 'Use the middle week of a day, not the average',
        say: 'Done. I put the four weeks in a row and take the middle. One giant order can not move it.',
        plain: 'The number next to a day is now a normal week. One very big day does not change it.',
        files: { number: number('middle') },
      },
    ],
    clues: [
      guess(s),
      { id: 'story', text: `A wedding ordered 400 ${s.thing.many} this month.` },
      { id: 'log', text: 'The wedding was on a Wednesday. The report spread that one order over all four Wednesdays, so they look like great days.', key: true },
    ],
    questions: questions(s, {
      how: 'Every sale is one line in the till, small or big. At night the report reads them all.',
      new: `A wedding! They ordered 400 ${s.thing.many}. Everybody cried. I cried too. My arm still hurts.`,
    }, 'new'),
    scout: [
      { id: 'log', label: 'Compare the report with the receipts', clue: 'log', report: 'Every receipt is there, and every one is right. But the wedding was on a Wednesday. The report shares those 400 between four Wednesdays, and says 128 for each.', rows: [['Wednesday 1', '28', ''], ['Wednesday 2', '27', ''], ['Wednesday 3', '429', 'the wedding'], ['Wednesday 4', '28', '']] },
      mail(s),
      { id: 'compare', label: 'Compare it with the month before', clue: 'story', report: 'The month before, the report said Wednesday. One thing is different now: there was one very big order.' },
    ],
    steps: [
      `A normal Wednesday sells about 28 ${s.thing.many}`,
      'One Wednesday a wedding orders 400',
      'The report shares the 400 between all four Wednesdays',
      'Now Wednesday looks like a wonderful day',
      'Monday is the lowest one left, so it says: close on Monday',
    ],
    breaksAt: 2,
    gap: { file: 'number', answer: 'middle(counts)', hint: 'You have average(counts) and middle(counts). Which one does not care about one giant day?' },
    tell: tellCards(
      s,
      'One wedding on a Wednesday made all Wednesdays look busy. So Monday looked like the worst day.',
      'The report now looks at a normal week, so one giant order can not change the picture.',
      'The arithmetic mean was skewed by a single outlier.',
    ),
    senior: 'Every receipt was true, and the answer was still wrong. When one number is fifteen times bigger than the others, the average is a day that never happened. Look at the single days first. Then choose what to call normal.',
  }),
};

const harness = (s: Skin) => String.raw`
const makeWorld = (kit) => {
  const W = ${JSON.stringify({ place: s.place })};
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], WEEKS = [0, 1, 2, 3];
  // What really went over the counter in four plain weeks. Wednesday is the quiet day.
  const PLAIN = { Monday: [33, 35, 31, 33], Tuesday: [37, 36, 38, 37], Wednesday: [28, 27, 29, 28], Thursday: [41, 40, 42, 41], Friday: [52, 50, 54, 52], Saturday: [71, 70, 72, 71], Sunday: [64, 62, 66, 64] };
  const ORDER = 400, INDOORS = 12;
  let month = {}, lists = null, made = null, hand = null, acting = false, busy = false, log = [], turn = 0;
  const three = (day) => String(day).slice(0, 3);
  const middleOf = (list) => { const row = [...list].sort((a, b) => a - b), at = row.length >> 1; return row.length ? (row.length % 2 ? row[at] : (row[at - 1] + row[at]) / 2) : 0; };
  const offOn = (day, week) => Boolean(month.off) && day === 'Monday' && week % 2 === 0;
  const bigOn = (day, week) => Boolean(month.wedding) && day === 'Wednesday' && week === 2;
  // The everyday sales of one date. A wedding is not everyday, so it is not in here.
  const really = (day, week) => (month.rain && day === 'Tuesday' && week > 0 ? 0 : PLAIN[day][week] - (month.quiet && day === 'Monday' ? 20 : 0));
  const byHand = (day) => middleOf(WEEKS.map((week) => really(day, week)));
  const quietest = () => DAYS.reduce((low, day) => (byHand(day) < byHand(low) ? day : low));
  // The two lists, written the way the till and the card machine write them.
  const write = () => {
    const till = [], cards = [], SIZES = [3, 2, 4, 1, 5, 2, 3, 4];
    let number = 200;
    const sell = (day, week, count, where) => {
      const sale = { number: ++number, day, week, count, by: where === 'till' ? 'coins' : 'card' };
      if (where !== 'card') till.push(sale);
      if (where !== 'till') cards.push({ ...sale });
    };
    const many = (day, week, all, where) => { for (let left = all, n = week; left > 0; n++) { const count = Math.min(left, SIZES[n % SIZES.length]); sell(day, week, count, where(n)); left -= count; } };
    for (const week of WEEKS) for (const day of DAYS) {
      if (offOn(day, week)) continue;
      const all = really(day, week);
      // On Thursdays the card machine is outside with the owner, where there is no till. On Mondays it stays in a drawer.
      if (month.cards && day === 'Thursday') { many(day, week, Math.min(all, INDOORS), () => 'till'); many(day, week, all - INDOORS, () => 'card'); }
      else many(day, week, all, (n) => (month.cards && day !== 'Monday' && n % 2 ? 'both' : 'till'));
      if (bigOn(day, week)) sell(day, week, ORDER, 'till');
    }
    return { till, cards };
  };
  const show = (name, data) => { kit.trace(name, data, true); };
  const read = (where, list) => { if (list.length) show('heap', { where, count: list.length, ms: 420 }); return list.map((sale) => ({ ...sale })); };
  const collect = kit.load('collect').make({
    till: () => read('till', lists.till),
    cardMachine: () => read('card', lists.cards),
    onceEach: (list) => {
      const seen = new Set(), once = list.filter(({ number }) => !seen.has(number) && seen.add(number));
      if (once.length < list.length) show('out', { where: 'pile', count: list.length - once.length, ms: 420 });
      return once;
    },
  });
  const days = kit.load('days').make({
    dates: (day) => WEEKS.map((week) => ({ day, week })),
    soldOn: (date, pile) => pile.reduce((sum, sale) => (sale.day === date.day && sale.week === date.week ? sum + (Number(sale.count) || 0) : sum), 0),
    tillWasOn: ({ day, week }) => { const on = !offOn(day, week); if (!on) show('out', { where: 'till', day: three(day), count: 1, ms: 260 }); return on; },
  });
  const number = kit.load('number').make({ average: (list) => (list.length ? list.reduce((sum, count) => sum + count, 0) / list.length : 0), middle: middleOf });
  const advice = kit.load('advice').make({ lowestFirst: (list) => [...list].sort((a, b) => a.number - b.number) });
  const report = () => {
    lists = write();
    const pile = collect.collect();
    const numbers = DAYS.map((day) => {
      const count = Math.round(Number(number.number(days.counts(day, pile))) || 0);
      show('sum', { day: three(day), count, ms: 170 });
      return { day, number: count };
    });
    const text = String(advice.advice(numbers.map((one) => ({ ...one }))));
    const day = DAYS.find((name) => text.includes(name)) || '';
    show('sign', { where: 'sign', day: three(day), text: day || 'nothing', ms: 500 });
    made = { numbers, day };
  };
  // Another month: the old report is about something that did not happen.
  const start = (more) => { month = { ...month, ...more }; made = null; hand = null; };
  const said = (day) => (made ? (made.numbers.find((one) => one.day === day) || { number: 0 }).number : 0);
  const t = {
    june: () => start({ off: true, cards: true, wedding: true }),
    tillOff: () => start({ off: true }),
    cards: () => start({ cards: true }),
    wedding: () => start({ wedding: true }),
    rain: () => start({ rain: true }),
    quietMondays: () => start({ quiet: true }),
    report: async () => { await kit.wait(10); report(); await kit.settle(); return made.day; },
    number: said,
    byHand,
    near: (day) => Math.abs(said(day) - byHand(day)) <= 4,
    wait: kit.wait,
  };
  const count = async (day) => {
    const weeks = WEEKS.map((week) => ({ sold: really(day, week) + (bigOn(day, week) ? ORDER : 0), off: offOn(day, week), big: bigOn(day, week) }));
    show('hand', { where: 'tray', day: three(day), count: byHand(day), text: weeks.map(({ sold }) => sold).join(', '), ms: 900 });
    hand = { day, count: byHand(day), weeks };
    await kit.settle();
    log.push([day + 's by hand', weeks.map(({ sold }) => sold).join(', ')]);
  };
  const act = {
    report: async () => { busy = true; try { await t.report(); } finally { busy = false; } log.push(['Report ' + ++turn, made.day ? 'Close on ' + made.day : 'No advice']); },
    'hand-mon': () => count('Monday'), 'hand-wed': () => count('Wednesday'),
  };
  return {
    t,
    press: async (id) => { if (acting || !act[id]) return; acting = true; try { await act[id](); } finally { acting = false; } },
    table: () => ({
      kind: 'bad-count', days: made ? made.numbers.map((one) => ({ day: three(one.day), count: one.number })) : [], sign: made ? made.day : '',
      hand: hand && { day: three(hand.day), count: hand.count, weeks: hand.weeks },
    }),
    lever: (id, value) => { start({ [id]: value }); },
    screen: () => {
      const right = quietest(), wrong = made && made.day !== right;
      const line = (day) => ({ text: day, right: said(day) + ' a day' });
      const counted = hand && !busy ? [{ text: hand.day + ' by hand', right: hand.count + ' a day', tone: 'soft' }] : [];
      return {
        title: W.place,
        clock: 'Report',
        lines: busy ? [{ text: 'Counting...', tone: 'soft' }] : made
          ? [{ text: 'Close on', right: made.day || '?', tone: wrong ? 'bad' : 'good' }, line('Monday'), line('Wednesday'), ...counted]
          : [{ text: 'A new month. No report yet.', tone: 'soft' }, ...counted],
        buttons: [{ id: 'report', label: 'Make the report', off: acting }, { id: 'hand-mon', label: 'Count Mondays', off: acting }, { id: 'hand-wed', label: 'Count Wednesdays', off: acting }],
        broken: wrong && !busy ? 'By hand it is ' + right + '.' : null,
        records: { head: ['What', 'Says'], rows: log.slice(-6) },
      };
    },
  };
};`;

/** What Scout says when the report is wrong. Only these three days can really be the quietest. */
export const alarms = () => ['Monday', 'Tuesday', 'Wednesday'].map((day) => ({ by: 'scout', text: `By hand it is ${day}.` }));

export const badCount: Family = {
  id: 'bad-count',
  causes,
  harness,
  given: ['june'],
  checks: (s) => [
    { id: 'june', label: `${s.client.name}'s own month does not say Monday`, code: "t.june();\nreturn (await t.report()) !== 'Monday';", ifFails: 'The report still said Monday, every single time.' },
    { id: 'plain', label: 'A plain month, nothing special', code: "return (await t.report()) === 'Wednesday';", ifFails: 'The next month was a plain one. The report named the wrong day all by itself.' },
    { id: 'off', label: 'Mondays, when the till was off twice', code: "t.tillOff();\nawait t.report();\nreturn t.near('Monday');", ifFails: 'The till was off again for two days. The report said nobody came. The bins were full.' },
    { id: 'cards', label: 'Saturdays, when people pay by card', code: "t.cards();\nawait t.report();\nreturn t.near('Saturday');", ifFails: `The report promised 98 on a Saturday. ${s.client.name} got ready for 98. Only 71 came.` },
    { id: 'wedding', label: 'Wednesdays, after one giant wedding order', code: "t.wedding();\nawait t.report();\nreturn t.near('Wednesday');", ifFails: 'The report promised 128 on a normal Wednesday. It was 28, and a very bored helper.' },
    { id: 'outside', label: `Thursdays at ${s.spot}, with no till`, code: "t.cards();\nawait t.report();\nreturn t.near('Thursday');", ifFails: `Everything sold at ${s.spot} was missing. The report wanted to close on Thursdays.` },
    { id: 'rain', label: 'Rain on three Tuesdays: open, but nobody came', code: "t.rain();\nreturn (await t.report()) === 'Tuesday';", ifFails: 'It rained on three Tuesdays and nobody came. The report named another day.' },
    { id: 'quiet', label: 'A month when Mondays really are quiet', code: "t.quietMondays();\nreturn (await t.report()) === 'Monday';", ifFails: 'In winter Mondays really were quiet. The report did not say so.' },
  ],
  levers: () => [
    { id: 'off', label: 'Till off on two Mondays', kind: 'switch' },
    { id: 'cards', label: 'People pay by card', kind: 'switch' },
    { id: 'wedding', label: 'A wedding orders 400', kind: 'switch' },
    { id: 'rain', label: 'Rain on three Tuesdays', kind: 'switch' },
  ],
  checkHelp: () => [
    't.tillOff()                the till was off on two Mondays',
    't.cards()                  people pay by card',
    't.wedding()                400 on one Wednesday',
    "await t.report()           makes the report, gives 'Monday'",
    "t.number('Monday')         the number on the report",
    "t.byHand('Monday')         the same, counted by hand",
  ],
  opening: (s) => [s.hello, s.worry, 'That lowest number must be a mistake. Can Quill just skip it?'],
  decision: (s) => ({
    question: `The Monday helper already heard that the job may end. What do you tell ${s.client.name} to do?`,
    choices: [
      { id: 'wait', label: 'Say nothing until the next report comes', later: 'The helper waited a week and took a job at the bakery. The bakery is very happy.' },
      { id: 'close', label: 'Close on the day the new report names', later: 'A school trip comes on that day, every week. Thirty children stood at a closed window. Nobody had asked anyone.' },
      { id: 'call', label: 'Call the helper tonight and show how it went wrong', later: 'The helper laughed for a whole minute and stayed. On Monday there was a queue around the corner.' },
    ],
  }),
  sana: (s) => ({
    meet: `The report has numbers. ${s.client.name} has eyes. When they disagree, ask where the numbers come from.`,
    plan: 'The report is sure of itself. Being sure is not a source.',
    brief: 'Quill wrote this report. It will not tell you what it does not know. You have to.',
    desk: 'It no longer says Monday. Is that the same as being right?',
    direct: 'Which step was the first one to write down something that is not true?',
    dark: 'No crew now. Follow one number back to where it was born.',
  }),
  allGood: (s) => `The report named the really quiet day, and ${s.client.name} could say why. Monday kept its helper, and its queue.`,
  wording: {
    it: 'report',
    made: 'steps',
    sure: 'I am a computer. I can count.',
    busy: 'Quill is working on the report',
    hum: 'Good numbers take a minute.',
    expert: 'How a numbers person sees it',
    quill: 'the one who writes the reports in a small studio. A report is made in four small steps, and every step is a short piece of JavaScript',
  },
};
