'use client';

import '@/app/css/numbers.css';

import { useEffect, useState, type ReactNode } from 'react';

import { FIELDS } from '@/game/fields';
import { AGES, WORKS, type Age, type Work } from '@/game/player';
import { PAY_ORDER, PAYS, WANTS, WISHES, type Moment, type Pay, type Want, type Wish } from '@/game/vote';

import { Slab } from './kit/slab';

interface Count { votes: number }
interface Stats {
  missions: { mission: string; started: number; finished: number; worked: number | null; shared: number; minutes: number | null }[];
  scenes: { stopped_at: string; plays: number }[];
  votes: { value: string; votes: number }[];
  feedback: { value: string; created_at: string }[];
  spend: { day: string; calls: number; dollars: number }[];
  players: { list: { name: string; email: string | null; age: Age; work: Work; created_at: string; started: number; finished: number; want: Want | null; pay: Pay | null }[]; ages: { age: Age; players: number; emails: number }[]; works: { work: Work; players: number }[] };
  bigger: {
    want: (Count & { want: Want })[]; pay: (Count & { want: Want; pay: Pay | null })[]; wish: (Count & { wish: Wish | null })[]; moment: (Count & { moment: Moment })[]; who: (Count & { career: string | null; jobs: number })[];
    notes: { note: string; want: Want; pay: Pay | null; created_at: string; name: string | null }[];
  };
}

/** The key stays in this tab only, and is gone when the tab closes. */
const KEY = 'skillset-owner';
const kept = () => { try { return sessionStorage.getItem(KEY) ?? ''; } catch { return ''; } };
const keep = (key: string) => { try { if (key) sessionStorage.setItem(KEY, key); else sessionStorage.removeItem(KEY); } catch { /* Then it has to be typed again after a refresh. */ } };

const get = async (key: string): Promise<Stats | 'closed' | 'broken'> => {
  // A header can only hold plain letters, so any other key is wrong for sure.
  if (!/^[\x20-\x7e]+$/.test(key)) return 'closed';
  try {
    const answer = await fetch('/api/stats', { headers: { authorization: `Bearer ${key}` }, cache: 'no-store' });
    return answer.ok ? ((await answer.json()) as Stats) : answer.status === 404 ? 'closed' : 'broken';
  } catch {
    return 'broken';
  }
};

const MOMENT: Record<Moment, string> = { end: 'After a job', leave: 'Left a job half done', exit: 'On the way out of the page', empty: 'The AI money was used up' };
/** The screens of all three kinds of jobs, in words. */
const SCREEN: Record<string, string> = {
  meet: 'Meeting the client', plan: 'Making it go wrong', brief: 'Telling Quill what to do', desk: 'Checking the work', direct: 'Sending it back', dark: 'The power cut', rollout: 'Letting it out',
  decide: 'The decision', tell: 'Telling the client', later: 'Finished', friday: 'Finished (ad)', choose: 'Choosing one of three', check: 'Checking the ad', goal: 'Choosing a goal', notes: 'Notes for Quill', why: 'Saying why',
};
const fieldOf = (career: string | null) => FIELDS.find(({ id }) => id === career)?.name ?? 'Not chosen';
const share = (part: number, all: number) => (all ? `${Math.round((part / all) * 100)}%` : '');

/** Everything in here is put on the page as text, so nothing a player wrote can do anything. */
const Table = ({ title, about, heads, rows, full, words }: { title: string; full?: boolean; /** Mostly words and few numbers. */ words?: boolean; about?: string; heads: string[]; rows: (string | number | null)[][] }) => (
  <section className={`${full ? 'full' : ''} ${words ? 'words' : ''}`}>
    <h2>{title}</h2>
    {about && <p>{about}</p>}
    {rows.length ? (
      <div className="wide" tabIndex={0} role="group" aria-label={title}><table>
        <thead><tr>{heads.map((head) => <th key={head} scope="col">{head}</th>)}</tr></thead>
        <tbody>{rows.map((row, n) => <tr key={n}>{row.map((cell, i) => (i ? <td key={i} className={typeof cell === 'number' ? 'count' : ''}>{cell ?? '-'}</td> : <th key={i} scope="row">{cell ?? '-'}</th>))}</tr>)}</tbody>
      </table></div>
    ) : <p>Nothing yet.</p>}
  </section>
);

const Notes = ({ title, notes }: { title: string; notes: { text: string; about: string }[] }) => (
  <section className="full">
    <h2>{title}</h2>
    {notes.length ? <ul className="said">{notes.map(({ text, about }, n) => <li key={n}><p>{text}</p><small>{about}</small></li>)}</ul> : <p>Nothing yet.</p>}
  </section>
);

