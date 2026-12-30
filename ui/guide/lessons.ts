import type { Size } from '@/game/types';

import type { LineId } from './lines';

/** The kinds of evenings in this game. `open` is the first minute, `town` is the way there. */
export type Flow = 'open' | 'town' | 'job' | 'page' | 'ad';

/**
 * One thing to do, at the moment it can be done. The guide only knows what can be seen on the page,
 * so it can not know more than the player does.
 */
export interface Lesson {
  id: LineId;
  scene: string;
  /** What gets the ring around it. A list of choices is one thing: pointing at one of them would be an answer. */
  point: string;
  /** Touching one of these shows that it is understood. Usually the same. */
  done?: string;
  /** The machine or the road in the 3D world counts as well. */
  world?: 'button' | 'lever' | 'machine' | 'road';
  /** In a company of this size it says something of its own. */
  size?: Size[];
  /** Only after one of these. */
  needs?: LineId[];
  /** Only when something was changed after the last try, or only when nothing was. */
  when?: 'changed' | 'tried';
  /** Seconds without any touch before it comes. */
  after?: number;
  /** How many times it can be done before it is enough. Usually once. */
  often?: number;
  /** Nice to know. When nobody wants it, or when it is gone, it does not come back. */
  brief?: true;
}

const SMALL: Size[] = ['shop'];
const MANY = 99;
/** The machine works for some seconds. A new step comes when it is ready and nothing broke. */
const FREE = ':not(:has(.phone.wrong)):not(:has(.keys button:disabled)):has(.keys button)';
const BUTTONS = '.hands .keys button:not(.over)';
/** In the ad every question is a list on the right. */
const LIST = { point: '.ad-job .end-side .slabs, .ad-job .end-side .lines', done: '.ad-job .end-side button, .ad-job .end-side input' };

/** Works on every screen: listening comes first, and the yellow thing is always what comes next. */
const ALWAYS = {
  first: { id: 'listen', scene: '*', point: '.they-say[data-more], .end-say[data-more], .end-say [data-more]', brief: true },
  last: { id: 'next', scene: '*', point: '.scene .slab.sun', after: 1.2, often: MANY },
} satisfies Record<string, Lesson>;

