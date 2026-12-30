import { describe, expect, it } from 'vitest';

import { CAUSE } from '@/game/case';
import { FORECAST } from '@/game/cases/forecast';
import { practiceQuill } from '@/game/crew';
import { buildMission, withFix } from '@/game/mission';
import { activeChecks, cameBack, newPlay, next, works, type Move, type Play } from '@/game/play';
import { complaints, hitInAll, howReleased, reach, releaseNews } from '@/game/rollout';
import { oneMonthLater, readSkills } from '@/game/score';

import { runInNode } from '../node-box';

const mission = buildMission(FORECAST, CAUSE);
const run = (files: Record<string, string>) => runInNode({ files: withFix(mission.files, files), harness: mission.harness, mode: 'checks', checks: mission.checks });
const fix = (kind: 'right' | 'tempting') => mission.fixes.findIndex((one) => one.kind === kind);

/** Up to the moment where somebody asks: who gets it first? */
const shipped = async (kind: 'right' | 'tempting') => {
  let play: Play = newPlay(mission, 'none', 7, 'test');
  const go = (...moves: Move[]) => { for (const move of moves) play = next(mission, play, move); };
  const send = async (what: 'right' | 'tempting') => {
    const brief = { text: '', clues: [], files: [], fix: fix(what) };
    const build = practiceQuill(mission, brief);
    const all = await run(build.files);
    go({ type: 'built', brief, build, results: Object.fromEntries(activeChecks(mission, play).map(({ id }) => [id, all[id]])) });
    go({ type: 'go', scene: 'dark' }, { type: 'dark', ok: true, tries: 1 }, { type: 'shipped', results: all });
  };
  go({ type: 'go', scene: 'plan' }, { type: 'go', scene: 'brief' });
  await send(kind);
  return { go, send, get play() { return play; } };
};
const end: Move[] = [{ type: 'released' }, { type: 'decide', id: 'c0', why: '' }, { type: 'tell', cards: ['cause', 'fix', 'people'], text: '', reply: '' }];
const decide = (play: Play) => readSkills(mission, play).find(({ id }) => id === 'decide')!.notes[1];

describe('letting it out', () => {
  it('goes from a few people to everybody, and never backwards', async () => {
    const robot = await shipped('right');
    expect(robot.play.scene).toBe('rollout');
    robot.go({ type: 'released' }, { type: 'pull-back' });
    expect(robot.play.scene).toBe('rollout');
    robot.go({ type: 'release', part: 10 }, { type: 'release', part: 1 }, { type: 'release', part: 10 });
    expect(robot.play.rollout).toEqual([{ part: 10, hit: 0 }]);
    robot.go({ type: 'released' });
    expect(robot.play.scene).toBe('rollout');
    robot.go({ type: 'release', part: 100 }, { type: 'released' });
    expect(robot.play.scene).toBe('decide');
  });

  it('counts the complaints from the checks that fail', async () => {
    const { play } = await shipped('tempting');
    expect(reach(mission, 1)).toBe(4000);
    const few = complaints(mission, play.final!, 1);
    expect(few.map(({ id }) => id).sort()).toEqual(mission.checks.filter(({ id }) => !play.final![id].ok).map(({ id }) => id).sort());
    expect(few.length).toBeGreaterThan(0);
    for (const { id, people } of few) expect(people).toBe(40 * mission.checks.find((check) => check.id === id)!.share!);
    expect(complaints(mission, play.final!, 100).map(({ people }) => people)).toEqual(few.map(({ people }) => people * 100));
  });

  it('says nothing when the version holds', async () => {
    const { play } = await shipped('right');
    expect(complaints(mission, play.final!, 100)).toEqual([]);
  });

  it('puts what people reported on the list of Ledger, and the next version is let out from the start', async () => {
    const robot = await shipped('tempting');
    robot.go({ type: 'release', part: 1 });
    const { hit } = robot.play.rollout![0];
    robot.go({ type: 'pull-back', hit: hit + 999 });
    expect(robot.play.scene).toBe('desk');
    expect(robot.play.final).toBeNull();
    expect(robot.play.rollout).toEqual([{ part: 1, hit, back: true, told: robot.play.checks.map(({ id }) => id), round: 0 }]);
    const { results } = robot.play.rounds.at(-1)!;
    expect(robot.play.checks.length).toBeGreaterThan(0);
    for (const { id } of robot.play.checks) expect(results[id].ok).toBe(false);
    expect(cameBack(robot.play)).toBe(true);
    robot.go({ type: 'go', scene: 'direct' });
    await robot.send('right');
    expect(cameBack(robot.play)).toBe(false);
    expect(works(robot.play.final)).toBe(true);
    robot.go({ type: 'release', part: 1 }, { type: 'release', part: 100 }, ...end);
    expect(robot.play.scene).toBe('later');
    expect(hitInAll(robot.play)).toBe(hit);
    expect(decide(robot.play)).toEqual({ ok: true, text: 'You pulled it back before everybody had it' });
    // Other people found the hole. That is not the same as finding it.
    expect(readSkills(mission, robot.play).find(({ id }) => id === 'check')!.notes[1]).toEqual({ ok: false, text: 'People found the hole, not you' });
    const { good, events } = oneMonthLater(mission, robot.play);
    expect(good).toBe(true);
    expect(events[0].text).toContain('4,000 people');
  });

  it('saves people when somebody is quick', async () => {
    const robot = await shipped('tempting');
    robot.go({ type: 'release', part: 10 }, { type: 'pull-back', hit: 12 });
    expect(hitInAll(robot.play)).toBe(12);
  });

  it('is honest about everybody at once', async () => {
    const [good, bad] = [await shipped('right'), await shipped('tempting')];
    for (const robot of [good, bad]) robot.go({ type: 'release', part: 100 }, ...end);
    expect(decide(good.play)).toEqual({ ok: false, text: 'You gave it to everybody at once' });
    expect(decide(bad.play)).toEqual({ ok: false, text: 'People complained, and you gave it to everybody' });
    expect(releaseNews(mission, good.play)[0].good).toBe(true);
    const later = oneMonthLater(mission, bad.play);
    expect(later.good).toBe(false);
    expect(later.events[0]).toEqual({ good: false, text: expect.stringMatching(/^400,000 people .* [\d,]+ of them\.$/) as string });
  });

  it('knows nothing about a release where there was none', () => {
    expect(howReleased({})).toBeNull();
    expect(releaseNews(mission, {})).toEqual([]);
  });
});
