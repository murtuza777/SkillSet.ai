import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import poolSaid from '@/dev/pool-said.json';
import { CASES } from '@/game/cases';
import { buildMission, FAMILIES } from '@/game/mission';
import { clientReply } from '@/game/play';
import { SKINS } from '@/game/skins';
import { LOOKS, type Skin } from '@/game/types';
import { beats } from '@/ui/kit/beats';
import recorded from '@/ui/sound/recorded.json';
import { answers, askWhatNow, breaths, keyOf, moodOf, REACTIONS, soonIn } from '@/ui/sound/spoken';

const book = recorded as Record<string, string>;
const voices = new URL('../../public/voice/', import.meta.url);
const files = readdirSync(voices, { recursive: true, encoding: 'utf8' }).filter((name) => name.endsWith('.mp3'));

// A line is new or changed? `npm run voices` records it, see dev/make-voices.mjs.
describe('recorded voices', () => {
  it('has a file for every note in the book, and no file nobody plays', () => {
    const played = files.map((name) => name.split('/')[1].slice(0, 9)).sort();
    expect(played).toEqual(Object.entries(book).map(([key, note]) => `${key}${note.slice(0, 2)}`).sort());
    // The note ends with the length: nothing is empty, nothing is a speech.
    for (const note of Object.values(book)) expect(Number(note.slice(2)) / 100).toSatisfy((long: number) => long > 0.25 && long < 14);
  });

  it('gives everybody words for lines an AI makes up', () => {
    for (const [by, few] of Object.entries(REACTIONS)) for (const texts of Object.values(few)) {
      expect(new Set(texts).size).toBeGreaterThanOrEqual(3);
      for (const text of texts) expect(book[keyOf({ by, text })], `${by}: ${text}`).toBeDefined();
    }
  });

  it('gives every face a voice at the end of a job an AI made up', () => {
    const skin = SKINS[0];
    for (const look of LOOKS) {
      const mission = buildMission({ ...skin, client: { ...skin.client, look } }, 'lost-answer');
      const said = [askWhatNow(mission).at(-1)!, ...['blame', 'jargon', 'never'].flatMap((card) => answers(clientReply(mission, [card], true))), ...answers(clientReply(mission, ['cause', 'people', 'fix'], true)), 'So what broke?', 'Why that one?', 'What was it?', 'Wait. Let me read.', 'Hmm. Let me think...'];
      for (const text of said) expect(book[keyOf({ by: look, text })], `${look}: ${text}`).toBeDefined();
    }
  });

  it('gives every face a voice for our own answers in a job an AI made up', () => {
    // Words from the job itself have no recording. Everything around them has one, for every kind of problem.
    for (const look of LOOKS) for (const skin of SKINS.filter(({ family }) => family !== 'bad-count')) for (const cause of Object.keys(FAMILIES[skin.family].causes)) {
      const say = (one: Skin) => { const mission = buildMission(one, cause); return [...mission.opening.slice(2).flatMap((text) => breaths(text)), ...mission.questions.flatMap((question) => breaths(question.say)), ...askWhatNow(mission)]; };
      const other = new Set(say({ ...skin, thing: { one: 'xxx', many: 'xxxs' }, who: { one: 'yyy', many: 'yyys' }, item: 'zzz', spots: ['Q 1', 'Q 2'], spot: 'the qqq', button: 'Qqq' }));
      for (const text of say(skin).filter((one) => other.has(one))) expect(book[keyOf({ by: look, text })], `${look}: ${text}`).toBeDefined();
    }
  });

  it('gives the people in problems the AI made ahead of time their own words', () => {
    // The ones in the database: dev/pool-said.json holds what is said in them.
    expect(poolSaid.length).toBeGreaterThan(90);
    for (const { id, said } of poolSaid) for (const [by, texts] of said as [string, string[]][]) for (const text of texts) expect(book[keyOf({ by, text })], `${id}: ${by}: ${text}`).toBeDefined();
    // The ones that come with the game.
    for (const skin of CASES) { const mission = buildMission(skin, Object.keys(FAMILIES[skin.family].causes)[0]); for (const line of [...soonIn(mission, 'door'), ...mission.questions.flatMap(({ say }) => breaths(say).map((text) => ({ by: skin.client.look, text }))), ...askWhatNow(mission).map((text) => ({ by: skin.client.look, text }))]) expect(book[keyOf(line)], `${skin.id}: ${line.by}: ${line.text}`).toBeDefined(); }
  });

  it('keeps the first words of every job ready before they are said', () => {
    for (const skin of SKINS) for (const cause of Object.keys(FAMILIES[skin.family].causes)) {
      const mission = buildMission(skin, cause);
      for (const scene of ['door', 'meet', 'plan', 'brief', 'desk', 'direct', 'dark', 'decide', 'tell']) for (const line of soonIn(mission, scene)) expect(book[keyOf(line)], `${scene}: ${line.by}: ${line.text}`).toBeDefined();
    }
  });
});

describe('what is said', () => {
  it('breaks speeches into short breaths and loses no word', () => {
    const text = 'Some people paid twice for one burger. A man showed me his bank app today, in front of everyone. I wanted to disappear.';
    expect(breaths(text).join(' ')).toBe(text);
    expect(breaths(text).length).toBe(3);
    expect(breaths('It cost $0.01 per click. We spent 1.000 of it.')).toEqual(['It cost $0.01 per click. We spent 1.000 of it.']);
    expect(breaths('It cost me $0.01 for every single click that night. We spent 1.000 of it!')).toEqual(['It cost me $0.01 for every single click that night.', 'We spent 1.000 of it!']);
    expect(answers('Now I understand it. Thank you. Go to sleep!').join(' ')).toBe('Now I understand it. Thank you. Go to sleep!');
  });

  it('lets the client ask in their own words', () => {
    const lines = askWhatNow(buildMission(SKINS[0], 'lost-answer'));
    expect(lines.at(-1)).toBe('What do I do now?');
    expect(lines.join(' ')).not.toContain('What do you tell');
  });

  it('hears what kind of line it is', () => {
    expect(moodOf('Done. Every order now has a number.')).toBe('done');
    expect(moodOf('It is still not fixed?')).not.toBe('done');
    expect(moodOf('I am so sorry, people are angry.')).toBe('worried');
    expect(moodOf('Thank you, that is wonderful.')).toBe('happy');
    expect(moodOf('Wait, what?')).toBe('surprised');
    expect(moodOf('It happens in the evening, I think.')).toBe('thinking');
  });
});

describe('the pace of the words', () => {
  const text = 'I put up a sign: "Please tap once." It did not help.';
  it('runs a little ahead of the voice', () => {
    const times = beats(text, 4);
    expect(times).toHaveLength(text.split(' ').length);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(times.at(-1)).toBeLessThan(3000);
    expect(times.at(-1)).toBeGreaterThan(2000);
  });
  it('sets its own pace when nobody can be heard', () => expect(beats('One two three', null)).toEqual([88, 176, 264]));
});
