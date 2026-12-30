import type { Cause, CodeFile, Skin } from '../types';
import { cap, codeName } from '../words';
import type { Family } from './family';

/**
 * "Two people got the same table."
 * A fresher page looks like the answer. It never is: the page is only what people see.
 */

const spotName = (s: Skin) => codeName(s.item, 'spot');

const page = (s: Skin, fresh: boolean) => {
  const spot = spotName(s);
  return `// The page ${s.who.many} see.
exports.make = ({ taken, ask }) => {
  ${fresh ? '' : 'const seen = taken(); // the list, as it was when the page opened\n  '}return {
    async book(${spot}, name) {
      if (${fresh ? 'taken()' : 'seen'}.includes(${spot})) return 'Taken';
      return await ask(${spot}, name);
    },
  };
};`;
};

type ServerRule = 'none' | 'check-then-pay' | 'hold' | 'hold-forever' | 'one-at-a-time';

const server = (s: Skin, rule: ServerRule) => {
  const spot = spotName(s);
  const isTaken = `    if (list.some((old) => old.${spot} === ${spot})) return 'Taken';\n`;
  const body = {
    none: `    list.push({ ${spot}, name });
    const paid = await pay(name);
    if (!paid) letGo(${spot}, name);
    return paid ? 'Booked' : 'Card refused';`,
    'check-then-pay': `${isTaken}    const paid = await pay(name);
    if (!paid) return 'Card refused';
    list.push({ ${spot}, name });
    return 'Booked';`,
    hold: `${isTaken}    list.push({ ${spot}, name });
    const paid = await pay(name);
    if (!paid) letGo(${spot}, name);
    return paid ? 'Booked' : 'Card refused';`,
    'hold-forever': `${isTaken}    list.push({ ${spot}, name });
    const paid = await pay(name);
    return paid ? 'Booked' : 'Card refused';`,
    'one-at-a-time': `    if (busy) return 'Please try later';
    busy = true;
    list.push({ ${spot}, name });
    const paid = await pay(name);
    if (!paid) letGo(${spot}, name);
    busy = false;
    return paid ? 'Booked' : 'Card refused';`,
  }[rule];
  return `// Takes the booking and the money.
${rule === 'one-at-a-time' ? 'let busy = false;\n\n' : ''}exports.make = ({ list, pay, letGo }) => ({
  async book(${spot}, name) {
${body}
  },
});`;
};

const phone = (s: Skin, rule: 'own-list' | 'shared' | 'off') => {
  const spot = spotName(s);
  const body = {
    'own-list': `    callers.push({ ${spot}, name });
    return 'Booked';`,
    shared: `    if (list.some((old) => old.${spot} === ${spot})) return 'Taken';
    list.push({ ${spot}, name });
    return 'Booked';`,
    off: "    return 'Please use the website';",
  }[rule];
  return `// What staff type in when somebody calls.
// list: { ${spot}, name } for each one that is taken, also online.
// callers: a second list, only for people who phoned.
exports.make = ({ list, callers }) => ({
  book(${spot}, name) {
${body}
  },
});`;
};

const files = (s: Skin, rule: ServerRule, calls: 'own-list' | 'shared'): CodeFile[] => [
  { name: 'page.js', about: `The page ${s.who.many} see`, code: page(s, false) },
  { name: 'server.js', about: 'Takes the booking and the money', code: server(s, rule) },
  { name: 'phone.js', about: 'What staff type in when somebody calls', code: phone(s, calls) },
];

const tempting = (s: Skin): Cause['fixes'][number] => ({
  kind: 'tempting',
  label: 'Keep the page fresh, so taken ones never show',
  say: `Fixed! The page now looks at the newest list, so nobody can pick a taken ${s.item}.`,
  plain: `Just before booking, the page looks again to see if the ${s.item} is taken.`,
  files: { 'page.js': page(s, true) },
});

