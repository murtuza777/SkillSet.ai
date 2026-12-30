import type { Cause, CodeFile, Skin } from '../types';
import { an, cap, codeName, money } from '../words';
import type { Family } from './family';

/**
 * "People are charged twice for one order."
 * Nobody taps twice: the button sleeps while it sends, from the very first day. The money is lost somewhere else.
 */

const names = (s: Skin) => ({ one: codeName(s.thing.one, 'order'), many: codeName(s.thing.many, 'orders') });

/** Milliseconds the button sleeps after an answer. */
const SHORT = 1000, MINUTE = 60_000;

const app = (s: Skin, rest = SHORT) => {
  const { one } = names(s);
  return `// The screen ${s.who.many} tap. While it is busy, the button sleeps.
let busy = false;

exports.make = ({ send, show, wait }) => ({
  async tap(${one}) {
    if (busy) return;
    busy = true;
    show('Sending...');
    const reply = await send(${one});
    show(reply.ok ? '${cap(s.thing.one)} received' : 'No answer. Please ask our staff.');
    await wait(${rest});
    busy = false;
  },
});`;
};

/** `each`: every try gets a new number. `once`: the number belongs to the order. `never`: it does not try again. */
const send = (s: Skin, number: 'each' | 'once' | 'never') => {
  const { one } = names(s);
  const fresh = `{ ...${one}, id: newId() }`;
  return `// Sends the ${s.thing.one} to the till, with a number.${number === 'never' ? '' : ' No answer? It tries again.'}
exports.make = ({ post, newId }) => ({
  async send(${one}) {
${
  {
    each: `    let reply = await post(${fresh});
    if (!reply.ok) reply = await post(${fresh});
    return reply;`,
    once: `    const withNumber = ${fresh};
    let reply = await post(withNumber);
    if (!reply.ok) reply = await post(withNumber);
    return reply;`,
    never: `    return await post(${fresh});`,
  }[number]
}
  },
});`;
};

const server = (s: Skin, guard: 'number' | 'look-alike') => {
  const { one, many } = names(s);
  const same = guard === 'number' ? `old.id === ${one}.id` : `old.from === ${one}.from && old.item === ${one}.item`;
  return `// Takes the ${s.thing.one} and asks the card company for the money. ${guard === 'number' ? 'The same number counts once.' : `The same person and the same ${s.item} count once.`}
exports.make = ({ ${many}, askToPay }) => ({
  receive(${one}) {
    if (${many}.some((old) => ${same})) return { ok: true };
    ${many}.push(${one});
    if (!${one}.payLater) askToPay(${one});
    return { ok: true };
  },
});`;
};

const payments = (s: Skin, guard: 'none' | 'message' | 'person') => {
  const { one } = names(s);
  const key = guard === 'message' ? 'paid.id' : `paid.${one}.from`;
  return `// The card company sends a message when a card is accepted. Then we take the money.
// Each message has an id, and the ${one} it is for.
${guard === 'none' ? '' : 'const seen = new Set();\n\n'}exports.make = ({ take }) => ({
  message(paid) {
${guard === 'none' ? '' : `    if (seen.has(${key})) return;\n    seen.add(${key});\n`}    take(paid.${one});
  },
});`;
};

const closing = (s: Skin, rule: 'unpaid' | 'later' | 'off') => {
  const { one, many } = names(s);
  const test = rule === 'later' ? `${one}.payLater && !${one}.paid` : `!${one}.paid`;
  return `// Runs at closing time. ${rule === 'off' ? 'Switched off.' : 'Takes the money for anything not paid yet.'}
// payLater means: they pay at closing time. The others pay by card.
exports.make = ({ ${many}, take }) => ({
  run() {
${
  rule === 'off'
    ? ''
    : `    for (const ${one} of ${many}) {
      if (${test}) {
        take(${one});
        ${one}.paid = true;
      }
    }
`
}  },
});`;
};

