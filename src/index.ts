import { Hono } from 'hono';
import { cors } from 'hono/cors';

import { RoomHub } from './durable/room-hub';
import { jsonError, jsonSuccess } from './lib/http';
import authRoutes from './routes/auth';
import classRoutes from './routes/classes';
import type { AppBindings, AppEnv } from './types';

const app = new Hono<AppEnv>();

const getAllowedOrigins = (env: AppBindings) =>
  (env.FRONTEND_ORIGIN ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

app.use(
  '*',
  cors({
    origin: (origin, c) => (getAllowedOrigins(c.env).includes(origin) ? origin : null),
    allowHeaders: ['Authorization', 'Content-Type'],
    allowMethods: ['GET', 'POST', 'OPTIONS'],
    credentials: true,
  }),
);

app.get('/', (c) => jsonSuccess(c, { service: 'skillset-ai-api', status: 'ok' }));
app.get('/ws/classes/:classId', (c) => c.env.ROOM_HUB.getByName(c.req.param('classId')).fetch(c.req.raw));
app.route('/auth', authRoutes);
app.route('/classes', classRoutes);

app.notFound((c) => jsonError(c, 404, 'Route not found'));
app.onError((error, c) => {
  console.error(error);
  return jsonError(c, 500, 'Internal server error');
});

export default app;
export { RoomHub };
