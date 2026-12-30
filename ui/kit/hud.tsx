'use client';

import { save, useSaved } from '../store';
import { sound } from '../sound';

export const SoundWord = () => {
  const on = useSaved()?.sound ?? true;
  return <button type="button" className="word" aria-pressed={on} onClick={() => { save({ sound: !on }); if (!on) sound('tap'); }}><span className="strike">Sound</span></button>;
};

/** The time, what to do now, and how much the crew can still do. */
export const Hud = ({ time, goal, power, of = 10, onTown }: { time?: string; goal?: string; power?: number; of?: number; onTown?: () => void }) => (
  <header className="hud">
    <div>
      {time && <p className="time" role="img" aria-label={`It is ${time}`}>{[...time].map((char, i) => <i key={i} className={char === ':' ? 'dots' : ''} aria-hidden="true">{char}</i>)}</p>}
      {goal && <p className="goal">{goal}</p>}
    </div>
    <div className="right">
      {power !== undefined && <p className="bars" role="img" aria-label={power < 0 ? `Crew power: ${-power} over` : `Crew power: ${power} of ${of}`}>{Array.from({ length: of }, (_, i) => <i key={i} className={power < 0 && i < -power ? 'over' : i >= power ? 'spent' : ''} />)}</p>}
      <SoundWord />
      {onTown && <button type="button" className="word" onClick={onTown}>Town</button>}
    </div>
  </header>
);
