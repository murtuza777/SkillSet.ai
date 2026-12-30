'use client';

import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';

import { checkMission } from '@/game/box';
import { cutGap, withFix } from '@/game/mission';
import { lastRound } from '@/game/play';
import { shuffle } from '@/game/text';
import { cap } from '@/game/words';
import { happen, setStage, stage, useStage } from '@/world/stage';

import { bugAt } from '../bugs';
import { Heading } from '../kit/heading';
import { FileSheet, Receipt } from '../kit/paper';
import { Say } from '../kit/say';
import { Slab, Slabs } from '../kit/slab';
import { useShot } from '../kit/use-shot';
import { music, sound } from '../sound';
import { useStuck } from './hints';
import { bugIn, bugOf, type SceneProps } from './kit';

interface Puzzle extends SceneProps {
  done: (ok: boolean, tries: number) => void;
}
const LAMPS = 5;
const lamps = (lit: number) => { const { machine } = stage(); if (machine) setStage({ machine: { ...machine, lit } }); };

/**
 * For people who read no code: tell the story of the bug, one step at a time. Every right step lights a lamp.
 * A wrong one costs the last lamp and counts as a try, so "on the first try" means without one mistake.
 */
const Steps = ({ mission, play, done }: Puzzle) => {
  const { steps, breaksAt } = mission;
  const [lit, setLit] = useState(0);
  const [misses, setMisses] = useState(0);
  const [wrong, setWrong] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [ending, setEnding] = useState(false);
  const all = lit >= steps.length;
  const stuck = useStuck(30, !all);

  // The right one and two that come later. The order never tells which is which.
  const choices = useMemo(() => {
    const left = steps.map((_, i) => i).slice(lit);
    const others = shuffle(left.slice(1), play.seed + lit * 13 + misses * 7).slice(0, 2);
    return shuffle([left[0], ...others], play.seed + lit * 5 + misses * 3 + 1);
  }, [steps, lit, misses, play.seed]);

  useEffect(() => { lamps(Math.round((lit / steps.length) * LAMPS)); }, [lit, steps.length]);
  const miss = (index: number, text: string, back: number) => {
    sound('giggle');
    sound('bad');
    happen('shake', 0.3);
    setWrong(index);
    setNote(text);
    setTimeout(() => { setWrong(null); setMisses((n) => n + 1); setLit(back); if (back < lit) sound('dark', 0.5); }, 520);
  };
  const pick = (index: number) => {
    if (wrong !== null) return;
    if (index !== lit) return miss(index, lit ? 'Not yet. One lamp went out.' : 'Not first. Listen: it giggles.', Math.max(0, lit - 1));
    setNote('');
    sound('light', lit);
    // The last step has nothing to choose from, so it follows by itself.
    if (lit === steps.length - 2) { setLit(lit + 1); setTimeout(() => { sound('light', lit + 1); setLit(lit + 2); }, 420); } else setLit(lit + 1);
  };
  const point = (index: number) => {
    if (wrong !== null || ending) return;
    if (index !== breaksAt) return miss(index, 'That step is fine by itself. Which one would you change?', lit);
    setEnding(true);
    sound('strike');
    happen('burst', { where: 'machine', kind: 'spark' });
    setTimeout(() => done(true, misses + 1), 700);
  };

  return (
    <>
      <Heading level="h2" className="plate big">{all ? 'Tap the step that breaks.' : lit ? 'What happens next?' : 'What happens first?'}</Heading>
      <p className="lamps" role="img" aria-label={`${lit} of ${steps.length} lamps are on`}>{steps.map((_, i) => <i key={i} className={i < lit ? 'on' : ''} />)}</p>
      <ol className={`story ${all ? 'whole' : ''}`}>
        {steps.slice(0, lit).map((text, i) => <li key={i}>{all ? (
          <button type="button" className={`plank ${wrong === i ? 'no' : ''} ${ending && i === breaksAt ? 'hit' : ''}`} onClick={() => point(i)}><b>{i + 1}</b><span>{text}</span></button>
        ) : <p className="plank"><b>{i + 1}</b><span>{text}</span></p>}</li>)}
      </ol>
      {!all && <Slabs key={`${lit}-${misses}`} label="Pick one">{choices.map((index) => <Slab key={index} size="long" className={wrong === index ? 'no' : ''} onClick={() => pick(index)}>{steps[index]}</Slab>)}</Slabs>}
      <div className="pair">
        {note || stuck ? <p className="plate note-line" role="status">{note || mission.sana.dark}</p> : null}
        {misses >= 2 && !ending && <Slab size="small" tone="back" onClick={() => done(false, misses + 1)}>Show me</Slab>}
      </div>
    </>
  );
};

