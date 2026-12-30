'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';

import { LINES } from '@/game/ad-lines';
import { runChecks } from '@/game/box';
import { FIELDS, fieldOf, OWN_DOORS, suggest, type Field, type Tip } from '@/game/fields';
import { buildMission, FAMILIES } from '@/game/mission';
import { prove } from '@/game/prove';
import { SKINS } from '@/game/skins';
import type { Level, Skin } from '@/game/types';
import { live } from '@/world/live';
import { pin } from '@/world/pins';
import { setStage, stage, steering, useStage, type StopId } from '@/world/stage';
import { middle, STOPS } from '@/world/town-map';

import { api, useLive } from './api';
import { Guide } from './guide/guide';
import { Heading } from './kit/heading';
import { Hud } from './kit/hud';
import { Slab } from './kit/slab';
import { useShot } from './kit/use-shot';
import { travel } from './kit/wipe';
import { LevelQuestion, Shout, useEnter } from './open';
import { Shelf } from './shelf';
import { music, sound } from './sound';
import { soon } from './sound/speech';
import { soonIn } from './sound/spoken';
import { Steer } from './steer';
import { save, type Saved } from './store';

/** Work that is not a mission from `SKINS` brings its own way in, and says if it is half done. */
export interface OwnJob { go: () => void; half: boolean }
export type Own = Partial<Record<string, OwnJob>>;

const skinAt = (id: StopId) => SKINS.find((skin) => skin.id === id);
/** Every kind of work, in the order of the fields, as soon as somebody stands at that door. */
const placesOf = (own: Own) => [...FIELDS.flatMap(({ jobs }) => jobs), 'workshop'].filter((id) => id in STOPS && (id === 'workshop' || skinAt(id as StopId) || (own[id] && OWN_DOORS[id]))) as StopId[];
const nameOf = (id: StopId) => (id === 'workshop' ? 'Make your own job' : OWN_DOORS[id]?.name ?? `${skinAt(id)?.client.name}'s`);
const LEVEL: Record<Level, string> = { none: 'Plain words', some: 'A little code', job: 'I write code' };

const jarsOf = ({ family }: Skin, caught: string[]) => caught.filter((jar) => jar.startsWith(`${family}/`)).length;

/** Is there a job half done here? */
const half = (id: StopId, { job, parked }: Saved, own: Own) => {
  if (own[id]) return own[id].half;
  const mine = (skin: Skin) => (id === 'workshop' ? !SKINS.some((one) => one.id === skin.id) : skin.id === id);
  return Boolean(job && job.play.scene !== 'later' && mine(job.skin)) || Object.values(parked).some(({ skin }) => mine(skin));
};
/** Places where something is still to do: half a job, a bug not caught, a page not made. */
const toDo = (saved: Saved, own: Own) => placesOf(own).filter((id) => {
  const skin = skinAt(id);
  return half(id, saved, own) || (skin ? jarsOf(skin, saved.caught) < Object.keys(FAMILIES[skin.family].causes).length : id === 'workshop' || !saved.best[id]);
});
/** What we would do next, and why. */
const nextUp = (saved: Saved, own: Own): Tip => {
  const places = placesOf(own);
  const tip = suggest(places, places.filter((id) => saved.best[id]), places.filter((id) => half(id, saved, own)));
  if (tip) return tip;
  const open = toDo(saved, own)[0];
  return open === 'workshop' ? { job: open, why: 'You helped them all. Now make one yourself.' } : { job: open, why: 'A bug is still loose there.' };
};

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

/** What kind of work waits here: what the AI does, what you do. It stands on every door, so nobody has to guess. */
const Work = ({ field: { name, ai, you, minutes }, best, children }: { field: Field; best?: boolean; children?: ReactNode }) => (
  <>
    <p className="work"><span>{ai}</span> <b>{you}</b></p>
    <p className="deal"><b>{name}</b><span>{minutes} minutes</span>{best && <em>Good first job</em>}{children}</p>
  </>
);

