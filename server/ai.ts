import { z } from 'zod';

import type { Env } from './env';
import type { Job } from './job';
import { allow, priceOf, refused, reserve, settle, uncount } from './money';

export type { Job } from './job';

/**
 * Why the practice crew answers instead of the AI. The game says this out loud.
 * `used`: this visitor had their free part of today. `budget`: everybody together had it. `month`: the same, for the whole month.
 * `limit`: no more new jobs for this visitor today.
 */
export type Quiet = 'off' | 'budget' | 'month' | 'used' | 'limit' | 'error';

interface Reply {
  choices?: { message?: { content?: string | null }; finish_reason?: string }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
}

/** The most tokens one answer may cost. Some models think before they answer, and that counts too. One that does not needs little more than its answer, and a call that breaks off counts in full. Unused room costs nothing. */
export const roomFor = ({ maxTokens, slow }: Pick<Job<unknown>, 'maxTokens' | 'slow'>, options = '') => maxTokens + (options.includes('"disabled"') ? 300 : slow && options.includes('"enabled"') ? 9000 : 1500);

export const shape = (job: Job<unknown>) => (job.form === 'own' ? job.system : `${job.system}\n\nAnswer with one JSON object and nothing else. It must fit this JSON schema:\n${JSON.stringify(z.toJSONSchema(job.schema))}`);

/** Azure said no before doing any work, so it costs nothing. */
class Unpaid extends Error {}
/** Azure read the question and did not answer it. It may charge for the reading. */
class OnlyRead extends Error {}

/** Takes the address in any form Azure shows it: the bare resource, or the full one from the "sample code" box. */
export const chatUrl = (endpoint: string) => (endpoint.includes('/chat/completions') ? endpoint : `${new URL(endpoint).origin}/openai/v1/chat/completions`);

/** Most answers take 1 to 4 seconds. Now and then one takes far longer, and then a second try is faster than waiting. */
const patience = (job: Job<unknown>) => (job.maxTokens > 400 ? 7000 : 4000);

/** One question to the Azure model, without the money rules. Only `ask` below and dev/try-model.ts use it. */
export const complete = async <T>(env: Env, job: Job<T>) => {
  const done = new AbortController();
  const signal = AbortSignal.any([AbortSignal.timeout(job.slow ? 110_000 : 20_000), done.signal]);
  const post = (options: object) => (env.AI_FETCH ?? fetch)(chatUrl(env.AI_ENDPOINT), {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'api-key': env.AI_API_KEY ?? '' },
    body: JSON.stringify({
      model: env.AI_MODEL,
      messages: [{ role: 'system', content: shape(job) }, { role: 'user', content: job.user }],
      response_format: { type: 'json_object' },
      max_completion_tokens: roomFor(job, env.AI_OPTIONS),
      ...options,
    }),
    signal,
  });
  const options = JSON.parse(env.AI_OPTIONS || '{}') as object;
  const once = async () => {
    let response = await post(options);
    // Every model knows other extra settings. One that it does not know must not stop the game.
    if (response.status === 400 && Object.keys(options).length && !/content_filter/.test(await response.clone().text())) response = await post({});
    if (!response.ok) {
      // Only the name of the problem goes into the log. The rest of what Azure says can hold words of the player.
      const why = `Azure answered ${response.status}: ${/"code"\s*:\s*"([\w.-]{1,60})"/.exec(await response.text())?.[1] ?? 'no reason'}`;
      // A 400 can be a question that the filter of Azure stopped.
      throw response.status === 400 ? new OnlyRead(why) : new Unpaid(why);
    }
    return (await response.json()) as Reply;
  };
  let tries = 0, open = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const { choices, usage } = await new Promise<Reply>((go, no) => {
    let failed: unknown;
    const start = () => {
      tries += 1;
      open += 1;
      once().then(go, (error: unknown) => {
        open -= 1;
        // Of two that went wrong, the one that may cost money counts.
        if (!failed || failed instanceof Unpaid) failed = error;
        if (!open) no(failed);
      });
    };
    start();
    if (!job.slow) timer = setTimeout(start, patience(job));
  }).finally(() => { clearTimeout(timer); done.abort(); });
  const text = choices?.[0]?.message?.content ?? '';
  return {
    text,
    /** Two when the first one took too long. Azure may charge for both. */
    tries,
    tokensIn: usage?.prompt_tokens ?? 0,
    tokensOut: usage?.completion_tokens ?? 0,
    read: () => {
      if (!text) throw new Error(`Empty answer, stopped because: ${choices?.[0]?.finish_reason}`);
      const raw = readJson(text);
      const { success, data, error } = job.schema.safeParse(job.tidy ? job.tidy(raw) : raw);
      if (!success) throw new Error(`Wrong form at ${error.issues[0]?.path.join('.')} in ${sketch(raw)}`);
      return data;
    },
  };
};

