'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

import type { Mission, Screen } from '@/game/types';

import { sound } from '../sound';
import type { App } from './use-app';

type Knob = NonNullable<Screen['knobs']>[number];

/** What goes in. Touch a line and it changes to the next value that makes sense. */
const Knobs = ({ knobs, press, down, hint, busy }: { knobs: Knob[]; press: (id: string) => void; down: string | null; hint?: string | null; busy: boolean }) => (
  <div className={`knobs n${knobs.length}`} role="group" aria-label="What goes in">
    {knobs.map(({ id, label, value, rows, fixed }) => {
      const more = rows ? Number(value) - rows.length : 0;
      const inside = (
        <>
          <span className="name">{label}</span>
          {rows && !rows.length ? <b>nobody</b> : <b>{value}</b>}
          {rows && rows.length > 0 && <span className="rows">{rows.map((row, i) => <i key={i}>{row}</i>)}{more > 0 && <i>and {more} more</i>}</span>}
        </>
      );
      const look = `${rows ? 'many' : ''} ${value.length > 12 || label.length + value.length > 30 ? 'wide' : ''}`;
      return fixed
        ? <div key={id} className={`knob stays ${look}`}>{inside}</div>
        : <button key={id} type="button" className={`knob ${look} ${down === id ? 'down' : ''} ${hint === id ? 'try' : ''}`} disabled={busy} title="Change it" onClick={() => press(id)}>{inside}<em aria-hidden="true" /><span className="sr">Change it</span></button>;
    })}
  </div>
);

/** What every step made of it. Where there is no room for the roll of paper, it lies in here. */
const Made = ({ rows }: { rows: string[][] }) => <ol className="by-step" aria-label="What every step made">{rows.map(([step, text]) => <li key={step}><b>{step}</b><span>{text}</span></li>)}</ol>;

/** The client's phone with the app on it. The big buttons are real. `hint` makes one of them twitch. */
export const Phone = ({ mission, app: { screen, crash, press, on, down, broken, used, again }, hint, restart }: { mission: Mission; app: App; hint?: string | null; restart?: boolean }) => {
  const keys = screen?.buttons.filter(({ id }) => id !== 'fresh') ?? [];
  const signal = on.waiting || on.sending ? 1 : 4;
  const knobs = (!crash && screen?.knobs) || [];
  const made = (knobs.length && screen?.records.rows) || [];
  // While it works, small screens follow the steps. A touch brings the other side back.
  const [input, setInput] = useState(false);
  const steps = made.length > 0 && !input;
  const touch = (id: string) => { setInput(false); press(id); };
  return (
    <section className={`phone ${knobs.length ? 'any' : ''} ${steps ? 'on-steps' : ''} ${crash ? 'off' : ''} ${broken ? 'wrong' : ''}`} aria-label={`${mission.skin.place}, the ${mission.wording.it}`}>
      <header aria-hidden="true"><span>{screen?.clock ?? ' '}</span><i className="signal">{[1, 2, 3, 4].map((n) => <b key={n} className={n <= signal ? '' : 'gone'} />)}</i></header>
      <div className="glass">
        <h2>{mission.skin.place}</h2>
        {knobs.length > 0 && <p className="soft now">{screen?.lines[0]?.text}</p>}
        {made.length > 0 && <div className="sides">{['What goes in', 'Every step'].map((name, i) => <button type="button" key={name} aria-pressed={steps === (i > 0)} onClick={() => { sound('tap'); setInput(!i); }}>{name}</button>)}</div>}
        {made.length > 0 && <Made rows={made} />}
        {knobs.length > 0 && <Knobs knobs={knobs} press={press} down={down} hint={hint} busy={keys.some(({ off }) => off)} />}
        <div className="said" aria-live="polite">
          {crash ? <p className="row bad">The {mission.wording.it} stopped. {crash}</p> : !screen ? <p className="row soft">Waking up</p> : (
            <>
              {knobs.length > 0 && screen.lines.length < 2 && !broken && <p className="row soft">Nothing came out yet.</p>}
              {screen.lines.slice(knobs.length ? 1 : 0).map(({ text, right, tone }) => <p key={text} className={`row ${tone ?? ''}`}><span>{text}</span>{right && <b key={right}>{right}</b>}</p>)}
              {broken && <p className="alarm">{broken}</p>}
            </>
          )}
        </div>
        <div className={`keys n${keys.length}`}>
          {!crash && keys.map(({ id, label, off }) => <button type="button" key={id} disabled={off} className={`${down === id ? 'down' : ''} ${hint === id ? 'try' : ''}`} onClick={() => touch(id)}>{label}</button>)}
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
  // Steps come one after the other: read them from the top.
  const rows = (newestFirst && !screen?.knobs ? [...all].reverse() : all).slice(-5);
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
