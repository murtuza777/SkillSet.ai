import { Hono } from 'hono';
import type { Context } from 'hono';
import { z } from 'zod';

import { AD_READERS, ASKS, FACTS, repairAds, repairLine, type AskId, type FactId, type ReaderId } from '../game/ad';
import { FAMILIES, buildMission } from '../game/mission';
import { pageRules, READERS } from '../game/page';
import { toSkin } from '../game/skin-rules';
import { SKINS } from '../game/skins';
import { bestMatch, tokens } from '../game/text';
import type { Skin } from '../game/types';
import { ask, isOn, type Job } from './ai';
import type { Env } from './env';
import { build, changePage, listen, makeMission, mendAd, talk, untold, understandCheck, writeAd } from './jobs';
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
  const own = SKINS.find((skin) => skin.id === name);
  if (own) return own;
  const row = await env.DB.prepare('SELECT skin FROM made_missions WHERE id = ?').bind(name).first<{ skin: string }>();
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
  const body = await read(c, which.extend({ text: z.string().trim().max(700), clues: names, files: names, failed: z.array(z.object({ id, why: z.string().trim().max(160) })).max(4).default([]), current: z.record(z.string().max(30), z.string().max(4000)).refine((files) => Object.keys(files).length <= 6) }));
  if (body instanceof Response) return body;
  const mission = await findMission(c, body);
  if (!mission) return missing(c);
  const result = await asked(c, build(mission, body, body.current));
  if (!result.live) return c.json(result);
  const { say, plain } = result.value;
  // Quill can only touch files that were in the envelope.
  const files = Object.fromEntries(result.value.files.filter(({ name }) => body.files.includes(name) && mission.files.some((file) => file.name === name)).map(({ name, code }) => [name, code]));
  // Changing nothing is an honest answer. Then it helps to know which file it was looking for.
  const missed = Object.keys(files).length ? [] : mission.files.map(({ name }) => name).filter((name) => !body.files.includes(name));
  const needs = missed.find((name) => result.value.files.some((file) => file.name === name)) ?? missed.find((name) => say.includes(name));
  return c.json({ live: true, say, plain, files, needs });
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

/** "A bakery app" and "an app for a bakery" are the same wish. */
const wishKey = (wish: string) => [...new Set(tokens(wish))].filter((word) => !['app', 'website', 'site', 'make', 'want', 'like'].includes(word)).sort().join(' ').slice(0, 80);

app.post('/api/missions', async (c) => {
  const body = await read(c, z.object({ wish: words(80) }));
  if (body instanceof Response) return body;
  const wish = wishKey(body.wish);
  if (!wish) return c.json({ error: 'Please name a kind of app or place' }, 400);

  const known = await c.env.DB.prepare('SELECT skin FROM made_missions WHERE wish = ?').bind(wish).first<{ skin: string }>();
  if (known) return c.json({ live: true, skin: JSON.parse(known.skin) as Skin });
  if (!isOn(c.env)) return c.json({ live: false, why: 'off' });
  if (!(await allow(c.env, c.req.raw, 'mission', Number(c.env.MISSIONS_PER_VISITOR)))) return c.json({ live: false, why: 'limit' });

  const result = await asked(c, makeMission(body.wish));
  if (!result.live) return c.json(result);
  const { ok, ...story } = result.value;
  if (!ok) return c.json({ live: true, refused: true });
  const skin = toSkin(`made-${crypto.randomUUID().slice(0, 8)}`, story);
  // Two people may ask for the same thing at the same moment. The first one wins.
  await c.env.DB.prepare('INSERT OR IGNORE INTO made_missions (id, wish, skin) VALUES (?, ?, ?)').bind(skin.id, wish, JSON.stringify(skin)).run();
  const row = await c.env.DB.prepare('SELECT skin FROM made_missions WHERE wish = ?').bind(wish).first<{ skin: string }>();
  return c.json({ live: true, skin: row ? (JSON.parse(row.skin) as Skin) : skin });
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
