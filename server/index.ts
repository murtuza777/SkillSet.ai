import { Hono } from 'hono';
import type { Context } from 'hono';
import { z } from 'zod';

import { AD_READERS, ASKS, FACTS, repairAds, repairLine, type AskId, type FactId, type ReaderId } from '../game/ad';
import { orderOf, readAnswer, toCase, type Order } from '../game/case-rules';
import { CASES } from '../game/cases';
import { FAMILIES, buildMission } from '../game/mission';
import { pageRules, READERS } from '../game/page';
import { SKINS } from '../game/skins';
import { bestMatch } from '../game/text';
import { draw } from '../game/traps';
import type { Skin } from '../game/types';
import { ask, isOn, type Job } from './ai';
import { answerOf, caseJob, mendCase, readerJob } from './case-job';
import type { Env } from './env';
import { build, changePage, listen, mendAd, talk, untold, understandCheck, writeAd } from './jobs';
import { allow } from './money';

const app = new Hono<{ Bindings: Env }>();
type Ctx = Context<{ Bindings: Env }>;

const id = z.string().regex(/^[a-z0-9-]{1,40}$/);
const words = (max: number) => z.string().trim().min(1).max(max);
const which = z.object({ mission: id, cause: id });
const names = z.array(z.string().max(30)).max(10);

/** Reads and checks a small JSON body, or answers 400. */
const read = async <T>(c: Ctx, schema: z.ZodType<T>): Promise<T | Response> => {
  if (Number(c.req.header('content-length') ?? 0) > 24_000) return c.json({ error: 'That is too much text' }, 413);
  const parsed = schema.safeParse(await c.req.json().catch(() => null));
  return parsed.success ? parsed.data : c.json({ error: 'I did not understand that request' }, 400);
};

const findSkin = async (env: Env, name: string): Promise<Skin | null> => {
  const own = [...SKINS, ...CASES].find((skin) => skin.id === name);
  if (own) return own;
  const row = await env.DB.prepare(`SELECT skin FROM ${name.startsWith('c-') ? 'cases' : 'made_missions'} WHERE id = ?`).bind(name).first<{ skin: string }>();
  return row ? (JSON.parse(row.skin) as Skin) : null;
};

const findMission = async (c: Ctx, body: { mission: string; cause: string }) => {
  const skin = await findSkin(c.env, body.mission);
  return skin && Object.hasOwn(FAMILIES[skin.family].causes, body.cause) ? buildMission(skin, body.cause) : null;
};
const missing = (c: Ctx) => c.json({ error: 'There is no such mission' }, 404);

/** Asks the AI, and writes into the answer's header how long it took. */
const asked = async <T>(c: Ctx, job: Job<T>) => {
  const { note, ...result } = await ask(c.env, c.req.raw, job);
  if (note) c.header('server-timing', note);
  return result;
};

app.get('/api/status', async (c) => {
  if (!isOn(c.env)) return c.json({ live: false, why: 'off' });
  const row = await c.env.DB.prepare('SELECT micros FROM spend WHERE day = ?').bind(new Date().toISOString().slice(0, 10)).first<{ micros: number }>();
  const full = (row?.micros ?? 0) >= Number(c.env.AI_DOLLARS_PER_DAY) * 1e6 * 0.98;
  return c.json(full ? { live: false, why: 'budget' } : { live: true });
});

app.post('/api/talk', async (c) => {
  const body = await read(c, which.extend({ text: words(240), before: z.array(z.object({ by: z.enum(['you', 'client']), text: z.string().max(400) })).max(14) }));
  if (body instanceof Response) return body;
  const mission = await findMission(c, body);
  if (!mission) return missing(c);
  const result = await asked(c, talk(mission, body.before, body.text));
  if (!result.live) return c.json(result);
  // The AI can only point at a fact the client really knows. It can't invent a clue.
  // For a known fact the client says it in the words we recorded with a real voice.
  // Sometimes the AI tells one in its own words and forgets to say so. Three words of it in common give it away.
  const open = untold(mission, body.before);
  const known = open.find((question) => question.id === result.value.fact) ?? bestMatch(result.value.say, open, ({ say }) => say, 3);
  return c.json({ live: true, say: known?.say ?? (result.value.say || 'Hm. I really do not know, sorry.'), clue: known?.clue });
});

