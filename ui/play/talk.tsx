'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

import { happen, type CrewName, type Person } from '@/world/stage';

import { Say } from '../kit/say';
import { sound } from '../sound';
import { soon } from '../sound/speech';

export interface Line {
  by: Person | CrewName | 'sana';
  text: string;
  /** Only needed when nobody can see who talks. */
  name?: string | boolean;
  /** Stays on the picture until somebody says something else. */
  stay?: boolean;
}

/** One place for everything people say: one line at a time, then the picture is free again. */
export const useTalk = (first: Line[] = []) => {
  const [lines, setLines] = useState(first);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const now = lines[0] as Line | undefined;
  useEffect(() => () => clearTimeout(timer.current), []);
  const say = useCallback((...next: Line[]) => { clearTimeout(timer.current); setLines(next); }, []);
  useEffect(() => { soon(lines); }, [lines]);
  /** The voice is finished. The line stays a moment longer, because hands are busy with the machine here. */
  const said = () => {
    clearTimeout(timer.current);
    if (now?.stay && lines.length === 1) return;
    timer.current = setTimeout(() => setLines((all) => all.slice(1)), lines.length > 1 ? 350 : 1100);
  };
  return { say, now, talk: <div className="talk" data-more={lines.length > 1 ? '' : undefined}>{now && <Say key={now.by + now.text} by={now.by} text={now.text} name={now.name} onSaid={said} />}</div> };
};

/** A word that hits the picture, letter by letter, and shakes the camera. */
export const Slam = ({ children: text, tone = 'sun', stay = 1700, onGone, note }: { children: string; tone?: 'sun' | 'blue' | 'tomato'; stay?: number; onGone?: () => void; note?: ReactNode }) => {
  const gone = useRef(onGone);
  useEffect(() => { gone.current = onGone; }, [onGone]);
  useEffect(() => {
    sound('slam', 2);
    happen('shake', 0.55);
    const timer = setTimeout(() => gone.current?.(), stay);
    return () => clearTimeout(timer);
  }, [stay, text]);
  return (
    <div className={`hit-word ${tone}`} style={{ '--stay': `${stay}ms` } as CSSProperties} role="status">
      <i className="burst" aria-hidden="true" />
      <p className="shout"><span className="sr">{text}</span><span aria-hidden="true">{text.split(' ').map((word, w) => <b key={w}>{[...word].map((letter, i) => <i key={i} style={{ '--n': i + w * 3 } as CSSProperties}>{letter}</i>)}</b>)}</span></p>
      {note}
    </div>
  );
};
