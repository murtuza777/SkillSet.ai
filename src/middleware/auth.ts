import type { MiddlewareHandler } from 'hono';

import { verifyAccessToken } from '../lib/auth';
import { jsonError } from '../lib/http';
import { applyRateLimit } from '../lib/rate-limit';
import { isGuestSessionValid } from '../services/auth-service';
import type { AppBindings, AppContext, AppEnv } from '../types';

type AppMiddleware = MiddlewareHandler<AppEnv>;

/**
 * Browsers reach the API through the web worker's service binding, which carries
 * the visitor's address in X-Client-IP. Public requests always arrive with
 * Cloudflare's own CF-Connecting-IP, so that header cannot be spoofed from outside.
 */
const clientIp = (c: AppContext) =>
  c.req.header('CF-Connecting-IP') ?? c.req.header('X-Client-IP') ?? 'unknown';

export const requireAuth: AppMiddleware = async (c, next) => {
  const header = c.req.header('authorization');
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return jsonError(c, 401, 'Authentication required');
  }

  try {
    const user = await verifyAccessToken(c.env, token);

    if (user.status === 'guest' && !(await isGuestSessionValid(c.env, user.id))) {
      return jsonError(c, 401, 'Guest session expired');
    }

    c.set('authUser', user);
  } catch {
    return jsonError(c, 401, 'Invalid or expired access token');
  }

  await next();
};

export const rateLimit = (bucket: string, limitResolver?: (env: AppBindings) => number): AppMiddleware => {
  return async (c, next) => {
    const limit = limitResolver
      ? limitResolver(c.env)
      : Number.parseInt(c.env.RATE_LIMIT_MAX_REQUESTS, 10) || 60;

    const result = await applyRateLimit(c.env, bucket, clientIp(c), limit);

    if (!result.allowed) {
      return jsonError(c, 429, 'Slow down a little and try again in a minute.', {
        retryAfter: result.retryAfter,
      });
    }

    await next();
  };
};