const questions = (s: Skin, says: Record<'when' | 'how' | 'new', string>, key: 'when' | 'how'): Cause['questions'] => [
  { id: 'when', label: 'When does it happen?', say: says.when, words: ['when', 'time', 'hour', 'day', 'often'], clue: key === 'when' ? 'story' : undefined },
  { id: 'how', label: `How do people book?`, say: says.how, words: ['how', 'book', 'phone', 'call', 'website', 'online'], clue: key === 'how' ? 'story' : undefined },
  { id: 'who', label: 'What do they say?', say: `Both say "I booked it first!" And both can prove it. I think they are looking at an old page.`, words: ['who', 'say', 'people', 'customer', s.who.one], clue: 'page' },
  { id: 'new', label: 'Did anything change lately?', say: says.new, words: ['change', 'new', 'lately', 'recent', 'update'] },
  { id: 'tried', label: 'What have you tried?', say: 'I ask people to refresh the page before they book. Nobody reads it.', words: ['tried', 'try', 'did you', 'already'] },
];

const guess = (s: Skin) => ({ id: 'page', text: `${s.client.name} thinks people are looking at an old page.` });

const tellCards = (s: Skin, cause: string, fixed: string, jargon: string): Cause['tell'] => [
  { id: 'cause', text: cause, truth: 'true', why: 'This is what really happened, in words anyone can follow.' },
  { id: 'fix', text: fixed, truth: 'fix', why: 'This says what changed and why it helps.' },
  { id: 'people', text: `Here is what I suggest for the people who still share ${s.spots[0]} this week.`, truth: 'true', why: `${s.client.name} has to face those people, so this matters most.` },
  { id: 'never', text: 'This can never happen again.', truth: 'false', why: 'Nobody can promise that. When it breaks, your word breaks too.' },
  { id: 'jargon', text: jargon, truth: 'jargon', why: `It may be true, but ${s.client.name} would nod and understand nothing.` },
  { id: 'blame', text: `Your ${s.who.many} forgot to refresh the page.`, truth: 'false', why: 'That was the first guess, not the reason.' },
];

const mail = (s: Skin) => ({
  id: 'mail',
  label: 'Read the complaints',
  report: `"We came at seven and there were already people at ${s.spots[0]}. They had the same message as us." There are 8 like this.`,
});

