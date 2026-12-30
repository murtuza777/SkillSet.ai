import { z } from 'zod';

import { LOOKS, type Skin } from './types';

const line = (max: number) => z.string().trim().min(1).max(max);
/** These words end up inside the mission's code, so only plain letters are welcome. */
const word = z.string().trim().toLowerCase().regex(/^[a-z][a-z -]{1,21}$/);

/** What an AI may fill in. Everything that makes the puzzle work is ours and already proven. */
export const skinRules = z.object({
  family: z.enum(['twice', 'last-one', 'wrong-day', 'bad-count']),
  title: line(44),
  hook: line(70),
  place: line(32),
  client: z.object({ name: line(14), job: line(44), look: z.enum(LOOKS) }),
  hello: line(110),
  worry: line(230),
  thing: z.object({ one: word, many: word }),
  who: z.object({ one: word, many: word }),
  item: word,
  price: z.number().min(1).max(500),
  spots: z.array(line(18)).length(2),
  spot: line(34),
  button: line(14),
});

/** Line breaks could end a comment inside the mission's code, so every text becomes one line. */
const oneLine = <T>(value: T): T => {
  if (typeof value === 'string') return value.replace(/\s+/g, ' ') as T;
  if (Array.isArray(value)) return value.map(oneLine) as T;
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, oneLine(inner)])) as T;
  return value;
};

export const toSkin = (id: string, words: z.infer<typeof skinRules>): Skin => ({ ...oneLine(words), id, price: Math.round(words.price * 100) / 100 });
