import type { Size } from '@/game/types';

import type { Flow } from './lessons';

export type HelpFlow = Flow;

/** One stop of the evening. More than one scene can belong to it. */
export interface Stop {
  /** Reads well after "Step 2 of 7:". */
  name: string;
  scenes: string[];
  /** Only the biggest companies stop here. */
  big?: true;
  /** Where the line ends. Nothing to do here any more, so it is no step. */
  end?: true;
}

/** Where am I? The way through a job, like the line of a tram. */
export const ROUTES: Partial<Record<HelpFlow, Stop[]>> = {
  job: [
    { name: 'Ask what happened', scenes: ['meet'] },
    { name: 'Make it go wrong', scenes: ['plan'] },
    { name: 'Tell Quill', scenes: ['brief'] },
    { name: 'Test the fix', scenes: ['desk', 'direct'] },
    { name: 'Explain it yourself', scenes: ['dark', 'code', 'light'] },
    { name: 'Let people try it', scenes: ['rollout'], big: true },
    { name: 'Decide', scenes: ['decide'] },
    { name: 'Write a letter', scenes: ['tell'] },
    { name: 'One month later', scenes: ['later'], end: true },
  ],
  page: [
    { name: 'Who reads it?', scenes: ['meet'] },
    { name: 'Pick one goal', scenes: ['goal'] },
    { name: 'Choose a page', scenes: ['choose'] },
    { name: 'Make it better', scenes: ['notes'] },
    { name: 'Say why', scenes: ['why'] },
    { name: 'One month later', scenes: ['later'], end: true },
  ],
  ad: [
    { name: 'Get the facts', scenes: ['meet'] },
    { name: 'Tell Quill', scenes: ['brief'] },
    { name: 'Choose an ad', scenes: ['choose'] },
    { name: 'Check every line', scenes: ['check'] },
    { name: 'Decide', scenes: ['decide'] },
    { name: 'Friday', scenes: ['friday'], end: true },
  ],
};

export interface Help {
  goal: string;
  can: string[];
  /** What a good choice looks like. A way to think, never the answer. */
  good: string;
}

/** An app, a campaign, a report: the words fit to any kind of work. */
const JOB: Record<string, Help> = {
  meet: { goal: 'Ask what really happened', can: ['Tap a question, or type your own.', 'You can ask four. What helps becomes a yellow note.'], good: 'Ask what people saw. A guess is not a fact yet.' },
  plan: { goal: 'Make it go wrong yourself', can: ['The phone runs the real thing. Press its big button.', 'Every lever is another day or another customer.', 'Send Scout to find clues.'], good: 'Change one thing at a time. Then you know what did it.' },
  brief: { goal: 'Tell Quill what you know', can: ['Yellow notes are what you found out. White sheets are parts of the work.', 'Tap one and Quill has it. Tap again to take it back.', 'Or say it in your own words.'], good: 'Facts, and the part they are about. From a guess, Quill makes a guess.' },
  desk: { goal: 'Find out if it is really fixed', can: ['Do again what broke it before. Then try something new.', 'Ledger tries more things for you.', '"Send it back": Quill tries again. "Ship it": the client gets it.'], good: 'Try what Quill did not think of. Can not break it? Then ship it.' },
  direct: { goal: 'Say what Quill should build', can: ['Choose a plan, or say it yourself.', 'Quill builds exactly that, word for word.'], good: 'Think of a very different day. Is the plan still right?' },
  dark: { goal: 'Explain it without any robot', can: ['Put the story in the right order.', 'Then tap the step that goes wrong.', 'A wrong tap costs one lamp. You get it back.'], good: 'What does a person do first? Then go one step at a time.' },
  code: { goal: 'Fix it without any robot', can: ['Change the code, then press "Try it".', 'After two tries you may look at the answer.'], good: 'You saw it break. Which line let that happen?' },
  light: { goal: 'Look at both papers', can: ['Left is what broke. Right is what Quill changed.', '"Ship it" gives it to the client. Or go back to the machine.'], good: 'Does the change touch the step that broke? Then it can help.' },
  rollout: { goal: 'Decide who gets it first', can: ['Give the new version to a few people, then to more, or to everyone.', 'Read what they write. Somebody unhappy? Pull it back.'], good: 'Start small. Then a mistake hurts few people, not all.' },
  decide: { goal: 'Decide what the client should do', can: ['Tap one answer.', 'Then say why, in a few words.'], good: 'Could you say your reason to the people it happened to?' },
  tell: { goal: 'Explain it to the client', can: ['Tap up to three lines for your letter.', 'Tap a line in the letter to take it out.', 'Then fold it and throw it.'], good: 'Is every word true? Would your grandmother understand it?' },
  later: { goal: 'See if your fix held', can: ['Open the jar.', 'Then look at what you showed tonight.'], good: 'Take the next call. Every problem has another reason.' },
};

