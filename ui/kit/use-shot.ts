'use client';

import { useLayoutEffect, useRef } from 'react';

import { setStage, type StageState } from '@/world/stage';

/** Tells the world what this scene wants to show. Runs again only when something in it changes. */
export const useShot = (change: Partial<StageState>) => {
  const words = JSON.stringify(change);
  const newest = useRef(change);
  useLayoutEffect(() => { newest.current = change; });
  useLayoutEffect(() => { setStage(newest.current); }, [words]);
};
