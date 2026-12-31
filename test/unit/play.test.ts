import { describe, expect, it } from 'vitest';

import { CAUSE } from '@/game/case';
import { CASES } from '@/game/cases';
import { practiceQuill, sameCode, type Brief } from '@/game/crew';
import { buildMission, FAMILIES, withFix } from '@/game/mission';
import { activeChecks, clientReply, matchCheck, matchQuestion, newPlay, next, POWER, works, type Move, type Part, type Play } from '@/game/play';
import { oneMonthLater, readSkills, stars } from '@/game/score';
import { SKINS } from '@/game/skins';
import type { Mission } from '@/game/types';

import { runInNode } from '../node-box';

const everyMission = [...SKINS.flatMap((skin) => Object.keys(FAMILIES[skin.family].causes).map((cause) => buildMission(skin, cause))), ...CASES.map((skin) => buildMission(skin, CAUSE))];
const run = (mission: Mission, files: Record<string, string>, checks = mission.checks) =>
  runInNode({ files: withFix(mission.files, files), harness: mission.harness, mode: 'checks', checks });

const player = (mission: Mission) => {
  let play: Play = newPlay(mission, 'none', 7, 'test');
  const go = (...moves: Move[]) => moves.forEach((move) => { play = next(mission, play, move); });
  const send = async (brief: Brief) => {
    const build = practiceQuill(mission, brief);
    go({ type: 'built', brief, build, results: await run(mission, build.files, activeChecks(mission, play)) });
  };
  /** The biggest companies let it out step by step. `parts` says who gets it first. */
  const ship = async (parts: Part[] = [1, 10, 100]) => {
    go({ type: 'go', scene: 'dark' }, { type: 'dark', ok: true, tries: 1 });
    go({ type: 'shipped', results: await run(mission, play.rounds.at(-1)!.build.files) });
    if (mission.size === 'big') go(...parts.map((part) => ({ type: 'release' as const, part })), { type: 'released' });
  };
  return { go, send, ship, get play() { return play; } };
};

describe.each(everyMission.map((m) => [`${m.id} / ${m.cause}`, m] as const))('robot players: %s', (_, mission) => {
  const key = mission.clues.find((clue) => clue.key)!;
  const right = mission.fixes.findIndex(({ kind }) => kind === 'right');

  it('the careful one gives Quill what it needs and gets full marks', async () => {
    const robot = player(mission);
    robot.go({ type: 'ask', id: mission.questions[0].id }, { type: 'ask', id: mission.questions[1].id }, { type: 'go', scene: 'plan' });
    robot.go({ type: 'scout', id: mission.scout.find(({ clue }) => clue === key.id)!.id }, { type: 'go', scene: 'brief' });
    await robot.send({ text: '', clues: [key.id], files: [mission.needs.file] });
    expect(robot.play.scene).toBe('desk');
    const extra = mission.checks.filter(({ id }) => !mission.given.includes(id)).slice(0, 3);
    robot.go(...extra.map((check) => ({ type: 'add-check' as const, check })));
    robot.go({ type: 'results', results: await run(mission, robot.play.rounds[0].build.files, extra) });
    await robot.ship();
    robot.go({ type: 'decide', id: mission.decision.choices[1].id, why: 'They deserve to know what happened' }, { type: 'tell', cards: ['cause', 'fix', 'people'], text: '', reply: 'ok' });
    expect(robot.play.scene).toBe('later');
    expect(readSkills(mission, robot.play).map(stars)).toEqual([3, 3, 3, 3, 3, 3]);
    expect(oneMonthLater(mission, robot.play).good).toBe(true);
  });

  it('the trusting one ships the first answer and hears about it a month later', async () => {
    const robot = player(mission);
    robot.go({ type: 'go', scene: 'plan' }, { type: 'go', scene: 'brief' });
    await robot.send({ text: '', clues: [mission.clues[0].id], files: suspect(mission) });
    const { build, results } = robot.play.rounds[0];
    expect(mission.fixes[build.fix!].kind).toBe('tempting');
    expect(works(results)).toBe(true);
    await robot.ship([100]);
    robot.go({ type: 'decide', id: mission.decision.choices[0].id, why: '' }, { type: 'tell', cards: ['fix', 'never', 'blame'], text: '', reply: '' });
    const later = oneMonthLater(mission, robot.play);
    expect(later.good).toBe(false);
    expect(later.events.length).toBeGreaterThan(2);
    expect(readSkills(mission, robot.play).filter(({ id }) => id !== 'alone').reduce((sum, skill) => sum + stars(skill), 0)).toBeLessThan(4);
  });

  it('the one who sends it back can still get it right', async () => {
    const robot = player(mission);
    robot.go({ type: 'go', scene: 'plan' }, { type: 'go', scene: 'brief' });
    await robot.send({ text: 'please fix it', clues: [], files: [] });
    robot.go({ type: 'broke', what: 'Paid twice', how: 'waiting' }, { type: 'go', scene: 'direct' });
    await robot.send({ text: '', clues: [], files: [], fix: right });
    await robot.ship();
    expect(works(robot.play.final)).toBe(true);
    expect(robot.play.power).toBe(POWER - 4);
  });

  it('typing the fix in plain words works without an AI', () => {
    for (const [i, fix] of mission.fixes.entries()) expect(practiceQuill(mission, { text: fix.label, clues: [], files: mission.files.map(({ name }) => name) }).fix).toBe(i);
  });
});

