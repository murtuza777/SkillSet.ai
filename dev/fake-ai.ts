import { practiceQuill } from '../game/crew';
import { buildMission } from '../game/mission';
import { SKINS } from '../game/skins';

/**
 * Stands in for a real AI while building and testing: same door, no cost, no network.
 * It reads the prompts well enough to give sensible answers.
 */
interface Chat {
  messages: { role: string; content: string }[];
}

const story = (wish: string) => {
  const ok = !/\b(bomb|weapon|casino)\b/i.test(wish);
  return {
    ok, family: 'last-one', title: 'One court, two teams', hook: 'Two teams show up for the same court', place: 'Smash Hall', client: { name: 'Kofi', job: 'runs the badminton hall', look: 'kofi' },
    hello: 'Hi, Kofi here, from Smash Hall. Did I wake you?', worry: 'Two teams came for the same court tonight. One of them had driven for an hour. They played rock, paper, scissors for it.',
    thing: { one: 'booking', many: 'bookings' }, who: { one: 'player', many: 'players' }, item: 'court', price: 18, spots: ['Court 2', 'Court 5'], spot: 'the back stairs', button: 'Book',
  };
};

const answer = (system: string, user: string): unknown => {
  if (system.startsWith('You play') && system.includes('"fact"')) {
    const said = user.split('Caller:').pop()!.toLowerCase();
    const lines = [...system.matchAll(/^([a-z]+): (.+)$/gm)].map(([, id, say]) => ({ id, say }));
    const hit = lines.find(({ id }) => said.includes(id)) ?? null;
    return hit ? { say: hit.say, fact: hit.id } : { say: 'I do not know, sorry. I only see that it goes wrong.', fact: 'none' };
  }
  if (system.startsWith('You are Quill, the programmer')) {
    const mission = SKINS.flatMap((skin) => ['lost-answer', 'repeat-message', 'closing-time', 'nobody-checks', 'during-payment', 'phone-bookings', 'evening-visits', 'moved-visits', 'late-bookings'].flatMap((cause) => { try { return [buildMission(skin, cause)]; } catch { return []; } }))
      .find((one) => one.files.every(({ code, name }) => !user.includes(`--- ${name}`) || user.includes(code)) && user.includes(one.skin.place));
    if (!mission) return { say: 'I made the button safer.', plain: 'Small change.', files: [] };
    const files = [...user.matchAll(/^--- (.+)$/gm)].map(([, name]) => name);
    const result = practiceQuill(mission, { text: /What the boss wants: (.*)/.exec(user)?.[1] ?? '', clues: mission.clues.filter(({ text }) => user.includes(text)).map(({ id }) => id), files });
    return { say: `${result.say} (AI)`, plain: result.plain, files: Object.entries(result.files).map(([name, code]) => ({ name, code })) };
  }
  if (system.startsWith('Somebody describes a test')) return { check: /^([a-z-]+): /m.exec(system.split('\n').slice(2).join('\n'))?.[1] ?? 'none' };
  if (system.startsWith('You play')) return user.length > 40 ? { reply: 'Now I understand. Thank you, really.', clear: true } : { reply: 'Sorry, what was it exactly?', clear: false };
  if (system.startsWith('You write the story')) return story(user);
  if (system.startsWith('You are Quill, who builds the front page')) return { page: { ...(JSON.parse(/The page now: (.+)/.exec(user)![1]) as object), mood: 'calm', headline: 'Your ferry, first thing' }, say: 'I followed your note.' };
  return {};
};

export const fakeAi = {
  run: async (_model: string, { messages }: Chat) => {
    const text = JSON.stringify(answer(messages[0].content, messages[1].content));
    return { response: `Sure! \`\`\`json\n${text}\n\`\`\``, usage: { prompt_tokens: Math.round(messages.map(({ content }) => content).join('').length / 4), completion_tokens: Math.round(text.length / 4) } };
  },
} as unknown as Ai;
