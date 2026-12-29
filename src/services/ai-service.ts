import { z } from 'zod';

import type { AppBindings } from '../types';

export interface Prompt {
  system: string;
  user: string;
  maxTokens: number;
}

export class AiUnavailableError extends Error {
  constructor(cause: unknown) {
    super('The AI did not return a usable reply', { cause });
    this.name = 'AiUnavailableError';
  }
}

/**
 * Workers AI models answer in different shapes: `{ response: "text" }`,
 * `{ response: {...} }` when a model parses its own JSON, or the OpenAI-style
 * `{ choices: [{ message: { content } }] }`.
 */
const readContent = (output: unknown): unknown => {
  if (!output || typeof output !== 'object') {
    return output;
  }

  if ('response' in output && output.response) {
    return output.response;
  }

  if ('choices' in output && Array.isArray(output.choices)) {
    return (output.choices[0] as { message?: { content?: unknown } } | undefined)?.message?.content;
  }

  return null;
};

/** Models without a JSON mode like to wrap their JSON in prose or code fences. */
const toJson = (content: unknown): unknown => {
  if (typeof content !== 'string') {
    return content;
  }

  const start = content.indexOf('{');
  const end = content.lastIndexOf('}');

  if (start === -1 || end <= start) {
    throw new Error('No JSON object in the reply');
  }

  return JSON.parse(content.slice(start, end + 1));
};

const run = (env: AppBindings, model: string, prompt: Prompt, extra: Record<string, unknown> = {}) =>
  env.AI.run(
    model as never,
    {
      messages: [
        { role: 'system', content: prompt.system },
        { role: 'user', content: prompt.user },
      ],
      max_tokens: prompt.maxTokens,
      temperature: 0.7,
      ...extra,
    } as never,
  ) as Promise<unknown>;

/** Runs the main model, then the fallback, and returns the first reply that `accept` can read. */
const firstUsableReply = async <T>(
  attempts: Array<() => Promise<unknown>>,
  accept: (output: unknown) => T,
): Promise<T> => {
  let lastError: unknown;

  for (const attempt of attempts) {
    try {
      return accept(await attempt());
    } catch (error) {
      console.warn('AI attempt failed', error);
      lastError = error;
    }
  }

  throw new AiUnavailableError(lastError);
};

export const generateJson = async <Schema extends z.ZodType>(
  env: AppBindings,
  schema: Schema,
  prompt: Prompt,
): Promise<z.output<Schema>> => {
  const jsonSchema = z.toJSONSchema(schema, { io: 'input' });
  const spelledOut = {
    ...prompt,
    system: `${prompt.system}\n\nReply with one JSON object and nothing else. It must match this JSON schema:\n${JSON.stringify(jsonSchema)}`,
  };

  return firstUsableReply(
    [
      () =>
        run(env, env.AI_TEXT_MODEL, spelledOut, {
          response_format: { type: 'json_schema', json_schema: jsonSchema },
        }),
      () => run(env, env.AI_FALLBACK_MODEL, spelledOut),
    ],
    (output) => schema.parse(toJson(readContent(output))),
  );
};

export const generateText = async (env: AppBindings, prompt: Prompt): Promise<string> =>
  firstUsableReply(
    [() => run(env, env.AI_TEXT_MODEL, prompt), () => run(env, env.AI_FALLBACK_MODEL, prompt)],
    (output) => {
      const content = readContent(output);

      if (typeof content !== 'string' || !content.trim()) {
        throw new Error('Empty reply');
      }

      return content.trim();
    },
  );
