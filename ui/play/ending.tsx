'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { clientReply, clock, works } from '@/game/play';
import { oneMonthLater, readSkills, stars, type Skill } from '@/game/score';
import { shuffle } from '@/game/text';
import type { FamilyId, Mission } from '@/game/types';
import { pin } from '@/world/pins';
import { happen, stage, useStage, type CrewName, type Person } from '@/world/stage';

import { api } from '../api';
import { bugFor } from '../bugs';
import { GuideWord } from '../guide/word';
import { byKeys } from '../kit/by-keys';
import { goesOn } from '../kit/goes-on';
import { Heading } from '../kit/heading';
import { Menu } from '../kit/menu';
import { Letter, Mark, Note, Receipt } from '../kit/paper';
import { Say } from '../kit/say';
import { Slab, Slabs } from '../kit/slab';
import { useShot } from '../kit/use-shot';
import { travel } from '../kit/wipe';
import { ALL_BUGS, canSend, drawJar, drawPoster, linkFor, share, shareText, type JarState, type Shared } from '../share';
import { music, sound } from '../sound';
import { quiet, soon } from '../sound/speech';
import { answers, askWhatNow } from '../sound/spoken';
import { savedNow } from '../store';
import { VoteLine } from '../vote/line';
import { bugOf, type SceneProps } from './kit';

const OUT = [0.16, 1, 0.3, 1] as const, IN = [0.7, 0, 0.84, 0] as const;
const calm = () => stage().still || matchMedia('(prefers-reduced-motion: reduce)').matches;
const later = (then: () => void, ms: number) => { const timer = setTimeout(then, ms); return () => clearTimeout(timer); };

export interface Line { by: Person | CrewName | 'sana'; text: string; name?: boolean | string }

/**
 * A few sentences, one at a time. A click or Space goes faster. The last one stays.
 * `onEnd`: the last words are there. `onSaid`: the last voice is finished too. `kept` comes back with the last one.
 */
export const Talk = ({ lines, onEnd, onSaid, kept, stay = 200, className = '' }: { lines: Line[]; kept?: string; onEnd?: () => void; onSaid?: () => void; stay?: number; className?: string }) => {
  const [n, setN] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const said = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const end = useRef({ onEnd, onSaid });
  useEffect(() => { end.current = { onEnd, onSaid }; }, [onEnd, onSaid]);
  const coming = lines.map((line) => `${line.by}\n${line.text}`).join('\n\n');
  useEffect(() => { soon(coming.split('\n\n').map((line) => { const [who, words] = line.split('\n'); return { by: who, text: words }; })); }, [coming]);
  const at = Math.min(n, lines.length - 1);
  const last = at === lines.length - 1;
  const { by, text, name } = lines[at];
  const go = useCallback(() => {
    clearTimeout(timer.current);
    if (last) return;
    said.current = false;
    setN(at + 1);
  }, [last, at]);
  const done = () => {
    clearTimeout(timer.current);
    said.current = true;
    if (last) end.current.onEnd?.();
  };
  const next = () => {
    if (last) end.current.onSaid?.();
    else timer.current = setTimeout(go, stay);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key !== ' ' || (event.target as HTMLElement).closest?.('button, input, textarea, a, summary')) return;
      event.preventDefault();
      // The sentence listens too, and one press may not count twice.
      event.stopPropagation();
      if (said.current && !last) go();
      else box.current?.querySelector<HTMLElement>('.say')?.click();
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [go, last]);
  return <div ref={box} className={className} data-more={last ? undefined : ''} onClickCapture={() => { if (said.current) go(); }}><Say key={at} by={by} text={text} name={name} kept={last ? kept : undefined} onDone={done} onSaid={next} /></div>;
};

/** Without the 3D world you can not see who talks, so their name is written there. */
export const useNamed = (name: string) => !useStage(({ works: seen }) => seen) && name;

/** How the client takes it. They have no idea yet if it was wise. Nobody has. */
const TAKES: Record<string, string> = {
  quiet: 'Not a word to anyone? Hm. All right.', open: 'Tell all of them? My heart is beating.', ask: 'Only the ones who ask. Hm. All right.',
  first: 'First come, first served. Hm. All right.', all: 'Everyone? That is a lot of people.', twelve: 'Just those twelve. I have their names.',
  wait: 'Not a word yet? Hm. He looked so sad.', close: 'Close on that day? Tomorrow? Hm. All right.', call: 'Now? It is late. Good. I have his number.',
};

