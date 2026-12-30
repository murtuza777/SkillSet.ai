'use client';

import { useState } from 'react';

import { api } from './api';
import { Mark, Receipt } from './kit/paper';
import { Slab } from './kit/slab';
import { sound } from './sound';
import { save, useSaved } from './store';

const NEXT = ['A clinic: medicine', 'A law office', 'A farm', 'A design studio', 'A school: teaching', 'More programming'];

/** A ballot and a few lines for a note, at the end of the paper roll. */
export const Feedback = () => {
  const saved = useSaved();
  const [mine, setMine] = useState('');
  const [text, setText] = useState('');
  const [sent, setSent] = useState(false);
  const done = Boolean(saved?.voted);
  const vote = (value: string) => { sound('stamp'); setMine(value); void api.note('vote', value); save({ voted: true }); };
  const send = async () => { sound('paper'); setSent(true); await api.note('feedback', text.trim()); };
  return (
    <>
      <Receipt tilt={1} className="ballot" title="What should come next?">
        <ul>{NEXT.map((value) => <li key={value}><button type="button" className="tick" disabled={done && mine !== value} aria-pressed={mine === value} onClick={() => { if (!done) vote(value); }}><i>{mine === value && <Mark is="held" />}</i>{value}</button></li>)}</ul>
        {done && <p role="status">Thank you! The top vote gets built.</p>}
      </Receipt>
      <Receipt tilt={-1.3} className="ballot" title="Was it fun? Was it useful?">
        {sent ? <p role="status">Thank you. A person reads every note.</p> : (
          <form onSubmit={(event) => { event.preventDefault(); void send(); }}>
            <textarea rows={3} maxLength={600} value={text} onChange={(event) => setText(event.target.value)} aria-label="Your note" placeholder="Be honest. No names, please." />
            <Slab type="submit" size="small" disabled={text.trim().length < 3}>Send it</Slab>
          </form>
        )}
      </Receipt>
    </>
  );
};
