'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { activeChecks, COST, foundBy, MAX_QUESTIONS } from '@/game/play';
import { happen, useStage } from '@/world/stage';

import { Heading } from '../kit/heading';
import { Receipt } from '../kit/paper';
import { Slab, Slabs } from '../kit/slab';
import { useShot } from '../kit/use-shot';
import { music, sound } from '../sound';
import { NOTED } from './desk';
import { useNudge, useStuck } from './hints';
import { bugIn, type SceneProps } from './kit';
import { Clip, Cost, Print } from './papers';
import { Levers, Phone, Roll } from './phone';
import { useTalk } from './talk';
import { Tape } from './tape';
import { keepTrick, useTrick } from './trick';
import { useApp } from './use-app';

/** What each trip is good for. The same three trips in every kind of job. */
const FINDS: Record<string, string> = { log: 'Facts. What was written down?', mail: 'What did people see?', compare: 'What was different then?' };

/** The hunt. The client's own code runs on the table, and the player makes it go wrong. */
export const Plan = ({ mission, play, move, before }: SceneProps) => {
  const { client } = mission.skin;
  const trick = useTrick(play.id);
  const drawn = useStage(({ works, ready }) => works && ready);
  const [away, setAway] = useState<string | null>(null);
  const [reading, setReading] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  /** On a phone there is only room for one of the two. */
  const [hand, setHand] = useState<'app' | 'scout'>('app');
  const { say, now, talk } = useTalk(play.jobs.length || trick ? [] : [{ by: 'quill', name: true, text: mission.wording.sure }, { by: 'scout', name: true, text: 'Go on. Make it go wrong.' }]);

  const app = useApp(mission, mission.files, 'before', (what, how, steps) => {
    keepTrick(play.id, steps, what);
    setHand('app');
    setReading(null);
    happen('act', { who: 'quill', what: 'hide' });
    // What went wrong by hand is on Ledger's list from now on.
    const found = foundBy(mission, steps.map(({ id }) => id), before);
    const fresh = Object.keys(found).some((id) => !activeChecks(mission, play).some((check) => check.id === id));
    say({ by: 'scout', name: true, text: what, stay: true }, ...(fresh ? [{ by: 'ledger' as const, name: true, text: NOTED }] : []));
    move({ type: 'broke', what, how, found });
  });
  const { broken } = app;
  const nudge = useNudge(mission, app, play.seed, !away && !reading && !play.jobs.length);
  const stuck = useStuck(26, !broken && !trick && !play.jobs.length && !away);
  useEffect(() => { if (stuck) say({ by: 'sana', name: true, text: mission.sana.plan }); }, [stuck, mission, say]);
  useEffect(() => { music(broken ? 'tense' : 'studio'); }, [broken]);

  useShot({
    place: 'studio', shot: 'machine', power: true, scoutAway: away !== null, bug: bugIn(mission, play, broken ? 'out' : 'hidden'),
    moods: { scout: away ? 'busy' : 'sure', quill: broken ? 'doubt' : 'sure', ledger: 'sure' },
  });

  const trip = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(trip.current), []);
  const send = (id: string) => {
    if (away) return;
    setAway(id);
    setReading(null);
    happen('scout', 'leave');
    sound('swoosh');
    trip.current = setTimeout(() => {
      setAway(null);
      setFresh(id);
      setReading(id);
      setHand('app');
      happen('scout', 'back');
      sound('paper');
      move({ type: 'scout', id });
    }, 1600);
  };
  const close = useCallback(() => setReading(null), []);

  const open = mission.scout.filter(({ id }) => !play.jobs.includes(id));
  const found = play.jobs.length > 0 || trick !== null;
  const questions = MAX_QUESTIONS - play.asked.length;

  return (
    <div className={`scene hunt show-${hand}`}>
      <Heading className="sr">Make it go wrong yourself</Heading>
      <Tape mission={mission} />

      <div className="wall">
        {play.jobs.map((id, i) => {
          const job = mission.scout.find((one) => one.id === id)!;
          return (
            <Clip key={id} n={i} name={job.label} open={reading === id} onOpen={() => setReading(id)} onClose={close}>
              <Receipt title={job.label} tilt={-1.4}>
                <p>{job.report}</p>
                {job.rows && <Print fresh={fresh === id} rows={job.rows.map((row) => <span key={row.join()} className="cells">{row.map((cell, j) => <b key={j} className={cell === 'wrong' ? 'bad' : ''}>{cell}</b>)}</span>)} />}
              </Receipt>
            </Clip>
          );
        })}
      </div>

      <section className="scouting" data-over aria-label="Scout">
        <h2 className="plate who-scout">{away ? 'Scout is out there' : open.length ? 'Send Scout' : 'Scout found it all'}</h2>
        {open.length > 0 && (
          <Slabs from="left" label="Send Scout out to look for something">
            {open.map(({ id, label }) => <Slab key={id} size="small" disabled={away !== null} aria-pressed={away === id} onClick={() => send(id)} more={FINDS[id]}>{label}<Cost n={COST.scout} /></Slab>)}
          </Slabs>
        )}
        {questions > 0 && <Slab tone="back" size="small" className="ask-again" disabled={away !== null} onClick={() => move({ type: 'go', scene: 'meet' })}>Ask {client.name} again</Slab>}
      </section>

      <div className="hands" data-over>
        <Phone mission={mission} app={app} hint={nudge} restart />
        <Roll app={app} newestFirst={mission.family !== 'twice'} />
      </div>

      <div className="bench" data-over>
        {now && talk}
        <Levers mission={mission} app={app} hint={nudge} restart={false}>
          {broken && drawn && <button type="button" className="lever plain slow" onClick={() => { sound('whirr'); happen('again', null); }}>Again, slowly</button>}
        </Levers>
      </div>

      <div className="go" data-over>
        <Slab className="swap" size="small" aria-pressed={hand === 'scout'} onClick={() => setHand(hand === 'app' ? 'scout' : 'app')}>{hand === 'app' ? 'Send Scout' : `The ${mission.wording.it}`}</Slab>
        <Slab tone={found ? 'sun' : 'ink'} disabled={away !== null} onClick={() => move({ type: 'go', scene: 'brief' })} more="Say what you know">Brief Quill</Slab>
      </div>
    </div>
  );
};
