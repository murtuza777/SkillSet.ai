import { createExecutionContext, env as testEnv, type D1Migration } from 'cloudflare:test';

import { fakeAi } from '../dev/fake-ai';
import app from '../src/index';
import type { AppBindings } from '../src/types';

export const env = testEnv as unknown as AppBindings & { TEST_MIGRATIONS: D1Migration[] };

interface Reply {
  status: number;
  // Response bodies are asserted field by field in the tests.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: any;
  error: { message: string; details: { reason?: string } | null } | undefined;
}

export const call = async (
  path: string,
  options: { body?: unknown; token?: string; cookie?: string; env?: Partial<AppBindings> } = {},
): Promise<Reply> => {
  const headers = new Headers({ 'content-type': 'application/json' });

  if (options.token) {
    headers.set('authorization', `Bearer ${options.token}`);
  }

  if (options.cookie) {
    headers.set('cookie', `skillset_refresh=${options.cookie}`);
  }

  const response = await app.fetch(
    new Request(`http://api.test${path}`, {
      method: options.body === undefined ? 'GET' : 'POST',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    }),
    { ...env, AI: fakeAi, ...options.env },
    createExecutionContext(),
  );
  const payload = (await response.json()) as { data?: unknown; error?: Reply['error'] };

  return { status: response.status, data: payload.data, error: payload.error };
};

export const guest = async () => (await call('/auth/guest', { body: {} })).data as { accessToken: string; refreshToken: string };

let students = 0;
export const student = async () => {
  students += 1;
  const { data } = await call('/auth/register', {
    body: { email: `student${students}@school.test`, password: 'long-enough', displayName: 'Student' },
  });
  return data as { accessToken: string; refreshToken: string };
};
