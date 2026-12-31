# SkillSet: what we built and how it works

**Status: live at https://skillset-ai-web.mdmurtuzaali777.workers.dev with a real AI model (DeepSeek V4.1 Flash on Microsoft Azure).** Every push to `main` goes live. The idea and the reasons behind it are in [IDEA.md](IDEA.md). How to run it is in [RUN-IT.md](RUN-IT.md).

## The game

**You run a small studio at night with a crew of three AI agents. They do the work. You brief them, check them, make the calls, and answer to the client.**

- Free, opens from a link, no sign-up, works on phones.
- Two questions at the start: what do you want to get good at, and how much code do you want to see. Nobody needs to know code.
- **No list of levels.** Who calls, when, and with what problem is drawn at random, and an AI invents the problems.

### Three careers

| Career | What the AI does | What you learn |
|---|---|---|
| **Programming** | Builds and repairs apps | To prove that "fixed" is really fixed |
| **Marketing** | Writes ads and runs campaigns | To catch what is wrong before everybody sees it |
| **Business** | Counts, plans and gives advice | To find the number that lies |

Marketing and business came next because these are the things people in offices already ask AI for, and both go wrong in ways that sound right. You can change your career in town at any time. Your good name is separate in each one.

### From the corner shop to the whole world

| Who calls | When | What is new |
|---|---|---|
| **Small shops** | Always | One owner, one problem |
| **Mid-size companies** | After three good jobs, because a client told them about you | Two people who do not agree. |
| **World companies** | After about four more | One mistake reaches millions of people. The second opinion comes from an AI that is very sure of itself. You ship to 1 in 100, then 1 in 10, then everybody, and you can pull it back when people complain |

A job that holds makes your name better, a job that breaks makes it worse. Nobody is ever locked out: shops always call again. Your studio grows with you.

### Where the problems come from

| Source | What it is |
|---|---|
| **The pool** | Problems invented ahead of time and kept in the database. We start with more than 60 |
| **Made while you play** | While you are in town, the AI invents new ones, up to a daily limit for each visitor. They ring like the others |
| **Make your own job** | You name an app or a place, and the AI invents a client and a problem for it |
| **The town** | Rosa, Theo, Mina, June, Walt and the Harbour Post. We wrote these. The app jobs have three or four hidden causes that change each time |
| **The reserve** | 15 invented problems that come with the game, for when the database or the AI is away |

You do not get the same problem twice until you have seen the others. All companies, people and numbers are made up.

### The first minute

No menu and no explanation. Quill shouts "FIXED!", you order a burger, you cut the wifi, and the till charges twice. The bug climbs out and you drop a jar over it. Then come the two questions, and the phone rings.

**The guide:** a film of the game itself, just under two minutes long, behind the "Guide" button that is always at the top. It is really played, step by step, by a script: no drawings, no made-up screens. It opens at the part you are in, has one button for each part, captions, a version for phones, and the same in words for everybody who would rather read. On the screen itself there is only ever one thing to do: the world on one side, one panel on the other, one next step.

### One night, step by step

1. **Drive.** Your van, the town at night, and people waving at their doors.
2. **Meet.** The client has a guess. You can ask four questions, in your own words or from a list.
3. **Make it go wrong.** The client's app runs on a machine you can watch: letters fly, coins fall, clocks turn. Scout flies out and reads logs and messages for you.
4. **Brief Quill.** You hand over clues, files and your own words. Quill knows only what it has. If it needs something that you did not give it, it says so.
5. **Check the work.** Quill says "Fixed!". You use the client's real app on a phone, with levers to drop the wifi or slow down the card company. Ledger runs any check you can describe.
6. **Send it back.** Tell Quill what to build instead. Some answers sound smart and break something else.
7. **Power cut.** The crew is asleep. You do one step alone, by torchlight.
8. **You find out who it was.** The bug gets a name and a face, and you see side by side what broke and what Quill changed.
9. **Let it out**, in a world company: to a few people first, then to more.
10. **Decide.** What about the people it already happened to? You choose and say why.
11. **Tell the client** in words they understand. Your letter flies over as a paper plane.
12. **One month later.** You open the jar in front of everybody. It is still in there, or it is not. Then you see what you did for each skill, and how an experienced engineer sees it.

