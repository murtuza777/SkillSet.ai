# SkillSet

**The AI does the work. You make the calls.**

A free 3D browser game about the skills that still matter when AI can do the work: finding the real problem, briefing an AI well, catching its mistakes, deciding, and explaining it to people. You run a small studio at night with three AI agents. The phone rings: a shop, a company or a world company has a problem. Nobody knows which one comes next, because an AI invents them. Your agents are fast, friendly and sometimes wrong. When you prove it, the bug climbs out of the machine and you put it in a jar. No code needed, no sign-up.

![The studio at night](docs/screens/start.webp)

| Drive to a job | Meet the client | Make it go wrong |
|---|---|---|
| ![The town at night](docs/screens/town.webp) | ![Mina and her dog](docs/screens/client.webp) | ![The machine](docs/screens/machine.webp) |

| The power cut | You found it | Who gets it first? |
|---|---|---|
| ![One step without AI](docs/screens/dark.webp) | ![The bug has a name](docs/screens/caught.webp) | ![Two million people wait for the new version](docs/screens/release.webp) |

**Play it:** https://skillset-ai-web.mdmurtuzaali777.workers.dev

**Pick what you want to get good at:**

| Career | What the AI does | What you learn |
|---|---|---|
| **Programming** | Builds and repairs apps | To prove that "fixed" is really fixed |
| **Marketing** | Writes ads and runs campaigns | To catch what is wrong before everybody sees it |
| **Business** | Counts, plans and gives advice | To find the number that lies |

**Then get noticed.** You start with small shops. Do good work and somebody tells a mid-size company about you. Do more, and world companies call, where one mistake reaches millions of people, two people tell you opposite things, and you decide who gets your work first: one in a hundred, one in ten, or everybody. Bad work costs you your good name, but shops always call again.

**There is no list of levels.** Who calls, when and with what problem is drawn at random. The AI invents the companies and their problems, before you play and while you play, and plain code proves each one before you see it. Every company in the game is made up.

New here? Press **Guide**, on the first screen or at the top. It opens a short film of the game itself that explains everything, and it starts at the step you are in. Who would rather read can read.

- **What it is and why:** [docs/IDEA.md](docs/IDEA.md)
- **How the game works, costs, tests, launch:** [docs/PLAN.md](docs/PLAN.md)
- **The research behind it:** [docs/reports](docs/reports)

## Run it on your computer

You need Node 22.18 or newer.

```bash
npm install
```

With a pretend AI, so every feature works without a key or a bill:

```bash
npm run dev:fake
```

Then open http://localhost:3000. `npm run dev` starts it with the practice crew instead, which is what players see when the AI is off.

| Command | What it does |
|---|---|
| `npm test` | All tests: rules, puzzles, API, money limits |
| `npm run lint` and `npm run typecheck` | Code checks |
| `npm run preview` | Builds the real site and serves it with the pretend AI on port 8787 |
| `npm run try-model` | Cost for each play, and how well the real model plays Quill |
| `npm run problems` | Lets the model invent problems and proves them. Better started on GitHub, see below |
| `npm run voices` | Records every spoken line that is new and deletes the ones nobody says any more, see `dev/make-voices.mjs`. After new problems were added to the pool: `npm run voices -- --pool https://the-address` |
| `npm run deploy` | Builds, updates the database and puts it live |

## The AI

One model on Microsoft Azure plays Quill and the clients, and invents the problems. Three things turn it on. If one is missing, the practice crew plays and nothing is spent.

| Setting | Where | Meaning |
|---|---|---|
| `AI_ENDPOINT` | `wrangler.jsonc` | The address of your Azure resource, for example `https://my-name.openai.azure.com`. The long address from Azure's sample code works too |
| `AI_MODEL` | `wrangler.jsonc` | The name of the **deployment** in Azure |
| `AZURE_API_KEY` | GitHub secret | The key. It never goes in a file |

These are optional, and also in `wrangler.jsonc`:

| Setting | Meaning |
|---|---|
| `AI_OPTIONS` | Extra settings for the model as JSON, for example `{"thinking":{"type":"disabled"}}`. This keeps "thinking" models fast and cheap. If the model does not know a setting, the game asks again without it |
| `AI_PRICE_IN`, `AI_PRICE_OUT` | Your model's price in dollars for a million tokens. The daily limit is counted with these, so keep them right |
| `AI_DOLLARS_PER_DAY` | The most it may spend in a day (UTC). After that, the practice crew plays |
| `AI_CALLS_PER_VISITOR` | How many questions one visitor may ask in a day |
| `MISSIONS_PER_VISITOR` | How many jobs one visitor may order with "Make your own job" in a day |
| `FRESH_PER_VISITOR` | How many brand-new problems the AI invents for one visitor in a day, while they play |

**How good is a model at this game?** This lets it solve every puzzle that comes with the game. Our own checks decide if its code works, and it prints the real cost. Put the key in your shell first, as `AI_API_KEY`:

```bash
AI_ENDPOINT=https://my-name.openai.azure.com AI_MODEL=my-deployment AI_PRICE_IN=0.30 AI_PRICE_OUT=1.20 npm run try-model
```

Without a key, `npm run try-model` works out what a play costs at any price.

### Fill the pool with new problems

