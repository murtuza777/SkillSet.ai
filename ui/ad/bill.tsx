'use client';

import { MARKS, type AdLine, type Mark, type Style } from '@/game/ad';

/** The last tram, and who drives it. Every poster paints it in its own colours. */
const Tram = () => (
  <div className="tram"><svg viewBox="0 0 200 104" aria-hidden="true">
    <circle className="moon" cx="164" cy="22" r="17" />
    <path className="wire" d="M0 9 H200 M92 9 L104 24" />
    <path className="car" d="M20 34 Q20 24 30 24 H170 Q180 24 180 34 V84 H20 Z" />
    <path className="glass" d="M30 34 H78 V60 H30 Z M84 34 H132 V60 H84 Z M138 34 H170 V60 H138 Z" />
    <path className="ghost" d="M92 60 Q90 37 108 37 Q126 37 124 60 Z" /><path className="glass" d="M101 46 h4 v5 h-4 Z M111 46 h4 v5 h-4 Z" />
    <path className="belt" d="M20 66 H180 V71 H20 Z" />
    <path className="wire" d="M0 97 H200" /><circle className="glass" cx="52" cy="88" r="8" /><circle className="glass" cx="148" cy="88" r="8" />
  </svg></div>
);

/** Few words are printed large, many words small. */
const fill = (lines: AdLine[]) => Math.max(0.8, Math.min(1.24, 290 / lines.reduce((sum, { text }) => sum + text.length + 14, 0))).toFixed(2);

interface Props {
  style: Style;
  lines: AdLine[];
  /** With this you can touch the lines, one by one. */
  check?: { at: string | null; marks: Record<string, Mark>; pick: (id: string) => void };
}

/** One of Walt's ads, printed. The first line is the headline, the last one is what you asked for. */
export const Bill = ({ style, lines, check }: Props) => (
  <div className={`bill ${style}`} style={{ '--k': fill(lines) } as never}>
    <Tram />
    <ol>
      {lines.map(({ id, text, from }, n) => {
        const mark = check?.marks[id];
        const kind = n === 0 ? 'head' : from === 'you' ? 'ask' : '';
        return (
          <li key={id} className={`${kind} ${mark ?? ''} ${check?.at === id ? 'now' : ''}`}>
            {check && from !== 'you' ? <button type="button" aria-pressed={check.at === id} aria-label={`${text} ${mark ? `You wrote: ${MARKS[mark]}.` : 'Not checked yet.'}`} onClick={() => check.pick(id)}><span>{text}</span></button> : <span>{text}</span>}
          </li>
        );
      })}
    </ol>
  </div>
);
