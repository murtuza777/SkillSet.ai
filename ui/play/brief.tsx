'use client';

import { motion } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import type { Brief as Envelope } from '@/game/crew';
import { COST } from '@/game/play';
import type { CodeFile } from '@/game/types';
import { pin } from '@/world/pins';
import { happen, stage } from '@/world/stage';

import { Heading } from '../kit/heading';
import { FileSheet, Letter } from '../kit/paper';
import { Slab } from '../kit/slab';
import { useShot } from '../kit/use-shot';
import { sound } from '../sound';
import { fly, middle } from './fly';
import { useStuck } from './hints';
import { bugIn, type SceneProps } from './kit';
import { Clip, Cost } from './papers';
import { useTalk } from './talk';
import { useQuill } from './use-quill';
import { Working } from './working';

/** One paper on our side of the table. Click, Enter or drag it: it flies into Quill. The same again pulls it out. */
const Grab = ({ kind, label, given, stuck, onGive, children }: { kind: 'note' | 'file'; label: string; given: boolean; stuck?: boolean; onGive: (paper: HTMLElement) => void; children: ReactNode }) => {
  const paper = useRef<HTMLButtonElement>(null);
  const dragged = useRef(false);
  return (
    <motion.button
      ref={paper} type="button" className={`take ${kind} ${given ? 'gone' : ''}`} aria-pressed={given} aria-label={`${label}. ${stuck ? 'Quill has it.' : given ? 'Quill has it. Take it back.' : 'Give it to Quill.'}`}
      drag={!given} dragSnapToOrigin dragElastic={0.9} dragMomentum={false} whileDrag={{ scale: 1.07, rotate: 4, zIndex: 9 }}
      onDragStart={() => { dragged.current = true; sound('paper', 0.5); }}
      onDragEnd={(_, { point, offset }) => {
        // To the right, or on a phone up, is where Quill stands.
        const there = innerWidth > 720 ? point.x > innerWidth * 0.5 : offset.y < -60;
        if (there && paper.current) onGive(paper.current);
        setTimeout(() => { dragged.current = false; }, 60);
      }}
      onClick={() => { if (!dragged.current && paper.current) onGive(paper.current); }}
    >
      <span className="leaf">{children}</span>
      <span className="hole" aria-hidden="true">{stuck ? 'Quill has this one' : 'Quill has it'}</span>
    </motion.button>
  );
};

const Table = ({ mission, play, move, live, send }: SceneProps & { send: (brief: Envelope) => void }) => {
  const { client, place } = mission.skin;
  // The client sent one file along: the one everybody thinks is broken.
  const first = Object.keys(mission.fixes.find(({ kind }) => kind === 'tempting')!.files)[0];
  const guess = mission.clues[0].id;
  const [clues, setClues] = useState<string[]>([]);
  const [files, setFiles] = useState<string[]>([first]);
  const [text, setText] = useState('');
  const [writing, setWriting] = useState(false);
  const [peek, setPeek] = useState<CodeFile | null>(null);
  const slot = useRef<HTMLElement>(null);
  const words = useRef<HTMLTextAreaElement>(null);
  const { say, talk } = useTalk([{ by: 'quill', text: 'Hi! I know nothing. Show me things.', stay: true }]);
  const stuck = useStuck(24, !clues.length && files.length === 1 && !text);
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
    const thanks = out ? 'Hey! I was reading that.' : id === guess ? `${client.name} said it? Then it must be true!` : files.length === 1 && !text ? 'Tasty. And which file is it about?' : 'Mmm. Facts.';
    give(paper, out, () => setClues(next), thanks);
  };
  const giveFile = (name: string) => (paper: HTMLElement) => {
    if (name === first) { sound('knock'); return say({ by: 'quill', text: `${client.name} sent me ${name}. I keep it.`, stay: true }); }
    const out = files.includes(name);
    give(paper, out, () => setFiles(flip(files, name)), out ? 'Hey! I was reading that.' : clues.length ? `${name}. Crunchy.` : `${name}. Nice. What is wrong with it?`);
  };

  const handed = clues.length > 0 || files.length > 1 || text.trim().length > 0;
  const back = <Slab tone="back" size="small" className="leave" onClick={() => move({ type: 'go', scene: 'plan' })}>Back</Slab>;
  return (
    <div className="scene handover">
      <Heading className="sr">Quill knows nothing. Give it what it needs.</Heading>
      <i className="mouth" ref={slot} aria-hidden="true"><i ref={pin('quill-head')} /></i>
      <div className="papers">
        <div className="my-notes" role="group" aria-label="What you found out">
          {mission.clues.filter(({ id }) => play.clues.includes(id)).map(({ id, text: clue }) => (
            <Grab key={id} kind="note" label={clue} given={clues.includes(id)} onGive={giveClue(id)}><i className="kind">{id === guess || id === 'other' ? 'Somebody thinks' : 'You found out'}</i>{clue}</Grab>
          ))}
        </div>
        <div className="files" role="group" aria-label={`The files of ${place}`}>
          {mission.files.map((file) => (
            <div key={file.name} className="one">
              <Grab kind="file" label={`${file.name}: ${file.about}`} given={files.includes(file.name)} stuck={file.name === first} onGive={giveFile(file.name)}><b>{file.name}</b><span className="about">{file.about}</span><code aria-hidden="true">{file.code}</code></Grab>
              {play.level !== 'none' && <button type="button" className="word read" aria-label={`Read ${file.name}`} onClick={() => { sound('paper'); setPeek(file); }}>Read</button>}
            </div>
          ))}
        </div>
      </div>
      {!writing && talk}

      {peek && <div className="wall"><Clip open wide n={0} name={peek.name} onOpen={() => {}} onClose={() => setPeek(null)} close="Put it down"><FileSheet title={peek.name} tilt={-0.8}><p>{peek.about}</p><pre className="scroll" tabIndex={0}>{peek.code}</pre></FileSheet></Clip></div>}

      {writing && (
        <form className="own" onSubmit={(event) => { event.preventDefault(); setWriting(false); if (text.trim()) { happen('handover', 1); happen('act', { who: 'quill', what: 'nod' }); sound('paper'); say({ by: 'quill', text: 'Words! My favourite.', stay: true }); } }}>
          <Letter tilt={0.8}>
            <label htmlFor="ask">Quill, please:</label>
            <textarea id="ask" ref={words} rows={5} maxLength={700} value={text} onChange={(event) => setText(event.target.value)} placeholder="Find out why this happens. Then fix it with the smallest change." />
          </Letter>
          <Slab type="submit" size="small">Put it with the papers</Slab>
        </form>
      )}

      {writing ? back : (
        <div className="go">
          {back}
          {!live && <p className="goal aside">No real AI tonight. Same rules.</p>}
          <Slab className="b" size="small" onClick={() => setWriting(true)}>{text.trim() ? 'Change my words' : 'Write to Quill'}</Slab>
          <Slab tone={handed ? 'sun' : 'ink'} onClick={() => { if (!stage().still) happen('act', { who: 'quill', what: 'salute' }); send({ text: text.trim(), clues, files }); }}>Go<Cost n={COST.quill} /></Slab>
        </div>
      )}
    </div>
  );
};

/** Quill knows only what you hand over. */
export const Brief = (props: SceneProps) => {
  const { busy, send } = useQuill(props);
  return busy ? <Working {...props} busy={busy} /> : <Table {...props} send={(brief) => void send(brief)} />;
};
