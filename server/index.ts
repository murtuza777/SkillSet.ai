import { Hono } from 'hono';
import type { Context } from 'hono';
import { z } from 'zod';

import { AD_READERS, ASKS, FACTS, repairAds, repairLine, type AdRun, type AskId, type FactId, type ReaderId } from '../game/ad';
import { draftRules, mendWith, readForm, rightOf, storyRules, toCase, withLazy, type Draft, type Order } from '../game/case-rules';
import { CASES } from '../game/cases';
import { FAMILIES, buildMission } from '../game/mission';
import { pageRules, READERS } from '../game/page';
import type { Scene } from '../game/play';
import { isEmail, isName, SENT_AGES, tidyName, WORKS, type Work } from '../game/player';
import { SKINS } from '../game/skins';
import { bestMatch, tokens } from '../game/text';
import { draw } from '../game/traps';
import type { Skin } from '../game/types';
import { MOMENTS, PAY_ORDER, WISHES, type Wish } from '../game/vote';
import film from '../ui/guide/chapters.json';
import { ask, isOn, type Job } from './ai';
import { badRule, draftJob, heard, mendDraft, mendStory, readStory, readerJob, storyJob } from './case-job';
import type { Env } from './env';
import { inParts } from './film';
import { build, changePage, listen, mendAd, talk, untold, understandCheck, writeAd } from './jobs';
import { allow, gone, homeOf, roomToInvent, timesOf, usedUp } from './money';
import { reused } from './reuse';

const app = new Hono<{ Bindings: Env }>();
type Ctx = Context<{ Bindings: Env }>;

const id = z.string().regex(/^[a-z0-9-]{1,40}$/);
const words = (max: number) => z.string().trim().min(1).max(max);
const which = z.object({ mission: id, cause: id });
const names = z.array(z.string().max(30)).max(10);

const MOST_BYTES = 24_000;
/** The text somebody sent, or null when it is too long. It counts what really arrives, because a header can be missing. */
const sent = async (request: Request) => {
  if (Number(request.headers.get('content-length') ?? 0) > MOST_BYTES) return null;
  const letters = new TextDecoder();
  const reader = (request.body as ReadableStream<Uint8Array> | null)?.getReader();
  let text = '', size = 0;
  for (let part = await reader?.read(); part?.value; part = await reader?.read()) {
    size += part.value.byteLength;
    if (size > MOST_BYTES) { await reader?.cancel(); return null; }
    text += letters.decode(part.value, { stream: true });
  }
  return text + letters.decode();
};
const jsonIn = (text: string): unknown => { try { return JSON.parse(text); } catch { return null; } };

/** Reads and checks a small JSON body, or answers 400. */
const read = async <T>(c: Ctx, schema: z.ZodType<T>): Promise<T | Response> => {
  const text = await sent(c.req.raw).catch(() => '');
  if (text === null) return c.json({ error: 'That is too much text' }, 413);
  const parsed = schema.safeParse(jsonIn(text));
  return parsed.success ? parsed.data : c.json({ error: 'I did not understand that request' }, 400);
};

const findSkin = async (env: Env, name: string): Promise<Skin | null> => {
  const own = [...SKINS, ...CASES].find((skin) => skin.id === name);
  if (own) return own;
  const row = await env.DB.prepare(name.startsWith('c-') ? 'SELECT skin FROM cases WHERE id = ? AND proven = 1' : 'SELECT skin FROM made_missions WHERE id = ?').bind(name).first<{ skin: string }>();
  return row ? (JSON.parse(row.skin) as Skin) : null;
};

const findMission = async (c: Ctx, body: { mission: string; cause: string }) => {
  const skin = await findSkin(c.env, body.mission);
  return skin && Object.hasOwn(FAMILIES[skin.family].causes, body.cause) ? buildMission(skin, body.cause) : null;
};
const missing = (c: Ctx) => c.json({ error: 'There is no such mission' }, 404);

