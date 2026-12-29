'use client';

import { Map as MapIcon } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { checkMission } from '@/game/box';
import { buildMission } from '@/game/mission';
import { clock, hoursLeft, next, POWER, works, type Move, type Scene } from '@/game/play';
import { readSkills, stars } from '@/game/score';
import type { CheckResults } from '@/game/types';

import { api, useLive } from '../api';
import { save, savedNow, type Saved } from '../store';
import { Brief } from './brief';
import { Dark } from './dark';
import { Desk } from './desk';
import { Direct } from './direct';
import { Decide, Later, Tell } from './ending';
import { Meet } from './meet';
import { Plan } from './plan';

const STEPS: { scenes: Scene[]; label: (name: string) => string; now: string }[] = [
  { scenes: ['meet'], label: (name) => `Meet ${name}`, now: 'Find out what happened, not only what they think.' },
  { scenes: ['plan'], label: () => 'Look for clues', now: 'Scout can look around for you.' },
  { scenes: ['brief'], label: () => 'Brief Quill', now: 'Quill only knows what you hand over.' },
  { scenes: ['desk', 'direct'], label: () => 'Check the work', now: '"Fixed" is a claim. Try to break it.' },
  { scenes: ['dark', 'decide'], label: () => 'Decide', now: 'The crew helps. You decide.' },
  { scenes: ['tell'], label: (name) => `Tell ${name}`, now: 'Say it so they understand.' },
];

const Hud = ({ job, practice, onTown }: { job: NonNullable<Saved['job']>; practice: boolean; onTown: () => void }) => {
  const { play, skin } = job;
  const found = STEPS.findIndex(({ scenes }) => scenes.includes(play.scene));
  const at = found < 0 ? STEPS.length : found;
  return (
    <header className="hud">
      <ol className="rail" aria-label="Your night">
        {STEPS.map(({ label, now }, i) => <li key={now} className={i < at ? 'done' : i === at ? 'now' : ''} aria-current={i === at ? 'step' : undefined}><b>{label(skin.client.name)}</b>{i === at && <span>{now}</span>}</li>)}
      </ol>
      <p className="where" aria-hidden="true">{STEPS[at] ? <>{at + 1} of {STEPS.length}: <b>{STEPS[at].label(skin.client.name)}</b></> : <b>One month later</b>}</p>
      <div className="plate">
        <div><small>Thursday night</small><b>{clock(play)}</b></div>
        <div className="opens"><small>{skin.client.name} opens in</small><b>{hoursLeft(play)} hours</b></div>
        <div><small>{practice ? 'Practice crew' : 'Crew power'}</small><b className={play.power < 0 ? 'bad' : ''}>{play.power < 0 ? `${-play.power} over` : `${play.power} of ${POWER}`}</b></div>
        <button type="button" onClick={onTown} aria-label="Leave and go to town"><MapIcon aria-hidden="true" /></button>
      </div>
    </header>
  );
};

export const PlayMission = ({ job, onTown, onAgain }: { job: NonNullable<Saved['job']>; onTown: () => void; onAgain: () => void }) => {
  const mission = useMemo(() => buildMission(job.skin, job.cause), [job.skin, job.cause]);
  const status = useLive();
  const live = status === true;
  const [before, setBefore] = useState<CheckResults>({});
  const shared = useRef(false);
  const { play } = job;

  useEffect(() => {
    let here = true;
    void checkMission(mission, mission.files).then((results) => here && setBefore(results));
    return () => { here = false; };
  }, [mission]);

  const report = useCallback(() => {
    const now = savedNow().job;
    if (!now) return;
    const done = now.play.scene === 'later';
    api.played({
      id: now.play.id, mission: mission.id, cause: mission.cause, level: now.play.level, scene: now.play.scene, finished: done,
      worked: now.play.final && works(now.play.final), shared: shared.current, seconds: Math.min(86_400, Math.round((Date.now() - now.started) / 1000)),
      skills: done ? Object.fromEntries(readSkills(mission, now.play).map((skill) => [skill.id, stars(skill)])) : null,
    });
  }, [mission]);

  useEffect(() => { report(); window.scrollTo(0, 0); }, [play.scene, report]);

  // Moves are applied to the newest state, because checks and AI answers arrive late.
  const move = useCallback((step: Move) => {
    save((saved) => {
      if (!saved.job) return {};
      const after = next(mission, saved.job.play, step);
      if (after === saved.job.play) return {};
      const change: Partial<Saved> = { job: { ...saved.job, play: after } };
      if (after.scene === 'later' && saved.job.play.scene !== 'later') {
        const skills = readSkills(mission, after);
        const total = skills.reduce((sum, skill) => sum + stars(skill), 0);
        change.best = { ...saved.best, [mission.id]: { stars: Math.max(total, saved.best[mission.id]?.stars ?? 0), good: works(after.final) || Boolean(saved.best[mission.id]?.good) } };
        change.skills = { ...saved.skills, ...Object.fromEntries(skills.map((skill) => [skill.id, Math.max(stars(skill), saved.skills[skill.id] ?? 0)])) };
      }
      return change;
    });
  }, [mission]);

  const props = { mission, play, move, live, before };
  return (
    <main className={`game at-${play.scene}`}>
      <Hud job={job} practice={status === false} onTown={onTown} />
      {play.scene === 'meet' && <Meet {...props} />}
      {play.scene === 'plan' && <Plan {...props} />}
      {play.scene === 'brief' && <Brief {...props} />}
      {play.scene === 'desk' && <Desk {...props} />}
      {play.scene === 'direct' && <Direct {...props} />}
      {play.scene === 'dark' && <Dark {...props} />}
      {play.scene === 'decide' && <Decide {...props} />}
      {play.scene === 'tell' && <Tell {...props} />}
      {play.scene === 'later' && <Later {...props} onAgain={onAgain} onTown={onTown} onShare={() => { shared.current = true; report(); }} />}
    </main>
  );
};
