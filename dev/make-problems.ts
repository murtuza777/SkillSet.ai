import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { gzipSync } from 'node:zlib';

import { CAUSE } from '../game/case';
import { caseAnswer, toCase, type Order } from '../game/case-rules';
import { buildMission, withFix } from '../game/mission';
import { proveCase } from '../game/prove-case';
import type { RunBox } from '../game/prove';
import { draw } from '../game/traps';
import type { CheckResults, FieldId, Size, Skin } from '../game/types';
import { complete, type Job } from '../server/ai';
import { answerOf, caseJob, mendCase, readerJob } from '../server/case-job';
import type { Env } from '../server/env';
import { build } from '../server/jobs';

/**
 * Makes new problems ahead of time: the AI writes one, the box tries it, what does not hold goes back once or twice,
 * Quill has to solve it with a good brief, and a strict reader looks at the words. Only what passes all of it is kept.
 * It stops by itself when the money is spent. Run by .github/workflows/problems.yml.
 */
const { AZURE_API_KEY, AI_ENDPOINT, AI_MODEL, AI_OPTIONS, AI_PRICE_IN, AI_PRICE_OUT, COUNT = '3', DOLLARS = '0.10', ONLY = '', OUT = 'problems.json', CHILD = 'prove-child.cjs' } = process.env;
const env = { AI_ENDPOINT, AI_MODEL, AI_OPTIONS, AI_PRICE_IN, AI_PRICE_OUT, AI_API_KEY: AZURE_API_KEY } as unknown as Env;
const want = Number(COUNT), limit = Number(DOLLARS);

// ---- the box, in a process that knows nothing
const child = spawn(process.execPath, ['--no-warnings', '--permission', '--allow-worker', `--allow-fs-read=${CHILD}`, CHILD], { env: {}, stdio: ['pipe', 'pipe', 'inherit'] });
const waiting = new Map<number, (results: CheckResults) => void>();
let asked = 0;
createInterface({ input: child.stdout }).on('line', (line) => { const { n, results } = JSON.parse(line) as { n: number; results: CheckResults }; waiting.get(n)?.(results); waiting.delete(n); });
const run: RunBox = (job) => new Promise((go) => { const n = ++asked; waiting.set(n, go); child.stdin.write(`${JSON.stringify({ n, job })}\n`); });

// ---- the money
let spent = 0;
const price = (tokensIn: number, tokensOut: number) => (tokensIn * Number(AI_PRICE_IN) + tokensOut * Number(AI_PRICE_OUT)) / 1e6;
class NoMoney extends Error {}
const ask = async <T>(job: Job<T>): Promise<T> => {
  // Nobody may start something that could go over the limit.
  const worst = price((job.system.length + job.user.length) / 3, job.maxTokens + 1500);
  if (spent + worst > limit) throw new NoMoney('The money is spent');
  spent += worst;
  try {
    const answer = await complete(env, job);
    spent += price(answer.tokensIn, answer.tokensOut) * answer.tries - worst;
    times.push(answer.tokensOut);
    return answer.read();
  } finally { save(); }
};
const times: number[] = [];

export interface Made { skin: Skin; order: Order; solved: string; blind: string; mends: number }
const made: Made[] = [];
const save = () => writeFileSync(OUT, JSON.stringify({ spent, made }));

const count: Record<string, number> = {};
const note = (what: string) => { count[what] = (count[what] ?? 0) + 1; };

/** How often the real Quill solves it. */
const solve = async (skin: Skin, clues: string[], files: string[], times: number) => {
  const mission = buildMission(skin, CAUSE);
  let good = 0;
  const why: string[] = [];
  for (let i = 0; i < times; i++) {
    const answer = await ask(build(mission, { text: '', clues, files }, {})).catch((error) => { if (error instanceof NoMoney) throw error; return null; });
    if (!answer) { why.push('no answer'); continue; }
    const changed = Object.fromEntries(answer.files.filter(({ name }) => files.includes(name)).map(({ name, code }) => [name, code]));
    const results = await run({ files: withFix(mission.files, changed), harness: mission.harness, mode: 'checks', checks: mission.checks });
    const failed = mission.checks.filter(({ id }) => !results[id]?.ok);
    if (failed.length) why.push(`${failed[0].label}: ${results[failed[0].id]?.why}`); else good++;
  }
  return { good, why };
};

