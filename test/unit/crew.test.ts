import { describe, expect, it } from 'vitest';

import { FIRST } from '@/game/cases/first';
import { honest, practiceQuill, sentAlong, STUCK, type Brief } from '@/game/crew';
import { buildMission, FAMILIES, withFix } from '@/game/mission';
import { activeChecks, foundBy, newPlay, next, POWER, stillWrong, summary, turned, works, type Move, type Play } from '@/game/play';
import { SKINS } from '@/game/skins';
import type { Mission } from '@/game/types';

import { runInNode } from '../node-box';

const everyMission = [...SKINS, FIRST].flatMap((skin) => Object.keys(FAMILIES[skin.family].causes).map((cause) => buildMission(skin, cause)));
const run = (mission: Mission, files: Record<string, string>, checks = mission.checks) => runInNode({ files: withFix(mission.files, files), harness: mission.harness, mode: 'checks', checks });

/** Plays the way the screens do it: Ledger tries both versions, and what still breaks goes back with the papers. */
const player = (mission: Mission) => {
  let play: Play = newPlay(mission, 'none', 7, 'test');
  const go = (...moves: Move[]) => moves.forEach((move) => { play = next(mission, play, move); });
  const files = () => play.rounds.at(-1)?.build.files ?? {};
  const send = async (brief: Partial<Brief>) => {
    const checks = activeChecks(mission, play), old = files();
    const papers = { text: '', clues: [], files: [], failed: stillWrong(mission, play), ...brief };
    const build = practiceQuill(mission, papers, play.rounds.map((round) => round.build));
    go({ type: 'built', brief: papers, build, results: await run(mission, build.files, checks), before: await run(mission, old, checks) });
    return build;
  };
  /** Makes the first thing go wrong that still can. */
  const breakIt = async () => {
    const now = await run(mission, files()), id = mission.checks.find((check) => !now[check.id].ok)!.id;
    go({ type: 'broke', what: 'It went wrong', how: id, found: { [id]: now[id] }, before: { [id]: (await run(mission, play.rounds.at(-2)?.build.files ?? {}))[id] } });
    return id;
  };
  const kind = () => mission.fixes[play.rounds.at(-1)!.build.fix!]?.kind;
  return { go, send, breakIt, kind, files, get play() { return play; } };
};

describe.each(everyMission.map((mission) => [`${mission.id} / ${mission.cause}`, mission] as const))('Quill without an AI: %s', (_, mission) => {
  const all = { clues: mission.clues.map(({ id }) => id), files: mission.files.map(({ name }) => name) };
  // The part that everybody thinks is broken: the client sent it along, or the player guessed it.
  const guess = { clues: [mission.clues[0].id], files: Object.keys(mission.fixes.find(({ kind }) => kind === 'tempting')!.files) };

  it('solves it at once when it gets every clue and every file', async () => {
    const robot = player(mission);
    robot.go({ type: 'go', scene: 'plan' }, { type: 'go', scene: 'brief' });
    await robot.send(all);
    expect(robot.kind()).toBe('right');
    expect(works(await run(mission, robot.files()))).toBe(true);
  });

  it('takes the quick way with a guess, and finds the reason when it comes back with proof', async () => {
    const robot = player(mission);
    robot.go({ type: 'go', scene: 'plan' }, { type: 'go', scene: 'brief' });
    await robot.send(guess);
    expect(robot.kind()).toBe('tempting');
    const id = await robot.breakIt();
    expect(activeChecks(mission, robot.play).map((check) => check.id)).toContain(id);
    robot.go({ type: 'go', scene: 'direct' });
    await robot.send(all);
    expect(robot.kind()).toBe('right');
    expect(turned(id, robot.play.rounds[1])).toBe('better');
    expect(works(await run(mission, robot.files()))).toBe(true);
  });

  it('says which file it needs instead of doing the same again', async () => {
    const robot = player(mission);
    robot.go({ type: 'go', scene: 'plan' }, { type: 'go', scene: 'brief' });
    const first = await robot.send({ ...guess, files: [] });
    await robot.breakIt();
    robot.go({ type: 'go', scene: 'direct' });
    const second = await robot.send({ clues: all.clues });
    expect(second).toMatchObject({ idle: true, needs: mission.needs.file, say: STUCK.file, files: first.files });
    expect(summary(mission, robot.play)).toMatch(/^Nothing changed\./);
    robot.go({ type: 'go', scene: 'direct' });
    await robot.send(all);
    expect(robot.kind()).toBe('right');
  });

  it('never brings the same quick answer twice', () => {
    const first = practiceQuill(mission, { text: '', ...guess });
    for (const text of ['', 'please fix it', mission.fixes[first.fix!].label]) expect(practiceQuill(mission, { text, ...guess }, [first])).toMatchObject({ idle: true, files: first.files });
  });
});

