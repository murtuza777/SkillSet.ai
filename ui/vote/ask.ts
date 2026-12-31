'use client';

import { useEffect } from 'react';
import { create } from 'zustand';

import { askedNow, dayOf, isOver, jobsOf, mayAsk, SOON, type Answers, type Left, type Moment } from '@/game/vote';

import { api } from '../api';
import { save, savedNow } from '../store';

interface Open { moment: Moment; then?: () => void }
export const useVote = create<{ open: Open | null }>(() => ({ open: null }));

/** A film, a card, the wipe, the menu, the choice of work, a job that is being invented, or somebody who is writing. Nothing may fall on top of these. */
const busy = () => Boolean(document.querySelector('[role=dialog], dialog[open], .join, .wipe, .menu-box .menu, .choice, .offer:has(input:disabled)') || document.activeElement?.matches('input, textarea'));

/** Shows the card, whatever the rules say. For somebody who asked for it. */
export const openVote = (moment: Moment, then?: () => void) => {
  save(({ asked }) => ({ asked: askedNow(asked, dayOf(new Date()), () => crypto.randomUUID()) }));
  useVote.setState({ open: { moment, then } });
};

/** Asks for a vote if this is a good time for it. `then` is where the player wanted to go: it runs when the card is gone, or at once without one. */
export const askVote = (moment: Moment, then?: () => void, left?: Left) => {
  const saved = savedNow();
  if (!saved.player?.child && !busy() && mayAsk(moment, { asked: saved.asked, today: dayOf(new Date()), played: jobsOf(saved).played, seconds: performance.now() / 1000, left })) openVote(moment, then);
  else then?.();
};

/** The card is gone, and the player goes on. */
export const closeVote = () => {
  const { open } = useVote.getState();
  useVote.setState({ open: null });
  open?.then?.();
};

const send = async () => {
  const { vote } = savedNow().asked;
  if (vote && (await api.vote(vote)) && savedNow().asked.vote === vote) save(({ asked }) => ({ asked: { ...asked, sent: true } }));
};

/** Saved here and on the server after every step, so whoever closes the page in the middle still counts. */
export const answer = (moment: Moment, said: Answers) => {
  save((now) => ({ asked: { ...now.asked, sent: false, vote: { ...said, id: now.asked.id, moment, career: now.career, jobs: jobsOf(now).done } } }));
  void send();
};

/** What could not be sent the last time goes out now. */
export const useSendLater = () => useEffect(() => { if (!savedNow().asked.sent) void send(); }, []);

let waiting: { moment: Moment; left: Left } | null = null;
/** Somebody leaves a job for the town. The question waits until they are there, so it never lies on a talk. */
export const askInTown = ({ scene, started }: { scene: string; started: number }) => { waiting = { moment: isOver(scene) ? 'end' : 'leave', left: { scene, seconds: (Date.now() - started) / 1000 } }; };

/** The wipe needs this long until the town is free. */
const ARRIVED = 950;
/** It was used up when the page opened. Then nobody just ran out of it, and a card would come out of nowhere. */
let before = false;
/** `spent`: the free AI is over for now. If that happened while somebody played, it says more than how the last job went, so it comes first. */
export const useAskInTown = (here: boolean, spent: boolean) => useEffect(() => {
  if (spent && performance.now() < SOON * 1000) before = true;
  const empty = spent && !before;
  if (!here || !(waiting || empty)) return;
  const timer = setTimeout(() => {
    const now = waiting;
    waiting = null;
    if (empty) askVote('empty');
    else if (now) askVote(now.moment, undefined, now.left);
  }, ARRIVED);
  return () => clearTimeout(timer);
}, [here, spent]);

/** With a mouse, people who are about to close the page leave through the top of the window. */
export const useAskOnExit = (here: boolean) => useEffect(() => {
  if (!here || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const page = document.documentElement;
  const out = ({ clientY }: MouseEvent) => { if (clientY <= 0) askVote('exit'); };
  page.addEventListener('mouseleave', out);
  return () => page.removeEventListener('mouseleave', out);
}, [here]);
