import type { Env } from './env';

const today = () => new Date().toISOString().slice(0, 10);

/** One dollar per million tokens is one micro-dollar per token, which keeps the sums simple. */
export const priceOf = (env: Env, tokensIn: number, tokensOut: number) =>
  Math.ceil(tokensIn * Number(env.AI_PRICE_IN) + tokensOut * Number(env.AI_PRICE_OUT));

const micros = (dollars: string) => Math.round(Number(dollars) * 1e6);

/** Money that is set aside for one call. It is given back, except for what the call really cost. */
export interface Aside { day: string; who: string; micros: number }

/**
 * Sets the worst case aside before a call, in one step each, so many players at once can't overspend.
 * First from what this visitor may use, then from what everybody together may use today and this month.
 */
export const reserve = async (env: Env, request: Request, worst: number): Promise<Aside | 'used' | 'budget'> => {
  const day = today(), who = await whoIs(env, request, day);
  // One visitor may go over by the last call, never by more: what is set aside for calls that still run counts too.
  const [, mine] = await env.DB.batch([
    env.DB.prepare("INSERT OR IGNORE INTO visits (day, who, kind) VALUES (?, ?, 'micros')").bind(day, who),
    env.DB.prepare("UPDATE visits SET times = times + ?1 WHERE day = ?2 AND who = ?3 AND kind = 'micros' AND times < ?4").bind(worst, day, who, micros(env.AI_DOLLARS_PER_VISITOR)),
  ]);
  if (mine.meta.changes !== 1) return 'used';
  const [, all] = await env.DB.batch([
    env.DB.prepare('INSERT OR IGNORE INTO spend (day) VALUES (?)').bind(day),
    env.DB.prepare("UPDATE spend SET micros = micros + ?1, calls = calls + 1 WHERE day = ?2 AND micros + ?1 <= ?3 AND (SELECT SUM(micros) FROM spend WHERE day LIKE ?4) + ?1 <= ?5")
      .bind(worst, day, micros(env.AI_DOLLARS_PER_DAY), `${day.slice(0, 8)}%`, micros(env.AI_DOLLARS_PER_MONTH)),
  ]);
  if (all.meta.changes === 1) return { day, who, micros: worst };
  await giveBack(env, { day, who, micros: worst }, 0).run();
  return 'budget';
};

const giveBack = (env: Env, { day, who, micros: worst }: Aside, real: number) =>
  env.DB.prepare("UPDATE visits SET times = MAX(0, times + ?1) WHERE day = ?2 AND who = ?3 AND kind = 'micros'").bind(real - worst, day, who);

export const settle = (env: Env, aside: Aside, real: number) => env.DB.batch([
  giveBack(env, aside, real),
  env.DB.prepare('UPDATE spend SET micros = MAX(0, micros + ?) WHERE day = ?').bind(real - aside.micros, aside.day),
]);

/** Has this visitor used up what is free today? */
export const usedUp = async (env: Env, request: Request) => {
  const day = today();
  const row = await env.DB.prepare("SELECT times FROM visits WHERE day = ? AND who = ? AND kind = 'micros'").bind(day, await whoIs(env, request, day)).first<{ times: number }>();
  return (row?.times ?? 0) >= micros(env.AI_DOLLARS_PER_VISITOR);
};

/** How much of the money for today or for this month is gone or set aside, whichever is more, from 0 to 1. */
export const spentToday = async (env: Env) => {
  const day = today();
  const row = await env.DB.prepare('SELECT SUM(micros) AS month, SUM(CASE WHEN day = ?1 THEN micros ELSE 0 END) AS day FROM spend WHERE day LIKE ?2').bind(day, `${day.slice(0, 8)}%`).first<{ month: number | null; day: number | null }>();
  return Math.max((row?.day ?? 0) / micros(env.AI_DOLLARS_PER_DAY), (row?.month ?? 0) / micros(env.AI_DOLLARS_PER_MONTH));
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
