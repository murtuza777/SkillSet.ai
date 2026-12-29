import { DurableObject } from 'cloudflare:workers';
import { z } from 'zod';

import { verifyRoomToken } from '../lib/auth';
import type { AppBindings } from '../types';

/** What people in the same class may send each other. */
const eventSchema = z.object({
  type: z.enum(['hand', 'reaction', 'note', 'progress']),
  payload: z.record(z.string(), z.unknown()).default({}),
});

/**
 * One realtime room per class: who is here, and what they just did.
 * Classes are solo with AI classmates for now; this is the piece that lets
 * friends take a seat in the same class later.
 */
export class RoomHub extends DurableObject<AppBindings> {
  async fetch(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Expected websocket upgrade', { status: 426 });
    }

    const url = new URL(request.url);
    const classId = url.pathname.split('/').pop();
    const pass = await verifyRoomToken(this.env, url.searchParams.get('token') ?? '').catch(() => null);

    if (!pass || pass.roomId !== classId) {
      return new Response('Invalid room token', { status: 401 });
    }

    const { 0: client, 1: server } = new WebSocketPair();
    server.serializeAttachment({ userId: pass.userId });
    this.ctx.acceptWebSocket(server);
    this.broadcast({ type: 'joined', userId: pass.userId });

    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(socket: WebSocket, message: string | ArrayBuffer): void {
    let input: unknown;

    try {
      input = JSON.parse(typeof message === 'string' ? message : new TextDecoder().decode(message));
    } catch {
      return;
    }

    const event = eventSchema.safeParse(input);

    if (event.success) {
      this.broadcast({ ...event.data, userId: this.userOf(socket) });
    }
  }

  webSocketClose(socket: WebSocket): void {
    this.broadcast({ type: 'left', userId: this.userOf(socket) }, socket);
  }

  webSocketError(socket: WebSocket): void {
    this.webSocketClose(socket);
  }

  private userOf(socket: WebSocket) {
    return (socket.deserializeAttachment() as { userId: string }).userId;
  }

  private broadcast(event: Record<string, unknown>, except?: WebSocket) {
    const encoded = JSON.stringify(event);

    for (const socket of this.ctx.getWebSockets()) {
      if (socket !== except && socket.readyState === WebSocket.OPEN) {
        socket.send(encoded);
      }
    }
  }
}
