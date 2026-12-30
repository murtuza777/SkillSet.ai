'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';

import { drafts, editorView, GOALS, matchNote, measure, READERS, usefulNotes, type GoalId, type PageSpec } from '@/game/page';
import { wordOfMouth } from '@/game/trust';
import { happen, setMoods, setStage, stage } from '@/world/stage';

import { api, useLive } from '../api';
import { Feedback } from '../feedback';
import { Guide } from '../guide/guide';
import { HelpWord } from '../guide/help';
import { GuideWord } from '../guide/word';
import { Heading } from '../kit/heading';
import { Hud } from '../kit/hud';
import { Mark, Note, Receipt } from '../kit/paper';
import { Slab, Slabs } from '../kit/slab';
import { useShot } from '../kit/use-shot';
import { travel } from '../kit/wipe';
import { byKeys, Talk, useNamed, type Line } from '../play/ending';
import { music, sound } from '../sound';
import { quiet, soon } from '../sound/speech';
import { save, savedNow, type PageRun } from '../store';
import { Paper } from './paper';

const JOBS = 2;
const NOTES = 2;
const OUT = [0.16, 1, 0.3, 1] as const, IN = [0.7, 0, 0.84, 0] as const;
const change = (part: Partial<PageRun>) => save((now) => (now.page ? { page: { ...now.page, ...part } } : {}));
const calm = () => stage().still || matchMedia('(prefers-reduced-motion: reduce)').matches;
const slide = { initial: { x: 60, opacity: 0 }, animate: { x: 0, opacity: 1, transition: { duration: 0.26, ease: OUT } } };

const Meet = ({ run }: { run: PageRun }) => {
  const reader = READERS[run.reader];
  const [heard, setHeard] = useState(run.jobs.length > 0);
  const [out, setOut] = useState('');
  const left = JOBS - run.jobs.length;
  const name = useNamed('Ines');
  useShot({ place: 'town', shot: 'client', street: 'calm', power: true });
  const look = (id: string) => {
    setOut(id);
    sound('whirr');
    happen('scout', 'leave');
    setTimeout(() => void quiet().then(() => { sound('paper'); happen('scout', 'back'); setOut(''); change({ jobs: [...run.jobs, id] }); }), 1100);
  };
  const lines: Line[] = run.jobs.length || out
    ? [{ by: 'scout', name: true, text: out ? 'On my way! Back in a second.' : left ? 'Got it. One more?' : 'That is all I can find tonight.' }]
    : [
        { by: 'ines', name, text: 'People open our page on the phone.' },
        { by: 'ines', name, text: 'Four seconds later they are gone.' },
        { by: 'ines', name, text: 'I want it fresh! Big! Modern!' },
        { by: 'scout', name: true, text: 'But who are they? I can find out two things.' },
      ];
  return (
    <div className="scene end press meet">
      <Heading className="sr">Ines from the Harbour Post needs a new front page</Heading>
      <Talk key={`${run.jobs.length}${out}`} className="end-say" lines={lines} onEnd={() => setHeard(true)} />
      <div className="end-side">
        <div className="facts" aria-live="polite">
          {run.jobs.map((id, n) => { const clue = reader.clues.find((one) => one.id === id)!; return <motion.div key={id} initial={{ y: -420, rotate: 16 }} animate={{ y: 0, rotate: 0, transition: { duration: 0.42, ease: OUT } }}><Receipt tilt={n ? 1.2 : -1.6} title={clue.job}><p>{clue.report}</p></Receipt></motion.div>; })}
        </div>
        {heard && !out && left > 0 && <Slabs key={run.jobs.length} label="Send Scout">{reader.clues.filter(({ id }) => !run.jobs.includes(id)).map(({ id, job }) => <Slab key={id} size="long" onClick={() => look(id)}>{job}</Slab>)}</Slabs>}
        {heard && !out && <motion.div key={`go${left}`} {...slide}>{left ? <button type="button" className="word" onClick={() => { sound('back'); travel('The studio', () => change({ scene: 'goal' })); }}>I know enough</button> : <Slab tone="sun" autoFocus={byKeys()} onClick={() => travel('The studio', () => change({ scene: 'goal' }))}>Give Quill a direction</Slab>}</motion.div>}
      </div>
    </div>
  );
};

