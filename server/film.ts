/** What a player asked for: "from byte 100 to 199", "from 100 to the end", or "the last 100". Null when it is no such wish, 'none' when there is nothing there. */
export const partOf = (wish: string | null | undefined, size: number): { from: number; to: number } | 'none' | null => {
  const found = wish?.match(/^bytes=(\d*)-(\d*)$/);
  if (!found || (!found[1] && !found[2])) return null;
  const [from, to] = found[1] ? [Number(found[1]), found[2] ? Math.min(Number(found[2]), size - 1) : size - 1] : [Math.max(0, size - Number(found[2])), size - 1];
  return from > to || from >= size ? 'none' : { from, to };
};

/** Lets only the bytes from..to through, and stops reading after that. */
const cut = (body: ReadableStream<Uint8Array>, from: number, to: number) => {
  const reader = body.getReader();
  let at = 0;
  return new ReadableStream<Uint8Array>({
    async pull(out) {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) { out.close(); return; }
        const start = at;
        at += value.byteLength;
        if (at <= from) continue;
        out.enqueue(value.subarray(Math.max(0, from - start), Math.min(value.byteLength, to + 1 - start)));
        if (at > to) { out.close(); await reader.cancel(); }
        return;
      }
    },
    cancel: (why) => reader.cancel(why),
  });
};

/**
 * Files are normally sent in one piece. Safari plays no film from a server like that, and nobody can jump to the middle of one.
 * So the film goes through here, and is sent in the parts the player asks for. How long the file is has to be known: the shelf it comes from does not say.
 */
export const inParts = (file: Response, wish: string | null | undefined, size = 0): Response => {
  const headers = new Headers(file.headers);
  headers.set('accept-ranges', 'bytes');
  const part = file.status === 200 && file.body && size > 0 ? partOf(wish, size) : null;
  if (!part) return new Response(file.body, { status: file.status, headers });
  if (part === 'none') {
    void file.body!.cancel();
    headers.set('content-range', `bytes */${size}`);
    headers.delete('content-length');
    return new Response(null, { status: 416, headers });
  }
  headers.set('content-range', `bytes ${part.from}-${part.to}/${size}`);
  headers.set('content-length', String(part.to - part.from + 1));
  const { readable, writable } = new FixedLengthStream(part.to - part.from + 1);
  // The player often hangs up in the middle. That is no fault.
  cut(file.body!, part.from, part.to).pipeTo(writable).catch(() => undefined);
  return new Response(readable, { status: 206, headers });
};
