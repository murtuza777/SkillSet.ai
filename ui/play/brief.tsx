'use client';

import { motion } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { sentAlong, type Brief as Envelope } from '@/game/crew';
import { COST } from '@/game/play';
import type { CodeFile } from '@/game/types';
import { pin } from '@/world/pins';
import { happen, stage } from '@/world/stage';

import { Dock } from '../kit/dock';
import { Heading } from '../kit/heading';
import { FileSheet, Letter } from '../kit/paper';
import { Slab } from '../kit/slab';
import { useShot } from '../kit/use-shot';
import { sound } from '../sound';
import { fly, middle } from './fly';
import { useStuck } from './hints';
import { bugIn, type SceneProps } from './kit';
import { Cost, Paper } from './papers';
import { useTalk } from './talk';
import { useQuill } from './use-quill';
import { Working } from './working';

/** One paper on our side of the table. Click, Enter or drag it: it flies into Quill. The same again pulls it out. */
const Grab = ({ kind, label, name, given, stuck, onGive, children }: { kind: 'note' | 'file'; label: string; name?: string; given: boolean; stuck?: boolean; onGive: (paper: HTMLElement) => void; children: ReactNode }) => {
  const paper = useRef<HTMLButtonElement>(null);
  const dragged = useRef(false);
  return (
    <motion.button
      ref={paper} type="button" className={`take ${kind} ${given ? 'gone' : ''}`} aria-pressed={given} aria-label={`${label}. ${stuck ? 'Quill has it.' : given ? 'Quill has it. Take it back.' : 'Give it to Quill.'}`}
      drag={!given} dragSnapToOrigin dragElastic={0.9} dragMomentum={false} whileDrag={{ scale: 1.07, rotate: 4, zIndex: 9 }}
      onDragStart={() => { dragged.current = true; sound('paper', 0.5); }}
      onDragEnd={(_, { point, offset }) => {
        // To the left, or on an upright phone up, is where Quill stands. The styles draw the same line.
        const there = innerWidth > 720 || (innerWidth >= 560 && innerHeight <= 540) ? point.x < innerWidth * 0.5 : offset.y < -60;
        if (there && paper.current) onGive(paper.current);
        setTimeout(() => { dragged.current = false; }, 60);
      }}
      onClick={() => { if (!dragged.current && paper.current) onGive(paper.current); }}
    >
      <span className="leaf">{children}</span>
      <span className="hole" aria-hidden="true">{name ? <span>Quill has<br />{name}</span> : 'Quill has it'}</span>
    </motion.button>
  );
};

