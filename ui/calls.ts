'use client';

import { useEffect, useSyncExternalStore } from 'react';

import { runChecks } from '@/game/box';
import { callsFor, drawSize, firstRing, freeDoor, MOST, nextRing, patience, stillThere, waitLonger, type Call } from '@/game/calls';
import { CASES } from '@/game/cases';
import { FIELDS } from '@/game/fields';
import { arrange, proveCase } from '@/game/prove-case';
import { SKINS } from '@/game/skins';
import type { FieldId, Size, Skin } from '@/game/types';

import { adHalf } from './ad/door';
import { api, type Invented, type Quiet } from './api';
import { save, savedNow, type Saved } from './store';
import { useVote } from './vote/ask';

/**
 * The phone of the studio. While somebody is in town it rings at random: with problems from the pool, with the shops
 * of the town, and with new ones that the AI makes up at that very moment. Nobody ever plays one that this browser
 * has not proven.
 */
const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)] as T | undefined;

/** How often the AI may repair one machine while somebody plays. */
const REPAIRS = 3;

/** The AI has built a small broken machine. This browser tries it, the AI repairs it, and when it holds it gets a story. */
const finish = async ({ id, order, draft: first }: Invented): Promise<Skin | Quiet> => {
  let draft = first;
  for (let n = 0; ; n++) {
    const { facts, problems } = await arrange(order, draft, runChecks);
    if (facts) {
      const told = await api.story(id, facts);
      if (!told.live) return told.why;
      return (await proveCase(told.skin, runChecks)).length ? 'error' : told.skin;
    }
    if (n >= REPAIRS) return 'error';
    const better = await api.mend(id, problems.map((one) => one.slice(0, 3600)));
    if (!better.live) return better.why;
    draft = better.draft;
  }
};

/** "Make your own job": the AI writes one for a place the player names. */
export const makeOwn = async (wish: string, field: FieldId, onTest: () => void): Promise<Skin | Quiet> => {
  const answer = await api.make(wish, field, 'shop');
  if (!answer.live) return answer.why;
  onTest();
  return finish(answer);
};

/** A proven problem this player has not had: from the pool, or one that came with the game. */
export const findCase = async (field: FieldId, size: Size, had: string[]): Promise<Skin | null> => {
  // The opening has just shown that one.
  const skip = ['first', ...had];
  for (let n = 0; n < 3; n++) {
    const skin = await api.call(field, size, skip);
    if (!skin) break;
    if (!(await proveCase(skin, runChecks)).length) return skin;
    skip.push(skin.id);
  }
  return pick(CASES.filter(({ id, case: c }) => c!.field === field && c!.size === size && !skip.includes(id))) ?? null;
};

/** The shops that were always in town. They call like everybody else, more often while you do not know them. */
const neighbour = (field: FieldId, { calls, best, job, parked, ad, page }: Saved) => {
  const busy = (id: string) => calls.some(({ stop }) => stop === id) || (id === 'walt' && adHalf({ ad })) || (id === 'post' && Boolean(page && page.scene !== 'later')) || (job?.skin.id === id && job.play.scene !== 'later') || Boolean(parked[id]);
  const free = FIELDS.find(({ id }) => id === field)!.jobs.filter((id) => !busy(id));
  const stranger = free.filter((id) => !best[id]);
  return pick(stranger.length && Math.random() < 0.75 ? stranger : free) ?? null;
};
export const callFrom = (id: string, field: FieldId): Call => ({ id, stop: id, field, size: 'shop', skin: SKINS.find((skin) => skin.id === id) ?? null, at: Date.now(), until: Date.now() + patience('shop') * 1000 });

/** Doors where something is going on already. */
const taken = ({ calls, job, parked }: Saved) => [...calls.map(({ stop }) => stop), ...[...(job && job.play.scene !== 'later' ? [job] : []), ...Object.values(parked)].flatMap(({ stop }) => stop ?? [])];

/** Puts a caller at a free door. Null when there is none. */
export const atDoor = (skin: Skin, more: Partial<Call> = {}): Call | null => {
  const { field, size } = skin.case!;
  const stop = freeDoor(size, taken(savedNow()));
  return stop ? { id: skin.id, stop, field, size, skin, at: Date.now(), until: Date.now() + patience(size) * 1000, ...more } : null;
};
const add = (call: Call) => save(({ calls, known }) => ({ calls: [...calls.filter(({ id }) => id !== call.id), call], known: call.size === 'shop' ? known : [...new Set([...known, `${call.field}/${call.size}`])] }));

/** Finished inventions wait here until the phone rings the next time. */
const invented: Skin[] = [];
let ringAt = 0, busy = false, inventing = false, keep: string | null = null, inventAt = 0;
const listeners = new Set<() => void>();
const setInventing = (on: boolean) => { inventing = on; listeners.forEach((tell) => tell()); };
/** Is the AI making up a problem right now? */
export const useInventing = () => useSyncExternalStore((tell) => { listeners.add(tell); return () => listeners.delete(tell); }, () => inventing, () => false);

