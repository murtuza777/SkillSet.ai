'use client';

import { useEffect, useRef } from 'react';

import type { AdRun } from '@/game/ad';
import { LINES, type Said } from '@/game/ad-lines';
import { friday, readAdSkills } from '@/game/ad-score';
import { stars } from '@/game/score';
import { wordOfMouth } from '@/game/trust';
import { BOARD, setStage } from '@/world/stage';

import { api } from '../api';
import { Guide } from '../guide/guide';
import { Hud } from '../kit/hud';
import { music } from '../sound';
import { soon } from '../sound/speech';
import { save, savedNow } from '../store';
import { Brief, Choose, Meet } from './brief';
import { Check } from './check';
import { Decide, Later } from './friday';

const GOAL: Record<AdRun['scene'], string> = { meet: 'Find out what is true.', brief: 'Tell Quill who, what and how.', choose: 'All three sound good. Read them.', check: 'Who said that? Line by line.', decide: 'Now it is your word.', friday: '' };

/** What is probably said next, by scene. */
const SOON: Record<AdRun['scene'], Said[]> = {
  meet: ['more', 'time', 'price', 'seats', 'piano', 'tea', 'cold', 'who'], brief: ['facts', 'taken', 'ask', 'rule', 'off', 'three'], choose: ['proud', 'cut', 'busy', 'mended'],
  check: ['yes', 'no', 'wrong', 'nice', 'bye', 'read', 'known', 'confess'], decide: ['why', 'told', 'silent', 'board', 'ladder', 'packed', 'promised', 'quiet'], friday: [],
};

/**
 * The ad for Walt's cinema: the AI writes nicely and makes things up, and your client's name stands under it.
 */
export const AdJob = ({ run, onTown, onAgain }: { run: AdRun; onTown: () => void; onAgain: () => void }) => {
  /** People hear about an ad once. */
  const told = useRef(false);
  useEffect(() => {
    music('studio');
    setStage({ stop: 'walt', look: 'walt', machine: null, bug: null, friday: null, board: savedNow().ad?.board || BOARD });
    return () => setStage({ look: null, street: 'calm', friday: null });
  }, []);
  useEffect(() => { soon(SOON[run.scene].map((key) => LINES[key][0])); }, [run.scene]);
  useEffect(() => {
    const done = run.scene === 'friday';
    if (!done) setStage({ friday: null });
    const skills = done ? Object.fromEntries(readAdSkills(run).map((skill) => [skill.id, stars(skill)])) : null;
    api.played({ id: run.id, mission: 'walt', cause: run.brief?.reader ?? 'none', level: savedNow().level ?? 'none', scene: run.scene, finished: done, worked: done ? friday(run).good : null, shared: false, seconds: Math.min(86_400, Math.round((Date.now() - run.started) / 1000)), skills });
    if (!skills || told.current) return;
    told.current = true;
    const total = Object.values(skills).reduce((sum, count) => sum + count, 0);
    const met = [...run.ads.flatMap(({ lines }) => lines), ...run.lines, ...run.gone.map(({ line }) => line)].flatMap(({ trick }) => trick ?? []);
    save((now) => ({
      best: { ...now.best, walt: { stars: Math.max(total, now.best.walt?.stars ?? 0), good: friday(run).good || Boolean(now.best.walt?.good) } },
      skills: { ...now.skills, ...Object.fromEntries(Object.entries(skills).map(([id, count]) => [id, Math.max(count, now.skills[id] ?? 0)])) },
      seen: { ...now.seen, walt: [...new Set(met)] },
      ...wordOfMouth(now, 'marketing', 'Walt', friday(run).good),
    }));
    // One report per scene is enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run.scene]);
  return (
    <main className={`ui game press-job ad-job at-${run.scene}`}>
      {run.scene !== 'friday' && <Hud goal={GOAL[run.scene]} onTown={onTown} guide={{ flow: 'ad', scene: run.scene }} />}
      {run.scene === 'meet' && <Meet run={run} />}
      {run.scene === 'brief' && <Brief run={run} />}
      {run.scene === 'choose' && <Choose run={run} />}
      {run.scene === 'check' && <Check run={run} />}
      {run.scene === 'decide' && <Decide run={run} />}
      {run.scene === 'friday' && <Later run={run} onTown={onTown} onAgain={onAgain} />}
      <Guide flow="ad" scene={run.scene} />
    </main>
  );
};