The bugs you keep stand on a shelf in your studio.

### Three levels

| | Plain words | A little | I write code |
|---|---|---|---|
| You see | The app, receipts, plain words | Plus the changed code and the files | Plus you can write your own checks in code |
| Power cut | Put five steps in order and point at the broken one | Fill in one missing piece of code | Fix the original files by hand |

### How skills are read

Plain code reads what you did. No AI decides if your repair works. Only when you write your letter in your own words, the AI that plays the client says if it was clear. Each of the six skills gets up to three marks, and each mark points at something that happened.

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

**2. A problem is only data.** It is a chain of three or four small steps, like "read the order", "count the discount", "write the bill". One step does something wrong. Around it are the words: the client, the clue, the wrong guess, the decision, the letter. Nothing about a problem is built into the game, so the AI can invent any of it. The jobs of Rosa, Theo, Mina and June are older and still have a file of code for each type.

**3. The AI invents, and plain code proves.** An AI that invents a puzzle in one go gets the story and the machine mixed up. So it works in two halves:

1. It builds a small machine and breaks one step. Our code runs it. The complaint has to happen, the quick fix has to look right and fail a later check, the right fix has to pass everything, and the story must not be solvable without the clue. If not, the AI gets the exact list of what is wrong and mends it.
2. Our code writes down what really happens in the machine, and the AI writes the story around that. Then the words are checked: do they give the answer away, use hard words, name a real company, or say something that the machine does not do?

Problems for the pool pass two more tests: the real model has to solve them with the clue and fail without it, and a second reading looks for mistakes. Problems made while you play are run in your own browser, and one that fails is thrown away before you ever see it.

**4. The AI's mistakes are real.** When Quill repairs something, it is never told to fail. If you leave out a clue or a file, Quill can not know about it. One job is different: for Walt's ad we ask the AI to make things up, because finding them is the job. If it stays honest, our code adds one.

**5. AI-written code runs in the player's browser, in a locked box.** It has no network and no access to the page or the saved game. Code that never ends is stopped after three seconds.

