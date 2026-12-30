import { existsSync, readdirSync, statSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

import { Band, edge } from '@/ui/sound/band';
import type { Desk } from '@/ui/sound/desk';
import { AROUND, BEAT, PIECES } from '@/ui/sound/pieces';

const FOLDER = 'public/sound';
const BAR = 4 * BEAT;

/** Just enough of a sound card to see what is started and stopped, and when. */
const card = () => {
  const started: { start: number; from: number; stop: number; loop: [number, number] }[] = [];
  const ctx = { currentTime: 0, decodeAudioData: async () => ({}) } as { currentTime: number } & Record<string, unknown>;
  const param = () => ({ value: 1, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), setTargetAtTime: vi.fn(), cancelScheduledValues: vi.fn() });
  const node = () => ({ gain: param(), connect: (to: unknown) => to, disconnect: vi.fn() });
  ctx.createGain = node;
  ctx.createBufferSource = () => {
    const one = { start: -1, from: 0, stop: Infinity, loop: [0, 0] as [number, number] };
    started.push(one);
    return { ...node(), set loopStart(at: number) { one.loop[0] = at; }, set loopEnd(at: number) { one.loop[1] = at; }, start: (at: number, from: number) => { one.start = at; one.from = from; }, stop: (at = ctx.currentTime) => { one.stop = at; } };
  };
  return { ctx, started, desk: { ctx, music: node() } as unknown as Desk };
};
const settle = () => new Promise((done) => setTimeout(done, 5));

describe('the music', () => {
  it('has a small file for every piece, and no old ones', () => {
    const files = Object.values(PIECES).map(({ file }) => file).sort();
    expect(readdirSync(FOLDER).filter((file) => file.endsWith('.mp3')).sort()).toEqual(files);
    for (const file of files) expect(existsSync(`${FOLDER}/${file}`)).toBe(true);
    expect(files.reduce((sum, file) => sum + statSync(`${FOLDER}/${file}`).size, 0)).toBeLessThan(2_800_000);
    // Whole bars, or it stumbles where it starts again.
    for (const { long } of Object.values(PIECES)) expect(Math.abs(long / BAR - Math.round(long / BAR))).toBeLessThan(0.0001);
  });

  it('finds the next bar', () => {
    expect(edge(10, 10, 4)).toBeCloseTo(10);
    expect(edge(10, 10.1, 4)).toBeCloseTo(10 + BAR);
    expect(edge(10, 10 + 3.5 * BAR, 4)).toBeCloseTo(10 + 4 * BAR);
    expect(edge(10, 10.1, 1)).toBeCloseTo(10 + BEAT);
    expect(edge(10, 9, 4)).toBeCloseTo(10);
  });

  it('goes from one piece into the next where a bar ends', async () => {
    const { ctx, started, desk } = card(), band = new Band(desk, async () => new ArrayBuffer(8));
    band.want('town');
    await settle();
    expect(started).toHaveLength(1);
    expect(started[0].loop).toEqual([AROUND, AROUND + PIECES.town.long]);
    const first = started[0].start + (AROUND - started[0].from);
    ctx.currentTime = first + 1.2 * BAR;
    band.want('studio');
    await settle();
    expect(started[1].start + (AROUND - started[1].from)).toBeCloseTo(first + 2 * BAR);
    expect(started[0].stop).toBeGreaterThan(first + 2 * BAR);
  });

  it('simply goes on when somebody changes their mind before the bar is over', async () => {
    const { ctx, started, desk } = card(), band = new Band(desk, async () => new ArrayBuffer(8));
    band.want('town');
    await settle();
    ctx.currentTime = started[0].start + 1.2 * BAR;
    band.want('tense');
    await settle();
    ctx.currentTime += 0.1;
    band.want('town');
    await settle();
    expect(started).toHaveLength(2);
    expect(started[1].stop).toBeLessThanOrEqual(ctx.currentTime);
    expect(started[0].stop).toBeGreaterThan(ctx.currentTime + 1000);
  });

  it('keeps playing the old piece until the new one is there, and asks again when it did not come', async () => {
    const { ctx, started, desk } = card();
    let works = true;
    const band = new Band(desk, async () => { if (!works) throw new Error('no network'); return new ArrayBuffer(8); });
    band.want('town');
    await settle();
    ctx.currentTime = started[0].start + 5;
    works = false;
    band.want('party');
    await settle();
    expect(started).toHaveLength(1);
    expect(started[0].stop).toBe(Infinity);
    works = true;
    const later = vi.spyOn(performance, 'now').mockReturnValue(performance.now() + 9000);
    band.retry();
    later.mockRestore();
    await settle();
    expect(started).toHaveLength(2);
  });
});
