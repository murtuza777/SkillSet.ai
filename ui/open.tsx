'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { fieldOf } from '@/game/fields';
import { buildMission, withFix } from '@/game/mission';
import { SKINS } from '@/game/skins';
import type { Level, Skin } from '@/game/types';
import { happen, hear, setMoods, setStage, stage, useStage, type Shot } from '@/world/stage';

import { HelpWord } from './guide/help';
import { Mark } from './guide/ring';
import { Heading } from './kit/heading';
import { SoundWord } from './kit/hud';
import { Say } from './kit/say';
import { Slab, Slabs } from './kit/slab';
import { useShot } from './kit/use-shot';
import { travel } from './kit/wipe';
import { Levers, Phone } from './play/phone';
import { useApp } from './play/use-app';
import { music, sound } from './sound';
import { soon, talking } from './sound/speech';

const ROSA = SKINS[0];
const FIRST_CAUSE = 'lost-answer';
export const FIRST_JAR = `${ROSA.family}/${FIRST_CAUSE}`;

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
  <Tag className={`shout slam ${className}`}>{lines.map((line, i) => <span key={line} style={{ '--n': i } as never}>{line} </span>)}</Tag>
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

/** The first thing anybody sees. It is plain page: the words do not wait for the 3D world. */
export const Title = ({ onPlay }: { onPlay: () => void }) => {
  useShot({ place: 'town', shot: 'title' });
  useEnter(onPlay);
  // The first words of the game are there before anybody presses "Play".
  useEffect(() => { soon([{ by: 'quill', text: 'Nobody pays twice now.' }, { by: 'quill', text: 'Oh.' }]); }, []);
  useEffect(() => {
    // Every line that lands is felt in the street as well.
    const hits = [180, 330, 620, 770].map((ms, i) => setTimeout(() => happen('shake', 0.1 + i * 0.03), ms));
    return () => hits.forEach(clearTimeout);
  }, []);
  return (
    <main className="ui game title">
      <div className="top"><SoundWord /></div>
      <div className="pitch">
        <h1 className="shout slam">
          <span className="sr">SkillSet. </span>
          {['The AI does', 'the work.', 'You make', 'the calls.'].map((line, i) => <span key={line} className={i > 1 ? 'you' : ''} style={{ '--n': i > 1 ? i + 1.6 : i } as never}>{line} </span>)}
        </h1>
        <p className="what"><span className="hook">A free game: find the mistakes of the AI.</span><span className="hook small">For everyone from 13. You need no code.</span></p>
        <div className="start">
          <Slab tone="sun" onClick={onPlay}>Play</Slab>
          <a className="quiet" href="/about">How it works</a>
        </div>
      </div>
    </main>
  );
};

type Beat = 'boast' | 'try' | 'alarm' | 'caught' | 'level' | 'ring';
const SHOTS: Record<Beat, Shot> = { boast: 'machine', try: 'machine', alarm: 'machine', caught: 'jar', level: 'jar', ring: 'room' };

