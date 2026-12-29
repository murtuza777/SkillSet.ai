import { zValidator } from '@hono/zod-validator';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { Hono } from 'hono';
import { z } from 'zod';

import { signAccessToken } from '../lib/auth';
import { jsonError, jsonSuccess, parseInteger } from '../lib/http';
import { requireCurrentUser } from '../lib/session';
import { rateLimit, requireAuth } from '../middleware/auth';
import {
  createGuestUser,
  createRefreshSession,
  createUser,
  findSessionUserId,
  findUserByEmail,
  findUserById,
  getUserWithProfile,
  isGuestSessionValid,
  mapUserRowToAuthUser,
  revokeRefreshToken,
  rotateRefreshSession,
  upgradeGuest,
  validateUserPassword,
  type UserRow,
} from '../services/auth-service';
import type { AppBindings, AppContext, AppEnv } from '../types';

const app = new Hono<AppEnv>();

const registerSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(8).max(200),
  displayName: z.string().trim().min(2).max(40),
});

const loginSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(8).max(200),
});

const refreshCookieName = 'skillset_refresh';
const GUEST_TTL_SECONDS = 7 * 24 * 60 * 60;

const refreshTtl = (env: AppBindings) => parseInteger(env.REFRESH_TOKEN_TTL_SECONDS, 2592000);
const authLimit = (env: AppBindings) => parseInteger(env.AUTH_RATE_LIMIT_MAX_REQUESTS, 10);

const requestOrigin = (c: AppContext) => ({
  ipAddress: c.req.header('CF-Connecting-IP') ?? null,
  userAgent: c.req.header('user-agent') ?? null,
});

const respondWithSession = async (c: AppContext, user: UserRow, refreshToken: string, status = 200) => {
  const isHttps = c.req.url.startsWith('https://');
  const ttlSeconds = refreshTtl(c.env);
  const authUser = mapUserRowToAuthUser(user);

  setCookie(c, refreshCookieName, refreshToken, {
    httpOnly: true,
    sameSite: isHttps ? 'None' : 'Lax',
    secure: isHttps,
    path: '/',
    maxAge: ttlSeconds,
  });

  return jsonSuccess(
    c,
    {
      accessToken: await signAccessToken(c.env, authUser),
      refreshToken,
      refreshTokenTtlSeconds: ttlSeconds,
      user: authUser,
    },
    status,
  );
};

const startSession = async (c: AppContext, user: UserRow, status = 200) => {
  const session = await createRefreshSession(c.env.DB, {
    userId: user.id,
    ttlSeconds: refreshTtl(c.env),
    ...requestOrigin(c),
  });

  return respondWithSession(c, user, session.plainToken, status);
};

app.post('/register', rateLimit('auth-register', authLimit), zValidator('json', registerSchema), async (c) => {
  const payload = c.req.valid('json');

  if (await findUserByEmail(c.env.DB, payload.email)) {
    return jsonError(c, 409, 'Email is already registered');
  }

  // A guest who signs up keeps the classes they already attended.
  const currentToken = getCookie(c, refreshCookieName);
  const currentUserId = currentToken ? await findSessionUserId(c.env.DB, currentToken) : null;
  const user =
    (currentUserId ? await upgradeGuest(c.env.DB, currentUserId, payload) : null) ??
    (await createUser(c.env.DB, payload));

  return user ? startSession(c, user, 201) : jsonError(c, 500, 'Unable to create user');
});

app.post('/login', rateLimit('auth-login', authLimit), zValidator('json', loginSchema), async (c) => {
  const payload = c.req.valid('json');
  const user = await findUserByEmail(c.env.DB, payload.email);

  if (!user || !(await validateUserPassword(user, payload.password))) {
    return jsonError(c, 401, 'Invalid email or password');
  }

  return startSession(c, user);
});

app.post('/guest', rateLimit('auth-guest', authLimit), async (c) => {
  const guest = await createGuestUser(c.env, c.env.DB, { ttlSeconds: GUEST_TTL_SECONDS });
  return guest ? startSession(c, guest) : jsonError(c, 500, 'Unable to create guest session');
});

app.post('/refresh', async (c) => {
  const refreshToken = getCookie(c, refreshCookieName);

  if (!refreshToken) {
    return jsonError(c, 401, 'Refresh token missing');
  }

  const session = await rotateRefreshSession(c.env.DB, {
    plainToken: refreshToken,
    ttlSeconds: refreshTtl(c.env),
    ...requestOrigin(c),
  });
  const user = session ? await findUserById(c.env.DB, session.userId) : null;

  if (!session || !user || (user.status === 'guest' && !(await isGuestSessionValid(c.env, user.id)))) {
    deleteCookie(c, refreshCookieName, { path: '/' });
    return jsonError(c, 401, 'Session expired');
  }

  return respondWithSession(c, user, session.plainToken);
});

app.post('/logout', async (c) => {
  const refreshToken = getCookie(c, refreshCookieName);

  if (refreshToken) {
    await revokeRefreshToken(c.env.DB, refreshToken);
  }

  deleteCookie(c, refreshCookieName, { path: '/' });
  return jsonSuccess(c, { loggedOut: true });
});

app.get('/me', requireAuth, async (c) => {
  const user = await getUserWithProfile(c.env.DB, requireCurrentUser(c).id);
  return user ? jsonSuccess(c, user) : jsonError(c, 401, 'User not found');
});

export default app;