export const Decide = ({ mission, move }: SceneProps) => {
  const { client } = mission.skin;
  const [asked, setAsked] = useState(false);
  const [id, setId] = useState('');
  const [why, setWhy] = useState('');
  const [step, setStep] = useState<'ask' | 'why' | 'done'>('ask');
  const name = useNamed(client.name);
  useShot({ place: 'town', shot: 'client-close', street: 'calm', power: true, bug: null, machine: null });
  useEffect(() => { music('town'); }, []);

  const lines = useMemo<Line[]>(() => {
    return askWhatNow(mission).map((text) => ({ by: client.look, text, name }));
  }, [mission, client, name]);
  const choose = (choice: string) => {
    if (step !== 'ask') return;
    setId(choice);
    setStep('why');
    setTimeout(() => { sound('stamp'); happen('shake', 0.5); }, calm() ? 0 : 230);
  };
  const decide = (because: string) => { setWhy(because); setStep('done'); };
  const mine = why.trim();
  const leave = () => setTimeout(() => move({ type: 'decide', id, why: mine }), 400);

  return (
    <div className="scene end">
      <Heading className="sr">{mission.decision.question}</Heading>
      <div className="end-say">
        {step === 'ask' && <Talk lines={lines} kept={lines.slice(1, -1).map(({ text }) => text).join(' ')} onEnd={() => setAsked(true)} />}
        {step === 'why' && <Talk lines={[{ by: client.look, text: 'Why that one?', name }]} />}
        {step === 'done' && (
          <>
            {mine && <Say by="you" text={/^because/i.test(mine) ? mine : `Because ${mine}`} voice={false} />}
            <Talk lines={[{ by: client.look, text: TAKES[id] ?? 'Hm. All right.', name }]} onSaid={leave} />
          </>
        )}
      </div>
      <div className="end-side">
        <ul className="choices" aria-label="What should they do?">
          <AnimatePresence mode="popLayout">
            {asked && mission.decision.choices.map((choice, n) => (step === 'ask' || choice.id === id) && (
              <motion.li key={choice.id} layout initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1, transition: { delay: step === 'ask' ? n * 0.045 : 0, duration: 0.26, ease: OUT } }} exit={{ x: 760, rotate: 6, transition: { duration: 0.22, ease: IN } }}>
                <Slab className={'abc'[n % 3]} size="big" aria-pressed={id === choice.id} onClick={() => choose(choice.id)}>{choice.label}</Slab>
                {id === choice.id && <motion.i className="stamp" aria-hidden="true" initial={{ scale: 2.6, opacity: 0, rotate: -22 }} animate={{ scale: 1, opacity: 1, rotate: -9, transition: { delay: 0.14, duration: 0.11, ease: IN } }}>My call</motion.i>}
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        {step === 'why' && (
          <motion.form className="because" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1, transition: { delay: 0.45, duration: 0.3, ease: OUT } }} onSubmit={(event) => { event.preventDefault(); sound('press'); decide(why); }}>
            <label className="tape" htmlFor="why">No AI can answer this for you.</label>
            <div className="speak"><input id="why" value={why} maxLength={200} autoFocus autoComplete="off" onChange={(event) => setWhy(event.target.value)} placeholder="Because..." /><button type="submit" disabled={why.trim().length < 2}>Say it</button></div>
            <button type="button" className="word" onClick={() => { sound('back'); decide(''); }}>I just feel it</button>
          </motion.form>
        )}
      </div>
    </div>
  );
};

type Flat = { x: number; y: number };
const SHEET = 'polygon(0% 0%, 50% 0%, 100% 0%, 100% 100%, 50% 100%, 0% 100%)';
const HOUSE = 'polygon(0% 42%, 50% 0%, 100% 42%, 100% 100%, 50% 100%, 0% 100%)';
const DART = 'polygon(14% 92%, 50% 0%, 86% 92%, 60% 84%, 50% 100%, 40% 84%)';