const one = async (order: Order): Promise<void> => {
  const name = `${order.field}/${order.size}`;
  const log = (text: string) => console.log(`${name} | ${order.trap.slice(0, 46)} | ${text}`);
  let answer;
  try { answer = await ask(caseJob(order)); } catch (error) { if (error instanceof NoMoney) throw error; note('wrong form'); return log(`wrong form: ${String(error).slice(0, 260)}`); }
  let skin = toCase(`c-${crypto.randomUUID().slice(0, 13)}`, order, answer);
  let mends = 0;
  const mend = async (problems: string[]) => {
    mends++;
    const parts = await ask(mendCase(skin, order, problems));
    const better = caseAnswer.safeParse({ ...answerOf(skin), ...parts });
    if (!better.success) return `mended into a wrong form: ${better.error.issues[0].path.join('.')} ${better.error.issues[0].message}`;
    skin = toCase(skin.id, order, better.data);
    return '';
  };
  const hold = async () => {
    for (;;) {
      const problems = await proveCase(skin, run);
      if (!problems.length) return true;
      log(`does not hold (${mends}): ${problems.slice(0, 3).join(' // ').slice(0, 420)}`);
      if (mends >= 3) return false;
      const wrong = await mend(problems);
      if (wrong) { log(wrong); return false; }
    }
  };
  try {
    if (!(await hold())) return note('never held');
    const read = await ask(readerJob(skin));
    if (!read.good && read.problems.length) {
      log(`the reader: ${read.problems.join(' // ').slice(0, 600)}`);
      const wrong = await mend([...read.problems.map((text) => `A reader says: ${text}`), 'Everything else has to stay true.']);
      if (wrong) { note('bad words'); return log(wrong); }
      if (!(await hold())) return note('broke while mending');
      const again = await ask(readerJob(skin));
      if (!again.good && again.problems.length > 1) { note('bad words'); return log(`the reader again: ${again.problems.join(' // ').slice(0, 600)}`); }
    }
    const { broken } = skin.case!;
    const good = await solve(skin, ['story', 'log'], [broken], 3);
    if (good.good < 2) { note('Quill can not solve it'); return log(`Quill solves only ${good.good} of 3: ${good.why.join(' // ').slice(0, 300)}`); }
    const blind = await solve(skin, ['guess'], [skin.case!.steps.find(({ name }) => name !== broken)!.name], 1);
    made.push({ skin, order, solved: `${good.good}/3`, blind: `${blind.good}/1`, mends });
    note('good');
    save();
    log(`GOOD after ${mends} mends, Quill ${good.good}/3, blind ${blind.good}/1: ${skin.title} (${skin.place})`);
  } catch (error) {
    if (error instanceof NoMoney) throw error;
    note('error');
    log(`error: ${String(error).slice(0, 260)}`);
  }
};

const FIELDS: FieldId[] = ['code', 'marketing', 'business'], SIZES: Size[] = ['shop', 'shop', 'mid', 'big'];
const kinds = FIELDS.flatMap((field) => SIZES.map((size) => ({ field, size }))).filter(({ field, size }) => !ONLY || ONLY.split(',').some((only: string) => `${field}/${size}`.includes(only)));
const had: string[] = [];
let next = 0, over = false;
const from = Date.now();
await Promise.all(Array.from({ length: 6 }, async () => {
  while (!over && made.length < want && next < want * 4) {
    // Every career and size gets its turn, shops twice as often.
    const { field, size } = kinds[next++ % kinds.length];
    const order = draw(field, size, had);
    had.push(order.trap);
    await one(order).catch((error) => { over = true; console.log(String(error)); });
  }
}));
save();
child.kill();
console.log(JSON.stringify({ tried: next, ...count, dollars: Number(spent.toFixed(4)), seconds: Math.round((Date.now() - from) / 1000), tokensOut: Math.round(times.reduce((a, b) => a + b, 0) / (times.length || 1)) }));
// The log is the easiest way to look at them from afar.
const packed = gzipSync(JSON.stringify(made)).toString('base64');
for (let i = 0; i < packed.length; i += 4000) console.log(`PACK ${packed.slice(i, i + 4000)}`);
