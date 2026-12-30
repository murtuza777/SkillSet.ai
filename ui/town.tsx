'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';

import { runChecks } from '@/game/box';
import { buildMission, FAMILIES } from '@/game/mission';
import { prove } from '@/game/prove';
import { SKINS } from '@/game/skins';
import type { Level, Skin } from '@/game/types';
import { live } from '@/world/live';
import { pin } from '@/world/pins';
import { setStage, stage, steering, useStage, type StopId } from '@/world/stage';
import { middle, STOPS } from '@/world/town-map';

import { api, useLive } from './api';
import { Heading } from './kit/heading';
import { Hud } from './kit/hud';
import { Slab } from './kit/slab';
import { useShot } from './kit/use-shot';
import { travel } from './kit/wipe';
import { LevelQuestion, Shout, useEnter } from './open';
import { Shelf } from './shelf';
import { music, sound } from './sound';
import { Steer } from './steer';
import { save, type Saved } from './store';

const NAMES: Record<StopId, string> = { rosa: "Rosa's", theo: "Theo's", mina: "Mina's", post: 'The Harbour Post', workshop: 'Make your own job' };
const PLACES = Object.keys(NAMES) as StopId[];
const LEVEL: Record<Level, string> = { none: 'No code, please', some: 'A little code', job: 'I write code' };

const skinAt = (id: StopId) => SKINS.find((skin) => skin.id === id);
const jarsOf = ({ family }: Skin, caught: string[]) => caught.filter((jar) => jar.startsWith(`${family}/`)).length;

/** Is there a job half done here? */
const half = (id: StopId, { job, parked, page }: Saved) => {
  if (id === 'post') return Boolean(page && page.scene !== 'later');
  const own = (skin: Skin) => (id === 'workshop' ? !SKINS.some((one) => one.id === skin.id) : skin.id === id);
  return Boolean(job && job.play.scene !== 'later' && own(job.skin)) || Object.values(parked).some(({ skin }) => own(skin));
};
/** Places where something is still to do: half a job, a bug not caught, a page not made. */
const toDo = (saved: Saved) => PLACES.filter((id) => {
  const skin = skinAt(id);
  return half(id, saved) || (skin ? jarsOf(skin, saved.caught) < Object.keys(FAMILIES[skin.family].causes).length : id === 'post' ? !saved.best.post : true);
});
/** Something half done comes first, then the next place nobody has helped yet. */
const nextUp = (saved: Saved): StopId => PLACES.find((id) => half(id, saved)) ?? PLACES.find((id) => id !== 'workshop' && !saved.best[id]) ?? toDo(saved)[0] ?? 'workshop';

/** Long titles need smaller letters to stay on three lines. */
const breakTitle = (text: string) => {
  const words = text.split(' ');
  const most = Math.max(11, Math.ceil(text.length / 3) + 1);
  return words.reduce<string[]>((lines, word) => {
    const last = lines.at(-1);
    if (last && `${last} ${word}`.length <= most) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
    return lines;
  }, []);
};

const Workshop = ({ saved, onPlay, no }: { saved: Saved; onPlay: (skin: Skin) => void; no: () => void }) => {
  const live = useLive();
  const [wish, setWish] = useState('');
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');
  const make = async () => {
    if (busy || wish.trim().length < 3 || live === false) return;
    setNote('');
    setBusy('Somebody is calling...');
    sound('ring');
    const answer = await api.make(wish.trim());
    if (!answer.live) {
      setNote({ off: 'Nobody calls tonight. Try the jobs in town.', budget: 'No more calls today. Try again tomorrow.', limit: 'You made three jobs today. More tomorrow!', error: 'The line went dead. Please try again.' }[answer.why]);
      return setBusy('');
    }
    if (answer.refused || !answer.skin) {
      setNote('Nobody in town has a job like that. Try "a swimming pool".');
      return setBusy('');
    }
    // Every version is played through by the machine before a person sees it.
    setBusy('We test the job before you get it...');
    const { skin } = answer;
    const problems = (await Promise.all(Object.keys(FAMILIES[skin.family].causes).map((cause) => prove(buildMission(skin, cause), runChecks)))).flat();
    setBusy('');
    if (problems.length) return setNote('That job failed our own test. Try another wish.');
    sound('ring');
    setNote(`${skin.client.name} called, from ${skin.place}. Take the job?`);
    setWish('');
    save((now) => ({ made: [skin, ...now.made.filter(({ id }) => id !== skin.id)].slice(0, 12) }));
  };
  return (
    <>
      <Shout as="h2" className="title" lines={['Make your', 'own job']} />
      <p className="hook">Name any app or place. Somebody there needs you.</p>
      <form className="speak" onSubmit={(event) => { event.preventDefault(); void make(); }}>
        <input value={wish} maxLength={80} onChange={(event) => setWish(event.target.value)} placeholder="a hospital booking app" aria-label="A kind of app or place" disabled={Boolean(busy) || live === false} />
        <button type="submit" disabled={wish.trim().length < 3 || Boolean(busy) || live === false}>Ring</button>
      </form>
      <div role="status">{(busy || note || live === false) && <p className="hook small">{busy || note || 'Nobody calls tonight. The AI is asleep.'}</p>}</div>
      {saved.made.length > 0 && <ul className="made scroll">{saved.made.map((skin) => <li key={skin.id}><Slab size="small" more={`${skin.place}${saved.best[skin.id] ? `. Best: ${saved.best[skin.id].stars} of 18` : ''}`} onClick={() => onPlay(skin)}>{skin.title}</Slab></li>)}</ul>}
      <Slab tone="back" size="small" onClick={no}>Not now</Slab>
    </>
  );
};

