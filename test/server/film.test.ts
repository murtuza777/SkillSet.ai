import { describe, expect, it } from 'vitest';

import { inParts, partOf } from '../../server/film';

const bytes = Uint8Array.from({ length: 1000 }, (_, i) => i % 251);
/** A file that comes in pieces of 64 bytes, like a real one does. */
const file = () => new Response(new ReadableStream<Uint8Array>({ start(out) { for (let i = 0; i < bytes.length; i += 64) out.enqueue(bytes.slice(i, i + 64)); out.close(); } }), { headers: { 'content-type': 'video/mp4' } });
const got = async (answer: Response) => [...new Uint8Array(await answer.arrayBuffer())];

describe('the film comes in parts', () => {
  it('understands what a player asks for', () => {
    expect(partOf('bytes=0-1', 1000)).toEqual({ from: 0, to: 1 });
    expect(partOf('bytes=500-', 1000)).toEqual({ from: 500, to: 999 });
    expect(partOf('bytes=-10', 1000)).toEqual({ from: 990, to: 999 });
    expect(partOf('bytes=990-5000', 1000)).toEqual({ from: 990, to: 999 });
    expect(partOf('bytes=1000-', 1000)).toBe('none');
    for (const odd of [undefined, null, '', 'bytes=-', 'bytes=0-1,5-6', 'lines=1-2']) expect(partOf(odd, 1000)).toBeNull();
  });
  it('sends exactly those bytes, also across the pieces', async () => {
    for (const [from, to] of [[0, 1], [0, 999], [60, 70], [64, 127], [500, 999], [999, 999]]) {
      const answer = inParts(file(), `bytes=${from}-${to}`, 1000);
      expect(answer.status).toBe(206);
      expect(answer.headers.get('content-range')).toBe(`bytes ${from}-${to}/1000`);
      expect(answer.headers.get('content-length')).toBe(String(to - from + 1));
      expect(await got(answer)).toEqual([...bytes.slice(from, to + 1)]);
    }
  });
  it('sends everything to somebody who wants everything, and says no to what is not there', async () => {
    const all = inParts(file(), null, 1000);
    expect([all.status, all.headers.get('accept-ranges'), (await got(all)).length]).toEqual([200, 'bytes', 1000]);
    // A file nobody measured is sent whole, never cut wrong.
    expect(inParts(file(), 'bytes=0-1').status).toBe(200);
    const none = inParts(file(), 'bytes=2000-', 1000);
    expect([none.status, none.headers.get('content-range')]).toEqual([416, 'bytes */1000']);
  });
});
