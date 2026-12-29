import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { z } from 'zod';

import { classmateIds, teacherIds } from '../classroom/cast';
import {
  countRecentClasses,
  failClass,
  findClass,
  finishClass,
  hasRoomForMessages,
  listAnswers,
  listClasses,
  listMessages,
  openClass,
  reserveClass,
  saveAnswer,
  saveMessage,
  type OpenClass,
} from '../classroom/store';
import { answerQuestion, NotTeachableError, prepareClass, replyToNote, type Moment } from '../classroom/teach';
import { signRoomToken } from '../lib/auth';
import { jsonError, jsonSuccess, parseInteger } from '../lib/http';
import { requireCurrentUser } from '../lib/session';
import { rateLimit, requireAuth } from '../middleware/auth';
import { AiUnavailableError } from '../services/ai-service';
import type { AppContext, AppEnv } from '../types';

const app = new Hono<AppEnv>();

const TEACHER_ABSENT = 'The teacher did not show up. Give it a moment and try again.';

const classRequest = z.object({
  topic: z.string().trim().min(2).max(160),
  level: z.enum(['new', 'some', 'deep']).default('new'),
  teacher: z.enum(teacherIds).default('rao'),
});

const position = {
  part: z.number().int().min(0),
  beat: z.number().int().min(0).default(0),
};

const questionRequest = z.object({ ...position, question: z.string().trim().min(2).max(400) });
const noteRequest = z.object({ ...position, classmate: z.enum(classmateIds), note: z.string().trim().min(1).max(240) });
const answerRequest = z.object({ part: z.number().int().min(0), choice: z.number().int().min(0).max(3) });

const dailyLimit = (c: AppContext) =>
  requireCurrentUser(c).status === 'guest'
    ? parseInteger(c.env.CLASSES_PER_DAY_GUEST, 1)
    : parseInteger(c.env.CLASSES_PER_DAY_USER, 3);

const loadClass = (c: AppContext) => findClass(c.env.DB, c.req.param('id') ?? '', requireCurrentUser(c).id);

const momentIn = (open: OpenClass, at: { part: number; beat: number }): Moment | null =>
  open.plan.parts[at.part] ? { request: open.request, plan: open.plan, ...at } : null;

const notFound = (c: AppContext) => jsonError(c, 404, 'That class does not exist');

/** AI trouble is a 503 the student can retry; anything else is a real bug. */
const teacherAbsent = (c: AppContext, error: unknown) => {
  if (error instanceof AiUnavailableError) {
    return jsonError(c, 503, TEACHER_ABSENT);
  }

  throw error;
};

app.use('*', requireAuth);

app.get('/', async (c) => {
  const { id } = requireCurrentUser(c);
  const [classes, used] = await Promise.all([listClasses(c.env.DB, id), countRecentClasses(c.env.DB, id)]);

  return jsonSuccess(c, { classes, today: { used, limit: dailyLimit(c) } });
});

app.post('/', rateLimit('class-create'), zValidator('json', classRequest), async (c) => {
  const user = requireCurrentUser(c);
  const request = c.req.valid('json');
  const userLimit = dailyLimit(c);
  const classId = await reserveClass(c.env.DB, user.id, request, {
    user: userLimit,
    site: parseInteger(c.env.CLASSES_PER_DAY_SITE, 300),
  });

  if (!classId) {
    const usedUp = (await countRecentClasses(c.env.DB, user.id)) >= userLimit;

    return usedUp
      ? jsonError(c, 402, 'You have used your classes for today', { reason: 'daily_limit', limit: userLimit })
      : jsonError(c, 503, 'Every classroom is full right now. Try again in a few hours.', { reason: 'site_full' });
  }

  try {
    await openClass(c.env.DB, classId, await prepareClass(c.env, request));
    return jsonSuccess(c, { id: classId }, 201);
  } catch (error) {
    await failClass(c.env.DB, classId);

    if (error instanceof NotTeachableError) {
      return jsonError(c, 422, 'No teacher here can take that one. Try another topic.');
    }

    return teacherAbsent(c, error);
  }
});

app.get('/:id', async (c) => {
  const open = await loadClass(c);

  if (!open) {
    return notFound(c);
  }

  const [answers, messages] = await Promise.all([listAnswers(c.env.DB, open.id), listMessages(c.env.DB, open.id)]);
  const { request, ...rest } = open;

  return jsonSuccess(c, { ...rest, ...request, answers, messages });
});

app.post('/:id/answers', zValidator('json', answerRequest), async (c) => {
  const open = await loadClass(c);
  const { part, choice } = c.req.valid('json');
  const check = open?.plan.parts[part]?.check;

  if (!open || !check) {
    return notFound(c);
  }

  const correct = check.answer === choice;
  await saveAnswer(c.env.DB, open.id, { part, choice, correct });
  return jsonSuccess(c, { correct });
});

app.post('/:id/questions', rateLimit('class-talk'), zValidator('json', questionRequest), async (c) => {
  const open = await loadClass(c);
  const { question, ...at } = c.req.valid('json');
  const moment = open && momentIn(open, at);

  if (!open || !moment) {
    return notFound(c);
  }

  if (!(await hasRoomForMessages(c.env.DB, open.id))) {
    return jsonError(c, 429, 'That is all the questions this class has time for');
  }

  try {
    const reply = await answerQuestion(c.env, moment, question);
    return jsonSuccess(c, await saveMessage(c.env.DB, open.id, { kind: 'question', part: at.part, body: question, reply }));
  } catch (error) {
    return teacherAbsent(c, error);
  }
});

app.post('/:id/notes', rateLimit('class-talk'), zValidator('json', noteRequest), async (c) => {
  const open = await loadClass(c);
  const { note, classmate, ...at } = c.req.valid('json');
  const moment = open && momentIn(open, at);

  if (!open || !moment) {
    return notFound(c);
  }

  if (!(await hasRoomForMessages(c.env.DB, open.id))) {
    return jsonError(c, 429, 'You are out of paper for this class');
  }

  const history = (await listMessages(c.env.DB, open.id))
    .flatMap((message) =>
      message.kind === 'note' && message.classmate === classmate ? [{ note: message.body, reply: message.reply }] : [],
    )
    .slice(-4);

  try {
    const reply = await replyToNote(c.env, moment, classmate, note, history);
    return jsonSuccess(c, await saveMessage(c.env.DB, open.id, { kind: 'note', part: at.part, classmate, body: note, reply }));
  } catch (error) {
    if (error instanceof AiUnavailableError) {
      return jsonError(c, 503, 'The note got lost on the way. Try again.');
    }

    throw error;
  }
});

app.post('/:id/finish', async (c) => {
  const open = await loadClass(c);

  if (!open) {
    return notFound(c);
  }

  await finishClass(c.env.DB, open.id);
  return jsonSuccess(c, { finished: true });
});

/** A short-lived pass for this class's realtime room (see durable/room-hub.ts). */
app.post('/:id/room-token', async (c) => {
  const open = await loadClass(c);

  if (!open) {
    return notFound(c);
  }

  return jsonSuccess(c, { token: await signRoomToken(c.env, { roomId: open.id, userId: requireCurrentUser(c).id }) });
});

export default app;