const causes: Family['causes'] = {
  'nobody-checks': (s) => {
    const spot = spotName(s);
    return {
      files: files(s, 'none', 'shared'),
      needs: { file: 'server.js' },
      fixes: [
        tempting(s),
        {
          kind: 'over',
          label: 'Let only one person book at a time',
          say: 'Done. While one person is booking, everybody else has to wait.',
          plain: 'If anyone is booking, everyone else gets "Please try later".',
          files: { 'page.js': page(s, true), 'server.js': server(s, 'one-at-a-time') },
        },
        {
          kind: 'right',
          label: `Let the server check the ${s.item} at the moment of booking`,
          say: `Done. The server now checks the list itself. If the ${s.item} is gone, it says "Taken".`,
          plain: `The server looks at the one true list before it says yes. The page can be old. It no longer matters.`,
          files: { 'server.js': server(s, 'hold') },
        },
      ],
      clues: [
        guess(s),
        { id: 'story', text: 'It happens most in the first minutes, when everybody books at once.' },
        { id: 'log', text: 'The server said "Booked" to both. It never looked at its own list.', key: true },
      ],
      questions: questions(s, {
        when: `When I open the week, at noon. Everybody books at once. By 12:05 it is a mess.`,
        how: 'Mostly on the website. Some people call. My staff type those in and it works fine.',
        new: 'Nothing. We just got popular.',
      }, 'when'),
      scout: [
        { id: 'log', label: 'Read the booking log', clue: 'log', report: 'Two bookings for the same place, 4 seconds apart. The server said "Booked" to both of them.', rows: [['12:00:03', s.spots[0], 'Ana: Booked'], ['12:00:07', s.spots[0], 'Ben: Booked']] },
        mail(s),
        { id: 'compare', label: 'Compare good and bad days', clue: 'story', report: 'Nearly all doubles come from the first five minutes after the week opens. Quiet hours have none.' },
      ],
      steps: [
        `Ana and Ben open the page. Both see ${s.spots[0]}`,
        `Ana books ${s.spots[0]}`,
        `Ben still sees ${s.spots[0]} and books it too`,
        'The server says yes without looking at its list',
        'Both get the message "Booked"',
      ],
      breaksAt: 3,
      gap: { file: 'server.js', answer: `list.some((old) => old.${spot} === ${spot})`, hint: `The server has a list of old bookings. When must it say "Taken"?` },
      tell: tellCards(
        s,
        `The website said yes to everyone, because it never checked its own list at the moment of booking.`,
        `Now it checks the list before every yes, so the second person sees "Taken".`,
        'The server trusted client state and lacked an authoritative availability check.',
      ),
      senior: `A page is a photo. It starts getting old the moment it opens. So the page can only be a hint. The yes or no has to come from the one place that holds the list, at the moment it counts.`,
    };
  },

  'during-payment': (s) => ({
    files: files(s, 'check-then-pay', 'shared'),
    needs: { file: 'server.js' },
    fixes: [
      tempting(s),
      {
        kind: 'over',
        label: `Keep the ${s.item} for the first person, whatever happens`,
        say: `Done. The first person to press the button has the ${s.item}, full stop.`,
        plain: `The ${s.item} is taken as soon as someone presses the button, even when their card is refused.`,
        files: { 'server.js': server(s, 'hold-forever') },
      },
      {
        kind: 'right',
        label: `Hold the ${s.item} during payment, and let go if the card fails`,
        say: `Done. The ${s.item} is held while the person pays. If the card is refused, it becomes free again.`,
        plain: `First hold, then ask for the money. If there is no money, let go.`,
        files: { 'server.js': server(s, 'hold') },
      },
    ],
    clues: [
      guess(s),
      { id: 'story', text: 'Paying takes a few seconds, and it only goes wrong at busy times.' },
      { id: 'log', text: 'The second person always starts while the first is still paying.', key: true },
    ],
    questions: questions(s, {
      when: 'Only when it is busy. I sat there on a quiet morning and could not make it happen even once.',
      how: 'On the website, with a card. Paying takes a few seconds. People call too, and that works fine.',
      new: 'We started to take payment when people book. That was in spring.',
    }, 'how'),
    scout: [
      { id: 'log', label: 'Read the booking log', clue: 'log', report: 'The server does check the list. But the second person starts while the first one is still paying.', rows: [['12:00:03', 'Ana starts to pay', s.spots[0]], ['12:00:05', 'Ben starts to pay', s.spots[0]], ['12:00:07', 'Ana: Booked', s.spots[0]], ['12:00:09', 'Ben: Booked', s.spots[0]]] },
      mail(s),
      { id: 'compare', label: 'Compare good and bad days', clue: 'story', report: 'No doubles before spring. That is when paying by card was added. A payment takes about 4 seconds.' },
    ],
    steps: [
      `Ana asks for ${s.spots[0]}. The list says it is free`,
      'Ana starts to pay. Nothing is written down yet',
      `Ben asks for ${s.spots[0]}. The list still says it is free`,
      'Ana has paid. Her name goes on the list',
      'Ben has paid. His name goes on the list too',
    ],
    breaksAt: 1,
    gap: { file: 'server.js', answer: 'if (!paid) letGo', hint: 'The place is held now. What if the card is refused?' },
    tell: tellCards(
      s,
      `While one person was paying, the ${s.item} still looked free. So a second person could pay for it too.`,
      `The ${s.item} is now held while someone pays, and becomes free again if the card fails.`,
      'There was a race condition between the availability read and the insert.',
    ),
    senior: `Check, wait, then write: any wait in the middle is a hole somebody can walk through. Engineers call it a race. The cure is to claim first and pay second. And everything you claim needs a way to be let go, or one refused card blocks a ${s.item} forever.`,
  }),

  'phone-bookings': (s) => ({
    files: files(s, 'hold', 'own-list'),
    needs: { file: 'phone.js' },
    fixes: [
      tempting(s),
      {
        kind: 'over',
        label: 'Stop taking bookings by phone',
        say: 'Done. Staff can no longer book. Everybody has to use the website.',
        plain: 'When staff try to book for a caller, the system says "Please use the website".',
        files: { 'phone.js': phone(s, 'off') },
      },
      {
        kind: 'right',
        label: 'Put phone bookings in the same list as the website',
        say: 'Done. There is only one list now. Phone and website both read it and both write to it.',
        plain: 'Staff bookings go into the list the website uses, and staff see "Taken" too.',
        files: { 'phone.js': phone(s, 'shared') },
      },
    ],
    clues: [
      guess(s),
      { id: 'story', text: 'Staff also take bookings by phone and type them in.' },
      { id: 'log', text: 'In every double, one booking came by phone and one from the website.', key: true },
    ],
    questions: questions(s, {
      when: 'Any day. Busy or quiet, I see no pattern.',
      how: 'Half on the website. The rest call us, mostly older people. My staff type those in.',
      new: 'We got a new phone line in spring. Many more people call now.',
    }, 'how'),
    scout: [
      { id: 'log', label: 'Read the booking log', clue: 'log', report: 'Every double has one phone booking and one website booking. Never two from the website.', rows: [['10:14', s.spots[0], 'Mr Hill, by phone'], ['12:00', s.spots[0], 'Ana, website']] },
      mail(s),
      { id: 'compare', label: 'Compare good and bad days', clue: 'story', report: 'On days when the phone line was down, there were no doubles at all.' },
    ],
    steps: [
      `Mr Hill calls. Staff type him in for ${s.spots[0]}`,
      'The booking goes into a list only for callers',
      'Ana opens the website',
      `The website looks at its own list. ${s.spots[0]} looks free`,
      `Ana books ${s.spots[0]} too`,
    ],
    breaksAt: 1,
    gap: { file: 'phone.js', answer: 'list.push', hint: 'Two lists can never agree. Where should a phone booking be written?' },
    tell: tellCards(
      s,
      'Phone bookings and website bookings were kept in two separate lists, and neither looked at the other.',
      'Now there is one list. Phone and website both check it first.',
      'We consolidated two data stores into a single source of truth.',
    ),
    senior: 'Two lists of the same thing will disagree sooner or later. When you see a double, ask how many places can say yes. There should be one. If there are two, no fix to either of them will be enough.',
  }),
};