app.post('/api/build', async (c) => {
  const body = await read(c, which.extend({ text: z.string().trim().max(700), clues: names, files: names, current: z.record(z.string().max(30), z.string().max(4000)).refine((files) => Object.keys(files).length <= 6) }));
  if (body instanceof Response) return body;
  const mission = await findMission(c, body);
  if (!mission) return missing(c);
  const result = await asked(c, build(mission, body, body.current));
  if (!result.live) return c.json(result);
  // Quill can only touch files that were in the envelope.
  const files = Object.fromEntries(result.value.files.filter(({ name }) => body.files.includes(name) && mission.files.some((file) => file.name === name)).map(({ name, code }) => [name, code]));
  if (!Object.keys(files).length) return c.json({ live: false, why: 'error' });
  return c.json({ live: true, say: result.value.say, plain: result.value.plain, files });
});

app.post('/api/check', async (c) => {
  const body = await read(c, which.extend({ text: words(240) }));
  if (body instanceof Response) return body;
  const mission = await findMission(c, body);
  if (!mission) return missing(c);
  const result = await asked(c, understandCheck(mission, body.text));
  return c.json(result.live ? { live: true, check: mission.checks.find((check) => check.id === result.value.check)?.id ?? null } : result);
});

app.post('/api/tell', async (c) => {
  const body = await read(c, which.extend({ text: words(700) }));
  if (body instanceof Response) return body;
  const mission = await findMission(c, body);
  if (!mission) return missing(c);
  const result = await asked(c, listen(mission, body.text));
  return c.json(result.live ? { live: true, ...result.value } : result);
});

app.post('/api/page', async (c) => {
  const body = await read(c, z.object({ page: pageRules, reader: id, note: words(240) }));
  if (body instanceof Response) return body;
  if (!Object.hasOwn(READERS, body.reader)) return missing(c);
  const result = await asked(c, changePage(body.page, body.reader, body.note));
  return c.json(result.live ? { live: true, ...result.value } : result);
});

const facts = (most: number) => z.array(z.enum(Object.keys(FACTS) as [FactId, ...FactId[]])).max(most);

app.post('/api/ad', async (c) => {
  const body = await read(c, z.object({ reader: z.enum(Object.keys(AD_READERS) as [ReaderId, ...ReaderId[]]), facts: facts(4), ask: z.enum(Object.keys(ASKS) as [AskId, ...AskId[]]), rule: z.enum(['only', 'big', 'free', 'own']), text: z.string().trim().max(240) }));
  if (body instanceof Response) return body;
  const result = await asked(c, writeAd(body));
  if (!result.live) return c.json(result);
  // The game needs true lines and invented ones in every ad. If the answer does not have them, the practice version writes.
  const ads = repairAds(result.value, body);
  return c.json(ads ? { live: true, ads } : { live: false, why: 'error' });
});

app.post('/api/ad/line', async (c) => {
  const body = await read(c, z.object({ line: words(120), note: words(240), facts: facts(7), style: z.enum(['loud', 'warm', 'short']) }));
  if (body instanceof Response) return body;
  const result = await asked(c, mendAd(body.line, body.note, body.facts, body.style));
  return c.json(result.live ? { live: true, line: repairLine(result.value, body.facts) } : result);
});

const kind = z.object({ field: z.enum(['code', 'marketing', 'business']), size: z.enum(['shop', 'mid', 'big']) });
/** Problems this player has had. Nobody gets one of them again. */
const had = z.array(id).max(200).default([]);

/** Somebody calls: a random problem that was proven before, and that this player has not seen. It costs nothing. */
app.post('/api/calls', async (c) => {
  const body = await read(c, kind.extend({ had }));
  if (body instanceof Response) return body;
  if (!(await allow(c.env, c.req.raw, 'call', 400))) return c.json({ skin: null });
  const row = await c.env.DB.prepare('SELECT skin FROM cases WHERE field = ?1 AND size = ?2 AND proven = 1 AND own = 0 AND id NOT IN (SELECT value FROM json_each(?3)) ORDER BY RANDOM() LIMIT 1')
    .bind(body.field, body.size, JSON.stringify(body.had)).first<{ skin: string }>();
  return c.json({ skin: row ? (JSON.parse(row.skin) as Skin) : null });
});

/** A text that is too long or a number in the wrong place goes back to the AI once. */
const inForm = async (c: Ctx, raw: Record<string, unknown>, order: Order) => {
  delete raw.plan;
  const { answer, problems } = readAnswer(raw);
  if (answer) return answer;
  const better = await asked(c, mendCase(raw, order, problems));
  return better.live ? readAnswer({ ...raw, ...better.value }).answer : null;
};

/** The AI invents a problem right now. Nobody plays it before the browser has proven it. */
const invent = async (c: Ctx, order: Order, wish = '') => {
  const result = await asked(c, caseJob(order, wish));
  if (!result.live) return c.json(result);
  const answer = await inForm(c, result.value, order);
  if (!answer) return c.json({ live: false, why: 'error' });
  const skin = toCase(`c-${crypto.randomUUID().slice(0, 13)}`, order, answer);
  await c.env.DB.prepare("INSERT INTO cases (id, field, size, trap, made, own, skin) VALUES (?, ?, ?, ?, 'live', ?, ?)").bind(skin.id, order.field, order.size, order.trap, Number(Boolean(wish)), JSON.stringify(skin)).run();
  return c.json({ live: true, skin });
};

