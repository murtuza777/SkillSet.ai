'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { PARTS, type Part, type Play } from '@/game/play';
import { complaints, count, reach } from '@/game/rollout';
import { shuffle } from '@/game/text';
import { happen, setStage } from '@/world/stage';

import { Heading } from '../kit/heading';
import { Note } from '../kit/paper';
import { Slab, Slabs } from '../kit/slab';
import { useShot } from '../kit/use-shot';
import { music, sound } from '../sound';
import { RELEASE } from '../sound/spoken';
import { Jar, show } from './dark';
import { bugIn, type SceneProps } from './kit';
import { Slam, useTalk } from './talk';

/** How long we watch one step, in milliseconds. */
const WATCH = 6500;
/** So many letters fit on the wall. The others are only counted. */
const MOST = 4;
/** When the first people notice each problem, from 0 to 1. */
const noticed = (i: number) => 0.2 + Math.min(i, MOST - 1) * 0.17;
const between = (from: number, to: number, at: number) => from + (to - from) * Math.max(0, Math.min(1, at));
const PEOPLE = Array.from({ length: 100 }, (_, i) => i);
const LABEL: Record<Part, string> = { 1: '1 of 100', 10: '10 of 100', 100: 'Everyone' };

/** The part of all people who have it now, and who had it before the last step. */
const partsOf = ({ rollout: steps = [] }: Play): [now: Part | 0, was: Part | 0] => {
  const [last, before] = [steps.at(-1), steps.at(-2)];
  return !last || last.back ? [0, 0] : [last.part, before && !before.back ? before.part : 0];
};

/** A hundred people from everywhere. Yellow ones have the new version, red ones are stuck with it. */
const Crowd = ({ seed, has, stuck, soon }: { seed: number; has: number; stuck: number; soon: number }) => {
  const place = useMemo(() => { const order = shuffle(PEOPLE, seed + 5); return PEOPLE.map((i) => order.indexOf(i)); }, [seed]);
  return <p className="crowd" aria-hidden="true">{place.map((n, i) => <i key={i} className={n < stuck ? 'harmed' : n < has ? 'has' : n < soon ? 'soon' : ''} />)}</p>;
};

/**
 * Only the biggest companies have this: so many people that a mistake is news. The player lets the new version out
 * step by step and hears what it does to people. Every number comes from the checks of what was really built.
 */
