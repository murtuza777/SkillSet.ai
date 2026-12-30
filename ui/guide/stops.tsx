import type { CSSProperties } from 'react';

import type { Size } from '@/game/types';

import { VanFace } from './faces';
import { stopAt, type HelpFlow } from './help-text';

/** Where am I, and how far is it? "Step 2 of 7", and a tram line with your van on it. */
export const Stops = ({ flow, scene, size }: { flow: HelpFlow; scene: string; size?: Size }) => {
  const line = stopAt(flow, scene, size);
  if (!line) return null;
  const { route, at, steps } = line;
  const name = `${route[at].end ? '' : `Step ${at + 1} of ${steps}: `}${route[at].name}`;
  const next = route[at + 1]?.name;
  return (
    <div className="stops" role="img" aria-label={`${name}.${next ? ` Next: ${next}.` : ' This is the last stop.'}`} style={{ '--at': at / (route.length - 1) } as CSSProperties}>
      <p key={at}>{!route[at].end && <b>Step {at + 1} of {steps}</b>} {route[at].name}</p>
      <div>
        <i className="rail" /><i className="rail done" />
        {route.map((stop, i) => <i key={stop.name} className={`stop ${i < at ? 'done' : i === at ? 'here' : ''} ${stop.end ? 'end' : ''}`} style={{ '--p': i / (route.length - 1) } as CSSProperties}>{i < at || stop.end ? '' : i + 1}</i>)}
        <i className="van"><VanFace /></i>
      </div>
    </div>
  );
};
