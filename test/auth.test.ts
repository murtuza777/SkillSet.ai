import { describe, expect, it } from 'vitest';

import { call, guest, student } from './helpers';

const account = (email: string) => ({ email, password: 'long-enough', displayName: 'Ada' });

describe('accounts', () => {
  it('registers, logs in and reads the profile', async () => {
    const registered = await call('/auth/register', { body: account('ada@school.test') });
    expect(registered.status).toBe(201);
    expect(registered.data).not.toHaveProperty('verificationToken');

    const wrong = await call('/auth/login', { body: { email: 'ada@school.test', password: 'not-the-password' } });
    expect(wrong.status).toBe(401);

    const login = await call('/auth/login', { body: { email: 'ada@school.test', password: 'long-enough' } });
    const me = await call('/auth/me', { token: login.data.accessToken });
    expect(me.data.profile.displayName).toBe('Ada');
    expect(JSON.stringify(me.data)).not.toContain('password');
  });

  it('refuses an email that is taken', async () => {
    await call('/auth/register', { body: account('taken@school.test') });
    expect((await call('/auth/register', { body: account('taken@school.test') })).status).toBe(409);
  });

  it('keeps a guest’s classes when they sign up', async () => {
    const visitor = await guest();
    const booked = await call('/classes', { token: visitor.accessToken, body: { topic: 'Tides' } });
    expect(booked.status).toBe(201);

    const registered = await call('/auth/register', { cookie: visitor.refreshToken, body: account('kept@school.test') });
    const { data } = await call('/classes', { token: registered.data.accessToken });
    expect(data.classes.map((entry: { id: string }) => entry.id)).toEqual([booked.data.id]);
    expect(data.today).toEqual({ used: 1, limit: 3 });
  });

  it('does not overwrite a full account when someone registers while signed in', async () => {
    const first = await student();
    const second = await call('/auth/register', { cookie: first.refreshToken, body: account('second@school.test') });
    const [a, b] = await Promise.all([
      call('/auth/me', { token: first.accessToken }),
      call('/auth/me', { token: second.data.accessToken }),
    ]);
    expect(a.data.user.id).not.toBe(b.data.user.id);
  });
});

describe('sessions', () => {
  it('survives several requests refreshing with the same token at once', async () => {
    const { refreshToken } = await student();
    const replies = await Promise.all([1, 2, 3].map(() => call('/auth/refresh', { cookie: refreshToken, body: {} })));
    expect(replies.map((reply) => reply.status)).toEqual([200, 200, 200]);
  });

  it('ends for good on logout', async () => {
    const { refreshToken } = await student();
    await call('/auth/logout', { cookie: refreshToken, body: {} });
    expect((await call('/auth/refresh', { cookie: refreshToken, body: {} })).status).toBe(401);
  });
});
