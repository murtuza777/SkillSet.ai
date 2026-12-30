import type { CSSProperties } from 'react';

import { VanFace } from './faces';
import { stopAt, type HelpFlow } from './help-text';

/** Where am I? A tram line with your van on it. */
export const Stops = ({ flow, scene }: { flow: HelpFlow; scene: string }) => {
  const line = stopAt(flow, scene);
  if (!line) return null;
  const { route, at } = line;
  const next = route[at + 1]?.name;
  return (
    <p className="stops" role="img" aria-label={`You are at: ${route[at].name}.${next ? ` Next: ${next}.` : ' This is the last stop.'}`} style={{ '--at': at / (route.length - 1) } as CSSProperties}>
      <i className="rail" /><i className="rail done" />
      {route.map(({ name }, i) => <i key={name} className={`stop ${i < at ? 'done' : i === at ? 'here' : ''}`} style={{ '--p': i / (route.length - 1) } as CSSProperties} />)}
      <i className="van"><VanFace /></i>
      <b key={at}>{route[at].name}</b>
    </p>
  );
};