const files = (s: Skin, broken: 'send' | 'payments' | 'closing'): CodeFile[] => [
  { name: 'app.js', about: `The screen ${s.who.many} tap`, code: app(s) },
  { name: 'send.js', about: `Carries the ${s.thing.one} to the till, and tries again`, code: send(s, broken === 'send' ? 'each' : 'once') },
  { name: 'server.js', about: `Takes the ${s.thing.one} and asks for the money`, code: server(s, 'number') },
  { name: 'payments.js', about: 'Listens to the card company', code: payments(s, broken === 'payments' ? 'none' : 'message') },
  { name: 'closing.js', about: 'Runs at closing time', code: closing(s, broken === 'closing' ? 'unpaid' : 'later') },
];

/** What the client asks for, and more of it. It changes nothing, because the button was never the problem. */
const tempting = (s: Skin): Cause['fixes'][number] => ({
  kind: 'tempting',
  label: `Lock the ${s.button} button for a whole minute`,
  say: `Fixed! I lock the ${s.button} button after one tap, so nobody can send two.`,
  plain: `After one tap, the ${s.button} button sleeps for a whole minute.`,
  files: { 'app.js': app(s, MINUTE) },
});

const questions = (s: Skin, says: Record<'when' | 'where' | 'who' | 'tried' | 'new', string>, key: string): Cause['questions'] => [
  { id: 'when', label: 'When does it happen?', say: says.when, words: ['when', 'time', 'hour', 'day', 'often'], clue: key === 'when' ? 'story' : undefined },
  { id: 'where', label: 'Where are they when it happens?', say: says.where, words: ['where', 'place', 'outside', 'inside', 'wifi', 'signal'], clue: key === 'where' ? 'story' : undefined },
  { id: 'who', label: 'Who does it happen to?', say: says.who, words: ['who', 'which', 'people', 'customer', s.who.one], clue: 'taps' },
  { id: 'new', label: 'Did anything change lately?', say: says.new, words: ['change', 'new', 'lately', 'recent', 'update'], clue: key === 'new' ? 'story' : undefined },
  { id: 'tried', label: 'What have you tried?', say: says.tried, words: ['tried', 'try', 'did you', 'already'] },
];

const taps = (s: Skin) => ({ id: 'taps', text: `${s.client.name} thinks ${s.who.many} tap twice.` });

const tellCards = (s: Skin, cause: string, fixed: string, jargon: string): Cause['tell'] => [
  { id: 'cause', text: cause, truth: 'true', why: 'This is what really happened, in words anyone can follow.' },
  { id: 'fix', text: fixed, truth: 'fix', why: 'This says what changed and why it helps.' },
  { id: 'people', text: `Here is what I suggest for the people who already paid twice.`, truth: 'true', why: `${s.client.name} has to face those people, so this matters most.` },
  { id: 'never', text: 'This can never happen again.', truth: 'false', why: 'Nobody can promise that. When it breaks, your word breaks too.' },
  { id: 'jargon', text: jargon, truth: 'jargon', why: `It may be true, but ${s.client.name} would nod and understand nothing.` },
  { id: 'blame', text: `Your ${s.who.many} were tapping too fast.`, truth: 'false', why: 'That was the first guess, not the reason.' },
];

