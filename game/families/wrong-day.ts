import type { Cause, CodeFile, Skin } from '../types';
import { an } from '../words';
import type { Family } from './family';

/**
 * "The reminder is one day late."
 * Taking a day off makes the complaint go away and breaks everybody else.
 */

const booking = (s: Skin, tomorrow: 'london' | 'local' | 'off') => `// The form ${s.who.many} fill in.
exports.make = ({ save, now, nextDay, localDay, londonDay }) => ({
  pick(day, hour) {
    save(day, hour);
  },
  tomorrow(hour) {
${
  tomorrow === 'off'
    ? "    return 'Please pick a day';"
    : `    save(nextDay(${tomorrow === 'london' ? 'londonDay' : 'localDay'}(now())), hour);`
}
  },
});`;

const diary = (rule: 'old-note' | 'right' | 'no-move') => `// Keeps the visit, and gets the reminder ready.
exports.make = ({ visit, write, moment }) => ({
  save(day, hour) {
    visit.at = moment(day, hour);
    visit.reminder = write(visit.at);
  },
  move(day, hour) {
${
  {
    'old-note': '    visit.at = moment(day, hour);',
    right: '    visit.at = moment(day, hour);\n    visit.reminder = write(visit.at);',
    'no-move': "    return 'Visits can not be moved';",
  }[rule]
}
  },
});`;

const reminder = (rule: 'london' | 'local' | 'minus-one' | 'minus-one-london' | 'after-five') => {
  const day = {
    london: 'londonDay(at)',
    local: 'localDay(at)',
    'minus-one': 'dayBefore(localDay(at))',
    'minus-one-london': 'dayBefore(londonDay(at))',
    'after-five': 'localHour(at) >= 17 ? dayBefore(londonDay(at)) : londonDay(at)',
  }[rule];
  return `// Writes the reminder. The computer is in London, 5 hours ahead of us.
exports.make = ({ localDay, londonDay, localHour, dayBefore, text }) => ({
  write(at) {
    const day = ${day};
    return 'See you on ' + text(day);
  },
});`;
};

const files = (s: Skin, broken: 'booking' | 'diary' | 'reminder'): CodeFile[] => [
  { name: 'booking.js', about: `The form ${s.who.many} fill in`, code: booking(s, broken === 'booking' ? 'london' : 'local') },
  { name: 'diary.js', about: `Keeps the ${s.thing.one}`, code: diary(broken === 'diary' ? 'old-note' : 'right') },
  { name: 'reminder.js', about: 'Writes the reminder', code: reminder(broken === 'reminder' ? 'london' : 'local') },
];

const tempting = (london: boolean): Cause['fixes'][number] => ({
  kind: 'tempting',
  label: 'Take one day off every reminder',
  say: 'Fixed! The reminders were one day late, so I take one day off.',
  plain: 'Every reminder now shows the day before the one it showed until now.',
  files: { 'reminder.js': reminder(london ? 'minus-one-london' : 'minus-one') },
});

const questions = (s: Skin, says: Record<'who' | 'how' | 'new', string>, key: 'who' | 'how'): Cause['questions'] => [
  { id: 'all', label: 'Is it every reminder?', say: `It must be. Everyone who complains says the same: one day late.`, words: ['every', 'all', 'always', 'some', 'many', 'often'], clue: 'late' },
  { id: 'who', label: `Which ${s.who.many} is it?`, say: says.who, words: ['who', 'which', 'when', 'time', s.who.one], clue: key === 'who' ? 'story' : undefined },
  { id: 'how', label: `How do they make ${an(s.thing.one)}?`, say: says.how, words: ['how', 'book', 'form', 'make', 'phone', 'change', 'move'], clue: key === 'how' ? 'story' : undefined },
  { id: 'new', label: 'Did anything change lately?', say: says.new, words: ['new', 'lately', 'recent', 'update'] },
  { id: 'tried', label: 'What have you tried?', say: 'I call people the evening before. All of them. It takes me two hours.', words: ['tried', 'try', 'did you', 'already'] },
];

const guess = (s: Skin) => ({ id: 'late', text: `${s.client.name} thinks every reminder is one day late.` });

