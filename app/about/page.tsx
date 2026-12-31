import type { Metadata } from 'next';
import Link from 'next/link';

import { FIELDS } from '@/game/fields';
import { SKILLS } from '@/game/skills';
import { Letter, Note, Receipt } from '@/ui/kit/paper';

import { Forget } from '@/ui/forget';

import '../css/first.css';

export const metadata: Metadata = { title: 'How it works and what we keep' };

/** One evening in pictures. */
const STEPS: [string, string, string][] = [
  ['client-rosa', 'Ask', 'Somebody calls. Something the AI made went wrong. You ask what really happened.'],
  ['machine-twice', 'Break it', 'The app on the table is real. Press the buttons until it goes wrong for you too.'],
  ['quill', 'Tell Quill', 'Quill is your AI. It is fast and friendly, and it only knows what you tell it.'],
  ['machine-last-one', 'Test it', 'Quill always says "Fixed!". Do not believe it. Try to break it again.'],
  ['dark', 'No AI', 'The power goes out. Now you explain what went wrong, all on your own.'],
  ['client-theo', 'Decide', 'You make the call and tell the client the truth. One month later you see if it held.'],
];

export default function About() {
  return (
    <main className="text-page about">
      <Link className="word" href="/">Back to the studio</Link>
      <h1 className="shout">How it works</h1>
      <p className="lead">SkillSet is a simulation of real-world work with AI agents. You run a small studio. Clients call with realistic problems, your agents do the work, and you ask, brief, check and decide. You need no code and no training. Most problems are made up by an AI and new ones keep coming, so you can not just look up the answer. One job takes six to nine minutes, and you can stop and go on later.</p>

      <h2 className="shout how">Why we built it</h2>
      <p className="lead">Schools teach theory. Jobs now need people who can work with AI. Pilots train in a simulator before they fly, so we built one for this.</p>

      <h2 className="shout how">The six skills</h2>
      <ul className="six">{SKILLS.map(({ id, name, does }) => <li key={id}><b>{name}</b><span>{does}</span></li>)}</ul>

      <h2 className="shout how">What you do</h2>
      <ol className="steps">
        {STEPS.map(([picture, name, what], i) => (
          <li key={name}>
            <img src={`/world/${picture}.webp`} alt="" loading={i > 2 ? 'lazy' : undefined} width={640} height={360} />
            <b>{name}</b><span>{what}</span>
          </li>
        ))}
      </ol>
      <p className="lead">Not sure what to press? Tap &quot;Guide&quot; at the top. It is a short film of the simulation, and it opens at the step you are in. You can read it too.</p>

      <h2 className="shout how">What to choose</h2>
      <ul className="six work-list">{FIELDS.map(({ id, name, ai, you }) => <li key={id}><b>{name}</b><span>{ai} {you}</span></li>)}</ul>
      <p className="lead">You can change it at any time in town. Whatever you choose, small shops call first. When your work holds, they tell bigger companies about you. In the end the whole world calls, and one mistake reaches millions of people. When your work breaks, people hear about that too.</p>
      <p className="lead">The problems are like the ones in real life. The companies, people and numbers are made up.</p>

      <div className="desk-papers">
        <Receipt tilt={-1}><h2>Who keeps score?</h2><p>The apps in the game are real code. They run in a locked box in your browser. The results come from tests on what you shipped, not from an AI that judges you. One star is different: if you write the letter in your own words, the AI that plays the client says if it understood you. Your stars are for practice. They are not a certificate.</p></Receipt>
        <Note tilt={1.4}><h2>When is it a real AI?</h2><p>When the AI is on, it writes the code, plays the client and invents new problems, also while you play. When it is off, or when it has used its money for the day, a practice crew with fixed answers takes over. The game says which one you have.</p></Note>
      </div>
      <Letter tilt={-0.5} className="kept">
        <h2 id="keep">What we keep</h2>
        <ul>
          <li>Your progress stays on your own device. Clear your browser data and it is gone.</li>
          <li>At the start we ask for a username, your age group, what you do and, if you like, an email. We use it to see who the game helps, and the email only for news about a bigger version. Only the maker of the game can see it. Nobody checks it, so any username will do. If you are under 13 we save no card, no results and no vote, and under 16 we do not ask for an email. When you have not played for a year it is deleted.</li>
          <li>We save how far each game got, which skills it showed and how long it took, together with that card. After half a year it is deleted.</li>
          <li>What you type to the crew goes to an AI model on Microsoft Azure to get an answer. We do not store it. Please leave out names and private things.</li>
          <li>The jobs you make can be opened by anyone who has the link. The words you typed to make one are saved with it. If you never finish making it, they are deleted after some days.</li>
          <li>If you vote on a bigger version, we save your answers, your note, the work you chose, how many jobs you finished, the date, and when we asked, together with your card. A random number from your browser makes sure that you count once. A person reads the notes, so please leave out names.</li>
          <li>To stop abuse we count requests with a code made from your internet address. It changes every day, and we delete the old ones.</li>
          <li>No ads, no trackers, no cookies.</li>
        </ul>
        <Forget />
        <p>The game is made for people aged 13 and up.</p>
      </Letter>
      <p className="lead">Something is broken, or a problem in the game is wrong? Please tell us. All the code is open, so you can look inside and help.</p>
      <p className="links"><a className="word" href="https://github.com/murtuza777/SkillSet.ai/issues/new/choose">Report a problem</a><a className="word" href="https://github.com/murtuza777/SkillSet.ai">See the code</a></p>
      <p className="lead small">Characters, houses and streets are based on free models by Kay Lousberg (KayKit). The voices are made with Kokoro, an open text to speech model.</p>
    </main>
  );
}