/** The first one that fits is the one that speaks, so what matters most stands first. */
export const LESSONS: Record<Flow, Lesson[]> = {
  open: [
    { id: 'hello', scene: 'title', point: '.start .slab' },
    { id: 'how', scene: 'how', point: '.how-it .slab.sun' },
    { id: 'buy', scene: 'buy', point: '.rig .keys button', world: 'button', often: MANY },
    { id: 'rain', scene: 'rain', point: '.rig .lever', world: 'lever', often: MANY },
    { id: 'rainBuy', scene: 'again', point: '.rig .keys button', world: 'button', often: MANY },
    { id: 'grab', scene: 'alarm', point: '.grab .slab', after: 0 },
    { id: 'career', scene: 'career', point: '.career .slabs', done: '.career .slab' },
    { id: 'level', scene: 'level', point: '.level .slabs', done: '.level .slab' },
    { id: 'ring', scene: 'ring', point: '.call-in .slab.sun' },
  ],
  town: [
    { id: 'offer', scene: 'offer', point: '.offer .doors .slab.sun, .offer .slab.sun' },
    { id: 'calls', scene: 'calls', point: '.calls, .places ul', done: '.calls button, .places button, .roof button', world: 'road' },
    { id: 'thumb', scene: 'first-touch', point: '.places ul', done: '.places button, .roof button', world: 'road' },
    { id: 'drive', scene: 'first-keys', point: '.places ul', done: '.places button, .roof button', world: 'road' },
    { id: 'choose', scene: 'free', point: '.ask-me', done: '.ask-me, .places button, .roof button', world: 'road' },
  ],
  job: [
    { id: 'ask', scene: 'meet', size: SMALL, point: '.questions', done: '.questions button, .ask .speak button' },
    { id: 'askTwo', scene: 'meet', size: ['mid'], point: '.questions', done: '.questions button, .ask .speak button' },
    { id: 'askAi', scene: 'meet', size: ['big'], point: '.questions', done: '.questions button, .ask .speak button' },
    { id: 'askMore', scene: 'meet', point: '.questions', done: '.questions button, .ask .speak button', needs: ['ask', 'askTwo', 'askAi'] },
    { id: 'askGo', scene: 'meet', point: '.ask-end .slab' },

    { id: 'read', scene: 'plan', point: '.clip.big .put', often: MANY },
    { id: 'clue', scene: 'plan', point: '.hunt:has(.phone.wrong) .scouting .slabs, .hunt:has(.phone.wrong):has(.scouting .slabs) .go .swap', done: '.scouting .slabs button' },
    { id: 'huntGo', scene: 'plan', point: '.hunt:has(.phone.wrong):not(:has(.clip.big)) .go .slab.sun', needs: ['clue'] },
    { id: 'huntGo', scene: 'plan', point: '.hunt:not(:has(.clip.big)) .go .slab.sun', needs: ['scout'] },
    { id: 'hunt', scene: 'plan', point: `.hunt${FREE} .hands .keys`, done: BUTTONS, world: 'button' },
    { id: 'pressAgain', scene: 'plan', point: `.hunt${FREE} .hands .keys`, done: BUTTONS, world: 'button', needs: ['hunt'], when: 'changed', after: 0.9, often: MANY },
    { id: 'buttons', scene: 'plan', point: `.hunt${FREE} .hands .keys:not(.n1)`, done: BUTTONS, world: 'button', needs: ['hunt'], when: 'tried', after: 1.5, often: 2 },
    { id: 'lever', scene: 'plan', point: `.hunt${FREE} .bench .levers`, done: '.bench .lever', world: 'lever', needs: ['hunt'], when: 'tried', after: 1.5 },
    { id: 'knob', scene: 'plan', point: `.hunt${FREE} .phone .knob`, done: '.phone .knob', needs: ['lever'], when: 'tried', after: 1.5 },
    { id: 'other', scene: 'plan', point: `.hunt${FREE} .bench .levers:has(.lever + .lever)`, done: '.bench .lever', world: 'lever', needs: ['lever'], when: 'tried', after: 1.5, often: 3 },
    { id: 'scout', scene: 'plan', point: `.hunt${FREE} .scouting .slabs, .hunt${FREE}:has(.scouting .slabs) .go .swap`, done: '.scouting .slabs button', needs: ['lever'], when: 'tried', after: 1.5 },

    { id: 'working', scene: 'brief', point: '.scene.working' },
    { id: 'brief', scene: 'brief', point: '.my-notes', done: '.my-notes .take' },
    { id: 'file', scene: 'brief', point: '.files', done: '.take.file', needs: ['brief'] },
    { id: 'briefGo', scene: 'brief', point: '.handover .go .slab:last-child', needs: ['brief', 'file'] },

    // With a real AI this happens: it says what it still needs, and does nothing.
    { id: 'stuck', scene: 'desk', point: '.test.idle .verdict .slab.sun.back', often: MANY },
    { id: 'back', scene: 'desk', point: '.test:not(.idle) .verdict .slab.sun.back', often: MANY },
    { id: 'idea', scene: 'desk', point: '.more .slabs, .more .speak', done: '.more .slabs button, .more .speak button', often: MANY },
    { id: 'test', scene: 'desk', point: '.test:not(.idle) .bench .lever.sun, .test:not(.idle) .hands .keys', done: `${BUTTONS}, .bench .lever`, world: 'machine' },
    { id: 'more', scene: 'desk', point: '.left .try-more.sun, .test:has(.try-more.sun) .views button:nth-child(2)', done: '.try-more', needs: ['test'], often: MANY },
    { id: 'ship', scene: 'desk', point: '.verdict .slab.sun:not(.back)', needs: ['test'] },
    { id: 'working', scene: 'direct', point: '.scene.working' },
    { id: 'order', scene: 'direct', point: '.orders .plans, .orders textarea', done: '.orders button' },

    // Whoever waits long, or tries again and again, gets the way out.
    { id: 'showMe', scene: 'dark', point: '.puzzle .pair .slab.back', after: 9 },
    { id: 'point', scene: 'dark', point: '.story.whole', done: '.story.whole button', often: 3 },
    { id: 'dark', scene: 'dark', point: '.puzzle .slabs', done: '.puzzle .slabs button' },
    { id: 'darkOn', scene: 'dark', point: '.puzzle .slabs', done: '.puzzle .slabs button', needs: ['dark'], often: 8 },
    { id: 'showMe', scene: 'dark', point: '.puzzle .pair .slab.back', needs: ['darkOn'] },
    { id: 'showMe', scene: 'code', point: '.puzzle .pair .slab.back', after: 9 },
    { id: 'gap', scene: 'code', point: '.torchlit input' },
    { id: 'hand', scene: 'code', point: '.torchlit textarea' },
    { id: 'tryCode', scene: 'code', point: '.puzzle .pair .slab.sun', needs: ['gap', 'hand'], after: 2, often: 3 },
    { id: 'showMe', scene: 'code', point: '.puzzle .pair .slab.back', needs: ['tryCode'] },
    { id: 'light', scene: 'light', point: '.light .verdict', done: '.verdict .slab' },

    { id: 'rollout', scene: 'rollout', point: '.scene .slab.sun, .scene .slabs', done: '.scene .slab' },
    { id: 'rolloutOn', scene: 'rollout', point: '.scene .slab.sun, .scene .slabs', done: '.scene .slab', needs: ['rollout'], after: 1.5, often: MANY },

    { id: 'decide', scene: 'decide', point: '.choices', done: '.choices button' },
    { id: 'why', scene: 'decide', point: '.because .speak', done: '.because button' },
    { id: 'tell', scene: 'tell', point: '.lines, .letter textarea', done: '.lines button, .letter textarea' },
    { id: 'throw', scene: 'tell', point: '.end-row .slab.sun', needs: ['tell'], after: 0.8 },
    { id: 'month', scene: 'tell', point: '.end-side.low .slab.sun' },

    { id: 'jar', scene: 'later', point: '.later-on.street .end-side .slab' },
    { id: 'marks', scene: 'later', point: '.tonight .skills', done: '.tonight .skills button', brief: true },
    { id: 'nextJob', scene: 'later', point: '.next-up .slabs', done: '.next-up button', after: 1.1 },
  ],
  page: [
    { id: 'readers', scene: 'meet', point: '.end-side .slabs', done: '.end-side button', often: MANY },
    { id: 'goal', scene: 'goal', point: '.end-side .slabs', done: '.end-side button' },
    { id: 'pick', scene: 'choose', point: '.hang', done: '.hang button' },
    { id: 'note', scene: 'notes', point: '.end-side .lines', done: '.lines button, .speak button', often: MANY },
    { id: 'because', scene: 'why', point: '.because .speak', done: '.because textarea' },
    { id: 'nextJob', scene: 'later', point: '.next-up .slabs', done: '.next-up button', after: 1.1 },
  ],
  ad: [
    { id: 'adAsk', scene: 'meet', ...LIST, often: MANY },
    { id: 'adBrief', scene: 'brief', point: '.at-who .end-side .slabs', done: '.at-who .slabs button' },
    { id: 'adFacts', scene: 'brief', point: '.at-facts .lines', done: '.at-facts .lines button' },
    { id: 'adDo', scene: 'brief', point: '.at-ask .slabs', done: '.at-ask .slabs button' },
    { id: 'adRule', scene: 'brief', point: '.at-rule .slabs', done: '.at-rule .slabs button' },
    { id: 'adChoose', scene: 'choose', point: '.ad-job .hang', done: '.ad-job .hang button' },
    { id: 'adCheck', scene: 'check', ...LIST, often: MANY },
    { id: 'adBoard', scene: 'decide', point: '.at-board .because .speak', done: '.at-board .because input, .at-board .lines button' },
    { id: 'why', scene: 'decide', point: '.at-why .because .speak', done: '.because button' },
    { id: 'adDecide', scene: 'decide', point: '.at-ask .end-side .slabs', done: '.at-ask .slabs button' },
    { id: 'nextJob', scene: 'friday', point: '.next-up .slabs', done: '.next-up button', after: 1.1 },
  ],
};

/** Everything that can be said on this screen, the most important first. */
export const lessonsAt = (flow: Flow, scene: string, size: Size = 'shop'): Lesson[] => {
  const own = LESSONS[flow].filter((one) => one.scene === scene && (!one.size || one.size.includes(size)));
  return flow === 'open' || flow === 'town' ? own : [ALWAYS.first, ...own, ALWAYS.last];
};

/** So many jobs the guide leads through completely. After that it only comes when somebody is stuck. */
export const LEADS = 3;
/** `done` are the jobs finished with this guide. The one that ends right now is still led to its last screen. */
export const leads = (done: string[], now?: string) => done.filter((id) => id !== now).length < LEADS;