**6. Voices are recorded, not generated while you play.** Every sentence we wrote is a small sound file, made once with the open model [Kokoro](https://github.com/hexgrad/kokoro). So is every sentence in the problems the AI made ahead of time. That costs nothing for each player. What the AI writes while you play has no recording, so there the person says a few fitting words ("Oh no.") and the screen shows the rest.

**7. There is always a practice crew.** If the AI is off, broken, or a limit for its cost is reached, a crew with fixed answers takes over. The game says so.

### What changed from the approved plan, and why

| Plan | Built | Why |
|---|---|---|
| Live 3D scenes | Live 3D, in the whole game | The first version showed still pictures of the 3D scenes. They were dull, so now everything is live. Browsers without 3D still get photos |
| A game room on the server for each player | The rules run in the browser | No server cost while playing, and it survives a refresh |
| Quill works in up to 8 AI steps | One AI question for each brief | About 50 times cheaper. Ledger's checks cost nothing, because they are plain code |
| $5 a month for hosting | Built for the free plan | Only the small API uses the server |
| Two fixed missions | Three careers, companies of three sizes, and problems invented by the AI | Players should get real, random problems |
| Voting results after 30 players | Not built | Nothing to show before there are players |

**An honest limit:** every invented problem has the same shape, a chain of small steps where one is wrong. That fits prices, dates, lists, counts, texts and rules. It does not fit problems like "the server is slow" or "the page looks ugly". About one invented problem in three is good enough, and the rest is thrown away.

## What it costs

Measured again later, on the live site, and with the limits of today: [COSTS.md](COSTS.md). Where the numbers differ, that page is right.

| | Amount |
|---|---|
| Hosting | $0 on Cloudflare's free plan, unless it gets very popular |
| A play that uses ready-made choices, after the first brief | Well under a tenth of a cent |
| A play where everything is in the player's own words | About a fifth of a cent, so $1 is about 450 plays |
| Inventing one problem that is good enough for the pool | About 2 cents, with everything that was thrown away and all tests |
| Inventing one while somebody plays | Around half a cent. It is part of the daily limit |
| The first pool of problems, once | About $3.50 of the $5 we allowed |

These are estimates from our real prompts at $0.30 in and $1.20 out for a million tokens. That is the price two public price lists give for our model. Microsoft's own bill has the last word. If it differs, change `AI_PRICE_IN` and `AI_PRICE_OUT`, because the daily limit is counted with them. `npm run try-model` works them out for any price, and measures them with the real model.

**There is no surprise bill.** The money for each question is set aside before it is asked. Problems for the pool are only made when somebody starts the workflow by hand, and all runs together stop at $5. When the day's limit is reached, the practice crew takes over. There is also a limit for each visitor.

## What was tested

| | Result |
|---|---|
| Rules, all puzzles, the invented problems that come with the game, careers and calls, the ad, the guide, voices and sound, robot players, driving, the packed models | 416 automatic tests |
| API: limits, the film in parts, broken AI, 40 players at the same moment, the request to Azure, private statistics, a slow AI, missing files, inventing problems | 35 automatic tests |
| Full plays in a real browser, desktop and phone, all three levels, with and without a pretend AI | Work from start to end |
| Hostile code in the locked box: page, storage, network, endless loops, endless memory, faked results | All blocked. Code that eats memory without end crashed the tab with the first, longer timer. With the shorter one it is stopped, but on a weak device it could still happen. A refresh brings the game back |
| Every town job in a real browser: phone, small phone, desktop, keyboard only, reduced motion, without 3D, and lost on purpose | Work from start to end |
| Keyboard only, refresh in the middle, broken save, nine screen widths | Work |
| The real AI on the live site: talking, repairing, checking, ads, front page, new jobs | Works. Most questions take 1 to 4 seconds. When the model is slow, the game asks a second time and takes the first answer. A vague order often gets a wrong repair, a precise one mostly a right one, and that is the game |
| Sound: 3,979 recorded lines, one voice at a time, music without drop-outs in our measurements | Works. A speech recogniser understood nearly all lines. Nobody has listened to all of them yet |
| A file that is missing for a moment, for example while a new version goes live, or no net for some seconds | The page tries again by itself, and never reloads a game that is in use |
| Accessibility scan of the screens (WCAG AA) | No known problems |

**Not tested yet:** Safari and Firefox, how smooth the 3D runs on real phones and graphics cards, and real people.

## What we count

Without names or emails:

| Question | Number | A good sign (a guess, not an industry figure) |
|---|---|---|
| Is the opening good? | Reach Quill's "Fixed!" | 60% of starts |
| Is it worth finishing? | Finish a job | 35% of starts |
| Do they want more? | Start a second job | 25% of finishers |
| Would they tell a friend? | Share the result | 10% of finishers |
| Do they want a bigger version, and would they pay? | The vote after a job, on leaving one, on the way out, or when the free AI runs out. One browser counts once, the results are at `/numbers` | Not agreed yet. The owner reads the votes and decides |

We need about 100 starts before reading anything into them.

## Not in this version

Accounts, payments, certificates, leaderboards, talking to the crew with your own voice, playing with friends, more careers.

## Risks

| Risk | What we do |
|---|---|
| Quill gets it right the first time, so there is nothing to catch | We never sabotage it. You still have to prove it, and the decision is still yours |
| A cheap model writes bad code or plays the client badly | We measure it before choosing. If a call fails, the practice crew answers |
| Curious players read the answers in the public repo | Fine for launch |
| Children play | No accounts, no public chat. Made for ages 13 and up. Schools come later, because laws on children's data differ by country |
