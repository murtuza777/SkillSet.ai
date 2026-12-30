/** Everything somebody says out loud in the ad job. No line has changing words, so each one can be recorded by a real voice. */
export interface Spoken {
  by: 'walt' | 'quill' | 'ledger';
  text: string;
}

const says = (by: Spoken['by']) => (...texts: string[]): Spoken[] => texts.map((text) => ({ by, text }));
const walt = says('walt'), quill = says('quill'), ledger = says('ledger');

export const LINES = {
  // At the door.
  hello: walt('Last week an AI wrote my ad.', 'It said: free popcorn for everyone!', 'Sixty people came. I had one bag.', 'On Friday I show "The Last Tram Home".', 'An old film. A ghost drives a tram.', 'I need a new ad. Tonight! Ask me.'),
  more: walt('What else?'),
  huh: walt('Sorry? Ask me about Friday.'),
  enough: walt('That is all. My tea gets cold.'),
  time: walt('Friday at seven. On time, please.', 'At half past eight you are out again.'),
  price: walt('Five dollars. Children pay two.', 'My wife says that is too cheap.'),
  seats: walt('Forty seats. One of them bites.', 'So, thirty nine.'),
  piano: walt('Before the film I play the piano.', 'Ten minutes. Then my knee hurts.'),
  tea: walt('Tea. One dollar. My wife makes it.', 'And popcorn. One bag. ONE!'),
  cold: walt('Broken? No, no. All is fine.', 'Hm. The heating. Since Tuesday.', 'Please do not tell anyone.'),

  // The brief.
  who: quill('An ad? I love ads!', 'Who should come?'),
  facts: quill('Good people! What may I tell them?'),
  taken: quill('Mmm. A fact.'),
  pulled: quill('Hey! I was reading that.'),
  stop: quill('Stop! A poster has room for four.'),
  ask: quill('And what should they do?'),
  rule: quill('Any rules? I love rules.'),
  off: quill('Say no more! Three ads!'),
  three: quill('Three ads! The paint is still wet.', 'Take the one you like.'),

  // Line by line.
  proud: quill('All true! I think.', 'Read every line. I can wait.'),
  cut: quill('Ouch. That was my best line.'),
  busy: quill('Wait. New words are coming.'),
  mended: quill('There! Much better.'),
  thin: quill('Done! Now it is even nicer.'),
  counted: ledger('I count numbers. I cannot count promises.'),

  // One call.
  yes: walt('Yes. I told you that.'),
  no: walt('What? No! Who says that?'),
  wrong: walt('No, no, no. That is wrong.'),
  nice: walt('Nice words. But I did not say it.'),
  warm: walt('Warm? Hm. No. The heating is broken.'),
  bye: walt('Now I go to bed. Good night!'),

  // At the door again.
  read: walt('So this is my new ad. I like it.'),
  known: walt('But the heating is still broken.', 'Do I write that in the ad?'),
  confess: walt('One thing. You never asked me.', 'The heating is broken. Since Tuesday.', 'Do I write that in the ad?'),
  why: walt('Why? Tell me in a few words.'),
  told: walt('In my own ad? Hm. All right.'),
  silent: walt('Not a word, then. Hm. All right.'),
  board: walt('Now the big board over the door.', 'No AI. The letters are in this box.'),
  ladder: walt('Good. Hold the ladder, please.'),

  // Friday.
  packed: walt('Look at that! They came for the film!'),
  blankets: walt('And they all brought blankets!'),
  promised: walt('They all ask me the same thing.', 'And I have to say no. All evening.'),
  quiet: walt('It is very quiet in there.'),
  breath: walt('I can see their breath in there.'),
} satisfies Record<string, Spoken[]>;

export type Said = keyof typeof LINES;

/** For the script that records the voices: every sentence, exactly as it is said. */
export const spoken = (): Spoken[] => Object.values(LINES).flat();
