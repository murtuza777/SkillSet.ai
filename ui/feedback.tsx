'use client';

import { useState } from 'react';

import { api } from './api';
import { Button } from './bits';
import { save, useSaved } from './store';

const NEXT = ['A clinic: medicine', 'A law office', 'A farm', 'A design studio', 'A school: teaching', 'More programming'];

export const Feedback = () => {
  const saved = useSaved();
  const [text, setText] = useState('');
  const [sent, setSent] = useState(false);
  const vote = (value: string) => { void api.note('vote', value); save({ voted: true }); };
  const send = async () => { setSent(true); await api.note('feedback', text.trim()); };
  return (
    <div className="feedback">
      <section><h3>What should we build next?</h3>{saved?.voted ? <p role="status">Thank you! The top vote gets built.</p> : <div className="chips">{NEXT.map((value) => <button type="button" key={value} onClick={() => vote(value)}>{value}</button>)}</div>}</section>
      <section><h3>Was it fun? Was it useful?</h3>{sent ? <p role="status">Thank you. A person reads every note.</p> : (
        <form onSubmit={(event) => { event.preventDefault(); void send(); }}><textarea rows={2} maxLength={600} value={text} onChange={(event) => setText(event.target.value)} aria-label="Your note" placeholder="Tell us honestly. Please leave out names and contact details." /><Button type="submit" tone="quiet" disabled={text.trim().length < 3}>Send</Button></form>
      )}</section>
    </div>
  );
};
