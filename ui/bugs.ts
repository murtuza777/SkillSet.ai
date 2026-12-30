import { FAMILIES } from '@/game/mission';
import type { FamilyId, Mission } from '@/game/types';
import { cap } from '@/game/words';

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

/** Bugs from made-up problems. Every problem has one of its own, always the same one. */
const MADE = [
  'Mister Almost', 'Lady Whoops', 'Wobble Bob', 'Doctor Nearly', 'Captain Mix-Up', 'Little Oh-No', 'Granny Glitch', 'Sir Skips-a-Lot', 'Miss Match', 'Uncle Maybe',
  'Fuzzy Fritz', 'Queen Hiccup', 'Tiny Trouble', 'Bent Benny', 'Baron Backwards', 'Slippy Sue', 'Nosy Norbert', 'Madame Oops', 'Crooked Carl', 'Pip the Fib',
  'Dizzy Dora', 'Old Forget-It', 'Snack-Attack Jack', 'Lefty Wrong', 'Mumble Max', 'Princess Pickle', 'Zigzag Zoe', 'Professor Not-Quite', 'Sleepy Hans', 'Rusty Rita',
];
/** The same number for the same word, on every computer. */
export const seedOf = (word: string) => [...word].reduce((n, letter) => (n * 31 + letter.charCodeAt(0)) % 100003, 7);

/** Who it was. Only for people who have explained it in the dark. */
export const bugFor = ({ id, cause, skin, tell }: Pick<Mission, 'id' | 'cause' | 'skin' | 'tell'>): Bug =>
  BUGS[cause] ?? { name: MADE[seedOf(id) % MADE.length], joke: skin.case ? `${cap(skin.case.trap)}.` : '', line: tell.find(({ truth }) => truth === 'true')?.text ?? '' };

/** The shelf from left to right. A jar is called family/cause, the way the game saves it. */
export const JARS = (Object.keys(FAMILIES) as FamilyId[]).filter((family) => family !== 'case').flatMap((family) => Object.keys(FAMILIES[family].causes).map((cause) => ({ id: `${family}/${cause}`, family, cause })));
