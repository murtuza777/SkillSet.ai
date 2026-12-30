'use client';

import { useEffect, useRef, type ReactNode } from 'react';

import type { Mission } from '@/game/types';

import { sound } from '../sound';
import type { App } from './use-app';

/** The client's phone with the app on it. The big buttons are real. `hint` makes one of them twitch. */
export const Phone = ({ mission, app: { screen, crash, press, on, down, broken, used, again }, hint, restart }: { mission: Mission; app: App; hint?: string | null; restart?: boolean }) => {
  const keys = screen?.buttons.filter(({ id }) => id !== 'fresh') ?? [];
  const signal = on.waiting || on.sending ? 1 : 4;
  return (
    <section className={`phone ${crash ? 'off' : ''} ${broken ? 'wrong' : ''}`} aria-label={`${mission.skin.place}, the ${mission.wording.it}`}>
      <header aria-hidden="true"><span>{screen?.clock ?? ' '}</span><i className="signal">{[1, 2, 3, 4].map((n) => <b key={n} className={n <= signal ? '' : 'gone'} />)}</i></header>
      <div className="glass">
        <h2>{mission.skin.place}</h2>
        <div className="said" aria-live="polite">
          {crash ? <p className="row bad">The {mission.wording.it} stopped. {crash}</p> : !screen ? <p className="row soft">Waking up</p> : (
            <>
              {screen.lines.map(({ text, right, tone }) => <p key={text} className={`row ${tone ?? ''}`}><span>{text}</span>{right && <b key={right}>{right}</b>}</p>)}
              {broken && <p className="alarm">{broken}</p>}
            </>
          )}
        </div>
        <div className={`keys n${keys.length}`}>
          {!crash && keys.map(({ id, label, off }) => <button type="button" key={id} disabled={off} className={`${down === id ? 'down' : ''} ${hint === id ? 'try' : ''}`} onClick={() => press(id)}>{label}</button>)}
          {restart && (used.length > 0 || crash) && <button type="button" className="over" onClick={() => { sound('back'); again(); }}>Start over</button>}
        </div>
      </div>
    </section>
  );
};

/** Rough conditions: bad wifi, a slow card company, a late hour. */
export const Levers = ({ mission, app: { on, lever, again, down }, only, restart = true, hint, children }: { mission: Mission; app: App; only?: string[]; restart?: boolean; hint?: string | null; children?: ReactNode }) => (
  <div className="levers" role="group" aria-label="Levers on the machine">
    {mission.levers.filter(({ id }) => !only || only.includes(id)).map(({ id, label, kind }) => (
      <button type="button" key={id} className={`lever ${kind === 'button' ? 'push' : ''} ${down === id ? 'down' : ''} ${hint === id ? 'try' : ''}`} {...(kind === 'switch' ? { role: 'switch', 'aria-checked': Boolean(on[id]) } : {})} onClick={() => lever(id, kind === 'switch' ? !on[id] : true)}><i aria-hidden="true" />{label}</button>
    ))}
    {children}
    {restart && <button type="button" className="lever plain" onClick={() => { sound('back'); again(); }}>Start over</button>}
  </div>
);

/** What the app wrote down, printed line by line. Every line really happened. */
export const Roll = ({ app: { screen, broken }, newestFirst }: { app: App; newestFirst: boolean }) => {
  const all = screen?.records.rows ?? [];
  const rows = (newestFirst ? [...all].reverse() : all).slice(-5);
  const count = useRef(0);
  useEffect(() => { if (all.length > count.current) sound('tick'); count.current = all.length; }, [all.length]);
  if (!rows.length) return null;
  return (
    <div className={`till-roll ${broken ? 'wrong' : ''}`}>
      <table>
        <thead className="sr"><tr>{screen!.records.head.map((cell) => <th key={cell}>{cell}</th>)}</tr></thead>
        <tbody>{rows.map((row, i) => <tr key={all.length - rows.length + i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
};
