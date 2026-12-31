'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { FIRST } from '@/game/cases/first';
import { FIELDS, hasCode, workOf } from '@/game/fields';
import { buildMission, withFix } from '@/game/mission';
import type { FieldId, Level, Skin } from '@/game/types';
import { happen, hear, setMoods, setStage, stage, useStage, type Shot } from '@/world/stage';

import { GuideWord } from './guide/word';
import { Heading } from './kit/heading';
import { Menu } from './kit/menu';
import { Say } from './kit/say';
import { Slab, Slabs } from './kit/slab';
import { useShot } from './kit/use-shot';
import { travel } from './kit/wipe';
import { Levers, Phone } from './play/phone';
import { useApp } from './play/use-app';
import { music, sound } from './sound';
import { soon, talking } from './sound/speech';

export const FIRST_JAR = `${FIRST.family}/${FIRST.id}`;
/** The code that is used two times. Quill did not think of it. */
const TWICE = 's2';

/** Enter means the yellow slab, unless another button has the keyboard. */
export const useEnter = (go: (() => void) | null) => {
  const newest = useRef(go);
  useEffect(() => { newest.current = go; });
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || event.repeat || (event.target as HTMLElement).closest?.('button, a, input, textarea') || !newest.current) return;
      event.preventDefault();
      newest.current();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
};

/** Big words that land one line after the other. */
export const Shout = ({ lines, className = '', as: Tag = 'p' }: { lines: string[]; className?: string; as?: 'p' | 'h1' | 'h2' }) => (
  <Tag className={`shout slam ${className}`} style={{ '--wide': Math.max(...lines.map(({ length }) => length)) } as never}>{lines.map((line, i) => <span key={line} style={{ '--n': i } as never}>{line} </span>)}</Tag>
);

/** Who does not know what code looks like can see it here: the same thought three times. */
const LEVELS: { id: Level; label: string; what: string; like: ReactNode }[] = [
  { id: 'none', label: 'Plain words', what: 'Best for a start.', like: 'Already paid? Then stop.' },
  { id: 'some', label: 'A little', what: 'You fill a small gap.', like: <code>if (paid) <u>____</u></code> },
  { id: 'job', label: 'I write code', what: 'You change the code.', like: <code>{'if (order.paid) return order;'}</code> },
];

/** The one question about you. Asked after the first catch, and again whenever you like. */
export const LevelQuestion = ({ now, onLevel }: { now?: Level | null; onLevel: (level: Level) => void }) => (
  <section className="level" data-over>
    <Heading level="h2" className="shout">How much code do you want to see?</Heading>
    <p className="hook small">You need none. Change it any time.</p>
    <Slabs label="How much code">{LEVELS.map(({ id, label, what, like }) => <Slab key={id} aria-pressed={now ? now === id : undefined} more={<><span>{what}</span> <span className="like">{like}</span></>} onClick={() => { sound('good'); onLevel(id); }}>{label}</Slab>)}</Slabs>
  </section>
);

/** What do you want to get good at? Asked once before the first call, and again whenever you like. */
export const CareerQuestion = ({ now, onCareer }: { now?: FieldId | null; onCareer: (field: FieldId) => void }) => {
  const pick = (field: FieldId) => { sound('good'); onCareer(field); };
  const others = FIELDS.filter(({ id }) => id !== now);
  return (
    <section className="level career" data-over>
      <Heading level="h2" className="shout">What do you want to get good at?</Heading>
      <p className="hook small">You can change it any time.</p>
      <Slabs label="What do you want to get good at?">{[
        ...FIELDS.map(({ id, name, ai, you }) => <Slab key={id} aria-pressed={now ? now === id : undefined} more={<><span>{ai}</span> <span className="like">{you}</span></>} onClick={() => pick(id)}>{name}</Slab>),
        <Slab key="surprise" size="small" onClick={() => pick(others[Math.floor(Math.random() * others.length)].id)}>Surprise me</Slab>,
      ]}</Slabs>
    </section>
  );
};