/** The letter folds itself: two corners in, once more, and off it goes. */
const PaperPlane = ({ from, to, onLand }: { from: DOMRect; to: Flat; onLand: () => void }) => {
  const [dx, dy] = [to.x - (from.left + from.width / 2), to.y - (from.top + from.height / 2)];
  const turn = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  const size = Math.min(from.width, from.height, 260);
  const small = [size / from.width, size / from.height];
  const spent = 1.15, fold = 0.42;
  return (
    <motion.div className="plane" aria-hidden="true" style={{ left: from.left, top: from.top, width: from.width, height: from.height }}
      animate={{ x: [0, 0, 46, dx * 0.45, dx], y: [0, -10, 26, dy * 0.45 - 90, dy], rotate: [0, 0, 14, turn - 16, turn], scale: [1, 1, 1, 0.62, 0.16] }}
      transition={{ duration: spent, times: [0, fold * 0.7, fold, 0.72, 1], ease: ['linear', OUT, IN, 'linear'] }} onAnimationComplete={onLand}>
      <motion.div className="body" animate={{ clipPath: [SHEET, HOUSE, DART, DART], scaleX: [1, 1, small[0], small[0]], scaleY: [1, 1, small[1], small[1]] }} transition={{ duration: spent, times: [0, fold * 0.45, fold, 1], ease: OUT }}>
        <motion.i className="flap" animate={{ clipPath: ['polygon(0% 0%, 0% 0%, 0% 0%)', 'polygon(0% 42%, 50% 0%, 50% 42%)', 'polygon(14% 92%, 50% 0%, 50% 84%)', 'polygon(14% 92%, 50% 0%, 50% 84%)'] }} transition={{ duration: spent, times: [0, fold * 0.45, fold, 1], ease: OUT }} />
        <motion.i className="flap right" animate={{ clipPath: ['polygon(100% 0%, 100% 0%, 100% 0%)', 'polygon(100% 42%, 50% 0%, 50% 42%)', 'polygon(60% 84%, 50% 0%, 50% 100%)', 'polygon(60% 84%, 50% 0%, 50% 100%)'] }} transition={{ duration: spent, times: [0, fold * 0.45, fold, 1], ease: OUT }} />
      </motion.div>
    </motion.div>
  );
};

