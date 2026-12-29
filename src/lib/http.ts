import { zValidator } from '@hono/zod-validator';
import type { ZodType } from 'zod';

import type { AppContext } from '../types';

export const jsonSuccess = (
  c: AppContext,
  data: unknown,
  status = 200,
): Response => {
  return c.json(
    {
      success: true,
      data,
    },
    {
      status: status as never,
    },
  );
};

export const jsonError = (
  c: AppContext,
  status: number,
  message: string,
  details?: unknown,
): Response => {
  return c.json(
    {
      success: false,
      error: {
        message,
        details: details ?? null,
      },
    },
    {
      status: status as never,
    },
  );
};

/** Validates a JSON body and turns the first problem into a sentence a person can read. */
export const jsonBody = <Schema extends ZodType>(schema: Schema) =>
  zValidator('json', schema, (result, c) => {
    if (!result.success) {
      const [issue] = result.error.issues;
      const field = issue.path.join('.');
      return jsonError(c as unknown as AppContext, 400, field ? `Please check "${field}": ${issue.message}` : issue.message);
    }
  });

export const parseInteger = (value: string | null | undefined, fallback: number) => {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};
