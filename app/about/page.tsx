import type { Metadata } from 'next';
import Link from 'next/link';

import { Letter, Note, Receipt } from '@/ui/kit/paper';

export const metadata: Metadata = { title: 'How it works and what we keep' };

const SKILLS = [
  ['Frame', 'Find the real problem behind the first guess.'],
  ['Delegate', 'Give the AI what it needs to know.'],
  ['Check', 'Prove it works, instead of believing it.'],
  ['Decide', 'Make the call and say why.'],
  ['Explain', 'Tell people so that they understand.'],
  ['On your own', 'Do one part with no AI at all.'],
];

export default function About() {
  return (
    <main className="text-page about">
      <Link className="word" href="/">Back to the studio</Link>
      <h1 className="shout">How it works</h1>
      <p className="lead">AI can already do much of the work. What it can not do is decide what is worth doing, notice what nobody mentioned, or answer for the result. Schools rarely teach that. This game lets you practise it.</p>
      <ul className="six">{SKILLS.map(([name, what]) => <li key={name}><b>{name}</b><span>{what}</span></li>)}</ul>
      <div className="desk-papers">
        <Receipt tilt={-1}><h2>Who keeps score?</h2><p>The apps in the game are real code. They run in a locked box in your browser. The results come from tests on what you shipped, not from an AI that judges you. Your stars are for practice. They are not a certificate.</p></Receipt>
        <Note tilt={1.4}><h2>When is it a real AI?</h2><p>When the AI is on, it writes the code, plays the client and invents new jobs. When it is off, or when it has used its money for the day, a practice crew with fixed answers takes over. The game says which one you have.</p></Note>
      </div>
      <Letter tilt={-0.5} className="kept">
        <h2>What we keep</h2>
        <ul>
          <li>Your progress stays on your own device. Clear your browser data and it is gone.</li>
          <li>We save how far each game got, which skills it showed and how long it took. There is no name, email or account attached to it.</li>
          <li>What you type to the crew goes to an AI model on Microsoft Azure to get an answer. We do not store it. Please leave out names and private things.</li>
          <li>The jobs you make can be opened by anyone who has the link. The words you typed to make one are saved with it.</li>
          <li>Notes you send us with the feedback form are saved, and a person reads them.</li>
          <li>To stop abuse we count requests with a code made from your internet address. It changes every day, and we delete the old ones.</li>
          <li>No ads, no trackers, no cookies.</li>
        </ul>
        <p>The game is made for people aged 13 and up.</p>
      </Letter>
      <p className="lead small">Characters, houses and streets are based on free models by Kay Lousberg (KayKit).</p>
    </main>
  );
}
