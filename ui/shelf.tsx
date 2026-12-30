'use client';

import { useEffect, useState, type CSSProperties } from 'react';

import type { FamilyId } from '@/game/types';
import { recipeOf } from '@/world/recipe';
import { hear, setStage, type StopId } from '@/world/stage';

import { bugAt, bugName, JARS } from './bugs';
import { Heading } from './kit/heading';
import { Hud } from './kit/hud';
import { Receipt } from './kit/paper';
import { Slab } from './kit/slab';
import { useEnter } from './open';
import { sound } from './sound';
import type { Saved } from './store';

/** Where to look for them. The made-up ones can be anywhere. */
const HOME: Record<FamilyId, { stop: StopId; name: string } | null> = { twice: { stop: 'rosa', name: "Rosa's" }, 'last-one': { stop: 'theo', name: "Theo's" }, 'wrong-day': { stop: 'mina', name: "Mina's" }, 'bad-count': { stop: 'june', name: "June's" }, case: null };
const SKILLS: [string, string][] = [['frame', 'Find the real problem'], ['delegate', 'Brief the AI'], ['check', 'Prove it works'], ['decide', 'Make the call'], ['explain', 'Explain it'], ['alone', 'Work with no AI']];
const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen'];
/** With the made-up ones there is no last bug, so nobody ever has all of them. */
const count = (caught: string[]) => { const n = COUNT[caught.length] ?? String(caught.length); return caught.length === JARS.length && !caught.some((id) => id.startsWith('case/')) ? `All ${n.toLowerCase()}` : n; };
/** The low board has room for so many bugs of made-up problems. */
const NEWEST = 12;
/** The made-up problems the player had: the newest jars, and as long as there is room the ones that got away. */
const madeUp = ({ caught, met }: Saved) => {
  const jars = caught.filter((id) => id.startsWith('case/')).slice(-NEWEST), away = met.map((id) => `case/${id}`).filter((id) => !caught.includes(id));
  return [...jars, ...(jars.length < NEWEST ? away.slice(jars.length - NEWEST) : [])];
};
interface Place { id: string; family: FamilyId }
/** Every made-up bug has its own colour. */
const skin = ({ id, family }: Place) => (family === 'case' ? { '--skin': recipeOf(id).tones.main } as CSSProperties : undefined);

/** A jar for every bug. The caught ones tell you who sits inside, the others only where to look. */
export const Shelf = ({ saved, onBack, onDrive }: { saved: Saved; onBack: () => void; onDrive: (to: StopId) => void }) => {
  const { caught, skills } = saved;
  const more = madeUp(saved);
  const jars: Place[] = [...JARS, ...more.map((id): Place => ({ id, family: 'case' }))];
  const [pick, setPick] = useState(caught.at(-1) ?? JARS[0].id);
  const jar = jars.find(({ id }) => id === pick) ?? jars[0];
  const got = caught.includes(jar.id);
  const bug = bugAt(jar.id);
  const home = HOME[jar.family];
  const choose = (id: string) => { if (id !== pick) { sound('jar'); setPick(id); } };
  useEffect(() => hear('touch', ({ kind, id }) => { if (kind === 'jar') { sound('jar'); setPick(id); } }), []);
  useEffect(() => { setStage({ pick: jar.id }); return () => setStage({ pick: null }); }, [jar.id]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') onBack(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onBack]);
  useEnter(got || home === null ? onBack : () => onDrive(home.stop));
  const shown = SKILLS.filter(([id]) => skills[id] !== undefined);

  const button = (place: Place) => {
    const { id, family } = place, has = caught.includes(id);
    return <li key={id} className={`${family} ${has ? 'has' : ''}`} style={skin(place)}><button type="button" aria-label={has ? bugName(id) : family === 'case' ? 'Empty jar, it got away' : `Empty jar, ${HOME[family]?.name}`} aria-pressed={id === jar.id} onClick={() => choose(id)} onFocus={() => choose(id)} onPointerEnter={(event) => { if (event.pointerType === 'mouse') choose(id); }}><i aria-hidden="true" /></button></li>;
  };

  return (
    <main className={`ui game jar-shelf ${more.length ? 'full' : ''}`}>
      <Heading className="sr">The shelf with the jars</Heading>
      <Hud onTown={onBack} />
      <p className="goal count">{count(caught)} {caught.length === 1 ? 'bug' : 'bugs'} in jars.</p>

      <section className={`jar-who ${jar.family} ${got ? '' : 'free'}`} style={skin(jar)} key={jar.id} aria-live="polite">
        <h2 className="shout">{got ? bug.name : 'Still out there'}</h2>
        {got ? <><p className="hook">{bug.joke}</p><p className="hook small">{bug.line}</p></> : <p className="hook">{home ? `Somewhere near ${home.name}. Nobody has seen its face.` : 'You were close, and it got away. Nobody has seen its face.'}</p>}
        {!got && (home ? <Slab tone="sun" onClick={() => onDrive(home.stop)}>{`Hunt at ${home.name}`}</Slab> : <Slab tone="sun" onClick={onBack}>Wait for a new call</Slab>)}
      </section>

      {shown.length > 0 && <Receipt className="shown" title="What you have shown" tilt={-1.6}><ul>{shown.map(([id, name]) => <li key={id}><span>{name}</span><b>{skills[id]}/3</b></li>)}</ul></Receipt>}

      <div className="racks">
        <ul className="jars" aria-label="Jars">{JARS.map(button)}</ul>
        {more.length > 0 && <ul className="jars low" aria-label="Jars of made-up problems">{jars.slice(JARS.length).map(button)}</ul>}
      </div>
    </main>
  );
};