/** Some models wrap JSON in a code block or a sentence. */
const readJson = (text: string): unknown => {
  const from = text.indexOf('{'), to = text.lastIndexOf('}');
  if (from < 0 || to < from) throw new Error('No JSON in the answer');
  return JSON.parse(text.slice(from, to + 1));
};

/** The form of an answer without its words: `{ads:[{lines:[6]},{lines:[5]}]}`. */
const sketch = (value: unknown): string => {
  if (Array.isArray(value)) return value.length && typeof value[0] === 'object' && value.length < 4 ? `[${value.map(sketch).join()}]` : `[${value.length}]`;
  if (!value || typeof value !== 'object') return typeof value;
  return `{${Object.entries(value).slice(0, 6).map(([name, one]) => `${name.replace(/\W/g, '').slice(0, 12)}:${sketch(one)}`).join()}}`;
};

/** What went wrong, in a few words that say nothing about the text itself. */
const reason = (error: unknown) => {
  if (String(error).includes('Wrong form')) return String(error).replace(/^Error: /, '').slice(0, 160);
  if (error instanceof SyntaxError) return 'broken JSON';
  return /Azure answered \d+/.exec(String(error))?.[0] ?? (String(error).includes('imeout') ? 'too slow' : 'not usable');
};

/** Without an address, a model and a key, the practice crew plays. Without prices too: nobody could count what it costs. */
export const isOn = (env: Env) => Boolean(env.AI_ENDPOINT && env.AI_MODEL && env.AI_API_KEY && Number(env.AI_PRICE_IN) > 0 && Number(env.AI_PRICE_OUT) > 0);

/** `note` goes into the server-timing header, so the browser's own tools show how fast and how long an answer was. */
export type Result<T> = ({ live: true; value: T } | { live: false; why: Quiet }) & { note?: string };

/** A token is never shorter than one byte. Our own English text has at least two letters to a token. */
const bytes = (text: string) => new TextEncoder().encode(text).length;
const mostTokens = (job: Job<unknown>) => bytes(shape(job)) / 2 + bytes(job.user);

export const promptLength = (job: Job<unknown>) => shape(job).length + job.user.length;

/**
 * The only door to an AI model. It counts the visitor, sets the money aside,
 * asks, checks the shape of the answer, and never throws: the game always has a plan B.
 * Inventing problems has a count and money of its own, so that it never uses up the questions of the player.
 */
export const ask = async <T>(env: Env, request: Request, job: Job<T>, inventing = false): Promise<Result<T>> => {
  if (!isOn(env)) return { live: false, why: 'off' };
  const most = inventing ? 10 * (Number(env.FRESH_PER_VISITOR) + Number(env.MISSIONS_PER_VISITOR)) : Number(env.AI_CALLS_PER_VISITOR);
  // Setting aside too much is fine: the rest is given back. A quick question may be asked twice, see `complete`.
  const worst = priceOf(env, mostTokens(job), roomFor(job, env.AI_OPTIONS)) * (job.slow ? 1 : 2);
  const no = await refused(env, request, worst, inventing ? 'make' : 'play');
  // Too many questions from one address are on their way, or broke off. That is over soon, so it must not sound like "all used up".
  if (no) return { live: false, why: no === 'busy' ? 'error' : inventing ? 'limit' : 'used' };
  if (!(await allow(env, request, inventing ? 'make' : 'ai', most))) return { live: false, why: inventing ? 'limit' : 'used' };

  const aside = await reserve(env, request, worst, inventing ? 'make' : 'play');
  if (aside === 'busy') { await uncount(env, request, inventing ? 'make' : 'ai'); return { live: false, why: 'error' }; }
  if (typeof aside === 'string') return { live: false, why: aside };

  // Nobody tells us what a call costs that broke off, so all of it counts as spent. The visitor does not pay for that.
  let real = worst, own = 0;
  const from = Date.now();
  let note = '';
  try {
    const answer = await complete(env, job);
    // Of two questions the slower one was broken off. It may have cost all it could.
    if (answer.tokensIn || answer.tokensOut) { own = priceOf(env, answer.tokensIn, answer.tokensOut); real = own + (answer.tries > 1 ? worst / 2 : 0); }
    note = `${answer.tokensIn} in, ${answer.tokensOut} out${answer.tries > 1 ? ', second try' : ''}`;
    return { live: true, value: answer.read(), note: `ai;dur=${Date.now() - from};desc="${note}"` };
  } catch (error) {
    if (error instanceof Unpaid) real = 0;
    if (error instanceof OnlyRead) real = own = priceOf(env, mostTokens(job), 0);
    console.error(JSON.stringify({ event: 'ai-failed', model: env.AI_MODEL, error: String(error).slice(0, 300) }));
    return { live: false, why: 'error', note: `ai;dur=${Date.now() - from};desc="${reason(error)}${note && `, ${note}`}"` };
  } finally {
    // A good answer is worth more than a book that adds up. What was set aside then stays spent.
    await settle(env, aside, Math.ceil(real), own).catch((error: unknown) => console.error(JSON.stringify({ event: 'not-settled', error: String(error).slice(0, 200) })));
  }
};
