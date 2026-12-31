'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

import { sound } from '../sound';
import { SoundWord } from './sound-word';

/** Everything you rarely need, behind one word. */
export const Menu = ({ children }: { children?: ReactNode }) => {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const word = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    box.current?.querySelector<HTMLElement>('.menu button, .menu a')?.focus({ preventScroll: true });
    const away = ({ target }: PointerEvent) => { if (!box.current?.contains(target as Node)) setOpen(false); };
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.stopPropagation(); setOpen(false); word.current?.focus(); } };
    window.addEventListener('pointerdown', away, true);
    window.addEventListener('keydown', key, true);
    return () => { window.removeEventListener('pointerdown', away, true); window.removeEventListener('keydown', key, true); };
  }, [open]);
  return (
    <div className="menu-box" ref={box}>
      <button ref={word} type="button" className="word" aria-expanded={open} onClick={() => { sound('tap'); setOpen(!open); }}>Menu</button>
      {open && <div className="menu" onClick={({ target }) => { if ((target as HTMLElement).closest('[data-close]')) setOpen(false); }}>{children}<SoundWord /><a className="word" href="/about">About the game</a></div>}
    </div>
  );
};