/** The first thing anybody sees. It is plain page: the words do not wait for the 3D world. */
export const Title = ({ onPlay }: { onPlay: () => void }) => {
  useShot({ place: 'town', shot: 'title' });
  useEnter(onPlay);
  // The first words of the game are there before anybody presses "Play".
  useEffect(() => { soon([{ by: 'quill', text: BOAST }, { by: 'quill', text: 'Oh.' }]); }, []);
  useEffect(() => {
    // Every line that lands is felt in the street as well.
    const hits = [180, 330, 620, 770].map((ms, i) => setTimeout(() => happen('shake', 0.1 + i * 0.03), ms));
    return () => hits.forEach(clearTimeout);
  }, []);
  return (
    <main className="ui game title">
      <div className="top"><Menu /></div>
      <div className="pitch">
        <h1 className="shout slam">
          <span className="sr">SkillSet. </span>
          {['Practice', 'AI-native skills', 'in a real-world', 'simulation.'].map((line, i) => <span key={line} className={i === 1 ? 'you' : ''} style={{ '--n': i > 1 ? i + 1.6 : i } as never}>{line} </span>)}
        </h1>
        <p className="what"><span className="hook">Run a studio with AI agents. Solve realistic problems. Make the call.</span><span className="hook small">Free. No password, no code. From 13.</span></p>
        <div className="start">
          <Slab tone="sun" onClick={onPlay}>Play</Slab>
          <GuideWord>Watch how to play</GuideWord>
        </div>
      </div>
    </main>
  );
};

/** The whole simulation in three pictures. */
const PICTURES = [
  { photo: 'how-call', name: 'A client calls.', text: 'An app, an ad or a plan went wrong.' },
  { photo: 'how-work', name: 'You brief the AI.', text: 'It is fast. It knows what you tell it.' },
  { photo: 'how-check', name: 'You check and decide.', text: 'A month later you see what came of it.' },
];
const HowItWorks = ({ onGo }: { onGo: () => void }) => {
  useEffect(() => {
    const hits = PICTURES.map((_, i) => setTimeout(() => sound(i === 2 ? 'slam' : 'paper'), 150 + i * 260));
    return () => hits.forEach(clearTimeout);
  }, []);
  return (
    <section className="how-it" data-over>
      <Heading className="shout">How it works</Heading>
      <ol>{PICTURES.map(({ photo, name, text }, i) => (
        <li key={photo} style={{ '--n': i } as never}>
          <img src={`/world/${photo}.webp`} alt="" width={560} height={420} />
          <p><b>{name}</b>{text}</p>
        </li>
      ))}</ol>
      <Slab tone="sun" size="big" onClick={onGo}>Let&apos;s go</Slab>
    </section>
  );
};

type Beat = 'how' | 'boast' | 'try' | 'alarm' | 'caught' | 'career' | 'level' | 'ring';
const BOAST = 'Fixed! Nobody gets money back now.';
/** What to do now. */
const TODO = { buy: ['Is it? Try it.', 'Buy one.'], rain: ['Now pull the lever.'], again: ['Buy again.'] };

/**
 * The first minute: how it works, the AI says "fixed", you pull a lever, it lied, you catch the bug. Then what you want
 * to get good at, and somebody from there calls. A friend's link brings its own caller, and nobody asks for a career.
 * Only who gets a job with code in it has to say how much of it they want to see.
 * `onLook` is for people who want to see what else there is.
 */
