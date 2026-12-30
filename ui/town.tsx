'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';

import { LINES } from '@/game/ad-lines';
import { fame, nextStep, type Call } from '@/game/calls';
import { FIELDS, fieldOf, OWN_DOORS, type Field } from '@/game/fields';
import { buildMission, FAMILIES } from '@/game/mission';
import { SKINS } from '@/game/skins';
import type { FieldId, Level, Size, Skin } from '@/game/types';
import { live } from '@/world/live';
import { pin } from '@/world/pins';
import { setStage, stage, steering, useStage, type Caller, type CallStop, type StopId } from '@/world/stage';
import { middle, STOPS } from '@/world/town-map';

import { useLive } from './api';
import { callFrom, makeOwn, useCalls, useInventing } from './calls';
import { Guide } from './guide/guide';
import { Heading } from './kit/heading';
import { Hud } from './kit/hud';
import { sentence } from './kit/sentence';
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

const LEVEL: Record<Level, string> = { none: 'Plain words', some: 'A little code', job: 'I write code' };
const KIND: Record<Size, string> = { shop: 'Small shop', mid: 'Company', big: 'World company' };

/** A place where somebody waits right now: a call, a job left half done, or the desk where you make your own. */
interface Door {
  stop: StopId;
  name: string;
  field: FieldId | null;
  skin: Skin | null;
  size?: Size;
  half: boolean;
  call?: Call;
}
const known = (id: string) => SKINS.some((skin) => skin.id === id);
const WORKSHOP = 'workshop';

/** There is no fixed list. Who is on it changes while you look. */
const doorsOf = ({ job, parked, calls }: Saved, own: Own): Door[] => {
  const started = [...(job && job.play.scene !== 'later' ? [job] : []), ...Object.values(parked)].map(({ skin, stop }): Door => ({
    stop: (stop ?? (known(skin.id) ? skin.id : WORKSHOP)) as StopId, name: skin.place, field: skin.case?.field ?? fieldOf(skin.id).id, size: skin.case?.size ?? 'shop', skin, half: true,
  }));
  const open = Object.entries(own).filter(([, one]) => one?.half).map(([id]): Door => ({ stop: id as StopId, name: OWN_DOORS[id].name, field: fieldOf(id).id, size: 'shop', skin: null, half: true }));
  const ringing = calls.map((call): Door => ({ stop: call.stop as StopId, name: call.skin?.place ?? OWN_DOORS[call.stop].name, field: call.field, size: call.size, skin: call.skin, half: false, call }));
  const make: Door = { stop: WORKSHOP, name: 'Make your own job', field: null, skin: null, half: started.some(({ stop }) => stop === WORKSHOP) };
  const all = [...started, ...open].filter(({ stop }) => stop !== WORKSHOP);
  return [...all, ...ringing.filter(({ stop }) => !all.some((one) => one.stop === stop)), make];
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
    // Every new job is played through by the machine before a person sees it.
    const skin = await makeOwn(wish.trim(), saved.career ?? 'code', () => setBusy('We test the job before you get it...'));
    setBusy('');
    if (typeof skin === 'string') return setNote({ off: 'Nobody calls tonight. Try the jobs in town.', budget: 'No more calls today. Try again tomorrow.', limit: 'You made three jobs today. More tomorrow!', error: 'That job failed our own test. Try it again, or name another place.' }[skin]);
    sound('ring');
    setNote(`${skin.client.name} called, from ${skin.place}. Take the job?`);
    setWish('');
    save((now) => ({ made: [skin, ...now.made.filter(({ id }) => id !== skin.id)].slice(0, 12) }));
  };
  return (
    <>
      <Shout as="h2" className="title" lines={['Make your', 'own job']} />
      <p className="hook">Name any place. The AI makes up who works there, and what goes wrong.</p>
      <form className="speak" onSubmit={(event) => { event.preventDefault(); void make(); }}>
        <input value={wish} maxLength={80} onChange={(event) => setWish(event.target.value)} placeholder="a swimming pool" aria-label="A kind of place" disabled={Boolean(busy) || live === false} />
        <button type="submit" disabled={wish.trim().length < 3 || Boolean(busy) || live === false}>Ring</button>
      </form>
      <div role="status">{(busy || note || live === false) && <p className="hook small">{busy || note || 'Nobody calls tonight. The AI is asleep.'}</p>}</div>
      {saved.made.length > 0 && <ul className="made scroll">{saved.made.map((skin) => <li key={skin.id}><Slab size="small" more={`${skin.place}${saved.best[skin.id] ? `. Best: ${saved.best[skin.id].stars} of 18` : ''}`} onClick={() => onPlay(skin)}>{skin.title}</Slab></li>)}</ul>}
      <Slab tone="back" size="small" onClick={no}>Not now</Slab>
    </>
  );
};

