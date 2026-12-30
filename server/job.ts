import type { z } from 'zod';

/** One question to the AI: what it is, what it is asked, and the form of the answer. */
export interface Job<T> {
  system: string;
  user: string;
  schema: z.ZodType<T>;
  /** Puts small slips in the form right before the schema looks at it. */
  tidy?: (raw: unknown) => unknown;
  maxTokens: number;
  /** The prompt explains the form of the answer itself, so the JSON schema stays at home. */
  form?: 'own';
  /** Writes a whole problem. That takes long, and nobody stands there waiting for it, so there is no second try. */
  slow?: boolean;
}
