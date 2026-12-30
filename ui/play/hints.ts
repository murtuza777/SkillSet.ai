'use client';

import { useEffect, useState } from 'react';

import { shuffle } from '@/game/text';
import type { Mission } from '@/game/types';

import { sound } from '../sound';
import type { App } from './use-app';

/** True after some seconds in which nobody touched anything. */
export const useStuck = (seconds: number, on = true) => {
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    if (!on) return;
    let timer = setTimeout(() => setStuck(true), seconds * 1000);
    const move = () => { clearTimeout(timer); timer = setTimeout(() => setStuck(true), seconds * 1000); };
    const names = ['pointerdown', 'keydown', 'input'] as const;
    names.forEach((name) => window.addEventListener(name, move));
    return () => { clearTimeout(timer); names.forEach((name) => window.removeEventListener(name, move)); };
  }, [seconds, on]);
  return stuck && on;
};

/**
 * The bug under the table pokes at something nobody has tried yet. It only knows what was touched,
 * never what is wrong, so three different causes give the same hints.
 */
export const useNudge = (mission: Mission, app: App, seed: number, on: boolean) => {
  const [nudge, setNudge] = useState<string | null>(null);
  const { used, screen, broken, playing } = app;
  const left = shuffle([...mission.levers.map(({ id }) => id), ...(screen?.knobs?.filter(({ fixed }) => !fixed).map(({ id }) => id) ?? []), ...(screen?.buttons.filter(({ id, off }) => id !== 'fresh' && !off).map(({ id }) => id) ?? [])], seed + 7).filter((id) => !used.includes(id));
  const words = left.join();
  useEffect(() => {
    if (!on || broken || playing || !words) return;
    let n = 0;
    let off: ReturnType<typeof setTimeout>;
    const timer = setInterval(() => {
      const ids = words.split(',');
      setNudge(ids[n++ % ids.length]);
      sound('giggle', 0.4);
      off = setTimeout(() => setNudge(null), 900);
    }, 9000);
    return () => { clearInterval(timer); clearTimeout(off); setNudge(null); };
  }, [words, on, broken, playing]);
  return nudge;
};
