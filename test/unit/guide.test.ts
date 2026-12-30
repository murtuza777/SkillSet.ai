import { describe, expect, it } from 'vitest';

import { FIELDS, fieldOf, OWN_DOORS, suggest } from '@/game/fields';
import { SKINS } from '@/game/skins';
import { freePlace } from '@/ui/guide/free-place';
import { HELP, helpFor, ROUTES, stopAt } from '@/ui/guide/help-text';
import { learnedBefore, LESSONS, wordsOf } from '@/ui/guide/lessons';
import { LINES, type Lines } from '@/ui/guide/lines';

const all = (Object.values(LINES) as Lines[]).flatMap(({ say, hint, in: other = {} }) => [say, hint, ...Object.values(other).flatMap((words) => [words?.say, words?.hint])]).filter((line) => line !== undefined);
const texts = [...all.map(({ text }) => text), ...Object.values(HELP).flatMap((scenes) => Object.values(scenes).flatMap(({ goal, can, good }) => [goal, ...can, good]))];

describe('what the guide says', () => {
  it('is short enough to hear in one breath', () => {
    for (const { text } of all) expect(text.split(/\s+/).length, text).toBeLessThanOrEqual(9);
  });
  it('is plain: no long dashes, no words from the trade', () => {
    for (const text of texts) expect(text).not.toMatch(/[–—]|\b(debug|deploy|commit|endpoint|idempoten\w*|retry|timeout|click)\b/i);
  });
  it('never names the bug or a cause', () => {
    // The guide is the same for every hidden cause, so it can only give one away by a word of its own.
    for (const text of texts) expect(text).not.toMatch(/\b(wifi (is|was)|card company|closing time|time zone|two lists|phone bookings)\b/i);
  });
  it('only speaks about scenes that also have a help text', () => {
    for (const [flow, lessons] of Object.entries(LESSONS)) for (const { id, scene } of lessons) {
      expect(LINES[id]).toBeDefined();
      if (flow !== 'town') expect(helpFor(flow as 'job', scene), `${flow}/${scene}`).toBeDefined();
    }
  });
  it('uses each lesson once, and only waits for one that exists', () => {
    const ids = Object.values(LESSONS).flat().map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.toSorted()).toEqual(Object.keys(LINES).toSorted());
    for (const { needs } of Object.values(LESSONS).flat()) if (needs) expect(ids).toContain(needs);
  });
  it('says "report" and not "app" in the field of numbers', () => {
    for (const { say, hint } of LESSONS.job.map(({ id }) => wordsOf(id, 'business'))) expect(`${say.text} ${hint?.text ?? ''}`).not.toMatch(/\bapp\b/i);
    for (const { scenes } of ROUTES.job!) for (const scene of scenes) { const { goal, can, good } = helpFor('job', scene, 'business')!; expect([goal, ...can, good].join(' ')).not.toMatch(/\bapp\b/i); }
    expect(wordsOf('hunt', 'business').key).not.toBe(wordsOf('hunt', 'code').key);
  });
});

describe('where am I', () => {
  it('has a stop and a help text for every scene', () => {
    for (const [flow, scenes] of [['job', ['meet', 'plan', 'brief', 'desk', 'direct', 'dark', 'code', 'light', 'decide', 'tell', 'later']], ['page', ['meet', 'goal', 'choose', 'notes', 'why', 'later']], ['ad', ['meet', 'brief', 'choose', 'check', 'decide', 'friday']]] as const) {
      for (const scene of scenes) { expect(helpFor(flow, scene), `${flow}/${scene}`).toBeDefined(); expect(ROUTES[flow]!.some((stop) => stop.scenes.includes(scene)), `${flow}/${scene}`).toBe(true); }
    }
  });
  it('never goes back on the way through a job', () => {
    const at = ['meet', 'plan', 'brief', 'desk', 'dark', 'light', 'decide', 'tell', 'later'].map((scene) => stopAt('job', scene)!.at);
    expect(at).toEqual(at.toSorted((a, b) => a - b));
  });
});

describe('people who played before', () => {
  it('hear nothing about what they have done', () => {
    const known = learnedBefore({ best: { rosa: { stars: 9 }, post: { stars: 9 } } });
    for (const { id } of [...LESSONS.town, ...LESSONS.job, ...LESSONS.page]) expect(known).toContain(id);
    expect(known).not.toContain('adAsk');
  });
  it('in the middle of their first job they only hear about what comes', () => {
    const known = learnedBefore({ best: {}, job: { play: { scene: 'desk' } } });
    expect(known).toContain('brief');
    expect(known).not.toContain('test');
    expect(known).not.toContain('decide');
  });
  it('start from nothing when they are new', () => { expect(learnedBefore({})).toEqual([]); });
});

describe('which job to take', () => {
  const doors = ['rosa', 'theo', 'mina', 'june', 'walt', 'post', 'workshop'];
  it('starts with the easiest one', () => { expect(suggest(doors, [], [])).toEqual({ job: 'theo', why: 'The easiest one. Start here.' }); });
  it('goes on with what is half done', () => { expect(suggest(doors, ['rosa'], ['theo'])?.job).toBe('theo'); });
  it('then offers a kind of work that was not tried', () => {
    expect(suggest(doors, ['rosa'], [])).toEqual({ job: 'walt', why: 'You have not tried marketing yet.' });
    expect(suggest(doors, ['rosa', 'june', 'walt', 'post'], [])?.job).toBe('theo');
    expect(suggest(['rosa', 'theo', 'post'], ['rosa'], [])?.job).toBe('post');
  });
  it('has nothing left when everybody was helped', () => { expect(suggest(doors, ['rosa', 'theo', 'mina', 'june', 'walt', 'post'], [])).toBeNull(); });
  it('knows a field for every door', () => {
    for (const { id } of SKINS) expect(FIELDS.some(({ jobs }) => jobs.includes(id)), id).toBe(true);
    for (const id of Object.keys(OWN_DOORS)) expect(fieldOf(id).jobs).toContain(id);
  });
});

describe('a place for the sentence', () => {
  const screen = { w: 390, h: 664 }, size = { w: 260, h: 60 };
  it('stays on the screen and off the things you press', () => {
    const list = { x: 16, y: 300, w: 358, h: 260 };
    const { x, y } = freePlace(size, list, [{ ...list, weight: 5 }], screen);
    expect(x).toBeGreaterThanOrEqual(0);
    expect(x + size.w).toBeLessThanOrEqual(screen.w);
    expect(y + size.h <= list.y || y >= list.y + list.h).toBe(true);
  });
  it('does not jump about for a small gain', () => {
    const list = { x: 16, y: 300, w: 358, h: 260 };
    const first = freePlace(size, list, [{ ...list, weight: 5 }], screen);
    expect(freePlace(size, { ...list, y: 306 }, [{ ...list, y: 306, weight: 5 }], screen, first)).toEqual(first);
  });
});
