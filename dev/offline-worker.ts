import app, { RoomHub } from '../src/index';
import type { AppBindings } from '../src/types';
import { fakeAi } from './fake-ai';

export default {
  fetch: (request, env, ctx) => app.fetch(request, { ...env, AI: fakeAi }, ctx),
} satisfies ExportedHandler<AppBindings>;

export { RoomHub };
