'use client';

import { useCallback, useEffect, useState } from 'react';

import type { Box } from './free-place';

/** A loop drawn with a quick hand: a little too long, never quite round, and never twice the same. */
export const loop = (w: number, h: number, seed: number) => {
  const [a, b] = [w / 2, h / 2];
  // The bigger the thing, the sharper the corners. A round loop would cut off the first word of a list.
  const bend = 2 / Math.min(28, Math.max(4, Math.max(a, b) * 0.075));
  const round = (value: number) => Math.sign(value) * Math.abs(value) ** bend;
  const wild = Math.min(5, 2 + Math.min(w, h) / 40);
  const points = Array.from({ length: 73 }, (_, i) => {
    const turn = -2.2 + (i / 72) * Math.PI * 2.12;
    const off = Math.sin(turn * 2 + seed) * wild * 0.5 + Math.sin(turn * 3.3 + seed * 2) * wild * 0.35 - (i / 72) * wild * 0.9;
    return `${(a + round(Math.cos(turn)) * (a - 4 + off * 0.6)).toFixed(1)} ${(b + round(Math.sin(turn)) * (b - 4 + off * 0.6)).toFixed(1)}`;
  });
  return `M${points.join('L')}`;
};

/** What to touch first. It lies over the page and never catches a finger. */
export const Ring = ({ box, seed = 1, loud }: { box: Box; seed?: number; loud?: boolean }) => {
  const way = loop(box.w, box.h, seed);
  return (
    <svg className={`hand-ring ${loud ? 'loud' : ''}`} width={box.w} height={box.h} style={{ translate: `${box.x}px ${box.y}px` }} aria-hidden="true">
      <path className="under" d={way} pathLength={1} /><path className="over" d={way} pathLength={1} />
    </svg>
  );
};

const same = (a: Box, b: Box) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.w - b.w) + Math.abs(a.h - b.h) < 2;

/** The ring goes around the part you can see. */
export const around = (element: Element): Box | null => {
  const { x, y, width, height } = element.getBoundingClientRect();
  const wide = innerWidth < 720 ? 9 : 14;
  const [left, top] = [Math.max(4, x - wide), Math.max(4, y - wide)];
  const box = { x: Math.round(left), y: Math.round(top), w: Math.round(Math.min(innerWidth - 4, x + width + wide) - left), h: Math.round(Math.min(innerHeight - 4, y + height + wide) - top) };
  // A ring around everything points at nothing.
  return box.w < 20 || box.h < 20 || box.w * box.h > innerWidth * innerHeight * 0.5 ? null : box;
};

/** Sticks to a thing on the page, also while the page moves. */
export const useAround = (find: (() => Element | null) | null) => {
  const [box, setBox] = useState<Box | null>(null);
  useEffect(() => {
    if (!find) return;
    let handle = 0;
    const follow = () => {
      handle = requestAnimationFrame(follow);
      const element = find();
      const next = element ? around(element) : null;
      setBox((old) => (old && next && same(old, next) ? old : next));
    };
    follow();
    return () => cancelAnimationFrame(handle);
  }, [find]);
  return find ? box : null;
};

/** Only a ring, for a place where somebody else already says what to do. */
export const Mark = ({ at, loud }: { at: string; loud?: boolean }) => {
  const find = useCallback(() => document.querySelector(at), [at]);
  const box = useAround(find);
  return <div className="tip-layer">{box && <Ring key={at} box={box} seed={at.length} loud={loud} />}</div>;
};
