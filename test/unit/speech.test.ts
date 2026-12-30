import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { keyOf, REACTIONS } from '@/ui/sound/spoken';

/** One second of quiet, then one loud second. */
const sound = (name: string) => ({ name, sampleRate: 1000, duration: 2, getChannelData: () => Float32Array.from({ length: 2000 }, (_, i) => (i < 1000 ? 0 : 0.2)) });
const desk = vi.hoisted(() => ({ door: true, at: 0, playing: 0, most: 0, started: [] as string[], book: {} as Record<string, string> }));
class Source {
  buffer: { name: string } | null = null; onended: (() => void) | null = null; on = false;
  connect<T>(to: T) { return to; }
  disconnect() {}
  start() { this.on = true; desk.started.push(this.buffer!.name); desk.playing++; desk.most = Math.max(desk.most, desk.playing); }
  stop() { if (this.on) { this.on = false; desk.playing--; this.onended?.(); } }
}
const ctx = { get currentTime() { return desk.at; }, createBufferSource: () => new Source(), createGain: () => ({ gain: { setTargetAtTime: () => {} }, connect: <T>(to: T) => to, disconnect: () => {} }), decodeAudioData: async (data: ArrayBuffer) => sound(new TextDecoder().decode(data)) };
vi.mock('@/ui/sound', () => ({ voiceDoor: () => (desk.door ? { ctx, to: {}, duck: () => {}, unduck: () => {} } : null) }));
vi.mock('@/ui/sound/recorded.json', () => ({ default: desk.book }));
vi.mock('@/ui/store', () => ({ savedNow: () => ({ sound: true }) }));

const LINE = { by: 'quill', text: 'Nobody pays twice now.' };
const OTHER = { by: 'quill', text: 'Oh.' };
const pass = async (ms: number) => { for (let gone = 0; gone < ms; gone += 10) { desk.at += 0.01; await vi.advanceTimersByTimeAsync(10); } };

describe('speaking', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'setInterval', 'clearInterval', 'clearTimeout', 'performance', 'Date'] });
    vi.resetModules();
    Object.assign(desk, { door: true, at: 0, playing: 0, most: 0, started: [] });
    for (const line of [LINE, OTHER, ...REACTIONS.quill.thinking.map((text) => ({ by: 'quill', text }))]) desk.book[keyOf(line)] = 'aa200';
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  const net = (answer: (path: string) => Promise<unknown>) => vi.stubGlobal('fetch', vi.fn(answer));
  const good = async (path: string) => ({ ok: true, arrayBuffer: async () => new TextEncoder().encode(path).buffer });

  it('moves the mouth with the real loudness and says when it is done', async () => {
    net(good);
    const { live } = await import('@/world/live');
    const { speak } = await import('@/ui/sound/speech');
    const talk = speak(LINE.by, LINE.text), done = vi.fn();
    void talk.done.then(done);
    expect(talk.seconds).toBe(2);
    await pass(600);
    expect(live.voice).toBe(0);
    await pass(900);
    expect(live.voice).toBeGreaterThan(0.6);
    expect(done).not.toHaveBeenCalled();
    await pass(700);
    expect(done).toHaveBeenCalledWith(true);
    expect(live.voice).toBe(0);
  });

  it('never lets two voices talk at the same time', async () => {
    net(good);
    const { speak, talking } = await import('@/ui/sound/speech');
    const first = speak(LINE.by, LINE.text);
    await pass(500);
    const second = speak(OTHER.by, OTHER.text);
    expect(await first.done).toBe(false);
    await pass(500);
    expect(desk.started).toHaveLength(2);
    expect(desk.most).toBe(1);
    expect(talking()).toBe(true);
    second.stop();
    expect(talking()).toBe(false);
  });

  it.each([
    ['no file', async () => ({ ok: false })],
    ['no net', async () => { throw new Error('offline'); }],
    ['a net that never answers', () => new Promise(() => {})],
  ])('goes on alone with %s', async (_, answer) => {
    net(answer);
    const { speak } = await import('@/ui/sound/speech');
    const done = vi.fn();
    void speak(LINE.by, LINE.text).done.then(done);
    await pass(1200);
    expect(desk.started).toHaveLength(0);
    expect(done).toHaveBeenCalledWith(false);
  });

  it('starts nothing that comes too late', async () => {
    net((path) => new Promise((go) => setTimeout(() => go(good(path)), 1500)));
    const { speak } = await import('@/ui/sound/speech');
    speak(LINE.by, LINE.text);
    await pass(2500);
    expect(desk.started).toHaveLength(0);
  });

  it('is silent when nobody can hear it, and asks for no file', async () => {
    net(good);
    desk.door = false;
    const { speak } = await import('@/ui/sound/speech');
    const talk = speak(LINE.by, LINE.text);
    expect(talk.seconds).toBeNull();
    await pass(1200);
    expect(await talk.done).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('is never held up by a clock that stands still', async () => {
    net(good);
    const { speak } = await import('@/ui/sound/speech');
    const done = vi.fn();
    void speak(LINE.by, LINE.text).done.then(done);
    await vi.advanceTimersByTimeAsync(6000);
    expect(done).toHaveBeenCalledWith(false);
  });

  it('says a few fitting words to what an AI wrote, never the same ones twice in a row', async () => {
    net(good);
    const { speak } = await import('@/ui/sound/speech');
    for (let i = 0; i < 12; i++) {
      const talk = speak('quill', `It happens in the evening, I think, at table ${i}.`);
      // The words on the screen do not wait for a voice that says something else.
      expect(talk.seconds).toBeNull();
      await pass(100);
      talk.stop();
    }
    expect(desk.started).toHaveLength(12);
    desk.started.forEach((name, i) => expect(name).not.toBe(desk.started[i - 1]));
  });
});
