import type { ReactNode } from 'react';

type Props = { children: ReactNode; tilt?: number; className?: string; title?: string };
const sheet = (kind: string) => function Sheet({ children, tilt = -1.2, className = '', title }: Props) {
  return <div className={`paper ${kind} ${className}`} style={{ '--r': `${tilt}deg` } as never}><div className="sheet">{title && <h3>{title}</h3>}{children}</div></div>;
};

/** Four papers, no more: evidence, your own note, a file, a letter. */
export const Receipt = sheet('receipt');
export const Note = sheet('note');
export const FileSheet = sheet('file');
export const Letter = sheet('letter');

/** Held or broke, drawn with a pen. */
export const Mark = ({ is }: { is: 'held' | 'broke' | 'waits' }) => <span className={is}><i className="mark" /></span>;