const OwnOffer = ({ id, saved, own, go, no }: Doors & { id: StopId; saved: Saved; own: Own }) => {
  const door = OWN_DOORS[id];
  return (
    <>
      <Shout as="h2" className="title" lines={door.title} />
      <p className="hook">{door.hook}</p>
      <Work field={fieldOf(id)} />
      <div className="doors"><Slab tone="sun" onClick={go}>{half(id, saved, own) ? 'Go on' : saved.best[id] ? door.again : 'Take the job'}</Slab><Slab tone="back" size="small" onClick={no}>Not now</Slab></div>
    </>
  );
};

const Job = ({ skin, saved, own, go, no }: Doors & { skin: Skin; saved: Saved; own: Own }) => {
  const all = Object.keys(FAMILIES[skin.family].causes).length;
  const got = jarsOf(skin, saved.caught);
  const best = saved.best[skin.id];
  return (
    <>
      <Shout as="h2" className="title" lines={breakTitle(skin.title)} />
      <p className="hook">{skin.hook}.</p>
      <Work field={fieldOf(skin.id)} best={!Object.keys(saved.best).length && skin.id === FIELDS[0].jobs[0]}>{best && got > 0 && <span>{got} of {all} bugs in jars</span>}{best && best.stars > 0 && <span>Best: {best.stars} of 18</span>}</Work>
      <div className="doors"><Slab tone="sun" onClick={go}>{half(skin.id as StopId, saved, own) ? 'Go on' : best ? 'Again, new cause' : 'Take the job'}</Slab><Slab tone="back" size="small" onClick={no}>Not now</Slab></div>
    </>
  );
};

/** For people who do not know the names: what do you like? One answer is ours, with a reason. */
const Choice = ({ saved, own, tip, onDrive, onClose }: { saved: Saved; own: Own; tip: Tip; onDrive: (to: StopId) => void; onClose: () => void }) => {
  const places = placesOf(own);
  const box = useRef<HTMLElement>(null);
  useEffect(() => { if (box.current?.contains(document.activeElement)) return; box.current?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true }); }, []);
  const fields = FIELDS.map((field) => ({ field, doors: field.jobs.filter((id) => places.includes(id as StopId)) as StopId[] })).filter(({ doors }) => doors.length);
  return (
    <section className="choice" ref={box} aria-label="Help me choose">
      <Heading level="h2" className="shout">What do you like?</Heading>
      <ul>
        {fields.map(({ field, doors }) => {
          const ours = doors.includes(tip.job as StopId);
          // Not a job they have done already, when there is another one of this kind.
          const to = ours ? (tip.job as StopId) : doors.find((id) => half(id, saved, own)) ?? doors.find((id) => !saved.best[id]) ?? doors[0];
          return (
            <li key={field.id}>
              <Slab tone={ours ? 'sun' : 'ink'} onClick={() => onDrive(to)} more={<><span>{field.ai} {field.you}</span>{ours && <em>{nameOf(to)}. {tip.why}</em>}</>}>{field.name}<span className="mins">{field.minutes} min</span></Slab>
            </li>
          );
        })}
      </ul>
      <Slab tone="back" size="small" onClick={onClose}>I look around</Slab>
    </section>
  );
};

/** Points from the edge of the picture to the place you should see next. */
const Pointer = ({ to }: { to: StopId }) => {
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
      const top = innerHeight / 2 + down * part;
      let left = innerWidth / 2 + right * part;
      // The list of names stands in that corner, so the sign stands beside it.
      const list = document.querySelector('.places')?.getBoundingClientRect();
      if (list && list.width < innerWidth / 2 && top > list.top - 60) left = Math.max(left, list.right + word.offsetWidth / 2 + 70);
      element.style.translate = `${left}px ${top}px`;
      // The arrow walks around its word, so it never lies on it.
      const turn = Math.atan2(down, right);
      element.style.setProperty('--to', `${turn}rad`);
      element.style.setProperty('--off', `${Math.min(word.offsetWidth / 2 / Math.abs(Math.cos(turn) || 1e-3), word.offsetHeight / 2 / Math.abs(Math.sin(turn) || 1e-3)) + 26}px`);
    };
    look();
    return () => cancelAnimationFrame(handle);
  }, [x, z]);
  return <div className="guide" ref={box} aria-hidden="true"><i /><b>{nameOf(to)}</b></div>;
};