const causes: Family['causes'] = {
  'lost-answer': (s) => ({
    files: files(s, 'send'),
    needs: { file: 'send.js' },
    fixes: [
      tempting(s),
      {
        kind: 'over',
        label: `Ignore ${an(s.thing.one)} that looks like the last one`,
        say: `Done. If the same person sends the same ${s.item} again, I ignore it.`,
        plain: `The till ignores ${an(s.thing.one)} when the same person already asked for the same ${s.item}.`,
        files: { 'server.js': server(s, 'look-alike') },
      },
      {
        kind: 'other',
        label: 'Never try again when there is no answer',
        say: 'Done. The app sends once and never tries again.',
        plain: `The app sends the ${s.thing.one} one time only, even if nobody answers.`,
        files: { 'send.js': send(s, 'never') },
      },
      {
        kind: 'right',
        label: `Give every ${s.thing.one} its own number`,
        say: `Done. Every ${s.thing.one} now carries its own number. If the same number arrives twice, the till knows it is the same one.`,
        plain: `One tap makes one number. When the app has to ask again, it sends the same number, and the till takes the money once.`,
        files: { 'send.js': send(s, 'once') },
      },
    ],
    clues: [
      taps(s),
      { id: 'story', text: `It happens most at ${s.spot}, where the signal is weak.` },
      { id: 'log', text: `The two charges are about 3 seconds apart. There are two ${s.thing.many} in the list, with two numbers.`, key: true },
    ],
    questions: questions(s, {
      when: 'Busy evenings, mostly. But some quiet ones too.',
      where: `Funny you ask. A lot of them were at ${s.spot}. The signal is awful there.`,
      who: `All sorts of ${s.who.many}. I think they tap twice. People are impatient!`,
      new: `Nothing. It has been like this since the warm weather started.`,
      tried: `I put up a sign: "Please tap once." It did not help.`,
    }, 'where'),
    scout: [
      { id: 'log', label: `Read the ${s.thing.one} log`, clue: 'log', report: `Both charges come about 3 seconds apart. Nobody taps twice that slowly.`, rows: [['19:42:08', `${s.item}, no. 41`, money(s.price)], ['19:42:11', `${s.item}, no. 42`, money(s.price)]] },
      { id: 'mail', label: `Read what ${s.who.many} wrote`, report: `"I tapped once. It said Sending for ages, then I was charged twice." There are 9 messages like this.` },
      { id: 'compare', label: 'Compare good and bad days', clue: 'story', report: `Sunny days have more doubles. On sunny days more people are at ${s.spot}.` },
    ],
    steps: [
      `You tap ${s.button}`,
      `The ${s.thing.one} reaches the till and is charged`,
      'The wifi drops, so the answer never comes back',
      `The app hears nothing and sends the ${s.thing.one} again, with a new number`,
      'The till thinks it is a new one and charges it too',
    ],
    breaksAt: 3,
    gap: { file: 'send.js', answer: 'post(withNumber)', hint: `The first one may have arrived after all. What do we send the second time, so the till knows it is the same ${s.thing.one}?` },
    tell: tellCards(
      s,
      `When the wifi dropped, the app never heard "got it", so it asked again. The till took that as a second ${s.thing.one}.`,
      `Every ${s.thing.one} now has its own number, so asking twice can't charge twice.`,
      'We added an idempotency key to the POST endpoint to make retries safe.',
    ),
    senior: `The clue is the 3 seconds. That is how long the app waits before it tries again. Trying again is good, because signals drop. The danger is a till that can't tell "again" from "another". The app gave every try a new number. One number for each ${s.thing.one} solves it, and engineers use this trick anywhere money moves.`,
  }),

  'repeat-message': (s) => ({
    files: files(s, 'payments'),
    needs: { file: 'payments.js' },
    fixes: [
      tempting(s),
      {
        kind: 'over',
        label: 'Take only one payment from each person',
        say: 'Done. Once a person has paid, I ignore any other payment from them.',
        plain: 'After the first payment, every later payment from the same person is ignored.',
        files: { 'payments.js': payments(s, 'person') },
      },
      {
        kind: 'right',
        label: 'Remember which messages we already handled',
        say: 'Done. Each message from the card company has a number. If the same number comes again, I skip it.',
        plain: 'We keep a list of message numbers. A message we have already handled does nothing the second time.',
        files: { 'payments.js': payments(s, 'message') },
      },
    ],
    clues: [
      taps(s),
      { id: 'story', text: 'It started after a change at the card company.' },
      { id: 'log', text: `There is one ${s.thing.one} but two charges, exactly one minute apart.`, key: true },
    ],
    questions: questions(s, {
      when: 'Some days nothing. Then five in one evening.',
      where: 'Everywhere. Inside, outside, it makes no difference.',
      who: `All sorts of ${s.who.many}. I think they tap twice. People are impatient!`,
      new: 'Now that you say it, the card company sent a letter. "Improved delivery of payment messages." Whatever that means.',
      tried: 'I restarted everything. Twice.',
    }, 'new'),
    scout: [
      { id: 'log', label: `Read the ${s.thing.one} log`, clue: 'log', report: `Only one ${s.thing.one} in the list, but two charges, one minute apart.`, rows: [['19:42:09', s.item, money(s.price)], ['19:43:09', '(no new ' + s.thing.one + ')', money(s.price)]] },
      { id: 'mail', label: `Read what ${s.who.many} wrote`, report: `"I got one ${s.item}. My bank shows two payments." There are 7 messages like this.` },
      { id: 'compare', label: 'Compare good and bad days', clue: 'story', report: 'On bad days the card company was slow. Its help page says: "If we get no quick answer, we send the message again."' },
    ],
    steps: [
      `You tap ${s.button}`,
      'The card company accepts your card and sends us a message',
      'We take the money, but answer the card company too slowly',
      'The card company sends the same message again',
      'We take the money a second time',
    ],
    breaksAt: 4,
    gap: { file: 'payments.js', answer: 'seen.has(paid.id)', hint: 'Every message has a number of its own, and seen remembers the old ones. When is a message not new?' },
    tell: tellCards(
      s,
      'When the card company is slow, it sends us the same message twice. We took the money both times.',
      'We now remember each message, so hearing the same one twice changes nothing.',
      'The webhook handler was not idempotent under at-least-once delivery.',
    ),
    senior: `One ${s.thing.one} and two charges means the doubling happens after the ${s.thing.one}, so no change to the button could fix it. Card companies promise to send a message at least once, not exactly once. Good payment code expects repeats and remembers what it has handled.`,
  }),

  'closing-time': (s) => {
    const { one } = names(s);
    return {
      files: files(s, 'closing'),
      needs: { file: 'closing.js' },
      fixes: [
        tempting(s),
        {
          kind: 'over',
          label: 'Switch off the closing-time job',
          say: 'Done. Nothing is charged at closing time any more.',
          plain: 'The job that runs at closing time no longer does anything.',
          files: { 'closing.js': closing(s, 'off') },
        },
        {
          kind: 'right',
          label: 'At closing, only charge people who chose to pay later',
          say: 'Done. The closing job now skips everyone who already paid by card.',
          plain: `At closing time, only ${s.thing.many} marked "pay later" that are still open get charged.`,
          files: { 'closing.js': closing(s, 'later') },
        },
      ],
      clues: [
        taps(s),
        { id: 'story', text: 'A "pay later" choice was added last month.' },
        { id: 'log', text: 'The second charge is always at 23:00, whatever time the first one was.', key: true },
      ],
      questions: questions(s, {
        when: 'They always notice the next morning. Never the same evening. Odd, no?',
        where: 'Everywhere. Inside, outside, it makes no difference.',
        who: `All sorts of ${s.who.many}. I think they tap twice. People are impatient!`,
        new: 'We added "pay later" last month. People love it. That can\'t be it, though.',
        tried: `I put up a sign: "Please tap once." It did not help.`,
      }, 'new'),
      scout: [
        { id: 'log', label: `Read the ${s.thing.one} log`, clue: 'log', report: 'The second charge is always at 23:00 sharp. That is closing time.', rows: [['19:42:09', s.item, money(s.price)], ['23:00:00', s.item, money(s.price)]] },
        { id: 'mail', label: `Read what ${s.who.many} wrote`, report: '"I paid by card at the table. Why did you charge me again while I was asleep?" There are 11 messages like this.' },
        { id: 'compare', label: 'Compare good and bad days', clue: 'story', report: 'Last month: no doubles at all. "Pay later" was added on the 1st. The doubles start that same night.' },
      ],
      steps: [
        `You tap ${s.button} and pay by card`,
        'The money is taken, but nobody writes down "paid"',
        'At 23:00 the closing job looks for anything not marked "paid"',
        `It finds your ${s.thing.one}`,
        'It takes the money a second time',
      ],
      breaksAt: 1,
      gap: { file: 'closing.js', answer: `${one}.payLater && !${one}.paid`, hint: `Who should still be charged at closing time? Each ${s.thing.one} knows .payLater and .paid.` },
      tell: tellCards(
        s,
        'The job that collects "pay later" money at closing time also charged people who had already paid by card.',
        'At closing time we now charge only the people who chose to pay later.',
        'The nightly batch lacked a predicate on settlement status.',
      ),
      senior: `23:00 sharp is not a person tapping. It is a machine with a timetable. The "pay later" feature worked, but it changed the meaning of "not paid" for everyone else. When a bug has a start date, ask what was added that day.`,
    };
  },
};

