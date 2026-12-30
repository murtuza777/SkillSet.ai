# SkillSet: what we built, how it works, and how we launch

**Status: live at https://skillset-ai-web.mdmurtuzaali777.workers.dev with a real AI model (DeepSeek V4.1 Flash on Microsoft Azure).** Every push to `main` goes live. The idea and the reasons behind it are in [IDEA.md](IDEA.md). How to run it is in the [README](../README.md).

## The game

**You run a small studio at night with a crew of three AI agents. They do the work. You brief them, check them, make the calls, and answer to the client.**

- Free, opens from a link, no sign-up, works on phones.
- One question at the start, "How much code do you read?", changes what you see and do. Nobody needs to know code.

### The jobs in town

| Job | Field | What the client says | What can really be behind it |
|---|---|---|---|
| **Rosa's Diner** | Apps | "Some people paid twice for one burger" | A lost answer, a repeated message from the card company, or the closing job |
| **Low Tide** | Apps | "Two couples, one table" | Nobody checks, the time during payment, or bookings by phone |
| **Paws & Claws Clinic** | Apps | "The reminder has the wrong day" | Evening visits, moved visits, or late bookings |
| **The Cone** | Numbers | "Your report says close on Mondays" | Days when the till was off, card sales counted twice, or one giant wedding order |
| **The Lantern** | Words | "Fill my cinema on Friday" | An ad that promises what the cinema does not have, or speaks to nobody |
| **The Harbour Post** | Design | "Readers leave after four seconds" | Three very different kinds of readers |
| **Make your own job** | Apps | You name an app or a place, and the AI invents the client | One of the nine causes in the app jobs |

**Why Numbers and Words came next:** business reports and marketing texts are what people in offices already ask AI for, and both go wrong in ways that sound right. Nobody needs to know the subject to notice, so the game stays open to everyone.

**The hidden cause changes each time.** The client calls with the same words, but the fix that worked last time does not work now.

### The first minute

No menu and no explanation. Quill shouts "FIXED!", you order a burger, you cut the wifi, and the till charges twice. The bug climbs out and you drop a jar over it. Only then comes the one question: "How much code do you read?"

**The guide:** in the first job, Sana and Scout say one short sentence at each new step and a yellow ring shows where to look. "Help me choose" in the town asks what you like and points at a job. "What do I do?" is always at the top. All of it can be skipped.

### One night, step by step

1. **Drive.** Your van, the town at night, and people waving at their doors.
2. **Meet.** The client has a guess. You can ask four questions, in your own words or from a list.
3. **Make it go wrong.** The client's app runs on a machine you can watch: letters fly, coins fall, clocks turn. Scout flies out and reads logs and messages for you.
4. **Brief Quill.** You hand over clues, files and your own words. Quill knows only what it has.
5. **Check the work.** Quill says "Fixed!". You use the client's real app on a phone, with levers to drop the wifi or slow down the card company. Ledger runs any check you can describe.
6. **Send it back.** Tell Quill what to build instead. Some answers sound smart and break something else.
7. **Power cut.** The crew is asleep. You do one step alone, by torchlight.
8. **You find out who it was.** Each of the twelve causes is a bug with a name and a face.
9. **Decide.** What about the people it already happened to? You choose and say why.
10. **Tell the client** in words they understand. Your letter flies over as a paper plane.
11. **One month later.** You open the jar in front of everybody. It is still in there, or it is not. Then you see what you did for each skill, and how an experienced engineer sees it.

The bugs you keep stand on a shelf in your studio. There are twelve.

### Three levels

| | Plain words | A little | I write code |
|---|---|---|---|
| You see | The app, receipts, plain words | Plus the changed code and the files | Plus you can write your own checks in code |
| Power cut | Put five steps in order and point at the broken one | Fill in one missing piece of code | Fix the original files by hand |

### How skills are read

Plain code reads what you did. No AI judges you. Each of the six skills gets up to three marks, and each mark points at something that happened.

