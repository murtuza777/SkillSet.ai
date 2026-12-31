import type { Family } from './families/family';
import { wrap } from './kit';
import { ownWords } from './text';
import type { CaseBody, Cause, CodeFile, FieldId, Skin, Wording } from './types';

/**
 * Any problem at all. An AI writes the company, the steps, the mistake and the clues as data,
 * and this turns the data into a mission like all the others. Nothing here knows what the problem is about.
 */
export const CAUSE = 'it';
/** The two situations Ledger always tries: what the client saw, and a normal day. */
export const GIVEN = ['seen', 'plain'];
/** How many situations the player can pull up by hand. The rest is for people who ask what else could go wrong. */
export const LEVERS = 4;

export const tryId = (i: number) => GIVEN[i] ?? `t${i}`;

const body = (s: Skin): CaseBody => {
  if (!s.case) throw new Error(`There is no case in ${s.id}`);
  return s.case;
};

/** The same story always lies in the same order, and the place never tells which one matters. */
const mixed = <T>(list: T[], word: string): T[] => {
  let n = 7;
  for (const letter of word) n = (n * 31 + letter.charCodeAt(0)) % 9973;
  const turn = n % list.length;
  const out = [...list.slice(turn), ...list.slice(0, turn)];
  return n % 2 ? out : out.reverse();
};

/** The steps as they should be. Only the harness sees them, to know what is right for any input. */
export const truthOf = ({ steps, broken, right }: CaseBody): CodeFile[] => steps.map((step) => (step.name === broken ? { ...step, code: right.code } : step));

/** An AI that writes a hint sometimes writes the answer. */
const tellsAll = ({ answer, hint }: CaseBody['gap']) => hint.replace(/\s/g, '').includes(answer.replace(/\s/g, ''));

const cause = (s: Skin): Omit<Cause, 'id'> => {
  const c = body(s);
  const fix = (kind: 'tempting' | 'over' | 'right', { label, say, plain, file, code }: CaseBody['right']) => ({ kind, label, say, plain, files: { [file]: code } });
  return {
    files: c.steps,
    needs: { file: c.broken },
    fixes: mixed([fix('tempting', c.quick), fix('over', c.over), fix('right', c.right)], s.id),
    clues: [
      { id: 'guess', text: c.guess },
      ...(c.other ? [{ id: 'other', text: `${c.other.name} says: ${ownWords(c.other.name, c.other.says)}` }] : []),
      { id: 'story', text: c.story },
      { id: 'log', text: c.clue, key: true },
    ],
    questions: mixed(c.questions.map(({ label, say, words }, i) => ({ id: `q${i}`, label, say, words, clue: i === 0 ? 'story' : undefined })), s.id),
    scout: mixed(c.scout.map(({ label, report, rows }, i) => ({ id: ['log', 'compare', 'mail'][i] ?? `s${i}`, label, report, rows, clue: ['log', 'story'][i] })), s.title),
    steps: c.chain.map((step) => step.replace(/\.$/, '')),
    breaksAt: c.breaksAt,
    gap: { file: c.right.file, answer: c.gap.answer, hint: tellsAll(c.gap) ? `It is in ${c.right.file}: ${c.steps.find(({ name }) => name === c.right.file)?.about.replace(/\.$/, '').toLowerCase() ?? 'the broken step'}. What does it need there?` : c.gap.hint },
    tell: [
      { id: 'cause', text: c.tell.cause, truth: 'true', why: 'This is what really happened, in words anyone can follow.' },
      { id: 'fix', text: c.tell.fix, truth: 'fix', why: 'This says what changed and why it helps.' },
      { id: 'people', text: 'Here is what I suggest for the people it already happened to.', truth: 'true', why: `${s.client.name} has to face those people, so this matters most.` },
      { id: 'never', text: 'This can never happen again.', truth: 'false', why: 'Nobody can promise that. When it breaks, your word breaks too.' },
      { id: 'jargon', text: c.tell.jargon, truth: 'jargon', why: `It may be true, but ${s.client.name} would nod and understand nothing.` },
      { id: 'blame', text: c.tell.blame, truth: 'false', why: 'That was the first guess, not the reason.' },
    ],
    senior: c.senior,
  };
};