export const Tell = ({ mission, play, move, live }: SceneProps) => {
  const { client, who } = mission.skin;
  const [cards, setCards] = useState<string[]>([]);
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState('');
  const [phase, setStep] = useState<'write' | 'fly' | 'read'>('write');
  const [read, setRead] = useState(false);
  const [flight, setFlight] = useState<{ from: DOMRect; to: Flat } | null>(null);
  const [answer, setAnswer] = useState<{ reply: string; clear?: boolean } | null>(null);
  const [heard, setHeard] = useState(false);
  const letter = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLSpanElement | null>(null);
  const name = useNamed(client.name);
  useShot({ place: 'town', shot: 'client-close', street: 'calm', power: true, bug: null, machine: null });

  const options = useMemo(() => shuffle(mission.tell, play.seed + 11), [mission, play.seed]);
  const flip = (id: string) => { sound('paper'); setCards(cards.includes(id) ? cards.filter((one) => one !== id) : cards.length < 3 ? [...cards, id] : cards); };
  const say = text.trim();
  const empty = writing ? say.length < 10 : !cards.length;

  const land = useCallback(() => {
    sound('thump');
    happen('burst', { where: 'client', kind: 'spark' });
    setFlight(null);
    setStep('read');
  }, []);
  const send = async () => {
    const from = letter.current?.querySelector('.sheet')?.getBoundingClientRect();
    const face = head.current;
    const tall = innerWidth < innerHeight;
    const at = face?.dataset.seen === 'yes' ? face.getBoundingClientRect() : { x: innerWidth * (tall ? 0.5 : 0.3), y: innerHeight * (tall ? 0.24 : 0.42) };
    if (from && !calm()) { sound('swoosh'); setFlight({ from, to: { x: at.x, y: at.y } }); setStep('fly'); } else land();
    if (!writing) return setAnswer({ reply: clientReply(mission, cards, works(play.final)) });
    const said = await api.tell({ mission: mission.id, cause: mission.cause, text: say });
    setAnswer(said.live ? { reply: said.reply, clear: said.clear } : { reply: 'Thank you for writing. I read it twice. Good night!' });
  };
  // They read at least a second, even when the answer is there at once.
  useEffect(() => {
    if (phase !== 'read') return;
    let here = true;
    const stop = later(() => void quiet().then(() => { if (here) setRead(true); }), 1500);
    return () => { here = false; stop(); };
  }, [phase]);
  const step = phase === 'read' && read && answer ? 'reply' : phase;
  const go = () => answer && move({ type: 'tell', cards: writing ? [] : cards, text: writing ? say : '', ...answer });

  return (
    <div className="scene end tell">
      <Heading className="sr">{`Tell ${client.name} what happened`}</Heading>
      <span ref={(element) => { head.current = element; return pin('client-head')(element); }} className="face-spot" aria-hidden="true">
        {step === 'read' && <motion.i className="stuck" initial={{ scale: 0.4, rotate: -30 }} animate={{ scale: 1, rotate: [-30, 8, -7, 5, -5], transition: { duration: 0.9, ease: OUT } }} />}
      </span>
      <div className="end-say">
        {step === 'write' && <Talk lines={[`My ${who.many} will ask me.`, 'What was it?', 'Write it down. Plain words, please.'].map((line) => ({ by: client.look, text: line, name }))} />}
        {step === 'read' && <Talk lines={[{ by: client.look, text: 'Wait. Let me read.', name }]} />}
        {step === 'reply' && answer && <Talk lines={answers(answer.reply).map((line) => ({ by: client.look, text: line, name }))} onEnd={() => setHeard(true)} />}
      </div>
      <AnimatePresence>
        {step === 'write' && (
          <motion.div className="end-side" key="desk" exit={{ opacity: 0, transition: { duration: 0.12 } }}>
            <motion.div ref={letter} initial={{ y: 120, rotate: 7, opacity: 0 }} animate={{ y: 0, rotate: 0, opacity: 1, transition: { duration: 0.45, ease: OUT } }}>
              <Letter tilt={1.1}>
                <p>Hi {client.name},</p>
                {writing ? <textarea rows={6} autoFocus maxLength={700} value={text} onChange={(event) => setText(event.target.value)} aria-label={`Your letter to ${client.name}`} placeholder="Last night I found out that..." /> : (
                  <ol aria-label="Your letter so far">
                    {cards.map((id) => <motion.li key={id} layoutId={`line-${id}`} layout="position" transition={{ duration: 0.42, ease: OUT }}><button type="button" onClick={() => flip(id)} aria-label={`Take out: ${mission.tell.find((card) => card.id === id)?.text}`}>{mission.tell.find((card) => card.id === id)?.text}</button></motion.li>)}
                    {cards.length < 3 && <li className="gap" aria-hidden="true">{['Pick a line. Three at most.', 'Two more fit.', 'One more fits.'][cards.length]}</li>}
                  </ol>
                )}
                <p className="from">Your night shift</p>
              </Letter>
            </motion.div>
            {!writing && (
              <ul className="lines scroll" ref={goesOn} aria-label="Lines for your letter">
                {options.filter(({ id }) => !cards.includes(id)).map(({ id, text: line }, n) => (
                  <motion.li key={id} layoutId={`line-${id}`} layout="position" initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1, transition: { delay: n * 0.045, duration: 0.26, ease: OUT } }} transition={{ duration: 0.42, ease: OUT }}>
                    <button type="button" className={`pick ${'abc'[n % 3]}`} disabled={cards.length >= 3} onClick={() => flip(id)}>{line}</button>
                  </motion.li>
                ))}
              </ul>
            )}
            <div className="end-row">
              {live && <button type="button" className="word" onClick={() => { sound('tap'); setWriting(!writing); }}>{writing ? 'Pick lines' : 'My own words'}</button>}
              <Slab tone="sun" disabled={empty} onClick={() => void send()} more={`${client.name} gets your letter`}>Fold it. Throw it.</Slab>
            </div>
          </motion.div>
        )}
        {step === 'reply' && heard && <motion.div key="wait" className="end-side low" initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1, transition: { duration: 0.26, ease: OUT } }}><Slab tone="sun" size="big" autoFocus={byKeys()} onClick={go}>Wait one month</Slab></motion.div>}
      </AnimatePresence>
      {flight && <PaperPlane {...flight} onLand={land} />}
    </div>
  );
};

/** The check that only this bug can fail. It tells if the bug itself still lives. */
const OWN_CHECK: Record<string, string> = {
  'lost-answer': 'waiting', 'repeat-message': 'card', 'closing-time': 'closing', 'nobody-checks': 'together', 'during-payment': 'together', 'phone-bookings': 'phone',
  'evening-visits': 'evening', 'moved-visits': 'moved', 'late-bookings': 'late',
  'empty-days': 'off', 'two-lists': 'cards', 'giant-order': 'wedding', it: 'seen',
};

