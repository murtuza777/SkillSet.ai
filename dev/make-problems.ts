import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { gzipSync } from 'node:zlib';

import { CAUSE } from '../game/case';
import { draftRules, mendWith, readForm, rightOf, storyRules, toCase, type Draft, type Facts, type Order, type Story } from '../game/case-rules';
import { buildMission, withFix } from '../game/mission';
import { arrange, proveCase } from '../game/prove-case';
import type { RunBox } from '../game/prove';
import { draw } from '../game/traps';
import type { CheckResults, FieldId, Size, Skin } from '../game/types';
import { complete, roomFor, type Job } from '../server/ai';
import { badRule, draftJob, heard, mendDraft, mendStory, readerJob, readStory, storyJob } from '../server/case-job';
import type { Env } from '../server/env';
import { build } from '../server/jobs';

/**
 * Makes new problems ahead of time: the AI writes one, the box tries it, what does not hold goes back once or twice,
 * Quill has to solve it with a good brief, and a strict reader looks at the words. Only what passes all of it is kept.
 * It stops by itself when the money is spent. Run by .github/workflows/problems.yml.
 */
const { AZURE_API_KEY, AI_ENDPOINT, AI_MODEL, AI_OPTIONS, AI_PRICE_IN, AI_PRICE_OUT, COUNT = '3', DOLLARS = '0.10', ONLY = '', OUT = 'problems.json', REPAIRS = '2', WISHES = '', CHILD = 'prove-child.cjs' } = process.env;
const env = { AI_ENDPOINT, AI_MODEL, AI_OPTIONS, AI_PRICE_IN, AI_PRICE_OUT, AI_API_KEY: AZURE_API_KEY } as unknown as Env;
const want = Number(COUNT), limit = Number(DOLLARS), MENDS = Number(REPAIRS);

// ---- the box, in a process that knows nothing
const child = spawn(process.execPath, ['--no-warnings', '--permission', '--allow-worker', `--allow-fs-read=${CHILD}`, CHILD], { env: {}, stdio: ['pipe', 'pipe', 'inherit'] });
const waiting = new Map<number, (results: CheckResults) => void>();
let asked = 0;
createInterface({ input: child.stdout }).on('line', (line) => {
  if (!line.startsWith('{"n":')) return;
  const { n, results } = JSON.parse(line) as { n: number; results: CheckResults };
  waiting.get(n)?.(results);
  waiting.delete(n);
});
const run: RunBox = (job) => new Promise((go) => { const n = ++asked; waiting.set(n, go); child.stdin.write(`${JSON.stringify({ n, job })}\n`); });