const tellCards = (s: Skin, cause: string, fixed: string, jargon: string): Cause['tell'] => [
  { id: 'cause', text: cause, truth: 'true', why: 'This is what really happened, in words anyone can follow.' },
  { id: 'fix', text: fixed, truth: 'fix', why: 'This says what changed and why it helps.' },
  { id: 'people', text: 'Here is what I suggest for the people who already hold a wrong reminder.', truth: 'true', why: `Those messages are still on people's phones. ${s.client.name} needs to know.` },
  { id: 'never', text: 'This can never happen again.', truth: 'false', why: 'Nobody can promise that. When it breaks, your word breaks too.' },
  { id: 'jargon', text: jargon, truth: 'jargon', why: `It may be true, but ${s.client.name} would nod and understand nothing.` },
  { id: 'blame', text: `Your ${s.who.many} read the message wrong.`, truth: 'false', why: 'They read it right. The message was wrong.' },
];

const mail = (s: Skin) => ({
  id: 'mail',
  label: 'Read the complaints',
  report: `"You wrote Saturday, so I came on Saturday. The door was locked." There are 12 like this from ${s.who.many}, out of about 90 last month.`,
});

const causes: Family['causes'] = {
  'evening-visits': (s) => ({
    files: files(s, 'reminder'),
    needs: { file: 'reminder.js' },
    fixes: [
      tempting(true),
      {
        kind: 'over',
        label: 'Take a day off for anything after 5 in the afternoon',
        say: 'Done. Everything after 17:00 gets one day off. The rest stays as it was.',
        plain: `For a ${s.thing.one} after 17:00 the reminder shows one day earlier.`,
        files: { 'reminder.js': reminder('after-five') },
      },
      {
        kind: 'right',
        label: 'Count the day on our own clock, not the one in London',
        say: 'Done. The reminder now uses the day it is here. The computer in London no longer decides.',
        plain: 'The reminder looks at the local calendar. Seven in the evening here is still the same day.',
        files: { 'reminder.js': reminder('local') },
      },
    ],
    clues: [
      guess(s),
      { id: 'story', text: 'All the complaints come from people who had an evening time.' },
      { id: 'log', text: 'The computer is in London. When it is 19:00 here, it is already tomorrow there.', key: true },
    ],
    questions: questions(s, {
      who: 'Hm. The people who work, now that I think of it. They always take the evening times.',
      how: 'On the website. They pick a day and a time. It is very simple.',
      new: 'We started to open in the evening in autumn. People love it.',
    }, 'who'),
    scout: [
      { id: 'log', label: 'Compare the diary with the reminders', clue: 'log', report: 'Morning times are right. Only times from 19:00 on are one day late. The computer that writes them stands in London, 5 hours ahead.', rows: [['Friday 10:00', 'Friday', 'right'], ['Friday 17:30', 'Friday', 'right'], ['Friday 19:00', 'Saturday', 'wrong']] },
      mail(s),
      { id: 'compare', label: 'Compare good and bad months', clue: 'story', report: 'No complaints until autumn. That is when evening opening started.' },
    ],
    steps: [
      `Someone books Friday at 19:00`,
      'The diary keeps that exact moment',
      'The computer in London looks at its own calendar',
      'There it is already midnight, so it says Saturday',
      'The reminder goes out with "Saturday"',
    ],
    breaksAt: 2,
    gap: { file: 'reminder.js', answer: 'localDay(at)', hint: 'You have localDay(at) and londonDay(at). Whose calendar is on the wall?' },
    tell: tellCards(
      s,
      'The computer that writes the reminders is in London. When it is evening here, it is already tomorrow there.',
      'Reminders now use the day it is here, not the day it is in London.',
      'Dates were formatted in UTC instead of the local time zone.',
    ),
    senior: 'Twelve complaints out of ninety: that number alone says "not every reminder". One day off for everyone would have fixed twelve and broken seventy-eight. When a computer gets a date wrong by exactly one day, ask where the computer is.',
  }),

  'moved-visits': (s) => ({
    files: files(s, 'diary'),
    needs: { file: 'diary.js' },
    fixes: [
      tempting(false),
      {
        kind: 'over',
        label: `Do not let people move ${an(s.thing.one)}`,
        say: 'Done. Nobody can move anything any more, so the reminder is always right.',
        plain: `When someone tries to move ${an(s.thing.one)}, the system says no.`,
        files: { 'diary.js': diary('no-move') },
      },
      {
        kind: 'right',
        label: `Write a new reminder when someone moves ${an(s.thing.one)}`,
        say: 'Done. When the day changes, the old reminder is thrown away and a new one is written.',
        plain: 'Moving to another day now also changes the reminder.',
        files: { 'diary.js': diary('right') },
      },
    ],
    clues: [
      guess(s),
      { id: 'story', text: 'People can move to another day, and many do.' },
      { id: 'log', text: 'Every wrong reminder belongs to someone who moved to an earlier day.', key: true },
    ],
    questions: questions(s, {
      who: 'All kinds. Young, old, morning, evening. I see no pattern.',
      how: 'On the website. They pick a day and a time, and they can move it later. They move them all the time!',
      new: 'Since summer people can move to another day by themselves. It saves me so many calls.',
    }, 'how'),
    scout: [
      { id: 'log', label: 'Compare the diary with the reminders', clue: 'log', report: 'Reminders are right for everyone who kept their first day. They are wrong for everyone who moved. They still show the old day.', rows: [['Friday, kept', 'Friday', 'right'], ['Friday, moved to Thursday', 'Friday', 'wrong']] },
      mail(s),
      { id: 'compare', label: 'Compare good and bad months', clue: 'story', report: 'No complaints until summer. That is when people could start to move to another day by themselves.' },
    ],
    steps: [
      'Someone books Friday',
      'The reminder is written right away: "Friday"',
      'They move to Thursday',
      'The diary changes, but the reminder stays as it was',
      'The old reminder goes out with "Friday"',
    ],
    breaksAt: 3,
    gap: { file: 'diary.js', answer: 'visit.reminder = write(visit.at)', hint: 'After a move, the diary knows the new moment. What else has to change?' },
    tell: tellCards(
      s,
      'The reminder was written when people booked. When they moved to another day, nobody rewrote it.',
      'When someone moves to another day, the reminder is now written again.',
      'The derived reminder field was stale after updates.',
    ),
    senior: 'The reminder was a copy, and copies go stale. Whenever the same fact lives in two places, ask who updates the second one. Most people move by just one day, which is why it looked like "one day late".',
  }),

  'late-bookings': (s) => ({
    files: files(s, 'booking'),
    needs: { file: 'booking.js' },
    fixes: [
      tempting(false),
      {
        kind: 'over',
        label: 'Remove the "Tomorrow" button',
        say: 'Done. The button is gone. People have to pick a day themselves.',
        plain: '"Tomorrow" no longer works. It asks people to pick a day.',
        files: { 'booking.js': booking(s, 'off') },
      },
      {
        kind: 'right',
        label: 'Let "Tomorrow" count from the day it is here',
        say: 'Done. "Tomorrow" now starts from our own calendar, not the one in London.',
        plain: 'When it is Thursday evening here, "Tomorrow" means Friday, whatever London says.',
        files: { 'booking.js': booking(s, 'local') },
      },
    ],
    clues: [
      guess(s),
      { id: 'story', text: 'There is a "Tomorrow" button, and people use it late in the evening.' },
      { id: 'log', text: 'Every wrong one was made after 19:00 with the "Tomorrow" button. The computer is in London, where it is already the next day.', key: true },
    ],
    questions: questions(s, {
      who: 'People who are in a hurry, I would say. The ones who want to come the very next day.',
      how: 'On the website, from the sofa, late in the evening. Most just press "Tomorrow". I love that button.',
      new: 'We added a "Tomorrow" button in autumn. It is very popular.',
    }, 'how'),
    scout: [
      { id: 'log', label: 'Compare the diary with the reminders', clue: 'log', report: 'The diary is wrong too, not only the reminder. Every bad one was made after 19:00 with the "Tomorrow" button. The computer stands in London, where it is already the next day.', rows: [['Thu 11:00, Tomorrow', 'Friday', 'right'], ['Thu 20:00, picked Friday', 'Friday', 'right'], ['Thu 20:00, Tomorrow', 'Saturday', 'wrong']] },
      mail(s),
      { id: 'compare', label: 'Compare good and bad months', clue: 'story', report: 'No complaints until autumn. That is when the "Tomorrow" button was added.' },
    ],
    steps: [
      'It is Thursday, 20:00. Someone presses "Tomorrow"',
      'The computer in London thinks it is already Friday',
      'So "Tomorrow" becomes Saturday',
      'The diary saves Saturday',
      'The reminder goes out with "Saturday"',
    ],
    breaksAt: 1,
    gap: { file: 'booking.js', answer: 'localDay(now())', hint: 'You have localDay(...) and londonDay(...). "Tomorrow" starts from today, but whose today?' },
    tell: tellCards(
      s,
      'The computer is in London. Late in the evening it is already the next day there, so "Tomorrow" jumped one day too far.',
      '"Tomorrow" now counts from the day it is here.',
      'Relative dates were resolved against the UTC server clock.',
    ),
    senior: 'The reminder was the messenger, not the liar: the diary held the wrong day too. Always follow a wrong number back to the first place it is wrong. Fix it there, and everything after it comes right by itself.',
  }),
};

