import { z } from 'zod';

import { cutGap } from './mission';
import type { CaseBody, FieldId, Look, Size, Skin } from './types';

/**
 * What an AI has to hand in. The form is strict, because everything after it is a machine:
 * short texts for a phone screen, small steps of code that only count and compare, and exact expected words.
 */
const line = (max: number, min = 1) => z.string().transform((text) => fit(text.replace(/\s+/g, ' ').trim(), max)).pipe(z.string().min(min).max(max));
/** A text that is too long loses its last sentences. One long sentence stays as it is, and is refused. */
const fit = (text: string, max: number) => {
  if (text.length <= max) return text;
  const sentences = text.match(/[^.!?]+[.!?]+["')]*\s*/g) ?? [];
  let short = '';
  for (const one of sentences) { if ((short + one).trim().length > max) break; short += one; }
  return short.trim() || text;
};
const word = z.string().trim().toLowerCase().regex(/^[a-z][a-z -]{1,21}$/);
const cell = z.union([z.string().max(60), z.number(), z.boolean(), z.null()]);
const value = z.union([cell, z.array(z.union([cell, z.array(cell).max(4), z.record(z.string().max(20), cell)])).max(12)], { error: 'an input is a text, a number, true or false, or a list of flat rows like [{"name":"Ann","paid":30}]: no object by itself, and no list inside a row, write one row for each instead' });

/** The steps count, compare and pick. Whatever reaches for more than that is not a step. */
const OUTSIDE = /\b(import|require|process|globalThis|window|document|self|fetch|XMLHttpRequest|WebSocket|Worker|eval|Function|constructor|__proto__|prototype|setTimeout|setInterval|postMessage|Promise|async|await|while|Math\.random|Date\.now|localStorage)\b|new Date\(\)/;
const code = z.string().trim().min(20).max(1100)
  .refine((text) => text.includes('exports.run ='), 'a step needs "exports.run ="')
  .superRefine((text, ctx) => { const found = OUTSIDE.exec(text)?.[0]; if (found) ctx.addIssue({ code: 'custom', message: `a step may only use its input, and the word "${found}" is not allowed, not even as a name` }); })
  .refine((text) => text.split('\n').every((one) => one.length <= 130), 'a line of code is too long');
const fileName = z.string().trim().toLowerCase().transform((text) => text.replace(/\.js$/, '')).pipe(z.string().regex(/^[a-z][a-z-]{1,13}$/));

const names = (value: unknown) => (value && typeof value === 'object' ? Object.keys(value).sort().join() : '');
const change = z.object({ does: line(170), code });

/**
 * The first half: only the machine. All steps are right, and next to them is what somebody made of one of them.
 * It is small, so a wrong one costs little, and code can say exactly what is wrong.
 */
export const draftRules = z.object({
  rule: line(260),
  mistake: line(260),
  inputs: z.array(z.object({ key: z.string().regex(/^[a-z][A-Za-z]{0,17}$/), label: line(28) })).min(1).max(5),
  steps: z.array(z.object({ name: fileName, about: line(60), code })).min(3).max(5),
  broken: fileName,
  wrong: z.object({ code }),
  // More than one, and our code takes the first that is a real trap.
  quick: z.preprocess((all) => (Array.isArray(all) ? all.slice(0, 3) : all && typeof all === 'object' ? [all] : all), z.array(change).min(1)),
  over: change,
  tries: z.array(z.object({ label: line(52), input: z.record(z.string(), value) })).min(6).max(16),
}).superRefine((draft, ctx) => {
  const no = (path: PropertyKey[], message: string) => ctx.addIssue({ code: 'custom', path, message });
  const all = draft.steps.map(({ name }) => name), keys = draft.inputs.map(({ key }) => key).sort().join();
  if (new Set(all).size !== all.length) no(['steps'], 'two steps have the same name');
  if (!all.includes(draft.broken)) no(['broken'], 'has to be the name of one of the steps');
  draft.tries.forEach(({ input }, i) => { if (names(input) !== keys) no(['tries', i, 'input'], `has to have exactly these keys: ${keys}`); });
  // "Ad: A, B, C" is a sentence out of a school book. Nobody sees that at work.
  const bare = draft.tries.flatMap(({ input }) => JSON.stringify(input).match(/"[A-Z]"/g) ?? []);
  if (new Set(bare).size > 1) no(['tries'], `has names like ${bare[0]}. Give people, goods and places real names`);
  if (draft.steps.find(({ name }) => name === draft.broken)?.code.trim() === draft.wrong.code.trim()) no(['wrong', 'code'], 'is the same as the right step in "steps". Here goes the text of that step WITH the mistake, as it is today. "steps" has the text without it');
});
export type Draft = z.infer<typeof draftRules>;
/** The step that somebody broke, the way it should be. */
export const rightOf = ({ steps, broken }: Draft) => steps.find(({ name }) => name === broken)!.code;

const words = z.object({ label: line(80), say: line(230), plain: line(190) });
const rows = z.array(z.array(z.union([z.string(), z.number(), z.boolean()]).transform((one) => String(one).trim() || '-').pipe(line(34))).min(2).max(4)).transform((all) => all.slice(0, 5));

/** The second half: everything people say, written around what the machine really does. */
export const storyRules = z.preprocess((raw) => {
  // These two belong to `tell`, and often lie next to it.
  const all = raw as { tell?: object; jargon?: unknown; blame?: unknown } | null;
  return all && typeof all.tell === 'object' ? { ...all, tell: { jargon: all.jargon, blame: all.blame, ...all.tell } } : raw;
}, z.object({
  title: line(46),
  hook: line(80),
  company: line(30),
  clientJob: line(60),
  hello: line(110),
  worry: line(250),
  ask: line(130),
  it: word,
  button: line(16),
  thing: z.object({ one: word, many: word }),
  who: z.object({ one: word, many: word }),
  right: words,
  quick: words,
  over: words,
  /** `n` is the number of the situation, so that none is mixed up when one is forgotten. */
  tries: z.array(z.object({ n: z.number().int(), ifFails: line(170), share: z.number().min(0).max(100) })).min(1).max(12),
  guess: line(120),
  story: line(170),
  clue: line(200),
  questions: z.array(z.object({ label: line(56), say: line(210), words: z.array(z.string().trim().toLowerCase().min(2).max(20)).min(1).max(8) })).min(4).max(5),
  scout: z.array(z.object({ label: line(48), report: line(250), rows: rows.nullish().transform((all) => all?.length ? all : undefined) })).min(3).max(3),
  chain: z.array(line(100)).length(5),
  breaksAt: z.number().int().min(0).max(4),
  gapHint: line(170),
  tell: z.object({ cause: line(210), fix: line(170), jargon: line(130), blame: line(110) }),
  decision: z.object({ situation: line(210), choices: z.array(z.object({ label: line(80), later: line(210) })).length(3) }),
  otherSays: z.preprocess((text) => text || undefined, line(150).optional()),
  senior: line(430),
  allGood: line(190),
}));
export type Story = z.infer<typeof storyRules>;

/** What the machine found out about a draft: which situations to use, what every version says there, and which piece can go missing. */
export type Said = Record<'right' | 'broken' | 'quick' | 'over', string | null>;
export interface Facts { pick: number[]; quick: number; said: Said[]; gap: string; lazy?: string }

export const quote = (text: string | null) => (text === null ? 'it breaks down' : JSON.stringify(text));

/** The table an AI needs to repair its own work: not what it thinks happens, but what happens. */
export const table = (tries: { label: string; input: object }[], all: Said[][]) => tries.map(({ label, input }, i) => {
  const { right, broken, over } = all[0][i];
  const other = (name: string, text: string | null) => `${name} ${text === right ? 'the same' : quote(text)}`;
  return `${i + 1}. "${label}" ${JSON.stringify(input)}: right ${quote(right)}, ${other('wrong', broken)}, ${all.map((said, n) => other(`quick ${n + 1}`, said[i].quick)).join(', ')}, ${other('over', over)}`;
}).join('\n');

/** The same for whoever writes the story: what people see when this situation goes wrong, whoever broke it. */
export const outcomes = (tries: { label: string; input: object }[], said: Said[]) => tries.map(({ label, input }, i) => {
  const { right, broken, quick, over } = said[i];
  const see = (text: string | null) => (text === null ? 'see nothing, it breaks down' : `see ${quote(text)}`);
  const later = quick !== right ? quick : over;
  return `${i + 1}. "${label}" ${JSON.stringify(input)}: right is ${quote(right)}. ${broken !== right ? `WRONG TODAY: people ${see(broken)}` : later !== right ? `Works today. After a bad repair people ${see(later)}` : 'Works today'}.`;
}).join('\n');

const HEAD = /exports\.run = \(\{([^{}]+)\}\) => \{\n/;
const ONE = String.raw`\w+(?:\.length)? === (?:-?[\d.]+|'[^'\n]{0,16}')`;
/** One line that names one case and hands back what is written in it. No calls, no other code. */
const LAZY = new RegExp(String.raw`^if \((${ONE}(?: && ${ONE})?)\) return (\{[\w\s'",:.$%\[\]{}-]{1,92}\});$`);
/** The names that the wrong step takes out of its input. */
export const namesIn = ({ wrong }: Draft) => (HEAD.exec(wrong.code)?.[1] ?? '').split(',').map((name) => name.trim()).filter((name) => /^\w+$/.test(name));
/**
 * The laziest repair there is, and a very real one: the answer for the one complaint, written in by hand.
 * It goes in place of the last quick fix. A browser sends the line, so it is read as strictly as everything from outside.
 */
export const withLazy = (draft: Draft, line: string): Draft | null => {
  const head = HEAD.exec(draft.wrong.code), found = LAZY.exec(line);
  if (!head || !found) return null;
  const at = head.index + head[0].length;
  const does = `If ${found[1].replaceAll(' && ', ' and ').replaceAll(' === ', ' is ')}, it gives back the right answer for that one case, written in by hand.`;
  return { ...draft, quick: [...draft.quick.slice(0, 2), { does, code: `${draft.wrong.code.slice(0, at)}  ${line}\n${draft.wrong.code.slice(at)}` }] };
};

/** Reads an answer. What is wrong with its form is said in words that an AI can work with. */
export const readForm = <T>(rules: z.ZodType<T>, raw: unknown): { value: T | null; problems: string[] } => {
  const { success, data, error } = rules.safeParse(raw);
  if (success) return { value: data, problems: [] };
  return {
    value: null,
    problems: error.issues.slice(0, 8).map(({ path, message, ...more }) => {
      const now = path.reduce<unknown>((value, key) => (value as Record<PropertyKey, unknown> | undefined)?.[key], raw);
      const most = 'maximum' in more && typeof now === 'string' ? ` It has ${now.length} letters, at most ${String(more.maximum)} fit. Say it shorter.` : '';
      return `Wrong form at ${path.join('.')}: ${message}.${most} You wrote: ${(JSON.stringify(now) ?? 'nothing').slice(0, 120)}`;
    }),
  };
};

/** What we decide before the AI writes: who calls, from where, and what kind of mistake it is about. */
export interface Order {
  field: FieldId;
  size: Size;
  /** The mistake, or `about` and `slip` in one line. */
  trap: string;
  /** A part of the work and a way to slip. The AI finds the mistake between them. */
  about?: string;
  slip?: string;
  place: string;
  client: { name: string; look: Look };
  other?: { name: string; job: string; look: Look; ai: boolean };
  people: number;
  letter: string;
  /** Drawn at random too, so that no two clients think and do the same. */
  mood?: { guess: string; tried: string; aside: string };
}

/** A new name for the company takes the place of the old one in every sentence, also where only its first word is said. */
const renamed = <T extends object>(before: T, now: T): T => {
  const [old, name] = [before, now].map((all) => (all as { company?: unknown }).company);
  if (typeof old !== 'string' || typeof name !== 'string' || !old || !name || old === name) return now;
  const [short, first] = [old, name].map((all) => all.split(' ')[0]);
  const alone = short.length > 3 && /^\p{L}+$/u.test(short) && !name.includes(short) ? new RegExp(`(?<!\\p{L})${short}(?!\\p{L})`, 'gu') : null;
  const swap = (text: string) => { const all = text.replaceAll(old, () => name); return alone ? all.replace(alone, () => (first.length > 3 ? first : name)) : all; };
  const walk = (part: unknown): unknown => typeof part === 'string' ? swap(part) : Array.isArray(part) ? part.map(walk) : part && typeof part === 'object' ? Object.fromEntries(Object.entries(part).map(([key, one]) => [key, walk(one)])) : part;
  return { ...(walk(now) as T), company: name };
};

/** Takes over what the AI changed. A part that was fine and comes back in a wrong form stays as it was. */
export const mendWith = <T extends object>(rules: z.ZodType, raw: T, better: object): T => {
  const bad = (all: object, key: string) => rules.safeParse(all).error?.issues.some(({ path }) => path[0] === key) ?? false;
  let now = raw;
  for (const [key, part] of Object.entries(better)) {
    const next = { ...now, [key]: part as unknown };
    if (key !== 'plan' && (bad(now, key) || !bad(next, key))) now = next;
  }
  return renamed(raw, now);
};

const ending = (tries: Story['tries'], place: number) => { const { ifFails, share } = tries.find(({ n }) => n === place + 1) ?? { ifFails: '', share: 0 }; return { ifFails, share }; };

/** Puts the two halves together. */
export const toCase = (id: string, order: Order, draft: Draft, { pick, quick: n, said, gap }: Facts, story: Story): Skin => {
  // In an app the steps are files. In a campaign or a report they are just steps.
  const file = (name: string) => (order.field === 'code' ? `${name}.js` : name);
  const { title, hook, company, clientJob, hello, worry, thing, who, button, otherSays, right, quick, over, tries, gapHint, ...rest } = story;
  const { client, other, field, size, trap, people } = order;
  const body: CaseBody = {
    ...rest, field, size, trap, people, inputs: draft.inputs,
    steps: draft.steps.map((step) => ({ ...step, name: file(step.name), code: step.name === draft.broken ? draft.wrong.code : step.code })),
    broken: file(draft.broken),
    right: { ...right, file: file(draft.broken), code: rightOf(draft) },
    quick: { ...quick, file: file(draft.broken), code: draft.quick[n].code },
    over: { ...over, file: file(draft.broken), code: draft.over.code },
    tries: pick.map((i, place) => ({ ...draft.tries[i], want: said[place]?.right ?? '', ...ending(tries, place) })),
    gap: { answer: gap, hint: gapHint },
    ...(other && otherSays ? { other: { ...other, says: otherSays } } : {}),
  };
  return {
    id, family: 'case', title, hook: hook.replace(/\.$/, ''), place: company, client: { ...client, job: clientJob }, hello, worry, thing, who, button,
    item: thing.one, price: 1, spots: ['', ''], spot: '', case: body,
  };
};

const blank = { label: '', say: '', plain: '' };
const NOTHING: Story = {
  title: '', hook: '', company: '', clientJob: '', hello: '', worry: '', ask: '', it: 'app', button: 'Go', thing: { one: 'thing', many: 'things' }, who: { one: 'person', many: 'people' },
  right: blank, quick: blank, over: blank, tries: [], guess: '', story: '', clue: '', questions: [], scout: [], chain: ['', '', '', '', ''], breaksAt: 0, gapHint: '',
  tell: { cause: '', fix: '', jargon: '', blame: '' }, decision: { situation: '', choices: [] }, senior: '', allGood: '',
};
/** A draft that can run, long before anybody has written a word for it. */
export const sketch = (order: Order, draft: Draft, facts: Facts) => toCase('draft', order, draft, facts, NOTHING);
export const bones = (order: Order, draft: Draft, quick = 0) => sketch(order, draft, { pick: draft.tries.map((_, i) => i), quick, said: [], gap: 'exports' });

/** Everything that can be said about a case without running it. */
export const readCase = (skin: Skin): string[] => {
  const c = skin.case!;
  const problems: string[] = [];
  const names = c.steps.map(({ name }) => name);
  const has = (what: string, ok: boolean) => { if (!ok) problems.push(what); };
  has('Two steps have the same name', new Set(names).size === names.length);
  has(`"broken" is not one of the steps: ${c.broken}`, names.includes(c.broken));
  has('The right fix has to change the broken step', c.right.file === c.broken);
  has('The quick fix changes a step that does not exist', names.includes(c.quick.file));
  has('The third fix changes a step that does not exist', names.includes(c.over.file));
  const before = c.steps.find(({ name }) => name === c.broken)?.code ?? '';
  has('The right fix is the same as the broken step', before.trim() !== c.right.code.trim());
  has('The missing piece (gap.answer) is not in the right code, letter by letter', c.right.code.includes(c.gap.answer));
  const holder = c.right.code.split('\n').filter((line) => line.includes(c.gap.answer)).at(-1);
  has('The missing piece (gap.answer) is already in the broken step', holder !== undefined && !before.includes(holder));
  has('The missing piece (gap.answer) has to be on one line', !c.gap.answer.includes('\n'));
  const keys = c.inputs.map(({ key }) => key).sort().join();
  has('Every situation needs exactly the inputs that are listed, no more and no less', c.tries.every(({ input }) => Object.keys(input).sort().join() === keys));
  has('There are too few different situations', c.tries.length >= 6);
  has('Two situations are the same', new Set(c.tries.map(({ input }) => JSON.stringify(input))).size === c.tries.length);
  has('Two situations have the same label', new Set(c.tries.map(({ label }) => label.toLowerCase())).size === c.tries.length);
  has('The expected words are nearly always the same', new Set(c.tries.map(({ want }) => want)).size >= 3);
  has('Two questions are the same', new Set(c.questions.map(({ label }) => label.toLowerCase())).size === c.questions.length);
  has('Somebody who disagrees is missing', c.size === 'shop' || Boolean(c.other));
  return problems;
};

/** The right step without its missing piece must not work. */
export const holeOf = (mission: Parameters<typeof cutGap>[0]) => cutGap(mission).join('0');
