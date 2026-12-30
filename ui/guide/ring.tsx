'use client';

import { useEffect, useState } from 'react';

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

/** What to touch: the thing itself. When it fills the screen, like three posters on a line, only its buttons. */
const core = (element: Element) => {
  const all = element.getBoundingClientRect();
  if (all.width * all.height < innerWidth * innerHeight * 0.45) return all;
  const parts = [...element.querySelectorAll('button')].map((button) => button.getBoundingClientRect()).filter(({ left, right, top, bottom }) => right > 0 && left < innerWidth && bottom > 0 && top < innerHeight);
  if (!parts.length) return all;
  const edge = (side: 'left' | 'top' | 'right' | 'bottom', most: (...of: number[]) => number) => most(...parts.map((part) => part[side]));
  return { left: edge('left', Math.min), top: edge('top', Math.min), right: edge('right', Math.max), bottom: edge('bottom', Math.max) };
};

/** The ring goes around the part you can see. In a list that scrolls, the rest hides behind its edge. */
export const around = (element: Element): Box | null => {
  let { left, top, right, bottom } = core(element);
  const wide = innerWidth < 720 ? 9 : 14;
  const list = element.closest('.scroll');
  if (list && list !== element) { const edge = list.getBoundingClientRect(); [top, bottom] = [Math.max(top, edge.top), Math.min(bottom, edge.bottom)]; }
  [left, top, right, bottom] = [Math.max(4, left - wide), Math.max(4, top - wide), Math.min(innerWidth - 4, right + wide), Math.min(innerHeight - 4, bottom + wide)];
  const box = { x: Math.round(left), y: Math.round(top), w: Math.round(right - left), h: Math.round(bottom - top) };
  // A ring around everything points at nothing.
  return box.w < 20 || box.h < 20 || box.w * box.h > innerWidth * innerHeight * 0.7 ? null : box;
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