/** While somebody answers the vote, the street behind it stands still. */
const held = () => useVote.getState().open !== null;

/** Something waits to be finished. */
const halfDone = ({ job, parked, ad, page }: Saved) => Boolean(job && job.play.scene !== 'later') || Object.keys(parked).length > 0 || adHalf({ ad }) || Boolean(page && page.scene !== 'later');

/** Another career: the callers of the old one hang up, and the phone rings for the new one. A job that is half done is no call, so it stays. */
export const changeWork = (career: FieldId) => {
  if (savedNow().career !== career) { save(({ calls }) => ({ career, calls: callsFor(calls, career) })); ringAt = Date.now() + 900; }
};

const sizesKnown = (field: FieldId, { known }: Saved) => (['mid', 'big'] as const).filter((size) => known.includes(`${field}/${size}`));

const ring = async (field: FieldId) => {
  const saved = savedNow();
  const own = invented.findIndex((skin) => skin.case!.field === field);
  if (own >= 0) {
    const call = atDoor(invented[own], { fresh: true });
    if (call) { invented.splice(own, 1); return add(call); }
  }
  const size = drawSize(saved.trust[field], sizesKnown(field, saved));
  const next = size === 'shop' && Math.random() < 0.35 ? neighbour(field, saved) : null;
  if (next) return add(callFrom(next, field));
  const skin = await findCase(field, size, [...saved.met, ...saved.calls.map(({ id }) => id)]);
  // The player may have changed something while we looked.
  const now = savedNow();
  if (now.career !== field || held()) return;
  const first = size !== 'shop' && !now.known.includes(`${field}/${size}`);
  const call = skin && atDoor(skin, first && now.helped.length ? { sent: now.helped.at(-1) } : {});
  if (call) return add(call);
  const other = neighbour(field, now);
  if (other) add(callFrom(other, field));
};

/** How often it went wrong in a row. */
let failed = 0;
const invent = async (field: FieldId) => {
  setInventing(true);
  const { trust, met } = savedNow();
  const answer = await api.invent(field, drawSize(trust[field], ['mid', 'big']), met);
  const skin = answer.live ? await finish(answer) : answer.why;
  if (typeof skin !== 'string') { invented.push(skin); ringAt = 0; failed = 0; }
  // No more for now. Tomorrow, or when the rush is over, there may be some again.
  else if (skin !== 'error') inventAt = Date.now() + 1_800_000;
  // One bad idea is no reason to wait. A server that has trouble gets more and more time.
  else inventAt = Date.now() + Math.min(1_800_000, 90_000 * 2 ** failed++);
  setInventing(false);
};

/** Since when the street stands still, or 0. */
let heldAt = 0;

const tick = () => {
  const now = Date.now();
  if (held()) { heldAt ||= now; return; }
  if (heldAt) { const still = now - heldAt; heldAt = 0; save(({ calls }) => ({ calls: waitLonger(calls, still) })); }
  const saved = savedNow();
  const field = saved.career;
  if (!field || document.hidden) return;
  const calls = stillThere(saved.calls, now, keep);
  if (calls.length !== saved.calls.length) save({ calls });
  // Inventing costs ten times as much as playing. It starts when somebody has finished a job and wants more.
  if (!inventing && Object.keys(saved.best).length > 0 && !invented.some((skin) => skin.case!.field === field) && now > inventAt) { inventAt = now + 90_000; void invent(field); }
  // Somebody from another career may still wait at a door you drove to. They take no place from the others.
  const waiting = callsFor(calls, field).length;
  if (busy || waiting >= MOST) return;
  if (!ringAt) ringAt = now + firstRing(waiting, halfDone(saved)) * 1000;
  if (now < ringAt) return;
  busy = true;
  void ring(field).catch(() => undefined).finally(() => { busy = false; ringAt = Date.now() + nextRing(callsFor(savedNow().calls, savedNow().career ?? field).length) * 1000; });
};

/** `at` is the door where the player is, or drives to. It does not close in front of them. */
export const useCalls = (on: boolean, at: string | null) => {
  useEffect(() => { keep = at; }, [at]);
  useEffect(() => {
    if (!on) return;
    ringAt = 0;
    heldAt = 0;
    tick();
    const timer = setInterval(tick, 700);
    return () => clearInterval(timer);
  }, [on]);
};

/** The first caller of a new player has to be there at once, so one of each career is looked for before anybody asks. */
const warm: Partial<Record<FieldId, Skin>> = {};
export const warmUp = () => FIELDS.forEach(({ id }) => { void findCase(id, 'shop', savedNow().met).then((skin) => { if (skin) warm[id] = skin; }); });
export const callerFor = (field: FieldId): Skin | null => warm[field] ?? null;