app.post('/api/cases', async (c) => {
  const body = await read(c, kind.extend({ had }));
  if (body instanceof Response) return body;
  if (!isOn(c.env)) return c.json({ live: false, why: 'off' });
  if (!(await allow(c.env, c.req.raw, 'fresh', Number(c.env.FRESH_PER_VISITOR)))) return c.json({ live: false, why: 'limit' });
  const seen = await c.env.DB.prepare('SELECT trap FROM cases WHERE id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(body.had)).all<{ trap: string }>();
  return invent(c, draw(body.field, body.size, seen.results.map(({ trap }) => trap)));
});

/** "Make your own job": a place the player names. Only this player gets it, because the words are theirs. */
app.post('/api/missions', async (c) => {
  const body = await read(c, kind.extend({ wish: words(80) }));
  if (body instanceof Response) return body;
  if (!isOn(c.env)) return c.json({ live: false, why: 'off' });
  if (!(await allow(c.env, c.req.raw, 'mission', Number(c.env.MISSIONS_PER_VISITOR)))) return c.json({ live: false, why: 'limit' });
  return invent(c, draw(body.field, body.size), body.wish);
});

/** Work that nobody has to wait for. */
const later = async (c: Ctx, work: () => Promise<void>) => {
  let ctx: { waitUntil: (work: Promise<void>) => void } | null = null;
  try { ctx = c.executionCtx; } catch { /* Tests have none. */ }
  if (ctx) ctx.waitUntil(work()); else await work();
};

const fresh = async (c: Ctx) => {
  const name = id.safeParse(c.req.param('id'));
  const row = name.success ? await c.env.DB.prepare("SELECT skin, own FROM cases WHERE id = ? AND made = 'live' AND proven = 0").bind(name.data).first<{ skin: string; own: number }>() : null;
  return row && { skin: JSON.parse(row.skin) as Skin, own: Boolean(row.own) };
};

/** The browser tried a new problem and something in it does not hold. The AI gets one chance to repair it. */
app.post('/api/cases/:id/mend', async (c) => {
  const body = await read(c, z.object({ problems: z.array(words(2600)).min(1).max(9) }));
  if (body instanceof Response) return body;
  const now = await fresh(c);
  if (!now) return missing(c);
  if (!(await allow(c.env, c.req.raw, 'mend', 2 * (Number(c.env.FRESH_PER_VISITOR) + Number(c.env.MISSIONS_PER_VISITOR))))) return c.json({ live: false, why: 'limit' });
  const order = orderOf(now.skin);
  const before = answerOf(now.skin);
  const result = await asked(c, mendCase(before, order, body.problems));
  if (!result.live) return c.json(result);
  const { answer } = readAnswer({ ...before, ...result.value });
  if (!answer) return c.json({ live: false, why: 'error' });
  const skin = toCase(now.skin.id, order, answer);
  // The list of problems came from a browser, so what was made of it stays with this player.
  await c.env.DB.prepare('UPDATE cases SET skin = ?, own = 1 WHERE id = ?').bind(JSON.stringify(skin), skin.id).run();
  return c.json({ live: true, skin });
});

/** It holds. A strict reader looks at the words, and then other players get it too. */
app.post('/api/cases/:id/proven', async (c) => {
  const body = await read(c, z.object({ pick: z.array(z.number().int().min(0).max(13)).min(6).max(9), wants: z.array(words(64)).min(6).max(9) }));
  if (body instanceof Response) return body;
  const now = await fresh(c);
  if (!now) return missing(c);
  const { skin } = now, all = skin.case!.tries;
  if (body.pick.length !== body.wants.length || body.pick.some((i) => !all[i])) return c.json({ error: 'I did not understand that request' }, 400);
  const tries = body.pick.map((i, n) => ({ ...all[i], want: body.wants[n] }));
  // Words from a browser stay in that browser's game.
  const own = now.own || body.pick.some((i, n) => all[i].want !== body.wants[n]);
  await c.env.DB.prepare('UPDATE cases SET proven = 1, own = 1, skin = ? WHERE id = ?').bind(JSON.stringify({ ...skin, case: { ...skin.case!, tries } }), skin.id).run();
  if (!own) await later(c, async () => {
    const result = await asked(c, readerJob(skin));
    if (result.live && (result.value.good || !result.value.problems.length)) await c.env.DB.prepare('UPDATE cases SET own = 0 WHERE id = ?').bind(skin.id).run();
  });
  return c.json({ kept: true });
});

app.get('/api/missions/:id', async (c) => {
  const name = id.safeParse(c.req.param('id'));
  const skin = name.success ? await findSkin(c.env, name.data) : null;
  return skin ? c.json({ skin }, 200, { 'cache-control': 'public, max-age=3600' }) : missing(c);
});

const play = z.object({
  id: z.string().uuid(),
  mission: id,
  cause: id,
  level: z.enum(['none', 'some', 'job']),
  scene: id,
  finished: z.boolean(),
  worked: z.boolean().nullable(),
  shared: z.boolean(),
  seconds: z.number().int().min(0).max(86_400),
  skills: z.record(z.string().max(12), z.number().int().min(0).max(3)).nullable(),
});

app.post('/api/plays', async (c) => {
  const body = await read(c, play);
  if (body instanceof Response) return body;
  if (!(await allow(c.env, c.req.raw, 'play', 300))) return c.json({ saved: false });
  await c.env.DB.prepare(
    `INSERT INTO plays (id, mission, cause, level, scene, finished, worked, shared, seconds, skills) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET scene = excluded.scene, finished = MAX(finished, excluded.finished), worked = COALESCE(excluded.worked, worked),
       shared = MAX(shared, excluded.shared), seconds = MAX(seconds, excluded.seconds), skills = COALESCE(excluded.skills, skills), updated_at = CURRENT_TIMESTAMP`,
  ).bind(body.id, body.mission, body.cause, body.level, body.scene, Number(body.finished), body.worked === null ? null : Number(body.worked), Number(body.shared), body.seconds, body.skills && JSON.stringify(body.skills)).run();
  return c.json({ saved: true });
});

app.post('/api/notes', async (c) => {
  const body = await read(c, z.object({ kind: z.enum(['vote', 'feedback']), value: words(600) }));
  if (body instanceof Response) return body;
  if (!(await allow(c.env, c.req.raw, body.kind, 10))) return c.json({ saved: false });
  await c.env.DB.prepare('INSERT INTO notes (kind, value) VALUES (?, ?)').bind(body.kind, body.value).run();
  return c.json({ saved: true });
});

/** For the owner only: how people respond, and what it costs. */
app.get('/api/stats', async (c) => {
  const key = c.req.header('authorization')?.replace('Bearer ', '');
  if (!c.env.OWNER_KEY || key !== c.env.OWNER_KEY) return c.json({ error: 'Not found' }, 404);
  const [missions, scenes, votes, feedback, spend] = await c.env.DB.batch([
    c.env.DB.prepare('SELECT mission, COUNT(*) AS started, SUM(finished) AS finished, SUM(worked) AS worked, SUM(shared) AS shared, ROUND(AVG(CASE WHEN finished THEN seconds END) / 60.0, 1) AS minutes FROM plays GROUP BY mission ORDER BY started DESC LIMIT 30'),
    c.env.DB.prepare('SELECT scene AS stopped_at, COUNT(*) AS plays FROM plays GROUP BY scene ORDER BY plays DESC'),
    c.env.DB.prepare("SELECT value, COUNT(*) AS votes FROM notes WHERE kind = 'vote' GROUP BY value ORDER BY votes DESC LIMIT 20"),
    c.env.DB.prepare("SELECT value, created_at FROM notes WHERE kind = 'feedback' ORDER BY id DESC LIMIT 50"),
    c.env.DB.prepare('SELECT day, calls, ROUND(micros / 1000000.0, 4) AS dollars FROM spend ORDER BY day DESC LIMIT 30'),
  ]);
  return c.json({ missions: missions.results, scenes: scenes.results, votes: votes.results, feedback: feedback.results, spend: spend.results });
});

app.notFound(async (c) => {
  // Nobody may remember this answer. In the seconds while a new version goes live a file can be missing for a moment.
  const headers = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
  const { pathname } = new URL(c.req.url);
  if (pathname.startsWith('/api')) return c.json({ error: 'Not found' }, 404, headers);
  const page = /\.\w+$/.test(pathname) ? null : await c.env.ASSETS?.fetch(new URL('/404', c.req.url));
  if (!page?.ok) return c.text('Not found', 404, headers);
  const all = new Headers(page.headers);
  Object.entries(headers).forEach(([name, value]) => all.set(name, value));
  all.delete('etag');
  return new Response(page.body, { status: 404, headers: all });
});
app.onError((error, c) => {
  console.error(JSON.stringify({ event: 'request-failed', path: c.req.path, error: String(error).slice(0, 300) }));
  return c.json({ error: 'Something broke on our side' }, 500);
});

export default app;
