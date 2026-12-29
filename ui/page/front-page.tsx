'use client';

import { Check, FileSearch, Map as MapIcon, RefreshCw, Send, X } from 'lucide-react';
import { useEffect, useState } from 'react';

import { drafts, editorView, GOALS, matchNote, measure, READERS, usefulNotes, type GoalId, type PageSpec } from '@/game/page';

import { api, useLive } from '../api';
import { art, Button, Heading, Studio, Thinking } from '../bits';
import { Feedback } from '../feedback';
import { sound } from '../sound';
import { save, savedNow, type PageRun } from '../store';
import { Paper } from './paper';

const JOBS = 2;
const NOTES = 2;
const change = (part: Partial<PageRun>) => save((now) => (now.page ? { page: { ...now.page, ...part } } : {}));

const Facts = ({ page }: { page: PageSpec }) => (
  <ul className="facts">{measure(page).map(({ id, label, value, ok, note }) => <li key={id} className={ok ? '' : 'warn'}><span>{label}</span><b>{value}</b><small>{note}</small></li>)}</ul>
);

const Meet = ({ run }: { run: PageRun }) => {
  const reader = READERS[run.reader];
  const [busy, setBusy] = useState(false);
  const left = JOBS - run.jobs.length;
  const look = (id: string) => { setBusy(true); setTimeout(() => { setBusy(false); sound('paper'); change({ jobs: [...run.jobs, id] }); }, 1000); };
  return (
    <>
      <Studio moods={{ scout: busy ? 'busy' : 'sure' }} />
      <div className="scene plan">
        <section className="bubble wide withface">
          <img src={art('p-ines')} alt="" />
          <div><b className="who plum">Ines, editor of the Harbour Post</b><Heading level="h2">Phone readers open our page and leave after four seconds.</Heading><p>I want something fresh! Big and modern! That is what people like now, no?</p></div>
        </section>
        <section className="bubble from-scout">
          <b className="who mint">Scout</b>
          <p>{left > 0 ? `Who are these readers? I have time to look at ${left === JOBS ? 'two things' : 'one more thing'}.` : 'That is all I have time for tonight.'}</p>
          {busy ? <Thinking>Looking</Thinking> : left > 0 && <div className="list">{reader.clues.filter(({ id }) => !run.jobs.includes(id)).map(({ id, job }) => <button type="button" key={id} onClick={() => look(id)}><FileSearch aria-hidden="true" />{job}</button>)}</div>}
          <div className="row"><Button tone={left ? 'quiet' : 'sun'} disabled={busy} onClick={() => change({ scene: 'goal' })}>Give Quill a direction</Button></div>
        </section>
        <div className="reports" aria-live="polite">{run.jobs.map((id) => { const clue = reader.clues.find((one) => one.id === id)!; return <article key={id} className="card report"><b>{clue.job}</b><p>{clue.report}</p></article>; })}</div>
      </div>
    </>
  );
};

const Goal = ({ run }: { run: PageRun }) => {
  const choose = (goal: GoalId) => { sound('stamp'); change({ goal, pages: drafts(goal, run.seed).map(({ page }) => page), scene: 'choose' }); };
  return (
    <div className="scene comic decide">
      <div className="panel burst"><h2 className="title">One goal</h2><img src={art('t-quill-sure')} alt="" /><p className="speech">I can build three pages in a minute. But what is the page for?</p></div>
      <div className="panel deep">
        <Heading level="h2">What must this page do, before anything else?</Heading>
        <div className="slants">{GOALS.map(({ id, label }) => <button type="button" key={id} onClick={() => choose(id)}><b>{label}</b></button>)}</div>
        {run.jobs.length > 0 && <div className="recall">{run.jobs.map((id) => <p key={id}>{READERS[run.reader].clues.find((one) => one.id === id)!.report}</p>)}</div>}
      </div>
    </div>
  );
};

const Choose = ({ run }: { run: PageRun }) => {
  const ideas = drafts(run.goal as GoalId, run.seed);
  return (
    <div className="scene desk-scene"><div className="mat pages">
      <header><Heading level="h2">Quill made three. Which one do you take further?</Heading><p>Do not pick the prettiest one. Pick the one you can defend.</p></header>
      <div className="three">
        {ideas.map(({ name, idea }, i) => (
          <article key={name}>
            <div className="phone"><Paper page={run.pages[i]} /></div>
            <div className="about"><b>{name}</b><p>Quill: &quot;{idea}&quot;</p><Facts page={run.pages[i]} /><Button onClick={() => { sound('stamp'); change({ picked: i, page: run.pages[i], scene: 'notes' }); }}>Take this one</Button></div>
          </article>
        ))}
      </div>
    </div></div>
  );
};