/** The jar, drawn by hand, for computers that can not show the real one. */
const JarPicture = ({ family, cause, state }: { family: FamilyId; cause: string; state: JarState }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const pen = canvas.current?.getContext('2d');
    if (!pen) return;
    pen.clearRect(0, 0, 560, 480);
    drawJar(pen, { family, cause, state, at: [325, 446], tall: 376 });
  }, [family, cause, state]);
  return <motion.canvas key={state} ref={canvas} className="jar-picture" width={560} height={480} aria-hidden="true" initial={{ rotate: -7, y: -30 }} animate={{ rotate: [-7, 6, -4, 2, 0], y: 0, transition: { duration: 0.7 } }} />;
};

/** The bug has a voice too, and it is not on anybody's side. */
const BugSays = ({ family, name, text }: { family: FamilyId; name: string; text: string }) => <div className={`bug-says ${family}`}><Say by="bug" name={name} text={text} /></div>;

export const Row = ({ skill, start }: { skill: Skill; start: boolean }) => {
  const [open, setOpen] = useState(start);
  return (
    <li className={open ? 'open' : ''}>
      <button type="button" aria-expanded={open} onClick={() => { sound('paper'); setOpen(!open); }}>
        <b>{skill.name}</b><span className="dots" aria-hidden="true" />
        <span className="marks" role="img" aria-label={`${stars(skill)} of 3`}>{skill.notes.map(({ ok, text }) => <Mark key={text} is={ok ? 'held' : 'broke'} />)}</span>
      </button>
      {open && <p className="means">{skill.about}.</p>}
      {open && <ul>{skill.notes.map(({ ok, text }) => <li key={text}><Mark is={ok ? 'held' : 'broke'} /><span><span className="sr">{ok ? 'Yes: ' : 'Not yet: '}</span>{text}</span></li>)}</ul>}
    </li>
  );
};

const Poster = ({ picture, text, url, onShare, onBack }: { picture: Blob | null; text: string; url: string; onShare: () => void; onBack: () => void }) => {
  const [done, setDone] = useState<Shared | null>(null);
  const src = useMemo(() => (picture ? URL.createObjectURL(picture) : ''), [picture]);
  useEffect(() => () => URL.revokeObjectURL(src), [src]);
  const go = async () => {
    if (!picture) return;
    const how = await share(picture, text, url);
    setDone(how);
    if (how !== 'closed') { sound('good'); onShare(); }
  };
  return (
    <div className="scene end poster">
      <Heading className="sr">Show a friend</Heading>
      {src && <motion.div className="print" initial={{ y: -900, rotate: -14 }} animate={{ y: 0, rotate: -2.4, transition: { duration: 0.5, ease: OUT } }}>
        <img src={src} alt={`A poster to share. ${text}`} />
      </motion.div>}
      <div className="end-side low">
        <Note tilt={1.6}><p>{text}</p></Note>
        <p className="tape" role="status">{done === 'saved' ? 'Saved. The words are copied too.' : done === 'sent' ? 'Sent. Now they have to beat you.' : 'Your friend gets the same bug.'}</p>
        <Slabs label="Share">{[
          <Slab key="go" tone="sun" autoFocus={byKeys()} disabled={!picture} onClick={() => void go()}>{picture && canSend(picture) ? 'Send it' : 'Save the picture'}</Slab>,
          <Slab key="back" tone="back" size="small" onClick={onBack}>Back</Slab>,
        ]}</Slabs>
      </div>
    </div>
  );
};

interface LaterProps extends SceneProps {
  onAgain: () => void;
  onTown: () => void;
  onShare: () => void;
}

const Print = ({ children }: { children: ReactNode }) => {
  useEffect(() => {
    if (calm()) return;
    let n = 0;
    const timer = setInterval(() => { sound('tick'); if (++n > 13) clearInterval(timer); }, 105);
    return () => clearInterval(timer);
  }, []);
  return <div className="print-out">{children}</div>;
};

