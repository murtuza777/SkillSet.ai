# SkillSet

**The AI does the work. You make the calls.**

A free browser game about the skills that still matter when AI can do the work: finding the real problem, briefing an AI well, catching its mistakes, deciding, and explaining it to people. You run a small software studio at night with three AI agents. They are fast, friendly and sometimes wrong. No code needed, no sign-up.

![The studio at night](docs/screens/start.webp)

| The town | Checking the work | You caught it |
|---|---|---|
| ![The town](docs/screens/town.webp) | ![The desk](docs/screens/desk.webp) | ![Comic scene](docs/screens/caught.webp) |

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
| `npm run try-model` | Cost for each play, and how well a real model plays Quill |
| `npm run deploy` | Builds, updates the database and puts it live |

## Choosing the AI

The AI is `off` until you choose one. All settings are in `wrangler.jsonc`:

| Setting | Meaning |
|---|---|
| `AI_PROVIDER` | `off`, `workers-ai` (Cloudflare, no key), `anthropic`, or `openai` (any service with the same API: Gemini, Groq, DeepSeek, OpenRouter, OpenAI) |
| `AI_MODEL` | The model's exact name |
| `AI_BASE_URL` | Only for `openai`. For example `https://generativelanguage.googleapis.com/v1beta/openai` |
| `AI_OPTIONS` | Only for `openai`. Extra settings as JSON, for example `{"reasoning_effort":"low"}` |
| `AI_PRICE_IN`, `AI_PRICE_OUT` | Dollars for a million tokens. The daily limit is counted with these, so keep them right |
| `AI_DOLLARS_PER_DAY` | The most it may spend in a day (UTC). After that, the practice crew plays |
| `AI_CALLS_PER_VISITOR`, `MISSIONS_PER_VISITOR` | Limits for one visitor in a day |

The key is a secret and never goes in a file:

```bash
npx wrangler secret put AI_API_KEY
```

Compare models before you choose. This lets a model solve all nine puzzles and invent three jobs, and our own checks decide if its code works. Put the key in your shell first, as `AI_API_KEY`:

```bash
AI_PROVIDER=openai AI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai AI_MODEL=gemini-2.5-flash-lite AI_PRICE_IN=0.10 AI_PRICE_OUT=0.40 npm run try-model
```

## Put it live

It is one Cloudflare Worker and one D1 database, made to fit the free plan.

1. In GitHub, open Settings, Secrets and variables, Actions. Add `CLOUDFLARE_API_TOKEN` (made from Cloudflare's "Edit Cloudflare Workers" template, plus "D1: Edit") and `CLOUDFLARE_ACCOUNT_ID`.
2. Add a variable `SITE_URL` with the address of the site, so shared links show the picture.
3. If you use another Cloudflare account, run `npx wrangler d1 create skillset-ai-db` and put the new id in `wrangler.jsonc`.
4. Merge to `main`. The deploy job updates the database and publishes the site. Without the two secrets it stops with a warning and changes nothing.

To see your numbers, set a long random secret with `npx wrangler secret put OWNER_KEY` and ask:

```bash
curl -H "Authorization: Bearer YOUR_OWNER_KEY" https://YOUR-SITE/api/stats
```

## Where things are

| Folder | What is in it |
|---|---|
| `game/` | The rules, puzzles, scoring and the locked box. No React, no network |
| `game/families/` | One file for each type of problem: the client's app, causes, fixes and checks |
| `game/skins.ts` | The people and places of our own jobs |
| `ui/`, `app/` | The screens and styles |
| `server/` | The API: AI switchboard, prompts, limits, results |
| `d1/migrations/` | The database |
| `dev/` | The pretend AI and the model comparison |
| `test/` | Tests, with robot players |
| `public/art/` | Ready-made pictures. Sources are in `docs/design/source` |

**To add a job:** add people and words to `game/skins.ts`. **To add a type of problem:** add a file to `game/families/`. The tests prove it before anyone plays it.

## Privacy

The game is saved on the player's device. The server keeps anonymous results, the jobs people make, and the notes they send. No accounts, cookies or trackers. The full list is on the site under "How it works and what we keep".

## Licence

Apache 2.0, see [LICENSE](LICENSE). The characters and buildings are based on [KayKit](https://github.com/KayKit-Game-Assets) models (CC0). The fonts are open licence.
