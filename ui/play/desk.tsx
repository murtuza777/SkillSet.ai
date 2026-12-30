'use client';

import { useEffect, useRef, useState } from 'react';

import { checkMission } from '@/game/box';
import { withFix } from '@/game/mission';
import { activeChecks, cameBack, COST, lastRound, matchCheck, type PlayCheck } from '@/game/play';
import { diff, shuffle } from '@/game/text';
import { cap } from '@/game/words';
import { happen, useStage } from '@/world/stage';

import { api } from '../api';
import { Heading } from '../kit/heading';
import { FileSheet, Mark, Receipt } from '../kit/paper';
import { Slab, Slabs } from '../kit/slab';
import { useShot } from '../kit/use-shot';
import { music, sound } from '../sound';
import { quiet } from '../sound/speech';
import { RELEASE } from '../sound/spoken';
import { useNudge, useStuck } from './hints';
import { bugIn, type SceneProps } from './kit';
import { Clip, Cost } from './papers';
import { Levers, Phone, Roll } from './phone';
import { Slam, useTalk } from './talk';
import { Tape } from './tape';
import { keepTrick, useTrick } from './trick';
import { useApp } from './use-app';

const pause = (ms: number) => new Promise((go) => setTimeout(go, ms));
/** Rounds whose big entrance was already played. Coming back from another room is not a new round. */
const shown = new Set<string>();

/** Quill's change: plain words on one side of the sheet, the code on the other. */
const Change = ({ mission, play }: SceneProps) => {
  const [code, setCode] = useState(play.level !== 'none');
  const { build } = lastRound(play)!;
  const changed = mission.files.filter(({ name, code: old }) => build.files[name] !== undefined && build.files[name].trim() !== old.trim());
  return (
    <div className="turn">
      <div className="card" key={String(code)}>
        <FileSheet title={code ? 'What Quill changed' : 'In plain words'} tilt={-0.9}>
          {!changed.length ? <><p className="plain">Quill changed nothing.</p>{build.by === 'ai' && <p>{build.plain}</p>}</> : code ? (
            <div className="scroll" tabIndex={0} role="region" aria-label="The changed code">{changed.map(({ name, code: old }) => (
              <figure key={name}><figcaption>{name}</figcaption><pre>{diff(old, build.files[name]).map(({ kind, text }, i) => <span key={i} className={kind}><i>{{ add: '+', cut: '-', same: ' ' }[kind]}</i>{text || ' '}{'\n'}</span>)}</pre></figure>
            ))}</div>
          ) : <><p className="plain">{build.plain}</p><p>Changed: {changed.map(({ name }) => name).join(', ')}</p></>}
        </FileSheet>
      </div>
      {changed.length > 0 && <button type="button" className="word over" onClick={() => { sound('paper'); setCode(!code); }}>{code ? 'Say it in plain words' : `Show me the ${mission.wording.made}`}</button>}
    </div>
  );
};

/** Ledger's list. A new line waits, then the pen comes down. */
const Checks = ({ mission, play, before, fresh }: SceneProps & { fresh: boolean }) => {
  const { results } = lastRound(play)!;
  const list = activeChecks(mission, play);
  const [old] = useState(fresh ? 0 : list.filter(({ id }) => results[id]).length);
  return (
    <Receipt title="What Ledger tried" tilt={-1.3} className="checks">
      <ul className="scroll" aria-live="polite">
        {list.map(({ id, label }, i) => {
          const result = results[id];
          const is = !result ? 'waits' : result.ok ? 'held' : 'broke';
          return (
            <li key={id} className={i >= old ? 'new' : ''} style={{ '--n': fresh ? i : 0 } as never}>
              <Mark key={is} is={is} />
              <span>{label}<span className="sr">{{ waits: ': running', held: ': held', broke: ': broke' }[is]}</span>{result?.why && <small>{result.why}</small>}{result?.ok && before[id]?.ok && <small>Held before the change too</small>}</span>
            </li>
          );
        })}
      </ul>
    </Receipt>
  );
};