let trips = 0;

/** A finger or the arrows? The guide says how to drive in the words that fit. */
const fingers = () => matchMedia('(any-pointer: coarse)').matches;

/** `fresh` is the first evening: Rosa has just called. `choose` opens the question "What do you like?" at once. */
export const Town = ({ saved, fresh, choose = false, own, onPlay, onLevel }: { saved: Saved; fresh: boolean; choose?: boolean; own: Own; onPlay: (skin: Skin) => void; onLevel: (level: Level) => void }) => {
  const { near, ready, works } = useStage();
  const [going, setGoing] = useState<StopId | null>(null);
  const [asking, setAsking] = useState<'level' | 'work' | null>(choose ? 'work' : null);
  const [shelf, setShelf] = useState(false);
  const job = useRef<HTMLElement>(null);
  const list = useRef<HTMLElement>(null);
  const places = placesOf(own);
  const tip = nextUp(saved, own);
  const up = tip.job as StopId;
  const touch = useSyncExternalStore(() => () => undefined, fingers, () => false);
  // The job is on the screen at once. The van needs a moment to get there, and may roll a little too far.
  const [no, setNo] = useState<StopId | null>(null);
  const here = going ?? near;
  // A job that was put aside comes back once the van has left it.
  if (no && here !== no) setNo(null);
  const at = here === no ? null : here;
  const skin = at && skinAt(at);

  useShot({ place: shelf ? 'studio' : 'town', shot: shelf ? 'shelf' : 'drive', open: toDo(saved, own), stop: at ?? up, power: true });
  useEffect(() => { music('town'); }, []);

  // At a door the first sentences are fetched, so the client talks at once.
  useEffect(() => { if (skin) soon(soonIn(buildMission(skin, Object.keys(FAMILIES[skin.family].causes)[0]), 'door')); else if (at === 'walt') soon(LINES.hello); }, [skin, at]);

  const drive = useCallback((to: StopId) => {
    setGoing(to);
    setNo(null);
    setAsking(null);
    // Without the live town there is no road to drive: you are simply there.
    if (stage().ready) setStage({ drive: { to, n: ++trips } });
    else setStage({ near: to });
  }, []);
  useEffect(() => { if (ready && going && near !== going) setStage({ drive: { to: going, n: ++trips } }); }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps -- only when the world wakes up

  // Taking the wheel cancels the trip. On the first evening the van finds Rosa by itself when nobody steers.
  useEffect(() => {
    if (shelf || asking) return;
    let idle = 0;
    const timer = setInterval(() => {
      const steers = Math.hypot(steering.x, steering.y) > 0.12 || steering.touch;
      if (steers) { idle = -1e3; setGoing(null); }
      else if (fresh && ready && !stage().near && !going && ++idle === 45) drive('rosa');
    }, 120);
    return () => clearInterval(timer);
  }, [fresh, ready, going, shelf, asking, drive]);

  // The list goes away at a door. Who chose with the keyboard finds the job next, and later the list again.
  const chose = useRef(false);
  useEffect(() => {
    if (!chose.current) return;
    const find = () => (at ? job.current?.querySelector<HTMLElement>('.slab.sun, input') : list.current?.querySelector<HTMLElement>('.slab'))?.focus();
    find();
    // The question "What do you like?" has to leave first.
    const late = setTimeout(find, 340);
    return () => clearTimeout(late);
  }, [at]);

  const notNow = () => { setNo(here); setGoing(null); };
  const go = !at ? null : own[at]?.go ?? (skin ? () => onPlay(skin) : null);
  useEnter(shelf || asking ? null : go);

  if (shelf) return <Shelf saved={saved} onBack={() => travel('The town', () => setShelf(false))} onDrive={(to) => travel('The town', () => { setShelf(false); drive(to); })} />;

  const jars = saved.caught.length;
  const ask = (what: 'level' | 'work') => { sound('tap'); setAsking(asking === what ? null : what); };
  return (
    <main className={`ui game town ${at || asking ? 'at' : ''}`} style={{ '--doors': places.length } as CSSProperties}>
      <Heading className="sr">The town at night. Choose a place to go to.</Heading>
      <Hud guide={{ flow: 'town', scene: 'town' }} />
      <div className="yours">
        {jars > 0 && <button type="button" className="word" onClick={() => travel('The shelf', () => setShelf(true))}>{jars === 1 ? '1 bug in a jar' : `${jars} bugs in jars`}</button>}
        <button type="button" className="word" aria-expanded={asking === 'level'} aria-label={`How much code you see: ${LEVEL[saved.level ?? 'none']}. Change it`} onClick={() => ask('level')}>{LEVEL[saved.level ?? 'none']}</button>
      </div>

      <div className="roofs" aria-hidden="true">
        {places.map((id) => <div key={id} className="roof" ref={pin(`stop-${id}`)}><button type="button" tabIndex={-1} onClick={() => { sound('tap'); chose.current = false; drive(id); }}>{nameOf(id)}{id !== 'workshop' && <small>{fieldOf(id).name}</small>}</button></div>)}
        {fresh && <div className="hello" ref={pin('van')}><b>Rosa waits!</b></div>}
      </div>
      {!at && !asking && works && <Pointer to={up} />}

      <nav className="places" ref={list} aria-label="Places in town">
        {!fresh && <Slab className="ask-me" size="small" tone={Object.keys(saved.best).length ? 'ink' : 'sun'} aria-expanded={asking === 'work'} onClick={() => ask('work')}>Help me choose</Slab>}
        <ul>
          {places.map((id) => <li key={id}><Slab size="small" className={id === up ? 'next-one' : ''} aria-current={at === id ? 'location' : undefined} more={id === 'workshop' ? undefined : <>{fieldOf(id).name}{half(id, saved, own) ? ', half done' : id === up ? (fresh || !Object.keys(saved.best).length ? ', start here' : ', next') : ''}</>} onClick={({ detail }) => { chose.current = detail === 0; drive(id); }}>{nameOf(id).split(/^(The )|( job)$/).filter(Boolean).map((part) => (/^The $|^ job$/.test(part) ? <span key={part} className="the">{part}</span> : part))}</Slab></li>)}
        </ul>
      </nav>

      <AnimatePresence mode="wait">
        {asking ? (
          <motion.div key={asking} className="offer" initial={{ x: 90, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 700, opacity: 0 }} transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}>
            {asking === 'level' ? <LevelQuestion now={saved.level} onLevel={(level) => { onLevel(level); setAsking(null); }} /> : <Choice saved={saved} own={own} tip={tip} onDrive={(to) => { chose.current = true; drive(to); }} onClose={() => setAsking(null)} />}
          </motion.div>
        ) : at && (
          <motion.section ref={job} key={at} className="offer" data-over aria-label={nameOf(at)} initial={{ x: 90, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 700, rotate: 5, opacity: 0, transition: { duration: 0.16, ease: [0.7, 0, 0.84, 0] } }} transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}>
            {at === 'workshop' ? <Workshop saved={saved} onPlay={onPlay} no={notNow} /> : skin ? <Job skin={skin} saved={saved} own={own} go={() => onPlay(skin)} no={notNow} /> : own[at] && <OwnOffer id={at} saved={saved} own={own} go={own[at].go} no={notNow} />}
          </motion.section>
        )}
      </AnimatePresence>
      <p className="sr" role="status">{near ? `You are at ${nameOf(near)}` : ''}</p>
      <Steer />
      {!asking && <Guide flow="town" scene={at ? 'offer' : !fresh ? 'free' : touch ? 'first-touch' : 'first-keys'} />}
    </main>
  );
};
