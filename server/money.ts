import type { Env } from './env';

const today = () => new Date().toISOString().slice(0, 10);

/** One dollar per million tokens is one micro-dollar per token, which keeps the sums simple. */
export const priceOf = (env: Env, tokensIn: number, tokensOut: number) =>
  Math.ceil(tokensIn * Number(env.AI_PRICE_IN) + tokensOut * Number(env.AI_PRICE_OUT));

const micros = (dollars: string) => Math.round(Number(dollars) * 1e6);

/** What one visitor may use up in a day: for playing, and apart from that for new jobs. */
export type Purse = 'play' | 'make';
const purse = (env: Env, kind: Purse) => micros(kind === 'play' ? env.AI_DOLLARS_PER_VISITOR : env.AI_DOLLARS_TO_INVENT);

/** Money that is set aside for one call. It is given back, except for what the call really cost. */
export interface Aside { day: string; who: string; kind: Purse; micros: number }

/** A setting that is not a number must stop the AI, so everything here asks "is it below?" and never "is it above?". */
const below = (spent: number, limit: number) => spent < limit;

/**
 * What one visitor may take from everybody's money in a day, counted in their own parts of it. This also holds what is only
 * set aside, and what broken calls cost, so nobody can empty the day with many calls at the same moment.
 */
const PARTS = 3;

/** One network, such as a rented server with thousands of addresses, gets a fifth of the day at most. For an old-style address that is the visitor alone. */
const mostOfOneNetwork = (env: Env) => Math.max(PARTS * (purse(env, 'play') + purse(env, 'make')), micros(env.AI_DOLLARS_PER_DAY) / 5);

/** Looks if there is room for a call, and writes nothing. So nobody can fill the database with questions that get a no. */
export const refused = async (env: Env, request: Request, worst: number, kind: Purse): Promise<'busy' | 'used' | null> => {
  const day = today(), mine = await usedBy(env, day, await whoIs(env, request, day), kind);
  if (!below(mine.micros, purse(env, kind))) return 'used';
  return mine.aside + worst <= PARTS * purse(env, kind) ? null : 'busy';
};

/**
 * Before a call. The worst case is set aside first, in one step, so many players at once can't overspend.
 * The codes of one network start with the same letters, so all it has set aside is one short look into the table.
 */
export const reserve = async (env: Env, request: Request, worst: number, kind: Purse): Promise<Aside | 'busy' | 'budget' | 'month'> => {
  const day = today(), who = await whoIs(env, request, day), net = who.split('-')[0];
  const own = await env.DB.prepare(
    `INSERT INTO visits (day, who, kind, times) SELECT ?1, ?2, ?3, ?4 WHERE ?4 <= ?5 AND ?4 + (SELECT COALESCE(SUM(times), 0) FROM visits WHERE day = ?1 AND who >= ?6 AND who < ?7 AND kind IN ('aside-play', 'aside-make')) <= ?8 ON CONFLICT (day, who, kind) DO UPDATE SET times = times + ?4 WHERE times + ?4 <= ?5`,
  ).bind(day, who, `aside-${kind}`, worst, PARTS * purse(env, kind), `${net}-`, `${net}.`, mostOfOneNetwork(env)).run();
  if (own.meta.changes !== 1) return 'busy';
  const [first, all] = await env.DB.batch([
    env.DB.prepare('INSERT OR IGNORE INTO spend (day) VALUES (?)').bind(day),
    env.DB.prepare("UPDATE spend SET micros = micros + ?1, calls = calls + 1 WHERE day = ?2 AND micros + ?1 <= ?3 AND (SELECT SUM(micros) FROM spend WHERE day LIKE ?4) + ?1 <= ?5")
      .bind(worst, day, micros(env.AI_DOLLARS_PER_DAY), `${day.slice(0, 8)}%`, micros(env.AI_DOLLARS_PER_MONTH)),
  ]);
  if (first.meta.changes === 1) await tidy(env).catch((error: unknown) => console.error(JSON.stringify({ event: 'not-tidied', error: String(error).slice(0, 200) })));
  if (all.meta.changes === 1) return { day, who, kind, micros: worst };
  await giveBack(env, { day, who, kind, micros: worst }, 0).run();
  return (await gone(env)).month + worst / micros(env.AI_DOLLARS_PER_MONTH) > 1 ? 'month' : 'budget';
};

/** Once a day, with the first question to the AI: what is old, or was never finished, goes. */
const tidy = (env: Env) => env.DB.batch([
  "DELETE FROM plays WHERE created_at < datetime('now', '-180 days')",
  // The card of somebody who has not played for a year.
  "DELETE FROM players WHERE updated_at < datetime('now', '-365 days') AND NOT EXISTS (SELECT 1 FROM plays WHERE plays.player = players.id)",
  "DELETE FROM answers WHERE day < date('now', '-30 days')",
  // The words for a job that nobody finished.
  "DELETE FROM cases WHERE made = 'live' AND proven = 0 AND created_at < datetime('now', '-2 days')",
].map((query) => env.DB.prepare(query)));