/** What else could go wrong? One new check costs one power, trying it by hand is free. */
const More = ({ mission, play, move, live, busy, add, close }: SceneProps & { busy: boolean; add: (check: PlayCheck) => void; close: () => void }) => {
  const [text, setText] = useState('');
  const [hint, setHint] = useState('');
  const [asking, setAsking] = useState(false);
  const [ideas, setIdeas] = useState(play.level === 'none' || play.usedIdeas);
  const [coding, setCoding] = useState(false);
  const [code, setCode] = useState('');
  const list = activeChecks(mission, play);
  const open = shuffle(mission.checks, play.seed + 3).filter(({ id }) => !list.some((check) => check.id === id));
  const wait = busy || asking;

  const describe = async () => {
    const said = text.trim();
    if (!said) return;
    let found = matchCheck(mission, play, said);
    if (!found && live) {
      setAsking(true);
      const answer = await api.check({ mission: mission.id, cause: mission.cause, text: said });
      setAsking(false);
      if (answer.live) {
        found = mission.checks.find(({ id }) => id === answer.check) ?? null;
        if (found && list.some(({ id }) => id === found!.id)) return setHint('I already tried that one.');
      }
    }
    if (!found) return setHint('I can not try that. Say what happens, and when.');
    add(found);
  };
  const own = () => {
    const body = code.trim();
    if (!body.includes('return')) return setHint('A check has to return true or false.');
    add({ id: `own-${play.checks.length}`, label: `Your check: ${body.split('\n').at(-1)!.replace('return ', '').slice(0, 40)}`, code: body, ifFails: '', own: true });
  };

  return (
    <section className="more" aria-label="More checks for Ledger">
      <h2 className="plate who-ledger">{hint || 'What else should I try?'}</h2>
      <p className="sr" role="status">{hint}</p>
      {coding ? (
        <form className="mine-check" onSubmit={(event) => { event.preventDefault(); own(); }}>
          <FileSheet tilt={-0.6}>
            <pre className="scroll help" tabIndex={0}>{mission.checkHelp.join('\n')}</pre>
            <textarea rows={5} maxLength={600} spellCheck={false} autoFocus autoCapitalize="off" autoCorrect="off" value={code} onChange={(event) => setCode(event.target.value)} aria-label="Code of your check" placeholder={'await ...\nreturn ... === 1;'} />
          </FileSheet>
          <div className="pair"><Slab tone="back" size="small" onClick={() => { setCoding(false); setHint(''); }}>Ideas</Slab><Slab type="submit" size="small" disabled={!code.trim() || wait}>Run it<Cost n={COST.check} /></Slab></div>
        </form>
      ) : (
        <>
          <form className="speak" onSubmit={(event) => { event.preventDefault(); void describe(); }}>
            <input value={text} maxLength={240} onChange={(event) => setText(event.target.value)} placeholder="Say it yourself" aria-label="Describe another check" disabled={wait} />
            <button type="submit" disabled={!text.trim() || wait}>Try it</button>
          </form>
          {open.length > 0 && ideas && <Slabs from="left" label="Ideas" className="scroll">{open.map((check) => <Slab key={check.id} size="small" disabled={wait} onClick={() => add(check)}>{check.label}<Cost n={COST.check} /></Slab>)}</Slabs>}
          <div className="pair">
            <Slab tone="back" size="small" onClick={close}>Enough</Slab>
            {open.length > 0 && !ideas && <Slab size="small" className="b" onClick={() => { setIdeas(true); move({ type: 'ideas' }); }}>Give me ideas</Slab>}
            {play.level === 'job' && <Slab size="small" className="c" onClick={() => { setCoding(true); setHint(''); }}>Write one in code</Slab>}
          </div>
        </>
      )}
    </section>
  );
};

/** "FIXED!" The word is a cardboard sign. It hangs there until somebody proves it wrong. */
const Fixed = ({ fresh, wrong }: { fresh: boolean; wrong: boolean }) => {
  const [parked, setParked] = useState(!fresh);
  useEffect(() => {
    if (!fresh) return;
    sound('slam', 2.4);
    happen('shake', 0.7);
    const timer = setTimeout(() => setParked(true), 1500);
    return () => clearTimeout(timer);
  }, [fresh]);
  useEffect(() => { if (wrong) sound('strike'); }, [wrong]);
  return <p className={`fixed-sign ${parked ? 'parked' : 'hit'} ${wrong && parked ? 'down' : ''} ${fresh ? '' : 'calm'}`} aria-hidden={parked}><b>{'FIXED!'.split('').map((letter, i) => <i key={i} style={{ '--n': i } as never}>{letter}</i>)}</b></p>;
};

