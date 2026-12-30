'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import type { FieldId } from '@/game/fields';

import { Letter } from '../kit/paper';
import { Slab } from '../kit/slab';
import { sound } from '../sound';
import { save, useSaved } from '../store';
import { helpFor, stopAt, type HelpFlow } from './help-text';

import '@/app/css/guide.css';

export interface HelpAt { flow: HelpFlow; scene: string; field?: FieldId }

/** What to do on this very screen, on a job slip. */
const Slip = ({ flow, scene, field, onClose }: HelpAt & { onClose: () => void }) => {
  const id = useId();
  const box = useRef<HTMLElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const tips = useSaved()?.tips ?? true;
  const help = helpFor(flow, scene, field)!;
  const line = stopAt(flow, scene);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });

  useEffect(() => {
    title.current?.focus({ preventScroll: true });
    // The game behind it keeps its hands off the keyboard while somebody reads.
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); close.current(); return; }
      if (event.key === 'Tab') {
        const all = [...(box.current?.querySelectorAll<HTMLElement>('button:not([tabindex]), a') ?? [])];
        const [first, last] = [all[0], all.at(-1)];
        const inside = box.current?.contains(document.activeElement);
        if (!inside || (event.shiftKey ? document.activeElement === first || document.activeElement === title.current : document.activeElement === last)) { event.preventDefault(); (event.shiftKey ? last : first)?.focus(); }
        return;
      }
      event.stopPropagation();
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, []);

  return createPortal(
    <div className="help">
      <button type="button" className="away" tabIndex={-1} aria-label="Back to the game" onClick={onClose} />
      <section ref={box} role="dialog" aria-modal="true" aria-labelledby={id}>
        <Letter tilt={-1.1}>
          <h2 id={id} ref={title} tabIndex={-1}>{help.goal}</h2>
          <ul>{help.can.map((text) => <li key={text}>{text}</li>)}</ul>
          <p className="good"><b>A good choice</b>{help.good}</p>
          {flow === 'job' && scene !== 'dark' && scene !== 'code' && scene !== 'later' && <p className="legend"><span className="bars" aria-hidden="true"><i /><i /><i /></span>These bars are power. Robots need it to work.</p>}
          {line && <ol className="slip" aria-label="The way through this job">{line.route.map(({ name }, i) => <li key={name} className={i < line.at ? 'done' : i === line.at ? 'here' : ''} aria-current={i === line.at ? 'step' : undefined}>{name}</li>)}</ol>}
        </Letter>
        <div className="help-end">
          <Slab size="small" onClick={onClose}>Back to the game</Slab>
          <button type="button" className="word" aria-pressed={tips} aria-label="Tips from Scout" onClick={() => { sound('tap'); save(tips ? { tips: false } : { tips: true, taught: [] }); }}><span className="strike">Tips</span></button>
          <a className="word" href="/about">About</a>
        </div>
      </section>
    </div>,
    document.body,
  );
};

/** Always there, on every screen: what is this, what can I do, what is a good choice? */
export const HelpWord = (at: HelpAt) => {
  const [open, setOpen] = useState(false);
  const word = useRef<HTMLButtonElement>(null);
  if (!helpFor(at.flow, at.scene, at.field)) return null;
  const close = () => { setOpen(false); sound('back'); word.current?.focus({ preventScroll: true }); };
  return (
    <>
      <button ref={word} type="button" className="word help-word" aria-haspopup="dialog" aria-expanded={open} onClick={() => { sound('paper'); setOpen(true); }}><span className="long">What do I do?</span><span className="short">Help</span></button>
      {open && <Slip {...at} onClose={close} />}
    </>
  );
};