// ---- the money
let spent = 0;
const price = (tokensIn: number, tokensOut: number) => (tokensIn * Number(AI_PRICE_IN) + tokensOut * Number(AI_PRICE_OUT)) / 1e6;
class NoMoney extends Error {}
const ask = async <T>(job: Job<T>): Promise<T> => {
  // Nobody may start something that could go over the limit.
  const worst = price((job.system.length + job.user.length) / 3, roomFor(job, env.AI_OPTIONS));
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

const wishes = WISHES.split(';').map((wish: string) => wish.trim().slice(0, 80)).filter(Boolean);

const one = async (order: Order, wish = ''): Promise<void> => {
  const name = `${order.field}/${order.size}`;
  const log = (text: string) => console.log(`${name} | ${order.trap.slice(0, 46)} | ${text}`);
  const id = `c-${crypto.randomUUID().slice(0, 13)}`;
  let mends = 0, step = 'the machine';
  try {
    // First half: a machine that holds.
    let raw = await ask(draftJob(order, wish)), draft: Draft | null = null, found: Facts | null = null;
    for (;;) {
      delete raw.plan;
      const read = readForm(draftRules, raw);
      let { problems } = read;
      draft = read.value;
      if (draft) ({ draft, facts: found, problems } = await arrange(order, draft, run));
      if (draft && found) break;
      log(`machine (${mends}): ${problems.join(' // ').slice(0, 700)}${draft && problems[0].includes('no short piece') ? `\nWRONG ${draft.wrong.code}\nRIGHT ${rightOf(draft)}` : ''}`);
      if (mends++ >= MENDS) return note('machine never held');
      raw = mendWith(draftRules, raw, await ask(mendDraft(raw, order, problems, wish)));
    }
    // Second half: the story around it, read by somebody strict.
    step = 'the story';
    let words = await ask(storyJob(order, draft, found, wish)), story: Story | null = null, read = 0;
    for (let round = 0; ; round++) {
      const { value, problems } = readStory(words, found, order, wish);
      story = value;
      if (story) {
        const slips = problems.length;
        const more = heard((await ask(readerJob(draft, found, story))).problems);
        if (badRule(more)) { note('bad rule'); return log(`bad rule: ${more[0].why.slice(0, 300)} | ${draft.rule}`); }
        read = slips + more.filter(({ serious }) => serious).length;
        // Small things are put right once, and nobody argues about them after that.
        if (!slips && (!more.length || (round && !read))) break;
        problems.push(...more.map(({ field, why }) => `${field}: ${why}`));
        log(`reader (${round}, ${read} serious): ${problems.join(' // ').slice(0, 700)}`);
      } else log(`story (${round}): ${problems.join(' // ').slice(0, 500)}`);
      if (round >= 2) break;
      words = mendWith(storyRules, words, await ask(mendStory(words, order, draft, found, problems, wish)));
    }
    if (!story) return note('story in a wrong form');
    if (read) return note('bad words');
    const skin = toCase(id, order, draft, found, story);
    const left = await proveCase(skin, run);
    if (left.length) { note('did not hold at the end'); return log(`at the end: ${left.join(' // ').slice(0, 400)}`); }
    // Third: Quill has to solve it with a good brief.
    step = 'Quill';
    const { broken } = skin.case!;
    const good = await solve(skin, ['story', 'log'], [broken], 3);
    if (good.good < 2) { note('Quill can not solve it'); return log(`Quill solves only ${good.good} of 3: ${good.why.join(' // ').slice(0, 400)} | the clue: ${skin.case!.clue}`); }
    // How far does a lazy player get, with the client's guess and every part? Only to know it.
    const blind = await solve(skin, ['guess'], skin.case!.steps.map(({ name }) => name), 1);
    made.push({ skin, order, solved: `${good.good}/3`, blind: `${blind.good}/1`, mends });
    note('good');
    save();
    log(`GOOD after ${mends} mends, Quill ${good.good}/3, blind ${blind.good}/1: ${skin.title} (${skin.place}${wish ? `, ${skin.client.job}, for the wish "${wish}"` : ''})`);
  } catch (error) {
    if (error instanceof NoMoney) throw error;
    note(`error in ${step}`);
    log(`error in ${step}: ${String(error).slice(0, 260)}`);
  }
};

const FIELDS: FieldId[] = ['code', 'marketing', 'business'], SIZES: Size[] = ['shop', 'shop', 'mid', 'big'];
const kinds = FIELDS.flatMap((field) => SIZES.map((size) => ({ field, size }))).filter(({ field, size }) => !ONLY || ONLY.split(',').some((only: string) => `${field}/${size}`.includes(only)));
const had: string[] = [];
let next = 0, over = false;
const from = Date.now();
await Promise.all(Array.from({ length: 8 }, async () => {
  while (!over && made.length < want && next < want * 4) {
    // Every career and size gets its turn, shops twice as often.
    const { field, size } = kinds[next++ % kinds.length];
    const order = draw(field, size, had);
    had.push(order.trap);
    await one(order, wishes[(next - 1) % wishes.length]).catch((error) => { over = true; console.log(String(error)); });
  }
}));
save();
child.kill();
console.log(JSON.stringify({ tried: next, ...count, dollars: Number(spent.toFixed(4)), seconds: Math.round((Date.now() - from) / 1000), tokensOut: Math.round(times.reduce((a, b) => a + b, 0) / (times.length || 1)) }));
// The log is the easiest way to look at them from afar.
const packed = gzipSync(JSON.stringify(made)).toString('base64');
for (let i = 0; i < packed.length; i += 4000) console.log(`PACK ${packed.slice(i, i + 4000)}`);