interface Doors { go: () => void; no: () => void }

const PostJob = ({ saved, go, no }: Doors & { saved: Saved }) => (
  <>
    <Shout as="h2" className="title" lines={['Four', 'seconds']} />
    <p className="hook">Phone readers look for four seconds. Then they leave.</p>
    <p className="deal"><b>8 minutes</b></p>
    <div className="doors"><Slab tone="sun" onClick={go}>{half('post', saved) ? 'Go on' : saved.best.post ? 'Again, new readers' : 'Take the job'}</Slab><Slab tone="back" size="small" onClick={no}>Not now</Slab></div>
  </>
);

const Job = ({ skin, saved, go, no }: Doors & { skin: Skin; saved: Saved }) => {
  const all = Object.keys(FAMILIES[skin.family].causes).length;
  const got = jarsOf(skin, saved.caught);
  const best = saved.best[skin.id];
  return (
    <>
      <Shout as="h2" className="title" lines={breakTitle(skin.title)} />
      <p className="hook">{skin.hook}.</p>
      <p className="deal"><b>6 minutes</b>{got > 0 && <span>{got} of {all} bugs in jars</span>}{best && best.stars > 0 && <span>Best: {best.stars} of 18</span>}</p>
      <div className="doors"><Slab tone="sun" onClick={go}>{half(skin.id as StopId, saved) ? 'Go on' : best ? 'Again, new cause' : 'Take the job'}</Slab><Slab tone="back" size="small" onClick={no}>Not now</Slab></div>
    </>
  );
};

/** Points from the edge of the picture to the place you should see next. */
const Guide = ({ to }: { to: StopId }) => {
  const box = useRef<HTMLDivElement>(null);
  const [x, z] = middle(STOPS[to].road);
  useEffect(() => {
    let handle = 0;
    const [c, s] = [Math.cos(0.24), Math.sin(0.24)];
    const look = () => {
      handle = requestAnimationFrame(look);
      const element = box.current;
      if (!element) return;
      const [dx, dz] = [x - live.van.x, z - live.van.z];
      const [right, down] = [dx * c - dz * s, (dx * s + dz * c) * 0.76];
      const word = element.lastElementChild as HTMLElement;
      const [w, h] = [innerWidth / 2 - word.offsetWidth / 2 - 56, innerHeight / 2 - (innerWidth < 720 ? 190 : 120)];
      const part = Math.min(w / Math.abs(right || 1e-3), h / Math.abs(down || 1e-3));
      // About 60 pixels are one step in the world. When the door is in the picture its own name is enough.
      const far = Math.hypot(right, down) * (innerHeight / 8.6) > Math.min(w, h) * 0.95;
      element.dataset.on = far && stage().shot === 'drive' ? 'yes' : 'no';
      element.style.translate = `${innerWidth / 2 + right * part}px ${innerHeight / 2 + down * part}px`;
      // The arrow walks around its word, so it never lies on it.
      const turn = Math.atan2(down, right);
      element.style.setProperty('--to', `${turn}rad`);
      element.style.setProperty('--off', `${Math.min(word.offsetWidth / 2 / Math.abs(Math.cos(turn) || 1e-3), word.offsetHeight / 2 / Math.abs(Math.sin(turn) || 1e-3)) + 26}px`);
    };
    look();
    return () => cancelAnimationFrame(handle);
  }, [x, z]);
  return <div className="guide" ref={box} aria-hidden="true"><i /><b>{NAMES[to]}</b></div>;
};

let trips = 0;

