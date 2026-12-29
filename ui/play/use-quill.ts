'use client';

import { useState } from 'react';

import { checkMission } from '@/game/box';
import { practiceQuill, type Brief, type Build } from '@/game/crew';
import { withFix } from '@/game/mission';
import { activeChecks, lastRound } from '@/game/play';

import { api } from '../api';
import { sound } from '../sound';
import type { SceneProps } from './kit';

const pause = (ms: number) => new Promise((go) => setTimeout(go, ms));

/** Hands an envelope to Quill, then lets Ledger run the checks on what comes back. */
export const useQuill = ({ mission, play, move, live }: SceneProps) => {
  const [working, setWorking] = useState<string | null>(null);

  const send = async (brief: Brief) => {
    if (working) return;
    setWorking('Quill is writing');
    let build: Build | null = null;
    // A ready-made instruction has a known result, so it never costs an AI call.
    if (live && brief.fix === undefined) {
      const answer = await api.build({ mission: mission.id, cause: mission.cause, text: brief.text, clues: brief.clues, files: brief.files, current: lastRound(play)?.build.files ?? {} });
      if (answer.live) build = { files: { ...lastRound(play)?.build.files, ...answer.files }, say: answer.say, plain: answer.plain, fix: null, by: 'ai' };
    } else await pause(1300);
    build ??= practiceQuill(mission, brief);
    if (brief.fix === undefined && build.by === 'practice' && build.fix === lastRound(play)?.build.fix) build = { ...build, say: 'I was not sure what you meant, so I kept my first idea. Tell me what should happen, and when.' };

    setWorking('Ledger is checking');
    const [results] = await Promise.all([checkMission(mission, withFix(mission.files, build.files), activeChecks(mission, play)), pause(900)]);
    sound('good');
    move({ type: 'built', brief, build, results });
    setWorking(null);
  };

  return { working, send };
};