const harness = (s: Skin) => String.raw`
const makeWorld = (kit) => {
  const W = ${JSON.stringify({ place: s.place, one: s.thing.one })};
  const HOUR = 3600000, DAY = 24 * HOUR, AHEAD = 5 * HOUR;
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const THURSDAY = '2026-03-05', FRIDAY = '2026-03-06', SATURDAY = '2026-03-07';
  // A moment is counted in London. Here it is five hours earlier.
  let clock = Date.parse(THURSDAY) + 11 * HOUR + AHEAD;
  const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
  const londonDay = (at) => iso(at);
  const localDay = (at) => iso(at - AHEAD);
  const localHour = (at) => new Date(at - AHEAD).getUTCHours();
  const nextDay = (day) => iso(Date.parse(day) + DAY);
  const dayBefore = (day) => iso(Date.parse(day) - DAY);
  const moment = (day, hour) => Date.parse(day) + hour * HOUR + AHEAD;
  const text = (day) => DAYS[new Date(Date.parse(day)).getUTCDay()];
  let kept = null, pinned = '', shown = '', acting = false;
  const three = (day) => String(text(day) || '?').slice(0, 3);
  const short = (at) => { try { return three(localDay(at)); } catch { return '?'; } };
  const clean = (note) => String(note || '').replace('See you on ', '');
  // The app's code sees a plain object. We see every write.
  const visit = {
    get at() { return kept; },
    set at(at) { kept = at; kit.trace('write', { where: 'diary', day: short(at), hour: localHour(at), ms: 350 }, true); },
    get reminder() { return pinned; },
    set reminder(note) { pinned = note; kit.trace('pin', { where: 'press', day: clean(note).slice(0, 3), ms: 300 }, true); },
  };
  const eyes = (who) => ({
    localDay: (at) => { const day = localDay(at); kit.trace('look', { who, where: 'here', day: three(day), hour: localHour(at), ms: 600 }, true); return day; },
    londonDay: (at) => { const day = londonDay(at); kit.trace('look', { who, where: 'london', day: three(day), hour: new Date(at).getUTCHours(), ms: 600 }, true); return day; },
    localHour: (at) => { const hour = localHour(at); kit.trace('look', { who, where: 'here', day: short(at), hour, ms: 600 }, true); return hour; },
    nextDay: (day) => { const next = nextDay(day); kit.trace('turn', { where: who, by: 1, day: three(next), ms: 350 }, true); return next; },
    dayBefore: (day) => { const next = dayBefore(day); kit.trace('turn', { where: who, by: -1, day: three(next), ms: 350 }, true); return next; },
  });
  const card = (day, hour) => { kit.trace('go', { id: 'card', what: 'card', from: 'phone', to: 'diary', day: three(day), hour, ms: 450 }, true); };
  let want = null, log = [], said = '';
  const { write: print } = kit.load('reminder.js').make({ ...eyes('press'), text });
  const write = (at) => { kit.trace('go', { id: 'copy', what: 'card', from: 'diary', to: 'press', day: short(at), hour: localHour(at), ms: 300 }, true); return print(at); };
  const diary = kit.load('diary.js').make({ visit, write, moment });
  const form = kit.load('booking.js').make({ save: (day, hour) => { card(day, hour); return diary.save(day, hour); }, now: () => clock, ...eyes('phone') });
  const clockText = (hour) => String(Math.floor(hour)).padStart(2, '0') + ':' + (hour % 1 ? '30' : '00');
  const done = async (day, hour, answer) => {
    const note = clean(visit.reminder);
    if (answer) kit.trace('fall', { id: 'card', where: 'phone', text: answer, ms: 400 }, true);
    else kit.trace('go', { id: 'note', what: 'note', from: 'press', to: 'door', day: note.slice(0, 3), want: three(day), ms: 600 }, true);
    await kit.settle();
    shown = note;
    said = answer || '';
    want = { day, hour };
    log.unshift([text(day) + ' ' + clockText(hour), note || '-']);
  };
  const t = {
    FRIDAY, SATURDAY, THURSDAY,
    clock: (hour) => { clock = Date.parse(THURSDAY) + hour * HOUR + AHEAD; },
    pick: async (day, hour) => { await kit.wait(10); await done(day, hour, form.pick(day, hour)); },
    tomorrow: async (hour) => { await kit.wait(10); await done(FRIDAY, hour, form.tomorrow(hour)); },
    move: async (day, hour) => { await kit.wait(10); card(day, hour); await done(day, hour, diary.move(day, hour)); },
    reminder: () => visit.reminder.replace('See you on ', ''),
    wait: kit.wait,
  };
  const act = {
    evening: () => t.pick(FRIDAY, 19), morning: () => t.pick(FRIDAY, 10), afternoon: () => t.pick(FRIDAY, 17.5),
    tomorrow: () => t.tomorrow(10), move: () => t.move(THURSDAY, want ? want.hour : 10),
  };
  return {
    t,
    press: async (id) => { if (acting || !act[id]) return; acting = true; try { await act[id](); } finally { acting = false; } },
    table: () => ({ kind: 'wrong-day', diary: kept === null ? '' : short(kept), hour: kept === null ? 0 : localHour(kept), note: clean(pinned).slice(0, 3), here: localHour(clock), london: new Date(clock).getUTCHours(), londonDay: three(londonDay(clock)) }),
    lever: (id, value) => { t.clock(value ? 20 : 11); },
    screen: () => {
      const right = want && text(want.day);
      const got = shown;
      return {
        title: W.place,
        clock: 'Thu ' + clockText(localHour(clock)),
        lines: want
          ? [{ text: 'You want', right: right + ' ' + clockText(want.hour) }, { text: 'Reminder: See you on', right: got || '...', tone: got === right ? 'good' : 'bad' }, ...(said ? [{ text: said, tone: 'bad' }] : [])]
          : [{ text: 'Pick a day below.', tone: 'soft' }],
        buttons: [{ id: 'morning', label: 'Friday 10:00', off: acting }, { id: 'afternoon', label: 'Friday 17:30', off: acting }, { id: 'evening', label: 'Friday 19:00', off: acting }, { id: 'tomorrow', label: 'Tomorrow 10:00', off: acting }, { id: 'move', label: 'Move it to Thursday', off: !visit.at || acting }],
        broken: said ? said + '.' : want && got !== right ? 'You want ' + right + '. The reminder says ' + (got || 'nothing') + '.' : null,
        records: { head: ['Wanted', 'Reminder says'], rows: log.slice(0, 6) },
      };
    },
  };
};`;

