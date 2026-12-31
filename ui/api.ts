'use client';

import { useEffect, useSyncExternalStore } from 'react';

import type { Ad, AdBrief, AdLine, FactId, Style } from '@/game/ad';
import type { Draft, Facts, Order } from '@/game/case-rules';
import type { Failed } from '@/game/crew';
import type { PageSpec } from '@/game/page';
import type { FieldId, Size, Skin } from '@/game/types';

export type Quiet = 'off' | 'budget' | 'used' | 'limit' | 'error';
export type Answer<T> = ({ live: true } & T) | { live: false; why: Quiet };

const post = async <T>(path: string, body: unknown, seconds = 40): Promise<Answer<T>> => {
  try {
    const response = await fetch(`/api/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(seconds * 1000) });
    if (!response.ok) return { live: false, why: 'error' };
    const answer = (await response.json()) as Answer<T>;
    // The free share is gone. Every screen may know, so nobody waits for an answer that can't come.
    if (answer.live === false && (answer.why === 'used' || (answer.why === 'budget' && path !== 'cases'))) learn(answer);
    return answer;
  } catch {
    return { live: false, why: 'error' };
  }
};

/** A machine without a story yet. */
export interface Invented { id: string; order: Order; draft: Draft }

interface Which {
  mission: string;
  cause: string;
}

export const api = {
  talk: (body: Which & { text: string; before: { by: 'you' | 'client'; text: string }[] }) => post<{ say: string; clue?: string }>('talk', body),
  build: (body: Which & { text: string; clues: string[]; files: string[]; current: Record<string, string>; failed: Failed[] }) => post<{ say: string; plain: string; files: Record<string, string>; needs?: string }>('build', body),
  check: (body: Which & { text: string }) => post<{ check: string | null }>('check', body),
  tell: (body: Which & { text: string }) => post<{ reply: string; clear: boolean }>('tell', body),
  page: (body: { page: PageSpec; reader: string; note: string }) => post<{ page: PageSpec; say: string }>('page', body),
  ad: (body: AdBrief) => post<{ ads: Ad[] }>('ad', body),
  adLine: (body: { line: string; note: string; facts: FactId[]; style: Style }) => post<{ line: Omit<AdLine, 'id'> }>('ad/line', body),
  /** Somebody calls with a problem that was proven before. Null when there is none this player has not had. */
  call: async (field: FieldId, size: Size, had: string[]) => ((await post('calls', { field, size, had: had.slice(-200) }, 12)) as { skin?: Skin | null }).skin ?? null,
  /** The AI invents one right now: first the machine, then, when this browser has tried it, the story. */
  invent: (field: FieldId, size: Size, had: string[]) => post<Invented>('cases', { field, size, had: had.slice(-200) }, 120),
  /** The same, for a place the player names. */
  make: (wish: string, field: FieldId, size: Size) => post<Invented>('missions', { wish, field, size }, 120),
  mend: (id: string, problems: string[]) => post<{ draft: Draft }>(`cases/${id}/mend`, { problems }, 120),
  story: (id: string, facts: Facts) => post<{ skin: Skin }>(`cases/${id}/story`, facts, 150),
  find: async (id: string): Promise<Skin | null> => {
    try {
      const response = await fetch(`/api/missions/${encodeURIComponent(id)}`);
      return response.ok ? ((await response.json()) as { skin: Skin }).skin : null;
    } catch {
      return null;
    }
  },
  played: (body: object) => void post('plays', body),
  note: (kind: 'vote' | 'feedback', value: string) => post('notes', { kind, value }),
};

/** What we know about the AI right now. Null while we find out. */
let known: { live: boolean; why?: Quiet } | null = null, looking = false;
const listeners = new Set<() => void>();
const learn = (now: { live: boolean; why?: Quiet }) => { known = now; listeners.forEach((tell) => tell()); };
const look = () => {
  if (looking) return;
  looking = true;
  void fetch('/api/status').then((response) => response.json() as Promise<{ live: boolean; why?: Quiet }>).catch(() => ({ live: false })).then(learn);
};
const useStatus = () => {
  const status = useSyncExternalStore((tell) => { listeners.add(tell); return () => { listeners.delete(tell); }; }, () => known, () => null);
  useEffect(look, []);
  return status;
};

/** Is a real AI playing the crew right now? Null while we find out. */
export const useLive = () => useStatus()?.live ?? null;

/** Why the free AI is over for today, in words. Null when it is not. The game goes on either way. */
export const useSpent = () => {
  const why = useStatus()?.why;
  return why === 'used' ? 'You used all your free AI for today.' : why === 'budget' ? 'The free AI is used up for today.' : null;
};
