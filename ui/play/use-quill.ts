'use client';

import { useRef, useState } from 'react';

import { checkMission } from '@/game/box';
import { practiceQuill, sameCode, type Brief, type Build } from '@/game/crew';
import { withFix } from '@/game/mission';
import { activeChecks, lastRound } from '@/game/play';

import { api } from '../api';
import { quiet } from '../sound/speech';
import type { SceneProps } from './kit';
import type { Busy } from './working';

const pause = (ms: number) => new Promise((go) => setTimeout(go, ms));

/** What Quill says when it did not get it. */
export const UNSURE = 'I was not sure what you meant, so I kept my first idea. Tell me what should happen, and when.';

/** Hands an envelope to Quill, then lets Ledger run the checks on what comes back. */
export const useQuill = ({ mission, play, move, live }: SceneProps) => {
  const [busy, setBusy] = useState<Busy | null>(null);
  /** A double click must not send Quill off twice. */
  const gone = useRef(false);

  const send = async (brief: Brief) => {
    if (gone.current) return;
    gone.current = true;
    const checks = activeChecks(mission, play);
    // The first time is a show. After that people want to get on.
    const slow = play.rounds.length ? 0.7 : 1;
    const now: Busy = { who: 'quill', brief, checks: checks.map(({ label }) => label) };
    setBusy(now);
    let build: Build | null = null;
    const show = pause(3600 * slow);
    // A ready-made instruction has a known result, so it never costs an AI call.
    if (live && brief.fix === undefined) {
      const answer = await api.build({ mission: mission.id, cause: mission.cause, text: brief.text, clues: brief.clues, files: brief.files, current: lastRound(play)?.build.files ?? {} });
      if (answer.live) build = { files: { ...lastRound(play)?.build.files, ...answer.files }, say: answer.say, plain: answer.plain, fix: null, by: 'ai' };
    }
    await show;
    // Quill may finish its sentence.
    await quiet(1800);
    build ??= practiceQuill(mission, brief);
    if (brief.fix === undefined && build.by === 'practice' && build.fix === lastRound(play)?.build.fix) build = { ...build, say: UNSURE };
    build = { ...build, idle: brief.fix === undefined && sameCode(mission, lastRound(play)?.build.files ?? {}, build.files) };

    setBusy({ ...now, who: 'ledger' });
    const [results] = await Promise.all([checkMission(mission, withFix(mission.files, build.files), checks), pause(1700 * slow + checks.length * 160)]);
    move({ type: 'built', brief, build, results });
    setBusy(null);
    gone.current = false;
  };

  return { busy, send };
};