const Goal = ({ run }: { run: PageRun }) => {
  const [heard, setHeard] = useState(false);
  const [goal, setGoal] = useState<GoalId | null>(null);
  useShot({ place: 'studio', shot: 'quill', power: true, bug: null });
  useEffect(() => { setMoods({ quill: 'happy' }); }, []);
  const choose = (id: GoalId) => {
    if (goal) return;
    setGoal(id);
    setMoods({ quill: 'busy' });
    happen('act', { who: 'quill', what: 'hammer' });
    [200, 520, 840].forEach((ms) => setTimeout(() => sound('hammer'), ms));
    setTimeout(() => void quiet().then(() => { setMoods({ quill: 'sure' }); change({ goal: id, pages: drafts(id, run.seed).map(({ page }) => page), scene: 'choose' }); }), calm() ? 400 : 1500);
  };
  return (
    <div className="scene end press goal-of">
      <Heading className="sr">What must this page do, before anything else?</Heading>
      <Talk key={goal ?? 'ask'} className="end-say" onEnd={() => setHeard(true)} lines={goal ? [{ by: 'quill', name: true, text: 'Say no more! Three pages!' }] : [{ by: 'quill', name: true, text: 'A front page? One minute. Easy.' }, { by: 'quill', name: true, text: 'But what is it for?' }]} />
      <div className="end-side">
        {heard && <Slabs label="One goal">{GOALS.map(({ id, label }) => (!goal || goal === id) && <Slab key={id} size="long" aria-pressed={goal === id} onClick={() => choose(id)}>{label}</Slab>)}</Slabs>}
      </div>
    </div>
  );
};

/** Somebody brushed against a sheet: it swings, less and less, until it hangs still. */
const push = (event: PointerEvent<HTMLElement>) => {
  if (calm()) return;
  const box = event.currentTarget.getBoundingClientRect();
  const way = event.clientX < box.left + box.width / 2 ? -1 : 1;
  const frames = Array.from({ length: 22 }, (_, n) => { const k = Math.exp(-n * 0.17) * Math.sin(n * 0.95); return { transform: `rotateZ(${(way * 7 * k).toFixed(2)}deg) rotateX(${(16 * k).toFixed(2)}deg)` }; });
  event.currentTarget.querySelector('.sheet-on')?.animate(frames, { duration: 1700, easing: 'linear' });
  sound('paper', 0.4);
};

const Choose = ({ run }: { run: PageRun }) => {
  const ideas = useMemo(() => drafts(run.goal as GoalId, run.seed), [run.goal, run.seed]);
  const [mine, setMine] = useState<number | null>(null);
  useShot({ place: 'studio', shot: 'press', power: true, bug: null });
  useEffect(() => { sound('swoosh'); }, []);
  const take = (n: number) => {
    if (mine !== null) return;
    setMine(n);
    sound('pop');
    setTimeout(() => sound('fall'), 160);
    setTimeout(() => change({ picked: n, page: run.pages[n], scene: 'notes' }), calm() ? 200 : 900);
  };
  return (
    <div className="scene end press choose">
      <Heading className="sr">Quill made three pages. Which one can you defend?</Heading>
      <Talk className="end-say" lines={[{ by: 'quill', name: true, text: 'Still wet! Do not touch.' }, { by: 'quill', name: true, text: 'Which one would you defend?' }]} />
      <svg className="rope" viewBox="0 0 1000 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 4 Q 90 40 175 30 T 500 32 T 825 30 T 1000 6" /><path d="M0 4 Q 90 40 175 30 T 500 32 T 825 30 T 1000 6" /></svg>
      <ul className="hang">
        {ideas.map(({ name, idea }, n) => {
          const page = run.pages[n], facts = measure(page), of = (id: string) => facts.find((fact) => fact.id === id)!.value;
          return (
            <motion.li key={name} style={{ '--n': n } as never} initial={{ y: -700, rotate: [-9, 6, 11][n] }} animate={mine === null ? { y: 0, rotate: 0, transition: { delay: n * 0.13, type: 'spring', stiffness: 150, damping: 15 } } : mine === n ? { y: 14, scale: 1.04, zIndex: 3, transition: { duration: 0.3, ease: OUT } } : { y: 1100, rotate: n < mine ? -34 : 31, transition: { duration: 0.62, ease: IN } }}>
              <div className="swing" onPointerEnter={push}>
                <div className="sheet-on"><i className="peg" aria-hidden="true" /><i className="peg" aria-hidden="true" /><div className="sway"><Paper page={page} /></div></div>
              </div>
              <p className="tape who-quill">{idea}</p>
              <Slab size="small" className={'abc'[n]} aria-label={`Take ${name}: ${page.headline}`} aria-pressed={mine === n} onClick={() => take(n)} more={`Letters ${of('letters')}. Opens in ${of('speed')}. Ferry times: ${of('times').toLowerCase()}.`}>Take this one</Slab>
            </motion.li>
          );
        })}
      </ul>
    </div>
  );
};

