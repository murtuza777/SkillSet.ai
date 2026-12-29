/**
 * Stands in for Workers AI in tests and in `npm run dev:offline`, so the whole app
 * runs without a Cloudflare login. It answers in the right shape, not with real lessons.
 */
interface FakeRequest {
  messages: Array<{ role: string; content: string }>;
  response_format?: { json_schema?: { properties?: Record<string, unknown> } };
}

const outline = {
  teachable: true,
  title: 'A practice class',
  parts: [
    { heading: 'What it is', idea: 'The offline teacher introduces the idea.' },
    { heading: 'How it works', idea: 'The offline teacher takes the idea apart.' },
    { heading: 'Where it breaks', idea: 'The offline teacher shows the limits of the idea.' },
  ],
  takeaways: [
    'This class came from the offline teacher.',
    'Sign in to Cloudflare to get real lessons.',
    'Everything else in the room works the same way.',
  ],
  next: ['The same topic, one step deeper', 'A real example from start to finish'],
};

const part = {
  beats: [
    { who: 'teacher', say: 'Picture this. You have a classroom, a board, and no internet at all.', board: 'offline = no real AI' },
    { who: 'teacher', say: 'You can still check that every part of the room works before you spend anything on lessons.', board: null },
    { who: 'tunde', say: 'So this is not a real lesson?', board: null },
    { who: 'teacher', say: 'Correct. The words are fixed. The timing, the board and the notes are the real thing.', board: 'fixed words, real room' },
    { who: 'kabir', say: 'So it is a fire drill. We all walk out calmly and nobody learns about fire.', board: null },
    { who: 'teacher', say: 'That is exactly what it is. Now show me you were listening.', board: 'drill first, fire later' },
  ],
  check: {
    question: 'What does the offline teacher prove?',
    options: ['That the room works', 'That the lesson is correct', 'That the AI is fast', 'That Kabir did the reading'],
    answer: 0,
    why: 'The words are fixed, so only the room itself is being tested.',
  },
};

const reply = {
  answer: 'Good question. The offline teacher says the same thing to everyone, so ask me again once the real AI is connected.',
  board: 'ask again online',
  reaction: { who: 'zoya', say: 'I was about to ask that.' },
};

export const fakeAi = {
  run: async (_model: string, { response_format }: FakeRequest) => {
    const wanted = response_format?.json_schema?.properties;

    if (!wanted) {
      return { response: 'offline note: I saw nothing. keep writing.' };
    }

    return { response: 'parts' in wanted ? outline : 'beats' in wanted ? part : reply };
  },
} as unknown as Ai;
