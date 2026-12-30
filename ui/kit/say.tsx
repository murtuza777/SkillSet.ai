'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import { setStage, type CrewName, type Person } from '@/world/stage';

import { babble } from '../sound';

const NAMES: Partial<Record<string, string>> = { scout: 'Scout', quill: 'Quill', ledger: 'Ledger', sana: 'Sana, on the radio', you: 'You' };

/** Breaks a sentence into lines of about the same length. */
export const lines = (text: string, most: number) => {
  const all: string[][] = [[]];
  for (const word of text.split(/\s+/)) {
    const line = all.at(-1)!;
    if (line.length && [...line, word].join(' ').length > most) all.push([word]);
    else line.push(word);
  }
  return all;
};

/**
 * Somebody says something. The words appear with their voice. A click or Space shows the rest at once.
 * `name` is only needed when you can not see who talks.
 */
export const Say = ({ by, text, name, voice = true, onDone, className = '' }: { by: Person | CrewName | 'sana'; text: string; name?: boolean | string; voice?: boolean; onDone?: () => void; className?: string }) => {
  const [narrow, setNarrow] = useState(false);
  const broken = useMemo(() => lines(text, narrow ? 28 : 34), [text, narrow]);
  const total = useMemo(() => text.split(/\s+/).length, [text]);
  // The count belongs to a sentence, so a new sentence starts at nothing.
  const [shown, setShown] = useState({ text: '', count: 0 });
  const count = shown.text === text ? shown.count : 0;
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; }, [onDone]);

  useEffect(() => {
    const small = matchMedia('(max-width: 720px)');
    const look = () => setNarrow(small.matches);
    look();
    small.addEventListener('change', look);
    return () => small.removeEventListener('change', look);
  }, []);

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const soon = setTimeout(() => { setShown({ text, count: total }); done.current?.(); }, 0);
      return () => clearTimeout(soon);
    }
    const hush = voice ? babble(by, text) : () => undefined;
    if (by !== 'sana' && by !== 'you') setStage({ talking: by });
    let n = 0;
    const timer = setInterval(() => {
      n++;
      setShown({ text, count: n });
      if (n >= total) { clearInterval(timer); setStage({ talking: null }); done.current?.(); }
    }, 88);
    return () => { clearInterval(timer); hush(); setStage({ talking: null }); };
  }, [by, text, total, voice]);

  const all = () => { if (count < total) { setShown({ text, count: total }); done.current?.(); } };
  useEffect(() => {
    const key = (event: KeyboardEvent) => { if (event.key === ' ' && event.target === document.body) { event.preventDefault(); all(); } };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  let n = 0;
  const label = typeof name === 'string' ? name : name ? NAMES[by] ?? by : '';
  return (
    <div className={`say ${by} ${className}`} onClick={all}>
      <p className="sr" aria-live="polite">{label && `${label}: `}{text}</p>
      <div aria-hidden="true">
        {label && <span className="name">{label}</span>}
        {broken.map((words, i) => <span className="line" key={i}>{words.map((word, j) => <i key={j} className={n++ < count ? 'on' : ''}>{word} </i>)}</span>)}
      </div>
    </div>
  );
};