/** Asks the AI, and writes into the answer's header how long it took. */
const asked = async <T>(c: Ctx, job: Job<T>, inventing = false) => {
  const answer = ask(c.env, c.req.raw, job, inventing);
  // When somebody closes the page in the middle, the money that was set aside still has to come back.
  try { c.executionCtx.waitUntil(answer); } catch { /* There is none in the tests. */ }
  const { note, ...result } = await answer;
  // Inventing takes several calls, and every one of them is in the list.
  if (note) c.header('server-timing', note, { append: true });
  return result;
};

/** Another website must not play with our AI through the browsers of its visitors. Every newer browser says where a request comes from. */
app.use('/api/*', async (c, next) => {
  // Every browser of today says where a request comes from. An older one still names the page.
  const site = c.req.header('sec-fetch-site'), origin = c.req.header('origin');
  if (c.req.method !== 'GET' && (site === 'cross-site' || (!site && origin && origin !== new URL(c.req.url).origin))) return c.json({ error: 'Not from here' }, 403);
  // Far more than a whole class needs. What is over it never reaches the database. It still counts as a request to the Worker.
  const calm = await c.env.RUSH?.limit({ key: homeOf(c.req.header('cf-connecting-ip') ?? 'local') });
  if (calm && !calm.success) return c.json({ error: 'Too fast. Wait a minute.' }, 429, { 'retry-after': '60' });
  await next();
  c.header('x-content-type-options', 'nosniff');
  c.header('content-security-policy', "default-src 'none'; frame-ancestors 'none'");
  c.header('referrer-policy', 'no-referrer');
  if (!c.res.headers.has('cache-control')) c.header('cache-control', 'no-store');
});

app.get('/api/status', async (c) => {
  if (!isOn(c.env)) return c.json({ live: false, why: 'off' });
  const { day, month } = await gone(c.env);
  if (month >= 0.98 || day >= 0.98) return c.json({ live: false, why: month >= 0.98 ? 'month' : 'budget' });
  return c.json((await usedUp(c.env, c.req.raw)) ? { live: false, why: 'used' } : { live: true });
});

app.post('/api/talk', async (c) => {
  const body = await read(c, which.extend({ text: words(240), before: z.array(z.object({ by: z.enum(['you', 'client']), text: z.string().max(400) })).max(14) }));
  if (body instanceof Response) return body;
  const mission = await findMission(c, body);
  if (!mission) return missing(c);
  const open = untold(mission, body.before);
  // Somebody who types nearly the words of a ready question gets its answer. That needs no AI.
  const plain = isOn(c.env) && tokens(body.text).length >= 3 && bestMatch(body.text, open, ({ label, words }) => `${label} ${words.join(' ')}`, 3);
  if (plain) return c.json({ live: true, say: plain.say, clue: plain.clue });
  const result = await asked(c, talk(mission, body.before, body.text));
  if (!result.live) return c.json(result);
  // The AI can only point at a fact the client really knows. It can't invent a clue.
  // For a known fact the client says it in the words we recorded with a real voice.
  // Sometimes the AI tells one in its own words and forgets to say so. Three words of it in common give it away.
  const known = open.find((question) => question.id === result.value.fact) ?? bestMatch(result.value.say, open, ({ say }) => say, 3);
  return c.json({ live: true, say: known?.say ?? (result.value.say || 'Hm. I really do not know, sorry.'), clue: known?.clue });
});

