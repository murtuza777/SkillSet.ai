'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { checkMission } from '@/game/box';
import { buildMission } from '@/game/mission';
import { cameBack, next, works, type Move, type Scene } from '@/game/play';
import { readSkills, stars } from '@/game/score';
import { metNow, wordOfMouth } from '@/game/trust';
import type { CheckResults } from '@/game/types';
import { setStage, type StopId } from '@/world/stage';

import { api, useLive } from '../api';
import { Hud } from '../kit/hud';
import { travel } from '../kit/wipe';
import { music } from '../sound';
import { soon } from '../sound/speech';
import { soonIn } from '../sound/spoken';
import { save, savedNow, useSaved, type Saved } from '../store';
import { Brief } from './brief';
import { Dark } from './dark';
import { Desk } from './desk';
import { Direct } from './direct';
import { Decide, Later, Tell } from './ending';
import { bugOf } from './kit';
import { Meet } from './meet';
import { Plan } from './plan';
import { Rollout } from './rollout';

/** Only where the crew works does its power matter. */
const CREW: Scene[] = ['plan', 'brief', 'desk', 'direct'];
/** Scenes that play in front of the client's door. The others play in the studio. */
const STREET: Scene[] = ['meet', 'decide', 'tell', 'later'];
/**
 * What every scene starts from. It stands before the scenes on the page, so its effect runs first
 * and the scene only has to say what is different. Reopening in the middle of a job works the same way.
 */
const Base = ({ street, scene }: { street: boolean; scene: Scene }) => {
  const caught = useSaved()?.caught;
  useLayoutEffect(() => { if (caught) setStage({ jars: caught }); }, [caught]);
  useLayoutEffect(() => { setStage({ bug: null, power: true, scoutAway: false, talking: null, ...(street ? { machine: null } : { street: 'calm' }) }); }, [street, scene]);
  useEffect(() => { if (scene !== 'later') music(scene === 'dark' ? 'dark' : street ? 'town' : 'studio'); }, [street, scene]);
  return null;
};

/** The door where it happens: the one a call came from, or the client's own. */
export const stopOf = (id: string, called?: StopId): StopId => called ?? (id === 'rosa' || id === 'theo' || id === 'mina' || id === 'june' ? id : 'workshop');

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
  // Where we are is the job's to say; how the camera stands is up to each scene.
  useEffect(() => { setStage({ stop: stopOf(mission.id, job.stop), look: mission.skin.client.look }); return () => setStage({ look: null, bug: null, machine: null, street: 'calm', power: true }); }, [mission, job.stop]);

  const told = useRef(''), mine = play.id;
  const report = useCallback(() => {
    const now = savedNow().job;
    // On the way out another job may be open already, or the same one from the start.
    if (now?.play.id !== mine) return;
    told.current = now.play.scene;
    const done = now.play.scene === 'later';
    api.played({
      id: now.play.id, mission: mission.id, cause: mission.cause, level: now.play.level, scene: now.play.scene, finished: done,
      worked: now.play.final && works(now.play.final), shared: shared.current, seconds: Math.min(86_400, Math.round((Date.now() - now.started) / 1000)),
      skills: done ? Object.fromEntries(readSkills(mission, now.play).map((skill) => [skill.id, stars(skill)])) : null,
    });
  }, [mission, mine]);
  // The server hears about the start, the end, and where somebody is when they leave. Each time is a row in the database.
  useEffect(() => { if (!told.current || play.scene === 'later') report(); }, [play.scene, report]);
  useEffect(() => {
    const leave = () => { if (document.hidden && told.current !== savedNow().job?.play.scene) report(); };
    document.addEventListener('visibilitychange', leave);
    return () => { document.removeEventListener('visibilitychange', leave); if (told.current !== savedNow().job?.play.scene) report(); };
  }, [report]);
  useEffect(() => { soon(soonIn(mission, play.scene)); }, [mission, play.scene]);

  // Moves are applied to the newest state, because checks and AI answers arrive late. Some arrive when another job is open.
  const own = play.id;
  const apply = useCallback((step: Move) => {
    save((saved) => {
      if (saved.job?.play.id !== own) return {};
      const after = next(mission, saved.job.play, step);
      if (after === saved.job.play) return {};
      const change: Partial<Saved> = { job: { ...saved.job, play: after } };
      if (after.scene === 'later' && saved.job.play.scene !== 'later') {
        const skills = readSkills(mission, after);
        const total = skills.reduce((sum, skill) => sum + stars(skill), 0);
        const held = works(after.final);
        const jar = `${mission.family}/${bugOf(mission)}`;
        change.best = { ...saved.best, [mission.id]: { stars: Math.max(total, saved.best[mission.id]?.stars ?? 0), good: held || Boolean(saved.best[mission.id]?.good) } };
        change.skills = { ...saved.skills, ...Object.fromEntries(skills.map((skill) => [skill.id, Math.max(stars(skill), saved.skills[skill.id] ?? 0)])) };
        if (held && !saved.caught.includes(jar)) change.caught = [...saved.caught, jar];
        // This is the only move into the last scene, so people hear about every job once.
        Object.assign(change, wordOfMouth(saved, mission.field, mission.skin.client.name, held));
        if (mission.family === 'case') change.met = metNow(saved.met, mission.id);
      }
      return change;
    });
  }, [mission, own]);

  /** A move that leads to another place is hidden behind the wipe. */
  const move = useCallback((step: Move) => {
    const now = savedNow().job?.play;
    if (now?.id !== own) return;
    const { scene } = next(mission, now, step);
    const [here, there] = [STREET.includes(now.scene), STREET.includes(scene)];
    if (scene === 'later' && now.scene !== 'later') travel('One month later', () => apply(step));
    else if (here !== there) travel(there ? mission.skin.place : 'The studio', () => apply(step));
    else apply(step);
  }, [mission, own, apply]);

  const props = { mission, play, move, live, before };
  // In a power cut nobody has any power. It comes back with the light.
  const out = play.scene === 'dark' && !play.dark;
  // There are three kinds of dark: the story, the code, and the light after it.
  const at = { flow: 'job' as const, scene: play.scene !== 'dark' ? play.scene : play.dark ? 'light' : play.level === 'none' ? 'dark' : 'code', size: mission.size };
  return (
    <main className={`ui game at-${play.scene}`}>
      <Base street={STREET.includes(play.scene)} scene={play.scene} />
      {play.scene !== 'later' && <Hud now={out ? undefined : play.scene === 'dark' ? 'Same place?' : play.scene === 'desk' && cameBack(play) ? 'People found a hole' : play.scene === 'direct' ? 'Tell Quill again' : undefined} power={CREW.includes(play.scene) ? play.power : undefined} onTown={onTown} at={at} />}
      {play.scene === 'meet' && <Meet {...props} />}
      {play.scene === 'plan' && <Plan {...props} />}
      {play.scene === 'brief' && <Brief {...props} />}
      {play.scene === 'desk' && <Desk {...props} />}
      {play.scene === 'direct' && <Direct {...props} />}
      {play.scene === 'dark' && <Dark {...props} />}
      {play.scene === 'rollout' && <Rollout {...props} />}
      {play.scene === 'decide' && <Decide {...props} />}
      {play.scene === 'tell' && <Tell {...props} />}
      {play.scene === 'later' && <Later {...props} onAgain={onAgain} onTown={onTown} onShare={() => { shared.current = true; report(); }} />}
    </main>
  );
};
