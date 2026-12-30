import type { FieldId } from '@/game/fields';

import { LINES, type LineId, type Lines, type Words } from './lines';

/** The kinds of evenings in this game. `town` is the way there. */
export type Flow = 'town' | 'job' | 'page' | 'ad';

/**
 * One thing a newcomer learns, at the moment it is needed. The guide only knows what can be seen on the page,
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
  world?: 'machine' | 'road';
  /** Seconds without any touch before it comes. */
  after?: number;
  /** Only after this one. */
  needs?: LineId;
}

const MACHINE = '.hands .keys button, .bench .lever';
/** In the ad every question is a list on the right. */
const LIST = { point: '.ad-job .end-side .slabs, .ad-job .end-side .lines', done: '.ad-job .end-side button, .ad-job .end-side input' };

/** The first one that fits is the one that speaks, so what matters most stands first. */
export const LESSONS: Record<Flow, Lesson[]> = {
  town: [
    { id: 'thumb', scene: 'first-touch', point: '.places ul', done: '.places button, .roof button', world: 'road', after: 1.4 },
    { id: 'drive', scene: 'first-keys', point: '.places ul', done: '.places button, .roof button', world: 'road', after: 1.4 },
    { id: 'choose', scene: 'free', point: '.ask-me', done: '.ask-me, .places button, .roof button', after: 2 },
  ],
  job: [
    { id: 'ask', scene: 'meet', point: '.questions', done: '.questions button, .ask .speak button' },
    { id: 'askGo', scene: 'meet', point: '.ask-end .slab', after: 7, needs: 'ask' },
    { id: 'huntGo', scene: 'plan', point: '.go .slab.sun', after: 5, needs: 'hunt' },
    { id: 'hunt', scene: 'plan', point: '.hands .keys', done: MACHINE, world: 'machine' },
    { id: 'scout', scene: 'plan', point: '.scouting .slabs, .hunt .go .swap', done: '.scouting .slabs button', after: 6, needs: 'hunt' },
    { id: 'brief', scene: 'brief', point: '.my-notes', done: '.take' },
    { id: 'file', scene: 'brief', point: '.files', done: '.take.file', after: 2.5, needs: 'brief' },
    { id: 'briefGo', scene: 'brief', point: '.handover .go .slab:last-child', after: 6, needs: 'brief' },
    // With a real AI this happens: it says what it still needs, and does nothing.
    { id: 'stuck', scene: 'desk', point: '.test.idle .verdict .slab.sun.back', after: 1.5 },
    { id: 'back', scene: 'desk', point: '.test:not(.idle) .verdict .slab.sun.back', after: 1.5 },
    { id: 'test', scene: 'desk', point: '.test:not(.idle) .bench .lever.sun, .test:not(.idle) .hands .keys', done: MACHINE, world: 'machine' },
    { id: 'more', scene: 'desk', point: '.left .try-more, .views button:nth-child(2)', done: '.try-more, .views button', after: 7, needs: 'test' },
    { id: 'ship', scene: 'desk', point: '.verdict .slab.sun:not(.back)', after: 4, needs: 'test' },
    { id: 'order', scene: 'direct', point: '.orders .plans, .orders textarea', done: '.orders button' },
    { id: 'point', scene: 'dark', point: '.story.whole', done: '.story.whole button', after: 1.2 },
    { id: 'dark', scene: 'dark', point: '.puzzle .slabs', done: '.puzzle .slabs button' },
    { id: 'gap', scene: 'code', point: '.torchlit input', done: '.torchlit input' },
    { id: 'hand', scene: 'code', point: '.torchlit textarea', done: '.torchlit textarea' },
    { id: 'light', scene: 'light', point: '.question', done: '.verdict .slab', after: 3.6 },
    { id: 'decide', scene: 'decide', point: '.choices', done: '.choices button' },
    { id: 'tell', scene: 'tell', point: '.lines, .letter textarea', done: '.lines button, .letter textarea' },
    { id: 'jar', scene: 'later', point: '.later-on.street .end-side .slab' },
    { id: 'marks', scene: 'later', point: '.tonight .skills', done: '.tonight .skills button', after: 2.5 },
  ],
  page: [
    { id: 'readers', scene: 'meet', point: '.end-side .slabs', done: '.end-side button' },
    { id: 'goal', scene: 'goal', point: '.end-side .slabs', done: '.end-side button' },
    { id: 'pick', scene: 'choose', point: '.hang', done: '.hang button', after: 2 },
    { id: 'note', scene: 'notes', point: '.end-side .lines', done: '.lines button, .speak button', after: 1.5 },
    { id: 'because', scene: 'why', point: '.because .speak', done: '.because textarea' },
  ],
  ad: [
    { id: 'adAsk', scene: 'meet', ...LIST },
    { id: 'adBrief', scene: 'brief', ...LIST },
    { id: 'adChoose', scene: 'choose', point: '.ad-job .hang', done: '.ad-job .hang button', after: 2 },
    { id: 'adCheck', scene: 'check', ...LIST, after: 1 },
    { id: 'adDecide', scene: 'decide', ...LIST },
  ],
};

/** What it says, and the name under which it is remembered. Other words for another kind of work count as something new. */
export const wordsOf = (id: LineId, field?: FieldId): Words & { key: string } => {
  const { say, hint, in: other } = LINES[id] as Lines;
  const own = field && other?.[field];
  return own ? { ...own, key: `${field}/${id}` } : { say, hint, key: id };
};

const keysOf = (flow: Flow, until?: string) => {
  const all = LESSONS[flow];
  const end = until === undefined ? all.length : all.findIndex(({ scene }) => scene === until);
  return all.slice(0, Math.max(0, end)).map(({ id }) => id as string);
};

/** Somebody who played before there was a guide. What they have done, they know. */
export const learnedBefore = ({ best = {}, job, page }: { best?: Record<string, unknown>; job?: { play: { scene: string } } | null; page?: { scene: string } | null }): string[] => {
  const jobs = Object.keys(best).filter((id) => id !== 'post' && id !== 'walt');
  return [...new Set([
    ...(Object.keys(best).length ? keysOf('town') : []),
    ...(jobs.length ? keysOf('job') : job ? keysOf('job', job.play.scene) : []),
    ...(best.post ? keysOf('page') : page ? keysOf('page', page.scene) : []),
  ])];
};