/** What kind of work waits here: what the AI does, what you do. It stands on every door, so nobody has to guess. */
const Work = ({ field: { name, ai, you, minutes }, size, children }: { field: Field; size?: Size; children?: ReactNode }) => (
  <>
    <p className="work"><span>{ai}</span> <b>{you}</b></p>
    <p className="deal"><b>{name}</b>{size && <span>{KIND[size]}</span>}<span>{size === 'big' ? minutes + 3 : minutes} minutes</span>{children}</p>
  </>
);

const EXTRA: Record<Size, string | null> = { shop: null, mid: 'Two people here do not agree. You find out who is right.', big: 'Many people get what you ship. You decide who gets it first.' };

const Offer = ({ door: { stop, field, size, skin, half, call }, saved, go, no }: { door: Door; saved: Saved; go: () => void; no: () => void }) => {
  const own = OWN_DOORS[stop];
  const best = saved.best[skin?.id ?? stop];
  return (
    <>
      <Shout as="h2" className="title" lines={skin ? breakTitle(skin.title) : own.title} />
      <p className="hook">{skin ? sentence(skin.hook) : own.hook}</p>
      {call?.sent && <p className="hook small sent">{call.sent} told them about you.</p>}
      <Work field={FIELDS.find(({ id }) => id === field) ?? FIELDS[0]} size={size}>{call?.fresh && <em>Made up a minute ago</em>}{best && best.stars > 0 && <span>Best: {best.stars} of 18</span>}</Work>
      {size && EXTRA[size] && <p className="hook small">{EXTRA[size]}</p>}
      <div className="doors"><Slab tone="sun" onClick={go}>{half ? 'Go on' : 'Take the job'}</Slab><Slab tone="back" size="small" onClick={no}>Not now</Slab></div>
    </>
  );
};

const HEARD = ['Only shops know you yet.', 'Companies know your name.', 'The whole world knows you.'];

/** Three careers, and how far your name has come in each. Changing it is free. */
const Career = ({ saved, onPick, onClose }: { saved: Saved; onPick: (field: FieldId) => void; onClose: () => void }) => {
  const box = useRef<HTMLElement>(null);
  useEffect(() => { box.current?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true }); }, []);
  return (
    <section className="choice" ref={box} aria-label="Your work">
      <Heading level="h2" className="shout">What do you do?</Heading>
      <ul>
        {FIELDS.map(({ id, name, ai, you }) => {
          const trust = saved.trust[id], next = nextStep(trust);
          return (
            <li key={id}>
              <Slab tone={saved.career === id ? 'sun' : 'ink'} aria-pressed={saved.career === id} onClick={() => onPick(id)} more={<><span>{ai} {you}</span><em>{HEARD[fame(trust)]}{next && ` ${next.jobs === 1 ? 'One more good job' : `${next.jobs} more good jobs`}, and ${next.size === 'mid' ? 'bigger companies' : 'the biggest companies'} call.`}</em></>}>{name}<span className="trust" aria-hidden="true">{[0, 1, 2, 3, 4, 5, 6].map((n) => <i key={n} data-on={n < trust || undefined} data-step={n === 2 || n === 6 || undefined} />)}</span></Slab>
            </li>
          );
        })}
      </ul>
      <Slab tone="back" size="small" onClick={onClose}>Back to town</Slab>
    </section>
  );
};

