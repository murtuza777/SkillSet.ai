'use client';

import { useEffect, useState } from 'react';

import type { Ad, AdBrief, AdLine, FactId, Style } from '@/game/ad';
import type { Draft, Facts, Order } from '@/game/case-rules';
import type { Failed } from '@/game/crew';
import type { PageSpec } from '@/game/page';
import type { FieldId, Size, Skin } from '@/game/types';
import type { Vote } from '@/game/vote';

export type Quiet = 'off' | 'budget' | 'limit' | 'error';
export type Answer<T> = ({ live: true } & T) | { live: false; why: Quiet };

const post = async <T>(path: string, body: unknown, seconds = 40): Promise<Answer<T>> => {
  try {
    const response = await fetch(`/api/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(seconds * 1000) });
    return response.ok ? ((await response.json()) as Answer<T>) : { live: false, why: 'error' };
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
  /** True when the server has it. */
  vote: async (vote: Vote) => Boolean(((await post('votes', vote, 15)) as { saved?: boolean }).saved),
};

let asked: Promise<{ live: boolean; why?: Quiet }> | null = null;

/** Is a real AI playing the crew right now? Null while we find out. */
export const useLive = () => {
  const [live, setLive] = useState<boolean | null>(null);
  useEffect(() => {
    let here = true;
    asked ??= fetch('/api/status').then((response) => response.json() as Promise<{ live: boolean }>).catch(() => ({ live: false }));
    void asked.then((status) => here && setLive(status.live));
    return () => { here = false; };
  }, []);
  return live;
};