/** Ledger measures and has no opinion. What just changed gets a yellow line. */
const Facts = ({ page, before }: { page: PageSpec; before: PageSpec | null }) => {
  const old = before && measure(before);
  return (
    <Receipt tilt={1.2} className="measured" title="Ledger measured">
      <ul>{measure(page).map(({ id, label, value, ok, note }, n) => <li key={`${id}-${value}`} className={old && old[n].value !== value ? 'new' : ''}><Mark is={ok ? 'held' : 'broke'} /><span>{label}</span><b>{value}</b><small>{note}</small></li>)}</ul>
    </Receipt>
  );
};

const Notes = ({ run }: { run: PageRun }) => {
  const live = useLive() === true;
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState('');
  const [before, setBefore] = useState<PageSpec | null>(null);
  const page = run.page!;
  const left = NOTES - run.notes.length;
  useShot({ place: 'studio', shot: 'press', power: true, bug: null });
  useEffect(() => { setMoods({ quill: busy ? 'busy' : 'sure' }); }, [busy]);

  const keep = (next: PageSpec, note: string, say: string) => {
    sound('slam');
    setBefore(page);
    setText('');
    change({ page: next, notes: [...run.notes, { text: note, say }] });
  };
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
    setHint('Hm? Which part should change, and how?');
  };
  const last = run.notes.at(-1);
  const line = busy ? 'Wait, wait. Changing the page...' : hint || (last ? `${last.say}${left ? ' One more?' : ''}` : 'Two notes. Then it goes to print.');
  return (
    <div className="scene end press notes">
      <Heading className="sr">{left ? `You have ${left} ${left === 1 ? 'note' : 'notes'} for Quill` : 'That was your last note'}</Heading>
      <Talk key={line} className="end-say" lines={[{ by: 'quill', name: true, text: line }]} />
      <div className="proof">
        <AnimatePresence>
          <motion.div key={JSON.stringify(page)} className="on-top" initial={before ? { y: -780, rotate: 11 } : { scale: 0.8, rotate: -5 }} animate={{ y: 0, scale: 1, rotate: -1.6, transition: { duration: 0.38, ease: OUT } }} exit={{ y: 1000, rotate: -26, zIndex: -1, transition: { duration: 0.5, ease: IN } }}><Paper page={page} /></motion.div>
        </AnimatePresence>
      </div>
      <div className="end-side">
        <Facts page={page} before={before} />
        {left > 0 && !busy && (
          <>
            <ul className="lines scroll" aria-label="Notes you can give">
              {usefulNotes(page).map(({ id, label, change: apply }, n) => <motion.li key={id} initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1, transition: { delay: n * 0.04, duration: 0.26, ease: OUT } }}><button type="button" className={`pick ${'abc'[n % 3]}`} onClick={() => keep({ ...page, ...apply(page) }, label, 'Done!')}>{label}</button></motion.li>)}
            </ul>
            <form className="speak" onSubmit={(event) => { event.preventDefault(); void send(); }}><input value={text} maxLength={240} onChange={(event) => setText(event.target.value)} placeholder="Or in your own words" aria-label="Your note" autoComplete="off" /><button type="submit" disabled={text.trim().length < 3}>Say it</button></form>
          </>
        )}
        <Slab tone={left ? 'ink' : 'sun'} disabled={busy} onClick={() => travel('The Harbour Post', () => change({ scene: 'why' }))}>{left ? 'Good as it is' : 'This is the page'}</Slab>
      </div>
    </div>
  );
};

