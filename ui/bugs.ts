import { FAMILIES } from '@/game/mission';
import type { FamilyId, Mission } from '@/game/types';
import { recipeOf, seeded, type Recipe } from '@/world/recipe';

import { sentence } from './kit/sentence';

export interface Bug {
  name: string;
  /** Its habit, in a few words. */
  joke: string;
  /** What it really does, for people who caught it. */
  line: string;
}

/** All bugs by their cause. Never show one before the player has caught it or explained it. */
export const BUGS: Record<string, Bug> = {
  'lost-answer': { name: 'Hello-Hello', joke: 'Asks, hears nothing, asks again.', line: 'The signal dropped. The app never heard "got it", so it asked again and took the money twice.' },
  'repeat-message': { name: 'Knock-Knock', joke: 'Slow to open? Same letter again.', line: 'The card company got no quick answer. It sent the same message again, and the money was taken again.' },
  'closing-time': { name: 'Gimme-Gimme', joke: 'Sleeps all day. Collects at night.', line: 'At closing time it charged everyone not marked as paid. Even people who had paid by card.' },
  'nobody-checks': { name: 'Captain Yes', joke: 'Says yes before you finish asking.', line: 'It said yes to everybody. It never looked at the list of what was taken.' },
  'during-payment': { name: 'Lady Squeeze-In', joke: 'You look for your card. She is in.', line: 'While one person was paying, it still looked free. So a second person could pay for it too.' },
  'phone-bookings': { name: 'Mister Two-Lists', joke: 'Two heads that never talk.', line: 'Phone bookings went in one list, website bookings in another. Both gave away the same one.' },
  'evening-visits': { name: 'Half-Past Tomorrow', joke: 'Lovely by day. Evenings are tomorrow.', line: 'The reminder is written in London. Evening here is already tomorrow there, so the day was wrong.' },
  'moved-visits': { name: "Yesterday's News", joke: 'You moved it. It never got the note.', line: 'Someone moved to another day. The old reminder still went out, with the old day on it.' },
  'late-bookings': { name: 'One Hop Too Far', joke: 'Aims for tomorrow. Lands a day later.', line: 'Late in the evening, "Tomorrow" was counted from London. There the next day had already begun.' },
  'empty-days': { name: 'Zero Hero', joke: 'Nobody wrote it down? Zero!', line: 'The till was off, so the report knew nothing about those days. It wrote down a zero, and Monday looked bad.' },
  'two-lists': { name: 'Count Double', joke: 'One, one. Two, two. Three, three.', line: "Card sales were in the till's list and in the card machine's list. The report counted both. Only Monday looked small." },
  'giant-order': { name: 'Heavy Betty', joke: 'Comes once. Eats for a month.', line: 'One giant wedding order was shared between four Wednesdays. The quiet day looked great, so Monday had to go.' },
};

/** The shelf from left to right. A jar is called family/cause, the way the game saves it. */
export const JARS = (Object.keys(FAMILIES) as FamilyId[]).filter((family) => family !== 'case').flatMap((family) => Object.keys(FAMILIES[family].causes).map((cause) => ({ id: `${family}/${cause}`, family, cause })));

const FIRST = ['Captain', 'Professor', 'Lady', 'Sir', 'Doctor', 'Auntie', 'Uncle', 'Baron', 'Little', 'Big', 'Mister', 'Miss', 'Granny', 'Grandpa', 'King', 'Queen', 'Agent', 'Admiral', 'Chef', 'Coach', 'Cousin', 'Duke', 'Madame', 'Sergeant', 'Sneaky', 'Sleepy', 'Grumpy', 'Fuzzy', 'Jolly', 'Lucky', 'Sticky', 'Tiny', 'Busy', 'Dizzy', 'Hungry', 'Sorry'];
const LAST = ['Oops', 'Whoops', 'Noodle', 'Pickle', 'Wobble', 'Bumble', 'Muddle', 'Waffle', 'Pancake', 'Button', 'Socks', 'Crumbs', 'Biscuit', 'Turnip', 'Radish', 'Pudding', 'Mustard', 'Marble', 'Bubbles', 'Doodle', 'Tangle', 'Jumble', 'Mumble', 'Rumble', 'Tumble', 'Hiccup', 'Sneeze', 'Squeak', 'Giggles', 'Zigzag', 'Backwards', 'Nope', 'Maybe', 'Later', 'Nearly', 'Almost', 'Whatsit', 'Gadget', 'Twist', 'Banana', 'Meatball', 'Pepper', 'Tomato', 'Snack', 'Slippers', 'Trouble', 'Tickle', 'Popcorn'];
/** What a bug is called: one of the twelve, or the bug of a made-up problem as `case/` and the id of the mission. The same id is always the same name. */
export const bugName = (id: string) => {
  const drawn = BUGS[id.slice(id.indexOf('/') + 1)];
  if (drawn && !id.startsWith('case/')) return drawn.name;
  const next = seeded(`name ${id}`), pick = (list: string[]) => list[Math.floor(next() * list.length)];
  return `${pick(FIRST)} ${pick(LAST)}`;
};

const HABIT: Record<Recipe['thing'], string> = {
  glass: 'Looks for mistakes. Leaves a few new ones.', umbrella: 'Ready for rain. Not ready for you.', balloon: 'One day it will just fly away.', key: 'Has a key. Nobody knows for what.',
  hammer: 'Repairs everything with a hammer.', flag: 'Waves at everybody. Even at walls.', sack: 'Do not ask what is in the bag.', bell: 'Rings when it is too late.',
  sandwich: 'Lunch first. Then trouble.', fish: 'Never lets go of the fish.', lantern: 'Likes the dark. Brings a lamp.', plunger: 'It says this is not a hat.',
  trumpet: 'Loud, proud and wrong.', letter: 'Reads your mail before you do.', spoon: 'Puts its spoon into everything.', lolly: 'Sweet and sticky. Still a bug.',
};
const NATURE: Record<Recipe['mood'], string> = {
  bouncy: 'It cannot stand still.', dreamy: 'It never listens to the end.', nervous: 'It is afraid of its own feet.', sleepy: 'It works best when nobody works.', proud: 'It thinks it did nothing wrong.', dancing: 'It dances when things break.',
};
/** Everything the shelf says about a bug in a jar. */
export const bugAt = (id: string): Bug => {
  if (!id.startsWith('case/')) return BUGS[id.slice(id.indexOf('/') + 1)];
  const { thing, mood } = recipeOf(id);
  return { name: bugName(id), joke: HABIT[thing], line: NATURE[mood] };
};
/** Who it was, for people who have just explained it: its name, and what it really did here. */
export const bugFor = ({ id, cause, skin, tell }: Pick<Mission, 'id' | 'cause' | 'skin' | 'tell'>): Bug =>
  BUGS[cause] ?? { name: bugName(`case/${id}`), joke: skin.case ? sentence(skin.hook) : '', line: tell.find(({ truth }) => truth === 'true')?.text ?? '' };
