'use client';

import { RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { openApp } from '@/game/box';
import type { CodeFile, Mission, Screen } from '@/game/types';

/** The client's real app, running in the locked box. The player can use it and break it. */
export const AppPhone = ({ mission, files, onBroken }: { mission: Mission; files: CodeFile[]; onBroken: (what: string, how: string) => void }) => {
  const [screen, setScreen] = useState<Screen | null>(null);
  const [crash, setCrash] = useState('');
  const [on, setOn] = useState<Record<string, boolean>>({});
  const [run, setRun] = useState(0);
  const app = useRef<ReturnType<typeof openApp> | null>(null);
  const used = useRef<string[]>([]);
  const tell = useRef(onBroken);
  useEffect(() => { tell.current = onBroken; }, [onBroken]);

  useEffect(() => {
    used.current = [];
    app.current = openApp(mission, files, {
      screen: (next) => { setScreen(next); if (next.broken) tell.current(next.broken, used.current.join('+') || 'by hand'); },
      crash: (why) => { setCrash(why); tell.current(`The app stopped: ${why}`, 'crash'); },
    });
    return () => app.current?.close();
  }, [mission, files, run]);

  const again = () => { setScreen(null); setCrash(''); setOn({}); setRun(run + 1); };
  const press = (id: string) => { if (!used.current.includes(id)) used.current.push(id); app.current?.press(id); };
  const lever = (id: string, value: boolean) => {
    if (!used.current.includes(id)) used.current.push(id);
    setOn({ ...on, [id]: value });
    app.current?.lever(id, value);
  };

  return (
    <section className="phone-set" aria-label="Try the app yourself">
      <div className={`phone ${screen?.broken || crash ? 'broken' : ''}`}>
        <header><b>{mission.skin.place}</b><span>{screen?.clock.slice(0, 9)}</span></header>
        <div className="glass">
          {crash ? <p className="bad">The app stopped. {crash}</p> : !screen ? <p className="soft">Starting...</p> : (
            <>
              <div aria-live="polite">
                {screen.lines.map(({ text, right, tone }, i) => <p key={i} className={`line ${tone ?? ''}`}><span>{text}</span>{right && <b>{right}</b>}</p>)}
                {screen.broken && <p className="alarm">{screen.broken}</p>}
              </div>
              <div className="keys">{screen.buttons.map(({ id, label, off }) => <button type="button" key={id} disabled={off} onClick={() => press(id)}>{label}</button>)}</div>
            </>
          )}
        </div>
      </div>
      <div className="levers">
        {mission.levers.map(({ id, label, kind }) => kind === 'switch' ? (
          <button type="button" key={id} role="switch" aria-checked={Boolean(on[id])} onClick={() => lever(id, !on[id])}>{label}<i aria-hidden="true" /></button>
        ) : <button type="button" key={id} onClick={() => lever(id, true)}>{label}</button>)}
        <button type="button" onClick={again}><RotateCcw aria-hidden="true" />Start over</button>
      </div>
      {screen && screen.records.rows.length > 0 && (
        <table className="records"><thead><tr>{screen.records.head.map((cell) => <th key={cell}>{cell}</th>)}</tr></thead><tbody>{screen.records.rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}</tbody></table>
      )}
    </section>
  );
};
