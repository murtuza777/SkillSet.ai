import { describe, expect, it } from 'vitest';

import { allSeeds, allTraps, draw } from '@/game/traps';
import type { FieldId, Size } from '@/game/types';

const FIELDS: FieldId[] = ['code', 'marketing', 'business'], SIZES: Size[] = ['shop', 'mid', 'big'];

describe('the seeds of made-up problems', () => {
  it('has many different mistakes, each one only once', () => {
    const all = allTraps();
    expect(all.length).toBeGreaterThanOrEqual(120);
    expect(new Set(all).size).toBe(all.length);
  });
  it('gives nobody a kind of mistake they had lately, as long as there are others', () => {
    for (const field of FIELDS) for (const size of SIZES) {
      const had: string[] = [];
      for (let i = 0; i < 20; i++) { const { trap } = draw(field, size, had); expect(had).not.toContain(trap); had.push(trap); }
    }
  });
  it('leaves the mistake to the AI most of the time, and never sends anybody to the same part of the work again', () => {
    for (const field of FIELDS) for (const size of SIZES) {
      expect(allSeeds(field, size).length).toBeGreaterThan(500);
      const orders = Array.from({ length: 300 }, () => draw(field, size));
      const own = orders.filter(({ about }) => about);
      expect(own.length).toBeGreaterThan(190);
      expect(new Set(own.map(({ trap }) => trap)).size).toBeGreaterThan(120);
      const [{ about, trap }] = own;
      for (let i = 0; i < 60; i++) expect(draw(field, size, [trap]).about).not.toBe(about);
    }
  });
  it('lets people think and try different things', () => {
    const moods = Array.from({ length: 60 }, () => draw('code', 'shop').mood!);
    for (const key of ['guess', 'tried', 'aside'] as const) expect(new Set(moods.map((mood) => mood[key])).size).toBeGreaterThan(8);
  });
  it('has a second voice only in bigger companies, and it is an AI in the biggest', () => {
    for (let i = 0; i < 40; i++) {
      expect(draw('code', 'shop').other).toBeUndefined();
      const mid = draw('business', 'mid'), big = draw('marketing', 'big');
      expect(mid.other!.ai).toBe(false);
      expect(mid.other!.look).not.toBe(mid.client.look);
      expect(big.other!.ai).toBe(true);
      expect(big.people).toBeGreaterThan(mid.people);
    }
  });
});