const Table = ({ mission, play, move, live, send }: SceneProps & { send: (brief: Envelope) => void }) => {
  const { client, place } = mission.skin;
  const first = sentAlong(mission);
  const guess = mission.clues[0].id;
  const [clues, setClues] = useState<string[]>([]);
  const [files, setFiles] = useState<string[]>(first ? [first] : []);
  const [text, setText] = useState('');
  const [writing, setWriting] = useState(false);
  /** First what you know, then which part it is about. */
  const [step, setStep] = useState<'notes' | 'files'>('notes');
  const [peek, setPeek] = useState<CodeFile | null>(null);
  const slot = useRef<HTMLElement>(null);
  const words = useRef<HTMLTextAreaElement>(null);
  const { say, talk } = useTalk([{ by: 'quill', text: 'Hi! I know nothing. What did you find out?', stay: true }]);
  const stuck = useStuck(24, step === 'notes' && !clues.length && !text);
  useEffect(() => { if (stuck) say({ by: 'sana', name: true, text: 'What would you want to know, if you were Quill?' }); }, [stuck, say]);
  useEffect(() => { if (writing) words.current?.focus(); }, [writing]);
  useShot({ place: 'studio', shot: 'quill', power: true, scoutAway: false, bug: bugIn(mission, play, 'hidden'), moods: { scout: 'sure', quill: 'sure', ledger: 'sure' } });

  const flip = (list: string[], id: string) => (list.includes(id) ? list.filter((one) => one !== id) : [...list, id]);
  /** The paper flies first, so the hole it leaves is already there when it lands. */
  const give = (paper: HTMLElement, out: boolean, change: () => void, thanks: string) => {
    sound(out ? 'swoosh' : 'paper');
    const there = middle(slot.current);
    const show = fly(paper, there, { back: out });
    change();
    void show.then(() => {
      if (out) { happen('act', { who: 'quill', what: 'shake' }); sound('paper'); }
      else { happen('handover', 1); happen('act', { who: 'quill', what: 'nod' }); sound('pop'); }
    });
    say({ by: 'quill', text: thanks, stay: true });
  };
  const giveClue = (id: string) => (paper: HTMLElement) => {
    const out = clues.includes(id);
    const next = flip(clues, id);
    // Only how many papers there are and whose guess it is. Never which one matters.
    const thanks = out ? 'Hey! I was reading that.' : id === guess ? `${client.name} said it? Then it must be true!` : 'Mmm. Facts.';
    give(paper, out, () => setClues(next), thanks);
  };
  const giveFile = (name: string) => (paper: HTMLElement) => {
    if (name === first) { sound('knock'); return say({ by: 'quill', text: `${client.name} sent me ${name}. I keep it.`, stay: true }); }
    const out = files.includes(name);
    give(paper, out, () => setFiles(flip(files, name)), out ? 'Hey! I was reading that.' : clues.length ? `${name}. Crunchy.` : `${name}. Nice. What is wrong with it?`);
  };

  const facts = clues.length > 0 || text.trim().length > 0;
  const part = () => { sound('swoosh'); setStep('files'); say({ by: 'quill', text: facts ? 'Mmm. And which part is it about?' : 'No facts? Then I will guess. Which part?', stay: true }); };
  const put = () => { setWriting(false); if (text.trim()) { happen('handover', 1); happen('act', { who: 'quill', what: 'nod' }); sound('paper'); say({ by: 'quill', text: 'Words! My favourite.', stay: true }); } };
  const mine = mission.clues.filter(({ id }) => play.clues.includes(id));

  return (
    <div className="scene handover">
      <Heading className="sr">Quill knows nothing. Give it what it needs.</Heading>
      <i className="mouth" ref={slot} aria-hidden="true"><i ref={pin('quill-head')} /></i>
      {!writing && !peek && talk}

      {peek ? (
        <Paper wide label={peek.name} close="Put it down" onClose={() => setPeek(null)}><FileSheet title={peek.name} tilt={-0.6}><p>{peek.about}</p><pre className="scroll" tabIndex={0}>{peek.code}</pre></FileSheet></Paper>
      ) : writing ? (
        <form className="own-words" onSubmit={(event) => { event.preventDefault(); put(); }}>
          <Dock wide label="Your own words" foot={<><Slab tone="back" size="small" onClick={() => setWriting(false)}>Back</Slab><Slab tone="sun" size="small" type="submit" disabled={!text.trim()}>Give it to Quill</Slab></>}>
            <Letter tilt={0.6}>
              <label htmlFor="ask">Quill, please:</label>
              <textarea id="ask" ref={words} rows={5} maxLength={700} value={text} onChange={(event) => setText(event.target.value)} placeholder="Find out why this happens. Then fix it with the smallest change." />
            </Letter>
          </Dock>
        </form>
      ) : step === 'notes' ? (
        <Dock key="notes" wide label="What you found out" foot={<><Slab tone="back" size="small" onClick={() => move({ type: 'go', scene: 'plan' })}>Back</Slab><Slab tone={facts ? 'sun' : 'ink'} size="small" onClick={part}>Next</Slab></>}>
          <h2 className="plate">What may Quill know?</h2>
          <div className="my-notes" role="group" aria-label="What you found out">
            {mine.map(({ id, text: clue }) => (
              <Grab key={id} kind="note" label={clue} given={clues.includes(id)} onGive={giveClue(id)}><i className="kind">{id === guess || id === 'other' ? 'Somebody thinks' : 'You found out'}</i>{clue}</Grab>
            ))}
            <button type="button" className={`take note blank ${text.trim() ? 'full' : ''}`} onClick={() => { sound('paper'); setWriting(true); }}><span className="leaf"><i className="kind">{text.trim() ? 'You wrote' : 'Or'}</i>{text.trim() ? <span className="cut">{text.trim()}</span> : 'Write it yourself'}</span></button>
          </div>
        </Dock>
      ) : (
        <Dock key="files" wide label={`The files of ${place}`} foot={<><Slab tone="back" size="small" onClick={() => { setStep('notes'); say({ by: 'quill', text: 'What did you find out?', stay: true }); }}>Back</Slab><Slab tone={files.length ? 'sun' : 'ink'} size="small" onClick={() => { if (!stage().still) happen('act', { who: 'quill', what: 'salute' }); send({ text: text.trim(), clues, files }); }}>Go<Cost n={COST.quill} /></Slab></>}>
          <h2 className="plate">Which part is it about?</h2>
          <div className="files" role="group" aria-label={`The files of ${place}`}>
            {mission.files.map((file) => (
              <div key={file.name} className="one">
                <Grab kind="file" name={file.name} label={`${file.name}: ${file.about}`} given={files.includes(file.name)} stuck={file.name === first} onGive={giveFile(file.name)}><b>{file.name}</b><span className="about">{file.about}</span></Grab>
                {play.level !== 'none' && <button type="button" className="word read" aria-label={`Read ${file.name}`} onClick={() => { sound('paper'); setPeek(file); }}>Read</button>}
              </div>
            ))}
          </div>
          {!live && <p className="aside">No real AI tonight. Same rules.</p>}
        </Dock>
      )}
    </div>
  );
};

/** Quill knows only what you hand over. */
export const Brief = (props: SceneProps) => {
  const { busy, send } = useQuill(props);
  return busy ? <Working {...props} busy={busy} /> : <Table {...props} send={(brief) => void send(brief)} />;
};
