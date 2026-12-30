'use client';

import { useRef, useState } from 'react';

import { checkMission } from '@/game/box';
import { honest, practiceQuill, sameCode, type Brief, type Build } from '@/game/crew';
import { withFix } from '@/game/mission';
import { activeChecks, stillWrong } from '@/game/play';

import { api } from '../api';
import { quiet } from '../sound/speech';
import type { SceneProps } from './kit';
import type { Busy } from './working';

const pause = (ms: number) => new Promise((go) => setTimeout(go, ms));

/** Hands an envelope to Quill, then lets Ledger run the checks on what comes back, and on what was there before. */
export const useQuill = ({ mission, play, move, live }: SceneProps) => {
  const [busy, setBusy] = useState<Busy | null>(null);
  /** A double click must not send Quill off twice. */
  const gone = useRef(false);

  const send = async (papers: Brief) => {
    if (gone.current) return;
    gone.current = true;
    const checks = activeChecks(mission, play);
    const before = play.rounds.map((round) => round.build);
    const old = before.at(-1)?.files ?? {};
    // A ready-made instruction has a known result, so it never costs an AI call. Everything else comes with what still goes wrong.
    const own = papers.fix === undefined;
    const failed = own ? stillWrong(mission, play) : [];
    const brief: Brief = failed.length ? { ...papers, failed } : papers;
    // The first time is a show. After that people want to get on.
    const slow = play.rounds.length ? 0.7 : 1;
    const now: Busy = { who: 'quill', brief, checks: checks.map(({ label }) => label) };
    setBusy(now);
    let build: Build | null = null;
    const show = pause(3600 * slow);
    if (live && own) {
      const answer = await api.build({ mission: mission.id, cause: mission.cause, text: brief.text, clues: brief.clues, files: brief.files, current: old, failed });
      if (answer.live) build = { files: { ...old, ...answer.files }, say: answer.say, plain: answer.plain, fix: null, by: 'ai', needs: answer.needs };
    }
    await show;
    // Quill may finish its sentence.
    await quiet(1800);
    build ??= practiceQuill(mission, brief, before);
    // Whoever changed nothing may not shout "FIXED!".
    if (own && sameCode(mission, old, build.files)) build = { ...build, idle: true, say: honest(build.say, build.needs, before.length > 0) };

    setBusy({ ...now, who: 'ledger' });
    const [results, was] = await Promise.all([checkMission(mission, withFix(mission.files, build.files), checks), checkMission(mission, withFix(mission.files, old), checks), pause(1700 * slow + checks.length * 160)]);
    move({ type: 'built', brief, build, results, before: was });
    setBusy(null);
    gone.current = false;
  };

  return { busy, send };
};