const All = ({ stats: { bigger, players, missions, scenes, spend, votes, feedback } }: { stats: Stats }) => {
  const all = bigger.want.reduce((sum, one) => sum + one.votes, 0);
  const wantOf = (want: Want) => bigger.want.find((one) => one.want === want)?.votes ?? 0;
  const payOf = (want: Want, pay: Pay | null) => bigger.pay.find((one) => one.want === want && one.pay === pay)?.votes ?? 0;
  const plays = scenes.reduce((sum, one) => sum + one.plays, 0);
  const people = players.ages.reduce((sum, one) => sum + one.players, 0);
  return (
    <div className="tables">
      <Table full words title="Players" about={`${people} filled in the card at the start, ${players.ages.reduce((sum, one) => sum + one.emails, 0)} of them with an email.${people > players.list.length ? ` These are the newest ${players.list.length}.` : ''} Nobody checked the names and emails.`} heads={['Username', 'Email', 'Age', 'Work', 'Started', 'Finished', 'Bigger version?', 'Joined']} rows={players.list.map((one) => [one.name, one.email, AGES[one.age] ?? one.age, WORKS[one.work] ?? one.work, one.started, one.finished, one.want && `${WANTS[one.want]}${one.pay ? ` (${PAYS[one.pay]})` : ''}`, one.created_at.slice(0, 10)])} />
      <Table title="How old are they?" heads={['Age', 'Players', 'Share']} rows={players.ages.map(({ age, players: n }) => [AGES[age] ?? age, n, share(n, people)])} />
      <Table title="What do they do?" heads={['Work', 'Players', 'Share']} rows={players.works.map(({ work, players: n }) => [WORKS[work] ?? work, n, share(n, people)])} />
      <Table title="Do they want a bigger version?" about={`${all} ${all === 1 ? 'person' : 'people'} voted.`} heads={['Answer', 'Votes', 'Share']} rows={all ? (Object.keys(WANTS) as Want[]).map((want) => [WANTS[want], wantOf(want), share(wantOf(want), all)]) : []} />
      <Table title="What would they pay a month?" about="People often name a higher price than they would really pay." heads={['Price', 'Yes', 'Maybe']} rows={wantOf('yes') + wantOf('maybe') ? [...PAY_ORDER.map((pay) => [PAYS[pay], payOf('yes', pay), payOf('maybe', pay)]), ['Did not say', payOf('yes', null), payOf('maybe', null)]] : []} />
      <Table title="What should it have?" heads={['Wish', 'Votes']} rows={bigger.wish.filter(({ wish }) => wish).map(({ wish, votes: n }) => [WISHES[wish!] ?? wish, n])} />
      <Table title="When did they vote?" heads={['Moment', 'Votes']} rows={bigger.moment.map(({ moment, votes: n }) => [MOMENT[moment], n])} />
      <Table title="Who voted?" about="Their work in the game, and how many different jobs they had finished." heads={['Career', 'Votes', 'Jobs']} rows={bigger.who.map(({ career, votes: n, jobs }) => [fieldOf(career), n, jobs])} />
      <Table full title="Jobs" about="How often each job was started, finished, finished with a repair that held, and shared." heads={['Job', 'Started', 'Finished', 'Held', 'Shared', 'Minutes']} rows={missions.map(({ mission, started, finished, worked, shared, minutes }) => [mission, started, finished, worked ?? 0, shared, minutes])} />
      <Table title="Where people stop" about="The last screen of every job." heads={['Screen', 'Jobs', 'Share']} rows={scenes.map(({ stopped_at, plays: n }) => [SCREEN[stopped_at] ?? stopped_at, n, share(n, plays)])} />
      <Table title="What the AI cost" about="Days are counted in UTC." heads={['Day', 'Questions', 'Dollars']} rows={spend.map(({ day, calls, dollars }) => [day, calls, `$${dollars.toFixed(4)}`])} />
      <Notes title="What they wrote (the newest 50)" notes={bigger.notes.map(({ note, want, pay, created_at, name }) => ({ text: note, about: `${name ? `${name}. ` : ''}${WANTS[want]}${pay ? `. ${PAYS[pay]}` : ''}. ${created_at.slice(0, 10)}` }))} />
      {votes.length > 0 && <Table title="The old vote" about="From before the bigger version was asked about." heads={['What should come next?', 'Votes']} rows={votes.map(({ value, votes: n }) => [value, n])} />}
      {feedback.length > 0 && <Notes title="Old notes" notes={feedback.map(({ value, created_at }) => ({ text: value, about: created_at.slice(0, 10) }))} />}
    </div>
  );
};

const Problem = ({ children }: { children: ReactNode }) => <div className="problem" role="alert">{children}</div>;

export const Numbers = () => {
  const [key, setKey] = useState('');
  const [state, setState] = useState<Stats | 'ask' | 'busy' | 'closed' | 'broken'>('ask');
  const open = async (with_: string) => {
    setState('busy');
    const answer = await get(with_);
    keep(typeof answer === 'string' ? '' : with_);
    setState(answer);
  };
  // After a refresh the tab still knows the key.
  useEffect(() => { const old = kept(); if (old) void Promise.resolve().then(() => { setKey(old); return open(old); }); }, []);
  const leave = () => { keep(''); setKey(''); setState('ask'); };
  return (
    <main className="text-page numbers">
      <h1 className="shout">Your numbers</h1>
      {typeof state === 'object' ? (
        <>
          <div className="pair"><button type="button" className="word" onClick={() => void open(key)}>Load again</button><button type="button" className="word" onClick={leave}>Forget the key</button></div>
          <All stats={state} />
        </>
      ) : (
        <>
          <form onSubmit={(event) => { event.preventDefault(); void open(key.trim()); }}>
            <label htmlFor="owner-key">Your owner key</label>
            <div className="speak"><input id="owner-key" type="password" value={key} onChange={(event) => setKey(event.target.value)} autoComplete="off" spellCheck={false} /></div>
            <Slab type="submit" tone="sun" size="small" disabled={!key.trim() || state === 'busy'}>{state === 'busy' ? 'One moment...' : 'Show me'}</Slab>
          </form>
          {state === 'closed' && <Problem><p><b>That key does not open it.</b> Either there is a typo in it, or the server has no key yet.</p><p>To set one: on GitHub open Settings, Secrets and variables, Actions, and add the secret <code>OWNER_KEY</code> with a long random text. Then open Actions, Deploy, and choose &quot;Run workflow&quot;. After that, type the same text here.</p></Problem>}
          {state === 'broken' && <Problem><p><b>The server did not answer.</b> Your key may be fine. Try again in a minute.</p></Problem>}
        </>
      )}
    </main>
  );
};
