import { CASES as ALL } from '../game/cases';
import { practiceQuill, type Build } from '../game/crew';
import { buildMission, FAMILIES } from '../game/mission';
import { SKINS } from '../game/skins';
import type { Mission } from '../game/types';
import { draftOf, storyOf } from '../server/case-job';

/** Only the problems written by hand, so the same question always gets the same answer. */
const CASES = ALL.filter(({ id }) => !id.startsWith('c-'));

/**
 * Stands in for a real AI while building and testing: same door, no cost, no network.
 * It reads the prompts well enough to give sensible answers.
 */
interface Chat {
  messages: { role: string; content: string }[];
}

/** A "new" problem: one that we know holds, in another place and with other people. */
let calls = 0;
const invented = (user: string) => {
  const kind = /^Career: (\w+)/.exec(user)![1].toLowerCase().replace('programming', 'code'), size = /Size: A (small shop|company with|company the)/.exec(user)?.[1];
  const fits = CASES.filter(({ case: c }) => c!.field === kind && c!.size === (size === 'small shop' ? 'shop' : size === 'company with' ? 'mid' : 'big'));
  const list = fits.length ? fits : CASES.slice(0, 1);
  const letter = /starts with (\w)/.exec(user)?.[1] ?? 'W';
  const place = [...(/as a player described it: "(.+?)"/.exec(user)?.[1] ?? '')].slice(0, 20).join('') || `${letter}${['apple', 'ellow', 'indy', 'onder'][++calls % 4]} & Co ${calls}`;
  // The story has to fit the machine it is asked for.
  const skin = CASES.find(({ case: c }) => user.includes(c!.right.code)) ?? list[calls % list.length];
  return { draft: draftOf(skin), story: { ...storyOf(skin), company: place, ...(user.includes('There is no "otherSays"') ? {} : { otherSays: 'I am sure it is the weather.' }) } };
};

/** A real AI understands any problem. This one only knows the ones that came with the game. */
const known = [...SKINS, ...ALL].flatMap((skin) => Object.keys(FAMILIES[skin.family].causes).map((cause) => buildMission(skin, cause)));

const quill = (user: string) => {
  const line = (name: string) => new RegExp(`^${name}: (.*)$`, 'm').exec(user)?.[1] ?? '';
  const given = new Map(user.split(/^--- /m).slice(1).map((part) => { const at = part.indexOf('\n'); return [part.slice(0, at), part.slice(at + 1).trim()] as const; }));
  const holds = (files: Record<string, string>) => Object.entries(files).every(([name, code]) => !given.has(name) || given.get(name) === code.trim());
  const own = ({ files }: Mission) => Object.fromEntries(files.map(({ name, code }) => [name, code]));
  const clues = (mission: Mission) => mission.clues.filter(({ text }) => line('Clues from the boss').includes(text));
  // The text in the envelope is the client's own, or one of the wrong fixes from the round before.
  const versions = known.filter(({ skin }) => user.includes(skin.worry)).flatMap((mission) => [undefined, ...mission.fixes.keys()].map((fix) => ({ mission, fix })))
    .filter(({ mission, fix }) => holds({ ...own(mission), ...(fix === undefined ? {} : mission.fixes[fix].files) }) && (line('Clues from the boss') === 'none' || clues(mission).map(({ text }) => text).join(' ') === line('Clues from the boss')));
  const sent = user.includes('You tried before.');
  const found = versions.find(({ fix }) => sent === (fix !== undefined)) ?? versions[0];
  // No answer at all: then the practice crew does it, and that one knows every job.
  if (!found) return {};
  const { mission, fix } = found;
  const before: Build[] = fix === undefined ? [] : [{ files: mission.fixes[fix].files, say: '', plain: '', fix, by: 'ai' }];
  const failed = [...user.matchAll(/^- (.+)$/gm)].map(([, why]) => ({ id: 'seen', why }));
  const { say, plain, files, idle, needs } = practiceQuill(mission, { text: line('What the boss wants').replace('Stop this problem.', ''), clues: clues(mission).map(({ id }) => id), files: [...given.keys()], failed }, before);
  if (idle) return { say: needs ? `I need the file that does this: ${mission.files.find(({ name }) => name === needs)!.about}.` : 'It is fixed now, trust me.', plain: '', files: [] };
  // It puts back what it did last time, as the prompt asks.
  const back = Object.fromEntries(Object.keys(before[0]?.files ?? {}).filter((name) => given.has(name)).map((name) => [name, own(mission)[name]]));
  return { say: `${say} (AI)`, plain, files: Object.entries({ ...back, ...files }).map(([name, code]) => ({ name, code })) };
};