| Skill | What the code looks for |
|---|---|
| Frame | Did you ask, and look past the first guess? Did you find the clue that explains it? |
| Delegate | Did Quill get the clue and the file that matter? Did you pass on a guess as a fact? |
| Check | Did you try something nobody asked for? Did you find the hole? Did you prove the last version? |
| Decide | Does it hold? Did you stay within the crew's power? Did you say why? |
| Explain | Does the client know what happened? Was it true, and easy to follow? |
| On your own | Did you solve the power cut, and how many tries did it take? |

In the front-page mission, taste gets **no score**. Facts are measured, and you see what your page did for its readers.

## How it works

```mermaid
flowchart LR
  subgraph Browser["Player's browser"]
    UI["Words: talk, choices, papers"]
    WORLD["Live 3D world: town, studio, machine, bugs"]
    RULES["Game rules: plain code"]
    BOX["Locked box: runs the client's app and the checks"]
    SAVE[("Saved game")]
  end
  subgraph Cloudflare["One Cloudflare Worker"]
    FILES["The website, as plain files"]
    API["Small API"]
    MONEY["Money and visitor limits"]
    DB[("Database: results, notes, made jobs")]
  end
  AI["One AI model on Azure"]
  FILES --> UI
  UI -->|what to show| WORLD
  UI --- RULES
  RULES --- SAVE
  RULES --> BOX
  UI -->|only when a player writes in their own words| API
  API --> MONEY --> AI
  API --> DB
```

**1. Rules are plain code.** Every action is an event, and a small set of rules turns events into the state of the game. The AI can write code and talk. It can not change clues, power or results.

**2. A job is made of three parts.** That is what lets the cause change and lets an AI make new jobs safely:

- **Family:** the complaint, the client's small app, and the checks. Written by us.
- **Cause:** what is really wrong, with one right fix and two or three that only look right. Written by us, chosen at random.
- **Skin:** the people, the place and the words. Written by us or by the AI.

**3. Every job proves itself.** The machine confirms that the complaint really happens, that the tempting fix passes the first checks and fails a later one, and that the right fix passes everything. Our own jobs are proven in the tests. An AI-made job is proven in the player's browser, for all of its causes, before the player gets it. If it fails, it is thrown away.

**4. The AI's mistakes are real.** Quill is never told to fail. If you leave out a clue or a file, Quill can not know about it.

**5. AI-written code runs in the player's browser, in a locked box.** It has no network and no access to the page or the saved game. Code that never ends is stopped after three seconds.

