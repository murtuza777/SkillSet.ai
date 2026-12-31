import { statSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { FIELDS, fieldOf, OWN_DOORS } from '@/game/fields';
import { SKILLS } from '@/game/skills';
import { SKINS } from '@/game/skins';
import film from '@/ui/guide/chapters.json';
import { HELP, helpFor, ROUTES, stopAt, TRAINS, type HelpFlow } from '@/ui/guide/help-text';
import { healed, type Job } from '@/ui/store';

/** Every screen of the game with a "Guide" button. */
const SCENES: Record<HelpFlow, string[]> = {
  town: ['town', 'offer'],
  job: ['meet', 'plan', 'brief', 'desk', 'direct', 'dark', 'code', 'light', 'rollout', 'decide', 'tell', 'later'],
  page: ['meet', 'goal', 'choose', 'notes', 'why', 'later'],
  ad: ['meet', 'brief', 'choose', 'check', 'decide', 'board', 'friday'],
};
const texts = Object.values(HELP).flatMap((scenes) => Object.values(scenes).flatMap(({ goal, can, good }) => [goal, ...can, good]));

describe('what the guide says', () => {
  it('is plain: no long dashes, no words from the trade', () => {
    for (const text of texts) expect(text).not.toMatch(/[–—]|\b(debug|deploy|commit|endpoint|idempoten\w*|retry|timeout|click)\b/i);
  });
  it('never names the bug or a cause', () => {
    // The guide is the same for every hidden cause, so it can only give one away by a word of its own.
    for (const text of texts) expect(text).not.toMatch(/\b(wifi (is|was)|card company|closing time|time zone|two lists|phone bookings)\b/i);
  });
  it('fits to any kind of work, not only to apps', () => {
    for (const { goal, can, good } of Object.values(HELP.job)) expect([goal, ...can, good].join(' ')).not.toMatch(/\b(apps?|reports?)\b/i);
  });
  it('has something to say on every screen', () => {
    for (const [flow, scenes] of Object.entries(SCENES)) for (const scene of scenes) expect(helpFor(flow as HelpFlow, scene), `${flow}/${scene}`).toBeDefined();
  });
});

describe('the film', () => {
  const { long, chapters } = film;
  it('has its parts in order, and all of them are inside the film', () => {
    const times = chapters.map(({ at }) => at);
    expect(times[0]).toBe(0);
    expect(times).toEqual(times.toSorted((a, b) => a - b));
    expect(times.at(-1)!).toBeLessThan(long);
  });
  it('knows a part for every step of every kind of job', () => {
    for (const flow of ['job', 'page', 'ad'] as const) for (const { name, scenes } of ROUTES[flow]!) for (const scene of scenes) expect(chapters.filter((one) => (one.scenes as string[]).includes(`${flow}/${scene}`)), `${flow}, ${name}: ${scene}`).toHaveLength(1);
  });
  it('only names screens that exist', () => {
    for (const { scenes } of chapters) for (const one of scenes as string[]) { const [flow, scene] = one.split('/'); expect(SCENES[flow as HelpFlow], one).toContain(scene); }
  });
  it('tells the server how big it is, so that it can be sent in parts', () => {
    for (const file of ['guide.mp4', 'guide-tall.mp4'] as const) expect(film.bytes[file], file).toBe(statSync(`public/guide/${file}`).size);
  });
  it('lies next to the game, wide and upright, small enough to be served', () => {
    for (const file of ['guide.mp4', 'guide-tall.mp4', 'guide.webp', 'guide-tall.webp', 'guide.vtt']) {
      const { size } = statSync(`public/guide/${file}`);
      expect(size, file).toBeGreaterThan(200);
      expect(size, file).toBeLessThan(24 * 1024 * 1024);
    }
  });
});

describe('where am I', () => {
  it('has a stop for every scene', () => {
    for (const flow of ['job', 'page', 'ad'] as const) {
      for (const scene of SCENES[flow]) expect(ROUTES[flow]!.some((stop) => stop.scenes.includes(scene)), `${flow}/${scene}`).toBe(true);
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

describe('the skill at the top', () => {
  it('is named at every step before the end', () => {
    for (const flow of ['job', 'page', 'ad'] as const) for (const { end, scenes } of ROUTES[flow]!) if (!end) for (const scene of scenes) expect(TRAINS[flow]![scene], `${flow}/${scene}`).toBeDefined();
  });
  it('covers every skill that the report scores', () => {
    for (const flow of ['job', 'ad'] as const) expect(new Set(Object.values(TRAINS[flow]!)), flow).toEqual(new Set(SKILLS.map(({ id }) => id)));
  });
});

describe('the doors in town', () => {
  it('knows a field for every door', () => {
    for (const { id } of SKINS) expect(FIELDS.some(({ jobs }) => jobs.includes(id)), id).toBe(true);
    for (const id of Object.keys(OWN_DOORS)) expect(fieldOf(id).jobs).toContain(id);
  });
});

describe('a game that was saved by another version', () => {
  const job = { skin: { id: 'rosa' }, cause: 'lost-answer', play: { scene: 'meet' }, started: 1 } as unknown as Job;
  it('forgets calls from doors that are gone, and keeps the job', () => {
    const calls = [{ id: 'a', stop: 'castle' }, { id: 'b', stop: 'rosa', skin: {} }, { id: 'c', stop: 'theo', skin: null }, { id: 'd', stop: 'walt', skin: null }] as never;
    const back = healed({ calls, job: { ...job, stop: 'castle' as never }, parked: { rosa: job, theo: null as never } });
    expect(back.calls?.map(({ id }) => id)).toEqual(['b', 'd']);
    expect(back.job).toMatchObject({ cause: 'lost-answer', stop: undefined });
    expect(Object.keys(back.parked ?? {})).toEqual(['rosa']);
  });
  it('lets Quill do a repair again that does not fit the files of today', () => {
    const old = { ...job, play: { ...job.play, scene: 'dark', clues: ['log'], rounds: [{ results: {} }] } } as never as Job;
    expect(healed({ job: old }).job?.play).toMatchObject({ scene: 'brief', rounds: [], clues: ['log'], dark: null });
    const today = { ...job, play: { ...job.play, scene: 'dark', rounds: [{ results: {}, before: {} }] } } as never as Job;
    expect(healed({ job: today }).job?.play).toMatchObject({ scene: 'dark', rounds: [{ results: {} }] });
  });
  it('survives nothing at all and half a job', () => {
    expect(healed({ voted: true } as never)).toMatchObject({ asked: { id: '', times: 0, vote: null } });
    expect(healed({})).toMatchObject({ calls: [], job: null, parked: {}, trust: { code: 0, marketing: 0, business: 0 } });
    expect(healed({ job: { cause: 'x' } as never, trust: { code: 4 } as never })).toMatchObject({ job: null, trust: { code: 4, marketing: 0, business: 0 } });
  });
});