/** For people who read some code: one gap. For people who do it for a living: the whole file. */
const Code = ({ mission, play, done }: Puzzle) => {
  const job = play.level === 'job';
  const right = mission.fixes.find(({ kind }) => kind === 'right')!;
  const names = job ? mission.files.map(({ name }) => name) : [mission.gap.file];
  const [name, setName] = useState(job ? mission.needs.file : mission.gap.file);
  const [mine, setMine] = useState<Record<string, string>>(() => Object.fromEntries(mission.files.map((file) => [file.name, file.code])));
  const [gap, setGap] = useState('');
  const [tries, setTries] = useState(0);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [above, below] = cutGap(mission);

  const check = async () => {
    const files = job ? withFix(mission.files, mine) : withFix(mission.files, { ...right.files, [mission.gap.file]: `${above}${gap}${below}` });
    setBusy(true);
    sound('whirr');
    const results = await checkMission(mission, files);
    setBusy(false);
    const now = tries + 1;
    setTries(now);
    const bad = mission.checks.filter(({ id }) => !results[id]?.ok);
    const held = mission.checks.length - bad.length;
    lamps(Math.floor((held / mission.checks.length) * LAMPS));
    if (!bad.length) { sound('light', 4); return done(true, now); }
    sound('giggle');
    sound('bad');
    setNote(`${held} held, ${bad.length} broke. Not yet: ${bad[0].label}.${results[bad[0].id]?.why ? ` (${results[bad[0].id].why})` : ''}${now > 1 && !job ? ` ${mission.gap.hint}` : ''}`);
  };

  return (
    <>
      <Heading level="h2" className="plate big">{job ? 'Fix it by hand.' : 'One piece is missing.'}</Heading>
      {job && <div className="names" role="group" aria-label="Files">{names.map((one) => <button type="button" key={one} className="word" aria-pressed={one === name} onClick={() => { sound('paper', 0.5); setName(one); }}>{one}</button>)}</div>}
      <FileSheet tilt={-0.5} title={job ? undefined : mission.gap.file} className="torchlit">
        {job ? (
          <textarea className="scroll" spellCheck={false} autoCapitalize="off" autoCorrect="off" value={mine[name]} aria-label={name} onChange={(event) => setMine({ ...mine, [name]: event.target.value })} />
        ) : (
          <pre className="scroll">{above}<input value={gap} onChange={(event) => setGap(event.target.value)} size={Math.max(16, gap.length + 2)} aria-label="The missing piece" spellCheck={false} autoCapitalize="off" autoCorrect="off" placeholder="your code" onKeyDown={(event) => { if (event.key === 'Enter' && gap.trim() && !busy) void check(); }} />{below}</pre>
        )}
      </FileSheet>
      <p className="plate note-line" role="status">{note || (job ? 'These are the original files. Make every check hold.' : `Quill's last line is gone. ${mission.gap.hint}`)}</p>
      <div className="pair"><Slab tone="sun" disabled={busy || (!job && !gap.trim())} onClick={() => void check()}>{busy ? 'Trying it' : 'Try it'}</Slab>{tries >= 2 && <Slab tone="back" size="small" onClick={() => done(false, tries)}>Show me</Slab>}</div>
    </>
  );
};

/** The torch: paper is brightest where the pointer or the keyboard is, and never darker than you can read. */
const useTorch = () => {
  const here = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = here.current;
    if (!element) return;
    const shine = (x: number, y: number) => element.querySelectorAll<HTMLElement>('.sheet, .plank, .slab .face').forEach((paper) => {
      const box = paper.getBoundingClientRect();
      paper.style.setProperty('--x', `${Math.round(x - box.left)}px`);
      paper.style.setProperty('--y', `${Math.round(y - box.top)}px`);
    });
    const move = ({ clientX, clientY }: PointerEvent) => shine(clientX, clientY);
    const focus = ({ target }: FocusEvent) => { const box = (target as HTMLElement).getBoundingClientRect(); shine(box.left + Math.min(box.width / 2, 220), box.top + Math.min(box.height / 2, 120)); };
    window.addEventListener('pointermove', move, { passive: true });
    element.addEventListener('focusin', focus);
    return () => { window.removeEventListener('pointermove', move); element.removeEventListener('focusin', focus); };
  }, []);
  return here;
};

