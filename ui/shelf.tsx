'use client';

import { useEffect, useState } from 'react';

import type { FamilyId } from '@/game/types';
import { hear, type StopId } from '@/world/stage';

import { BUGS, JARS } from './bugs';
import { Heading } from './kit/heading';
import { Hud } from './kit/hud';
import { Receipt } from './kit/paper';
import { Slab } from './kit/slab';
import { useEnter } from './open';
import { sound } from './sound';
import type { Saved } from './store';

const HOME: Record<FamilyId, { stop: StopId; name: string }> = { twice: { stop: 'rosa', name: "Rosa's" }, 'last-one': { stop: 'theo', name: "Theo's" }, 'wrong-day': { stop: 'mina', name: "Mina's" }, 'bad-count': { stop: 'june', name: "June's" }, case: { stop: 'workshop', name: 'the phone box' } };
const SKILLS: [string, string][] = [['frame', 'Find the real problem'], ['delegate', 'Brief the AI'], ['check', 'Prove it works'], ['decide', 'Make the call'], ['explain', 'Explain it'], ['alone', 'Work with no AI']];
const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen'];
const count = (n: number) => (n >= JARS.length ? `All ${(COUNT[n] ?? String(n)).toLowerCase()}` : (COUNT[n] ?? n));

/** A jar for every bug. The caught ones tell you who sits inside, the others only where to look. */
export const Shelf = ({ saved, onBack, onDrive }: { saved: Saved; onBack: () => void; onDrive: (to: StopId) => void }) => {
  const { caught, skills } = saved;
  const [pick, setPick] = useState(caught.at(-1) ?? JARS[0].id);
  const jar = JARS.find(({ id }) => id === pick) ?? JARS[0];
  const got = caught.includes(jar.id);
  const bug = BUGS[jar.cause];
  const home = HOME[jar.family];
  const choose = (id: string) => { if (id !== pick) { sound('jar'); setPick(id); } };
  useEffect(() => hear('touch', ({ kind, id }) => { if (kind === 'jar') { const one = JARS.find((jar) => jar.id === id || jar.cause === id); if (one) { sound('jar'); setPick(one.id); } } }), []);
  useEffect(() => {
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') onBack(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onBack]);
  useEnter(got ? onBack : () => onDrive(home.stop));
  const shown = SKILLS.filter(([id]) => skills[id] !== undefined);

  return (
    <main className="ui game jar-shelf">
      <Heading className="sr">The shelf with the jars</Heading>
      <Hud onTown={onBack} />
      <p className="goal count">{count(caught.length)} {caught.length === 1 ? 'bug' : 'bugs'} in jars.</p>

      <section className={`jar-who ${jar.family} ${got ? '' : 'free'}`} key={jar.id} aria-live="polite">
        <h2 className="shout">{got ? bug.name : 'Still out there'}</h2>
        {got ? <><p className="hook">{bug.joke}</p><p className="hook small">{bug.line}</p></> : <p className="hook">Somewhere near {home.name}. Nobody has seen its face.</p>}
        {!got && <Slab tone="sun" onClick={() => onDrive(home.stop)}>{`Hunt at ${home.name}`}</Slab>}
      </section>

      {shown.length > 0 && <Receipt className="shown" title="What you have shown" tilt={-1.6}><ul>{shown.map(([id, name]) => <li key={id}><span>{name}</span><b>{skills[id]}/3</b></li>)}</ul></Receipt>}

      <ul className="jars" aria-label="Jars">
        {JARS.map(({ id, cause, family }) => {
          const has = caught.includes(id);
          return <li key={id} className={`${family} ${has ? 'has' : ''}`}><button type="button" aria-label={has ? BUGS[cause].name : `Empty jar, ${HOME[family].name}`} aria-pressed={id === pick} onClick={() => choose(id)} onFocus={() => choose(id)} onPointerEnter={(event) => { if (event.pointerType === 'mouse') choose(id); }}><i aria-hidden="true" /></button></li>;
        })}
      </ul>
    </main>
  );
};