/** The phone rings. Taking it is a choice, and nobody is angry when you let it ring. */
const Ringing = ({ door: { name, skin, call }, onTake, onLeave }: { door: Door; onTake: (byKey: boolean) => void; onLeave: () => void }) => (
  <motion.section className={`rings ${call!.size}`} role="status" initial={{ x: 60, opacity: 0, rotate: 3 }} animate={{ x: 0, opacity: 1, rotate: -1 }} exit={{ x: 300, opacity: 0, transition: { duration: 0.16 } }} transition={{ type: 'spring', stiffness: 420, damping: 24 }}>
    <p className="who"><i aria-hidden="true" /><b>{name}</b> {call!.sent ? `calls. ${call!.sent} told them about you.` : 'is calling.'}</p>
    <p className="says">{skin?.hook ?? OWN_DOORS[call!.stop].hook}</p>
    <div className="doors"><Slab tone="sun" size="small" onClick={({ detail }) => onTake(detail === 0)}>Drive there</Slab><Slab tone="back" size="small" onClick={onLeave}>Let it ring</Slab></div>
  </motion.section>
);

/** Points from the edge of the picture to the place you should see next. */
const Pointer = ({ to, name }: { to: StopId; name: string }) => {
  const box = useRef<HTMLDivElement>(null);
  const [x, z] = middle(STOPS[to].road);
  useEffect(() => {
    let handle = 0, frame = 0;
    const signs = () => document.querySelectorAll<HTMLElement>('.roofs .roof');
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
      // Two signs on top of each other can't be read, so the one of a door steps back for this one.
      if (++frame % 8) return;
      const own = far ? word.getBoundingClientRect() : null;
      for (const sign of signs()) {
        const { left: from, right: until, top: high, bottom: low } = sign.firstElementChild!.getBoundingClientRect();
        sign.toggleAttribute('data-under', Boolean(own && from < own.right + 12 && until > own.left - 12 && high < own.bottom + 12 && low > own.top - 12));
      }
    };
    look();
    return () => { cancelAnimationFrame(handle); signs().forEach((sign) => sign.removeAttribute('data-under')); };
  }, [x, z]);
  return <div className="guide" ref={box} aria-hidden="true"><i /><b>{name}</b></div>;
};

let trips = 0;

/** A finger or the arrows? The guide says how to drive in the words that fit. */
const fingers = () => matchMedia('(any-pointer: coarse)').matches;

/** The bar that shows how long somebody still waits. */
const left = ({ at, until }: Call) => ({ animationDuration: `${until - at}ms`, animationDelay: `${at - Date.now()}ms` });