const Night = (props: SceneProps) => {
  const { mission, play, move } = props;
  const { client } = mission.skin;
  const torch = useTorch();
  useShot({ place: 'studio', shot: 'dark', power: false, scoutAway: false, bug: bugIn(mission, play, 'hidden'), moods: { scout: 'asleep', quill: 'asleep', ledger: 'asleep' } });
  useEffect(() => {
    sound('dark', 2);
    music('dark');
    setStage({ machine: { family: mission.family, levers: {}, broken: false, lit: 0, runs: 'after' } });
  }, [mission]);
  const finish = useCallback((ok: boolean, tries: number) => { sound('light', 5); move({ type: 'dark', ok, tries }); }, [move]);
  return (
    <div className={`scene night at-${play.level}`} ref={torch}>
      <i className="blackout" aria-hidden="true" />
      <div className="call" data-over>
        <p className="shout">Dark. No AI.</p>
        <Say by={client.look} name={client.name} text="So what broke?" />
      </div>
      <section className="puzzle" data-over>{play.level === 'none' ? <Steps {...props} done={finish} /> : <Code {...props} done={finish} />}</section>
    </div>
  );
};

/** Waits for the show with the jar. Any key or click goes on. */
export const show = (ms: number) => new Promise<void>((go) => {
  const names = ['keydown', 'pointerdown'] as const;
  const end = () => { clearTimeout(timer); names.forEach((name) => window.removeEventListener(name, end)); go(); };
  const timer = setTimeout(end, ms);
  // Not the same press that started it.
  setTimeout(() => names.forEach((name) => window.addEventListener(name, end)), 400);
});

/** The bug goes into its jar, and nobody may look for a month. */
export const Jar = () => {
  const drawn = useStage(({ works, ready }) => works && ready);
  return (
    <div className="scene shipping">
      <p className="sr" role="status">A jar drops over the bug. It is wrapped and tied. The tag says: open in one month.</p>
      {!drawn && <p className="tag paper note" aria-hidden="true"><span className="sheet">Open in one month</span></p>}
    </div>
  );
};

/** The lights are back. This is who it was, this is what we built. Do they fit? Nothing here says so. */
const Light = ({ mission, play, move }: SceneProps) => {
  const [shipping, setShipping] = useState(false);
  const { build } = lastRound(play)!;
  // The bug of a made-up problem has its own name, but the player learns what kind of mistake it was.
  const { trap } = mission.skin.case ?? {}, real = trap ? mission.tell.find(({ truth }) => truth === 'true') : null;
  const bug = { ...bugAt(`${mission.family}/${bugOf(mission)}`), ...(trap && { joke: `${cap(trap)}.` }), ...(real && { line: real.text }) };
  // In the biggest companies the jar has to wait until everybody has the new version.
  const jar = mission.size !== 'big';
  useShot({ place: 'studio', shot: shipping && jar ? 'jar' : 'machine', power: true, scoutAway: false, bug: bugIn(mission, play, shipping && jar ? 'boxed' : 'shown'), moods: { scout: 'sure', quill: 'sure', ledger: 'sure' } });
  useEffect(() => {
    lamps(LAMPS);
    music('studio');
    const slam = setTimeout(() => { sound('slam', 2); happen('shake', 0.4); }, 1150);
    return () => clearTimeout(slam);
  }, []);
  const ship = async () => {
    setShipping(true);
    sound(jar ? 'jar' : 'swoosh');
    const [results] = await Promise.all([checkMission(mission, withFix(mission.files, build.files)), jar && show(3200)]);
    move({ type: 'shipped', results });
  };

  if (shipping && jar) return <Jar />;
  return (
    <div className="scene light">
      <i className="flash" aria-hidden="true" />
      <Heading className="sr">{play.dark?.ok ? 'You did that alone.' : 'Now you have seen it.'} It was {bug.name}. {bug.line}</Heading>
      <p className={`who-is ${mission.family}`} aria-hidden="true"><b className="shout">{bug.name.split(' ').map((word, w, all) => <Fragment key={w}><span className="whole">{[...word].map((letter, i) => <i key={i} style={{ '--n': all.slice(0, w).join(' ').length + i } as CSSProperties}>{letter}</i>)}</span>{' '}</Fragment>)}</b>{bug.joke && <span>{bug.joke}</span>}</p>
      <div className="compare">
        <Receipt title="Broke here." tilt={-1.6} className="broke-here"><p>{mission.steps[mission.breaksAt]}.</p></Receipt>
        <FileSheet title="Fixed here." tilt={1.2} className="fixed-here"><p>{build.plain}</p></FileSheet>
      </div>
      <p className="shout question">Same place?</p>
      <div className="verdict">
        <Slab tone="back" onClick={() => move({ type: 'go', scene: 'desk' })}>Back to the machine</Slab>
        <Slab tone="sun" disabled={shipping} onClick={() => void ship()}>Ship it</Slab>
      </div>
    </div>
  );
};

/** The power is out. Now it shows what you understood yourself. */
export const Dark = (props: SceneProps) => (props.play.dark ? <Light {...props} /> : <Night {...props} />);
