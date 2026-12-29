'use client';

import { CalendarClock, Newspaper, Receipt, Sparkles, Utensils, Volume2, VolumeX } from 'lucide-react';
import { useState, type ComponentType } from 'react';

import { runChecks } from '@/game/box';
import { buildMission, FAMILIES } from '@/game/mission';
import { prove } from '@/game/prove';
import { SKINS } from '@/game/skins';
import type { FamilyId, Skin } from '@/game/types';

import { api, useLive } from './api';
import { art, Button, Heading, Stars, Thinking } from './bits';
import { sound } from './sound';
import { save, type Saved } from './store';

const ICONS: Record<FamilyId, ComponentType<{ 'aria-hidden'?: 'true' }>> = { twice: Receipt, 'last-one': Utensils, 'wrong-day': CalendarClock };
const SKILLS: [string, string][] = [['frame', 'Frame'], ['delegate', 'Delegate'], ['check', 'Check'], ['decide', 'Decide'], ['explain', 'Explain'], ['alone', 'On your own']];
/** Where each building stands on the picture, in percent. */
const SPOTS: Record<string, [number, number]> = { rosa: [47.1, 57.8], theo: [63.7, 69], mina: [26.4, 31.7], post: [67.8, 31.7], workshop: [47.1, 14] };

type Pick = 'rosa' | 'theo' | 'mina' | 'post' | 'workshop';

const Workshop = ({ saved, onPlay }: { saved: Saved; onPlay: (skin: Skin) => void }) => {
  const live = useLive();
  const [wish, setWish] = useState('');
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');
  const make = async () => {
    setNote('');
    setBusy('Somebody is calling');
    const answer = await api.make(wish.trim());
    if (!answer.live) {
      setNote({ off: 'The mission maker is asleep tonight. Please play one of the jobs in town.', budget: 'The mission maker has used its money for today. It starts again tomorrow.', limit: 'You made three jobs today. More tomorrow!', error: 'The line went dead. Please try again.' }[answer.why]);
      return setBusy('');
    }
    if (answer.refused || !answer.skin) {
      setNote('Nobody in town has a job like that. Try a kind of app or place, like "a swimming pool".');
      return setBusy('');
    }
    // Every version is played through by the machine before a person sees it.
    setBusy('Testing the job before you get it');
    const { skin } = answer;
    const problems = (await Promise.all(Object.keys(FAMILIES[skin.family].causes).map((cause) => prove(buildMission(skin, cause), runChecks)))).flat();
    setBusy('');
    if (problems.length) return setNote('That job did not pass our own test, so you do not get it. Please try another wish.');
    sound('ring');
    save((now) => ({ made: [skin, ...now.made.filter(({ id }) => id !== skin.id)].slice(0, 12) }));
  };
  return (
    <>
      <div className="shot workshop"><Sparkles aria-hidden="true" /></div>
      <Heading level="h2">Make your own job</Heading>
      <p>Name any app or place. The AI invents a client with a real problem, and we test it before you play it.</p>
      <form className="say" onSubmit={(event) => { event.preventDefault(); void make(); }}>
        <input value={wish} maxLength={80} onChange={(event) => setWish(event.target.value)} placeholder="a hospital booking app" aria-label="A kind of app or place" disabled={Boolean(busy)} />
      </form>
      {busy ? <Thinking>{busy}</Thinking> : <Button disabled={wish.trim().length < 3 || live === false} onClick={() => void make()}>Find me a client</Button>}
      {live === false && !note && <p className="hint">The mission maker is asleep tonight.</p>}
      {note && <p className="hint" role="status">{note}</p>}
      {saved.made.length > 0 && <ul className="made">{saved.made.map((skin) => <li key={skin.id}><button type="button" onClick={() => onPlay(skin)}><img src={art(`p-${skin.client.look}`)} alt="" /><span><b>{skin.title}</b>{skin.place}</span>{saved.best[skin.id] && <em>{saved.best[skin.id].stars} of 18</em>}</button></li>)}</ul>}
    </>
  );
};

/** Something unfinished comes first, then the next new job. */
const firstPick = ({ job, best }: Saved): Pick => {
  if (job && job.play.scene !== 'later') return SKINS.some(({ id }) => id === job.skin.id) ? (job.skin.id as Pick) : 'workshop';
  return (['rosa', 'theo', 'mina', 'post'] as const).find((id) => !best[id]) ?? 'workshop';
};

