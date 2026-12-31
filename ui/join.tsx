'use client';

import '@/app/css/join.css';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';

import { AGES, isEmail, isName, mayGiveEmail, signCard, tidyName, WORKS, type Age, type Work } from '@/game/player';

import { api } from './api';
import { Heading } from './kit/heading';
import { Menu } from './kit/menu';
import { Letter } from './kit/paper';
import { Slab } from './kit/slab';
import { useShot } from './kit/use-shot';
import { sound } from './sound';
import { save, savedNow } from './store';

const send = async () => {
  const { player } = savedNow();
  // The server has it now, so the email does not have to stay on this device.
  if (player?.card && (await api.join(player.card)) && savedNow().player?.id === player.id) save({ player: { id: player.id, name: player.name } });
};
/** What could not be sent the last time goes out now. */
export const useJoinLater = () => useEffect(() => { void send(); }, []);

const Choice = <T extends string>({ id, label, value, all, onPick }: { id: string; label: string; value: T | ''; all: Record<T, string>; onPick: (value: T) => void }) => (
  <div className="field"><label htmlFor={id}>{label}</label>
    <select id={id} required value={value} onChange={(event) => { sound('tap'); onPick(event.target.value as T); }}>
      <option value="" disabled>Choose one</option>
      {(Object.keys(all) as T[]).map((one) => <option key={one} value={one}>{all[one]}</option>)}
    </select>
  </div>
);

/** One card, filled in once. The game goes on at once and never waits for the server. */
export const Join = ({ onDone }: { onDone: () => void }) => {
  useShot({ place: 'town', shot: 'title' });
  const [name, setName] = useState('');
  const [age, setAge] = useState<Age | ''>('');
  const [work, setWork] = useState<Work | ''>('');
  const [email, setEmail] = useState('');
  const [wrong, setWrong] = useState<{ name?: string; email?: string }>({});
  const asksEmail = mayGiveEmail(age);
  const done = (event: FormEvent) => {
    event.preventDefault();
    // A second click while the wipe comes down would write a second card.
    if (savedNow().player) return;
    if (!age || !work) return;
    const now = { ...(!isName(tidyName(name)) && { name: 'Two to 24 letters or numbers, please.' }), ...(asksEmail && email.trim() && !isEmail(email.trim()) && { email: 'There is a typo in this address.' }) };
    setWrong(now);
    if (now.name || now.email) { sound('back'); document.getElementById(now.name ? 'join-name' : 'join-email')?.focus(); return; }
    sound('stamp');
    save({ player: signCard({ name, email, age, work }, () => crypto.randomUUID()) });
    void send();
    onDone();
  };
  return (
    <main className="ui game join">
      <div className="top"><Menu /></div>
      <div className="join-card" data-over>
        <Letter tilt={-0.6}>
          <Heading>Who is on shift tonight?</Heading>
          <p>Fill this in once. No password.</p>
          <form onSubmit={done} noValidate={false}>
            <div className="field"><label htmlFor="join-name">Username</label>
              <input id="join-name" required minLength={2} maxLength={24} value={name} onChange={(event) => { setName(event.target.value); setWrong({}); }} autoComplete="nickname" spellCheck={false} aria-invalid={Boolean(wrong.name)} aria-describedby={wrong.name && 'join-name-wrong'} />
              {wrong.name && <small id="join-name-wrong" className="wrong" role="alert">{wrong.name}</small>}
            </div>
            <div className="two">
              <Choice id="join-age" label="Age" value={age} all={AGES} onPick={setAge} />
              <Choice id="join-work" label="What do you do?" value={work} all={WORKS} onPick={setWork} />
            </div>
            {asksEmail && <div className="field"><label htmlFor="join-email">Email <i>(you can leave it out)</i></label>
              <input id="join-email" type="text" inputMode="email" maxLength={254} value={email} onChange={(event) => { setEmail(event.target.value); setWrong({}); }} autoComplete="email" autoCapitalize="off" spellCheck={false} aria-invalid={Boolean(wrong.email)} aria-describedby={wrong.email ? 'join-email-wrong' : 'join-email-why'} />
              {wrong.email ? <small id="join-email-wrong" className="wrong" role="alert">{wrong.email}</small> : <small id="join-email-why">Only for news about a bigger version.</small>}
            </div>}
            <p className="kept">{age === 'child' ? 'We save no card and no results about you. Ask a grown-up to play with you: the game is made for people from 13.' : <>We save this to see who the game helps. You can delete it any time. <Link href="/about#keep">What we keep</Link></>}</p>
            <Slab type="submit" tone="sun">Start</Slab>
          </form>
        </Letter>
      </div>
    </main>
  );
};
