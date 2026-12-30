import { describe, expect, it } from 'vitest';

import { FIELDS, fieldOf, OWN_DOORS, suggest } from '@/game/fields';
import { SKINS } from '@/game/skins';
import { freePlace } from '@/ui/guide/free-place';
import { HELP, helpFor, ROUTES, stopAt } from '@/ui/guide/help-text';
import { leads, LESSONS, lessonsAt, type Flow } from '@/ui/guide/lessons';
import { LINES, type Words } from '@/ui/guide/lines';
import { GUIDE, guideFor, healed, type Job } from '@/ui/store';

const all = (Object.values(LINES) as Words[]).flatMap(({ say, hint }) => [say, hint]).filter((line) => line !== undefined);
/** Every screen of the game where the guide can stand. */
const SCENES: Record<Flow, string[]> = {
  open: ['title', 'how', 'buy', 'rain', 'again', 'alarm', 'career', 'level', 'ring'],
  town: ['calls', 'offer', 'free', 'first-touch', 'first-keys'],
  job: ['meet', 'plan', 'brief', 'desk', 'direct', 'dark', 'code', 'light', 'rollout', 'decide', 'tell', 'later'],
  page: ['meet', 'goal', 'choose', 'notes', 'why', 'later'],
  ad: ['meet', 'brief', 'choose', 'check', 'decide', 'friday'],
};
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
  it('fits to any kind of work, not only to apps', () => {
    for (const { text } of all) expect(text).not.toMatch(/\b(apps?|reports?|files?)\b/i);
    for (const { goal, can, good } of Object.values(HELP.job)) expect([goal, ...can, good].join(' ')).not.toMatch(/\b(apps?|reports?)\b/i);
  });
  it('has something to say on every screen, in every size of company', () => {
    for (const [flow, scenes] of Object.entries(SCENES)) for (const scene of scenes) for (const size of ['shop', 'mid', 'big'] as const) {
      const own = lessonsAt(flow as Flow, scene, size).filter((one) => one.scene === scene);
      // Whatever waits for something else can not be the first word.
      expect(own.some(({ needs, when }) => !needs && !when), `${flow}/${scene}/${size}`).toBe(true);
    }
  });
  it('only speaks about scenes that also have a help text', () => {
    for (const flow of ['job', 'page', 'ad'] as const) for (const { scene } of LESSONS[flow]) expect(helpFor(flow, scene), `${flow}/${scene}`).toBeDefined();
  });
  it('uses every line, and only waits for steps of the same screen', () => {
    const used = new Set(Object.entries(SCENES).flatMap(([flow, scenes]) => scenes.flatMap((scene) => (['shop', 'mid', 'big'] as const).flatMap((size) => lessonsAt(flow as Flow, scene, size).map(({ id }) => id)))));
    expect([...used].toSorted()).toEqual(Object.keys(LINES).toSorted());
    for (const lessons of Object.values(LESSONS)) for (const { id, scene, needs = [] } of lessons) for (const one of needs) expect(lessons.some((other) => other.id === one && other.scene === scene), `${id} needs ${one}`).toBe(true);
  });
});

describe('how long the guide leads', () => {
  it('leads through three jobs to their last screen, and then only helps', () => {
    expect(leads([])).toBe(true);
    expect(leads(['a', 'b'])).toBe(true);
    // The third job is just over: its last screen still belongs to it.
    expect(leads(['a', 'b', 'c'], 'c')).toBe(true);
    expect(leads(['a', 'b', 'c'], 'd')).toBe(false);
    expect(leads(['a', 'b', 'c'])).toBe(false);
  });
  it('comes back once for everybody who played before', () => {
    const back = { taught: [], tips: true, guide: { version: GUIDE, done: [] } };
    expect(guideFor({})).toEqual(back);
    expect(guideFor({ best: { rosa: { stars: 9, good: true } }, taught: ['ask'], tips: false })).toEqual(back);
    expect(guideFor({ tips: false, guide: { version: GUIDE - 1, done: ['a'] } })).toEqual(back);
  });
  it('stays switched off for whoever switched this one off', () => {
    expect(guideFor({ tips: false, guide: { version: GUIDE, done: ['a'] } })).toEqual({});
  });
});

describe('where am I', () => {
  it('has a stop and a help text for every scene', () => {
    for (const flow of ['job', 'page', 'ad'] as const) {
      for (const scene of SCENES[flow]) { expect(helpFor(flow, scene), `${flow}/${scene}`).toBeDefined(); expect(ROUTES[flow]!.some((stop) => stop.scenes.includes(scene)), `${flow}/${scene}`).toBe(true); }
    }
  });
  it('never goes back on the way through a job', () => {
    for (const size of ['shop', 'big'] as const) {
      const at = ['meet', 'plan', 'brief', 'desk', 'dark', 'light', ...(size === 'big' ? ['rollout'] : []), 'decide', 'tell', 'later'].map((scene) => stopAt('job', scene, size)!.at);
      expect(at).toEqual(at.toSorted((a, b) => a - b));
    }
  });
  it('has one step more in the biggest companies', () => {
    expect(stopAt('job', 'plan')).toMatchObject({ at: 1, steps: 7 });
    expect(stopAt('job', 'decide')).toMatchObject({ at: 5, steps: 7 });
    expect(stopAt('job', 'rollout', 'big')).toMatchObject({ at: 5, steps: 8 });
    expect(stopAt('job', 'tell', 'big')).toMatchObject({ at: 7, steps: 8 });
  });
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

describe('a game that was saved by another version', () => {
  const job = { skin: { id: 'rosa' }, cause: 'lost-answer', play: { scene: 'meet' }, started: 1 } as unknown as Job;
  it('forgets calls from doors that are gone, and keeps the job', () => {
    const calls = [{ id: 'a', stop: 'castle' }, { id: 'b', stop: 'rosa' }] as never;
    const back = healed({ calls, job: { ...job, stop: 'castle' as never }, parked: { rosa: job, theo: null as never } });
    expect(back.calls?.map(({ id }) => id)).toEqual(['b']);
    expect(back.job).toMatchObject({ cause: 'lost-answer', stop: undefined });
    expect(Object.keys(back.parked ?? {})).toEqual(['rosa']);
  });
  it('survives nothing at all and half a job', () => {
    expect(healed({})).toMatchObject({ calls: [], job: null, parked: {}, trust: { code: 0, marketing: 0, business: 0 } });
    expect(healed({ job: { cause: 'x' } as never, trust: { code: 4 } as never })).toMatchObject({ job: null, trust: { code: 4, marketing: 0, business: 0 } });
  });
});
