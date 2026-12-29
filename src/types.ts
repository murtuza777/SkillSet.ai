import type { Context } from 'hono';

export interface AuthUser {
  id: string;
  email: string;
  role: 'user' | 'mentor' | 'admin';
  status: string;
  emailVerifiedAt: string | null;
}

export interface AppBindings {
  AI: Ai;
  CACHE: KVNamespace;
  DB: D1Database;
  ROOM_HUB: DurableObjectNamespace;
  ACCESS_TOKEN_TTL_SECONDS: string;
  AI_TEXT_MODEL: string;
  AI_FALLBACK_MODEL: string;
  AUTH_RATE_LIMIT_MAX_REQUESTS: string;
  CLASSES_PER_DAY_GUEST: string;
  CLASSES_PER_DAY_SITE: string;
  CLASSES_PER_DAY_USER: string;
  FRONTEND_ORIGIN?: string;
  JWT_SECRET: string;
  RATE_LIMIT_MAX_REQUESTS: string;
  RATE_LIMIT_WINDOW_SECONDS: string;
  REFRESH_TOKEN_TTL_SECONDS: string;
  ROOM_TOKEN_TTL_SECONDS: string;
}

export interface AppVariables {
  authUser?: AuthUser;
}

export interface AppEnv {
  Bindings: AppBindings;
  Variables: AppVariables;
}

export type AppContext = Context<AppEnv>;