const harness = (s: Skin) => {
  const { one, many } = names(s);
  const words = JSON.stringify({ ...s, one, many });
  return String.raw`
const makeWorld = (kit) => {
  const W = ${words};
  const on = {}, list = [], charges = [];
  let note = '', ids = 0, messages = 0, wanted = 0, dropped = false, busy = 0, asking = 0, last = 0, open = 0, slow = 0, trips = 0;
  // Every tap leaves a mark that copies of the order keep and the app's code never sees.
  const TAP = Symbol('tap'), wishes = [0], went = new Set();
  const mark = (thing) => { const n = thing && thing[TAP]; return { wish: n ? wishes[n] : wanted === 1 ? 1 : 0, tag: thing && thing.id !== undefined ? String(thing.id).slice(0, 8) : '' }; };
  const show = (text) => { note = String(text); };
  const take = (thing, by) => {
    charges.push({ at: kit.now(), item: (thing && thing.item) || W.item, price: (thing && thing.price) || W.price, by, ...mark(thing) });
    kit.trace('coin', { ...mark(thing), from: by, to: 'till', ms: 350, count: charges.length }, true);
  };
  const payments = kit.load('payments.js').make({ take: (thing) => take(thing, 'card') });
  const closing = kit.load('closing.js').make({ [W.many]: list, take: (thing) => take(thing, 'night') });
  const later = async (ms, go) => { await kit.wait(ms); await go(); };
  const askToPay = (thing) => {
    const message = { id: 'message-' + ++messages, [W.one]: thing };
    const who = { ...mark(thing), tag: 'm' + messages };
    const hear = async (copy, n) => {
      const id = who.tag + '-' + n, had = charges.length;
      kit.trace('go', { id, what: 'slip', from: 'card', to: 'till', ms: 500, ...who });
      await kit.wait(500);
      await payments.message(copy);
      if (charges.length === had) kit.trace('known', { id, where: 'till' });
    };
    asking++;
    kit.trace('go', { id: who.tag, what: 'ask', from: 'server', to: 'card', ms: 500, ...who });
    later(500, () => hear(message, 1).finally(() => { asking--; last = kit.tick(); }));
    if (on.card) { slow++; kit.far(60500).then(() => { slow--; return hear({ ...message }, 2); }); }
  };
  const server = kit.load('server.js').make({ [W.many]: list, askToPay });
  const post = async (thing) => {
    const id = 'p' + ++trips, who = mark(thing);
    went.add(thing && thing[TAP]);
    const hop = (what, from, to) => { kit.trace('go', { id, what, from, to, ms: 300, ...who }); return kit.wait(300); };
    const lose = async (ms) => { dropped = true; kit.trace('fall', { id, where: 'mast', ms: 400 }); kit.trace('wait', { where: 'phone', ms }); await kit.wait(ms); return { ok: false }; };
    await hop('parcel', 'phone', 'mast');
    if (on.sending && !dropped) return lose(2700);
    await hop('parcel', 'mast', 'server');
    const had = list.length;
    const reply = await server.receive({ ...thing });
    kit.trace(list.length > had ? 'keep' : 'known', { id, where: 'server' });
    await hop('answer', 'server', 'mast');
    if (on.waiting && !dropped) return lose(2100);
    await hop('answer', 'mast', 'phone');
    return reply;
  };
  const sender = kit.load('send.js').make({ post, newId: () => 'n' + ++ids });
  const app = kit.load('app.js').make({ send: (thing) => sender.send(thing), show, wait: kit.wait });
  const tap = async (payLater) => {
    // Tapping while it is still sending is impatience, not a second order.
    if (!busy || kit.tick() - last > 10000) { wanted++; if (payLater) open++; dropped = false; }
    last = kit.tick();
    busy++;
    const n = wishes.push(wanted) - 1;
    kit.trace('tap', { wish: wanted, later: payLater });
    try { await app.tap({ [TAP]: n, from: 'you', item: W.item, price: W.price, ...(payLater ? { payLater: true } : {}) }); } finally { busy--; last = kit.tick(); if (!went.has(n)) kit.trace('shut', { where: 'phone', wish: wishes[n] }); }
  };
  const walk = (from, to) => { kit.trace('go', { id: 'clerk', what: 'clerk', from, to, ms: 900 }); return kit.wait(900); };
  const closeUp = async () => { kit.skipTo(Date.UTC(2026, 2, 5, 23)); await walk('night', 'server'); await closing.run(); open = 0; await kit.settle(); await walk('server', 'night'); };
  const paid = () => charges.reduce((sum, c) => sum + c.price, 0);
  const t = { tap: () => tap(false), tapLater: () => tap(true), turn: (id) => { on[id] = true; }, wait: kit.wait, closing: closeUp, charges: () => charges.length };
  const usd = (n) => '$' + n.toFixed(2);
  return {
    t,
    press: (id) => tap(id === 'later'),
    lever: (id, value) => { if (id === 'closing') return closeUp(); on[id] = value; },
    table: () => ({
      kind: 'twice', wanted, count: charges.length, slow: slow > 0,
      rack: list.slice(-6).map((one) => ({ ...mark(one), later: Boolean(one && one.payLater), paid: Boolean(one && one.paid) })),
      till: charges.slice(-12).map(({ wish, by }) => ({ wish, by })),
    }),
    screen: () => {
      const quiet = !busy && !asking && kit.tick() - last > 500;
      const extra = charges.length > wanted;
      const lost = quiet && charges.length < wanted - open;
      return {
        title: W.place,
        clock: kit.time(kit.now()),
        lines: [
          { text: W.item, right: usd(W.price) },
          ...(note ? [{ text: note, tone: /No answer|wrong/.test(note) ? 'bad' : 'soft' }] : []),
          ...(slow ? [{ text: 'The card company is still busy...', tone: 'soft' }] : []),
          ...(charges.length ? [{ text: 'Taken from your card', right: usd(paid()), tone: extra ? 'bad' : 'good' }] : []),
        ],
        buttons: [{ id: 'now', label: W.button }, { id: 'later', label: 'Pay later' }],
        broken: extra ? 'You wanted ' + wanted + ' and paid for ' + charges.length + '.' : lost ? 'You wanted ' + wanted + ' and got ' + charges.length + '.' : null,
        records: { head: ['Time', 'What', 'Charged'], rows: charges.slice(-8).map((c) => [kit.time(c.at), c.item, usd(c.price)]) },
      };
    },
  };
};`;
};