export const Town = ({ saved, onPlay, onPage, onLevel }: { saved: Saved; onPlay: (skin: Skin) => void; onPage: () => void; onLevel: () => void }) => {
  const [pick, setPick] = useState<Pick>(() => firstPick(saved));
  const skin = SKINS.find(({ id }) => id === pick);
  const running = saved.job && saved.job.play.scene !== 'later' ? saved.job : null;
  const choose = (id: Pick) => { sound('tap'); setPick(id); };
  const pins: { id: Pick; name: string; hook: string; icon: ComponentType<{ 'aria-hidden'?: 'true' }>; tone: string }[] = [
    ...SKINS.map(({ id, place, hook, family }) => ({ id: id as Pick, name: place, hook, icon: ICONS[family], tone: { twice: 'tom', 'last-one': 'blue', 'wrong-day': 'mint' }[family] })),
    { id: 'post', name: 'The Harbour Post', hook: 'Readers leave after four seconds', icon: Newspaper, tone: 'plum' },
    { id: 'workshop', name: 'Make your own job', hook: 'You name it, the AI calls', icon: Sparkles, tone: 'ink' },
  ];
  return (
    <main className="game town">
      <div className="stage-wrap day"><div className="stage">
        <img className="room" src={art('town')} alt="" />
        {pins.map(({ id, name, hook, icon: Icon, tone }) => (
          <button type="button" key={id} className={`pin ${pick === id ? 'sel' : ''}`} style={{ left: `${SPOTS[id][0]}%`, top: `${SPOTS[id][1]}%` }} aria-pressed={pick === id} onClick={() => choose(id)}>
            <span className={`sign ${tone}`}><Icon aria-hidden="true" /></span><span><b>{name}</b><small>{hook}</small></span>{saved.best[id]?.good && <i className="won" aria-label="Solved" />}
          </button>
        ))}
      </div></div>
      <section className="plate me"><img src={art('p-you')} alt="" /><div><b>Your studio</b><button type="button" onClick={onLevel}>{saved.level === 'none' ? 'I read no code' : saved.level === 'some' ? 'I read some code' : 'Code is my job'}</button></div><button type="button" className="mute" aria-pressed={!saved.sound} aria-label={saved.sound ? 'Turn sound off' : 'Turn sound on'} onClick={() => save({ sound: !saved.sound })}>{saved.sound ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}</button></section>
      <nav className="pin-list" aria-label="Jobs in town">{pins.map(({ id, name, icon: Icon, tone }) => <button type="button" key={id} aria-pressed={pick === id} onClick={() => choose(id)}><span className={`sign ${tone}`}><Icon aria-hidden="true" /></span>{name}</button>)}</nav>
      <div className="ticket-wrap" key={pick}><section className="job-card">
        {pick === 'workshop' ? <Workshop saved={saved} onPlay={onPlay} /> : pick === 'post' ? (
          <>
            <div className="shot"><img src={art('p-ines')} alt="" /></div>
            <Heading level="h2">Four seconds</Heading>
            <p>Phone readers open the Harbour Post and leave again. Give the direction for a new front page.</p>
            <dl><dt>You train</dt><dd>Taste, and saying why</dd><dt>Takes</dt><dd>5 to 10 minutes</dd><dt>Your crew</dt><dd>Scout, Quill, Ledger</dd></dl>
            <Button onClick={onPage}>{saved.page && saved.page.scene !== 'later' ? 'Go on' : 'Take the job'}</Button>
          </>
        ) : skin && (
          <>
            <div className="shot"><img src={art(`p-${skin.client.look}`)} alt="" /></div>
            <Heading level="h2">{skin.title}</Heading>
            <p>{skin.hook}. Find out what is really going on before {skin.client.name} opens tomorrow.</p>
            <dl><dt>You train</dt><dd>Briefing an AI, and catching its mistakes</dd><dt>Takes</dt><dd>10 to 15 minutes</dd><dt>Causes met</dt><dd>{saved.seen[skin.id]?.length ?? 0} of {Object.keys(FAMILIES[skin.family].causes).length}</dd></dl>
            <Button onClick={() => onPlay(skin)}>{running?.skin.id === skin.id || saved.parked[skin.id] ? 'Go on' : saved.seen[skin.id]?.length ? 'Take it again, new cause' : 'Take the job'}</Button>
          </>
        )}
      </section></div>
      <div className="town-side">
        {Object.keys(saved.skills).length > 0 && <section className="plate proved"><h2>What you have shown</h2>{SKILLS.map(([id, name]) => <div key={id}>{name}<Stars got={saved.skills[id] ?? 0} /></div>)}</section>}
        {running && running.skin.id !== pick && <section className="plate proved open"><h2>Still open</h2><p>{running.skin.title}</p><Button onClick={() => onPlay(running.skin)}>Go on</Button></section>}
      </div>
    </main>
  );
};
