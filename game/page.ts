import { z } from 'zod';

import { bestMatch, shuffle } from './text';

/**
 * The taste mission. There is no right page, but there are real readers, and what
 * they need changes from game to game. Facts are measured. Taste is never scored.
 */
export const pageRules = z.object({
  lead: z.enum(['ferry', 'market', 'school']),
  headline: z.string().trim().min(3).max(80),
  picture: z.enum(['big', 'small', 'none']),
  text: z.enum(['small', 'normal', 'large']),
  stories: z.union([z.literal(1), z.literal(3), z.literal(6)]),
  times: z.enum(['top', 'below', 'menu']),
  mood: z.enum(['loud', 'calm', 'classic']),
});
export type PageSpec = z.infer<typeof pageRules>;

export type StoryId = PageSpec['lead'];
export const STORIES: Record<StoryId, { plain: string; clever: string; loud: string; text: string }> = {
  ferry: {
    plain: 'The 7:10 ferry runs today. The 8:40 does not.', clever: 'Wind has the last word at the pier', loud: 'FERRY CHAOS! Is YOUR boat gone?',
    text: 'Strong wind stops one morning ferry. All others leave on time. The next one after 7:10 is at 9:30.',
  },
  market: {
    plain: 'The night market opens on Friday at six', clever: 'The town that eats after dark', loud: '40 stalls, ONE night: do not miss it!',
    text: 'Forty stalls, live music and free buses until midnight. The first two hundred visitors get a warm soup.',
  },
  school: {
    plain: 'The school gets a new roof this summer', clever: 'No more buckets in room five', loud: 'FINALLY! The leaky school is saved',
    text: 'After three winters with buckets in the classroom, the council said yes last night. Work starts in June.',
  },
};
export const MORE = ['Library opens on Sundays again', 'Two seals move into the harbour', 'New bus stop at Mill Road', 'Baker wins prize for rye bread', 'Free swimming for under tens'];

export interface Reader {
  brief: string;
  clues: { id: 'when' | 'taps' | 'words'; job: string; report: string }[];
  /** What this page does for them, and what it costs them. */
  weigh: (page: PageSpec) => { good: boolean; text: string }[];
  truth: string;
}

export const READERS: Record<string, Reader> = {
  pier: {
    brief: 'They open the page at seven in the morning on the pier, with one hand, in bright sun, to see if their ferry runs.',
    truth: 'Most phone readers stand on the pier at seven and want to know one thing: does my ferry run?',
    clues: [
      { id: 'when', job: 'When and where do they read?', report: 'Two out of three open the page between 6:50 and 7:15 in the morning. Most of them are at the pier.' },
      { id: 'taps', job: 'What do they tap first?', report: 'The menu, then "Ferry times". It takes them three taps. Then they close the page.' },
      { id: 'words', job: 'What do they write to us?', report: '"I only want to know if my boat leaves. I have one hand and the sun is in my face."' },
    ],
    weigh: (page) => [
      page.times === 'top' ? { good: true, text: 'People on the pier see their ferry in one second. They check it every morning now.' } : { good: false, text: `The ferry times are still ${page.times === 'menu' ? 'hidden in the menu' : 'further down'}. Many people look out at the water instead.` },
      page.text === 'small' ? { good: false, text: 'In the morning sun, nobody could read the small letters.' } : { good: true, text: 'The letters are big enough to read in the sun.' },
      page.picture === 'big' ? { good: false, text: 'The big picture loads slowly on the pier, where the signal is weak.' } : { good: true, text: 'The page opens fast, even at the pier.' },
    ],
  },
  evening: {
    brief: 'They are mostly over 65. They read in the evening, slowly, and want to read whole stories in comfort.',
    truth: 'Most phone readers are over 65. They read in the evening, slowly, from the first word to the last.',
    clues: [
      { id: 'when', job: 'When and where do they read?', report: 'Most open the page after dinner and would like to stay for twenty minutes. Two out of three are over 65.' },
      { id: 'taps', job: 'What do they tap first?', report: 'They zoom in with two fingers. Then they zoom in again. Then they leave.' },
      { id: 'words', job: 'What do they write to us?', report: '"I love the Post, but on my phone it is for ants. And why does everything shout at me?"' },
    ],
    weigh: (page) => [
      page.text === 'large' ? { good: true, text: 'Nobody has to zoom any more. People read to the end.' } : { good: false, text: `The letters are ${page.text === 'small' ? 'far too' : 'still a little too'} small. People keep zooming in.` },
      page.mood === 'loud' ? { good: false, text: '"It shouts at me," wrote eleven readers.' } : { good: true, text: 'Readers call the page "restful".' },
      page.stories === 1 ? { good: false, text: 'One story was over in three minutes. They wanted an evening of reading.' } : { good: true, text: 'There is enough to read for a whole evening.' },
    ],
  },
  link: {
    brief: 'They come through a link a friend sent them. They do not know the Post. They look at one story and decide in seconds.',
    truth: 'Most phone readers come from a link that a friend sent. They have never heard of the Harbour Post.',
    clues: [
      { id: 'when', job: 'When and where do they read?', report: 'All day, a few seconds at a time. Seven out of ten come from a link in a chat.' },
      { id: 'taps', job: 'What do they tap first?', report: 'Nothing. They look at the top of the page, scroll once and go back to their chat.' },
      { id: 'words', job: 'What do they write to us?', report: '"My friend sent me this. It is a wall of little stories. Which one did she mean?"' },
    ],
    weigh: (page) => [
      page.stories === 6 ? { good: false, text: 'Six stories at once, and new people still do not know where to look.' } : { good: true, text: 'New people see at once what the story is.' },
      page.picture === 'none' ? { good: false, text: 'Without a picture, the link looks empty in a chat. Few people open it.' } : { good: true, text: 'The picture makes people open the link.' },
      page.headline.length > 60 ? { good: false, text: 'The headline is so long that chats cut it off.' } : { good: true, text: 'The headline fits in a chat message.' },
    ],
  },
};

