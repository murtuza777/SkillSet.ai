import { expect, it } from 'vitest';

import { signRoomToken } from '../src/lib/auth';
import { env } from './helpers';

const enter = async (classId: string, token: string) =>
  env.ROOM_HUB.getByName(classId).fetch(`http://room/ws/classes/${classId}?token=${token}`, {
    headers: { Upgrade: 'websocket' },
  });

const nextEvent = (socket: WebSocket, type: string) =>
  new Promise<Record<string, unknown>>((resolve) => {
    socket.addEventListener('message', (message) => {
      const event = JSON.parse(message.data as string) as Record<string, unknown>;
      if (event.type === type) resolve(event);
    });
  });

it('relays what one person does to the others in the same class', async () => {
  const [a, b] = await Promise.all(
    ['ann', 'ben'].map(async (userId) => {
      const socket = (await enter('room-1', await signRoomToken(env, { roomId: 'room-1', userId }))).webSocket!;
      socket.accept();
      return socket;
    }),
  );

  const seen = nextEvent(b, 'hand');
  a.send('not json');
  a.send(JSON.stringify({ type: 'made-up' }));
  a.send(JSON.stringify({ type: 'hand', payload: { up: true } }));
  expect(await seen).toEqual({ type: 'hand', payload: { up: true }, userId: 'ann' });

  a.close();
  b.close();
});

it('refuses a pass for another class', async () => {
  const token = await signRoomToken(env, { roomId: 'room-1', userId: 'ann' });
  expect((await enter('room-2', token)).status).toBe(401);
  expect((await enter('room-2', 'nonsense')).status).toBe(401);
});