/** The first forty seconds: the AI says "fixed", you pull a lever, it lied, you catch the bug. `onLook` is for people who want to see what else there is. */
export const ColdOpen = ({ caller, onLevel, onDrive, onLook }: { caller: Skin; onLevel: (level: Level, caught: boolean) => void; onDrive: () => void; onLook: () => void }) => {
  const [beat, setBeat] = useState<Beat>('boast');
  const [got, setGot] = useState(false);
  const works = useStage((state) => state.works);
  const [mission, files] = useMemo(() => {
    const first = buildMission(ROSA, FIRST_CAUSE);
    return [first, withFix(first.files, first.fixes.find(({ kind }) => kind === 'tempting')!.files)] as const;
  }, []);
  const broke = useCallback(() => {
    setBeat((now) => (now === 'boast' || now === 'try' ? 'alarm' : now));
  }, []);
  const app = useApp(mission, files, 'after', broke);
  const wifiOff = Boolean(app.on.waiting);
  const paid = app.screen?.lines.some(({ text }) => text.startsWith('Taken')) ?? false;

  useShot({ place: 'studio', shot: beat === 'level' && !got ? 'room' : SHOTS[beat], stop: 'rosa', power: true });

  useEffect(() => { soon([{ by: 'quill', text: 'Oh.' }, { by: caller.client.look, text: 'It happened again! Can you come?' }]); }, [caller]);
  // Quill is very proud, for about two seconds.
  useEffect(() => {
    music('studio');
    setMoods({ quill: 'happy', scout: 'sure', ledger: 'sure' });
    const hits = [setTimeout(() => { sound('slam'); happen('shake', 0.35); happen('act', { who: 'quill', what: 'cheer' }); }, 760), setTimeout(() => setBeat((now) => (now === 'boast' ? 'try' : now)), 2300)];
    return () => { hits.forEach(clearTimeout); setStage({ bug: null, machine: null }); };
  }, []);

  useEffect(() => {
    if (beat === 'alarm') {
      music('tense');
      setMoods({ quill: 'doubt', scout: 'doubt' });
      setStage({ bug: { family: ROSA.family, cause: null, state: 'out' } });
      happen('act', { who: 'quill', what: 'hide' });
      const giggle = setTimeout(() => sound('giggle'), 700);
      return () => clearTimeout(giggle);
    }
    if (beat === 'caught') {
      music('studio');
      sound('jar');
      setMoods({ quill: 'sad', scout: 'happy', ledger: 'happy' });
      const { machine } = stage();
      setStage({ bug: { family: ROSA.family, cause: FIRST_CAUSE, state: 'caught' }, jars: [FIRST_JAR], machine: machine && { ...machine, broken: false } });
      happen('burst', { where: 'bug', kind: 'star' });
      happen('shake', 0.5);
      const ask = setTimeout(() => setBeat('level'), 1900);
      return () => clearTimeout(ask);
    }
    if (beat === 'ring') {
      // The yellow phone on the little table jumps with every ring.
      const ring = () => { sound('ring'); happen('burst', { where: 'client', kind: 'spark' }); };
      ring();
      // It does not ring into what they say.
      const again = setInterval(() => { if (!talking()) ring(); }, 2600);
      return () => clearInterval(again);
    }
  }, [beat]);

  const grab = useCallback(() => { setGot(true); setBeat((now) => (now === 'alarm' ? 'caught' : now)); }, []);
  useEffect(() => hear('touch', ({ kind }) => { if (kind === 'bug' && beat === 'alarm') grab(); }), [grab, beat]);

  // What to do now. When nobody does it, the right thing starts to shake.
  const step = !paid && !app.used.includes('now') ? 'order' : !wifiOff ? 'wifi' : 'again';
  const [stuck, setStuck] = useState('');
  useEffect(() => {
    if (beat !== 'try') return;
    const nudge = setTimeout(() => setStuck(step), 2500);
    return () => clearTimeout(nudge);
  }, [beat, step]);
  const nudged = beat === 'try' && stuck === step ? step : '';

  const drive = () => { sound('horn'); onDrive(); };
  useEnter(beat === 'alarm' ? grab : beat === 'ring' ? drive : null);

  const playing = beat === 'boast' || beat === 'try' || beat === 'alarm';
  const help = beat === 'boast' ? 'try' : beat;
  return (
    <main className={`ui game cold is-${beat}`}>
      <div className="top"><HelpWord flow="open" scene={help} /><SoundWord />{playing && beat !== 'alarm' && <button type="button" className="word" onClick={() => { sound('back'); setBeat('level'); }}>Skip</button>}</div>
      <Heading className="sr">The studio at night</Heading>

      {playing && (
        <div className="claim" data-over>
          {beat !== 'alarm' && <p className="hook case">In this app people paid twice. Quill, your AI, says:</p>}
          <p className="shout fixed"><b>FIXED!</b>{beat === 'alarm' && <em>NOT</em>}</p>
          {beat === 'boast' && <Say key="boast" by="quill" name text="Nobody pays twice now." />}
          {beat === 'try' && <Shout key={step} className="todo" lines={{ order: ['Is it? Try it.', 'Order one.'], wifi: ['Now cut the wifi.'], again: ['Order again.'] }[step]} />}
          {beat === 'alarm' && <Say key="oh" by="quill" name text="Oh." />}
          <p className="sr" aria-live="polite">{beat === 'try' ? { order: 'Is it? Try it. Order one.', wifi: 'Now cut the wifi.', again: 'Order again.' }[step] : beat === 'alarm' ? 'It is not fixed. A bug climbs out. Catch it!' : ''}</p>
        </div>
      )}
      {playing && (
        <div className={`rig ${nudged ? 'nudge' : ''}`} data-over>
          <Phone mission={mission} app={{ ...app, screen: app.screen && { ...app.screen, buttons: app.screen.buttons.filter(({ id }) => id === 'now') } }} hint={nudged === 'wifi' ? null : nudged && 'now'} />
          <Levers mission={mission} app={app} only={['waiting']} restart={false} hint={nudged === 'wifi' ? 'waiting' : null} />
        </div>
      )}
      <AnimatePresence>
        {beat === 'alarm' && (
          <motion.div className="grab" data-over key="grab" initial={{ scale: 2.2, opacity: 0, rotate: -14 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ delay: 0.75, duration: 0.26, ease: [0.16, 1, 0.3, 1] }} exit={{ scale: 1.5, opacity: 0, transition: { duration: 0.12 } }}>
            <Slab tone="sun" size="big" onClick={grab}>Catch it!</Slab>
          </motion.div>
        )}
      </AnimatePresence>

      {beat === 'try' && <Mark at={step === 'wifi' ? '.rig .lever' : '.rig .keys button'} loud={Boolean(nudged)} />}

      {got && (beat === 'caught' || beat === 'level') && <div className="won" data-over><Shout as="h2" lines={['You caught it.', "The AI didn't."]} /><p className="hook so">That is the game. The AI says it is done. You check.</p><p className="sr" aria-live="polite">You caught it. The AI did not.</p></div>}
      {beat === 'level' && <LevelQuestion onLevel={(level) => { onLevel(level, got); setBeat('ring'); }} />}

      {beat === 'ring' && (
        <div className="call-in">
          {!works && <div className="phone ringing" aria-hidden="true"><div className="glass"><b>{caller.client.name}</b></div></div>}
          <Say by={caller.client.look} name={caller.client.name} text="It happened again! Can you come?" />
          <div className="go-on">
            <Slab tone="sun" size="big" onClick={drive} more={`${fieldOf(caller.id).name}, ${fieldOf(caller.id).minutes} minutes.${caller === ROSA ? ' A good first job.' : ''}`}>{`Drive to ${caller.client.name}`}</Slab>
            <Slab size="small" onClick={onLook}>Show me other jobs</Slab>
          </div>
        </div>
      )}
    </main>
  );
};

/** From the title into the studio, behind the wipe. */
export const enterStudio = (then: () => void) => { sound('slam'); travel('The studio', then); };
