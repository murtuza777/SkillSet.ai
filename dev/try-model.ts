/**
 * Compare AI models before you pay for one: npm run try-model
 *
 * Without a key it only works out the cost of a play from our real prompts.
 * With AI_PROVIDER, AI_MODEL, AI_API_KEY (and AI_BASE_URL) set, the model plays Quill
 * in all nine puzzles, and our own checks decide if its code works.
 */
import { buildMission, FAMILIES, withFix } from '../game/mission';
import { prove } from '../game/prove';
import { toSkin } from '../game/skin-rules';
import { SKINS } from '../game/skins';
import { complete, promptLength, type Job } from '../server/ai';
import type { Env } from '../server/env';
import { build, listen, makeMission, talk, understandCheck } from '../server/jobs';
import { runInNode } from '../test/node-box';

const { AI_PROVIDER = '', AI_MODEL = '', AI_API_KEY, AI_BASE_URL, AI_OPTIONS, AI_PRICE_IN = '0.15', AI_PRICE_OUT = '0.50' } = process.env;
const env = { AI_PROVIDER, AI_MODEL, AI_API_KEY, AI_BASE_URL, AI_OPTIONS, AI_PRICE_IN, AI_PRICE_OUT } as Env;
const dollars = (tokensIn: number, tokensOut: number) => (tokensIn * Number(AI_PRICE_IN) + tokensOut * Number(AI_PRICE_OUT)) / 1e6;
const show = (value: number) => `$${value.toFixed(5)}`;
const tokens = (job: Job<unknown>) => Math.round(promptLength(job) / 3.6);

const missions = SKINS.flatMap((skin) => Object.keys(FAMILIES[skin.family].causes).map((cause) => buildMission(skin, cause)));
type Mission = (typeof missions)[number];
const goodBrief = (mission: Mission) => ({
  text: 'Find out why this happens, then fix it with the smallest change.',
  clues: mission.clues.slice(1).map(({ id }) => id),
  files: mission.files.map(({ name }) => name),
});

const guessCost = () => {
  const [mission] = missions;
  /** What a player who writes everything in their own words asks in one play, and the length of a normal answer. */
  const play: { name: string; job: Job<unknown>; out: number; times: number }[] = [
    { name: 'Talk to the client', job: talk(mission, mission.opening.map((text) => ({ by: 'client', text })), 'Does it happen more when it is busy?'), out: 45, times: 2 },
    { name: 'Quill writes code', job: build(mission, goodBrief(mission), {}), out: 420, times: 2 },
    { name: 'Understand a check', job: understandCheck(mission, 'the wifi goes away while it waits'), out: 12, times: 1 },
    { name: 'Client reads your message', job: listen(mission, 'Hi Rosa, the wifi dropped, so the app asked twice and people paid twice. We fixed it.'), out: 55, times: 1 },
  ];
  let total = 0;
  console.log(`At $${AI_PRICE_IN} in and $${AI_PRICE_OUT} out for a million tokens, estimated from our prompts:`);
  for (const { name, job, out, times } of play) {
    const cost = dollars(tokens(job), out) * times;
    total += cost;
    console.log(`  ${name.padEnd(26)} ${times} x ${tokens(job)} tokens in, ${out} out  ${show(cost)}`);
  }
  const make = dollars(tokens(makeMission('a hospital booking app')), 300);
  console.log(`  One play, everything in the player's own words: ${show(total)}. Plays for one dollar: ${Math.floor(1 / total)}`);
  console.log(`  One new AI-made job: ${show(make)}. Jobs for one dollar: ${Math.floor(1 / make)}`);
};

interface Row {
  name: string;
  result: string;
}

const letItPlay = async () => {
  let spent = 0;
  let slowest = 0;
  const timed = async <T>(job: Job<T>) => {
    const from = Date.now();
    const answer = await complete(env, job);
    slowest = Math.max(slowest, Date.now() - from);
    spent += dollars(answer.tokensIn, answer.tokensOut);
    return answer.read();
  };
  const fix = async (mission: Mission) => {
    const made = await timed(build(mission, goodBrief(mission), {}));
    const files = withFix(mission.files, Object.fromEntries(made.files.map(({ name, code }) => [name, code])));
    const results = await runInNode({ files, harness: mission.harness, mode: 'checks', checks: mission.checks });
    const passed = mission.checks.filter(({ id }) => results[id]?.ok).length;
    return `${passed === mission.checks.length ? 'FIXED' : 'hole '} ${passed}/${mission.checks.length}  "${made.say}"`;
  };
  const invent = async (wish: string) => {
    const { ok, ...words } = await timed(makeMission(wish));
    const skin = toSkin('test', words);
    const causes = Object.keys(FAMILIES[skin.family].causes);
    const problems = (await Promise.all(causes.map((cause) => prove(buildMission(skin, cause), runInNode)))).flat();
    return `${ok && !problems.length ? 'PROVEN' : 'BROKEN'} ${skin.title}. ${skin.worry} ${problems.slice(0, 2).join(' ')}`;
  };
  const jobs = [
    ...missions.map((mission) => ({ name: `${mission.skin.place}, ${mission.cause}`, work: () => fix(mission) })),
    ...['a hospital booking app', 'a football club', 'a piano teacher'].map((wish) => ({ name: `New job: ${wish}`, work: () => invent(wish) })),
  ];

  console.log(`\n${AI_MODEL}, with a good brief:`);
  const rows: Row[] = [];
  // Three at a time, because free plans allow few questions at once.
  const worker = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { name, work } = job;
      rows.push({ name, result: await work().catch((error) => `NO ANSWER: ${String(error).slice(0, 120)}`) });
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  for (const { name, result } of rows.sort((a, b) => a.name.localeCompare(b.name))) console.log(`  ${name.padEnd(36)} ${result}`);
  const count = (word: string) => rows.filter(({ result }) => result.startsWith(word)).length;
  console.log(`\nFixed ${count('FIXED')} of ${missions.length}. New jobs that work: ${count('PROVEN')} of 3. Slowest answer: ${(slowest / 1000).toFixed(1)} s. This test cost ${show(spent)}.`);
};

guessCost();
if (AI_PROVIDER && AI_MODEL) void letItPlay();
else console.log('\nSet AI_PROVIDER, AI_MODEL and AI_API_KEY to let a model play.');
