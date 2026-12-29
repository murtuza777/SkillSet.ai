# SkillSet AI: the idea and the plan

## In one line

**A game where you do real jobs with a crew of AI agents, and you are the one responsible for the result.**

You walk into a town full of businesses with real problems. You take a job, brief your agents, catch what they got wrong, make the call, and see what your decision did. You leave with work you can show someone.

## What changed from your idea, and why

| You said | Refined to | Why |
|---|---|---|
| Education everywhere teaches theory, not practice | Graduates have knowledge but no experience of using it, and no proof that they can | The first version is easy to knock down: most US employers call graduates at least somewhat prepared. The second one holds up in several countries |
| People need AI-native skills | The skill to teach is being responsible for AI's work: checking it, directing it, deciding | Prompting gets easier every year. Noticing that a confident answer is wrong does not |
| AI teaches humans | AI works for you, and a coach asks you questions | In one trial, people who learned with AI scored 50% on a later test, against 67% without it. If the AI does the thinking, the player learns less |
| Any field | One engine for any field, launched with one field done properly | Checking AI's work takes knowledge of the subject. Rivals already claim "any field", and it sounds empty |

## What players learn

Five skills, the same in every field. These are the bars on the town map.

1. **Frame it.** Turn a vague request into a clear question.
2. **Delegate.** Decide what to hand to an agent, and brief it well.
3. **Check.** Find what is wrong or missing in work that looks finished.
4. **Decide.** Make a call and own it.
5. **Explain.** Convince a real person, in plain words.

They practise these on real knowledge of the field. Theory still matters, but it arrives as a short field card at the moment it is needed.

## How one mission plays

The PNGs all show the same mission: **Full tables, empty till**. It takes about 20 minutes.

1. **Meet Rosa.** Her diner is full every night, sales are up by a third, and she lost $3,140 this month. She talks freely, but only tells you some things if you ask.
2. **Plan.** Before any agent can start, you write what you need to find out and what would prove it.
3. **Brief the crew.** Ledger works with numbers, Scout finds things out, Quill writes. Every task uses **crew power**, so you choose what is worth handing over.
4. **Check.** Ledger says: "Food costs went up. Raise every price by 8%." It sounds right. It only counted the 1,240 table orders and missed 2,020 deliveries.
5. **Work it out.** A $12.00 burger box loses $2.40 to a promotion and $3.60 to the delivery app. Take off $4.10 for food and $0.90 for packing, and Rosa keeps **$1.00**.
6. **Power cut.** The agents go down. You work out the table version yourself: $7.90. This is how we know the skill is yours and not the AI's.
7. **Tell Rosa.** She pushes back. Clues you found give you better things to say.
8. **One month later.** You see what your decision did, what you caught and what you missed. Then you try it another way, or save the work to your portfolio.

There are no points for showing up and no leaderboard. The reward is that the town changes and people trust you with bigger jobs.

## Where the AI and the agents are

| In the game | Job |
|---|---|
| **Crew**: Ledger, Scout, Quill | Real AI agents that do the tasks you give them |
| **People**: Rosa and others | AI characters with their own mood, memory and level of trust |
| **Coach**: Sana | Asks questions and hands over field cards. Never gives the answer |
| **Judge** | Scores your work, and must quote the part it is scoring |

| Behind the scenes | Job |
|---|---|
| **Mission makers** | One agent researches the field, one writes the case, one tries to break it, and test players run it. A human expert approves it before anyone plays |

Three rules keep it honest:

- **Code keeps the facts and the score.** The AI plays the parts. It cannot change the money, the clues or the result.
- **Characters never hold a secret you haven't earned.** Rosa's AI is not given a hidden fact until you have unlocked it, so it can't leak it.
- **The agents' mistakes are real.** Ledger isn't told to lie. It gets an incomplete file, as happens at work. Code knows what was left out, so the mission is always solvable and fair.

**How it reaches any field:** a mission is a file with the people, the hidden truth, the documents, the gap and the scoring rules. A clinic, a newsroom or a law office is a new file and a new building, not new code. Skills that live in the hands (surgery, welding, cooking) are out of reach. Planning and deciding in those jobs are not.

## First audience, first field, first money

These are my picks. The research report has the evidence and the alternatives.

- **Who first:** final-year students and new graduates trying to get a first office job. The need is sharpest in India, where close to 40% of graduates aged 15 to 25 are unemployed. That is partly a shortage of jobs, so we must never promise one.
- **First field:** business and growth analysis. The answers are numbers, so code can check them, and it leads to many jobs.
- **Who pays:** colleges, per student. The report suggests testing about ₹1,000. Students get the first mission free. Selling only to students is hard: 10,000 sign-ups in India might bring about 140 buyers.
- **Cost to run:** about $0.12 to $0.17 for each 20-minute mission, using a small model for play and a stronger one for scoring. This is an estimate until we measure real sessions.

**Closest rival:** Anthropos. It already scores people on directing AI agents, but its site says only technical staff get that. I found no game that does this for non-technical work.

## The look

| Direction | What it feels like | Good for | Watch out for |
|---|---|---|---|
| **A. Town** | A small 3D world you want to look around | Any field is a new building. Works on phones | Must be tested on a cheap Android phone |
| **B. Pixel studio** | A cosy night-time office you run | Lightest to load, lots of charm | Long documents are harder to read. Can look like a hobby game to a college |
| **C. Desk** | A detective with papers and stamps | The best screen for checking work | Less of a world. Every mission is a desk |
| **D. Comic** | A showdown with someone you must convince | Conversations | Tiring for 20 minutes. Weak for numbers |

**My pick is A for the world, and C's desk whenever you open "Check the working".** A gives you the game. C is where the learning happens.

The 3D models are free for commercial use (KayKit, CC0) and the fonts are open licence. The three robots are original.

## Build order

Each step has a reason to stop, so you don't pay for scenery around something that doesn't work.

1. **Rosa's mission, playable, with real AI.** One mission, no map. The report suggests plain 2D first. I'd build it in the town style, because the scene already exists. *Stop if the small model can't play Rosa and Ledger well.*
2. **Twenty players.** Record where they get bored, what they miss and what each session costs. *Stop if they don't want a second mission.*
3. **Prove it teaches.** A week later, test players without AI against people who only read the same material. *Stop if players do no better.*
4. **Ask for money.** Show five colleges the recordings and results. *Change the buyer if none will pay for a pilot.*
5. **Six missions and the town map**, all in the first field.
6. **Second field**, made by the mission makers and checked by an expert.
7. **Friends:** two people share one crew and one client.

From the current code we keep accounts, sessions, the AI connection, live rooms and the Cloudflare setup. The classroom screens go.

## What nobody knows yet

- **Whether this carries over to a real job.** I found no study of people managing AI teammates in a simulation. Step 3 is our own test of it.
- **Whether employers care about the portfolio.** Show it to ten hiring managers early.
- **Most research figures here came from search summaries**, because many sites were blocked from this workspace. The report marks each one. Check them before they go in a pitch.

## Decisions I need from you

1. **Look:** A, B, C, D, or my mix of A and C?
2. **First players:** students and graduates in India through colleges, or somewhere you have better contacts?
3. **First field:** business analysis, or one you know well enough to check the missions yourself?
