import type { Env } from './env';

const today = () => new Date().toISOString().slice(0, 10);

/** One dollar per million tokens is one micro-dollar per token, which keeps the sums simple. */
export const priceOf = (env: Env, tokensIn: number, tokensOut: number) =>
  Math.ceil(tokensIn * Number(env.AI_PRICE_IN) + tokensOut * Number(env.AI_PRICE_OUT));

/** Sets the worst case aside before a call, in one step, so many players at once can't overspend. */
export const reserve = async (env: Env, micros: number) => {
  const limit = Math.round(Number(env.AI_DOLLARS_PER_DAY) * 1e6);
  const day = today();
  const [, taken] = await env.DB.batch([
    env.DB.prepare('INSERT OR IGNORE INTO spend (day) VALUES (?)').bind(day),
    env.DB.prepare('UPDATE spend SET micros = micros + ?1, calls = calls + 1 WHERE day = ?2 AND micros + ?1 <= ?3').bind(micros, day, limit),
  ]);
  return taken.meta.changes === 1 ? day : null;
};

export const settle = (env: Env, day: string, reserved: number, real: number) =>
  env.DB.prepare('UPDATE spend SET micros = MAX(0, micros + ?) WHERE day = ?').bind(real - reserved, day).run();

const whoIs = async (request: Request, day: string) => {
  const text = `${day}|${request.headers.get('cf-connecting-ip') ?? 'local'}`;
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return [...bytes.slice(0, 12)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
};

/** Counts one use and says if this visitor still has some left today. */
export const allow = async (env: Env, request: Request, kind: string, limit: number) => {
  const day = today();
  const row = await env.DB.prepare(
    'INSERT INTO visits (day, who, kind, times) VALUES (?, ?, ?, 1) ON CONFLICT (day, who, kind) DO UPDATE SET times = times + 1 RETURNING times',
  ).bind(day, await whoIs(request, day), kind).first<{ times: number }>();
  if (row?.times === 1) await env.DB.prepare('DELETE FROM visits WHERE day < ?').bind(day).run();
  return (row?.times ?? 0) <= limit;
};
