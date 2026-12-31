'use client';

import { MotionConfig } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';

import { runChecks } from '@/game/box';
import { hasCode, OWN_DOORS } from '@/game/fields';
import { newPlay } from '@/game/play';
import { buildMission, FAMILIES, pickCause } from '@/game/mission';
import { pickReader } from '@/game/page';
import { proveCase } from '@/game/prove-case';
import type { FieldId, Level, Skin } from '@/game/types';
import { SKINS } from '@/game/skins';
import { setStage, stage, type StopId } from '@/world/stage';

import { atDoor, callerFor, warmUp } from './calls';
import { AdJob } from './ad/ad-job';
import { adHalf, openAd } from './ad/door';
import { api, useSpent } from './api';
import { Join, useJoinLater } from './join';
import { travel } from './kit/wipe';
import { ColdOpen, enterStudio, FIRST_JAR, Title } from './open';
import { FrontPage } from './page/front-page';
import { PlayMission, stopOf } from './play/play';
import { sound } from './sound';
import { save, savedNow, useSaved, type Saved } from './store';
import { Town, type Own } from './town';
import { askInTown, askVote, useAskInTown, useAskOnExit } from './vote/ask';
import { VoteCard } from './vote/card';

const seed = () => 1 + Math.floor(Math.random() * 1e9);

/** Puts the open job aside if it is not finished, and takes this one out. */
const park = ({ job, parked }: Saved, id: string) => {
  const rest = Object.fromEntries(Object.entries(parked).filter(([other]) => other !== id));
  return job && job.skin.id !== id && job.play.scene !== 'later' ? { ...rest, [job.skin.id]: job } : rest;
};

const startJob = (skin: Skin, wanted?: string, stop?: string) => {
  save((now) => {
    const seen = now.seen[skin.id] ?? [];
    const cause = wanted ?? pickCause(skin, seen);
    const all = Object.keys(FAMILIES[skin.family].causes);
    // Only programmers were asked how much code they want. Everybody else works in plain words.
    const level = hasCode(skin) ? now.level ?? 'none' : 'none';
    return {
      seen: { ...now.seen, [skin.id]: all.every((one) => seen.includes(one)) || seen.includes(cause) ? [...seen.filter((one) => one !== cause), cause] : [...seen, cause] },
      parked: park(now, skin.id),
      // They have somebody now, so they stop ringing, and a made-up problem never comes twice.
      calls: now.calls.filter(({ id }) => id !== skin.id),
      met: skin.case ? [...now.met.filter((id) => id !== skin.id), skin.id].slice(-200) : now.met,
      job: { skin, cause, stop: stop as StopId | undefined, started: Date.now(), play: newPlay(buildMission(skin, cause), level, seed(), crypto.randomUUID()) },
    };
  });
  sound('ring');
};

/** Goes on with a job that is half done, or starts it. A friend's link asks for one certain bug, but it never throws away your own work. */
const openJob = (skin: Skin, cause?: string, stop?: string) => {
  const { job, parked } = savedNow();
  const half = job?.skin.id === skin.id && job.play.scene !== 'later' ? job : parked[skin.id];
  if (!half) startJob(skin, cause, stop);
  else if (half !== job) save((now) => ({ job: half, parked: park(now, skin.id) }));
};

/** Who calls first when no invented problem is there in time. Walt has a flow of his own, so he is no mission from `SKINS`. */
const skinOf = (id: string) => SKINS.find((skin) => skin.id === id)!;
const FIRST_CALLS: Record<FieldId, Skin> = {
  code: skinOf('theo'),
  marketing: { ...skinOf('rosa'), id: 'walt', place: OWN_DOORS.walt.name, client: { name: 'Walt', job: 'runs a tiny old cinema', look: 'walt' }, hello: 'Last week an AI wrote my ad.' },
  business: skinOf('june'),
};

type View = 'title' | 'join' | 'open' | 'town' | 'job' | 'page' | 'ad';
interface Invite { skin: Skin; cause?: string }

/** Who asked for less motion gets short fades and nothing that travels, on every screen. */
export const Game = () => <MotionConfig reducedMotion="user"><Screens /><VoteCard /></MotionConfig>;

