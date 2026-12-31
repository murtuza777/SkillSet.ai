'use client';

import { useEffect, useSyncExternalStore } from 'react';

import type { Ad, AdBrief, AdLine, FactId, Style } from '@/game/ad';
import type { Draft, Facts, Order } from '@/game/case-rules';
import type { Failed } from '@/game/crew';
import type { PageSpec } from '@/game/page';
import type { Card } from '@/game/player';
import type { FieldId, Size, Skin } from '@/game/types';
import type { Vote } from '@/game/vote';

import { savedNow } from './store';

export type Quiet = 'off' | 'budget' | 'month' | 'used' | 'limit' | 'error';
export type Answer<T> = ({ live: true } & T) | { live: false; why: Quiet };

const post = async <T>(path: string, body: unknown, seconds = 40): Promise<Answer<T>> => {
  try {
    const response = await fetch(`/api/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), keepalive: path === 'plays', signal: AbortSignal.timeout(seconds * 1000) });
    if (!response.ok) return { live: false, why: 'error' };
    const answer = (await response.json()) as Answer<T>;
    // The free share is gone. Every screen may know, so nobody waits for an answer that can't come.
    if (answer.live === false && (answer.why === 'used' || (path !== 'cases' && (answer.why === 'budget' || answer.why === 'month')))) learn(answer);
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
  /** Both of these are true when the server has done it. */
  join: async (card: Card) => Boolean(((await post('players', card, 15)) as { saved?: boolean }).saved),
  forget: async (id: string) => { try { return (await fetch(`/api/players/${id}`, { method: 'DELETE', signal: AbortSignal.timeout(15_000) })).ok; } catch { return false; } },
  /** Nothing about a child is sent. */
  played: (body: object) => { const { player } = savedNow(); if (!player?.child) void post('plays', { ...body, player: player?.id || undefined }); },
  /** True when the server has it. */
  vote: async (vote: Vote) => Boolean(((await post('votes', { ...vote, player: savedNow().player?.id || undefined }, 15)) as { saved?: boolean }).saved),
};

/** What we know about the AI right now. Null while we find out. */
let known: { live: boolean; why?: Quiet } | null = null, looking = false, wait = 1, again: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
/**
 * A no is not for ever: at midnight everybody has a new free part, and in a rush money that was only set aside comes back.
 * So we ask again after 1 minute, then 2, then 4, up to half an hour. Never while nobody looks at the page.
 */
const learn = (now: { live: boolean; why?: Quiet }) => {
  known = now;
  clearTimeout(again);
  if (now.live) wait = 1;
  else if (now.why !== 'off') { again = setTimeout(() => { if (document.hidden) addEventListener('visibilitychange', ask, { once: true }); else ask(); }, wait * 60_000); wait = Math.min(30, wait * 2); }
  listeners.forEach((tell) => tell());
};
const look = () => {
  if (looking) return;
  looking = true;
  ask();
};
const ask = () => {
  void fetch('/api/status').then((response) => response.json() as Promise<{ live: boolean; why?: Quiet }>).catch(() => ({ live: false })).then(learn);
};
const useStatus = () => {
  const status = useSyncExternalStore((tell) => { listeners.add(tell); return () => { listeners.delete(tell); }; }, () => known, () => null);
  useEffect(look, []);
  return status;
};

/** Is a real AI playing the crew right now? Null while we find out. */
export const useLive = () => useStatus()?.live ?? null;

/** Why the free AI is over for now, in words. Null when it is not. The game goes on either way. */
export const useSpent = () => {
  const why = useStatus()?.why;
  return why === 'used' ? 'You used all your free AI for today.' : why === 'budget' ? 'The free AI is used up for today.' : why === 'month' ? 'The free AI is used up for this month.' : null;
};