export const HELP: Record<HelpFlow, Record<string, Help>> = {
  open: {
    title: { goal: 'Find the mistakes of the AI', can: ['Press "Play". It starts at once.', 'You need no code and no account.'], good: 'Just try things. Nothing here can really break.' },
    how: { goal: 'This is how it works', can: ['Somebody calls you with a problem.', 'The AI does the work. You check it.'], good: 'Press the yellow button and try it.' },
    try: { goal: 'Is it really fixed? Try it', can: ['The phone runs the shop of Omar. Press "Buy it".', 'The lever under it puts in the code two times.'], good: 'Do what Quill did not think of.' },
    alarm: { goal: 'Catch the bug', can: ['Press the yellow button, or touch the bug.'], good: 'You found it. The AI did not.' },
    career: { goal: 'Pick what you want to get good at', can: ['Tap one. Your calls come from there.', 'You can change it any time, in town.'], good: 'Take what sounds like fun. You learn the same thinking everywhere.' },
    level: { goal: 'Choose how much code you see', can: ['Plain words work for every job.', 'You can change it any time, in town.'], good: 'New to code? Take plain words. You miss nothing.' },
    ring: { goal: 'Your first client is calling', can: ['Drive there and help.', 'Or look which other jobs there are.'], good: 'Just go. Somebody shows you every step.' },
  },
  town: {
    town: { goal: 'Choose who you help', can: ['Tap a name, or drive there yourself.', 'Who waits too long asks somebody else.', 'The jars hold the bugs you caught.'], good: 'First time? Take the one that is calling you.' },
    offer: { goal: 'Take this job, or drive on', can: ['The yellow button takes it.', '"Not now" leaves it for later.'], good: 'Take what makes you curious. Work that holds brings you bigger companies.' },
  },
  job: JOB,
  page: {
    meet: { goal: 'Find out who reads the page', can: ['Send Scout. Each trip finds out one thing.', 'You have two trips.'], good: 'What must you know to help these readers?' },
    goal: { goal: 'Choose one goal for the page', can: ['Tap what the page must do before anything else.'], good: 'One goal. A page that wants everything does nothing.' },
    choose: { goal: 'Take one of three pages', can: ['Look at all three. Ledger measured them.', 'Take one. You can still change it after that.'], good: 'Take the one you can defend. Pretty is not a reason.' },
    notes: { goal: 'Make the page better', can: ['Tap a note, or write your own. You have two.', 'Ledger measures the page again each time.'], good: 'Say what should change, and which reader it helps.' },
    why: { goal: 'Say why the page looks like this', can: ['Write one or two sentences. Then print it.'], good: 'Say who your readers are and what they need.' },
    later: { goal: 'See what the readers did', can: ['Read what happened.', 'Then play it again with other readers.'], good: 'Where do you disagree with Ines? That is worth a thought.' },
  },
  ad: {
    meet: { goal: 'Get the facts for the ad', can: ['Tap a question, or type your own. You can ask four.', 'Every answer becomes a paper for later.'], good: 'What would you want to know before you leave the house?' },
    brief: { goal: 'Tell Quill what may go in the ad', can: ['Choose who should come, and up to four facts.', 'Say what people should do, and give Quill a rule.'], good: 'Facts that this reader cares about. And a rule that keeps Quill honest.' },
    choose: { goal: 'Take one of three ads', can: ['Read all three, then take one.', 'You can still change it after that.'], good: 'The one that speaks to your reader. Not the loudest.' },
    check: { goal: 'Check the ad, line by line', can: ['Say for each line who told you that.', 'Strike it out, or send it back with a note.', 'You have one phone call. Ledger counts the numbers.'], good: 'Hold every line next to your papers. In a note, say what is true.' },
    decide: { goal: 'Decide what the ad says', can: ['Tap one answer, and say why.', 'Then write the big board yourself, without AI.'], good: 'Could you say it to the guests at the door? A board is short and true.' },
    friday: { goal: 'See what the ad did', can: ['Watch who comes, and what they ask for.', 'Then read where every line came from.'], good: 'Play it again. Quill makes up other things each time.' },
  },
};

export const helpFor = (flow: HelpFlow, scene: string): Help | undefined => HELP[flow][scene];
export const stopAt = (flow: HelpFlow, scene: string, size: Size = 'shop') => {
  const route = ROUTES[flow]?.filter(({ big }) => !big || size === 'big');
  if (!route) return null;
  const at = Math.max(0, route.findIndex(({ scenes }) => scenes.includes(scene)));
  return { route, at, steps: route.filter(({ end }) => !end).length };
};