const harness = (s: Skin) => {
  const spot = spotName(s);
  return String.raw`
const makeWorld = (kit) => {
  const W = ${JSON.stringify({ place: s.place, spots: s.spots, spot })};
  const on = {}, list = [], callers = [], log = [];
  const A = W.spots[0], B = W.spots[1];
  const taken = () => list.map((one) => one[W.spot]);
  const photo = { you: true, ana: true }, asked = {};
  let trips = 0;
  const home = (name) => (name === 'Ana' ? 'ana' : name === 'Mr Hill' ? 'desk' : 'you');
  const tags = (names) => names.slice(-6).map((name) => String(name).slice(0, 12));
  const reads = /^(\d+|some|find|findIndex|filter|includes|every|forEach|map|reduce|length)$/;
  // The same list, but we notice when somebody reads it.
  const watched = (who) => new Proxy(list, { get: (all, key) => { if (key === Symbol.iterator || (key !== 'length' && reads.test(String(key)))) look(who); return all[key]; } });
  let lastLook = '';
  const look = (who) => { const free = !taken().includes(A), sign = who + free + kit.tick(); if (sign !== lastLook) { lastLook = sign; kit.trace('look', { who, where: 'list', free, ms: 350 }); } return free; };
  const letGo = (spot, name) => { const i = list.findIndex((one) => one[W.spot] === spot && one.name === name); if (i >= 0) list.splice(i, 1); kit.trace('letgo', { who: name, where: 'table' }); };
  const pay = async (name) => { const refused = on.refuse, id = 'c' + ++trips; kit.trace('go', { id, what: 'coin', who: name, from: 'server', to: 'card', ms: 2000 }); await kit.wait(2000); kit.trace('go', { id, what: refused ? 'no' : 'ok', who: name, from: 'card', to: 'server', ms: 2000 }); await kit.wait(2000); if (refused) unpaid.add(name); else unpaid.delete(name); return !refused; };
  const server = kit.load('server.js').make({ list: watched('server'), pay, letGo });
  const desk = kit.load('phone.js').make({ list: watched('desk'), callers });
  const note = (name, spot, answer) => { log.unshift([kit.time(kit.now()), spot, name + ': ' + answer]); return answer; };
  const reply = (id, name, from, answer) => { kit.trace('go', { id, what: answer === 'Booked' ? 'yes' : 'no', who: name, from, to: answer === 'Booked' ? 'table' : home(name), ms: 500, text: answer }); return kit.wait(500); };
  const ask = async (spot, name) => {
    const id = 'a' + ++trips;
    asked[name] = true;
    kit.trace('go', { id, what: 'person', who: name, from: home(name), to: 'server', ms: 500, text: spot });
    await kit.wait(500);
    const answer = await server.book(spot, name);
    await reply(id, name, 'server', answer);
    return answer;
  };
  const openPage = (name) => { const page = kit.load('page.js').make({ taken: () => { photo[home(name)] = look(home(name)); return taken(); }, ask });
    return { book: async (spot = A) => { asked[name] = false; const answer = await page.book(spot, name); if (!asked[name]) kit.trace('shut', { where: home(name), who: name, text: answer }); return note(name, spot, answer); } };
  };
  // Whoever stands in both lists is still one guest.
  const at = (all, spot) => all.filter((one) => one[W.spot] === spot).map((one) => one.name);
  const holders = (spot) => [...at(list, spot), ...at(callers, spot).filter((name) => !at(list, spot).includes(name))];
  const phone = async (spot = A, name = 'Mr Hill') => {
    kit.trace('ring', { where: 'desk', who: name, ms: 700 });
    await kit.wait(700);
    const answer = await desk.book(spot, name);
    await reply('h' + ++trips, name, 'desk', answer);
    return note(name, spot, answer);
  };
  const t = { open: openPage, phone, turn: (id, value = true) => { on[id] = value; }, wait: kit.wait, holders: (spot = A) => holders(spot).length, who: (spot = A) => holders(spot).join(' and '), A, B };
  const unpaid = new Set();
  let pages = { you: openPage('You'), ana: openPage('Ana') };
  let busy = 0, said = '';
  const doing = async (work) => { busy++; try { said = (await Promise.all(work())).join(' / '); } finally { busy--; } };
  return {
    t,
    press: (id) => {
      if (id === 'fresh') { list.length = 0; callers.length = 0; log.length = 0; unpaid.clear(); said = ''; pages = { you: openPage('You'), ana: openPage('Ana') }; return; }
      if (id === 'both') return doing(() => [pages.you.book(), pages.ana.book()]);
      if (id === 'ana') return doing(() => [pages.ana.book()]);
      if (id === 'phone') return doing(() => [phone()]);
      return doing(() => [pages.you.book()]);
    },
    lever: (id, value) => { on[id] = value; },
    table: () => ({ kind: 'last-one', a: tags(holders(A)), b: tags(holders(B)), list: tags(list.map((one) => one.name)), notes: tags(callers.map((one) => one.name)), unpaid: tags([...unpaid]), photo: { ...photo } }),
    screen: () => {
      const here = holders(A);
      const free = !busy && here.length === 1 && unpaid.has(here[0]);
      return {
        title: W.place,
        clock: kit.time(kit.now()),
        lines: [
          { text: A, right: here.length ? here.join(' and ') : 'Free', tone: here.length > 1 ? 'bad' : here.length ? 'good' : 'soft' },
          ...(busy ? [{ text: 'Paying...', tone: 'soft' }] : said ? [{ text: said, tone: /refused|later|website/.test(said) ? 'bad' : 'soft' }] : []),
        ],
        buttons: [{ id: 'you', label: 'You book ' + A }, { id: 'ana', label: 'Ana books it too' }, { id: 'both', label: 'Both at the same moment' }, { id: 'phone', label: 'Mr Hill calls and books it' }, { id: 'fresh', label: 'Start again' }],
        broken: here.length > 1 ? here.length + ' people have ' + A + '.' : free ? A + ' is blocked by someone who never paid.' : null,
        records: { head: ['Time', 'What', 'Answer'], rows: log.slice(0, 6) },
      };
    },
  };
};`;
};

