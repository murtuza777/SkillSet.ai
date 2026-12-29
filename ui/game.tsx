'use client';

import { useEffect, useState } from 'react';

import { newPlay } from '@/game/play';
import { buildMission, FAMILIES, pickCause } from '@/game/mission';
import { pickReader } from '@/game/page';
import type { Level, Skin } from '@/game/types';
import { SKINS } from '@/game/skins';

import { api } from './api';
import { FrontPage } from './page/front-page';
import { PlayMission } from './play/play';
import { sound } from './sound';
import { Start } from './start';
import { save, savedNow, useSaved, type Saved } from './store';
import { Town } from './town';

const seed = () => 1 + Math.floor(Math.random() * 1e9);

/** Puts the open job aside if it is not finished, and takes this one out. */
const park = ({ job, parked }: Saved, id: string) => {
  const rest = Object.fromEntries(Object.entries(parked).filter(([other]) => other !== id));
  return job && job.skin.id !== id && job.play.scene !== 'later' ? { ...rest, [job.skin.id]: job } : rest;
};

const startJob = (skin: Skin) => {
  save((now) => {
    const seen = now.seen[skin.id] ?? [];
    const cause = pickCause(skin, seen);
    const all = Object.keys(FAMILIES[skin.family].causes);
    return {
      seen: { ...now.seen, [skin.id]: all.every((one) => seen.includes(one)) ? [...seen.filter((one) => one !== cause), cause] : [...seen, cause] },
      parked: park(now, skin.id),
      job: { skin, cause, started: Date.now(), play: newPlay(buildMission(skin, cause), now.level ?? 'none', seed(), crypto.randomUUID()) },
    };
  });
  sound('ring');
};

export const Game = () => {
  const saved = useSaved();
  const [view, setView] = useState<'town' | 'job' | 'page'>('town');
  const [asking, setAsking] = useState(false);

  const play = (skin: Skin) => {
    const { job, parked } = savedNow();
    if (parked[skin.id]) save((now) => ({ job: parked[skin.id], parked: park(now, skin.id) }));
    else if (!(job && job.skin.id === skin.id && job.play.scene !== 'later')) startJob(skin);
    setView('job');
  };
  const openPage = () => {
    const { page, seen } = savedNow();
    if (!page || page.scene === 'later') {
      const reader = pickReader(seen.post ?? []);
      save((now) => ({
        seen: { ...now.seen, post: [...(now.seen.post ?? []).filter((one) => one !== reader), reader] },
        page: { id: crypto.randomUUID(), reader, seed: seed(), started: Date.now(), scene: 'meet', jobs: [], goal: null, pages: [], picked: null, page: null, notes: [], why: '' },
      }));
    }
    setView('page');
  };

  // A link from a friend: "?job=rosa" opens that job after the first question.
  const [invited, setInvited] = useState<Skin | null>(null);
  useEffect(() => {
    const id = new URLSearchParams(location.search).get('job');
    if (!id) return;
    history.replaceState(null, '', '/');
    const own = SKINS.find((skin) => skin.id === id);
    void (own ? Promise.resolve(own) : api.find(id)).then((skin) => {
      if (!skin) return;
      if (!own) save((now) => ({ made: [skin, ...now.made.filter((one) => one.id !== skin.id)].slice(0, 12) }));
      if (savedNow().level) play(skin);
      else setInvited(skin);
    });
  }, []);

  if (!saved?.level || asking)
    return <Start onLevel={(level: Level) => { save({ level }); setAsking(false); if (invited) { play(invited); setInvited(null); } }} />;
  if (view === 'job' && saved.job) return <PlayMission key={saved.job.play.id} job={saved.job} onTown={() => setView('town')} onAgain={() => { startJob(saved.job!.skin); window.scrollTo(0, 0); }} />;
  if (view === 'page' && saved.page) return <FrontPage key={saved.page.id} run={saved.page} onTown={() => setView('town')} onAgain={openPage} />;
  return <Town saved={saved} onPlay={play} onPage={openPage} onLevel={() => setAsking(true)} />;
};