/** The part that everybody thinks is broken: the client sent it along, or the player guessed it. */
const suspect = (mission: Mission) => Object.keys(mission.fixes.find(({ kind }) => kind === 'tempting')!.files);

describe('the rules', () => {
  const mission = buildMission(SKINS[0], 'lost-answer');

  it('ignores moves that make no sense', () => {
    const robot = player(mission);
    const before = robot.play;
    robot.go({ type: 'shipped', results: {} }, { type: 'decide', id: 'open', why: '' }, { type: 'go', scene: 'later' }, { type: 'ask', id: 'nope' }, { type: 'scout', id: 'log' });
    expect(robot.play).toBe(before);
  });

  it('charges for work only once', () => {
    const robot = player(mission);
    robot.go({ type: 'go', scene: 'plan' }, { type: 'scout', id: 'log' }, { type: 'scout', id: 'log' });
    expect(robot.play.power).toBe(POWER - 1);
  });

  it('tells you when the right file was missing', () => {
    const { needs, files, idle } = practiceQuill(mission, { text: '', clues: ['log'], files: ['app.js'] });
    expect({ needs, files, idle }).toEqual({ needs: 'send.js', files: {}, idle: true });
  });
  it('knows when Quill changed nothing, also when it hands back the same file', () => {
    const mission = buildMission(SKINS[0], 'lost-answer');
    const { name, code } = mission.files[0], { files } = mission.fixes[0];
    expect(sameCode(mission, {}, {})).toBe(true);
    expect(sameCode(mission, {}, { [name]: `${code}\n` })).toBe(true);
    expect(sameCode(mission, files, files)).toBe(true);
    expect(sameCode(mission, {}, files)).toBe(false);
    expect(sameCode(mission, files, {})).toBe(false);
  });

  it('understands simple typed questions and checks', () => {
    const { play } = player(mission);
    expect(matchQuestion(mission, play, 'where were they sitting?')?.id).toBe('where');
    expect(matchQuestion(mission, play, 'has anything changed recently')?.id).toBe('new');
    expect(matchQuestion(mission, play, 'do you like jazz')).toBeNull();
    expect(matchCheck(mission, play, 'what if the wifi drops while waiting for an answer')?.id).toBe('waiting');
    expect(matchCheck(mission, play, 'slow card company')?.id).toBe('card');
    expect(matchCheck(mission, play, 'asdf qwer')).toBeNull();
  });

  it('gives every way of telling the client its own answer', () => {
    const replies = [['cause', 'fix', 'people'], ['cause', 'fix'], ['cause', 'people'], ['fix'], ['never', 'cause'], ['jargon'], ['blame']].map((cards) => clientReply(mission, cards, true));
    expect(new Set(replies).size).toBe(replies.length);
  });
});
