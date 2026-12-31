'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { activeChecks, COST, foundBy, MAX_QUESTIONS } from '@/game/play';
import { happen, useStage } from '@/world/stage';

import { Dock } from '../kit/dock';
import { Heading } from '../kit/heading';
import { Receipt } from '../kit/paper';
import { Slab, Slabs } from '../kit/slab';
import { useShot } from '../kit/use-shot';
import { music, sound } from '../sound';
import { NOTED } from './desk';
import { useNudge, useStuck } from './hints';
import { bugIn, type SceneProps } from './kit';
import { Cost, Paper, Print } from './papers';
import { Levers, Phone } from './phone';
import { useTalk } from './talk';
import { Tape } from './tape';
import { keepTrick, useTrick } from './trick';
import { useApp } from './use-app';

/** What each trip is good for, in the jobs we wrote. In a made-up job the places are made up too, and these words do not fit them. */
const FINDS: Record<string, string> = { log: 'Facts. What was written down?', mail: 'What did people see?', compare: 'What was different then?' };

/** The hunt. The client's own code runs on the table, and the player makes it go wrong. */
export const Plan = ({ mission, play, move, before }: SceneProps) => {
  const { client } = mission.skin;
  const trick = useTrick(play.id);
  const drawn = useStage(({ works, ready }) => works && ready);
  const [away, setAway] = useState<string | null>(null);
  const [reading, setReading] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  /** One thing at a time: the app, or where Scout may look. */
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
  /** The first press is only a press. After it there is something to change, and more ways to go on. */
  const warm = found || app.used.length > 0;
  const paper = reading ? mission.scout.find(({ id }) => id === reading) : undefined;
  const brief = <Slab key="brief" size="small" tone={found ? 'sun' : 'ink'} disabled={away !== null} onClick={() => move({ type: 'go', scene: 'brief' })}>Brief Quill</Slab>;

  return (
    <div className="scene hunt">
      <Heading className="sr">Make it go wrong yourself</Heading>
      <Tape mission={mission} />
      {now && !paper && talk}

      {paper ? (
        <Paper onClose={close} label="What Scout found">
          <Receipt title={paper.label} tilt={-1}>
            <p>{paper.report}</p>
            {paper.rows && <Print fresh={fresh === paper.id} rows={paper.rows.map((row) => <span key={row.join()} className="cells">{row.map((cell, j) => <b key={j} className={cell === 'wrong' ? 'bad' : ''}>{cell}</b>)}</span>)} />}
          </Receipt>
        </Paper>
      ) : hand === 'scout' || away ? (
        <Dock label="Scout" foot={<><Slab tone="back" size="small" disabled={away !== null} onClick={() => setHand('app')}>Back</Slab>{found && brief}</>}>
          <h2 className="plate who-scout">{away ? 'Scout is out there' : open.length ? 'Where should Scout look?' : 'Scout found it all'}</h2>
          <Slabs label="Places where Scout can look">
            {[
              ...mission.scout.map(({ id, label }) => (open.some((one) => one.id === id)
                ? <Slab key={id} size="small" disabled={away !== null} aria-pressed={away === id} onClick={() => send(id)} more={mission.family === 'case' ? undefined : FINDS[id]}>{label}<Cost n={COST.scout} /></Slab>
                : <Slab key={id} size="small" className="read-one" disabled={away !== null} onClick={() => setReading(id)} more="Read it again">{label}</Slab>)),
              questions > 0 && <Slab key="ask" size="small" disabled={away !== null} onClick={() => move({ type: 'go', scene: 'meet' })} more={questions === 1 ? 'One question left' : `${questions} questions left`}>{`Ask ${client.name} again`}</Slab>,
            ]}
          </Slabs>
        </Dock>
      ) : (
        <Dock label={`The ${mission.wording.it}, and what you can change`} foot={warm && <><Slab size="small" onClick={() => setHand('scout')}>Send Scout</Slab>{brief}</>}>
          <Phone mission={mission} app={app} hint={nudge} restart />
          {warm && (broken
            ? drawn && <div className="levers"><button type="button" className="lever plain slow" onClick={() => { sound('whirr'); happen('again', null); }}>Again, slowly</button></div>
            : <Levers mission={mission} app={app} hint={nudge} />)}
        </Dock>
      )}
    </div>
  );
};
