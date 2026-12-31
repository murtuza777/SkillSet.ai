'use client';

import { useEffect, useState, type ReactNode } from 'react';

import { useStage } from '@/world/stage';

import { Dock } from '../kit/dock';
import { Slab } from '../kit/slab';
import { sound } from '../sound';

/** Rows that come out of a printer one after another, with a tick for each. */
export const Print = ({ rows, slow = 170, fresh = true, children }: { rows: ReactNode[]; slow?: number; fresh?: boolean; children?: ReactNode }) => {
  const still = useStage((state) => state.still);
  const [count, setCount] = useState(fresh && !still ? 0 : rows.length);
  useEffect(() => {
    if (count >= rows.length) return;
    const timer = setTimeout(() => { sound('tick'); setCount(count + 1); }, count ? slow : 520);
    return () => clearTimeout(timer);
  }, [count, rows.length, slow]);
  return <ul className="printed">{rows.map((row, i) => <li key={i} className={i < count ? 'out' : ''}>{row}</li>)}{children}</ul>;
};

/** What something costs, in the same leaning bars as the power on top of the screen. */
export const Cost = ({ n }: { n: number }) => <span className="cost">{Array.from({ length: n }, (_, i) => <i key={i} aria-hidden="true" />)}{n} power</span>;

/** Somebody reads. While the paper is there, nothing else asks for anything. */
export const Paper = ({ label, onClose, close = 'Got it', wide, children }: { label: string; onClose: () => void; close?: string; wide?: boolean; children: ReactNode }) => {
  useEffect(() => {
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  return <Dock label={label} wide={wide} foot={<Slab tone="sun" size="small" onClick={() => { sound('paper'); onClose(); }}>{close}</Slab>}><div className="landing">{children}</div></Dock>;
};