/** Of what was set aside for a visitor only the real cost stays. */
const giveBack = (env: Env, { day, who, kind, micros: worst }: Aside, real: number) =>
  env.DB.prepare('UPDATE visits SET times = MAX(0, times + ?) WHERE day = ? AND who = ? AND kind = ?').bind(real - worst, day, who, `aside-${kind}`);

/** `real` is what everybody's money pays. `own` is what counts for the visitor, who can't help it when a call fails. */
export const settle = (env: Env, aside: Aside, real: number, own: number) => env.DB.batch([
  giveBack(env, aside, real),
  env.DB.prepare('UPDATE spend SET micros = MAX(0, micros + ?) WHERE day = ?').bind(real - aside.micros, aside.day),
  env.DB.prepare('INSERT INTO visits (day, who, kind, times) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (day, who, kind) DO UPDATE SET times = times + ?4').bind(aside.day, aside.who, `micros-${aside.kind}`, own),
]);

/** Has this visitor used up what is free today? A call that still runs has not cost them anything yet. */
export const usedUp = async (env: Env, request: Request) => {
  const { micros: spent, calls } = await usedBy(env, today(), await whoIs(env, request, today()), 'play');
  return !below(spent, purse(env, 'play')) || calls >= Number(env.AI_CALLS_PER_VISITOR);
};
const usedBy = async (env: Env, day: string, who: string, kind: Purse) => {
  const rows = await env.DB.prepare('SELECT kind, times FROM visits WHERE day = ? AND who = ?').bind(day, who).all<{ kind: string; times: number }>();
  const had = (what: string) => rows.results.find((row) => row.kind === what)?.times ?? 0;
  return { micros: had(`micros-${kind}`), aside: had(`aside-${kind}`), calls: had('ai') };
};

/** Is at least half of the part for new jobs left? Every step only needs something left, so a job that starts like this gets to its end. */
export const roomToInvent = async (env: Env, request: Request) =>
  below((await usedBy(env, today(), await whoIs(env, request, today()), 'make')).micros, purse(env, 'make') / 2);

/** How often somebody did this today, without counting it. */
export const timesOf = async (env: Env, request: Request, kind: string) =>
  (await env.DB.prepare('SELECT times FROM visits WHERE day = ? AND who = ? AND kind = ?').bind(today(), await whoIs(env, request, today()), kind).first<{ times: number }>())?.times ?? 0;

/** How much of the money for today and for this month is gone or set aside, from 0 to 1. */
export const gone = async (env: Env) => {
  const day = today();
  const row = await env.DB.prepare('SELECT SUM(micros) AS month, SUM(CASE WHEN day = ?1 THEN micros ELSE 0 END) AS day FROM spend WHERE day LIKE ?2').bind(day, `${day.slice(0, 8)}%`).first<{ month: number | null; day: number | null }>();
  const part = (spent: number | null | undefined, dollars: string) => (below(0, micros(dollars)) ? (spent ?? 0) / micros(dollars) : 1);
  return { day: part(row?.day, env.AI_DOLLARS_PER_DAY), month: part(row?.month, env.AI_DOLLARS_PER_MONTH) };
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
  const code = async (text: string, length: number) => [...new Uint8Array(await crypto.subtle.sign('HMAC', key, letters.encode(`${day}|${text}`))).slice(0, length)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  const home = homeOf(request.headers.get('cf-connecting-ip') ?? 'local');
  return `${await code(`net|${home.includes(':') ? home.split(':').slice(0, 3).join(':') : home}`, 8)}-${await code(home, 12)}`;
};

/** A question that nobody asked the AI in the end does not count. */
export const uncount = async (env: Env, request: Request, kind: string) =>
  env.DB.prepare('UPDATE visits SET times = times - 1 WHERE day = ? AND who = ? AND kind = ? AND times > 0').bind(today(), await whoIs(env, request, today()), kind).run();

/** Counts one use and says if this visitor still has some left today. Whoever is over the limit writes nothing any more: the free database counts every written row. */
export const allow = async (env: Env, request: Request, kind: string, limit: number) => {
  const day = today();
  const row = await env.DB.prepare(
    'INSERT INTO visits (day, who, kind, times) VALUES (?, ?, ?, 1) ON CONFLICT (day, who, kind) DO UPDATE SET times = times + 1 WHERE times < ? RETURNING times',
  ).bind(day, await whoIs(env, request, day), kind, limit).first<{ times: number }>();
  if (row?.times === 1) await env.DB.prepare('DELETE FROM visits WHERE day < ?').bind(day).run();
  return Boolean(row && row.times <= limit);
};