/** What the player did tonight, on a till receipt. No AI has an opinion in it. */
const Tonight = ({ mission, play, good }: { mission: Mission; play: SceneProps['play']; good: boolean }) => {
  const skills = readSkills(mission, play);
  const total = skills.reduce((sum, skill) => sum + stars(skill), 0);
  const missed = skills.findIndex((skill) => stars(skill) < 3);
  const right = mission.fixes.find(({ kind }) => kind === 'right')!;
  const wrong = mission.tell.filter(({ id, truth }) => play.told?.cards.includes(id) && (truth === 'false' || truth === 'jargon' || (truth === 'fix' && !good)));
  return (
    <>
      <Receipt tilt={-0.8} className="tonight">
        <Heading level="h2">Your skill report</Heading>
        <p className="shop"><span>{mission.skin.place}</span><span>{clock(play)}</span></p>
        <ol className="skills">{skills.map((skill, n) => <Row key={skill.id} skill={skill} start={n === missed} />)}</ol>
        <p className="total"><span>Total</span><b>{total} of 18</b></p>
        <p>Every line is something you did.</p>
        <p>{play.told?.text && play.told.clear !== undefined ? `Only one AI had a say: the one that read your letter as ${mission.skin.client.name}.` : 'No AI was asked to judge.'}</p>
        <i className="bars-code" aria-hidden="true" />
      </Receipt>
      <Note tilt={1.3} className="engineer"><h3>{mission.wording.expert}</h3><p>{mission.senior}</p></Note>
      {!good && <Letter tilt={-1.6} className="worked"><h3>What would have worked</h3><p>{right.plain}</p></Letter>}
      {wrong.length > 0 && <Letter tilt={0.9} className="worked"><h3>About your letter</h3>{wrong.map(({ id, text, truth, why }) => <p key={id}><b>&quot;{text}&quot;</b><br />{truth === 'fix' ? 'A good fix. Not the one you shipped.' : why}</p>)}</Letter>}
    </>
  );
};