export const GOALS = [
  { id: 'answer', label: 'Give people the answer they came for', change: { times: 'top', picture: 'small', lead: 'ferry', text: 'normal', stories: 3, mood: 'calm' } },
  { id: 'read', label: 'Make it a joy to read', change: { text: 'large', mood: 'calm', stories: 3, picture: 'small', times: 'below', lead: 'school' } },
  { id: 'one', label: 'Tell one story really well', change: { stories: 1, picture: 'big', lead: 'market', text: 'normal', mood: 'classic', times: 'below' } },
  { id: 'fresh', label: 'Make it fresh, big and modern', change: { picture: 'big', mood: 'loud', stories: 6, lead: 'market', text: 'small', times: 'menu' } },
] as const satisfies readonly { id: string; label: string; change: Omit<PageSpec, 'headline'> }[];
export type GoalId = (typeof GOALS)[number]['id'];

export interface Draft {
  name: string;
  idea: string;
  page: PageSpec;
}

/** Quill's three pages: what you said, what Quill always does, and the safe one. */
export const drafts = (goal: GoalId, seed: number): Draft[] => {
  const { change } = GOALS.find(({ id }) => id === goal)!;
  const other = GOALS.find(({ id }) => id === (goal === 'fresh' ? 'one' : 'fresh'))!.change;
  return shuffle<Draft>(
    [
      { name: '', idea: 'I did exactly what you said.', page: { ...change, headline: STORIES[change.lead].plain } },
      { name: '', idea: 'This is what everybody does now. People love it, I think.', page: { ...other, headline: STORIES[other.lead].loud } },
      { name: '', idea: 'The old page, only tidier. Nobody will be angry.', page: { lead: 'school', headline: STORIES.school.clever, picture: 'none', text: 'normal', stories: 6, times: 'menu', mood: 'classic' } },
    ],
    seed,
  ).map((draft, i) => ({ ...draft, name: `Page ${i + 1}` }));
};

