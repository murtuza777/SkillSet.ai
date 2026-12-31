'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';

import { factsFor, MARKS, mendLine, NOTES_BACK, phone, styleOf, tally, type AdLine, type AdRun, type Mark } from '@/game/ad';
import type { Said } from '@/game/ad-lines';
import { happen, setMoods } from '@/world/stage';

import { api, useLive } from '../api';
import { byKeys } from '../kit/by-keys';
import { Heading } from '../kit/heading';
import { Receipt } from '../kit/paper';
import { Slab, Slabs } from '../kit/slab';
import { useShot } from '../kit/use-shot';
import { travel } from '../kit/wipe';
import { Talk } from '../play/ending';
import { sound } from '../sound';
import { quiet } from '../sound/speech';
import { Bill } from './bill';
import { Papers } from './brief';
import { calm, change, OUT, says } from './kit';

const PENS: Mark[] = ['said', 'extra', 'taste'];

/** Line by line. Nothing here tells you if you missed one, because on a real evening nobody does. */
export const Check = ({ run }: { run: AdRun }) => {
  const live = useLive() === true;
  const style = styleOf(run);
  const lines = run.lines.filter(({ from }) => from !== 'you');
  const [at, setAt] = useState<string | null>(() => lines.find(({ id }) => !run.marks[id])?.id ?? null);
  const [found, setFound] = useState<'ask' | 'note' | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [papers, setPapers] = useState(false);
  const [talk, setTalk] = useState<{ n: number; keys: Said[] }>({ n: 0, keys: ['proud'] });
  useShot({ place: 'studio', shot: 'press', power: true });
  useEffect(() => { setMoods({ quill: busy ? 'busy' : 'sure' }); }, [busy]);

  // On a phone the poster is higher than its place: the line you judge comes to the middle.
  const wall = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = wall.current, now = box?.querySelector('.now');
    if (!box || !now || !box.dataset.hung) { if (box) box.dataset.hung = 'yes'; return; }
    const [a, b] = [box.getBoundingClientRect(), now.getBoundingClientRect()];
    box.scrollTo({ top: box.scrollTop + (b.top + b.bottom - a.top - a.bottom) / 2, behavior: calm() ? 'auto' : 'smooth' });
  }, [at]);

  const say = (...keys: Said[]) => setTalk(({ n }) => ({ n: n + 1, keys }));
  const line = lines.find(({ id }) => id === at) ?? null;
  const open = lines.filter(({ id }) => !run.marks[id]).length;
  const pick = (id: string | null) => { setAt(id); setFound(null); setText(''); };
  /** On to the next line nobody has looked at, from here to the end and then from the top. */
  const next = (marks: Record<string, Mark>, from: string) => {
    const here = lines.findIndex(({ id }) => id === from);
    pick([...lines.slice(here + 1), ...lines.slice(0, Math.max(0, here))].find(({ id }) => !marks[id])?.id ?? null);
  };
  const judge = (mark: Mark) => {
    if (!line) return;
    sound(mark === 'extra' ? 'stamp' : 'tick');
    const marks = { ...run.marks, [line.id]: mark };
    change({ marks });
    if (mark === 'extra') setFound('ask');
    else next(marks, line.id);
  };
  const drop = (gone: AdLine, how: 'cut' | 'sent', instead?: Omit<AdLine, 'id'>) => change((now) => {
    const spot = now.lines.findIndex(({ id }) => id === gone.id);
    const marks = { ...now.marks };
    delete marks[gone.id];
    return {
      lines: now.lines.flatMap((one) => (one.id !== gone.id ? [one] : instead ? [{ ...instead, id: `${gone.id}+` }] : [])),
      marks, gone: [...now.gone, { line: gone, mark: 'extra', at: spot, how }],
    };
  });
  const cut = () => {
    if (!line) return;
    sound('slam');
    happen('act', { who: 'quill', what: 'sigh' });
    say('cut');
    next({ ...run.marks, [line.id]: 'extra' }, line.id);
    drop(line, 'cut');
  };
  const send = async (note: string) => {
    if (!line || busy) return;
    setBusy(true);
    say('busy');
    const { known } = run;
    const [answer] = await Promise.all([live ? api.adLine({ line: line.text, note, facts: factsFor(line, note, run.lines, known), style }) : null, new Promise((done) => { setTimeout(done, calm() ? 200 : 900); })]);
    await quiet();
    const made = answer?.live ? answer.line : mendLine(line, note, { lines: run.lines, style, known, seed: run.seed });
    sound('slam');
    drop(line, 'sent', made);
    setBusy(false);
    pick(`${line.id}+`);
    say(note === NOTES_BACK[2].label ? 'thin' : 'mended');
  };
  const call = () => {
    if (!line) return;
    const { said, learn } = phone(line);
    sound('ring');
    say(...said);
    change((now) => ({ called: line.id, known: learn && !now.known.includes(learn) ? [...now.known, learn] : now.known }));
  };
  const count = tally(run.lines, run.known);
  return (
    <div className={`scene end press ad-check ${papers ? 'looks-up' : ''} ${found === 'note' ? 'writes' : ''}`}>
      <Heading className="sr">Read the ad line by line. Who said that?</Heading>
      <Talk key={talk.n} className="end-say" lines={says({ walt: 'Walt, on the phone' }, ...talk.keys)} />
      <div className="ad-wall scroll" ref={wall}>
        <motion.div className="on-top" initial={{ y: -500, rotate: 8 }} animate={{ y: 0, rotate: -0.8, transition: { duration: 0.42, ease: OUT } }}><Bill style={style} lines={run.lines} check={{ at, marks: run.marks, pick }} /></motion.div>
      </div>
      <div className="notes-of-walt" id="papers">
        <Receipt tilt={1.1} title="Walt told you"><Papers known={run.known} />{run.counted && <p className="tally" role="status"><b>Ledger counted:</b> {count.words} words. {count.numbers} {count.numbers === 1 ? 'number' : 'numbers'}. {count.strange ? `Not on this paper: ${count.strange}.` : 'All of them are on this paper.'}</p>}</Receipt>
      </div>
      <div className="end-side">
        <AnimatePresence mode="wait" initial={false}>
          {line && !busy && (
            <motion.div key={`${line.id}${found}`} className="judge" initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1, transition: { duration: 0.18, ease: OUT } }} exit={{ opacity: 0, transition: { duration: 0.06 } }}>
              <p className="tape quote" aria-live="polite">{line.text}</p>
              {!found && <Slabs label="Who said that?">{PENS.map((mark, n) => <Slab key={mark} size="small" autoFocus={n === 0} className={`pen ${mark}`} aria-pressed={run.marks[line.id] === mark} onClick={() => judge(mark)}>{MARKS[mark]}</Slab>)}</Slabs>}
              {found === 'ask' && <Slabs label="And now?">{[<Slab key="cut" size="small" autoFocus onClick={cut}>Strike it out</Slab>, <Slab key="send" size="small" onClick={() => setFound('note')}>Send it back to Quill</Slab>, <Slab key="leave" size="small" onClick={() => next(run.marks, line.id)}>Leave it in</Slab>]}</Slabs>}
              {found === 'note' && (
                <>
                  <ul className="lines" aria-label="A note for Quill">{NOTES_BACK.map(({ id, label }, n) => <li key={id}><button type="button" autoFocus={n === 0} className={`pick ${'abc'[n % 3]}`} onClick={() => void send(label)}>{label}</button></li>)}</ul>
                  <form className="speak" onSubmit={(event) => { event.preventDefault(); void send(text.trim()); }}><input value={text} maxLength={240} onChange={(event) => setText(event.target.value)} placeholder="Or your own note" aria-label="Your note" autoComplete="off" /><button type="submit" disabled={text.trim().length < 3}>Send</button></form>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
        <div className="helpers">
          <button type="button" className="word only-tall" aria-expanded={papers} aria-controls="papers" onClick={() => { sound('paper'); setPapers(!papers); }}>{papers ? 'The ad' : 'My notes'}</button>
          {!run.called && line && <button type="button" className="word" aria-label="Call Walt about this line. You can do that once." onClick={call}>Call Walt</button>}
          {!run.counted && <button type="button" className="word" onClick={() => { sound('coin'); happen('act', { who: 'ledger', what: 'nod' }); say('counted'); setPapers(true); change({ counted: true }); }}>Ledger, count</button>}
        </div>
        <Slab key={open ? 'open' : 'done'} autoFocus={!open && byKeys()} tone={open ? 'ink' : 'sun'} size={open ? 'small' : undefined} disabled={busy} onClick={() => travel('The Lantern', () => change({ scene: 'decide' }))}>{open ? 'Good as it is' : 'This goes up'}</Slab>
      </div>
    </div>
  );
};
