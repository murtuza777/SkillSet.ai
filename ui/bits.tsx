'use client';

import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { useEffect, useRef } from 'react';

import { sound } from './sound';
import sprites from './sprites.json';

export const art = (name: string) => `/art/${name}.webp`;

type Tone = 'sun' | 'quiet' | 'dark' | 'red' | 'green';

export const Button = ({ tone = 'sun', className = '', onClick, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone }) => (
  <button type="button" className={`btn ${tone} ${className}`} onClick={(event) => { sound('tap'); onClick?.(event); }} {...rest} />
);

/** Moves the keyboard and screen readers to the new scene. */
export const Heading = ({ children, level: Tag = 'h1', className }: { children: ReactNode; level?: 'h1' | 'h2'; className?: string }) => {
  const here = useRef<HTMLHeadingElement>(null);
  useEffect(() => { here.current?.focus({ preventScroll: true }); }, []);
  return <Tag ref={here} tabIndex={-1} className={className}>{children}</Tag>;
};

export type Crew = 'scout' | 'quill' | 'ledger';
export type Mood = 'sure' | 'busy' | 'doubt' | 'off';
export const CREW: Record<Crew, { name: string; job: string }> = {
  scout: { name: 'Scout', job: 'Finds things out' },
  quill: { name: 'Quill', job: 'Writes the code' },
  ledger: { name: 'Ledger', job: 'Runs the checks' },
};

const place = (who: keyof typeof sprites) => Object.fromEntries(Object.entries(sprites[who]).map(([key, value]) => [key, `${value}%`]));

/** The studio at night, with the crew standing in it. */
export const Studio = ({ moods = {}, dark = false, blur = false, children }: { moods?: Partial<Record<Crew, Mood>>; dark?: boolean; blur?: boolean; children?: ReactNode }) => (
  <div className={`stage-wrap ${blur ? 'blur' : ''}`}>
    <div className="stage">
      <img className="room" src={art(dark ? 'studio-dark' : 'studio')} alt="" />
      {(['scout', 'quill', 'ledger'] as const).map((who) => (
        <img key={who} className={`sprite ${dark ? 'asleep' : moods[who] ?? 'sure'}`} style={place(who)} src={art(`s-${who}-${dark ? 'off' : moods[who] ?? 'sure'}`)} alt="" />
      ))}
      <img className={`sprite you ${dark ? 'dim' : ''}`} style={place('you')} src={art('s-you')} alt="" />
      {children}
    </div>
  </div>
);

export const Face = ({ who, className = '' }: { who: string; className?: string }) => <img className={`face ${className}`} src={art(`p-${who}`)} alt="" />;

export const Stars = ({ got, of = 3 }: { got: number; of?: number }) => (
  <span className="pips" role="img" aria-label={`${got} of ${of}`}>
    {Array.from({ length: of }, (_, i) => <i key={i} className={i < got ? 'on' : ''} />)}
  </span>
);

export const Thinking = ({ children }: { children: ReactNode }) => (
  <p className="thinking" role="status">{children}<span aria-hidden="true"><i /><i /><i /></span></p>
);

export const Sana = ({ children }: { children: ReactNode }) => (
  <aside className="card sana"><b>A question from Sana</b><p>{children}</p></aside>
);
