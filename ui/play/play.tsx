'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { checkMission } from '@/game/box';
import { fieldOf } from '@/game/fields';
import { buildMission } from '@/game/mission';
import { cameBack, clock, lastRound, next, POWER, works, type Move, type Scene } from '@/game/play';
import { readSkills, stars } from '@/game/score';
import { SKINS } from '@/game/skins';
import { afterJob, metNow } from '@/game/trust';
import type { CheckResults } from '@/game/types';
import { setStage, type StopId } from '@/world/stage';

import { api, useLive } from '../api';
import { Guide } from '../guide/guide';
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

/** What to do now, in as few words as possible. */
const GOAL: Record<Scene, string> = {
  meet: 'Find out what really happened.', plan: 'Make it go wrong yourself.', brief: 'Quill knows nothing. Hand it proof.', desk: 'Quill says "Fixed!". Prove it.',
  direct: 'Tell Quill what to build.', dark: 'No crew now. What broke?', rollout: 'Let it out. Watch what people say.', decide: 'Your call.', tell: 'Say it so they understand.', later: '',
};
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
export const stopOf = (id: string, called?: string): StopId => (called as StopId | undefined) ?? (id === 'rosa' || id === 'theo' || id === 'mina' || id === 'june' ? id : 'workshop');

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
  useEffect(() => { report(); }, [play.scene, report]);
  useEffect(() => { soon(soonIn(mission, play.scene)); }, [mission, play.scene]);

  // Moves are applied to the newest state, because checks and AI answers arrive late.
  const apply = useCallback((step: Move) => {
    save((saved) => {
      if (!saved.job) return {};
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
        change.trust = afterJob(saved.trust, mission.field, held);
        if (mission.family === 'case') change.met = metNow(saved.met, mission.id);
      }
      return change;
    });
  }, [mission]);

  /** A move that leads to another place is hidden behind the wipe. */
  const move = useCallback((step: Move) => {
    const now = savedNow().job?.play;
    if (!now) return;
    const { scene } = next(mission, now, step);
    const [here, there] = [STREET.includes(now.scene), STREET.includes(scene)];
    if (scene === 'later' && now.scene !== 'later') travel('One month later', () => apply(step));
    else if (here !== there) travel(there ? mission.skin.place : 'The studio', () => apply(step));
    else apply(step);
  }, [mission, apply]);

  const props = { mission, play, move, live, before };
  // In a power cut nobody has any power. It comes back with the light.
  const out = play.scene === 'dark' && !play.dark;
  // The guide knows three kinds of dark: the story, the code, and the light after it. A job somebody made is the same work as ours of its family.
  const guide = { flow: 'job' as const, scene: play.scene !== 'dark' ? play.scene : play.dark ? 'light' : play.level === 'none' ? 'dark' : 'code', field: mission.family === 'case' ? mission.field : fieldOf(SKINS.find(({ family }) => family === mission.family)?.id ?? mission.id).id };
  return (
    <main className={`ui game at-${play.scene}`}>
      <Base street={STREET.includes(play.scene)} scene={play.scene} />
      {play.scene !== 'later' && <Hud time={clock(play)} goal={out ? GOAL.dark : play.scene === 'dark' ? 'Your fix. Your call.' : play.scene === 'desk' && cameBack(play) ? 'People found a hole. Repair it.' : play.scene === 'desk' && lastRound(play)?.build.idle ? 'Quill is stuck. Tell it more.' : GOAL[play.scene]} power={out ? 0 : play.power} of={POWER} onTown={onTown} guide={guide} />}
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
      <Guide {...guide} />
    </main>
  );
};