/** `fresh` is the first evening: somebody has just called, and the van finds them by itself. */
export const Town = ({ saved, fresh, own, onPlay, onLevel }: { saved: Saved; fresh: boolean; own: Own; onPlay: (skin: Skin, stop?: StopId) => void; onLevel: (level: Level) => void }) => {
  const { near, ready, works } = useStage();
  const [going, setGoing] = useState<StopId | null>(null);
  const [asking, setAsking] = useState<'level' | 'career' | null>(saved.career || fresh ? null : 'career');
  const [shelf, setShelf] = useState(false);
  const job = useRef<HTMLElement>(null);
  const list = useRef<HTMLElement>(null);
  const touch = useSyncExternalStore(() => () => undefined, fingers, () => false);
  const inventing = useInventing();
  // The job is on the screen at once. The van needs a moment to get there, and may roll a little too far.
  const [no, setNo] = useState<StopId | null>(null);
  const doors = doorsOf(saved, own);
  const doorAt = (stop: StopId | null) => doors.find((one) => one.stop === stop) ?? null;
  const here = doorAt(going)?.stop ?? doorAt(near)?.stop ?? null;
  // A job that was put aside comes back once the van has left it.
  if (no && here !== no) setNo(null);
  const at = here === no ? null : here;
  const door = doorAt(at);
  /** Where the arrow points: what is half done, then who has waited longest. */
  const up = doors[0];
  useCalls(!shelf, here);

  // A call that came while you are here is said out loud. The ones from before are only on the list.
  const [heard, setHeard] = useState(() => saved.calls.map(({ id }) => id));
  const news = doors.filter(({ call }) => call && !heard.includes(call.id)).at(-1) ?? null;
  const newest = news?.call?.id;
  const leave = useCallback((id: string) => setHeard((now) => [...now, id]), []);
  useEffect(() => {
    if (!newest) return;
    sound('ring');
    const timer = setTimeout(() => leave(newest), 14_000);
    return () => clearTimeout(timer);
  }, [newest, leave]);

  const { calls, trust } = saved;
  useEffect(() => {
    // Shops of the town have their own sign. The others hang one up when they call.
    setStage({ calls: Object.fromEntries(doorsOf(saved, own).flatMap(({ stop, name, skin, field }): [CallStop, Caller][] => (/\d$/.test(stop) && skin ? [[stop as CallStop, { name, field: field!, look: skin.client.look }]] : []))) });
  }, [calls, saved.parked, saved.job]); // eslint-disable-line react-hooks/exhaustive-deps -- the signs change only with these
  useEffect(() => { setStage({ fame: fame(Math.max(...Object.values(trust))) }); }, [trust]);

  useShot({ place: shelf ? 'studio' : 'town', shot: shelf ? 'shelf' : 'drive', open: doors.map(({ stop }) => stop), stop: at ?? up.stop, power: true });
  useEffect(() => { music('town'); }, []);

  // At a door the first sentences are fetched, so the client talks at once.
  const skin = door?.skin;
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

  // Taking the wheel cancels the trip. On the first evening the van finds the caller by itself when nobody steers.
  const first = up.stop;
  useEffect(() => {
    if (shelf || asking) return;
    let idle = 0;
    const timer = setInterval(() => {
      const steers = Math.hypot(steering.x, steering.y) > 0.12 || steering.touch;
      if (steers) { idle = -1e3; setGoing(null); }
      else if (fresh && ready && !stage().near && !going && ++idle === 45) drive(first);
    }, 120);
    return () => clearInterval(timer);
  }, [fresh, ready, going, shelf, asking, drive, first]);

  // The list goes away at a door. Who chose with the keyboard finds the job next, and later the list again.
  const chose = useRef(false);
  useEffect(() => {
    if (!chose.current) return;
    const find = () => (at ? job.current?.querySelector<HTMLElement>('.slab.sun, input') : list.current?.querySelector<HTMLElement>('.slab'))?.focus();
    find();
    // The slip that rings has to leave first.
    const late = setTimeout(find, 340);
    return () => clearTimeout(late);
  }, [at]);

  const notNow = () => { setNo(here); setGoing(null); };
  const go = !door || door.stop === WORKSHOP ? null : door.skin ? () => onPlay(door.skin!, door.stop) : own[door.stop]?.go ?? null;
  useEnter(shelf || asking ? null : go);

  /** From the shelf you can go to a shop you know, also when nobody rang. They are glad to see you. */
  const visit = (to: StopId) => { if (to !== WORKSHOP && !doorAt(to)) { const call = callFrom(to, fieldOf(to).id); setHeard((now) => [...now, call.id]); save((now) => ({ calls: [...now.calls, call] })); } drive(to); };
  if (shelf) return <Shelf saved={saved} onBack={() => travel('The town', () => setShelf(false))} onDrive={(to) => travel('The town', () => { setShelf(false); visit(to); })} />;

  const jars = saved.caught.length;
  const field = FIELDS.find(({ id }) => id === saved.career);
  const ask = (what: 'level' | 'career') => { sound('tap'); setAsking(asking === what ? null : what); };
  const more = ({ field: kind, size, half, call }: Door) => (kind ? <>{half ? 'Half done' : call?.fresh ? 'Brand new' : KIND[size ?? 'shop']}{saved.career !== kind && `, ${FIELDS.find(({ id }) => id === kind)!.name}`}{call && <i className="left" style={left(call)} />}</> : undefined);
  return (
    <main className={`ui game town ${at || asking ? 'at' : ''}`} style={{ '--doors': doors.length } as CSSProperties}>
      <Heading className="sr">The town at night. Choose who you want to help.</Heading>
      <Hud guide={{ flow: 'town', scene: at ? 'offer' : 'town' }} />
      <div className="yours">
        <button type="button" className="word" aria-expanded={asking === 'career'} aria-label={field ? `Your work: ${field.name}. Change it` : 'Choose your work'} onClick={() => ask('career')}>{field?.name ?? 'Choose your work'}</button>
        {jars > 0 && <button type="button" className="word" onClick={() => travel('The shelf', () => setShelf(true))}>{jars === 1 ? '1 bug in a jar' : `${jars} bugs in jars`}</button>}
        {(!field || field.id === 'code') && <button type="button" className="word" aria-expanded={asking === 'level'} aria-label={`How much code you see: ${LEVEL[saved.level ?? 'none']}. Change it`} onClick={() => ask('level')}>{LEVEL[saved.level ?? 'none']}</button>}
      </div>

      <div className="roofs" aria-hidden="true">
        {doors.map((one) => <div key={one.stop} className="roof" ref={pin(`stop-${one.stop}`)}><button type="button" tabIndex={-1} onClick={() => { sound('tap'); chose.current = false; drive(one.stop); }}>{one.name}{one.size && <small>{one.half ? 'Half done' : KIND[one.size]}</small>}</button></div>)}
        {fresh && up.stop !== WORKSHOP && <div className="hello" ref={pin('van')}><b>{up.skin ? `${up.skin.client.name} waits!` : 'Somebody waits!'}</b></div>}
      </div>
      {!at && !asking && works && up.stop !== WORKSHOP && <Pointer key={up.stop} to={up.stop} name={up.name} />}

      <AnimatePresence>{news && !at && !asking && <Ringing key={newest} door={news} onTake={(byKey) => { leave(newest!); chose.current = byKey; drive(news.stop); }} onLeave={() => leave(newest!)} />}</AnimatePresence>
      <nav className="places" ref={list} aria-label="Who needs you now">
        <p className="now" aria-live="off">{doors.length > 1 ? 'They need you now' : 'The phone is quiet'}{inventing && <small>The AI thinks up a new job...</small>}</p>
        <ul>
          {doors.map((one) => <li key={`${one.stop}/${one.call?.id ?? ''}`}><Slab size="small" className={one === up && one.stop !== WORKSHOP ? 'next-one' : ''} aria-current={at === one.stop ? 'location' : undefined} more={more(one)} onClick={({ detail }) => { chose.current = detail === 0; drive(one.stop); }}>{one.name}</Slab></li>)}
        </ul>
      </nav>

      <AnimatePresence mode="wait">
        {asking ? (
          <motion.div key={asking} className="offer" initial={{ x: 90, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 700, opacity: 0 }} transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}>
            {asking === 'level' ? <LevelQuestion now={saved.level} onLevel={(level) => { onLevel(level); setAsking(null); }} /> : <Career saved={saved} onPick={(career) => { save({ career }); setAsking(null); }} onClose={() => setAsking(null)} />}
          </motion.div>
        ) : door && (
          <motion.section ref={job} key={`${door.stop}/${door.skin?.id ?? ''}`} className="offer" data-over aria-label={door.name} initial={{ x: 90, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 700, rotate: 5, opacity: 0, transition: { duration: 0.16, ease: [0.7, 0, 0.84, 0] } }} transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}>
            {door.stop === WORKSHOP ? <Workshop saved={saved} onPlay={(skin) => onPlay(skin, WORKSHOP)} no={notNow} /> : <Offer door={door} saved={saved} go={go ?? notNow} no={notNow} />}
          </motion.section>
        )}
      </AnimatePresence>
      <p className="sr" role="status">{door ? `You are at ${door.name}` : ''}</p>
      <Steer />
      {!asking && <Guide flow="town" scene={at ? 'offer' : !fresh ? 'free' : touch ? 'first-touch' : 'first-keys'} />}
    </main>
  );
};
