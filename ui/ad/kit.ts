import { LINES, type Said } from '@/game/ad-lines';
import { FACTS, type AdRun, type FactId } from '@/game/ad';
import { stage } from '@/world/stage';

import type { Line } from '../play/ending';
import { save } from '../store';

export const OUT = [0.16, 1, 0.3, 1] as const, IN = [0.7, 0, 0.84, 0] as const;
export const slide = { initial: { x: 60, opacity: 0 }, animate: { x: 0, opacity: 1, transition: { duration: 0.26, ease: OUT } } };
export const calm = () => stage().still || matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Changes are made to the newest state, because answers of the AI arrive late. */
export const change = (part: Partial<AdRun> | ((now: AdRun) => Partial<AdRun>)) => save((now) => (now.ad ? { ad: { ...now.ad, ...(typeof part === 'function' ? part(now.ad) : part) } } : {}));

/** Sentences out of `ad-lines.ts`, one key after the other. */
export const says = (names: { walt: string | false }, ...keys: Said[]): Line[] => keys.flatMap((key) => LINES[key]).map(({ by, text }) => ({ by, text, name: by === 'walt' ? names.walt : true }));

export const papersOf = (known: FactId[]) => known.map((id) => ({ id, text: FACTS[id].paper }));
