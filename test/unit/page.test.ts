import { describe, expect, it } from 'vitest';

import { contrast, drafts, GOALS, matchNote, measure, MOODS, NOTES, pageRules, pickReader, READERS, usefulNotes, type PageSpec } from '@/game/page';

const every: PageSpec[] = (['ferry', 'market', 'school'] as const).flatMap((lead) =>
  (['big', 'small', 'none'] as const).flatMap((picture) => (['small', 'normal', 'large'] as const).flatMap((text) => ([1, 3, 6] as const).flatMap((stories) =>
    (['top', 'below', 'menu'] as const).flatMap((times) => (['loud', 'calm', 'classic'] as const).map((mood) => ({ lead, picture, text, stories, times, mood, headline: 'A headline' })))))));

describe('the front page', () => {
  it('gives three different, valid pages for every goal', () => {
    for (const { id } of GOALS) {
      const pages = drafts(id, 5);
      expect(new Set(pages.map(({ page }) => JSON.stringify(page))).size).toBe(3);
      pages.forEach(({ page }) => pageRules.parse(page));
    }
  });

  it('every note changes something, and two notes can always reach a good page for each reader', () => {
    for (const page of every) for (const note of usefulNotes(page)) expect({ ...page, ...note.change(page) }).not.toEqual(page);
    for (const reader of Object.values(READERS)) {
      const reachable = GOALS.some(({ id }) => drafts(id, 3).some(({ page }) => {
        const afterOne = [page, ...usefulNotes(page).map((note) => ({ ...page, ...note.change(page) }))];
        return afterOne.flatMap((p) => [p, ...usefulNotes(p).map((note) => ({ ...p, ...note.change(p) }))]).some((p) => reader.weigh(p).every(({ good }) => good));
      }));
      expect(reachable).toBe(true);
    }
  });

  it('no page is right for all readers, so the reader decides', () => {
    const bestFor = Object.values(READERS).map((reader) => every.filter((page) => reader.weigh(page).every(({ good }) => good)).length);
    bestFor.forEach((count) => expect(count).toBeLessThan(every.length / 2));
    const fresh = GOALS.find(({ id }) => id === 'fresh')!.change;
    Object.values(READERS).forEach((reader) => expect(reader.weigh({ ...fresh, headline: 'x' }).some(({ good }) => !good)).toBe(true));
  });

  it('measures real contrast', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 0);
    Object.values(MOODS).forEach(({ paper, ink, accent, onAccent }) => { expect(contrast(paper, ink)).toBeGreaterThan(7); expect(contrast(accent, onAccent)).toBeGreaterThan(3); });
    expect(measure(every[0])).toHaveLength(5);
  });

  it('understands typed notes', () => {
    const page = drafts('fresh', 1).find(({ page: { text } }) => text === 'small')!.page;
    expect(matchNote(page, 'make the text bigger please')?.id).toBe('bigger');
    expect(matchNote(page, 'ferry times should be first')?.id).toBe('times');
    expect(matchNote(page, 'hmm')).toBeNull();
    expect(NOTES.length).toBe(8);
  });

  it('changes readers every time', () => {
    const seen: string[] = [];
    for (let i = 0; i < 3; i++) seen.push(pickReader(seen, 0.5));
    expect(new Set(seen).size).toBe(3);
  });
});
