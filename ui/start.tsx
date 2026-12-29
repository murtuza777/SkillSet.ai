'use client';

import type { Level } from '@/game/types';

import { Heading, Studio } from './bits';
import { sound } from './sound';

const LEVELS: { id: Level; label: string; text: string }[] = [
  { id: 'none', label: 'None yet', text: 'You see everything in plain words.' },
  { id: 'some', label: 'Some', text: 'You see short pieces of code.' },
  { id: 'job', label: "It's my job", text: 'You see the code and write some.' },
];

export const Start = ({ onLevel }: { onLevel: (level: Level) => void }) => (
  <main className="game start">
    <Studio />
    <section className="welcome">
      <p className="brand">SkillSet</p>
      <Heading>The AI does the work. You make the calls.</Heading>
      <p>You run a small software studio at night. People call with real problems. Your AI crew is fast, friendly and sometimes wrong. Catch it before your client does.</p>
      <h2>How much code do you read?</h2>
      <div className="levels">{LEVELS.map(({ id, label, text }) => <button type="button" key={id} onClick={() => { sound('good'); onLevel(id); }}><b>{label}</b><span>{text}</span></button>)}</div>
      <p className="small">Free, no sign-up, for ages 13 and up. <a href="/about">How it works and what we keep</a></p>
    </section>
  </main>
);
