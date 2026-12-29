import { describe, expect, it } from 'vitest';

import { env, call, guest, student } from './helpers';

const book = async (token: string, overrides = {}) =>
  call('/classes', { token, body: { topic: 'How tides work', level: 'new', teacher: 'rao', ...overrides } });

describe('attending a class', () => {
  it('goes from topic to report card', async () => {
    const { accessToken: token } = await student();
    const booked = await book(token);
    expect(booked.status).toBe(201);

    const id = booked.data.id;
    const { data: open } = await call(`/classes/${id}`, { token });
    expect(open).toMatchObject({ status: 'ready', topic: 'How tides work', teacher: 'rao', answers: [], messages: [] });
    expect(open.plan.parts).toHaveLength(3);

    const question = await call(`/classes/${id}/questions`, { token, body: { part: 0, beat: 2, question: 'Why?' } });
    expect(question.data.reply.answer).toBeTruthy();

    const note = await call(`/classes/${id}/notes`, { token, body: { part: 0, beat: 2, classmate: 'kabir', note: 'psst' } });
    expect(note.data).toMatchObject({ kind: 'note', classmate: 'kabir', body: 'psst' });

    const right = open.plan.parts[0].check.answer;
    expect((await call(`/classes/${id}/answers`, { token, body: { part: 0, choice: right } })).data.correct).toBe(true);
    expect((await call(`/classes/${id}/finish`, { token, body: {} })).status).toBe(200);

    const { data: after } = await call(`/classes/${id}`, { token });
    expect(after.status).toBe('finished');
    expect(after.answers).toEqual([{ part: 0, choice: right, correct: true }]);
    expect(after.messages.map((message: { kind: string }) => message.kind)).toEqual(['question', 'note']);

    const { data: list } = await call('/classes', { token });
    expect(list.classes[0]).toMatchObject({ id, answered: 1, correct: 1, title: 'A practice class' });
  });

  it('counts only the first answer to a check', async () => {
    const { accessToken: token } = await student();
    const { id } = (await book(token)).data;
    const { plan } = (await call(`/classes/${id}`, { token })).data;
    const right = plan.parts[1].check.answer;
    await call(`/classes/${id}/answers`, { token, body: { part: 1, choice: (right + 1) % 4 } });
    await call(`/classes/${id}/answers`, { token, body: { part: 1, choice: right } });
    expect((await call(`/classes/${id}`, { token })).data.answers[0].correct).toBe(false);
  });

  it('keeps other people out', async () => {
    const [owner, stranger] = await Promise.all([student(), student()]);
    const { id } = (await book(owner.accessToken)).data;
    const token = stranger.accessToken;
    const replies = await Promise.all([
      call(`/classes/${id}`, { token }),
      call(`/classes/${id}/answers`, { token, body: { part: 0, choice: 0 } }),
      call(`/classes/${id}/questions`, { token, body: { part: 0, question: 'Can I come in?' } }),
      call(`/classes/${id}/notes`, { token, body: { part: 0, classmate: 'mei', note: 'hi' } }),
      call(`/classes/${id}/finish`, { token, body: {} }),
      call(`/classes/${id}/room-token`, { token, body: {} }),
    ]);
    expect(replies.map((reply) => reply.status)).toEqual([404, 404, 404, 404, 404, 404]);
    expect((await call(`/classes/${id}`)).status).toBe(401);
  });
});

describe('limits', () => {
  it('gives a guest one class a day, even when they ask twice at once', async () => {
    const { accessToken } = await guest();
    const replies = await Promise.all([book(accessToken), book(accessToken)]);
    expect(replies.map((reply) => reply.status).sort()).toEqual([201, 402]);
    expect(replies.find((reply) => reply.status === 402)?.error?.details?.reason).toBe('daily_limit');
  });

  it('stops the whole site at its daily ceiling', async () => {
    const { accessToken } = await student();
    const reply = await call('/classes', { token: accessToken, body: { topic: 'Tides' }, env: { CLASSES_PER_DAY_SITE: '0' } });
    expect(reply.status).toBe(503);
    expect(reply.error?.details?.reason).toBe('site_full');
  });

  it('does not charge a class the AI never delivered', async () => {
    const { accessToken: token } = await student();
    const broken = { run: async () => ({ response: 'no json here' }) } as unknown as Ai;
    const failed = await call('/classes', { token, body: { topic: 'Tides' }, env: { AI: broken } });
    expect(failed.status).toBe(503);
    expect((await call('/classes', { token })).data).toEqual({ classes: [], today: { used: 0, limit: 3 } });
  });

  it('forgets classes older than a day', async () => {
    const { accessToken: token } = await guest();
    const { id } = (await book(token)).data;
    await env.DB.prepare('UPDATE classes SET created_at = ? WHERE id = ?').bind('2020-01-01T00:00:00.000Z', id).run();
    expect((await book(token)).status).toBe(201);
  });
});

it('turns away a topic nobody should teach', async () => {
  const { accessToken: token } = await student();
  const refuses = {
    run: async () => ({ response: { teachable: false, title: 'No', parts: [], takeaways: [], next: [] } }),
  } as unknown as Ai;
  expect((await call('/classes', { token, body: { topic: 'something awful' }, env: { AI: refuses } })).status).toBe(422);
});
