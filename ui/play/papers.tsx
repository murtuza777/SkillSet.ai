'use client';

import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';

import { useStage } from '@/world/stage';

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

/** A paper that lands on the picture, or hangs small on the side until somebody wants to read it again. */
export const Clip = ({ open, n, name, onOpen, onClose, close = 'Pin it up', from = 'right', children, wide }: { open: boolean; n: number; name: string; onOpen: () => void; onClose: () => void; close?: string; from?: 'right' | 'left'; children: ReactNode; wide?: boolean }) => {
  useEffect(() => {
    if (!open) return;
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [open, onClose]);
  return (
    <div className={`clip ${open ? 'big' : 'small'} from-${from} ${wide ? 'wide' : ''}`} style={{ '--n': n } as CSSProperties}>
      <div className="in" aria-hidden={!open} inert={!open}>
        {children}
        {open && <button type="button" className="word put" onClick={() => { sound('paper'); onClose(); }}>{close}</button>}
      </div>
      {!open && <button type="button" className="grip" aria-label={`Read again: ${name}`} onClick={() => { sound('paper'); onOpen(); }} />}
    </div>
  );
};