describe('what went wrong by hand', () => {
  const rosa = buildMission(SKINS[0], 'lost-answer'), shop = buildMission(FIRST, 'it');
  const fails = (...ids: string[]) => Object.fromEntries([...rosa.checks, ...shop.checks].map(({ id }) => [id, { ok: !ids.includes(id), why: '' }]));

  it('finds the check that says the same, and only when it really fails', () => {
    expect(Object.keys(foundBy(rosa, ['now', 'waiting'], fails('waiting', 'card')))).toEqual(['waiting']);
    expect(foundBy(rosa, ['now', 'sending'], fails('waiting'))).toEqual({});
    expect(Object.keys(foundBy(rosa, ['now', 'now'], fails('again')))).toEqual(['again']);
  });

  it('knows which situation of a case is on the phone', () => {
    // The third lever is the third thing to try.
    expect(Object.keys(foundBy(shop, ['s0', 's2', 'go'], fails('t0', 't2')))).toEqual(['t2']);
    // As it stood, and a number that the player made up.
    expect(Object.keys(foundBy(shop, ['go'], fails('plain')))).toEqual(['plain']);
    expect(foundBy(shop, ['s2', 'k-codes', 'go'], fails('t2'))).toEqual({});
  });

  it('is on the list for free, already before Quill starts', async () => {
    const robot = player(rosa);
    const found = { waiting: { ok: false, why: 'two' } };
    robot.go({ type: 'go', scene: 'plan' }, { type: 'broke', what: 'Paid twice', how: 'waiting', found }, { type: 'broke', what: 'Paid twice', how: 'waiting', found });
    expect(robot.play.checks).toMatchObject([{ id: 'waiting', byHand: true }]);
    // Breaking the client's old version is no proof against Quill's.
    expect(robot.play).toMatchObject({ power: POWER, broke: [] });
    robot.go({ type: 'go', scene: 'brief' });
    await robot.send({ clues: ['guess'], files: ['app.js'] });
    expect(robot.play.rounds[0]).toMatchObject({ results: { waiting: { ok: false } }, before: { waiting: { ok: false } } });
    robot.go({ type: 'add-check', check: rosa.checks.find(({ id }) => id === 'waiting')! });
    expect(robot.play.power).toBe(POWER - 2);
  });
});

describe('what Ledger says about it', () => {
  const mission = buildMission(SKINS[0], 'lost-answer');
  const at = (results: string, before?: string): Play => {
    const read = (marks: string) => Object.fromEntries(['once', 'taps', 'waiting', 'card'].map((id, i) => [id, { ok: marks[i] === '+' }]));
    const build = { files: {}, say: '', plain: '', fix: null, by: 'ai' as const };
    return { ...newPlay(mission, 'none', 1, 'x'), checks: mission.checks.filter(({ id }) => ['waiting', 'card'].includes(id)), rounds: [{ brief: { text: '', clues: [], files: [] }, build, results: read(results), before: before && read(before) || undefined }] };
  };

  it('compares with the version before', () => {
    expect(summary(mission, at('+++-', '++--'))).toBe('3 of 4 hold now. Before it was 2.');
    expect(summary(mission, at('++--', '++--'))).toBe('2 of 4 hold. It was the same before.');
    expect(summary(mission, at('+++-', '++-+'))).toBe('3 of 4 hold now. Before it was 3.');
    expect(summary(mission, at('+---'))).toBe('1 of 4 holds now.');
  });

  it('tells Quill at most four things, each of them short', () => {
    const play = at('----');
    const broke = ['a', 'b'].map((how) => ({ round: 0, what: how.repeat(200), how }));
    const list = stillWrong(mission, { ...play, broke });
    expect(list.map(({ id }) => id)).toEqual(['seen-0', 'seen-1', 'once', 'taps']);
    expect(Math.max(...list.map(({ why }) => why.length))).toBe(160);
    expect(stillWrong(mission, { ...play, rounds: [] })).toEqual([]);
  });

  it('puts what the player found by hand first', () => {
    const list = stillWrong(mission, { ...at('----'), broke: [{ round: 0, what: 'You paid for 2.', how: 'card', checks: ['card'] }] });
    expect(list[0]).toEqual({ id: 'card', why: 'You paid for 2.' });
  });
});

describe('an honest Quill', () => {
  it('keeps its own words when they say what it needs, and gets ours when it boasts', () => {
    expect(honest('I need the file that sends the order.', 'send.js', false)).toBe('I need the file that sends the order.');
    expect(honest('Fixed! It works now.', 'send.js', true)).toBe(STUCK.file);
    expect(honest('Fixed! No need to worry.', undefined, false)).toBe(STUCK.nothing);
    expect(honest('All good now!', undefined, true)).toBe(STUCK.unsure);
  });
});

describe('the first envelope', () => {
  const made = buildMission(FIRST, 'it');
  it('is empty in a job that the AI made up, because the file would always be the right one', () => {
    for (const mission of everyMission) expect(sentAlong(mission) === undefined).toBe(mission.family === 'case');
    expect(Object.keys(made.fixes.find(({ kind }) => kind === 'tempting')!.files)).toEqual([made.needs.file]);
  });

  it('gets no repair from a guess alone, and Quill says what is missing', () => {
    expect(practiceQuill(made, { text: '', clues: [made.clues[0].id], files: [] })).toMatchObject({ idle: true, files: {}, needs: made.needs.file, say: STUCK.file });
    expect(practiceQuill(made, { text: '', clues: [made.clues[0].id], files: [made.needs.file] }).idle).toBeUndefined();
    // Good words do not help either: nobody can change a file they never got.
    for (const { label } of made.fixes) expect(practiceQuill(made, { text: label, clues: [], files: [] })).toMatchObject({ idle: true, files: {}, needs: made.needs.file });
  });
});
