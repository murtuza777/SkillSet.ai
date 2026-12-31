# SkillSet

**Practice AI-native skills in a real-world simulation.**

SkillSet is a simulation where you run a studio with AI agents, solve realistic problems for clients, and learn the skills school doesn't teach: directing AI, checking its work and making the call.

**[Start the simulation](https://skillset-ai-web.mdmurtuzaali777.workers.dev)**. Free, in your browser. No password, no download, no code needed.

[![CI](https://github.com/murtuza777/SkillSet.ai/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/murtuza777/SkillSet.ai/actions/workflows/ci.yml)
[![Deploy](https://github.com/murtuza777/SkillSet.ai/actions/workflows/deploy.yml/badge.svg?branch=main)](https://github.com/murtuza777/SkillSet.ai/actions/workflows/deploy.yml)
[![Licence: Apache 2.0](https://img.shields.io/badge/licence-Apache%202.0-blue)](LICENSE)

[![The first screen: a studio in a small town at night, a yellow van in front of it, and the words "Practice AI-native skills in a real-world simulation."](docs/screens/start.webp)](https://skillset-ai-web.mdmurtuzaali777.workers.dev)

## Why it exists

Schools teach theory. Jobs now need people who can work with AI. You can't learn that from a course, you learn it by doing the work.

Pilots train in a simulator before they fly. We wanted one for working with AI.

## The six skills

| Skill | What you practice |
|---|---|
| **Frame** | Turn a vague problem into a clear question |
| **Delegate** | Decide what the AI should do, and brief it well |
| **Check** | Find what is wrong in work that looks finished |
| **Decide** | Make the call and own the result |
| **Explain** | Tell the client the truth in plain words |
| **On your own** | Do one key part with no AI at all |

Every step says which skill it trains. At the end of almost every job you get a skill report, and every line in it points at something you did. It is practice, not a certificate: nobody has measured yet how much people learn from it.

## How a job goes

You run a small studio in a 3D town. The phone rings: a shop or a company has a problem. Your three AI agents are fast, friendly and sometimes wrong, and you answer for the result.

| 1. Ask what happened | 2. Make it go wrong yourself | 3. Brief the AI, then check its work |
|---|---|---|
| ![A client stands at his door, and you can ask four questions](docs/screens/client.webp) | ![The machine shows 18 coins where 22 are right](docs/screens/machine.webp) | ![After the repair the machine says 22 coins, and there is a sign: Fixed!](docs/screens/check.webp) |

| 4. Do one part with no AI | 5. Decide who gets it first | 6. One month later: did it hold? |
|---|---|---|
| ![A power cut: point at the step that breaks](docs/screens/dark.webp) | ![42,000 of 4,200,000 people have the new version](docs/screens/release.webp) | ![The bug is still in the jar](docs/screens/caught.webp) |

Between the last two pictures you write to the client: what happened, in plain and true words.

Pick a career. You can change it at any time.

| Career | What the AI does | What you do |
|---|---|---|
| **Programming** | Builds and repairs apps | Prove that "fixed" is really fixed |
| **Marketing** | Writes ads and runs campaigns | Catch what is wrong before everybody sees it |
| **Business** | Counts, plans and gives advice | Find the number that lies |

Small shops call first. Do good work and bigger companies hear about you, up to world companies, where one mistake reaches millions of people. Only there you let a few people try the repair first (picture 5).

New here? Press **Watch how to play** on the first screen. It is a short film of the simulation itself. Later the same film is behind **Guide** at the top, and opens at the step you are in. You can read it too.

## What is special

- **The AI's mistakes are real.** When the AI repairs something, nobody tells it to fail. It is told to be quick and sure of itself, and it only knows what you gave it. In the jobs that it made up itself, a brief with nothing but the client's guess gets no repair at all. The very first repair, in the opening, is prepared. One job is different: in Walt's cinema ad we ask the AI to make things up, and you have to find them.
- **The problems are realistic, and most are new.** An AI invents the companies and what goes wrong there, and plain code proves each of these problems before you play it. A few in town are written by hand. Every company is made up.
- **The code really runs.** The client's app and the AI's repair run in a locked box in your browser, without network and without access to the page. Plain code reads the result, so no AI decides if your repair works.
- **Everybody has a voice.** The lines we wrote are recorded ahead of time, so nothing is generated for them while you play.
- **No password.** You fill in one card at the start: username, age group, what you do, and an email if you like. Your game is saved on your own device.
- **It works without an AI key.** If the AI is off or a limit for its cost is reached, a practice crew with fixed answers takes over, and the game says so.

## Run it on your computer

You need [Node](https://nodejs.org) 22.19 or newer. You need no key and no account.

```bash
git clone https://github.com/murtuza777/SkillSet.ai.git
cd SkillSet.ai
npm install
npm run dev:fake
```

Then open http://localhost:3000. `dev:fake` plays with a pretend AI: every feature works, and nothing costs money. It uses the ports 3000 and 8787.

To connect a real AI, fill the pool with problems or publish your own copy, read [docs/RUN-IT.md](docs/RUN-IT.md).

## How it is built

[CONTRIBUTING.md](CONTRIBUTING.md) explains the code, [docs/COSTS.md](docs/COSTS.md) what a game costs.

```mermaid
flowchart LR
  subgraph Browser
    UI["Screens: words, choices, sound"]
    WORLD["Live 3D world"]
    RULES["Game rules: plain code"]
    BOX["Locked box: runs the client's app and the checks"]
  end
  subgraph Worker["One Cloudflare Worker"]
    API["Small API with money limits"]
    DB[("Database")]
  end
  AI["One AI model on Azure"]
  UI -->|what to show| WORLD
  UI --> RULES
  RULES --> BOX
  UI --> API
  API --> DB
  API --> AI
```

The site is plain files, made with [Next.js](https://nextjs.org) and React. The world is [three.js](https://threejs.org). The API is a [Cloudflare Worker](https://developers.cloudflare.com/workers/) with [Hono](https://hono.dev) and a D1 database.

| Folder | What is in it |
|---|---|
| `game/` | The rules, puzzles, scoring and the locked box. No React, no network |
| `world/` | The 3D world: town, van, studio, crew, machine, bugs, camera |
| `ui/`, `app/` | Everything made of words: talk, choices, papers, sound, styles |
| `server/` | The API: the AI, its prompts, limits, results |
| `d1/migrations/` | The database |
| `dev/` | The pretend AI, and the tools that make problems, voices, music and models |
| `test/` | Tests, with robot players |
| `public/` | Models, voices, music, photos and the guide film |
| `docs/` | How it works, how to run it, and the research. Start at [docs/README.md](docs/README.md) |

## Help us

You do not have to write code. A good idea for a mistake that an AI makes at work is one line in one file. [CONTRIBUTING.md](CONTRIBUTING.md) shows how, and how to add a whole problem by hand.

- A problem in the game is wrong, or something is broken? [Open an issue](https://github.com/murtuza777/SkillSet.ai/issues/new/choose).
- Found a security hole? Please report it privately, see [SECURITY.md](SECURITY.md).
- Be kind: [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
- What changed lately: [CHANGELOG.md](CHANGELOG.md).

## Privacy

The game is saved on the player's device. The server keeps the card from the start (username, age group, work and, if given, an email), the results of each game, the problems the AI invents, and the votes and notes people send. No card, results or votes are kept of players under 13, and nobody under 16 is asked for an email. Every player can delete their card on the page linked below. No passwords, cookies or trackers. What players type to the crew goes to the AI model on Azure and is not stored by us. One thing is different: the words typed for "Make your own job" are saved with that job, and anybody who has its link can open it. To count the limits we keep a code made from the internet address. It changes every day. The full list is on the site under ["How it works and what we keep"](https://skillset-ai-web.mdmurtuzaali777.workers.dev/about).

## Licence and credits

The code is [Apache 2.0](LICENSE).

People, houses and streets are based on [KayKit](https://github.com/KayKit-Game-Assets) models by Kay Lousberg (CC0). The voices are made with [Kokoro](https://github.com/hexgrad/kokoro), an open text to speech model. They are not real people. The robots, the machine, the bugs, the dog, the music and the sounds are made in code, in this repository. The full list is in [docs/CREDITS.md](docs/CREDITS.md).
