import type { Mission } from '@/game/types';

/** One sentence somebody says out loud. */
export interface Spoken { by: string; text: string }

/** The name of a recording: made from who says what, so the game and the recording script always agree. */
export const keyOf = ({ by, text }: Spoken) => {
  let n = 0x811c9dc5;
  for (const letter of `${by}\n${text}`) n = Math.imul(n ^ letter.codePointAt(0)!, 0x01000193) >>> 0;
  return n.toString(36).padStart(7, '0');
};

/** Long speeches become short subtitles, one breath each. The point in $0.01 ends no sentence. */
export const breaths = (text: string, most = 64) => {
  const parts = text.match(/.+?[.!?]+["”]?(?=\s|$)|.+$/gs)?.map((part) => part.trim()).filter(Boolean) ?? [text];
  return parts.reduce<string[]>((all, part) => {
    const last = all.at(-1);
    if (last && `${last} ${part}`.length <= most) all[all.length - 1] = `${last} ${part}`;
    else all.push(part);
    return all;
  }, []);
};

/** Two people, two ideas, and nobody has looked. The one who called you has the last word. */
export const dispute = ({ other }: Pick<Mission, 'other'>) => (!other ? [] : other.ai ? ['It is always so sure.', 'I am not. Please find out.'] : ['Hm. I still say I am right.', 'Please find out.']);

/** What people say when a new version is on its way to them. */
export const RELEASE: Record<'start' | 'quiet' | 'trouble' | 'everybody' | 'hurt' | 'told', { by: 'scout' | 'ledger'; text: string }> = {
  start: { by: 'scout', text: 'Who gets it first? I can watch them.' },
  quiet: { by: 'scout', text: 'Nobody complains. I looked twice.' },
  trouble: { by: 'scout', text: 'Oh no. People are writing to us.' },
  everybody: { by: 'scout', text: 'Everybody has it now. I hear nothing bad.' },
  hurt: { by: 'ledger', text: 'More people, more trouble.' },
  told: { by: 'scout', text: 'People told us what breaks. I made a list.' },
};

/** The client's last question. The mission asks the player about them; from their own mouth it becomes "I". */
export const askWhatNow = ({ decision }: Mission) => [
  'So it looks fixed. But wait...',
  ...decision.question.replace(/What do you tell .+ to do\?/, '').trim().split(/(?<=[.!?])\s+/).filter(Boolean),
  'What do I do now?',
];

/** Short sentences of an answer stay together, long ones stand alone. */
export const answers = (reply: string) => reply.split(/(?<=[.!?])\s+(?=[A-Z])/).reduce<string[]>((all, part) => {
  const before = all.at(-1);
  if (before && before.length + part.length < 64) all[all.length - 1] = `${before} ${part}`;
  else all.push(part);
  return all;
}, []);

/** Quill comes running with the word "FIXED!" on a sign, so it does not say it again. */
export const boastOf = (say: string) => say.replace(/^(Fixed|Done)[!.]\s*/, '') || 'It works now. Trust me.';

/** The first things that can be said in the next scene. They are fetched while the player is still in the one before. */
export const soonIn = (mission: Mission, scene: string): Spoken[] => {
  const by = mission.skin.client.look;
  const them = (...texts: string[]) => texts.map((text) => ({ by, text }));
  const quill = (...texts: string[]) => texts.map((text) => ({ by: 'quill', text }));
  switch (scene) {
    case 'door': return [
      ...them(...mission.opening.flatMap((text) => breaths(text))),
      ...(mission.other ? [...breaths(mission.other.says).map((text) => ({ by: mission.other!.ai ? 'speaker' : mission.other!.look, text })), ...them(...dispute(mission))] : []),
    ];
    case 'meet': return [...mission.questions.map(({ say }) => ({ by, text: breaths(say)[0] })), ...quill(mission.wording.sure), { by: 'scout', text: 'Go on. Make it go wrong.' }];
    case 'plan': return quill('Hi! I know nothing. What did you find out?', 'Mmm. Facts.', 'Mmm. And which part is it about?');
    case 'brief': return quill(...mission.fixes.filter(({ kind }) => kind === 'tempting' || kind === 'right').map(({ say }) => boastOf(say)), 'Hm. That should not happen.', 'Typing. Mostly with the big hammer.', 'Not testing it. Ledger does that.');
    case 'desk': return [...quill('Oh. You never said. I never asked.', 'Tell me what to build.', 'Is something wrong? All my checks pass.', 'See? It held. Ship it!'), ...them('So what broke?')];
    case 'direct': return quill(...mission.fixes.map(({ say }) => boastOf(say)), 'Building exactly what you said.', 'Not one word more.');
    case 'dark': return them(...askWhatNow(mission).slice(0, 2), 'Why that one?');
    case 'rollout': return [RELEASE.start, RELEASE.quiet, RELEASE.trouble, ...them(...askWhatNow(mission).slice(0, 2))];
    case 'decide': return them(`My ${mission.skin.who.many} will ask me.`, 'What was it?', 'Write it down. Plain words, please.', 'Wait. Let me read.');
    case 'tell': return them('Thirty days! Come on, open it!', 'You. Thirty days. Open your jar.');
    default: return [];
  }
};

/** What kind of sentence this is, for lines nobody could record before: the ones an AI writes while you play. */
export type Mood = 'thinking' | 'worried' | 'happy' | 'done' | 'surprised';
export const moodOf = (text: string): Mood => {
  const said = text.toLowerCase();
  if (/\b(done|fixed|finished|built|changed|added|moved|made it|here it is|it works now)\b/.test(said) && !/\?|\bnot\b/.test(said)) return 'done';
  if (/\b(sorry|afraid|wrong|broken?|broke|lost|worse|problem|worried|worry|angry|terrible|awful|bad|scared|upset|complain\w*|refund\w*|never|nobody|not (?:sure|good|working)|can ?not|can't|didn't|trouble|help|people paid)\b/.test(said)) return 'worried';
  if (/\b(thank\w*|great|good|wonderful|love|lovely|happy|perfect|nice|glad|relieved|finally|works)\b/.test(said)) return 'happy';
  if (/\b(what|really|wait|wow|oh|odd|strange|funny|suddenly)\b.*[!?]|!/.test(said)) return 'surprised';
  return 'thinking';
};

/** Short real words for every person: they open a line, and the words on the screen say the rest. */
type Few = Record<Mood, string[]>;
export const REACTIONS: Record<string, Few> = {
  scout: { thinking: ['Let me look.', 'Hm. Okay.', 'Let me see.'], worried: ['Oh no.', 'That is not good.', 'Careful!'], happy: ['Yes!', 'Oh, nice!', 'I like it!'], done: ['Got it!', 'I am back!', 'Found it!'], surprised: ['Oh, look at that!', 'Wait, what?', 'Really?'] },
  quill: { thinking: ['Easy. Listen.', 'Okay, so.', 'Let me think.'], worried: ['Oh. Hm.', 'That is odd.', 'Well, about that.'], happy: ['Ha! I knew it.', 'Of course!', 'Love it!'], done: ['All done!', 'There you go!', 'That was easy!'], surprised: ['Wait, really?', 'Oh! Okay.', 'What? No way.'] },
  ledger: { thinking: ['Noted.', 'Let me count.', 'One moment.'], worried: ['That is not right.', 'I have a doubt.', 'Hm. No.'], happy: ['Correct.', 'That is fine.', 'Very good.'], done: ['I checked it.', 'It is counted.', 'That is finished.'], surprised: ['Interesting.', 'I see.', 'Unusual.'] },
  sana: { thinking: ['Hey, it is Sana.', 'Think about this.', 'One small thing.'], worried: ['Careful now.', 'Wait a moment.', 'Look again.'], happy: ['Well done.', 'Nice work.', 'Good.'], done: ['That is it.', 'There you are.', 'Okay, good.'], surprised: ['Oh, interesting.', 'Really?', 'Look at that.'] },
  rosa: { thinking: ['Well, let me think.', 'Okay, so.', 'You know,'], worried: ['Oh dear.', 'Oh no.', 'I am so sorry.'], happy: ['Oh, thank you!', 'That is lovely.', 'Oh, good!'], done: ['All right then.', 'Okay, done.', 'There we go.'], surprised: ['Oh! Really?', 'Wait, what?', 'My goodness!'] },
  theo: { thinking: ['Let me think.', 'Well, my friend.', 'Okay, listen.'], worried: ['Oh no, no.', 'That is bad.', 'My poor guests.'], happy: ['Wonderful!', 'Ha! Very good!', 'Thank you, my friend.'], done: ['There we go.', 'All right, done.', 'That is that.'], surprised: ['What? Really?', 'Oh! I see!', 'No! Really?'] },
  mina: { thinking: ['Let me think.', 'Well, you see,', 'Right, so.'], worried: ['Oh dear.', 'That worries me.', 'Oh no.'], happy: ['Oh, good.', 'That is a relief.', 'Lovely, thank you.'], done: ['All done.', 'Right, that is it.', 'There we are.'], surprised: ['Oh, is it really?', 'Really?', 'Goodness me!'] },
  june: { thinking: ['Um, let me think.', 'Okay, so.', 'Well, maybe.'], worried: ['Oh no!', 'Uh, that is bad.', 'Oh, please no.'], happy: ['Yay! Thank you!', 'Oh, I love it!', 'Yes! Great!'], done: ['Okay, done!', 'All done!', 'There!'], surprised: ['Wait, what?', 'Oh! Really?', 'No way!'] },
  walt: { thinking: ['Now, let me think.', 'Well, well.', 'You see,'], worried: ['Oh dear me.', 'That is a pity.', 'Oh, my knee.'], happy: ['Very good, very good.', 'That is splendid!', 'Thank you, dear.'], done: ['There it is.', 'All done, then.', 'That will do.'], surprised: ['Goodness gracious!', 'Is that so?', 'Well, I never!'] },
  ines: { thinking: ['Let me see.', 'Well, look.', 'Okay, listen.'], worried: ['No, no, no.', 'That is a problem.', 'Oh, I do not know.'], happy: ['Yes! Exactly!', 'Good. Very good.', 'I like that.'], done: ['Good. Next!', 'All right, done.', 'That is it.'], surprised: ['Oh! Is it?', 'Wait. Really?', 'What? Tonight?'] },
  omar: { thinking: ['Let me think.', 'Well, look.', 'Okay, so.'], worried: ['Oh, that is bad.', 'No, no.', 'I am worried.'], happy: ['Very good!', 'Thank you, really.', 'Ah, wonderful.'], done: ['All right, done.', 'There we go.', 'That is it.'], surprised: ['What? Really?', 'Oh! I see.', 'Is that so?'] },
  kofi: { thinking: ['Let me think.', 'So, listen.', 'Well, you see.'], worried: ['Oh, my friend.', 'That is not good.', 'Oh no.'], happy: ['Yes! Beautiful!', 'Ha! I love it!', 'Thank you so much!'], done: ['Done, done!', 'There you go.', 'That is it!'], surprised: ['What? No!', 'Oh! Really?', 'Can you believe it?'] },
};