/** Quill's change runs on the table. Everything may be tried, nothing has to be. */
export const Desk = (props: SceneProps) => {
  const { mission, play, move, live } = props;
  const round = lastRound(play)!;
  const { build, results } = round;
  const number = play.rounds.length - 1;
  const key = `${play.id}/${number}`;
  const mine = play.broke.filter((one) => one.round === number);
  /** Quill has just come running with this. Not when we only walked back in. */
  const [come] = useState(() => !shown.has(key) && (!play.dark || Boolean(play.rollout)) && !cameBack(play) && !mine.length);
  useEffect(() => { shown.add(key); }, [key]);
  // A new round is a new visit to this table, so the files stay the same while we are here.
  const [files] = useState(() => withFix(mission.files, round.build.files));
  const trick = useTrick(play.id);
  const drawn = useStage(({ works, ready }) => works && ready);

  const [view, setView] = useState<'app' | 'checks' | 'change'>(cameBack(play) ? 'checks' : 'app');
  const [reading, setReading] = useState(false);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [waited, setWaited] = useState(!come);
  const [again, setAgain] = useState<'not' | 'held' | 'broke'>('not');
  const [boast, setBoast] = useState(false);
  const giggled = useRef(false);

  const failing = activeChecks(mission, play).filter(({ id }) => results[id] && !results[id].ok);
  const holes = [...mine.map(({ what }) => what), ...failing.map(({ label }) => `Broke: ${label}`)];
  const idle = Boolean(build.idle);
  const words = build.say.replace(/^(Fixed|Done)[!.]\s*/, '') || 'It works now. Trust me.';
  const { say, now, talk } = useTalk(come ? [{ by: 'quill', name: true, text: words }] : cameBack(play) ? [{ ...RELEASE.told, name: true }] : []);

  const app = useApp(mission, files, 'after', (what, how, steps) => {
    if (steps.length) keepTrick(play.id, steps, what);
    move({ type: 'broke', what, how });
  });
  const { broken, playing } = app;
  /** First only the machine. The papers come in after the first touch. */
  const late = waited || app.used.length > 0;
  const nudge = useNudge(mission, app, play.seed + number, !asking && !reading && !holes.length && late);
  const stuck = useStuck(26, late && !holes.length && !play.checks.length && !app.used.length);
  useEffect(() => { if (stuck) say({ by: 'sana', name: true, text: mission.sana.desk }); }, [stuck, mission, say]);
  useEffect(() => { const timer = setTimeout(() => setWaited(true), 7000); return () => clearTimeout(timer); }, []);
  useEffect(() => { if (come) happen('act', { who: 'quill', what: 'jump' }); }, [come]);

  // A new hole: everybody stops, and it is the player who found it.
  const hole = holes.length;
  const [told, setTold] = useState(come ? 0 : hole);
  const [slam, setSlam] = useState(false);
  useEffect(() => {
    if (hole <= told) return;
    let here = true;
    const first = come && !told && !mine.length;
    // Ledger's pen has to come down first, or the shout comes before the news. And Quill finishes its boast.
    const timer = setTimeout(() => void quiet(first ? 3500 : 0).then(() => {
      if (!here) return;
      setTold(hole);
      setWaited(true);
      // Nobody promised anything, so this is no surprise.
      if (idle && first) return;
      setSlam(true);
      happen('act', { who: 'quill', what: 'hide' });
      say({ by: 'quill', name: true, text: hole > 1 ? 'Oh no. Another one.' : 'Hm. That should not happen.' });
    }), first ? 2600 : 250);
    return () => { here = false; clearTimeout(timer); };
  }, [hole, told, come, mine.length, say, idle]);
  const known = told > 0;
  useEffect(() => { music(broken || known ? 'tense' : 'studio'); }, [broken, known]);

  useShot({
    place: 'studio', shot: 'machine', power: true, scoutAway: false, bug: bugIn(mission, play, known || broken ? 'out' : 'hidden'),
    moods: { scout: 'sure', quill: hole > 1 ? 'sad' : known ? 'doubt' : boast ? 'happy' : 'sure', ledger: busy ? 'busy' : failing.length ? 'doubt' : 'sure' },
  });

  const sameTrick = () => {
    if (!trick) return;
    setView('app');
    setReading(false);
    app.replay(trick.steps, (held) => {
      setAgain(held ? 'held' : 'broke');
      if (!held) return;
      sound('good');
      happen('act', { who: 'quill', what: 'cheer' });
      setBoast(true);
      say({ by: 'quill', name: true, text: 'See? It held. Ship it!' });
    });
  };
  const add = async (check: PlayCheck) => {
    setBusy(true);
    setAsking(false);
    move({ type: 'add-check', check });
    const [fine] = await Promise.all([checkMission(mission, files, [check]), pause(1300)]);
    move({ type: 'results', results: fine });
    sound('stamp');
    sound(fine[check.id]?.ok ? 'good' : 'bad');
    setBusy(false);
  };
  useEffect(() => { if (!busy) return; const crank = setInterval(() => sound('whirr', 0.6), 420); return () => clearInterval(crank); }, [busy]);
  const closeChange = () => { setReading(false); setView('app'); };

  const extra = activeChecks(mission, play).filter(({ id }) => !mission.given.includes(id) && results[id]?.ok).length;
  // One yellow thing at a time: what a careful person would do next. It knows only counts, never the answer.
  const next = playing || busy ? '' : hole || idle ? 'back' : trick && again === 'not' ? 'trick' : extra < 2 && play.power > 0 && !asking ? 'more' : 'ship';
  const tease = () => { if (giggled.current || hole || extra >= 2) return; giggled.current = true; sound('giggle', 0.7); };

  return (
    <div className={`scene test view-${view} ${late ? 'late' : ''} ${asking ? 'asking' : ''} ${idle ? 'idle' : ''}`}>
      <Heading className="sr">{idle ? 'Quill changed nothing. Tell it more.' : 'Quill says it is fixed. Try to break it.'}</Heading>
      <Tape mission={mission} />
      {!idle && <Fixed fresh={come} wrong={known} />}
      {slam && <Slam tone="sun" onGone={() => setSlam(false)}>You found a hole.</Slam>}

      <nav className="views" aria-label="Look at">
        {(['app', 'checks', 'change'] as const).map((one) => <button key={one} type="button" className="word" aria-pressed={view === one} onClick={() => { sound('tap'); setView(one); setReading(one === 'change'); setAsking(false); }}>{{ app: cap(mission.wording.it), checks: 'Checks', change: 'Change' }[one]}</button>)}
      </nav>

      <div className="left" data-over>
        {asking ? <More {...props} busy={busy} add={(check) => void add(check)} close={() => setAsking(false)} /> : (
          <>
            <Checks {...props} fresh={come && !play.checks.length} />
            {(play.checks.length < mission.checks.length || play.level === 'job') && <Slab size="small" tone={next === 'more' ? 'sun' : 'ink'} className="b try-more" disabled={busy} onClick={() => { setView('checks'); setAsking(true); }}>{busy ? 'Ledger is trying it' : 'What else should Ledger try?'}</Slab>}
            {hole > 0 && known && <div className="found paper note"><div className="sheet"><ul>{holes.slice(0, 3).map((one) => <li key={one}>{one}</li>)}</ul></div></div>}
          </>
        )}
      </div>

      <div className="wall"><Clip open={reading || view === 'change'} wide n={0} name="Quill's change" from="left" onOpen={() => { setReading(true); setView('change'); }} onClose={closeChange} close="Put it down"><Change {...props} /></Clip></div>

      <div className="hands" data-over>
        <Phone mission={mission} app={app} hint={nudge} restart />
        <Roll app={app} newestFirst={mission.family !== 'twice'} />
      </div>

      <div className="bench" data-over>
        {now && talk}
        <Levers mission={mission} app={app} hint={nudge} restart={false}>
          {broken && drawn ? <button type="button" className="lever plain slow" onClick={() => { sound('whirr'); happen('again', null); }}>Again, slowly</button>
            : trick && !broken && <button type="button" className={`lever plain slow ${next === 'trick' ? 'sun' : ''}`} disabled={playing} onClick={sameTrick}>{playing ? 'Doing your trick' : 'Same trick again'}</button>}
        </Levers>
      </div>

      {live && build.by === 'practice' && round.brief.fix === undefined && <p className="goal aside">The real AI did not answer. The practice crew did this.</p>}
      <div className="verdict" data-over>
        <Slab tone={next === 'back' ? 'sun' : 'back'} className="back" disabled={busy} onClick={() => { sound('swoosh'); move({ type: 'go', scene: 'direct' }); }} more="Quill tries again">Send it back</Slab>
        <Slab tone={next === 'ship' ? 'sun' : 'ink'} disabled={busy} onPointerEnter={tease} onFocus={tease} onClick={() => { sound('stamp'); move({ type: 'go', scene: 'dark' }); }} more="The client gets it">Ship it</Slab>
      </div>
    </div>
  );
};
