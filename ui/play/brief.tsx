'use client';

import { Check, FileCode2, Send, StickyNote } from 'lucide-react';
import { useState } from 'react';

import type { Brief as Envelope } from '@/game/crew';
import { COST } from '@/game/play';

import { Button, Heading, Sana, Studio, Thinking } from '../bits';
import type { SceneProps } from './kit';
import { useQuill } from './use-quill';

export const Brief = (props: SceneProps) => {
  const { mission, play, move, live } = props;
  // The client sent one file along: the one everybody thinks is broken.
  const first = Object.keys(mission.fixes.find(({ kind }) => kind === 'tempting')!.files)[0];
  const [clues, setClues] = useState<string[]>([]);
  const [files, setFiles] = useState<string[]>([first]);
  const [text, setText] = useState('');
  const [peek, setPeek] = useState<string | null>(null);
  const { working, send } = useQuill(props);
  const flip = (list: string[], id: string) => (list.includes(id) ? list.filter((one) => one !== id) : [...list, id]);

  if (working)
    return (
      <>
        <Studio moods={{ quill: 'busy', ledger: 'busy' }} />
        <div className="scene plan"><section className="bubble from-quill"><b className="who blue">Quill</b><Heading level="h2">On it!</Heading><Thinking>{working}</Thinking></section></div>
      </>
    );

  const envelope: Envelope = { text: text.trim(), clues, files };
  return (
    <div className="scene desk-scene">
      <div className="mat brief">
        <section className="pile">
          <Heading level="h2">What does Quill need to know?</Heading>
          <p>Quill starts fresh every time. What you do not put in the envelope, Quill does not know.</p>
          {!live && <p className="hint">The practice crew is here tonight: fixed answers, no real AI. What you hand over still decides what you get.</p>}
          <h3>Your notebook</h3>
          <div className="notes">
            {mission.clues.filter(({ id }) => play.clues.includes(id)).map(({ id, text: clue }) => (
              <button type="button" key={id} className="sticky" aria-pressed={clues.includes(id)} onClick={() => setClues(flip(clues, id))}>{clue}{clues.includes(id) && <Check aria-hidden="true" />}</button>
            ))}
          </div>
          <h3>Files of {mission.skin.place}</h3>
          <div className="files">
            {mission.files.map(({ name, about, code }) => (
              <div key={name} className="file">
                <button type="button" aria-pressed={files.includes(name)} disabled={name === first} onClick={() => setFiles(flip(files, name))}><FileCode2 aria-hidden="true" /><span><b>{name}</b>{about}</span>{files.includes(name) && <Check aria-hidden="true" />}</button>
                {play.level !== 'none' && <button type="button" className="link" aria-expanded={peek === name} onClick={() => setPeek(peek === name ? null : name)}>{peek === name ? 'Close' : 'Read'}</button>}
                {peek === name && <pre className="code">{code}</pre>}
              </div>
            ))}
          </div>
        </section>
        <form className="envelope" onSubmit={(event) => { event.preventDefault(); void send(envelope); }}>
          <h3>For Quill</h3>
          <ul>
            {clues.map((id) => <li key={id}><StickyNote aria-hidden="true" />{mission.clues.find((clue) => clue.id === id)?.text}</li>)}
            {files.map((name) => <li key={name}><FileCode2 aria-hidden="true" />{name}{name === first && ` (from ${mission.skin.client.name})`}</li>)}
          </ul>
          <label htmlFor="ask">What do you want Quill to do?</label>
          <textarea id="ask" rows={4} maxLength={700} value={text} onChange={(event) => setText(event.target.value)} placeholder="In your own words. For example: find out why this happens, then fix it with the smallest change." />
          <div className="row"><Button type="submit"><Send aria-hidden="true" />Send ({COST.quill} power)</Button><Button tone="quiet" onClick={() => move({ type: 'go', scene: 'plan' })}>Back</Button></div>
        </form>
        <Sana>{mission.sana.brief}</Sana>
      </div>
    </div>
  );
};
