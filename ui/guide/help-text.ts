import type { FieldId } from '@/game/fields';

import type { Flow } from './lessons';

export type HelpFlow = Flow | 'open';

/** One stop of the evening. More than one scene can belong to it. */
export interface Stop { name: string; scenes: string[] }

/** Where am I? The way through a job, like the line of a tram. */
export const ROUTES: Partial<Record<HelpFlow, Stop[]>> = {
  job: [
    { name: 'Ask', scenes: ['meet'] },
    { name: 'Break it', scenes: ['plan'] },
    { name: 'Tell Quill', scenes: ['brief'] },
    { name: 'Test it', scenes: ['desk', 'direct'] },
    { name: 'No robots', scenes: ['dark', 'code', 'light'] },
    { name: 'Decide', scenes: ['rollout', 'decide'] },
    { name: 'Explain', scenes: ['tell'] },
    { name: 'One month later', scenes: ['later'] },
  ],
  page: [
    { name: 'Who reads it', scenes: ['meet'] },
    { name: 'One goal', scenes: ['goal'] },
    { name: 'Choose', scenes: ['choose'] },
    { name: 'Improve', scenes: ['notes'] },
    { name: 'Say why', scenes: ['why'] },
    { name: 'One month later', scenes: ['later'] },
  ],
  ad: [
    { name: 'Ask', scenes: ['meet'] },
    { name: 'Tell Quill', scenes: ['brief'] },
    { name: 'Choose', scenes: ['choose'] },
    { name: 'Check', scenes: ['check'] },
    { name: 'Decide', scenes: ['decide'] },
    { name: 'Friday', scenes: ['friday'] },
  ],
};

export interface Help {
  goal: string;
  can: string[];
  /** What a good choice looks like. A way to think, never the answer. */
  good: string;
}

/** `it` is what the job is about: an app, or a report. */
const job = (it: 'app' | 'report'): Record<string, Help> => ({
  meet: { goal: 'Ask what really happened', can: ['Tap a question, or type your own.', 'You can ask four. What helps becomes a yellow note.'], good: 'Ask what people saw. A guess is not a fact yet.' },
  plan: { goal: 'Make it go wrong yourself', can: [it === 'app' ? 'The phone runs the real app. Press its buttons.' : 'The screen makes the real report. Press its buttons.', 'The levers change what happens that day.', 'Send Scout to find clues.'], good: 'Change one thing at a time. Then you know what did it.' },
  brief: { goal: 'Tell Quill what you know', can: [`Yellow notes are what you found out. White sheets are parts of the ${it}.`, 'Tap one and Quill has it. Tap again to take it back.', 'Or say it in your own words.'], good: 'Facts, and the part they are about. From a guess, Quill makes a guess.' },
  desk: { goal: 'Find out if it is really fixed', can: ['Do again what broke it before. Then try something new.', 'Ledger tries more things for you.', '"Send it back": Quill tries again. "Ship it": the client gets it.'], good: 'Try what Quill did not think of. Can not break it? Then ship it.' },
  direct: { goal: 'Say what Quill should build', can: ['Choose a plan, or say it yourself.', 'Quill builds exactly that, word for word.'], good: 'Think of a very different day. Is the plan still right?' },
  dark: { goal: 'Explain it without any robot', can: ['Put the story in the right order.', 'Then tap the step that goes wrong.', 'A wrong tap costs one lamp. You get it back.'], good: 'What does a person do first? Then go one step at a time.' },
  code: { goal: 'Fix it without any robot', can: ['Change the code, then press "Try it".', 'After two tries you may look at the answer.'], good: 'You saw it break. Which line let that happen?' },
  light: { goal: 'Look at both papers', can: ['Left is what broke. Right is what Quill changed.', '"Ship it" gives it to the client. Or go back to the machine.'], good: 'Does the change touch the step that broke? Then it can help.' },
  rollout: { goal: 'Decide who gets it first', can: ['Give the new version to a few people, or to more, or to everyone.', 'Watch what people write. Then give it to more, or pull it back.'], good: 'How many people may it go wrong for, before you know that it works?' },
  decide: { goal: 'Decide what the client should do', can: ['Tap one answer.', 'Then say why, in a few words.'], good: 'Could you say your reason to the people it happened to?' },
  tell: { goal: 'Explain it to the client', can: ['Tap up to three lines for your letter.', 'Tap a line in the letter to take it out.', 'Then fold it and throw it.'], good: 'Is every word true? Would your grandmother understand it?' },
  later: { goal: 'See if your fix held', can: ['Open the jar.', 'Then look at what you showed tonight.'], good: 'Play it again. The same trouble can have another reason.' },
});

export const HELP: Record<HelpFlow, Record<string, Help>> = {
  open: {
    try: { goal: 'Is it really fixed? Try it', can: ['The phone shows the app of a diner. Tap "Order".', 'The lever under it cuts the wifi.'], good: 'Do what Quill did not think of.' },
    level: { goal: 'Choose how much code you see', can: ['Plain words work for every job.', 'You can change it any time, in town.'], good: 'New to code? Take plain words. You miss nothing.' },
    ring: { goal: 'Your first client is calling', can: ['Drive there and help.', 'Or look which other jobs there are.'], good: 'This is an easy job. A good first one.' },
  },
  town: { town: { goal: 'Choose who you help', can: ['Tap a name, or drive there yourself.', '"Help me choose" asks what you like.', 'The jars hold the bugs you caught.'], good: 'First time? Take Rosa. Her job is the easiest.' } },
  job: job('app'),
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
const REPORT = job('report');

export const helpFor = (flow: HelpFlow, scene: string, field?: FieldId): Help | undefined => (flow === 'job' && field === 'business' ? REPORT : HELP[flow])[scene];
export const stopAt = (flow: HelpFlow, scene: string) => {
  const route = ROUTES[flow];
  return route ? { route, at: Math.max(0, route.findIndex(({ scenes }) => scenes.includes(scene))) } : null;
};