const THREE_MORE = (s: Skin, n: number, where: string) => `${n} more ${s.who.many} paid twice${where}.`;

export const twice: Family = {
  id: 'twice',
  causes,
  harness,
  given: ['once', 'taps'],
  checks: (s) => [
    { id: 'once', label: `One tap, one ${s.thing.one}`, code: 'await t.tap();\nawait t.wait(5000);\nreturn t.charges() === 1;', ifFails: `Some ${s.thing.many} never went through at all.` },
    { id: 'taps', label: `Two fast taps, one ${s.thing.one}`, code: 'await Promise.all([t.tap(), t.tap()]);\nawait t.wait(5000);\nreturn t.charges() === 1;', ifFails: THREE_MORE(s, 6, ' by tapping fast') },
    { id: 'waiting', label: 'Wifi drops while waiting for the answer', code: "t.turn('waiting');\nawait t.tap();\nawait t.wait(5000);\nreturn t.charges() === 1;", ifFails: THREE_MORE(s, 19, ` at ${s.spot}`) },
    { id: 'sending', label: `Wifi drops before the ${s.thing.one} gets out`, code: "t.turn('sending');\nawait t.tap();\nawait t.wait(5000);\nreturn t.charges() === 1;", ifFails: `When the signal dropped, 23 ${s.thing.many} simply vanished. People waited for nothing.` },
    { id: 'card', label: 'The card company is slow', code: "t.turn('card');\nawait t.tap();\nawait t.wait(120000);\nreturn t.charges() === 1;", ifFails: THREE_MORE(s, 17, ' on days when the card company was slow') },
    { id: 'closing', label: 'Paid by card, then closing time comes', code: 'await t.tap();\nawait t.closing();\nreturn t.charges() === 1;', ifFails: THREE_MORE(s, 31, ' at 23:00') },
    { id: 'again', label: `The same person orders the same ${s.item} again later`, code: 'await t.tap();\nawait t.wait(600000);\nawait t.tap();\nawait t.wait(5000);\nreturn t.charges() === 2;', ifFails: `Anyone who wanted a second ${s.item} never got one. 26 ${s.who.many} complained.` },
    { id: 'later', label: 'Someone chooses "Pay later"', code: 'await t.tapLater();\nawait t.closing();\nreturn t.charges() === 1;', ifFails: `Nobody who chose "pay later" was ever charged. ${s.client.name} lost ${money(s.price * 58)}.` },
  ],
  levers: () => [
    { id: 'waiting', label: 'Wifi drops while waiting', kind: 'switch' },
    { id: 'sending', label: 'Wifi drops while sending', kind: 'switch' },
    { id: 'card', label: 'Slow card company', kind: 'switch' },
    { id: 'closing', label: 'Skip to closing time', kind: 'button' },
  ],
  checkHelp: (s) => [
    `await t.tap()        tap ${s.button}`,
    'await t.tapLater()   tap Pay later',
    "t.turn('waiting')    wifi drops while waiting",
    "t.turn('sending')    wifi drops while sending",
    "t.turn('card')       slow card company",
    'await t.closing()    skip to closing time',
    'await t.wait(5000)   wait 5 seconds',
    't.charges()          how many times money was taken',
  ],
  opening: (s) => [s.hello, s.worry, `They tap twice, I'm sure of it. Can you stop it before I open tomorrow?`],
  decision: (s) => ({
    question: `14 ${s.who.many} have already paid twice. Most of them have not noticed. What do you tell ${s.client.name} to do?`,
    choices: [
      { id: 'quiet', label: 'Refund them all, say nothing', later: `Everyone got their money back. Two people asked why, and felt something had been hidden.` },
      { id: 'open', label: 'Refund them all and tell them what happened', later: `Nine people wrote back to say thanks. One local blog called it "how to say sorry". Two people were angry.` },
      { id: 'ask', label: 'Refund only the ones who complain', later: `${s.client.name} saved ${money(s.price * 9)}. Then one ${s.who.one} posted a photo of the double charge, and 200 people shared it.` },
    ],
  }),
  sana: (s) => ({
    meet: `${s.client.name} told you a reason. Is that something they saw, or something they guessed?`,
    plan: 'If Quill says "fixed", what would make you believe it?',
    brief: 'Quill knows only what you put in the envelope. What would you want to know if you were Quill?',
    desk: 'The crew did what you asked for. What did you not ask for?',
    direct: 'Which fix would still be right on a very different day?',
    dark: 'No crew now. You have already seen everything you need.',
  }),
  allGood: (s) => `No double charges in 30 days. ${s.client.name} took down the "please tap once" sign.`,
};