export const Rollout = ({ mission, play, move }: SceneProps) => {
  const [part, was] = partsOf(play);
  const last = play.rollout?.at(-1);
  /** How far the last step is. Walking in later, it is long over. */
  const [at, setAt] = useState(1);
  const [running, setRunning] = useState(false);
  const [soon, setSoon] = useState(0);
  const [pulled, setPulled] = useState<number | null>(null);
  const [leaving, setLeaving] = useState(false);
  const { say, now, talk } = useTalk(part ? [] : [{ ...RELEASE.start, name: true }]);

  const { final } = play;
  const all = useMemo(() => (part && final ? complaints(mission, final, part) : []), [mission, final, part]);
  const letters = all.map((one, i) => ({ ...one, people: Math.ceil(between((one.people * was) / (part || 1), one.people, (at - noticed(i)) / (1 - noticed(i)))) })).filter(({ people }) => people > 0);
  const people = part ? Math.round(between(was ? reach(mission, was) : 0, reach(mission, part), at * 1.15)) : 0;
  const hurt = at < 1 ? Math.min(people, letters.reduce((sum, one) => sum + one.people, 0)) : part ? last!.hit : 0;
  const trouble = letters.length > 0;

  useShot({
    place: 'studio', shot: leaving ? 'jar' : 'room', power: true, scoutAway: running, bug: bugIn(mission, play, leaving ? 'boxed' : trouble ? 'out' : 'hidden'),
    moods: { scout: 'busy', quill: trouble ? 'sad' : part && !running ? 'happy' : 'sure', ledger: trouble ? 'doubt' : 'sure' },
  });
  useEffect(() => { setStage({ machine: { family: mission.family, levers: {}, broken: trouble, lit: null, runs: 'after' } }); }, [mission, trouble]);
  useEffect(() => { music(trouble ? 'tense' : 'studio'); }, [trouble]);

  // One clock for the numbers, the letters and what the crew says about them.
  const heard = useRef(0);
  useEffect(() => {
    if (!running) return;
    const start = performance.now();
    const timer = setInterval(() => {
      const far = Math.min(1, (performance.now() - start) / WATCH);
      setAt(far);
      const loud = all.filter((_, i) => was > 0 || far > noticed(i)).length;
      if (loud > heard.current) {
        if (!heard.current) { say({ ...RELEASE.trouble, name: true }); sound('alarm'); happen('shake', 0.5); }
        else { sound('ring', 0.7); happen('shake', 0.15); }
        sound('paper');
        heard.current = loud;
      } else if (!loud) sound('tick', 0.25);
      if (far < 1) return;
      setRunning(false);
      if (!all.length) sound('good');
      say(!all.length ? { ...(part === 100 ? RELEASE.everybody : RELEASE.quiet), name: true } : { ...RELEASE.hurt, name: true });
    }, 130);
    return () => clearInterval(timer);
  }, [running, all, was, part, say]);

  const release = (next: Part) => {
    heard.current = 0;
    setSoon(0);
    setAt(0);
    sound('swoosh');
    sound('press');
    happen('shake', next === 100 ? 0.6 : 0.2);
    move({ type: 'release', part: next });
    setRunning(true);
  };
  const pull = () => { setRunning(false); setPulled(hurt); sound('whirr'); sound('strike'); happen('act', { who: 'ledger', what: 'nod' }); };
  const finish = async () => {
    setLeaving(true);
    sound('jar');
    await show(3200);
    move({ type: 'released' });
  };
  if (leaving) return <Jar />;

  const open = PARTS.filter((one) => one > part);
  const choices: ReactNode[] = open.map((one) => (
    <Slab key={one} onPointerEnter={() => setSoon(one)} onPointerLeave={() => setSoon(0)} onFocus={() => setSoon(one)} onBlur={() => setSoon(0)} onClick={() => release(one)} more={`${count(reach(mission, one))} people`}>{part ? (one === 100 ? 'Give it to everyone' : `Give it to ${LABEL[one]}`) : LABEL[one]}</Slab>
  ));
  const has = part ? Math.max(1, Math.round(between(was, part, at * 1.15))) : 0;
  const gone = pulled !== null;

  return (
    <div className={`scene rollout ${trouble && !gone ? 'trouble' : ''} ${gone ? 'gone' : ''}`}>
      <Heading className="sr">{last?.back ? 'The new version is ready again. Who gets it first?' : 'Who gets the new version first?'}</Heading>
      {gone && <Slam tone="blue" onGone={() => move({ type: 'pull-back', hit: pulled })}>Pulled back.</Slam>}

      <section className="live" data-over aria-label="Who has it now">
        <p className="big-count"><b>{count(gone ? 0 : part ? people : mission.people)}</b><span>{part ? `of ${count(mission.people)} people have the new version` : 'people are waiting for the new version'}</span></p>
        <Crowd seed={play.seed} has={gone ? 0 : has} stuck={gone || !hurt ? 0 : Math.max(1, Math.round((has * hurt) / Math.max(1, people)))} soon={running ? 0 : soon} />
        {part > 0 && <p className={`hurt ${hurt ? 'bad' : ''}`}>{hurt ? <><b>{count(hurt)}</b> of them are stuck</> : running ? 'No complaints so far' : 'No complaints'}</p>}
      </section>
      <p className="sr" role="status">{running ? `${count(reach(mission, part || 1))} people get it now.${trouble ? ' People complain.' : ''}` : part ? `${count(people)} people have it. ${hurt ? `It goes wrong for ${count(hurt)} of them.` : 'Nobody complains.'}` : ''}</p>

      <section className="letters" data-over aria-label="What people write">
        {letters.slice(0, MOST).map(({ id, label, people: many }, i) => <Note key={id} tilt={[-2.4, 1.8, -1.2, 2.6][i]}><b>{label}</b><span>Wrong for {count(many)} people</span></Note>)}
        {letters.length > MOST && <p className="goal">And {letters.length - MOST} more</p>}
      </section>

      {now && talk}
      <div className="let-out" data-over>
        {!part && <p className="plate big" aria-hidden="true">{last?.back ? 'Who gets it this time?' : 'Who gets it first?'}</p>}
        {!gone && (
          <Slabs key={`${part}-${running}-${trouble}`} label="What now?">{[
            trouble && <Slab key="back" tone="alarm" onClick={pull} more="Back to the studio, and repair it">Pull it back</Slab>,
            ...(running ? [] : choices),
            !running && part === 100 && (trouble ? <Slab key="on" onClick={() => void finish()} more="Somebody will repair it one day">Leave it like that</Slab> : <Slab key="on" tone="sun" onClick={() => void finish()}>Go on</Slab>),
          ]}</Slabs>
        )}
        {running && !trouble && <p className="goal">Watch them.</p>}
      </div>
    </div>
  );
};
