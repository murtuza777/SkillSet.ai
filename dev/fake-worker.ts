import app from '../server/index';
import type { Env } from '../server/env';
import { fakeAzure } from './fake-ai';

/** The real server with a pretend AI. Set FAKE_AI=off to see the game without any AI. */
export default {
  fetch: (request, env, ctx) => app.fetch(request, env.FAKE_AI === 'off' ? env : { ...env, AI_FETCH: fakeAzure, AI_ENDPOINT: 'https://pretend.test', AI_MODEL: 'pretend', AI_API_KEY: 'pretend' }, ctx),
} satisfies ExportedHandler<Env & { FAKE_AI?: string }>;
