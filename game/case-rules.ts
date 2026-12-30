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
const value = z.union([cell, z.array(z.union([z.string().max(60), z.number(), z.record(z.string().max(20), cell)])).max(12)]);

/** The steps count, compare and pick. Whatever reaches for more than that is not a step. */
const OUTSIDE = /\b(import|require|process|globalThis|window|document|self|fetch|XMLHttpRequest|WebSocket|Worker|eval|Function|constructor|__proto__|prototype|setTimeout|setInterval|postMessage|Promise|async|await|while|Math\.random|Date\.now|localStorage)\b|new Date\(\)/;
const code = z.string().trim().min(20).max(1100)
  .refine((text) => text.includes('exports.run ='), 'a step needs "exports.run ="')
  .refine((text) => !OUTSIDE.test(text), 'a step may only use its input')
  .refine((text) => text.split('\n').every((one) => one.length <= 130), 'a line of code is too long');
const fileName = z.string().trim().toLowerCase().transform((text) => text.replace(/\.js$/, '')).pipe(z.string().regex(/^[a-z][a-z-]{1,13}$/));

const fix = z.object({ label: line(80), say: line(230), plain: line(190), file: fileName, code });

export const caseAnswer = z.object({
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
  inputs: z.array(z.object({ key: z.string().regex(/^[a-z][A-Za-z]{0,17}$/), label: line(28) })).min(1).max(5),
  steps: z.array(z.object({ name: fileName, about: line(60), code })).min(3).max(5),
  broken: fileName,
  right: fix,
  quick: fix,
  over: fix,
  tries: z.array(z.object({ label: line(52), input: z.record(z.string(), value), want: line(64), ifFails: line(170), share: z.number().min(0).max(100) })).min(6).max(14),
  guess: line(120),
  story: line(170),
  clue: line(200),
  questions: z.array(z.object({ label: line(56), say: line(210), words: z.array(z.string().trim().toLowerCase().min(2).max(20)).min(1).max(8) })).min(4).max(5),
  scout: z.array(z.object({ label: line(48), report: line(250), rows: z.array(z.array(line(34)).min(2).max(4)).max(4).nullish().transform((rows) => rows?.length ? rows : undefined) })).min(3).max(3),
  chain: z.array(line(100)).length(5),
  breaksAt: z.number().int().min(0).max(4),
  gap: z.object({ answer: z.string().trim().min(3).max(80), hint: line(170) }),
  tell: z.object({ cause: line(210), fix: line(170), jargon: line(130), blame: line(110) }),
  decision: z.object({ situation: line(210), choices: z.array(z.object({ label: line(80), later: line(210) })).length(3) }),
  otherSays: line(150).nullish(),
  senior: line(430),
  allGood: line(190),
});
export type CaseAnswer = z.infer<typeof caseAnswer>;

/** Reads an answer. What is wrong with its form is said in words that an AI can work with. */
export const readAnswer = (raw: unknown): { answer: CaseAnswer | null; problems: string[] } => {
  const { success, data, error } = caseAnswer.safeParse(raw);
  if (success) return { answer: data, problems: [] };
  return {
    answer: null,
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
  trap: string;
  place: string;
  client: { name: string; look: Look };
  other?: { name: string; job: string; look: Look; ai: boolean };
  people: number;
  letter: string;
}

/** The order that a finished case came from. The letter is not kept, its company has a name by now. */
export const orderOf = ({ client: { name, look }, place, case: c }: Skin): Order => {
  const { field, size, trap, people, other } = c!;
  return { field, size, trap, place, people, letter: place[0], client: { name, look }, ...(other ? { other: { name: other.name, job: other.job, look: other.look, ai: other.ai } } : {}) };
};

/** Puts the order and the answer together. */
export const toCase = (id: string, order: Order, answer: CaseAnswer): Skin => {
  // In an app the steps are files. In a campaign or a report they are just steps.
  const file = (name: string) => (order.field === 'code' ? `${name}.js` : name);
  const change = (one: CaseAnswer['right']) => ({ ...one, file: file(one.file) });
  const { title, hook, company, clientJob, hello, worry, thing, who, button, otherSays, ...rest } = answer;
  const { client, other, field, size, trap, people } = order;
  const body: CaseBody = {
    ...rest, field, size, trap, people,
    steps: rest.steps.map((step) => ({ ...step, name: file(step.name) })),
    broken: file(rest.broken),
    right: change(rest.right), quick: change(rest.quick), over: change(rest.over),
    ...(other && otherSays ? { other: { ...other, says: otherSays } } : {}),
  };
  return {
    id, family: 'case', title, hook: hook.replace(/\.$/, ''), place: company, client: { ...client, job: clientJob }, hello, worry, thing, who, button,
    item: thing.one, price: 1, spots: ['', ''], spot: '', case: body,
  };
};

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
  has('The missing piece (gap.answer) is already in the broken step', !before.includes(c.gap.answer));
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