export const ColdOpen = ({ invited, callerFor, onCareer, onLevel, onDrive, onLook }: {
  invited?: Skin; callerFor: (field: FieldId) => Skin; onCareer: (field: FieldId) => void;
  onLevel: (level: Level, caught: boolean) => void; onDrive: (caller: Skin) => void; onLook: () => void;
}) => {
  const [beat, setBeat] = useState<Beat>('how');
  const [got, setGot] = useState(false);
  const [picked, setCaller] = useState<Skin | null>(null);
  // A friend's link is looked up first, so it can arrive in the middle of the opening.
  const caller = invited ?? picked;
  const works = useStage((state) => state.works);
  const [mission, files] = useMemo(() => {
    const first = buildMission(FIRST, 'it');
    return [first, withFix(first.files, first.fixes.find(({ kind }) => kind === 'tempting')!.files)] as const;
  }, []);
  const broke = useCallback(() => {
    setBeat((now) => (now === 'boast' || now === 'try' ? 'alarm' : now));
  }, []);
  const app = useApp(mission, files, 'after', broke);

  // Nothing may stand in the way of the first minute: an app that stops starts again by itself.
  const { crash, again } = app;
  useEffect(() => { if (crash) { const timer = setTimeout(again, 400); return () => clearTimeout(timer); } }, [crash, again]);

  const asks = beat === 'career' || beat === 'level';
  const shot: Shot = beat === 'how' || beat === 'ring' || (asks && !got) ? 'room' : beat === 'caught' || asks ? 'jar' : 'machine';
  useShot({ place: 'studio', shot, stop: 'rosa', power: true });

  const answer = (level: Level) => { onLevel(level, got); setBeat('ring'); };
  const askLevel = (next: Skin) => { if (hasCode(next)) setBeat('level'); else answer('none'); };
  /** After the first catch, and for who skips it. */
  const onward = useRef(() => {});
  useEffect(() => { onward.current = () => { if (invited) askLevel(invited); else setBeat('career'); }; });

  useEffect(() => { if (caller) soon([{ by: caller.client.look, text: caller.hello }]); }, [caller]);
  useEffect(() => {
    music('studio');
    setMoods({ quill: 'happy', scout: 'sure', ledger: 'sure' });
    return () => setStage({ bug: null, machine: null });
  }, []);

  useEffect(() => {
    if (beat === 'boast') {
      // Quill is very proud, for about two seconds.
      const hits = [setTimeout(() => { sound('slam'); happen('shake', 0.35); happen('act', { who: 'quill', what: 'cheer' }); }, 330), setTimeout(() => setBeat((now) => (now === 'boast' ? 'try' : now)), 1900)];
      return () => hits.forEach(clearTimeout);
    }
    if (beat === 'alarm') {
      music('tense');
      setMoods({ quill: 'doubt', scout: 'doubt' });
      setStage({ bug: { family: FIRST.family, cause: null, state: 'out' } });
      happen('act', { who: 'quill', what: 'hide' });
      const giggle = setTimeout(() => sound('giggle'), 700);
      return () => clearTimeout(giggle);
    }
    if (beat === 'caught') {
      music('studio');
      sound('jar');
      setMoods({ quill: 'sad', scout: 'happy', ledger: 'happy' });
      const { machine } = stage();
      setStage({ bug: { family: FIRST.family, cause: FIRST.id, state: 'caught' }, jars: [FIRST_JAR], machine: machine && { ...machine, broken: false } });
      happen('burst', { where: 'bug', kind: 'star' });
      happen('shake', 0.5);
      const ask = setTimeout(() => onward.current(), 1900);
      return () => clearTimeout(ask);
    }
    // The answer on the table is old now, and it would shine through the question.
    if (beat === 'career' || beat === 'level') happen('reset', null);
    if (beat === 'ring') {
      // The yellow phone on the little table jumps with every ring.
      const ring = () => { sound('ring'); happen('burst', { where: 'client', kind: 'spark' }); };
      ring();
      // It does not ring into what they say.
      const again = setInterval(() => { if (!talking()) ring(); }, 2600);
      return () => clearInterval(again);
    }
  }, [beat, invited]);

  const grab = useCallback(() => { setGot(true); setBeat((now) => (now === 'alarm' ? 'caught' : now)); }, []);
  useEffect(() => hear('touch', ({ kind }) => { if (kind === 'bug' && beat === 'alarm') grab(); }), [grab, beat]);

  // What to do now. The machine needs a moment, and only then there is something new to do.
  const tried = app.used.includes('go') && !app.screen?.buttons.some(({ off }) => off);
  const step = app.used.includes(TWICE) ? 'again' : tried ? 'rain' : 'buy';

  // Whoever presses very fast would wash the mistake away before the alarm.
  const wrong = Boolean(app.screen?.broken);
  const screen = app.screen && { ...app.screen, knobs: app.screen.knobs?.map((knob) => ({ ...knob, fixed: true })), buttons: app.screen.buttons.map((button) => ({ ...button, off: button.off || wrong })) };

  const choose = (field: FieldId) => {
    onCareer(field);
    const next = callerFor(field);
    setCaller(next);
    askLevel(invited ?? next);
  };
  const skip = () => { sound('back'); onward.current(); };
  const go = () => setBeat('boast');
  const drive = () => { if (!caller) return; sound('horn'); onDrive(caller); };
  useEnter({ how: go, alarm: grab, ring: drive }[beat as string] ?? null);

  const playing = beat === 'boast' || beat === 'try' || beat === 'alarm';
  const work = caller && FIELDS.find(({ id }) => id === workOf(caller));
  return (
    <main className={`ui game cold is-${beat}`}>
      <div className="top">{(beat === 'how' || beat === 'boast' || beat === 'try') && <button type="button" className="word" onClick={skip}>Skip</button>}<GuideWord /><Menu /></div>
      {beat !== 'how' && <Heading className="sr">The studio at night</Heading>}
      {beat === 'how' && <HowItWorks onGo={go} />}

      {playing && (
        <div className="claim" data-over>
          {beat === 'try' && <p className="hook case">The code RAIN takes $4 off an umbrella, once. People used it again and again. Your AI says it is fixed.</p>}
          {beat !== 'try' && <p className="shout fixed"><b>FIXED!</b>{beat === 'alarm' && <em>NOT</em>}</p>}
          {beat === 'boast' && <Say key="boast" by="quill" name text={BOAST} />}
          {beat === 'try' && <Shout key={step} className="todo" lines={TODO[step]} />}
          {beat === 'alarm' && <Say key="oh" by="quill" name text="Oh." />}
          {beat === 'alarm' && <p className="hook case">Two codes, two times $4 off. It should be only once.</p>}
          <p className="sr" aria-live="polite">{beat === 'try' ? TODO[step].join(' ') : beat === 'alarm' ? 'It is not fixed. A bug climbs out. Catch it!' : ''}</p>
        </div>
      )}
      {playing && (
        <div className="rig" data-over>
          <Phone mission={mission} app={{ ...app, screen }} />
          {step !== 'buy' && <Levers mission={mission} app={app} only={[TWICE]} />}
        </div>
      )}
      <AnimatePresence>
        {beat === 'alarm' && (
          <motion.div className="grab" data-over key="grab" initial={{ scale: 2.2, opacity: 0, rotate: -14 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ delay: 0.75, duration: 0.26, ease: [0.16, 1, 0.3, 1] }} exit={{ scale: 1.5, opacity: 0, transition: { duration: 0.12 } }}>
            <Slab tone="sun" size="big" onClick={grab}>Catch it!</Slab>
          </motion.div>
        )}
      </AnimatePresence>

      {got && (beat === 'caught' || asks) && <div className="won" data-over><Shout as="h2" lines={['You caught it.', "The AI didn't."]} /><p className="hook so">You just used a skill: Check. The AI says it is done. You prove it.</p><p className="sr" aria-live="polite">You caught it. The AI did not.</p></div>}
      {beat === 'career' && <CareerQuestion onCareer={choose} />}
      {beat === 'level' && <LevelQuestion onLevel={answer} />}

      {beat === 'ring' && caller && work && (
        <div className="call-in">
          {!works && <div className="phone ringing" aria-hidden="true"><div className="glass"><b>{caller.client.name}</b></div></div>}
          <Say by={caller.client.look} name={`${caller.client.name} is calling`} text={caller.hello} />
          <div className="go-on">
            <Slab tone="sun" size="big" onClick={drive} more={`${work.name}, ${work.minutes} minutes. A good first job.`}>{`Drive to ${caller.client.name}`}</Slab>
            <Slab size="small" onClick={onLook}>Show me other jobs</Slab>
          </div>
        </div>
      )}
    </main>
  );
};

/** From the title into the studio, behind the wipe. */
export const enterStudio = (then: () => void) => { sound('slam'); travel('The studio', then); };
