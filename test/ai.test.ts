import { expect, it } from 'vitest';
import { z } from 'zod';

import { partSchema, shuffleCheck } from '../src/classroom/plan';
import { AiUnavailableError, generateJson } from '../src/services/ai-service';
import { env } from './helpers';

const schema = z.object({ n: z.number() });
const prompt = { system: 's', user: 'u', maxTokens: 10 };
const ask = (...replies: unknown[]) => {
  const models: string[] = [];
  const AI = {
    run: async (model: string) => {
      models.push(model);
      const reply = replies[models.length - 1];
      if (reply instanceof Error) throw reply;
      return reply;
    },
  } as unknown as Ai;
  return { models, result: generateJson({ ...env, AI }, schema, prompt) };
};

it.each([
  ['a parsed object', { response: { n: 1 } }],
  ['a JSON string', { response: '{"n":1}' }],
  ['a fenced block with chatter', { response: 'Sure!\n```json\n{"n":1}\n```' }],
  ['the OpenAI shape', { choices: [{ message: { content: '{"n":1}' } }] }],
])('reads %s', async (_label, reply) => {
  expect(await ask(reply).result).toEqual({ n: 1 });
});

it('falls back to the second model when the first is retired or wrong', async () => {
  const retired = ask(new Error('5028: model retired'), { response: { n: 2 } });
  expect(await retired.result).toEqual({ n: 2 });
  expect(retired.models).toEqual([env.AI_TEXT_MODEL, env.AI_FALLBACK_MODEL]);
  expect(await ask({ response: { n: 'two' } }, { response: { n: 2 } }).result).toEqual({ n: 2 });
});

it('gives up with a clear error when neither works', async () => {
  await expect(ask({ response: '' }, new Error('down')).result).rejects.toBeInstanceOf(AiUnavailableError);
});

it('accepts speakers written like names', () => {
  const beat = { who: 'Kabir', say: 'hi', board: null };
  const part = {
    beats: [beat, beat, beat, { ...beat, who: ' Teacher ' }, beat],
    check: { question: 'q', options: ['a', 'b', 'c', 'd'], answer: 0, why: 'w' },
  };
  expect(partSchema.parse(part).beats[3].who).toBe('teacher');
  expect(JSON.stringify(z.toJSONSchema(partSchema, { io: 'input' }))).toContain('"enum":["teacher","zoya"');
});

it('keeps the right answer right when shuffling', () => {
  const check = { question: 'q', options: ['right', 'b', 'c', 'd'], answer: 0, why: 'w' };
  const spots = new Set<number>();
  for (let run = 0; run < 200; run += 1) {
    const shuffled = shuffleCheck(check);
    expect(shuffled.options[shuffled.answer]).toBe('right');
    spots.add(shuffled.answer);
  }
  expect(spots.size).toBe(4);
});
