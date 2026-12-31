'use client';

import '@/app/css/vote.css';

import { useEffect, useId, useRef, useState } from 'react';

import { PAY_ORDER, PAYS, WANTS, WISHES, type Answers, type Moment, type Want, type Wish } from '@/game/vote';

import { Heading } from '../kit/heading';
import { Letter } from '../kit/paper';
import { Slab, Slabs } from '../kit/slab';
import { sound } from '../sound';
import { useSaved } from '../store';
import { answer, closeVote, useSendLater, useVote } from './ask';

type Step = 'want' | 'pay' | 'wish' | 'thanks';
const ASKS: Record<Step, { title: string; about: string }> = {
  want: { title: 'Want a bigger version?', about: 'It would have harder problems from real work, more careers, and more that helps in your own job.' },
  pay: { title: 'What would you pay for it a month?', about: 'Nothing is for sale. We only want to know.' },
  wish: { title: 'What should it have?', about: 'Pick one, or write it down.' },
  thanks: { title: 'Thank you!', about: 'Votes like yours decide what we build next. We can not promise anything yet.' },
};
/** A double click on the button before this one must not answer a question nobody has read. */
const READ = 350;

const Wishes = ({ onSend, onSkip }: { onSend: (wish?: Wish, note?: string) => void; onSkip: () => void }) => {
  const [wish, setWish] = useState<Wish>();
  const [note, setNote] = useState('');
  return (
    <form onSubmit={(event) => { event.preventDefault(); onSend(wish, note.trim() || undefined); }}>
      <ul className="wishes" aria-label="Pick one">
        {(Object.keys(WISHES) as Wish[]).map((id, n) => <li key={id}><button type="button" className={`pick tick ${'abc'[n % 3]}`} aria-pressed={wish === id} onClick={() => { sound('tap'); setWish(wish === id ? undefined : id); }}>{WISHES[id]}</button></li>)}
      </ul>
      <div className="speak"><input value={note} maxLength={300} onChange={(event) => setNote(event.target.value)} aria-label="Something else it should have" placeholder="Something else? No names." autoComplete="off" /></div>
      <div className="end-row"><button type="button" className="word" onClick={() => { sound('back'); onSkip(); }}>Skip</button><Slab type="submit" tone="sun" size="small" disabled={!wish && !note.trim()}>Send it</Slab></div>
    </form>
  );
};

/** One question at a time. The browser itself keeps the rest of the page still while a dialog like this is open. */
const Card = ({ moment }: { moment: Moment }) => {
  const id = useId();
  const box = useRef<HTMLDialogElement>(null);
  const since = useRef(0);
  const [step, setStep] = useState<Step>('want');
  const [said, setSaid] = useState<Partial<Answers>>({});
  const { title, about } = ASKS[step];
  const sent = useSaved()?.asked.sent;
  useEffect(() => {
    if (!box.current?.open) box.current?.showModal();
    box.current?.querySelector('h2')?.focus();
    sound('paper');
    // The van and the talk listen to keys too, and they should not hear these.
    const key = (event: KeyboardEvent) => event.stopPropagation();
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, []);
  useEffect(() => { since.current = performance.now(); }, [step]);

  const close = () => box.current?.close();
  const thanks = () => { sound('stamp'); setStep('thanks'); };
  /** Every step sends all that was said so far. */
  const say = (part: Partial<Answers>) => { const all = { ...said, ...part } as Answers; setSaid(all); answer(moment, all); };
  const want = (value: Want) => { say({ want: value }); if (value === 'no') thanks(); else setStep('pay'); };
  return (
    <dialog ref={box} className={`vote is-${step}`} aria-labelledby={id} onClose={closeVote}
      onClickCapture={(event) => { if (performance.now() - since.current < READ) { event.preventDefault(); event.stopPropagation(); } }}>
      <Letter tilt={-0.8}>
        <Heading key={step} level="h2"><span id={id}>{title}</span></Heading>
        <p aria-live="polite">{about}</p>
        {step === 'want' && <Slabs key={`${step}s`} label={title}>{(Object.keys(WANTS) as Want[]).map((value) => <Slab key={value} onClick={() => want(value)}>{WANTS[value]}</Slab>)}</Slabs>}
        {step === 'pay' && <Slabs key={`${step}s`} label={title}>{PAY_ORDER.map((pay) => <Slab key={pay} onClick={() => { say({ pay }); setStep('wish'); }}>{PAYS[pay]}</Slab>)}</Slabs>}
        {step === 'wish' && <Wishes onSend={(wish, note) => { say({ wish, note }); thanks(); }} onSkip={thanks} />}
        {step === 'want' && <button type="button" className="word" onClick={() => { sound('back'); close(); }}>Not now</button>}
        {step === 'pay' && <button type="button" className="word" onClick={() => { sound('back'); setStep('wish'); }}>Skip</button>}
        {step === 'thanks' && <>{sent && <i className="stamp" aria-hidden="true">Counted</i>}<Slab tone="sun" size="small" onClick={close}>Go on</Slab></>}
      </Letter>
    </dialog>
  );
};

export const VoteCard = () => {
  const open = useVote((now) => now.open);
  useSendLater();
  return open && <Card moment={open.moment} />;
};