The game keeps a pool of invented problems in its database, so that a call always has something new behind it. To add more, open Actions, **Make problems**, and choose "Run workflow". You say how many good ones you want, how much the run may cost, and if you like, which kind (`marketing/mid,big`). It runs only when you start it, and all runs together stop at $5. To allow more, change `ALL_DOLLARS` in `.github/workflows/problems.yml`.

Each problem has to pass all of this before it gets in:

1. The complaint really happens in the broken machine.
2. The quick fix looks right and fails a later check. The right fix passes every check.
3. The real model can solve it with the right clue, and not without it.
4. A second reading checks that the story, the clue and the letter say what the machine really does.

About one try in three survives. **Read the new ones anyway**, they are printed at the end of the run. To take a weak one out, start the workflow with its id under "drop".

## Put it live

The game is one Cloudflare Worker (`skillset-ai-web`) and one D1 database, made to fit the free plan. **Every push to `main` tests it, builds it, updates the database, publishes it and then tries the live site.**

It needs these secrets in GitHub, under Settings, Secrets and variables, Actions:

| Secret | What it is |
|---|---|
| `CLOUDFLARE_API_TOKEN` | From [Cloudflare](https://dash.cloudflare.com/profile/api-tokens): the "Edit Cloudflare Workers" template, plus the permission "Account, D1, Edit" |
| `AZURE_API_KEY` | The key of your Azure resource |
| `OWNER_KEY` | Optional. A long random text that opens your numbers |
| `CLOUDFLARE_ACCOUNT_ID` | Only if the token can see more than one account |

After adding or changing a secret, open Actions, Deploy, and choose "Run workflow".

You can also publish from your own computer, if Wrangler is signed in there. Set the key once with `npx wrangler secret put AI_API_KEY`, then:

```bash
npm run deploy
```

**Another address or account?** Change `name` in `wrangler.jsonc`, and set the GitHub variable `SITE_URL` to the new address, so shared links show the picture. In a new account, run `npx wrangler d1 create skillset-ai-db` and put its id in `wrangler.jsonc`.

**Your numbers** (votes for a bigger version, starts, finishes, where people stop, notes, and what the AI cost each day) are at `/numbers`, for example https://skillset-ai-web.mdmurtuzaali777.workers.dev/numbers. No link leads there. It asks for your `OWNER_KEY`. The same as JSON:

```bash
curl -H "Authorization: Bearer YOUR_OWNER_KEY" https://skillset-ai-web.mdmurtuzaali777.workers.dev/api/stats
```

## Where things are

| Folder | What is in it |
|---|---|
| `game/` | The rules, puzzles, scoring and the locked box. No React, no network |
| `game/case.ts` | Turns a problem that is only data into a job. All invented problems use it |
| `game/cases/` | Our own problems of this kind, and 15 invented ones that come with the game, for when the database or the AI is away |
| `game/families/` | Rosa, Theo, Mina and June: the client's app, causes, fixes and checks |
| `game/calls.ts`, `game/trust.ts` | Who calls and when, and your good name |
| `game/fields.ts` | The three careers |
| `game/vote.ts`, `ui/vote/` | The question if people want a bigger version: when it may come up, and the card |
| `game/ad*.ts`, `ui/ad/` | Walt's job: the ad, its readers and the score |
| `ui/guide/` | The guide for new players: a film (`public/guide/`), and the same in words |
| `world/` | The live 3D world: town, van, studio, crew, the machine, the bugs, the camera. Plain [three.js](https://threejs.org), no React inside |
| `ui/`, `app/` | Everything made of words: talk, choices, papers, sound, styles |
| `server/` | The API: Azure model, prompts, limits, results. `case-job.ts` tells the AI how to invent a problem |
| `d1/migrations/` | The database |
| `dev/` | The pretend AI, the model test, the problem maker, the live-site test, `pack-models.mjs`, which packs the 3D models, `make-music.mjs`, which plays the music once and saves it for the game, and `make-voices`, which records the voices |
| `test/` | Tests, with robot players |
| `public/models/` | The packed 3D models, about 1 MB together |
| `public/world/` | Photos of the 3D world, for people whose browser has no 3D |

**To add a problem of your own:** copy a file in `game/cases/`. It has a chain of small steps, one of them broken, and the words around it. The tests prove it before anyone plays it.

**How the two halves talk:** the screens say what should be seen (`setStage({ place, shot, machine, bug })` in `world/stage.ts`), and the world shows it. The world never decides anything about the game.

**The picture quality** follows the device, and goes down by itself when a device is slow. To look at one yourself, open the site with `?world=high`, `mid`, `low`, `still` or `off`.

## Privacy

The game is saved on the player's device. The server keeps anonymous results, the problems the AI invents, and the votes and notes people send. No accounts, cookies or trackers. What players type to the crew goes to the AI model on Azure and is not stored by us. The full list is on the site under "How it works and what we keep".

## Licence

Apache 2.0, see [LICENSE](LICENSE). The people, houses and streets are based on [KayKit](https://github.com/KayKit-Game-Assets) models (CC0). The voices are recorded ahead of time with [Kokoro](https://github.com/hexgrad/kokoro), an open text to speech model (Apache 2.0). They are not real people. The three robots, the machine, the bugs, the dog, the music and the sounds are made in code, in this repository. The fonts are open licence.