const WORDS: Record<FieldId, Omit<Wording, 'it' | 'busy'>> = {
  code: { made: 'code', sure: 'Works on my machine.', hum: 'Good code takes a minute.', expert: 'How an engineer sees it', quill: 'the programmer in a small software studio' },
  marketing: { made: 'steps', sure: 'Everybody loves it. I asked myself.', hum: 'Good ideas take a minute.', expert: 'How a marketing person sees it', quill: 'the one who runs campaigns in a small studio. A campaign is made in small steps, and every step is a short piece of JavaScript' },
  business: { made: 'steps', sure: 'I am a computer. I can count.', hum: 'Good numbers take a minute.', expert: 'How a numbers person sees it', quill: 'the one who writes plans and reports in a small studio. Each one is made in small steps, and every step is a short piece of JavaScript' },
};

const harness = (s: Skin) => {
  const c = body(s);
  const W = JSON.stringify({ place: s.place, button: s.button, thing: s.thing.one, inputs: c.inputs, steps: c.steps.map(({ name }) => name), tries: c.tries.map(({ label, input }) => ({ label, input })), levers: LEVERS });
  return `${truthOf(c).map(({ name, code }) => wrap({ name: `truth/${name}`, code })).join('\n')}
${String.raw`
const makeWorld = (kit) => {
  const W = ${W};
  const copy = (v) => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
  const isBag = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const word = (v) => (typeof v === 'number' ? String(Math.round(v * 100) / 100) : typeof v === 'boolean' ? (v ? 'yes' : 'no') : v === null || v === '' ? 'nothing' : String(v));
  // "Hal, points 1, pizzas 2". A name explains itself, a number does not.
  const row = (v) => (isBag(v) ? Object.entries(v).map(([k, one], i) => (i === 0 && typeof one === 'string' ? '' : k.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ').toLowerCase() + ' ') + say(one)).join(', ') : Array.isArray(v) ? v.map(say).join(', ') : say(v));
  const say = (v) => (Array.isArray(v) ? (v.length ? v.length + ': ' + v.map((one) => (isBag(one) || Array.isArray(one) ? say(Object.values(one)[0] ?? '') : say(one))).join(', ') : 'nobody') : isBag(v) ? Object.entries(v).map(([k, one]) => k + ' ' + say(one)).join(', ') : word(v));
  // A step often hands on everything it got. Only what it changed is news.
  const news = (before, after) => {
    if (!isBag(before) || !isBag(after)) return say(after);
    const changed = Object.entries(after).filter(([k, v]) => !same(v, before[k]));
    return changed.length ? changed.map(([k, v]) => k + ' ' + say(v)).join(', ') : 'nothing new';
  };
  const step = (from, name, now) => {
    const { run } = kit.load(from + name);
    if (typeof run !== 'function') throw new Error(name + ' has no exports.run');
    return copy(run(copy(now)));
  };
  const all = (from, input) => W.steps.reduce((now, name) => step(from, name, now), copy(input));
  const run = (input) => say(all('', input));
  const should = (input) => say(all('truth/', input));

  let input = copy(W.tries[1].input), turn = 0, busy = false, at = -1, values = [], out = null, want = null, stuck = null, why = '', label = W.tries[1].label;
  const clean = () => { at = -1; values = []; out = null; want = null; stuck = null; why = ''; };
  const load = (more, text) => { input = copy({ ...input, ...more }); label = text; clean(); kit.trace('load', { text, ms: 200 }); };
  const options = Object.fromEntries(W.inputs.map(({ key }) => [key, W.tries.map((one) => one.input[key]).filter((v, i, list) => v !== undefined && list.findIndex((other) => same(v, other)) === i)]));

  const go = async () => {
    busy = true; clean(); turn++;
    const id = 'r' + turn;
    want = should(input);
    kit.trace('feed', { id, text: say(input[W.inputs[0].key]), ms: 500 }, true);
    await kit.settle();
    let now = copy(input);
    try {
      for (let i = 0; i < W.steps.length; i++) {
        let next;
        try { next = step('', W.steps[i], now); } catch (error) { stuck = i; why = errorText(error); kit.trace('fall', { id, by: i, ms: 500 }, true); await kit.settle(); return; }
        const text = i === W.steps.length - 1 ? say(next) : news(now, next);
        kit.trace('work', { id, by: i, text, ms: 700 }, true);
        await kit.settle();
        at = i; values = [...values, text]; now = next;
      }
      out = say(now);
      kit.trace('done', { id, text: out, ok: out === want, ms: 600 }, true);
      await kit.settle();
    } finally { busy = false; }
  };

  const t = {
    first: copy(W.tries[0].input),
    run: async (one) => run({ ...W.tries[1].input, ...one }),
    should: (one) => should({ ...W.tries[1].input, ...one }),
    same: async (i) => {
      const [is, must] = [run(W.tries[i].input), should(W.tries[i].input)];
      if (is !== must) throw new Error('It says "' + is + '". It should be "' + must + '".');
      return true;
    },
    wait: kit.wait,
  };
  const wrong = () => out !== null && out !== want;
  return {
    t,
    press: (id) => {
      if (busy) return;
      if (id === 'go') return go();
      const key = id.slice(2), list = options[key];
      if (!id.startsWith('k-') || !list || list.length < 2) return;
      const next = list[(list.findIndex((v) => same(v, input[key])) + 1) % list.length];
      load({ [key]: next }, 'Your own idea');
    },
    lever: (id) => { const i = Number(id.slice(1)); if (!busy && W.tries[i]) load(W.tries[i].input, W.tries[i].label); },
    table: () => ({ kind: 'case', steps: W.steps, thing: W.thing, at, values, out, ok: out === null ? null : !wrong(), busy, stuck }),
    screen: () => ({
      title: W.place,
      clock: '',
      lines: [
        { text: label, tone: 'soft' },
        ...(busy ? [{ text: 'Working...', tone: 'soft' }] : []),
        ...(out !== null && !busy ? [{ text: 'It says', right: out, tone: wrong() ? 'bad' : 'good' }] : []),
      ],
      knobs: W.inputs.map(({ key, label: name }) => {
        const v = input[key], list = Array.isArray(v) ? v : null;
        return { id: 'k-' + key, label: name, value: list ? String(list.length) : say(v), ...(list ? { rows: list.slice(0, 6).map(row) } : {}), fixed: options[key].length < 2 };
      }),
      buttons: [{ id: 'go', label: W.button, off: busy }],
      broken: busy ? null : stuck !== null ? W.steps[stuck] + ' stopped: ' + why : wrong() ? 'It should be: ' + want : null,
      records: { head: ['Step', 'What it made'], rows: values.map((text, i) => [W.steps[i], text]) },
    }),
  };
};`}`;
};

export const anyCase: Family = {
  id: 'case',
  causes: { [CAUSE]: cause },
  harness,
  given: GIVEN,
  checks: (s) => body(s).tries.map(({ label, ifFails, share }, i) => ({ id: tryId(i), label, code: `return await t.same(${i});`, ifFails, share })),
  levers: (s) => body(s).tries.slice(0, LEVERS).map(({ label }, i) => ({ id: `s${i}`, label, kind: 'button' })),
  checkHelp: (s) => {
    const { inputs, tries } = body(s);
    const [{ key }] = inputs;
    const example = JSON.stringify({ [key]: tries[0].input[key] }).slice(0, 60);
    return [`await t.run(${example})   runs it, gives the words`, `t.should(${example})      what it should be`, 't.first                     what the client had'];
  },
  opening: (s) => [s.hello, s.worry, body(s).ask],
  decision: (s) => ({
    question: `${body(s).decision.situation} What do you tell ${s.client.name} to do?`,
    choices: body(s).decision.choices.map(({ label, later }, i) => ({ id: `c${i}`, label, later })),
  }),
  sana: (s) => ({
    meet: `${s.client.name} told you a reason. Is that something they saw, or something they guessed?`,
    plan: 'Follow one thing through every step. Where does it stop being true?',
    brief: 'Quill knows only what you put in the envelope. What would you want to know if you were Quill?',
    desk: 'The crew did what you asked for. What did you not ask for?',
    direct: 'Which fix would still be right on a very different day?',
    dark: 'No crew now. You have already seen everything you need.',
  }),
  allGood: (s) => body(s).allGood,
  // The words that change with the work come from `wordsOf`.
};

export const wordsOf = (s: Skin): Wording => {
  const { field, it } = body(s);
  return { ...WORDS[field], it, busy: 'Quill is working' };
};

/** Lines that change with the career, whole, so they can be recorded. */
export const caseSpoken = () => Object.values(WORDS).map(({ sure }) => ({ by: 'quill', text: sure }));
