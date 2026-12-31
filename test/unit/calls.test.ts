import { describe, expect, it } from 'vitest';

import { callsFor, drawSize, fame, firstRing, freeDoor, nextRing, nextStep, patience, stillThere, waitLonger, type Call } from '@/game/calls';

const many = <T,>(make: () => T) => Array.from({ length: 200 }, make);
const call = (stop: string, until: number): Call => ({ id: stop, stop, field: 'code', size: 'shop', skin: null, at: 0, until });

describe('who calls', () => {
  it('only shops, as long as nobody knows you', () => {
    expect(new Set(many(() => drawSize(0, [])))).toEqual(new Set(['shop']));
    expect(new Set(many(() => drawSize(2, [])))).toEqual(new Set(['shop']));
  });
  it('a bigger company calls at once when it hears of you, and after that it is random again', () => {
    expect(new Set(many(() => drawSize(3, [])))).toEqual(new Set(['mid']));
    expect(new Set(many(() => drawSize(3, ['mid'])))).toEqual(new Set(['shop', 'mid']));
    expect(new Set(many(() => drawSize(7, ['mid'])))).toEqual(new Set(['big']));
    expect(new Set(many(() => drawSize(9, ['mid', 'big'])))).toEqual(new Set(['shop', 'mid', 'big']));
  });
  it('never locks anybody out: with less trust the shops still call', () => {
    expect(fame(2)).toBe(0);
    expect(drawSize(0, ['mid', 'big'])).toBe('shop');
    expect(nextStep(2)).toEqual({ size: 'mid', jobs: 1 });
    expect(nextStep(5)).toEqual({ size: 'big', jobs: 2 });
    expect(nextStep(7)).toBeNull();
  });
  it('waits at a door where nobody waits yet', () => {
    expect(many(() => freeDoor('shop', ['shop1', 'shop3']))).toEqual(Array(200).fill('shop2'));
    expect(freeDoor('big', ['big1', 'big2'])).toBeNull();
  });
  it('rings soon in an empty street, later when some are waiting', () => {
    expect(nextRing(0)).toBeLessThan(4);
    for (const seconds of many(() => nextRing(2))) { expect(seconds).toBeGreaterThan(15); expect(seconds).toBeLessThan(43); }
    for (const seconds of many(() => patience('big'))) expect(seconds).toBeGreaterThan(240);
  });
  it('lets you find the job you left half done before anybody else rings', () => {
    expect(firstRing(0, false)).toBeLessThan(2);
    for (const waiting of [0, 1, 3]) expect(firstRing(waiting, true)).toBeGreaterThan(8);
  });
  it('is somebody from your new career after you changed it', () => {
    const waiting: Call[] = [call('shop1', 5), { ...call('shop2', 5), field: 'business' }, call('mid1', 5)];
    expect(callsFor(waiting, 'business').map(({ stop }) => stop)).toEqual(['shop2']);
    expect(callsFor(waiting, 'marketing')).toEqual([]);
  });
  it('does not hang up because you answered the vote', () => {
    expect(stillThere(waitLonger([call('shop1', 5)], 20), 10, null)).toHaveLength(1);
  });
  it('goes away after a while, but not in front of your nose', () => {
    expect(stillThere([call('shop1', 5), call('shop2', 50), call('mid1', 5)], 10, 'mid1').map(({ stop }) => stop)).toEqual(['shop2', 'mid1']);
  });
});
