# SkillSet

**The AI does the work. You make the calls.**

A free 3D browser game about the skills that still matter when AI can do the work: finding the real problem, briefing an AI well, catching its mistakes, deciding, and explaining it to people. You drive through a town at night, visit people whose apps, reports and ads misbehave, and run a small studio with three AI agents. They are fast, friendly and sometimes wrong. When you prove it, the bug climbs out of the machine and you put it in a jar. No code needed, no sign-up.

![The studio at night](docs/screens/start.webp)

| Drive to a job | Meet the client | Make it go wrong |
|---|---|---|
| ![The town at night](docs/screens/town.webp) | ![Mina and her dog](docs/screens/client.webp) | ![The machine](docs/screens/machine.webp) |

| The power cut | You found it | Your bugs in jars |
|---|---|---|
| ![One step without AI](docs/screens/dark.webp) | ![The bug has a name](docs/screens/caught.webp) | ![The shelf](docs/screens/shelf.webp) |

**Play it:** https://skillset-ai-web.mdmurtuzaali777.workers.dev

| Field | Job | What you learn to catch |
|---|---|---|
| **Apps** | Rosa, Theo and Mina | Code that says "fixed" and is not |
| **Numbers** | June's ice cream kiosk | A confident report built on a wrong count |
| **Words** | Walt's cinema, The Lantern | A lovely ad that promises things nobody can keep |
| **Design** | The Harbour Post | A page that looks good and fails its readers |

| Numbers: June's kiosk | Words: Walt's cinema |
|---|---|
| ![June next to a giant ice cream](public/world/client-june.webp) | ![The Lantern with its letter board](public/world/marquee.webp) |

New here? Sana and Scout show you what to do in your first job, and "What do I do?" (or "Help" on a phone) is always at the top.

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
| `npm run voices` | Records every spoken line that is new and deletes the ones nobody says any more, see `dev/make-voices.mjs` |
| `npm run deploy` | Builds, updates the database and puts it live |

## The AI

One model on Microsoft Azure plays Quill and the clients, and invents new jobs. Three things turn it on. If one is missing, the practice crew plays and nothing is spent.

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
| `AI_CALLS_PER_VISITOR`, `MISSIONS_PER_VISITOR` | Limits for one visitor in a day |

**How good is a model at this game?** This lets it solve all twelve puzzles and invent three jobs. Our own checks decide if its code works, and it prints the real cost. Put the key in your shell first, as `AI_API_KEY`:

```bash
AI_ENDPOINT=https://my-name.openai.azure.com AI_MODEL=my-deployment AI_PRICE_IN=0.30 AI_PRICE_OUT=1.20 npm run try-model
```

Without a key, `npm run try-model` works out what a play costs at any price.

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

**Your numbers** (starts, finishes, shares, votes and notes):

```bash
curl -H "Authorization: Bearer YOUR_OWNER_KEY" https://skillset-ai-web.mdmurtuzaali777.workers.dev/api/stats
```

## Where things are

| Folder | What is in it |
|---|---|
| `game/` | The rules, puzzles, scoring and the locked box. No React, no network |
| `game/families/` | One file for each type of problem: the client's app, causes, fixes and checks |
| `game/skins.ts` | The people and places of our own jobs |
| `game/fields.ts` | The four fields, and which jobs belong to them |
| `game/ad*.ts`, `ui/ad/` | Walt's job: the ad, its readers and the score |
| `ui/guide/` | The guide for new players |
| `world/` | The live 3D world: town, van, studio, crew, the machine, the bugs, the camera. Plain [three.js](https://threejs.org), no React inside |
| `ui/`, `app/` | Everything made of words: talk, choices, papers, sound, styles |
| `server/` | The API: Azure model, prompts, limits, results |
| `d1/migrations/` | The database |
| `dev/` | The pretend AI, the model test, the live-site test, `pack-models.mjs`, which packs the 3D models, `make-music.mjs`, which plays the music once and saves it for the game, and `make-voices`, which records the voices |
| `test/` | Tests, with robot players |
| `public/models/` | The packed 3D models, about 1 MB together |
| `public/world/` | Photos of the 3D world, for people whose browser has no 3D |

**To add a job:** add people and words to `game/skins.ts`. **To add a type of problem:** add a file to `game/families/`. The tests prove it before anyone plays it.

**How the two halves talk:** the screens say what should be seen (`setStage({ place, shot, machine, bug })` in `world/stage.ts`), and the world shows it. The world never decides anything about the game.

**The picture quality** follows the device, and goes down by itself when a device is slow. To look at one yourself, open the site with `?world=high`, `mid`, `low`, `still` or `off`.

## Privacy

The game is saved on the player's device. The server keeps anonymous results, the jobs people make, and the notes they send. No accounts, cookies or trackers. What players type to the crew goes to the AI model on Azure and is not stored by us. The full list is on the site under "How it works and what we keep".

## Licence

Apache 2.0, see [LICENSE](LICENSE). The people, houses and streets are based on [KayKit](https://github.com/KayKit-Game-Assets) models (CC0). The voices are recorded ahead of time with [Kokoro](https://github.com/hexgrad/kokoro), an open text to speech model (Apache 2.0). They are not real people. The three robots, the machine, the bugs, the dog, the music and the sounds are made in code, in this repository. The fonts are open licence.
