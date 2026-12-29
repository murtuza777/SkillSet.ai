import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';

import type { Env } from './env';
import { allow, priceOf, reserve, settle } from './money';

/** Why the practice crew answers instead of the AI. The game says this out loud. */
export type Quiet = 'off' | 'budget' | 'limit' | 'error';

export interface Job<T> {
  system: string;
  user: string;
  schema: z.ZodType<T>;
  maxTokens: number;
}

interface Answer {
  text: string;
  tokensIn: number;
  tokensOut: number;
}

type Provider = (env: Env, job: Job<unknown>) => Promise<Answer>;

const shape = (job: Job<unknown>) => `${job.system}\n\nAnswer with one JSON object and nothing else. It must fit this JSON schema:\n${JSON.stringify(z.toJSONSchema(job.schema))}`;

const workersAi: Provider = async (env, job) => {
  const reply = (await env.AI.run(env.AI_MODEL as Parameters<Ai['run']>[0], {
    messages: [{ role: 'system', content: shape(job) }, { role: 'user', content: job.user }],
    max_tokens: job.maxTokens,
    temperature: 0.4,
    // Thinking out loud costs money and these jobs are short.
    chat_template_kwargs: { enable_thinking: false, thinking: false },
  } as never)) as {
    response?: unknown;
    choices?: { message?: { content?: string } }[];
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };
  const content = reply.response ?? reply.choices?.[0]?.message?.content ?? '';
  return {
    text: typeof content === 'string' ? content : JSON.stringify(content),
    tokensIn: reply.usage?.prompt_tokens ?? 0,
    tokensOut: reply.usage?.completion_tokens ?? 0,
  };
};

/** OpenAI, DeepSeek, Groq, Gemini, OpenRouter, Together and many more accept this same request. */
const openAi: Provider = async (env, job) => {
  const response = await fetch(`${env.AI_BASE_URL?.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${env.AI_API_KEY}` },
    body: JSON.stringify({
      model: env.AI_MODEL,
      messages: [{ role: 'system', content: shape(job) }, { role: 'user', content: job.user }],
      response_format: { type: 'json_object' },
      max_tokens: job.maxTokens,
      // Extra settings for this service, for example how to stop a model from thinking out loud.
      ...(JSON.parse(env.AI_OPTIONS || '{}') as object),
    }),
    signal: AbortSignal.timeout(25_000),
  });
  if (!response.ok) throw new Error(`The AI service answered ${response.status}`);
  const reply = (await response.json()) as { choices: { message: { content: string } }[]; usage?: { prompt_tokens: number; completion_tokens: number } };
  return { text: reply.choices[0]?.message.content ?? '', tokensIn: reply.usage?.prompt_tokens ?? 0, tokensOut: reply.usage?.completion_tokens ?? 0 };
};

const anthropic: Provider = async (env, job) => {
  const client = new Anthropic({ apiKey: env.AI_API_KEY, maxRetries: 1, timeout: 25_000 });
  const canStayQuiet = env.AI_MODEL.startsWith('claude-haiku-5');
  const reply = await client.messages.create({
    model: env.AI_MODEL,
    // Models that always think need room for it.
    max_tokens: canStayQuiet ? job.maxTokens : job.maxTokens + 2000,
    ...(canStayQuiet && { thinking: { type: 'disabled' as const } }),
    system: job.system,
    messages: [{ role: 'user', content: job.user }],
    output_config: { effort: 'low', format: zodOutputFormat(job.schema) },
  });
  if (reply.stop_reason !== 'end_turn') throw new Error(`No usable answer: ${reply.stop_reason}`);
  const text = reply.content.map((block) => (block.type === 'text' ? block.text : '')).join('');
  return { text, tokensIn: reply.usage.input_tokens, tokensOut: reply.usage.output_tokens };
};

const PROVIDERS: Record<string, Provider> = { 'workers-ai': workersAi, openai: openAi, anthropic };

/** Some models wrap JSON in a code block or a sentence. */
const readJson = (text: string): unknown => {
  const from = text.indexOf('{'), to = text.lastIndexOf('}');
  if (from < 0 || to < from) throw new Error('No JSON in the answer');
  return JSON.parse(text.slice(from, to + 1));
};

export const isOn = (env: Env) => env.AI_PROVIDER in PROVIDERS;

export type Result<T> = { live: true; value: T } | { live: false; why: Quiet };

/** One question to the chosen model, without the money rules. Only `ask` below and dev/try-model.ts use it. */
export const complete = async <T>(env: Env, job: Job<T>) => {
  const answer = await PROVIDERS[env.AI_PROVIDER](env, job);
  return { ...answer, read: () => job.schema.parse(readJson(answer.text)) };
};

export const promptLength = (job: Job<unknown>) => shape(job).length + job.user.length;

/**
 * The only door to an AI model. It counts the visitor, sets the money aside,
 * asks, checks the shape of the answer, and never throws: the game always has a plan B.
 */
export const ask = async <T>(env: Env, request: Request, job: Job<T>): Promise<Result<T>> => {
  if (!isOn(env)) return { live: false, why: 'off' };
  if (!(await allow(env, request, 'ai', Number(env.AI_CALLS_PER_VISITOR)))) return { live: false, why: 'limit' };

  // English has about four letters to a token, other languages fewer. Setting aside too much is fine: the rest is given back.
  const worst = priceOf(env, promptLength(job) / 2, job.maxTokens);
  const day = await reserve(env, worst);
  if (!day) return { live: false, why: 'budget' };

  let real = worst;
  try {
    const answer = await complete(env, job);
    if (answer.tokensIn || answer.tokensOut) real = priceOf(env, answer.tokensIn, answer.tokensOut);
    return { live: true, value: answer.read() };
  } catch (error) {
    console.error(JSON.stringify({ event: 'ai-failed', provider: env.AI_PROVIDER, model: env.AI_MODEL, error: String(error).slice(0, 300) }));
    return { live: false, why: 'error' };
  } finally {
    await settle(env, day, worst, real);
  }
};
