'use client';

import { create } from 'zustand';

import { stage } from '@/world/stage';

import { sound } from '../sound';

const useWipe = create<{ word: string; n: number }>(() => ({ word: '', n: 0 }));
let busy = false;

/** Goes to another place: the picture is covered, `then` changes everything behind it, and it opens again. */
export const travel = (word: string, then: () => void) => {
  if (busy) return;
  if (stage().still) { then(); return; }
  busy = true;
  sound('swoosh');
  useWipe.setState(({ n }) => ({ word, n: n + 1 }));
  setTimeout(then, 560);
  setTimeout(() => { busy = false; useWipe.setState({ word: '' }); }, 1300);
};

export const Wipe = () => {
  const { word, n } = useWipe();
  if (!word) return null;
  return <div className="wipe" key={n} aria-hidden="true"><i style={{ '--c': 'var(--ink)', '--n': 0 } as never} /><i style={{ '--c': 'var(--sun)', '--n': 1 } as never} /><b>{word}</b></div>;
};