app.post('/api/build', async (c) => {
  const body = await read(c, which.extend({ text: z.string().trim().max(700), clues: names, files: names, failed: z.array(z.object({ id, why: z.string().trim().max(160) })).max(4).default([]), current: z.record(z.string().max(30), z.string().max(4000)).refine((files) => Object.keys(files).length <= 6) }));
  if (body instanceof Response) return body;
  const mission = await findMission(c, body);
  if (!mission) return missing(c);
  const job = build(mission, body, body.current);
  // Only ready-made cards in the envelope, and Quill's first try: others send exactly the same.
  const common = !body.text && !body.failed.length && !Object.keys(body.current).length;
  const result = common ? await reused(c.env, job, () => asked(c, job), ({ files }) => !body.files.includes(mission.needs.file) || files.some(({ name, code }) => body.files.includes(name) && mission.files.some((file) => file.name === name && file.code.trim() !== code.trim()))) : await asked(c, job);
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
  const job = writeAd(body);
  const result = body.text ? await asked(c, job) : await reused(c.env, job, () => asked(c, job), (value) => Boolean(repairAds(value, body)));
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

/** Somebody calls: a random problem that was proven and read before, and that this player has not seen. It costs nothing. */
app.post('/api/calls', async (c) => {
  const body = await read(c, kind.extend({ had }));
  if (body instanceof Response) return body;
  if (!(await allow(c.env, c.req.raw, 'call', 400))) return c.json({ skin: null });
  const row = await c.env.DB.prepare("SELECT skin FROM cases WHERE field = ?1 AND size = ?2 AND proven = 1 AND own = 0 AND made = 'ahead' AND id NOT IN (SELECT value FROM json_each(?3)) ORDER BY RANDOM() LIMIT 1")
    .bind(body.field, body.size, JSON.stringify(body.had)).first<{ skin: string }>();
  return c.json({ skin: row ? (JSON.parse(row.skin) as Skin) : null });
});

/*
 * The AI invents a problem right now, in two halves. The server can't run code that an AI wrote, the locked box in the
 * browser can. So the browser tries the machine, says what came out, and then the story is written around that.
 * What a browser says is only a claim, so a problem made like this never gets into the pool that calls come from.
 * Somebody who opens it with a link has it proven again in their own browser first.
 */
interface Half { order: Order; draft: Draft; wish: string }

/** An answer in a wrong form goes back to the AI once. */
const inForm = async <T>(c: Ctx, raw: Record<string, unknown>, rules: z.ZodType, read: (raw: unknown) => { value: T | null; problems: string[] }, mend: (raw: object, problems: string[]) => Job<Record<string, unknown>>) => {
  delete raw.plan;
  const { value, problems } = read(raw);
  if (value && !problems.length) return value;
  const better = await asked(c, mend(raw, problems), true);
  return (better.live ? read(mendWith(rules, raw, better.value)).value : null) ?? value;
};
const readDraft = (raw: unknown) => readForm(draftRules, raw);

const invent = async (c: Ctx, order: Order, wish = '') => {
  const result = await asked(c, draftJob(order, wish), true);
  if (!result.live) return c.json(result);
  const draft = await inForm(c, result.value, draftRules, readDraft, (raw, problems) => mendDraft(raw, order, problems, wish));
  if (!draft) return c.json({ live: false, why: 'error' });
  const name = `c-${crypto.randomUUID().slice(0, 13)}`;
  await c.env.DB.prepare("INSERT INTO cases (id, field, size, trap, made, own, skin) VALUES (?, ?, ?, ?, 'live', 1, ?)").bind(name, order.field, order.size, order.trap, JSON.stringify({ order, draft, wish } satisfies Half)).run();
  return c.json({ live: true, id: name, order, draft });
};

app.post('/api/cases', async (c) => {
  const body = await read(c, kind.extend({ had }));
  if (body instanceof Response) return body;
  if (!isOn(c.env)) return c.json({ live: false, why: 'off' });
  // Nobody asked for this one, so it may only use the first half of the money for the day and the month. The other half is for players.
  const { day, month } = await gone(c.env);
  if (Math.max(day, month) > 0.5) return c.json({ live: false, why: 'budget' });
  // A new problem costs about seven times as much as playing one. The ready ones are just as good, so it waits until this player has had them all.
  if (await c.env.DB.prepare("SELECT 1 FROM cases WHERE field = ?1 AND size = ?2 AND proven = 1 AND own = 0 AND made = 'ahead' AND id NOT IN (SELECT value FROM json_each(?3)) LIMIT 1").bind(body.field, body.size, JSON.stringify(body.had)).first()) return c.json({ live: false, why: 'limit' });
  if (!(await roomToInvent(c.env, c.req.raw)) || !(await allow(c.env, c.req.raw, 'fresh', Number(c.env.FRESH_PER_VISITOR)))) return c.json({ live: false, why: 'limit' });
  const seen = await c.env.DB.prepare('SELECT trap FROM cases WHERE id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(body.had)).all<{ trap: string }>();
  return invent(c, draw(body.field, body.size, seen.results.map(({ trap }) => trap)));
});

/** "Make your own job": a place the player names. */
app.post('/api/missions', async (c) => {
  const body = await read(c, kind.extend({ wish: words(80) }));
  if (body instanceof Response) return body;
  if (!isOn(c.env)) return c.json({ live: false, why: 'off' });
  if (!(await roomToInvent(c.env, c.req.raw)) || !(await allow(c.env, c.req.raw, 'mission', Number(c.env.MISSIONS_PER_VISITOR)))) return c.json({ live: false, why: 'limit' });
  return invent(c, draw(body.field, body.size), body.wish);
});

const halfDone = async (c: Ctx) => {
  const name = id.safeParse(c.req.param('id'));
  const row = name.success ? await c.env.DB.prepare("SELECT id, skin FROM cases WHERE id = ? AND made = 'live' AND proven = 0").bind(name.data).first<{ id: string; skin: string }>() : null;
  return row && { id: row.id, ...(JSON.parse(row.skin) as Half) };
};
/** One visitor can't keep the AI busy with repairs. */
const mayMend = (c: Ctx) => allow(c.env, c.req.raw, 'mend', 4 * (Number(c.env.FRESH_PER_VISITOR) + Number(c.env.MISSIONS_PER_VISITOR)));

/** Long lists cost money, and the first lines say the most. */
const short = (problems: string[], room = 7000) => problems.map((one) => { const text = one.slice(0, Math.max(0, room)); room -= text.length; return text; }).filter(Boolean);

/** The browser tried the machine and something is missing. */
app.post('/api/cases/:id/mend', async (c) => {
  const body = await read(c, z.object({ problems: z.array(words(3600)).min(1).max(9) }));
  if (body instanceof Response) return body;
  const now = await halfDone(c);
  if (!now) return missing(c);
  if (!(await mayMend(c))) return c.json({ live: false, why: 'limit' });
  const result = await asked(c, mendDraft(now.draft, now.order, short(body.problems), now.wish), true);
  if (!result.live) return c.json(result);
  const draft = await inForm(c, mendWith<object>(draftRules, now.draft, result.value) as Record<string, unknown>, draftRules, readDraft, (raw, problems) => mendDraft(raw, now.order, problems, now.wish));
  if (!draft) return c.json({ live: false, why: 'error' });
  await c.env.DB.prepare('UPDATE cases SET skin = ? WHERE id = ? AND proven = 0').bind(JSON.stringify({ order: now.order, draft, wish: now.wish } satisfies Half), now.id).run();
  return c.json({ live: true, draft });
});

/** It holds. Now it gets a company, people and words. */
app.post('/api/cases/:id/story', async (c) => {
  const said = z.string().max(80).nullable();
  const body = await read(c, z.object({ pick: z.array(z.number().int().min(0).max(15)).min(6).max(9), quick: z.number().int().min(0).max(2), said: z.array(z.object({ right: words(64), broken: said, quick: said, over: said })).min(6).max(9), gap: words(60), lazy: z.string().max(200).optional() }));
  if (body instanceof Response) return body;
  const now = await halfDone(c);
  if (!now) return missing(c);
  const { order, wish } = now;
  const draft = body.lazy ? withLazy(now.draft, body.lazy) : now.draft;
  if (!draft || body.pick.length !== body.said.length || body.pick.some((i) => !draft.tries[i]) || !draft.quick[body.quick] || !rightOf(draft).includes(body.gap)) return c.json({ error: 'I did not understand that request' }, 400);
  if (!(await mayMend(c))) return c.json({ live: false, why: 'limit' });
  const result = await asked(c, storyJob(order, draft, body, wish), true);
  if (!result.live) return c.json(result);
  let story = await inForm(c, result.value, storyRules, (raw) => readStory(raw, body, order, wish), (raw, problems) => mendStory(raw, order, draft, body, problems, wish));
  if (!story) return c.json({ live: false, why: 'error' });
  // Somebody strict reads it, as with the problems made ahead of time. Whoever waits for their own job gets it without that.
  if (!wish) {
    const read = await asked(c, readerJob(draft, body, story), true);
    const found = read.live ? heard(read.value.problems) : [];
    if (badRule(found)) return c.json({ live: false, why: 'error' });
    if (found.some(({ serious }) => serious)) {
      const better = await asked(c, mendStory(story, order, draft, body, found.map(({ field, why }) => `${field}: ${why}`)), true);
      if (better.live) story = readStory(mendWith<object>(storyRules, story, better.value), body, order).value ?? story;
    }
  }
  const skin = toCase(now.id, order, draft, body, story);
  await c.env.DB.prepare('UPDATE cases SET proven = 1, skin = ? WHERE id = ? AND proven = 0').bind(JSON.stringify(skin), now.id).run();
  return c.json({ live: true, skin });
});

app.get('/api/missions/:id', async (c) => {
  const name = id.safeParse(c.req.param('id'));
  const skin = name.success ? await findSkin(c.env, name.data) : null;
  return skin ? c.json({ skin }, 200, { 'cache-control': 'public, max-age=3600' }) : missing(c);
});

/** Where somebody can be in an ordinary job, in Walt's ad and in the page for the Harbour Post. */
const SCENES = ['meet', 'plan', 'brief', 'desk', 'direct', 'dark', 'rollout', 'decide', 'tell', 'later', 'choose', 'check', 'friday', 'goal', 'notes', 'why'] satisfies (Scene | AdRun['scene'] | 'goal' | 'notes' | 'why')[];

/** The random number of a player. It says nothing about who that is without the card. */
const someone = z.string().uuid().toLowerCase();

const play = z.object({
  id: z.string().uuid(),
  mission: id.refine((name) => name.startsWith('c-') || ['walt', 'post'].includes(name) || [...SKINS, ...CASES].some((skin) => skin.id === name)),
  cause: id,
  level: z.enum(['none', 'some', 'job']),
  scene: z.enum(SCENES),
  finished: z.boolean(),
  worked: z.boolean().nullable(),
  shared: z.boolean(),
  seconds: z.number().int().min(0).max(86_400),
  skills: z.record(z.string().max(12), z.number().int().min(0).max(3)).refine((skills) => Object.keys(skills).length <= 8).nullable(),
  player: someone.optional(),
});

app.post('/api/plays', async (c) => {
  const body = await read(c, play);
  if (body instanceof Response) return body;
  if (!(await allow(c.env, c.req.raw, 'play', 120))) return c.json({ saved: false });
  const saved = c.env.DB.prepare(
    `INSERT INTO plays (id, mission, cause, level, scene, finished, worked, shared, seconds, skills, player) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET scene = excluded.scene, finished = MAX(finished, excluded.finished), worked = COALESCE(excluded.worked, worked),
       shared = MAX(shared, excluded.shared), seconds = MAX(seconds, excluded.seconds), skills = COALESCE(excluded.skills, skills), player = COALESCE(excluded.player, player), updated_at = CURRENT_TIMESTAMP`,
  ).bind(body.id, body.mission, body.cause, body.level, body.scene, Number(body.finished), body.worked === null ? null : Number(body.worked), Number(body.shared), body.seconds, body.skills && JSON.stringify(body.skills), body.player ?? null);
  // A card stays for a year after the last day somebody played. Once a day is enough to know that.
  await c.env.DB.batch(body.player ? [saved, c.env.DB.prepare("UPDATE players SET updated_at = CURRENT_TIMESTAMP WHERE id = ? AND updated_at < datetime('now', '-1 day')").bind(body.player)] : [saved]);
  return c.json({ saved: true });
});

const vote = z.object({
  id: z.string().uuid().toLowerCase(),
  want: z.enum(['yes', 'maybe', 'no']),
  pay: z.enum(PAY_ORDER).optional(),
  wish: z.enum(Object.keys(WISHES) as [Wish, ...Wish[]]).optional(),
  note: z.string().trim().max(300).optional(),
  moment: z.enum(MOMENTS),
  career: kind.shape.field.nullable(),
  jobs: z.number().int().min(0).max(100_000),
  player: someone.optional(),
});

/** Does somebody want a bigger version? One browser is one vote, and every step of the card adds to it. */
app.post('/api/votes', async (c) => {
  const body = await read(c, vote);
  if (body instanceof Response) return body;
  // A vote takes three requests, and a whole school class can share one address.
  if (!(await allow(c.env, c.req.raw, 'bigger', 100))) return c.json({ saved: false });
  await c.env.DB.prepare(
    `INSERT INTO votes (id, want, pay, wish, note, moment, career, jobs, player) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET want = excluded.want, pay = COALESCE(excluded.pay, pay), wish = COALESCE(excluded.wish, wish), note = COALESCE(excluded.note, note),
       moment = excluded.moment, career = COALESCE(excluded.career, career), jobs = MAX(jobs, excluded.jobs), player = COALESCE(excluded.player, player), updated_at = CURRENT_TIMESTAMP`,
  ).bind(body.id, body.want, body.pay ?? null, body.wish ?? null, body.note || null, body.moment, body.career, body.jobs, body.player ?? null).run();
  return c.json({ saved: true });
});

const card = z.object({
  id: someone,
  name: z.string().max(60).transform(tidyName).refine(isName),
  email: z.string().trim().toLowerCase().refine(isEmail).optional(),
  age: z.enum(SENT_AGES),
  work: z.enum(Object.keys(WORKS) as [Work, ...Work[]]),
}).refine(({ age, email }) => !email || age !== '13-15');

/** The card on the door. A browser writes its own card once, and sending it again changes nothing for anybody else. */
app.post('/api/players', async (c) => {
  const body = await read(c, card);
  if (body instanceof Response) return body;
  if (!(await allow(c.env, c.req.raw, 'join', 60))) return c.json({ saved: false });
  await c.env.DB.prepare(
    `INSERT INTO players (id, name, email, age, work) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET name = excluded.name, email = excluded.email, age = excluded.age, work = excluded.work, updated_at = CURRENT_TIMESTAMP`,
  ).bind(body.id, body.name, body.email ?? null, body.age, body.work).run();
  return c.json({ saved: true });
});

/** Takes the card away, and the thread from it to the games and the vote. Only the browser that wrote it knows the number. */
app.delete('/api/players/:id', async (c) => {
  const name = someone.safeParse(c.req.param('id'));
  if (!name.success) return c.json({ error: 'I did not understand that request' }, 400);
  if (!(await allow(c.env, c.req.raw, 'forget', 60))) return c.json({ error: 'Too often. Try again tomorrow.' }, 429);
  await c.env.DB.batch(['DELETE FROM players WHERE id = ?', 'UPDATE plays SET player = NULL WHERE player = ?', 'UPDATE votes SET player = NULL WHERE player = ?'].map((query) => c.env.DB.prepare(query).bind(name.data)));
  return c.json({ gone: true });
});

/** Compares two texts in a time that says nothing about how much of them is the same. */
const same = async (one: string, other: string) => {
  const [a, b] = await Promise.all([one, other].map(async (text) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))));
  return a.reduce((differs, byte, i) => differs | (byte ^ b[i]), 0) === 0;
};

/** For the owner only: how people respond, and what it costs. */
app.get('/api/stats', async (c) => {
  const key = c.req.header('authorization')?.replace('Bearer ', '') ?? '';
  // Whoever guesses gets a few tries a day, and after that not even the right key opens it for them.
  if (!c.env.OWNER_KEY || !key || (await timesOf(c.env, c.req.raw, 'owner')) >= 20) return c.json({ error: 'Not found' }, 404);
  if (!(await same(key, c.env.OWNER_KEY))) { await allow(c.env, c.req.raw, 'owner', 20); return c.json({ error: 'Not found' }, 404); }
  const count = (what: string) => c.env.DB.prepare(`SELECT ${what}, COUNT(*) AS votes FROM votes GROUP BY ${what} ORDER BY votes DESC`);
  const [missions, scenes, votes, feedback, spend, want, pay, wish, moment, who, notes, players, ages, works] = await c.env.DB.batch([
    c.env.DB.prepare('SELECT mission, COUNT(*) AS started, SUM(finished) AS finished, SUM(worked) AS worked, SUM(shared) AS shared, ROUND(AVG(CASE WHEN finished THEN seconds END) / 60.0, 1) AS minutes FROM plays GROUP BY mission ORDER BY started DESC LIMIT 30'),
    c.env.DB.prepare('SELECT scene AS stopped_at, COUNT(*) AS plays FROM plays GROUP BY scene ORDER BY plays DESC LIMIT 20'),
    c.env.DB.prepare("SELECT value, COUNT(*) AS votes FROM notes WHERE kind = 'vote' GROUP BY value ORDER BY votes DESC LIMIT 20"),
    c.env.DB.prepare("SELECT value, created_at FROM notes WHERE kind = 'feedback' ORDER BY id DESC LIMIT 50"),
    c.env.DB.prepare('SELECT day, calls, ROUND(micros / 1000000.0, 4) AS dollars FROM spend ORDER BY day DESC LIMIT 30'),
    count('want'), count('want, pay'), count('wish'), count('moment'),
    c.env.DB.prepare('SELECT career, COUNT(*) AS votes, ROUND(AVG(jobs), 1) AS jobs FROM votes GROUP BY career ORDER BY votes DESC'),
    c.env.DB.prepare('SELECT v.note, v.want, v.pay, v.created_at, p.name FROM votes v LEFT JOIN players p ON p.id = v.player WHERE v.note IS NOT NULL ORDER BY v.updated_at DESC LIMIT 50'),
    c.env.DB.prepare(`SELECT p.name, p.email, p.age, p.work, p.created_at, (SELECT COUNT(*) FROM plays WHERE player = p.id) AS started, (SELECT COALESCE(SUM(finished), 0) FROM plays WHERE player = p.id) AS finished,
      (SELECT want FROM votes WHERE player = p.id ORDER BY updated_at DESC LIMIT 1) AS want, (SELECT pay FROM votes WHERE player = p.id ORDER BY updated_at DESC LIMIT 1) AS pay
      FROM players p ORDER BY p.created_at DESC, p.rowid DESC LIMIT 500`),
    c.env.DB.prepare('SELECT age, COUNT(*) AS players, COUNT(email) AS emails FROM players GROUP BY age ORDER BY age'),
    c.env.DB.prepare('SELECT work, COUNT(*) AS players FROM players GROUP BY work ORDER BY players DESC'),
  ]);
  // `votes` and `feedback` come from the two forms the game had before.
  return c.json({
    missions: missions.results, scenes: scenes.results, votes: votes.results, feedback: feedback.results, spend: spend.results,
    players: { list: players.results, ages: ages.results, works: works.results },
    bigger: { want: want.results, pay: pay.results, wish: wish.results, moment: moment.results, who: who.results, notes: notes.results },
  });
});

app.get('/guide/:file', async (c) => {
  const file = await c.env.ASSETS?.fetch(new URL(c.req.path, c.req.url));
  return file?.ok ? inParts(file, c.req.header('range'), (film.bytes as Record<string, number>)[c.req.param('file')]) : c.notFound();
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
