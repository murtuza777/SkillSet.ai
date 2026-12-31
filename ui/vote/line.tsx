'use client';

import { useRef } from 'react';

import { sound } from '../sound';
import { savedNow, useSaved } from '../store';
import { openVote, useAskOnExit } from './ask';

/** One quiet line at the end of the paper roll. It opens the same card, and after a vote it only says thanks. */
export const VoteLine = () => {
  const box = useRef<HTMLDivElement>(null);
  const saved = useSaved(), voted = Boolean(saved?.asked.vote);
  useAskOnExit(true);
  // The button is gone after a vote, so the keyboard goes on from the line that stands there now.
  const open = () => { sound('tap'); openVote('end', () => { if (savedNow().asked.vote) box.current?.focus({ preventScroll: true }); }); };
  if (saved?.player?.child) return null;
  return <div className="after" ref={box} tabIndex={-1}>{voted ? <p className="tape">Thank you for your vote.</p> : <button type="button" className="word" aria-haspopup="dialog" onClick={open}>Want a bigger version? Vote</button>}</div>;
};