**6. Voices are recorded, not generated while you play.** Every sentence we wrote is a small sound file, made once with the open model [Kokoro](https://github.com/hexgrad/kokoro). That costs nothing for each player. What the AI writes live has no recording, so there the person says a few fitting words ("Oh no.") and the screen shows the rest. In a job the AI made up, the client can have any of eight faces, and each of them has our own sentences recorded.

**7. There is always a practice crew.** If the AI is off, broken, or has used its money for the day, a crew with fixed answers takes over. The game says so.

### What changed from the approved plan, and why

| Plan | Built | Why |
|---|---|---|
| Live 3D scenes | Live 3D, in the whole game | The first version showed still pictures of the 3D scenes. They were dull, so now everything is live. Browsers without 3D still get photos |
| A game room on the server for each player | The rules run in the browser | No server cost while playing, and it survives a refresh |
| Quill works in up to 8 AI steps | One AI question for each brief | About 50 times cheaper. Ledger's checks cost nothing, because they are plain code |
| $5 a month for hosting | Built for the free plan | Only the small API uses the server |
| Two fixed missions | Four jobs with three changing causes each, the ad, the front page, and AI-made jobs | You asked for changing causes and AI-made missions from the start |
| Voting results after 30 players | Not built | Nothing to show before there are players |

**An honest limit:** the AI invents the client, the place and the story, and picks the type of problem. It does not invent a new type of bug. To grow, we add families. That is about one file for each new type of problem.

## What it costs

| | Amount |
|---|---|
| Hosting | $0 on Cloudflare's free plan, unless it gets very popular |
| A play that uses ready-made choices, after the first brief | Well under a tenth of a cent |
| A play where everything is in the player's own words | About a fifth of a cent, so $1 is about 450 plays |
| Inventing one new job | Less than a tenth of a cent |

These are estimates from our real prompts at $0.30 in and $1.20 out for a million tokens. That is the price two public price lists give for our model. Microsoft's own bill has the last word. If it differs, change `AI_PRICE_IN` and `AI_PRICE_OUT`, because the daily limit is counted with them. `npm run try-model` works them out for any price, and measures them with the real model.

**There is no surprise bill.** The money for each question is set aside before it is asked. When the day's limit is reached, the practice crew takes over. There is also a limit for each visitor.

## What was tested

| | Result |
|---|---|
| Rules, all twelve puzzles, the ad, the guide, voices and sound, robot players, driving, the packed models | 219 automatic tests |
| API: limits, broken AI, 40 players at the same moment, the request to Azure, private statistics, a slow AI, missing files | 22 automatic tests |
| Full plays in a real browser, desktop and phone, all three levels, with and without a pretend AI | Work from start to end |
| Hostile code in the locked box: page, storage, network, endless loops, endless memory, faked results | All blocked. Code that eats memory without end crashed the tab with the first, longer timer. With the shorter one it is stopped, but on a weak device it could still happen. A refresh brings the game back |
| Every town job in a real browser: phone, small phone, desktop, keyboard only, reduced motion, without 3D, and lost on purpose | Work from start to end |
| Keyboard only, refresh in the middle, broken save, nine screen widths | Work |
| The real AI on the live site: talking, repairing, checking, ads, front page, new jobs | Works. Most questions take 1 to 4 seconds. When the model is slow, the game asks a second time and takes the first answer. A vague order often gets a wrong repair, a precise one mostly a right one, and that is the game |
| Sound: 1,347 recorded lines, one voice at a time, music without drop-outs in our measurements | Works. A speech recogniser understood nearly all lines. Nobody has listened to all of them yet |
| A file that is missing for a moment, for example while a new version goes live, or no net for some seconds | The page tries again by itself, and never reloads a game that is in use |
| Accessibility scan of the screens (WCAG AA) | No known problems |

**Not tested yet:** Safari and Firefox, how smooth the 3D runs on real phones and graphics cards, and real people.

## Launch

1. Go live with a low daily limit ($1 a day).
2. The Azure model is connected and measured.
3. Ten friends play first. We fix what confuses them.
4. Small Reddit and Discord communities, then Show HN and Product Hunt.

**The message:** "AI wrote the code. Would you have shipped it?" I would avoid "AI is taking your job". People would argue with the claim instead of playing.

**What we count, without names or emails:**

| Question | Number | A good sign (a guess, not an industry figure) |
|---|---|---|
| Is the opening good? | Reach Quill's "Fixed!" | 60% of starts |
| Is it worth finishing? | Finish a job | 35% of starts |
| Do they want more? | Start a second job | 25% of finishers |
| Would they tell a friend? | Share the result | 10% of finishers |
| What next? | The vote at the end | The top vote gets built |

We need about 100 starts before reading anything into them.

## Not in this version

Accounts, payments, certificates, leaderboards, talking to the crew with your own voice, playing with friends, more fields.

## Risks

| Risk | What we do |
|---|---|
| Quill gets it right the first time, so there is nothing to catch | We never sabotage it. You still have to prove it, and the decision is still yours |
| A cheap model writes bad code or plays the client badly | We measure it before choosing. If a call fails, the practice crew answers |
| Curious players read the answers in the public repo | Fine for launch |
| Children play | No accounts, no public chat. Made for ages 13 and up. Schools come later, because laws on children's data differ by country |