export const Later = ({ mission, play, onAgain, onTown, onShare }: LaterProps) => {
  const { client } = mission.skin;
  const { family } = mission;
  /** Made up for one night. The next one is another story, so there is nothing to play again. */
  const once = family === 'case';
  const { good, events } = useMemo(() => oneMonthLater(mission, play), [mission, play]);
  const [step, setStep] = useState<'street' | 'open' | 'news' | 'report' | 'shelf' | 'poster'>('street');
  const [told, setTold] = useState(0);
  const [asks, setAsks] = useState(false);
  const [loud, setLoud] = useState(false);
  const [picture, setPicture] = useState<Blob | null>(null);
  const seen = useStage(({ works: draws }) => draws);
  const name = useNamed(client.name);
  const jars = savedNow().caught;
  const [ours, others] = [jars.filter((id) => !id.startsWith('case/')).length, jars.filter((id) => id.startsWith('case/') && id !== 'case/first').length];
  const bug = bugFor(mission).name;
  const taunt = play.final?.[OWN_CHECK[mission.cause]]?.ok === false ? 'You changed something. It still goes wrong.' : 'You covered me up. Now look at everyone else.';
  const opened = step !== 'street';
  const state: JarState = !opened ? 'boxed' : good ? 'caught' : 'loose';

  useShot(step === 'shelf'
    ? { place: 'studio', shot: 'shelf', bug: null, jars, power: true, street: 'calm' }
    : { place: 'town', shot: 'later', street: good ? 'party' : 'angry', power: true, machine: null, bug: { family, cause: bugOf(mission), state } });

  useEffect(() => {
    music(good ? 'party' : 'sad');
    // The people are heard when the wipe opens, the jar can wait a moment.
    const stops = [later(() => sound(good ? 'cheer' : 'boo', 1.4), 650), later(() => setAsks(true), calm() ? 200 : 1500)];
    // The picture is ready before anybody asks: phones only share right after a finger.
    void drawPoster(mission, play, ours).then(setPicture).catch(() => undefined);
    return () => stops.forEach((stop) => stop());
  }, [good, mission, play, ours]);
  useEffect(() => {
    if (step !== 'open') return;
    let here = true;
    const stops = [
      later(() => { setLoud(true); happen('shake', 0.7); sound(good ? 'pop' : 'giggle', 1.3); }, 950),
      later(() => sound(good ? 'cheer' : 'boo', 1.8), 1250),
      later(() => void quiet().then(() => { if (here) setStep('news'); }), 5600),
    ];
    return () => { here = false; stops.forEach((stop) => stop()); };
  }, [step, good]);
  useEffect(() => {
    if (step !== 'news' || told >= events.length) return;
    return later(() => { sound('paper'); setTold(told + 1); }, told ? 1100 + events[told - 1].text.length * 26 : 250);
  }, [step, told, events]);

  const open = () => { sound('jar'); setStep('open'); };
  const report = () => { setTold(events.length); setStep('report'); };
  const choice = mission.decision.choices.find(({ id }) => id === play.decision?.id);

  if (step === 'poster') return <Poster picture={picture} text={shareText(mission, play)} url={linkFor(mission)} onShare={onShare} onBack={() => setStep('report')} />;
  if (step === 'shelf') return (
    <div className="scene end shelf">
      <Heading className="shout">{once ? 'Got it.' : `${ours} of ${ALL_BUGS}`}</Heading>
      <p className="tape">{once ? `${bug} is in. ${others === 1 ? 'Your first one from a call.' : `You got ${others} from calls.`}` : ours >= ALL_BUGS ? 'All of them. The town can sleep.' : `${bug} is in. ${ALL_BUGS - ours} still run around.`}</p>
      <div className="end-side low"><Slabs label="And now">{[
        <Slab key="town" tone="sun" autoFocus={byKeys()} onClick={onTown}>Back to town</Slab>,
        <Slab key="back" tone="back" size="small" onClick={() => travel(mission.skin.place, () => setStep('report'))}>Back to the receipt</Slab>,
      ]}</Slabs></div>
    </div>
  );

  return (
    <div className={`scene end later-on ${step}`}>
      <Heading className="sr">{good ? 'One month later. It held.' : 'One month later. It came back.'}</Heading>
      <div className="end-top">{step !== 'report' && <button type="button" className="word" onClick={() => { sound('swoosh'); report(); }}>Skip</button>}<GuideWord at={{ flow: 'job', scene: 'later' }} /><Menu /></div>
      {!seen && <JarPicture family={family} cause={bugOf(mission)} state={state} />}

      {step === 'street' && (
        <>
          <Talk className="end-say" lines={[{ by: client.look, text: good ? 'Thirty days! Come on, open it!' : 'You. Thirty days. Open your jar.', name }]} />
          {asks && <motion.div className="end-side low" initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1, transition: { duration: 0.26, ease: OUT } }}><Slab tone="sun" size="big" autoFocus={byKeys()} onClick={open}>Open the jar</Slab></motion.div>}
        </>
      )}
      {step === 'open' && loud && (
        <>
          <motion.p className="shout end-shout" initial={{ scale: 1.7, opacity: 0, rotate: -9 }} animate={{ scale: 1, opacity: 1, rotate: -4, transition: { duration: 0.16, ease: IN } }}>{good ? 'Still in there!' : 'It got out!'}</motion.p>
          <div className="end-say">{good ? <Talk lines={[{ by: client.look, text: `${bug}! So that is what it looks like.`, name }]} /> : <BugSays family={family} name={bug} text={taunt} />}</div>
        </>
      )}
      {(step === 'news' || step === 'open') && (
        <div className="cuttings" aria-live="polite">
          {events.slice(0, told).map(({ good: fine, text }, n) => (
            <motion.div key={text} className="cutting" initial={{ x: -520, rotate: -16 }} animate={{ x: 0, rotate: [-1.4, 1.1, -0.7, 1.6][n % 4], transition: { duration: 0.36, ease: OUT } }}>
              <p>{text === choice?.later ? <b className="mine">Your call:</b> : <Mark is={fine ? 'held' : 'broke'} />}<span>{text}</span></p>
            </motion.div>
          ))}
        </div>
      )}
      {step === 'news' && told >= events.length && <motion.div className="end-side low" initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1, transition: { delay: 1.1, duration: 0.26, ease: OUT } }}><Slab tone="sun" size="big" autoFocus={byKeys()} onClick={report}>And how did I do?</Slab></motion.div>}
      {step === 'report' && (
        <>
          <div className="roll scroll" tabIndex={-1}>
            <Print><Tonight mission={mission} play={play} good={good} /></Print>
            <VoteLine />
          </div>
          <div className="next-up"><Slabs label="And now">{[
            !once && <Slab key="again" tone="sun" onClick={onAgain}>Again, new cause</Slab>,
            <Slab key="town" tone={once ? 'sun' : 'ink'} onClick={onTown}>Back to town</Slab>,
            once && !good && <Slab key="again" onClick={onAgain}>Try it again</Slab>,
            good && <Slab key="shelf" onClick={() => travel('The shelf', () => setStep('shelf'))}>Put it on the shelf</Slab>,
            // Last, because a double click on the button before this one lands here.
            <Slab key="friend" onClick={() => setStep('poster')}>Show a friend</Slab>,
          ]}</Slabs></div>
        </>
      )}
    </div>
  );
};