const Why = ({ run }: { run: PageRun }) => {
  const [why, setWhy] = useState('');
  const [printed, setPrinted] = useState(false);
  const name = useNamed('Ines');
  useShot({ place: 'town', shot: 'client-close', street: 'calm', power: true });
  const print = () => {
    if (printed) return;
    setPrinted(true);
    setTimeout(() => { sound('stamp'); happen('shake', 0.6); }, calm() ? 0 : 200);
    setTimeout(() => void quiet().then(() => travel('One month later', () => change({ why: why.trim(), scene: 'later' }))), 1500);
  };
  return (
    <div className="scene end press why">
      <Heading className="sr">Ines asks: why this page?</Heading>
      <Talk key={String(printed)} className="end-say" lines={printed ? [{ by: 'ines', name, text: 'Good. Print it!' }] : [{ by: 'ines', name, text: 'Oh! And why this page?' }, { by: 'ines', name, text: 'Say why. Then see.' }]} />
      <div className="end-side">
        <motion.div className="held-up" initial={{ y: 160, rotate: 14 }} animate={{ y: 0, rotate: 2.6, transition: { duration: 0.45, ease: OUT } }}>
          <Paper page={run.page!} />
          {printed && <motion.i className="stamp" aria-hidden="true" initial={{ scale: 3, opacity: 0, rotate: -30 }} animate={{ scale: 1, opacity: 1, rotate: -14, transition: { delay: 0.1, duration: 0.12, ease: IN } }}>Print it!</motion.i>}
        </motion.div>
        {!printed && (
          <form className="because" onSubmit={(event) => { event.preventDefault(); print(); }}>
            <label className="tape" htmlFor="why-page">After this you hear what others think.</label>
            <div className="speak"><textarea id="why-page" rows={3} autoFocus maxLength={400} value={why} onChange={(event) => setWhy(event.target.value)} placeholder="Our readers..., so the page..." /></div>
            <Slab type="submit" tone="sun" disabled={why.trim().length < 12}>Print it</Slab>
          </form>
        )}
      </div>
    </div>
  );
};

const Later = ({ run, onTown, onAgain }: { run: PageRun; onTown: () => void; onAgain: () => void }) => {
  const reader = READERS[run.reader];
  const effects = useMemo(() => reader.weigh(run.page!), [reader, run.page]);
  const kept = effects.filter(({ good }) => good).length;
  const [step, setStep] = useState<'street' | 'news' | 'report'>('street');
  const [told, setTold] = useState(0);
  const name = useNamed('Ines');
  useShot({ place: 'town', shot: 'later', street: kept === 3 ? 'party' : kept === 2 ? 'calm' : 'angry', power: true, bug: null });
  useEffect(() => {
    music(kept > 1 ? 'party' : 'sad');
    const timer = setTimeout(() => sound(kept === 3 ? 'cheer' : kept === 2 ? 'good' : 'boo', 1.4), 650);
    return () => clearTimeout(timer);
  }, [kept]);
  useEffect(() => {
    if (step !== 'news' || told >= effects.length) return;
    const timer = setTimeout(() => { sound('paper'); setTold(told + 1); }, told ? 1100 + effects[told - 1].text.length * 26 : 400);
    return () => clearTimeout(timer);
  }, [step, told, effects]);
  const shout = kept === 3 ? 'They stay!' : kept === 2 ? 'So close!' : 'They leave!';
  return (
    <div className={`scene end press later-on ${step}`}>
      <Heading className="sr">One month later</Heading>
      <div className="end-top"><HelpWord flow="page" scene="later" /><GuideWord /><button type="button" className="word" onClick={onTown}>Town</button></div>
      {step !== 'report' && <motion.p className="shout end-shout" initial={{ scale: 1.7, opacity: 0, rotate: -9 }} animate={{ scale: 1, opacity: 1, rotate: -4, transition: { delay: 0.75, duration: 0.16, ease: IN } }}>{shout}</motion.p>}
      {step === 'street' && <Talk className="end-say" onSaid={() => setTimeout(() => setStep('news'), 700)} lines={[{ by: 'ines', name, text: 'Now I know who they are.' }, { by: 'ines', name, text: reader.truth }]} />}
      {step === 'news' && (
        <div className="cuttings" aria-live="polite">
          {effects.slice(0, told).map(({ good, text }, n) => <motion.div key={text} className="cutting" initial={{ x: -520, rotate: -16 }} animate={{ x: 0, rotate: [-1.4, 1.1, -0.7][n], transition: { duration: 0.36, ease: OUT } }}><p><Mark is={good ? 'held' : 'broke'} /><span>{text}</span></p></motion.div>)}
        </div>
      )}
      {step === 'news' && told >= effects.length && <motion.div className="end-side low" {...slide}><Slab tone="sun" size="big" autoFocus={byKeys()} onClick={() => setStep('report')}>And what do you think?</Slab></motion.div>}
      {step === 'report' && (
        <>
          <div className="roll scroll" tabIndex={-1}>
            <div className="print-out">
              <div className="on-wall"><Paper page={run.page!} /></div>
              <Note tilt={1.4} className="engineer"><h3>You said</h3><p>{run.why}</p></Note>
              <Receipt tilt={-0.9} className="tonight" title="Ines sees it like this"><p>{editorView(run.page!)}</p><p>{kept === 3 ? 'Your page hangs on the office wall.' : kept === 2 ? 'The page stays. She calls you about the last point.' : 'She thinks about the old page again.'}</p><p><b>One view, not an answer. Where do you disagree?</b></p><i className="bars-code" aria-hidden="true" /></Receipt>
              <Receipt tilt={1.1} className="tonight" title="Nobody scored your taste"><p>This job only looks at what the page does for its readers.</p><p>{run.jobs.length < 2 ? 'You decided without everything Scout could find.' : 'You found out who they are before you decided.'}</p></Receipt>
            </div>
            <div className="after"><Feedback /></div>
          </div>
          <div className="next-up"><Slabs label="And now">{[
            <Slab key="again" tone="sun" onClick={onAgain}>Again, other readers</Slab>,
            <Slab key="town" onClick={onTown}>Back to town</Slab>,
          ]}</Slabs></div>
        </>
      )}
    </div>
  );
};

