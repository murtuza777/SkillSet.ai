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

/** How much of today's money is gone or set aside, from 0 to 1. */
export const spentToday = async (env: Env) => {
  const row = await env.DB.prepare('SELECT micros FROM spend WHERE day = ?').bind(today()).first<{ micros: number }>();
  return (row?.micros ?? 0) / (Number(env.AI_DOLLARS_PER_DAY) * 1e6);
};

/** One home has more new-style (IPv6) addresses than anybody can count. The first four groups of them belong together. */
export const homeOf = (address: string) => {
  if (!address.includes(':')) return address;
  const [front, back] = address.toLowerCase().split('::');
  const groups = front ? front.split(':') : [];
  const rest = back === undefined ? [] : back.split(':').filter(Boolean);
  const all = back === undefined ? groups : [...groups, ...Array<string>(Math.max(0, 8 - groups.length - rest.length)).fill('0'), ...rest];
  return all.slice(0, 4).map((group) => group.replace(/^0+(?=.)/, '')).join(':');
};

/** Without the secret key somebody could try all addresses and find the one behind a code. */
const whoIs = async (env: Env, request: Request, day: string) => {
  const letters = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', letters.encode(`visitor|${env.AI_API_KEY || 'local'}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const bytes = new Uint8Array(await crypto.subtle.sign('HMAC', key, letters.encode(`${day}|${homeOf(request.headers.get('cf-connecting-ip') ?? 'local')}`)));
  return [...bytes.slice(0, 12)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
};

/** Counts one use and says if this visitor still has some left today. */
export const allow = async (env: Env, request: Request, kind: string, limit: number) => {
  const day = today();
  const row = await env.DB.prepare(
    'INSERT INTO visits (day, who, kind, times) VALUES (?, ?, ?, 1) ON CONFLICT (day, who, kind) DO UPDATE SET times = times + 1 RETURNING times',
  ).bind(day, await whoIs(env, request, day), kind).first<{ times: number }>();
  if (row?.times === 1) await env.DB.prepare('DELETE FROM visits WHERE day < ?').bind(day).run();
  return (row?.times ?? 0) <= limit;
};