/** The one case the client complained about. It differs by cause, but it is always "one day late". */
const EXAMPLES: Record<string, string> = {
  'evening-visits': "await t.pick(t.FRIDAY, 19);\nreturn t.reminder() === 'Friday';",
  'moved-visits': "await t.pick(t.FRIDAY, 10);\nawait t.move(t.THURSDAY, 10);\nreturn t.reminder() === 'Thursday';",
  'late-bookings': "t.clock(20);\nawait t.tomorrow(10);\nreturn t.reminder() === 'Friday';",
};

export const wrongDay: Family = {
  id: 'wrong-day',
  causes,
  harness,
  given: ['example'],
  checks: (s, cause) => [
    { id: 'example', label: `The ${s.thing.one} from the last complaint`, code: EXAMPLES[cause], ifFails: '12 more people came on the wrong day.' },
    { id: 'morning', label: 'Friday at 10:00, nothing special', code: "await t.pick(t.FRIDAY, 10);\nreturn t.reminder() === 'Friday';", ifFails: 'The people who had been fine all along now came one day early. 78 of them.' },
    { id: 'afternoon', label: 'Friday at 17:30', code: "await t.pick(t.FRIDAY, 17.5);\nreturn t.reminder() === 'Friday';", ifFails: 'People with a late afternoon time now came a day early. 14 of them.' },
    { id: 'evening', label: 'Friday at 19:00', code: "await t.pick(t.FRIDAY, 19);\nreturn t.reminder() === 'Friday';", ifFails: '21 people with an evening time stood at a locked door.' },
    { id: 'moved', label: 'Friday, then moved to Thursday', code: "await t.pick(t.FRIDAY, 10);\nawait t.move(t.THURSDAY, 10);\nreturn t.reminder() === 'Thursday';", ifFails: '16 people who had moved came on their old day.' },
    { id: 'moved-on', label: 'Friday, then moved to Saturday', code: "await t.pick(t.FRIDAY, 10);\nawait t.move(t.SATURDAY, 10);\nreturn t.reminder() === 'Saturday';", ifFails: 'People who had moved to a later day came too early.' },
    { id: 'tomorrow', label: '"Tomorrow", pressed in the morning', code: "t.clock(11);\nawait t.tomorrow(10);\nreturn t.reminder() === 'Friday';", ifFails: 'The "Tomorrow" button confused people even in the middle of the day.' },
    { id: 'late', label: '"Tomorrow", pressed at 20:00', code: "t.clock(20);\nawait t.tomorrow(10);\nreturn t.reminder() === 'Friday';", ifFails: '19 people who pressed "Tomorrow" in the evening came a day late.' },
  ],
  levers: () => [{ id: 'late', label: 'It is 20:00 now', kind: 'switch' }],
  checkHelp: () => [
    'await t.pick(t.FRIDAY, 19)      pick Friday at 19:00',
    'await t.tomorrow(10)            press Tomorrow, for 10:00',
    'await t.move(t.THURSDAY, 10)    move it to Thursday',
    't.clock(20)                     make it 20:00 now',
    "t.reminder() === 'Friday'       what the reminder says",
  ],
  opening: (s) => [s.hello, s.worry, 'The reminders are one day late. Just take a day off, no? Can you do it tonight?'],
  decision: (s) => ({
    question: `12 people already have a wrong reminder on their phone. What do you tell ${s.client.name} to do?`,
    choices: [
      { id: 'quiet', label: 'Say nothing. The next reminders will be right', later: 'Seven of the twelve came on the wrong day. Two never came back.' },
      { id: 'all', label: 'Write to everyone: "Please check your day"', later: '90 people got the message and 40 of them called to ask what was wrong. It was a very long Tuesday.' },
      { id: 'twelve', label: 'Write to those twelve, with the right day and a sorry', later: 'All twelve came on the right day. One brought cake.' },
    ],
  }),
  sana: (s) => ({
    meet: `${s.client.name} says "every reminder". Do you know that, or do you only hear from the unhappy ones?`,
    plan: 'Which reminders were right? They may tell you more than the wrong ones.',
    brief: 'Quill knows only what you put in the envelope. What would you want to know if you were Quill?',
    desk: 'The complaint is gone. What about the people who never complained?',
    direct: 'Where is the first place the wrong day appears?',
    dark: 'No crew now. You have already seen everything you need.',
  }),
  allGood: (s) => `Every single person came on the right day this month. ${s.client.name} has the evenings free again.`,
};