export const Town = ({ saved, fresh, onPlay, onPage, onLevel }: { saved: Saved; fresh: boolean; onPlay: (skin: Skin) => void; onPage: () => void; onLevel: (level: Level) => void }) => {
  const { near, ready, works } = useStage();
  const [going, setGoing] = useState<StopId | null>(null);
  const [asking, setAsking] = useState(false);
  const [shelf, setShelf] = useState(false);
  const job = useRef<HTMLElement>(null);
  const list = useRef<HTMLElement>(null);
  const up = nextUp(saved);
  // The job is on the screen at once. The van needs a moment to get there, and may roll a little too far.
  const [no, setNo] = useState<StopId | null>(null);
  const here = going ?? near;
  // A job that was put aside comes back once the van has left it.
  if (no && here !== no) setNo(null);
  const at = here === no ? null : here;
  const skin = at && skinAt(at);

  useShot({ place: shelf ? 'studio' : 'town', shot: shelf ? 'shelf' : 'drive', open: toDo(saved), stop: at ?? up, power: true });
  useEffect(() => { music('town'); }, []);

  const drive = useCallback((to: StopId) => {
    setGoing(to);
    setNo(null);
    setAsking(false);
    // Without the live town there is no road to drive: you are simply there.
    if (stage().ready) setStage({ drive: { to, n: ++trips } });
    else setStage({ near: to });
  }, []);
  useEffect(() => { if (ready && going && near !== going) setStage({ drive: { to: going, n: ++trips } }); }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps -- only when the world wakes up

  // Taking the wheel cancels the trip. On the first evening the van finds Rosa by itself when nobody steers.
  useEffect(() => {
    if (shelf) return;
    let idle = 0;
    const timer = setInterval(() => {
      const steers = Math.hypot(steering.x, steering.y) > 0.12 || steering.touch;
      if (steers) { idle = -1e3; setGoing(null); }
      else if (fresh && ready && !stage().near && !going && ++idle === 45) drive('rosa');
    }, 120);
    return () => clearInterval(timer);
  }, [fresh, ready, going, shelf, drive]);

  // The list goes away at a door. Who chose with the keyboard finds the job next, and later the list again.
  const chose = useRef(false);
  useEffect(() => {
    if (!chose.current) return;
    if (at) job.current?.querySelector<HTMLElement>('.slab.sun, input')?.focus();
    else list.current?.querySelector<HTMLElement>('.slab')?.focus();
  }, [at]);

  const notNow = () => { setNo(here); setGoing(null); };
  const go = at === 'post' ? onPage : skin ? () => onPlay(skin) : null;
  useEnter(shelf || asking ? null : go);

  if (shelf) return <Shelf saved={saved} onBack={() => travel('The town', () => setShelf(false))} onDrive={(to) => travel('The town', () => { setShelf(false); drive(to); })} />;

  const jars = saved.caught.length;
  return (
    <main className={`ui game town ${at || asking ? 'at' : ''}`}>
      <Heading className="sr">The town at night. Choose a place to go to.</Heading>
      <Hud />
      <div className="yours">
        <button type="button" className="word" onClick={() => travel('The shelf', () => setShelf(true))}>{jars === 1 ? '1 bug in a jar' : `${jars || 'No'} bugs in jars`}</button>
        <button type="button" className="word" aria-expanded={asking} aria-label={`How much code you see: ${LEVEL[saved.level ?? 'none']}. Change it`} onClick={() => { sound('tap'); setAsking(!asking); }}>{LEVEL[saved.level ?? 'none']}</button>
      </div>

      <div className="roofs" aria-hidden="true">
        {PLACES.map((id) => <div key={id} className="roof" ref={pin(`stop-${id}`)}><button type="button" tabIndex={-1} onClick={() => { sound('tap'); chose.current = false; drive(id); }}>{NAMES[id]}</button></div>)}
        {fresh && <div className="hello" ref={pin('van')}><b>Rosa waits!</b></div>}
      </div>
      {!at && works && <Guide to={up} />}

      <nav className="places" ref={list} aria-label="Places in town">
        <ul>
          {PLACES.map((id) => <li key={id}><Slab size="small" aria-current={at === id ? 'location' : undefined} more={half(id, saved) ? 'Half done' : undefined} onClick={({ detail }) => { chose.current = detail === 0; drive(id); }}>{id === 'post' ? <><span className="the">The </span>Harbour Post</> : NAMES[id]}</Slab></li>)}
        </ul>
      </nav>

      <AnimatePresence mode="wait">
        {asking ? (
          <motion.div key="ask" className="offer" initial={{ x: 90, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 700, opacity: 0 }} transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}>
            <LevelQuestion now={saved.level} onLevel={(level) => { onLevel(level); setAsking(false); }} />
          </motion.div>
        ) : at && (
          <motion.section ref={job} key={at} className="offer" data-over aria-label={NAMES[at]} initial={{ x: 90, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 700, rotate: 5, opacity: 0, transition: { duration: 0.16, ease: [0.7, 0, 0.84, 0] } }} transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}>
            {at === 'workshop' ? <Workshop saved={saved} onPlay={onPlay} no={notNow} /> : at === 'post' ? <PostJob saved={saved} go={onPage} no={notNow} /> : skin && <Job skin={skin} saved={saved} go={() => onPlay(skin)} no={notNow} />}
          </motion.section>
        )}
      </AnimatePresence>
      <p className="sr" role="status">{near ? `You are at ${NAMES[near]}` : ''}</p>
      <Steer />
    </main>
  );
};
