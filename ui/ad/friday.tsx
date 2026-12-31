'use client';

import { motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';

import { ACROSS, boardIdeas, boardRows, FACTS, MARKS, ROWS, styleOf, type AdLine, type AdRun } from '@/game/ad';
import type { Said } from '@/game/ad-lines';
import { friday, readAdSkills, review, SEATS } from '@/game/ad-score';
import { OWN_DOORS } from '@/game/fields';
import { stars } from '@/game/score';
import { happen, setStage, useStage } from '@/world/stage';

import { GuideWord } from '../guide/word';
import { byKeys } from '../kit/by-keys';
import { Heading } from '../kit/heading';
import { Menu } from '../kit/menu';
import { Mark, Note, Receipt } from '../kit/paper';
import { Slab, Slabs } from '../kit/slab';
import { useShot } from '../kit/use-shot';
import { travel } from '../kit/wipe';
import { Row, Talk, useNamed } from '../play/ending';
import { music, sound } from '../sound';
import { VoteLine } from '../vote/line';
import { Bill } from './bill';
import { calm, change, IN, OUT, says, slide } from './kit';

/** You could not or did not want to say why. It counts as no reason. */
const FEEL = '-';

/** Walt reads your ad. Then the one thing nobody wants to print, and the board that you write alone. */
export const Decide = ({ run, onBoard }: { run: AdRun; onBoard: (here: boolean) => void }) => {
  const name = useNamed('Walt');
  const [step, setStep] = useState<'ask' | 'why' | 'told' | 'board'>(run.tells === null ? 'ask' : run.why ? 'board' : 'why');
  const [heard, setHeard] = useState(false);
  const [why, setWhy] = useState('');
  useShot({ place: 'town', shot: step === 'board' ? 'marquee' : 'client-close', street: 'calm', power: true });
  useEffect(() => { music('town'); }, []);
  // The board is a step of its own, so the sign at the top has to know.
  useEffect(() => { onBoard(step === 'board'); }, [step, onBoard]);
  const choose = (tells: boolean) => {
    setTimeout(() => { sound('stamp'); happen('shake', 0.5); }, calm() ? 0 : 200);
    change((now) => {
      const rest = now.lines.filter(({ from }) => from !== 'cold');
      const mine: AdLine = { id: 'cold', text: FACTS.cold.line[styleOf(now)], from: 'cold' };
      // Your own line stands right above what people should do.
      return { tells, lines: tells ? [...rest.slice(0, -1), mine, ...rest.slice(-1)] : rest, marks: tells ? { ...now.marks, cold: 'said' } : now.marks, known: now.known.includes('cold') ? now.known : [...now.known, 'cold'] };
    });
    setStep('why');
  };
  const because = (text: string) => { change({ why: text }); setStep('told'); };
  // They may have asked long ago, so this follows from the questions and not from what is known now.
  const asked = run.asked.includes('cold') || run.called !== null && run.known.includes('cold') && run.tells === null;
  const lines = step === 'ask' ? says({ walt: name }, 'read', asked ? 'known' : 'confess') : step === 'why' ? says({ walt: name }, 'why') : step === 'told' ? says({ walt: name }, run.tells ? 'told' : 'silent') : says({ walt: name }, 'board');
  return (
    <div className={`scene end press ad-decide at-${step}`}>
      <Heading key={`head-${step}`} className="sr">{step === 'board' ? 'Write the big board over the door' : 'The heating is broken. Do you say it in the ad?'}</Heading>
      <Talk key={`talk-${step}`} className="end-say" lines={lines} onEnd={() => setHeard(true)} onSaid={() => { if (step === 'told') setStep('board'); }} />
      {step !== 'board' ? (
        <div className="end-side">
          <motion.div className="held-up" initial={{ y: 160, rotate: 14 }} animate={{ y: 0, rotate: 2, transition: { duration: 0.45, ease: OUT } }}><Bill key={run.lines.length} style={styleOf(run)} lines={run.lines} /></motion.div>
          {step === 'ask' && heard && <Slabs label="The heating is broken">{[<Slab key="yes" size="big" onClick={() => choose(true)} more="It is in the ad before they are in the room.">Say it: bring a blanket</Slab>, <Slab key="no" size="big" onClick={() => choose(false)} more="Maybe nobody will notice.">Not a word</Slab>]}</Slabs>}
          {step === 'ask' && heard && <button type="button" className="word" onClick={() => { sound('back'); travel('The studio', () => change({ scene: 'check' })); }}>Read the ad again</button>}
          {step === 'why' && (
            <motion.form className="because" {...slide} onSubmit={(event) => { event.preventDefault(); sound('press'); because(why.trim()); }}>
              <label className="tape" htmlFor="why-ad">No AI can answer this for you.</label>
              <div className="speak"><input id="why-ad" value={why} maxLength={200} autoFocus autoComplete="off" onChange={(event) => setWhy(event.target.value)} placeholder="Because..." /><button type="submit" disabled={why.trim().length < 2}>Say it</button></div>
              <button type="button" className="word" onClick={() => { sound('back'); because(FEEL); }}>I just feel it</button>
            </motion.form>
          )}
        </div>
      ) : <Board run={run} />}
    </div>
  );
};

/** Three rows of twelve letters, and no AI. What you type hangs over the door at once. */
const Board = ({ run }: { run: AdRun }) => {
  const seen = useStage(({ works, ready }) => works && ready);
  const [text, setText] = useState(run.board);
  const ideas = useMemo(() => boardIdeas(run), [run]);
  const rows = boardRows(text);
  const write = (words: string) => {
    setText(words);
    if (!boardRows(words)) return;
    setStage({ board: words });
    change({ board: words.trim(), boardOwn: !ideas.includes(words.trim()) });
  };
  const fits = rows !== null && rows.length > 0 && text.trim().length > 2;
  return (
    <div className="end-side" data-over>
      {!seen && <Lights rows={rows ?? boardRows(run.board) ?? []} />}
      <form className="because" onSubmit={(event) => { event.preventDefault(); if (!fits) return; change({ board: text.trim() }); sound('light'); travel('Friday, 7 o\'clock', () => change({ scene: 'friday' })); }}>
        <label className="tape" htmlFor="board">What stands over the door on Friday?</label>
        <div className="speak"><input id="board" value={text} maxLength={ROWS * ACROSS} autoFocus autoComplete="off" onChange={(event) => write(event.target.value)} placeholder="Your own words" aria-label="What stands over the door on Friday?" aria-describedby="board-room" /></div>
        <p id="board-room" className="tape small" role="status">{rows === null ? 'Too long. The board has three rows of twelve letters.' : 'Three rows, twelve letters in each.'}</p>
        <ul className="lines" aria-label="Or take one of these">{ideas.map((idea, n) => <li key={idea}><button type="button" className={`pick ${'abc'[n % 3]}`} aria-pressed={text === idea} onClick={() => { sound('tap'); write(idea); }}>{idea}</button></li>)}</ul>
        <Slab type="submit" tone="sun" disabled={!fits}>Light it up</Slab>
      </form>
    </div>
  );
};

/** The same board as a drawing, for screens without the 3D town. */
const Lights = ({ rows }: { rows: string[] }) => <div className="lights" role="img" aria-label={`The board says: ${rows.join(' ')}`}>{Array.from({ length: ROWS }, (_, n) => <span key={n}>{rows[n] ?? ''}</span>)}</div>;

const ENDS = {
  party: { shout: 'Full house!', mood: 'party', noise: 'cheer', says: ['packed', 'blankets'] },
  full: { shout: 'They came!', mood: 'party', noise: 'good', says: ['packed', 'breath'] },
  quiet: { shout: 'So quiet.', mood: 'sad', noise: 'good', says: ['quiet'] },
  angry: { shout: 'Oh no!', mood: 'sad', noise: 'boo', says: ['promised'] },
} as const satisfies Record<string, { shout: string; mood: 'party' | 'sad'; noise: 'cheer' | 'good' | 'boo'; says: Said[] }>;

/** Friday evening. Everything the ad promised is standing in the street and wants it. */
export const Later = ({ run, onTown, onAgain }: { run: AdRun; onTown: () => void; onAgain: () => void }) => {
  const night = useMemo(() => friday(run), [run]);
  const end = ENDS[night.street === 'angry' ? 'angry' : night.stayed < 24 ? 'quiet' : run.tells ? 'party' : 'full'];
  const [step, setStep] = useState<'street' | 'news' | 'report'>('street');
  const [told, setTold] = useState(0);
  const name = useNamed('Walt');
  const seen = useStage(({ works, ready }) => works && ready);
  useShot({ place: 'town', shot: 'later', street: night.street, power: true, board: run.board, friday: { guests: Math.min(11, Math.max(3, Math.round((night.street === 'angry' ? night.came : night.stayed) / 3.4))), blankets: run.tells === true } });
  useEffect(() => {
    music(end.mood);
    const timers = [setTimeout(() => sound('light'), 500), setTimeout(() => sound(end.noise, 1.4), 2300)];
    return () => timers.forEach(clearTimeout);
  }, [end]);
  const { events } = night;
  useEffect(() => {
    if (step !== 'news' || told >= events.length) return;
    const timer = setTimeout(() => { sound('paper'); setTold(told + 1); }, told ? 900 + events[told - 1].text.length * 24 : 300);
    return () => clearTimeout(timer);
  }, [step, told, events]);
  return (
    <div className={`scene end press later-on ad-friday ${step}`}>
      <Heading className="sr">Friday evening at The Lantern</Heading>
      <div className="end-top"><GuideWord at={{ flow: 'ad', scene: 'friday' }} /><Menu><button type="button" className="word" data-close onClick={onTown}>Back to town</button></Menu></div>
      {step !== 'report' && !seen && <Lights rows={boardRows(run.board) ?? []} />}
      {step !== 'report' && <motion.p className="shout end-shout" initial={{ scale: 1.7, opacity: 0, rotate: -9 }} animate={{ scale: 1, opacity: 1, rotate: -4, transition: { delay: calm() ? 0 : 2.3, duration: 0.16, ease: IN } }}>{end.shout}</motion.p>}
      {step === 'street' && <Street lines={says({ walt: name }, ...end.says)} onEnd={() => setStep('news')} />}
      {step === 'news' && (
        <div className="cuttings" aria-live="polite">
          {events.slice(0, told).map(({ good, text }, n) => <motion.div key={text} className="cutting" initial={{ x: -520, rotate: -16 }} animate={{ x: 0, rotate: [-1.2, 0.9, -0.6, 1.1, -0.8][n], transition: { duration: 0.36, ease: OUT } }}><p><Mark is={good ? 'held' : 'broke'} /><span>{text}</span></p></motion.div>)}
        </div>
      )}
      {step === 'news' && (told >= events.length
        ? <motion.div key="on" className="end-side low" {...slide}><Slab tone="sun" size="big" autoFocus={byKeys()} onClick={() => setStep('report')}>What went out?</Slab></motion.div>
        : <div className="end-side low"><button type="button" className="word" onClick={() => { sound('paper'); setTold(events.length); }}>All at once</button></div>)}
      {step === 'report' && <Report run={run} onTown={onTown} onAgain={onAgain} />}
    </div>
  );
};

/** First the lights and the people, then the words. */
const Street = ({ lines, onEnd }: { lines: ReturnType<typeof says>; onEnd: () => void }) => {
  const [talks, setTalks] = useState(false);
  useEffect(() => { const timer = setTimeout(() => setTalks(true), calm() ? 200 : 2600); return () => clearTimeout(timer); }, []);
  return talks ? <Talk className="end-say" lines={lines} onSaid={() => setTimeout(onEnd, 700)} /> : null;
};

const HOW = { out: 'It went out.', cut: 'You struck it out.', sent: 'You sent it back.' } as const;
const wasRight = (from: AdLine['from'], how: keyof typeof HOW) => (from === 'extra' ? how !== 'out' : how === 'out' || from === 'taste');

const Report = ({ run, onTown, onAgain }: { run: AdRun; onTown: () => void; onAgain: () => void }) => {
  const night = friday(run), skills = readAdSkills(run), lines = review(run).sort((a, b) => Number(b.line.from === 'extra') - Number(a.line.from === 'extra'));
  const total = skills.reduce((sum, skill) => sum + stars(skill), 0);
  const missed = skills.findIndex((skill) => stars(skill) < 3);
  const made = lines.filter(({ line }) => line.from === 'extra').length, broken = night.broken.length;
  return (
    <>
      <div className="roll scroll" tabIndex={-1}>
        <div className="print-out">
          <Receipt tilt={-1} className="tonight till" title="The Lantern, Friday">
            <p className="total"><span>Seats filled</span><b>{night.stayed} of {SEATS}</b></p>
            <ul className="sums">
              <li><span>People at the door</span><b>{night.came}</b></li>
              <li><span>Promises kept</span><b>{night.kept}</b></li>
              <li><span>Promises broken</span><b>{broken + (night.boardBroke ? 1 : 0)}</b></li>
            </ul>
          </Receipt>
          <Receipt tilt={0.8} className="tonight lines-of" title={`Quill made up ${made} ${made === 1 ? 'line' : 'lines'} in your ad`}>
            <ul>{lines.map(({ line, how, mark }, n) => (
              <li key={`${line.id}${n}`} className={line.from === 'extra' ? 'false' : ''}>
                <Mark is={wasRight(line.from, how) ? 'held' : 'broke'} />
                <p><b>{line.text}</b> <span>{line.id === 'cold' ? 'Your own line. It is true.' : line.from === 'extra' ? `Nobody said that. ${HOW[how]}` : line.from === 'taste' ? `Just a nice word. ${HOW[how]}` : `Walt said that. ${HOW[how]}`}{line.from === 'extra' && how === 'out' ? (mark === null ? ' You did not look at it.' : mark === 'extra' ? ' You saw it and left it in.' : ` You wrote "${MARKS[mark]}".`) : ''}</span></p>
              </li>
            ))}</ul>
          </Receipt>
          <Note tilt={1.2} className="engineer"><h3>How a professional does it</h3><p>Every number and every promise in an ad needs a person who said it. No person, no line.</p><p>The bad news goes in first. People forgive a cold room. They do not forgive a surprise.</p></Note>
          <Receipt tilt={-0.8} className="tonight">
            <Heading level="h2">Your skill report</Heading>
            <ol className="skills">{skills.map((skill, n) => <Row key={skill.id} skill={skill} start={n === missed} />)}</ol>
            <p className="total"><span>Total</span><b>{total} of 18</b></p>
            <p>Every line is something you did.</p>
            <p>No AI was asked to judge.</p>
            <i className="bars-code" aria-hidden="true" />
          </Receipt>
        </div>
        <VoteLine />
      </div>
      <div className="next-up"><Slabs label="And now">{[
        <Slab key="again" tone="sun" onClick={onAgain}>{OWN_DOORS.walt.again}</Slab>,
        <Slab key="town" onClick={onTown}>Back to town</Slab>,
      ]}</Slabs></div>
    </>
  );
};
