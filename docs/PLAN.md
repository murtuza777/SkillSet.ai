# SkillSet AI: build plan for the first public version

**Status: waiting for your approval. Nothing below is built yet.** The idea itself is in [IDEA.md](IDEA.md).

## What we launch

**A browser game where you run a small software studio with a crew of AI agents. They do the work. You brief them, check them, make the calls, and answer to the client.**

- Free, opens from a link, no sign-up, works on phones.
- Two missions of about 10 to 12 minutes. The first trains judgement, the second trains taste.
- Anyone can play. One question at the start, "How much code do you read?" (none yet, some, it's my job), changes what you see and do.
- It measures how people respond, so version 2 is built on evidence.

**One thing to know about picking programming.** The research suggested a non-technical field first, because coding already has rivals. Your choice has two real advantages: code can be checked by running it, and developers are the people who try and share new launches. The difference we must keep clear is that rivals test whether you can code. This trains whether you can be trusted with what AI coded.

## The look: your mix

**Your studio at night, with pixel screens (A + B).** Home base, where the crew works.

![Your studio](design/M1-studio.png)

**The desk (C).** Opens whenever you check work. This is where most of the learning happens.

![Checking the work](design/M2-check-the-work.png)

**Comic panels (D).** Only for big moments, so they stay exciting.

![You caught it](design/M3-you-caught-it.png)

**The town (A)** is the map between jobs, as in the [earlier picture](design/A2-town-map.png).

One colour palette, one main font and one set of characters run through all of it, so it feels like one game.

## Who does what

| You (the human) | The AI crew |
|---|---|
| Ask the client what is really wrong | **Scout** digs through logs and customer messages |
| Decide what to hand over, and what the crew needs to know | **Quill** writes the actual code |
| Try the app yourself and try to break it | **Ledger** runs checks and measures |
| Say "send back" or "ship it", and own the result | **Rosa** and other clients are AI characters who push back |
| Do one key step alone when the power goes out | **Sana**, the coach, asks questions and never gives the answer |

The crew is real AI, not a script. Quill sees only the files and facts you hand over. If you leave something out, the work comes back with a hole in it, as it does in real jobs.

## Mission 1: Double orders (judgement)

Rosa's ordering app sometimes charges people twice for one burger.

1. **Meet Rosa.** She says "people tap twice". If you ask, you learn it mostly happens on the patio.
2. **Plan.** Before the crew starts, you write what would prove it is fixed.
3. **Brief.** You choose which files, clues and instructions Quill gets.
4. **Check.** Quill says: "Fixed! Both checks pass." You use the app like a customer, and there is a switch to drop the wifi. The app asks again, and Rosa's diner is charged twice.
5. **Direct.** You tell Quill what to build instead. "Ignore orders that look the same" sounds smart, but then a real second burger never arrives.
6. **Power cut.** The crew goes offline and you do one step alone.
7. **Decide.** 14 people already paid twice. Refund them quietly, tell everyone, or say nothing? No AI can own that one.
8. **Tell Rosa** in words she understands.
9. **One month later.** You see what your choices caused, what you missed and how an experienced engineer thought about it. Then try again or share your result.

**I tested the heart of this with real code** in a locked browser frame ([script](spikes/double-orders.cjs)):

| Fix | The 2 checks you are shown | Wifi drops | Second real burger |
|---|---|---|---|
| Lock the button (tempting) | pass | **charged twice** | pass |
| Ignore look-alike orders (too clever) | pass | pass | **order lost** |
| Give each order its own number (right) | pass | pass | pass |

**Same mission, three levels:**

| | None yet | Some | It's my job |
|---|---|---|---|
| Evidence | The app, receipts, plain words | Plus the changed code with notes | Plus all files and logs, fewer hints |
| Power cut | Put the steps of one order in the right order and find where it breaks | Finish one missing line | Write the check that catches the bug |

## Mission 2: The front page (taste)

The Harbour Post is losing phone readers. You give the direction, and Quill builds three working pages.

- **You look, choose and give two notes.** Quill changes the page from your notes.
- **Ledger measures the facts:** readability, tap size, loading weight, and how many taps to reach the ferry times, which is what readers come for.
- **You must say why** before you see anyone else's opinion. Then you see an editor's view and, once 30 people have played, what others picked.
- **No AI gives your taste a score.** It shows what your choice gained and what it gave up.

## How it is built

```mermaid
flowchart LR
  subgraph Browser["Player's browser"]
    W["World: town, studio (3D)"]
    D["Desk, comic, phone screens"]
    R["Locked box: runs the mission app and checks"]
  end
  subgraph Cloudflare
    G["Game room: one per playthrough. Holds the facts and the rules"]
    C["Crew loop: Scout, Quill, Ledger"]
    P["People: Rosa, Sana, the referee"]
    A["AI switchboard: picks the model, counts the money"]
    DB[("Database: results and feedback")]
  end
  M["Mission files"]
  AI["AI models"]
  W --- D
  D <-->|live connection| G
  G --> C
  G --> P
  C --> A
  P --> A
  A --> AI
  C <-->|"run this code"| R
  M --> G
  G --> DB
```

**1. The rules are plain code.** Every action becomes an event: brief sent, change made, check run, shipped. A small set of rules turns events into the state of the game. The AI can suggest and talk. It cannot change the money, the clues or the result. This also gives us replay, saved games and tests that need no AI.

**2. Each playthrough has its own room on the server** (a Cloudflare Durable Object, already used in this repo). It keeps the state, runs the crew and survives a page refresh.

**3. How one crew task runs**

```mermaid
sequenceDiagram
  participant You
  participant Room as Game room
  participant Quill as Quill (AI)
  participant Browser as Locked box in your browser
  You->>Room: Brief + chosen files
  loop up to 8 steps
    Room->>Quill: Only what you handed over
    Quill->>Room: Read a file, change a file, or ask you
    Room->>Browser: Run the checks on the new code
    Browser->>Room: Pass or fail
  end
  Room->>You: "Fixed! Both checks pass."
```

Quill's tools: read a file you gave it, change a file, run the checks, ask you a question. Each task has a limit on steps, time and money.

**4. AI-written code runs in the player's browser, not on our server.** This makes running it free. It sits in a sealed frame with no internet and no access to the page. In my test it could not reach the page, its storage or the network, and an endless loop was stopped after 2 seconds. I could only test Chrome's engine here. Firefox and Safari get tested before launch.

**5. Clients can't leak secrets.** Free text goes to a referee first, which matches it to a list of facts. Code decides what is unlocked. Only then does Rosa's AI see that fact and say it in her own voice.

**6. A mission is a folder:** the people, the facts, the small app, the checks, the levels, and the consequences. New missions and new fields need new folders, not a new engine.

**7. If the AI is down or the day's money is spent,** the game switches to a recorded crew and says so. A launch-day crowd never hits an error page.

### How your skills are measured

| Skill | What the code looks for |
|---|---|
| Frame it | Did you say what would prove the fix, before starting? |
| Delegate | How many of the facts that mattered were in your brief? |
| Check | Did you find the problem before shipping, and how? |
| Decide | What did you choose, and what followed? No right answer is claimed |
| Explain | Was what you told Rosa true and clear? |
| On your own | Did you manage the power-cut step without AI? |

AI is used only to match your words to a fixed list, and it must quote you. At launch this is practice feedback, not a certificate.

### Technology

| Part | Choice | Why |
|---|---|---|
| Website | Next.js + React, already here | Keeps the working setup and gives good link previews for sharing |
| 3D | Three.js, fixed camera, no walking around | Small download. The scenes already exist. Weak phones get still pictures instead |
| Server | Cloudflare Workers + Durable Objects + D1, already here | One bill, live connections, saved games |
| Code editor | CodeMirror, loaded only for players who type code | Beginners never download it |
| 3D models, fonts | KayKit (free for commercial use), open-licence fonts | No cost, no legal risk |

**Kept from the current code:** guest sessions, the AI connection with its backup model, live rooms, the Cloudflare setup. **Removed:** the classroom.

## Build order

Each step ends with something you can open. I work in small commits on a branch, and nothing reaches `main` until you have seen it.

| Step | What gets built | Done when |
|---|---|---|
| **1. Clean base** | Classroom removed, website build fixed, automatic tests, first test deploy | An empty page is live on Cloudflare |
| **2. Mission 1, plain** | Rules, locked box, real AI crew, Rosa. No art | The mission can be finished well, badly and carelessly, and each ends differently. **Stop point:** if the AI can't play its part, we rethink before drawing anything |
| **3. The look** | Studio, desk, comic moments, town, phone layout, sound | It matches the pictures and stays smooth on a mid-range phone |
| **4. The learning** | Three levels, power cut, Sana, one month later, share card | Someone who reads no code can finish it, and so can a developer |
| **5. Mission 2** | Harbour Post | Three real pages, two rounds of notes, no fake taste score |
| **6. Launch ready** | Money limits, recorded crew, privacy page, feedback, README | Everything in the test list below passes |
| **7. Launch** | Merge to `main`, go live, 10 friends first, then public | You say go |

My estimate is 3 to 5 hours of my working time in total. Your reviews and real test players come on top of that.

**Already found:** the website's production build fails today, because a development-only tool starts during it. I tested a one-line fix: the full Cloudflare build and a practice deploy both passed. It goes in at step 1. The deploy script has never run on GitHub, so step 1 tests it early instead of on launch day.

## How I'll test it

- **Rules:** automatic tests for every path, with no AI involved.
- **Locked box:** endless loops, broken code, attempts to escape or go online, in Chrome, Firefox and Safari engines.
- **Robot players with real AI:** careful, careless, silent, a beginner, and one who tries to trick Rosa and the crew. They must always reach an ending and never get a secret they didn't earn.
- **The crew:** 20 briefs, from good to terrible. Good briefs should usually work and bad ones should usually leave a hole.
- **The screens:** I play every screen on desktop and phone sizes, by keyboard too, and compare with the pictures.
- **Launch day:** many players at once, money limit reached, AI switched off.
- **Real people:** 10 friends before the public. I fix what confuses them.

## What it costs

| | Amount |
|---|---|
| Cloudflare | $5 a month. The free plan allows very little computing per request, which is risky for this website |
| AI for each playthrough | About $0.05 to $0.17. Estimated for a 20-minute session; step 2 measures the real number |
| 1,000 playthroughs | About $50 to $170 |
| Domain name | Optional. A free `workers.dev` address works |

**You can't get a surprise AI bill:** there is a limit per player, a limit per day for the whole site, and then the recorded crew takes over. I suggest **$5 a day** to start, which is roughly 30 to 100 live playthroughs.

**Which AI:** in step 2, I run the same 20 briefs on a cheap model through the Cloudflare connection you already have (about $0.06 a playthrough) and on Claude's small model (about $0.05, or up to $0.17 with a stronger model writing the final feedback). We keep whichever plays better for the money. Using a top model for everything would cost about $1.80 each, too much for a free launch.

## Launch, and what we learn from it

**Where:** 10 friends, then small Reddit and Discord communities, then Show HN and Product Hunt, plus a 30-second clip for X and LinkedIn. I write the posts and you publish them.

**The message:** "AI wrote the code. Would you have shipped it?" I'd avoid "AI is taking your job". Economists still argue about that, and people would argue with the claim instead of playing.

**What we count, without names or emails:**

| Question | Number | My starting guess for a good sign |
|---|---|---|
| Is the opening good? | Reach Quill's "Fixed!" | 60% of starts |
| Is it worth finishing? | Finish mission 1 | 35% of starts |
| Do they want more? | Start mission 2 | 25% of finishers |
| Would they tell a friend? | Share the result | 10% of finishers |
| What next? | Vote for the next building | The top vote gets built |

These are guesses to argue with, not industry figures. We need about 100 starts before reading anything into them.

## Not in version 1

Accounts, payments, certificates, leaderboards, voice, playing with friends, other fields, and AI-made missions. The live rooms already exist, so friends can come later.

## What could go wrong

| Risk | What we do |
|---|---|
| Quill gets it right first time, so there is nothing to catch | The game never sabotages it. You still have to prove it works, and the refund decision is still yours |
| Small AI models write bad code or play Rosa badly | That is the step 2 stop point |
| It feels like a quiz | Few multiple-choice moments. Mostly you use the app, write briefs and look at real work |
| 3D is slow on cheap phones | Still pictures instead. Every action also works without 3D |
| Curious players read the answers in your public repo | Fine for launch. We can move missions to a private repo later |
| Children play | No names, emails or public chat. I suggest **13 and over** at launch. School grades come later, because laws on children's data differ by country and need proper advice |

## What I need from you

**To approve or change:**

1. **The mixed look**, as in the pictures above.
2. **Two missions at launch:** Double orders and The front page.
3. **$5 a day** as the AI limit.
4. **No sign-up, ages 13 and over** for this version.

**To have ready for step 1 and 2** (I'll ask through a secure form, so never paste keys in chat):

- A Cloudflare account with the $5 plan, and an API token that can deploy.
- Optional: a Claude API key with a spending limit, so I can compare the two AIs. Without it we use Cloudflare's AI only.
