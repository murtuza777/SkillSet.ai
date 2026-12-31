'use client';

import type { ReactNode } from 'react';

import type { Size } from '@/game/types';

import { stopAt, trains, type HelpFlow } from '../guide/help-text';
import { GuideWord } from '../guide/word';
import { Menu } from './menu';

export interface At { flow: HelpFlow; scene: string; size?: Size }

/** What to do now, which skill it trains, and how far it still is. */
const Step = ({ flow, scene, size, now }: At & { now?: string }) => {
  const line = stopAt(flow, scene, size);
  if (!line) return null;
  const { route, at, steps } = line, skill = trains(flow, scene);
  return (
    <div className="step">
      <p key={at}><small>Step {at + 1} of {steps}{skill && <><span>. Skill:</span> <em>{skill}</em></>}</small> <b>{now ?? route[at].name}</b></p>
      <div className="pips" aria-hidden="true">{Array.from({ length: steps }, (_, i) => <i key={i} className={i < at ? 'done' : i === at ? 'here' : ''} />)}</div>
    </div>
  );
};

/** Top of the screen: what to do now, what the crew can still do, the guide, and one menu for the rest. */
export const Hud = ({ now, power, onTown, at, children }: { now?: string; power?: number; onTown?: () => void; at?: At; children?: ReactNode }) => (
  <header className="hud">
    {at && <Step {...at} now={now} />}
    <div className="right">
      {power !== undefined && <p className={`power ${power <= 0 ? 'none' : ''}`} role="img" aria-label={power < 0 ? `Crew power: ${-power} over` : `Crew power: ${power} left`}><i /><b key={power}>{power}</b><span> power</span></p>}
      <GuideWord at={at} />
      <Menu>{onTown && <button type="button" className="word" data-close onClick={onTown}>Back to town</button>}{children}</Menu>
    </div>
  </header>
);
