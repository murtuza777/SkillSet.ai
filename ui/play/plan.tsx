'use client';

import { FileSearch } from 'lucide-react';
import { useState } from 'react';

import { COST } from '@/game/play';

import { Button, Heading, Sana, Studio, Thinking } from '../bits';
import { sound } from '../sound';
import type { SceneProps } from './kit';

const Rows = ({ rows }: { rows: string[][] }) => <div className="receipts">{rows.map((row, i) => <pre key={i}>{row.join('\n')}</pre>)}</div>;

export const Plan = ({ mission, play, move }: SceneProps) => {
  const [busy, setBusy] = useState<string | null>(null);
  const open = mission.scout.filter(({ id }) => !play.jobs.includes(id));
  const send = (id: string) => {
    setBusy(id);
    setTimeout(() => { setBusy(null); sound('paper'); move({ type: 'scout', id }); }, 1100);
  };
  return (
    <>
      <Studio moods={{ scout: busy ? 'busy' : 'sure' }} />
      <div className="scene plan">
        <section className="bubble from-scout">
          <b className="who mint">Scout</b>
          <Heading level="h2">{play.jobs.length ? 'Anything else?' : 'Where should I look first?'}</Heading>
          {busy ? <Thinking>Looking</Thinking> : open.length ? (
            <div className="list">{open.map(({ id, label }) => <button type="button" key={id} onClick={() => send(id)}><FileSearch aria-hidden="true" />{label}<em>{COST.scout} power</em></button>)}</div>
          ) : <p>That is all I can find tonight.</p>}
          <div className="row">
            <Button tone={play.jobs.length ? 'sun' : 'quiet'} disabled={Boolean(busy)} onClick={() => move({ type: 'go', scene: 'brief' })}>{play.jobs.length ? 'Brief Quill' : 'Skip this, brief Quill'}</Button>
          </div>
        </section>
        <div className="reports" aria-live="polite">
          {play.jobs.map((id) => {
            const job = mission.scout.find((one) => one.id === id)!;
            return <article key={id} className="card report"><b>{job.label}</b><p>{job.report}</p>{job.rows && <Rows rows={job.rows} />}</article>;
          })}
        </div>
        <Sana>{mission.sana.plan}</Sana>
      </div>
    </>
  );
};
