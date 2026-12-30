'use client';

import { useEffect, useMemo, useState } from 'react';

import type { Brief } from '@/game/crew';
import type { Mission } from '@/game/types';
import { happen } from '@/world/stage';

import { useShot } from '../kit/use-shot';
import { Receipt } from '../kit/paper';
import { Say } from '../kit/say';
import { sound } from '../sound';
import { bugIn, type SceneProps } from './kit';
import { Print } from './papers';

export interface Busy { who: 'quill' | 'ledger'; brief: Brief; checks: string[] }

/** Nobody found anything out yet: all Quill has is what the client thinks. */
const onlyGuess = (mission: Mission, { clues, text }: Pick<Brief, 'clues' | 'text'>) => !text && clues.every((id) => id === mission.clues[0].id);

/** What Quill does right now. Everything here is true, that is what makes it funny. */
export const thoughts = (mission: Mission, { files, clues, text, fix, failed }: Brief) => [
  ...(failed?.length ? ['Reading what went wrong. Ouch.'] : []),
  ...(fix === undefined ? [] : ['Building exactly what you said.', 'Not one word more.']),
  ...(fix === undefined && !clues.length ? ['No clues. I will have to guess.', 'I am very good at guessing.'] : []),
  ...(fix === undefined && clues.length && onlyGuess(mission, { clues, text }) ? ['I only have a guess here. I will try.', 'I am very good at guessing.'] : []),
  ...(fix === undefined && clues.length && !onlyGuess(mission, { clues, text }) ? [clues.length > 1 ? `Reading your ${clues.length} notes. Twice.` : 'Reading your note. Twice.'] : []),
  ...(text ? ['Reading your words out loud.'] : []),
  ...files.slice(0, 2).map((name) => `Opening ${name}. It is short.`),
  'Typing. Mostly with the big hammer.',
  'Not testing it. Ledger does that.',
  'Deleting a line. Feeling powerful.',
  'Putting the line back.',
  'Still here. Still typing.',
  `Thinking about ${mission.skin.item}s.`,
  mission.wording.hum,
  'Looking busy. And being busy.',
];

/** No spinner: Quill hammers, Ledger cranks, and they say what they do. */
export const Working = ({ mission, play, busy }: SceneProps & { busy: Busy }) => {
  const { who, brief, checks } = busy;
  const lines = useMemo(() => thoughts(mission, brief), [mission, brief]);
  const [n, setN] = useState(0);
  const quill = who === 'quill';
  useShot({ place: 'studio', shot: quill ? 'quill' : 'ledger', power: true, scoutAway: false, bug: bugIn(mission, play, 'hidden'), moods: { scout: 'sure', quill: quill ? 'busy' : 'sure', ledger: quill ? 'sure' : 'busy' } });

  useEffect(() => {
    if (!quill) { const crank = setInterval(() => sound('whirr', 0.6), 420); sound('whirr', 0.6); return () => clearInterval(crank); }
    const hit = () => { happen('act', { who: 'quill', what: 'hammer' }); sound('hammer', 0.7 + Math.random() * 0.8); };
    hit();
    const hammer = setInterval(hit, 640);
    return () => clearInterval(hammer);
  }, [quill]);

  return (
    <div className="scene working">
      <h2 className="sr" role="status">{quill ? mission.wording.busy : 'Ledger is running the checks'}</h2>
      {quill ? <div className="talk"><Say key={n} by="quill" text={lines[n]} onSaid={() => setN((n + 1) % lines.length)} /></div> : (
        <Receipt className="cranked" title="Ledger tries" tilt={-1.6}><Print slow={260} rows={checks.map((label) => <span key={label} className="waits"><i className="mark" /><span>{label}</span></span>)} /></Receipt>
      )}
    </div>
  );
};