const Notes = ({ run }: { run: PageRun }) => {
  const live = useLive() === true;
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState('');
  const page = run.page!;
  const left = NOTES - run.notes.length;
  const keep = (next: PageSpec, note: string, say: string) => { sound('paper'); setText(''); change({ page: next, notes: [...run.notes, { text: note, say }] }); };
  const send = async () => {
    const said = text.trim();
    setHint('');
    if (live) {
      setBusy(true);
      const answer = await api.page({ page, reader: run.reader, note: said });
      setBusy(false);
      if (answer.live) return keep(answer.page, said, answer.say);
    }
    const known = matchNote(page, said);
    if (known) return keep({ ...page, ...known.change(page) }, said, 'Done, just like you said.');
    setHint('Quill did not get that. Say which part should change, and how.');
  };
  return (
    <div className="scene desk-scene"><div className="mat notes-scene">
      <div className="phone"><Paper page={page} /></div>
      <section className="pile">
        <Heading level="h2">{left ? `You have ${left} ${left === 1 ? 'note' : 'notes'} for Quill` : 'That was your last note'}</Heading>
        <p>A good note says what to change. A great one also knows who it is for.</p>
        {run.notes.map((note, i) => <div key={i} className="note"><p><b>You:</b> {note.text}</p><p><b>Quill:</b> {note.say}</p></div>)}
        {busy ? <Thinking>Quill is changing the page</Thinking> : left > 0 && (
          <>
            <div className="chips">{usefulNotes(page).map(({ id, label, change: apply }) => <button type="button" key={id} onClick={() => keep({ ...page, ...apply(page) }, label, 'Done!')}>{label}</button>)}</div>
            <form className="say" onSubmit={(event) => { event.preventDefault(); void send(); }}><input value={text} maxLength={240} onChange={(event) => setText(event.target.value)} placeholder="Or in your own words" aria-label="Your note" /><button type="submit" aria-label="Send note" disabled={text.trim().length < 3}><Send aria-hidden="true" /></button></form>
            {hint && <p className="hint" role="status">{hint}</p>}
          </>
        )}
        <Button tone={left ? 'quiet' : 'sun'} disabled={busy} onClick={() => change({ scene: 'why' })}>{left ? 'It is good as it is' : 'This is the page'}</Button>
      </section>
      <section className="card"><h3>Ledger measured</h3><Facts page={page} /><p className="small">Ledger has no opinion. That is your part.</p></section>
    </div></div>
  );
};

const Why = ({ run }: { run: PageRun }) => {
  const [why, setWhy] = useState('');
  return (
    <div className="scene desk-scene"><div className="mat notes-scene">
      <div className="phone"><Paper page={run.page!} /></div>
      <form className="pile" onSubmit={(event) => { event.preventDefault(); sound('stamp'); change({ why: why.trim(), scene: 'later' }); }}>
        <Heading level="h2">Ines asks: &quot;Why this page?&quot;</Heading>
        <p>Say it before you see what anyone else thinks. After that, your opinion is never quite your own again.</p>
        <textarea rows={5} autoFocus maxLength={400} value={why} onChange={(event) => setWhy(event.target.value)} aria-label="Why this page" placeholder="Our readers..., so the page..." />
        <Button type="submit" disabled={why.trim().length < 12}>Print it</Button>
      </form>
    </div></div>
  );
};

const Later = ({ run, onTown, onAgain }: { run: PageRun; onTown: () => void; onAgain: () => void }) => {
  const reader = READERS[run.reader];
  const effects = reader.weigh(run.page!);
  const kept = effects.filter(({ good }) => good).length;
  return (
    <div className="scene later">
      <div className="strip page-strip">
        <div className="phone"><Paper page={run.page!} /></div>
        <div className="panel paper-panel">
          <Heading level="h2">One month later</Heading>
          <p><b>Who was really reading:</b> {reader.truth}</p>
          <ul className="news">{effects.map(({ good, text }) => <li key={text} className={good ? 'ok' : 'no'}><i aria-hidden="true">{good ? <Check /> : <X />}</i>{text}</li>)}</ul>
          <p>{kept === 3 ? 'Ines puts your page on the office wall.' : kept === 2 ? 'Ines keeps the page, and calls you about the last point.' : 'Ines is thinking about going back to the old page.'}</p>
          <blockquote>You said: &quot;{run.why}&quot;</blockquote>
        </div>
      </div>
      <section className="report-card">
        <div className="skills two">
          <article><header><b>One editor&apos;s view</b></header><p>{editorView(run.page!)}</p><p className="small">This is an opinion, not an answer. Where do you disagree?</p></article>
          <article><header><b>What this trains</b></header><p>Nobody scored your taste. We only looked at what your page does for the people who read it. {run.jobs.length < 2 ? 'You decided without everything Scout could find.' : 'You looked at who they are before you decided.'}</p></article>
        </div>
        <div className="row again"><Button onClick={onAgain}><RefreshCw aria-hidden="true" />Same paper, other readers</Button><Button tone="dark" onClick={onTown}><MapIcon aria-hidden="true" />Back to town</Button></div>
        <Feedback />
      </section>
    </div>
  );
};

export const FrontPage = ({ run, onTown, onAgain }: { run: PageRun; onTown: () => void; onAgain: () => void }) => {
  useEffect(() => {
    window.scrollTo(0, 0);
    const done = run.scene === 'later';
    api.played({ id: run.id, mission: 'post', cause: run.reader, level: savedNow().level ?? 'none', scene: run.scene, finished: done, worked: done ? READERS[run.reader].weigh(run.page!).every(({ good }) => good) : null, shared: false, seconds: Math.min(86_400, Math.round((Date.now() - run.started) / 1000)), skills: null });
    if (done) save((now) => ({ best: { ...now.best, post: { stars: 0, good: true } } }));
    // One report per scene is enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run.scene]);
  return (
    <main className={`game taste at-${run.scene}`}>
      <button type="button" className="leave plate" onClick={onTown}><MapIcon aria-hidden="true" />Town</button>
      {run.scene === 'meet' && <Meet run={run} />}
      {run.scene === 'goal' && <Goal run={run} />}
      {run.scene === 'choose' && <Choose run={run} />}
      {run.scene === 'notes' && <Notes run={run} />}
      {run.scene === 'why' && <Why run={run} />}
      {run.scene === 'later' && <Later run={run} onTown={onTown} onAgain={onAgain} />}
    </main>
  );
};