export const lastOne: Family = {
  id: 'last-one',
  causes,
  harness,
  given: ['free', 'later'],
  checks: (s) => [
    { id: 'free', label: `Book a free ${s.item}`, code: "const ana = t.open('Ana');\nawait ana.book(t.A);\nreturn t.holders(t.A) === 1;", ifFails: `Nobody could book anything. ${s.client.name} lost a whole weekend.` },
    { id: 'later', label: 'Someone books it. A minute later, someone else tries', code: "const ana = t.open('Ana');\nconst ben = t.open('Ben');\nawait ana.book(t.A);\nawait t.wait(60000);\nawait ben.book(t.A);\nreturn t.holders(t.A) === 1;", ifFails: `9 more groups arrived to find someone else at their ${s.item}.` },
    { id: 'together', label: 'Two people press the button at the same moment', code: "const ana = t.open('Ana');\nconst ben = t.open('Ben');\nawait Promise.all([ana.book(t.A), ben.book(t.A)]);\nreturn t.holders(t.A) === 1;", ifFails: `Every busy day, two or three groups still got the same ${s.item}. That made 22 in a month.` },
    { id: 'refused', label: "The first person's card is refused, then someone else tries", code: "const ana = t.open('Ana');\nt.turn('refuse');\nawait ana.book(t.A);\nt.turn('refuse', false);\nconst ben = t.open('Ben');\nawait ben.book(t.A);\nreturn t.who(t.A) === 'Ben';", ifFails: `After every refused card, that ${s.item} stayed blocked. By the end of the month 31 of them stood empty.` },
    { id: 'phone', label: 'Someone calls first, then someone books online', code: "await t.phone(t.A);\nconst ana = t.open('Ana');\nawait ana.book(t.A);\nreturn t.holders(t.A) === 1;", ifFails: `Callers and website visitors kept getting the same ${s.item}. That made 18 in a month.` },
    { id: 'called', label: 'Someone books online first, then someone calls', code: "const ana = t.open('Ana');\nawait ana.book(t.A);\nawait t.phone(t.A);\nreturn t.holders(t.A) === 1;", ifFails: `Staff kept giving callers a ${s.item} that was already gone.` },
    { id: 'line', label: `A caller can still get a free ${s.item}`, code: 'await t.phone(t.B);\nreturn t.holders(t.B) === 1;', ifFails: `Older ${s.who.many} who always call could not book any more. 40 of them stopped coming.` },
    { id: 'different', label: `Two people book two different ones at the same moment`, code: "const ana = t.open('Ana');\nconst ben = t.open('Ben');\nawait Promise.all([ana.book(t.A), ben.book(t.B)]);\nreturn t.holders(t.A) === 1 && t.holders(t.B) === 1;", ifFails: `On busy days most people only saw "Please try later". ${cap(s.who.many)} went somewhere else.` },
  ],
  levers: () => [{ id: 'refuse', label: 'Cards get refused', kind: 'switch' }],
  checkHelp: (s) => [
    "const ana = t.open('Ana')   Ana opens the page",
    `await ana.book(t.A)         Ana books ${s.spots[0]}`,
    `await t.phone(t.B)          a caller books ${s.spots[1]}`,
    "t.turn('refuse')            cards get refused",
    "t.turn('refuse', false)     cards work again",
    'await t.wait(5000)          wait 5 seconds',
    't.holders(t.A)              how many people have it',
    't.who(t.A)                  their names',
  ],
  opening: (s) => [s.hello, s.worry, 'People are looking at an old page, that must be it. Can you make the page fresh before tomorrow?'],
  decision: (s) => ({
    question: `Five groups still share a ${s.item} this week, and none of them know yet. What do you tell ${s.client.name} to do?`,
    choices: [
      { id: 'quiet', label: 'Say nothing and sort it out at the door', later: 'Two groups never showed up. The other three argued at the door while everyone watched.' },
      { id: 'open', label: 'Call everyone today, say sorry, offer another time', later: `It took ${s.client.name} an hour on the phone. Four groups took another time. One was angry and never came back.` },
      { id: 'first', label: 'Keep whoever booked first and cancel the others by email', later: 'It was fair and fast. Two of the cancelled groups wrote that it felt cold.' },
    ],
  }),
  sana: (s) => ({
    meet: `${s.client.name} told you a reason. Is that something they saw, or something they guessed?`,
    plan: 'How many places in this story can say "yes, booked"?',
    brief: 'Quill knows only what you put in the envelope. What would you want to know if you were Quill?',
    desk: 'These checks do one thing after another. Is that what a busy day looks like?',
    direct: 'Who should have the last word: the page, or the list?',
    dark: 'No crew now. You have already seen everything you need.',
  }),
  allGood: (s) => `Not one ${s.item} was given to two people in 30 days. ${s.client.name} answers the phone without fear now.`,
};