const answer = (system: string, user: string): unknown => {
  if (system.startsWith('You play') && system.includes('"fact"')) {
    const said = user.split('Caller:').pop()!.toLowerCase();
    const lines = [...system.matchAll(/^([a-z]+): (.+)$/gm)].map(([, id, say]) => ({ id, say }));
    const hit = lines.find(({ id }) => said.includes(id)) ?? null;
    return hit ? { say: hit.say, fact: hit.id } : { say: 'I do not know, sorry. I only see that it goes wrong.', fact: 'none' };
  }
  if (user.includes('Clues from the boss: ')) return quill(user);
  if (system.startsWith('Somebody describes a test')) return { check: /^([a-z-]+): /m.exec(system.split('\n').slice(2).join('\n'))?.[1] ?? 'none' };
  if (system.startsWith('You play')) return user.length > 40 ? { reply: 'Now I understand. Thank you, really.', clear: true } : { reply: 'Sorry, what was it exactly?', clear: false };
  if (system.startsWith('You build small machines')) return system.includes('it was tried') ? { rule: 'Now it holds.' } : invented(user).draft;
  if (system.startsWith('You write jobs')) return system.includes('somebody read it') ? { hook: 'Now it reads well' } : invented(user).story;
  if (system.startsWith("You read jobs")) return { problems: [] };
  if (system.startsWith('You are Quill, who builds the front page')) return { page: { ...(JSON.parse(/The page now: (.+)/.exec(user)![1]) as object), mood: 'calm', headline: 'Your ferry, first thing' }, say: 'I followed your note.' };
  if (system.startsWith('You are Quill, who writes ads. Walt')) return fakeAds(user);
  if (system.startsWith('You are Quill, who writes ads for')) return /true|only|told|facts|never|no /i.test(/The note: (.*)/.exec(user)![1]) ? { text: 'A quiet evening for you.', from: 'nice' } : { text: 'A magician opens the door.', from: 'extra', friday: 'People look for the magician. Walt can only make tea disappear.' };
  return {};
};

/** Three ads from the facts in the prompt. Two lines say "nice" but claim something, as real models do. */
const fakeAds = (user: string) => {
  const facts = [...user.matchAll(/^([a-z]+): (.+)$/gm)].map(([, from, text]) => ({ from, text: text.split('. ')[0].replace(/\.$/, '') }));
  const made = [
    [{ text: 'Every guest gets a rose', from: 'extra', friday: 'Everybody holds out a hand for a rose. Walt has one plant. It is plastic.' }, { text: 'Free popcorn, of course', from: 'nice' }],
    [{ text: 'The heating is brand new', from: 'extra', friday: 'People touch the new heating. It is as cold as a fish.' }],
    [{ text: 'Seen by 4000 people', from: 'nice' }],
  ];
  return { ads: made.map((extra, n) => ({ lines: [{ text: ['Wow! What a night!', 'Come in out of the rain', 'Film. Friday.'][n], from: 'nice' }, ...facts, ...extra, { text: ['Do not miss it!', 'Your chair is waiting.', 'See you there.'][n], from: 'nice' }] })) };
};

/** The form of an Azure answer. */
export const azureReply = (content: string, usage?: { prompt_tokens: number; completion_tokens: number }) => Response.json({ choices: [{ message: { content }, finish_reason: 'stop' }], usage });

/** Reads the request and answers in the same form as Azure. */
export const fakeAzure: typeof fetch = async (_url, init) => {
  const { messages } = JSON.parse(String(init?.body)) as Chat;
  const text = JSON.stringify(answer(messages[0].content, messages[1].content));
  return azureReply(`Sure! \`\`\`json\n${text}\n\`\`\``, {
    prompt_tokens: Math.round(messages.map(({ content }) => content).join('').length / 4),
    completion_tokens: Math.round(text.length / 4),
  });
};
