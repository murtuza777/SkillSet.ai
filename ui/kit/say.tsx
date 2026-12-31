'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import { setStage, type CrewName, type Person } from '@/world/stage';

import { speak } from '../sound/speech';
import { beats } from './beats';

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

/** How long somebody needs to read it, when no voice reads it to them. */
const reading = (text: string) => 700 + text.length * 26;

/**
 * Somebody says something. The words appear with their voice, a little ahead of it. A click or Space shows
 * the rest at once and stops the voice, and one more goes on. `name` is only needed when you can not see who talks.
 * `onDone`: all words are there, so buttons may come. `onSaid`: the voice is finished too, or there was
 * time to read, so the next line may come. `kept`: what they said before and you still need, in small above it.
 */
export const Say = ({ by, text, name, kept, voice = true, onDone, onSaid, className = '' }: { by: Person | CrewName | 'sana' | 'bug' | 'speaker'; text: string; name?: boolean | string; kept?: string; voice?: boolean; onDone?: () => void; onSaid?: () => void; className?: string }) => {
  const [narrow, setNarrow] = useState(false);
  const broken = useMemo(() => lines(text, narrow ? 28 : 34), [text, narrow]);
  // The count belongs to a sentence, so a new sentence starts at nothing.
  const [shown, setShown] = useState({ text: '', count: 0 });
  const count = shown.text === text ? shown.count : 0;
  const tell = useRef({ onDone, onSaid });
  useEffect(() => { tell.current = { onDone, onSaid }; }, [onDone, onSaid]);
  /** Shows everything now. */
  const skip = useRef(() => {});

  useEffect(() => {
    const small = matchMedia('(max-width: 720px), (max-height: 540px)');
    const look = () => setNarrow(small.matches);
    look();
    small.addEventListener('change', look);
    return () => small.removeEventListener('change', look);
  }, []);

  useEffect(() => {
    const talk = voice ? speak(by, text) : null;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const plan = calm ? text.split(/\s+/).map(() => 0) : beats(text, talk?.seconds ?? null);
    const start = performance.now();
    let n = 0;
    let read: ReturnType<typeof setTimeout> | undefined;
    // While the voice still speaks these words, the next line has to wait for it.
    let spoken = Boolean(talk?.seconds);
    let over = false, told = false;
    const said = (ms: number) => { clearTimeout(read); if (!told) read = setTimeout(() => { told = true; tell.current.onSaid?.(); }, ms); };
    const all = () => {
      if (over) return;
      over = true;
      clearInterval(timer);
      setShown({ text, count: plan.length });
      if (!spoken) said(reading(text));
      tell.current.onDone?.();
    };
    const next = () => {
      const passed = performance.now() - start;
      while (n < plan.length && plan[n] <= passed) n++;
      if (n >= plan.length) all();
      else setShown({ text, count: n });
    };
    const timer = setInterval(next, calm ? 0 : 40);
    const face = by !== 'sana' && by !== 'you' && by !== 'bug' && by !== 'speaker';
    if (face) setStage({ talking: by });
    let gone = false;
    void talk?.done.then((heard) => {
      if (gone) return;
      if (face) setStage({ talking: null });
      if (spoken && heard) { all(); said(250); }
      // Stopped, or never started: then the eyes need their time.
      else if (spoken) { spoken = false; if (over) said(reading(text)); }
    });
    skip.current = () => {
      const again = over;
      spoken = false;
      talk?.stop();
      // The first click shows all words, the next one goes on.
      if (again) said(0); else all();
    };
    return () => { gone = true; clearInterval(timer); clearTimeout(read); talk?.stop(); if (face) setStage({ talking: null }); };
  }, [by, text, voice]);

  useEffect(() => {
    const key = (event: KeyboardEvent) => { if (event.key === ' ' && event.target === document.body) { event.preventDefault(); skip.current(); } };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  let n = 0;
  const label = typeof name === 'string' ? name : name ? NAMES[by] ?? by : '';
  return (
    <div className={`say ${by} ${className}`} onClick={() => skip.current()}>
      <p className="sr" aria-live="polite">{label && `${label}: `}{text}</p>
      <div aria-hidden="true">
        {label && <span className="name">{label}</span>}
        {kept && <span className="kept">{kept}</span>}
        {broken.map((words, i) => <span className="line" key={i}>{words.map((word, j) => <i key={j} className={n++ < count ? 'on' : ''}>{word} </i>)}</span>)}
      </div>
    </div>
  );
};