const Screens = () => {
  const saved = useSaved();
  // Null: nobody has decided yet, so it follows from what is saved.
  const [view, setView] = useState<View | null>(null);
  const [invite, setInvite] = useState<Invite | null>(null);
  const now: View = view ?? (saved?.level ? (saved.ending && saved[saved.ending] ? saved.ending : 'town') : 'title');
  const ending = (now === 'job' && saved?.job?.play.scene === 'later') || (now === 'page' && saved?.page?.scene === 'later') || (now === 'ad' && saved?.ad?.scene === 'friday') ? now : null;
  // The first picture comes before the saved game is read. It knows of no ending and must not wipe one.
  const ready = saved !== null;
  useEffect(() => { if (ready && savedNow().ending !== ending) save({ ending }); }, [ready, ending]);

  /** Into a job: the camera flies when we already stand at the door, otherwise the wipe hides the trip. */
  const play = useCallback((skin: Skin, cause?: string, stop?: string) => {
    const go = () => { openJob(skin, cause, stop); setView('job'); };
    const { near, place, ready } = stage();
    const scene = savedNow().job?.skin.id === skin.id ? savedNow().job!.play.scene : 'meet';
    if (ready && place === 'town' && near === (stop ?? stopOf(skin.id)) && (scene === 'meet' || scene === 'later')) { setStage({ stop: near }); go(); } else travel(scene === 'meet' || scene === 'later' ? skin.place : 'The studio', go);
  }, []);
  const openPage = () => {
    const { page, seen } = savedNow();
    save(({ calls }) => ({ calls: calls.filter(({ stop }) => stop !== 'post') }));
    if (!page || page.scene === 'later') {
      const reader = pickReader(seen.post ?? []);
      save((now) => ({
        seen: { ...now.seen, post: [...(now.seen.post ?? []).filter((one) => one !== reader), reader] },
        page: { id: crypto.randomUUID(), reader, seed: seed(), started: Date.now(), scene: 'meet', jobs: [], goal: null, pages: [], picked: null, page: null, notes: [], why: '' },
      }));
    }
    setView('page');
  };
  const toAd = () => { openAd(); setView('ad'); };
  const toTown = () => {
    if (stage().place === 'town') setView('town');
    else travel('The town', () => setView('town'));
  };
  /** Out of a job. In town we may ask what they think of the game. */
  const leave = (run: { scene: string; started: number }) => { askInTown(run); toTown(); };
  useJoinLater();
  useAskInTown(now === 'town', Boolean(useSpent()));
  useAskOnExit(now === 'town');

  // A link from a friend: "?job=rosa&bug=2" opens that job with that bug. People without a level catch the first bug before.
  const asked = useRef(false);
  const links = useRef({ walt: toAd, post: openPage });
  // app/try-again.ts reads this: a page that runs needs no second try.
  useEffect(() => { document.documentElement.setAttribute('data-runs', ''); }, []);
  useEffect(() => {
    const query = new URLSearchParams(location.search);
    const id = query.get('job');
    const bug = Number(query.get('bug'));
    if (!id || asked.current) return;
    asked.current = true;
    query.delete('job');
    query.delete('bug');
    history.replaceState(null, '', query.size ? `/?${query}` : '/');
    // The two jobs that are no mission. They need somebody who plays already.
    if (id === 'walt' || id === 'post') { if (savedNow().level) links.current[id](); return; }
    const own = SKINS.find((skin) => skin.id === id);
    void (own ? Promise.resolve(own) : api.find(id)).then(async (skin) => {
      if (!skin) return;
      // Anybody can send a link. An invented problem has to hold in this browser first.
      if (!own && skin.case && (await proveCase(skin, runChecks).catch(() => ['broken'])).length) return;
      if (!own) save((now) => ({ made: [skin, ...now.made.filter((one) => one.id !== skin.id)].slice(0, 12) }));
      const cause = Object.keys(FAMILIES[skin.family].causes)[bug - 1];
      if (savedNow().level) play(skin, cause);
      else setInvite({ skin, cause });
    });
  }, [play]);

  // The shelf in the studio always shows what is really caught.
  const caught = saved?.caught;
  useEffect(() => { if (caught) setStage({ jars: caught }); }, [caught]);

  // What you wrote hangs over Walt's door from then on.
  const board = saved?.ad?.board;
  useEffect(() => { if (board) setStage({ board }); }, [board]);

  const learned = (level: Level, got: boolean) => save(({ caught: jars }) => ({ level, opened: true, ...(got ? { caught: [...new Set([...jars, FIRST_JAR])] } : {}) }));

  if (now === 'job' && saved?.job) return <PlayMission key={saved.job.play.id} job={saved.job} onTown={() => leave({ scene: saved.job!.play.scene, started: saved.job!.started })} onAgain={() => { const { skin, stop } = savedNow().job!; const again = () => startJob(skin, undefined, stop); askVote('end', () => { if (stage().place === 'town') again(); else travel(skin.place, again); }); }} />;
  if (now === 'page' && saved?.page) return <FrontPage key={saved.page.id} run={saved.page} onTown={() => leave(saved.page!)} onAgain={() => askVote('end', openPage)} />;
  if (now === 'ad' && saved?.ad) return <AdJob key={saved.ad.id} run={saved.ad} onTown={() => leave(saved.ad!)} onAgain={() => askVote('end', toAd)} />;
  if (now === 'open') {
    const look = () => travel('The town', () => { setInvite(null); setView('town'); });
    const drive = (caller: Skin) => {
      const cause = caller === invite?.skin ? invite.cause : undefined;
      setInvite(null);
      if (caller === FIRST_CALLS.marketing) return travel(caller.place, toAd);
      play(caller, cause, caller.case && atDoor(caller)?.stop);
    };
    // Somebody new gets a problem the AI has just made up. Without one the people from our own street call.
    return <ColdOpen invited={invite?.skin} callerFor={(field) => callerFor(field) ?? FIRST_CALLS[field]} onCareer={(career) => save({ career })} onLevel={learned} onDrive={drive} onLook={look} />;
  }
  const enter = () => enterStudio(() => setView('open'));
  if (now === 'title' || !saved) return <Title onPlay={() => { warmUp(); if (savedNow().player) enter(); else { sound('paper'); setView('join'); } }} />;
  if (now === 'join') return <Join onDone={enter} />;
  // Somebody who played before there was a card fills it in the next time they are in town.
  if (!saved.player) return <Join onDone={() => setView('town')} />;
  /** Doors with a flow of their own. The rest of the town comes from `SKINS` and `FIELDS`. */
  const own: Own = { post: { go: openPage, half: Boolean(saved.page && saved.page.scene !== 'later') }, walt: { go: toAd, half: adHalf(saved) } };
  return <Town saved={saved} own={own} onPlay={(skin, stop) => play(skin, undefined, stop)} onLevel={(level) => save({ level })} />;
};