const GOAL: Record<PageRun['scene'], string> = { meet: 'Find out who reads it.', goal: 'One goal. Only one.', choose: 'Not the prettiest. The one you can defend.', notes: 'Say what to change, and for whom.', why: 'Your reasons, before theirs.', later: '' };

/** What is probably said next, by scene. */
const quill = (...texts: string[]) => texts.map((text) => ({ by: 'quill', text }));
const SOON: Record<PageRun['scene'], { by: string; text: string }[]> = {
  meet: [{ by: 'scout', text: 'On my way! Back in a second.' }, { by: 'scout', text: 'Got it. One more?' }, ...quill('A front page? One minute. Easy.', 'But what is it for?')],
  goal: quill('Say no more! Three pages!', 'Still wet! Do not touch.', 'Which one would you defend?'),
  choose: quill('Two notes. Then it goes to print.'), notes: [...quill('Done! One more?', 'Done!'), { by: 'ines', text: 'Oh! And why this page?' }, { by: 'ines', text: 'Say why. Then see.' }],
  why: [{ by: 'ines', text: 'Good. Print it!' }, { by: 'ines', text: 'Now I know who they are.' }], later: [],
};

export const FrontPage = ({ run, onTown, onAgain }: { run: PageRun; onTown: () => void; onAgain: () => void }) => {
  const told = useRef(false);
  useEffect(() => { soon(SOON[run.scene]); }, [run.scene]);
  useEffect(() => { music('studio'); setStage({ stop: 'post', look: 'ines', machine: null, bug: null }); return () => setStage({ look: null, street: 'calm' }); }, []);
  useEffect(() => {
    const done = run.scene === 'later';
    api.played({ id: run.id, mission: 'post', cause: run.reader, level: savedNow().level ?? 'none', scene: run.scene, finished: done, worked: done ? READERS[run.reader].weigh(run.page!).every(({ good }) => good) : null, shared: false, seconds: Math.min(86_400, Math.round((Date.now() - run.started) / 1000)), skills: null });
    if (!done || told.current) return;
    told.current = true;
    // Taste gets no stars. But when most of it does not help the readers, people hear about that.
    const helps = READERS[run.reader].weigh(run.page!).filter(({ good }) => good).length > 1;
    save((now) => ({ best: { ...now.best, post: { stars: 0, good: true } }, ...wordOfMouth(now, 'marketing', 'Ines', helps) }));
    // One report per scene is enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run.scene]);
  return (
    <main className={`ui game press-job at-${run.scene}`}>
      {run.scene !== 'later' && <Hud goal={GOAL[run.scene]} onTown={onTown} guide={{ flow: 'page', scene: run.scene }} />}
      {run.scene === 'meet' && <Meet run={run} />}
      {run.scene === 'goal' && <Goal run={run} />}
      {run.scene === 'choose' && <Choose run={run} />}
      {run.scene === 'notes' && <Notes run={run} />}
      {run.scene === 'why' && <Why run={run} />}
      {run.scene === 'later' && <Later run={run} onTown={onTown} onAgain={onAgain} />}
      <Guide flow="page" scene={run.scene} />
    </main>
  );
};