export const NOTES: { id: string; label: string; words: string; change: (page: PageSpec) => Partial<PageSpec> }[] = [
  { id: 'times', label: 'Put the ferry times at the top', words: 'ferry times top first boat timetable', change: () => ({ times: 'top' }) },
  { id: 'bigger', label: 'Make the letters bigger', words: 'bigger larger text letters font size read zoom', change: ({ text }) => ({ text: text === 'small' ? 'normal' : 'large' }) },
  { id: 'fewer', label: 'Show fewer stories', words: 'fewer less stories shorter crowded busy simple', change: ({ stories }) => ({ stories: stories === 6 ? 3 : 1 }) },
  { id: 'more', label: 'Show more stories', words: 'more stories longer add', change: ({ stories }) => ({ stories: stories === 1 ? 3 : 6 }) },
  { id: 'calm', label: 'Calm it down', words: 'calm quiet soft colour color less loud shout', change: ({ mood, lead }) => ({ mood: mood === 'calm' ? 'classic' : 'calm', headline: STORIES[lead].plain }) },
  { id: 'smaller', label: 'Make the picture smaller', words: 'picture photo image smaller fast faster remove', change: ({ picture }) => ({ picture: picture === 'big' ? 'small' : 'none' }) },
  { id: 'photo', label: 'Let the picture lead', words: 'picture photo image bigger big lead', change: () => ({ picture: 'big' }) },
  { id: 'plain', label: 'Say it plainly in the headline', words: 'headline title plain clear simple words', change: ({ lead }) => ({ headline: STORIES[lead].plain }) },
];

/** Notes that would change nothing are not offered. */
export const usefulNotes = (page: PageSpec) => NOTES.filter(({ change }) => Object.entries(change(page)).some(([key, value]) => page[key as keyof PageSpec] !== value));

export const matchNote = (page: PageSpec, text: string) => bestMatch(text, usefulNotes(page), ({ label, words }) => `${label} ${words}`, 2);

export const MOODS: Record<PageSpec['mood'], { paper: string; ink: string; accent: string; onAccent: string; name: string }> = {
  loud: { paper: '#ffffff', ink: '#111111', accent: '#ff3d2e', onAccent: '#ffffff', name: 'Loud' },
  calm: { paper: '#f7f4ec', ink: '#22343b', accent: '#2f7d6b', onAccent: '#ffffff', name: 'Calm' },
  classic: { paper: '#ffffff', ink: '#1b1b1b', accent: '#1f3f73', onAccent: '#ffffff', name: 'Classic' },
};
export const TEXT_PX: Record<PageSpec['text'], number> = { small: 13, normal: 16, large: 20 };

const light = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => {
  const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** Ledger only measures. It has no opinion. */
export const measure = (page: PageSpec) => {
  const { paper, ink } = MOODS[page.mood];
  const kilobytes = 60 + { big: 420, small: 90, none: 0 }[page.picture] + page.stories * 14;
  return [
    { id: 'letters', label: 'Letters', value: `${TEXT_PX[page.text]} px`, ok: page.text !== 'small', note: page.text === 'small' ? 'Under 16 is hard to read on a phone' : 'Easy to read' },
    { id: 'contrast', label: 'Contrast', value: `${contrast(paper, ink).toFixed(1)} to 1`, ok: contrast(paper, ink) >= 7, note: '7 to 1 or more is good in the sun' },
    // A weak signal carries about 100 kilobytes a second.
    { id: 'speed', label: 'Opens in', value: `${(0.6 + kilobytes / 100).toFixed(1)} s`, ok: kilobytes < 260, note: 'On a weak signal' },
    { id: 'times', label: 'To the ferry times', value: { top: 'No taps', below: 'One scroll', menu: '3 taps' }[page.times], ok: page.times === 'top', note: 'What it takes to find them' },
    { id: 'choices', label: 'Stories in view', value: String(page.stories), ok: true, note: 'More choice, or less to think about' },
  ];
};

/** One person's view. It is there to disagree with. */
export const editorView = (page: PageSpec) => {
  const lines = {
    loud: 'It has energy. But I would be tired after a week of this.',
    calm: 'It feels like the harbour on a quiet morning. Some will say it is boring. I would print it.',
    classic: 'It looks like the Post. I like that. But it does not say "something new is happening here".',
  };
  const picture = { big: 'The big picture is brave. A bad photo day will hurt.', small: 'The picture helps and then gets out of the way.', none: 'No picture at all? I miss a face.' };
  return `${lines[page.mood]} ${picture[page.picture]}`;
};

export const pickReader = (seen: string[], random = Math.random()) => {
  const all = Object.keys(READERS);
  const fresh = all.filter((id) => !seen.includes(id));
  const from = fresh.length ? fresh : all.filter((id) => id !== seen.at(-1));
  return from[Math.floor(random * from.length)];
};
