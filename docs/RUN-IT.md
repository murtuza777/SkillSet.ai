# Run your own SkillSet

For whoever runs the game: the commands, the AI and what it may cost, new problems, publishing, and your numbers. To only try the game on your computer, the three commands in the [README](../README.md#run-it-on-your-computer) are enough.

## Commands

You need Node 22.19 or newer.

| Command | What it does |
|---|---|
| `npm run dev:fake` | The game on http://localhost:3000 with a pretend AI, so every feature works without a key or a bill |
| `npm run dev` | The same with the practice crew instead, which is what players see when the AI is off |
| `npm test` | All tests: rules, puzzles, API, money limits |
| `npm run lint` and `npm run typecheck` | Code checks |
| `npm run preview` | Builds the real site and serves it with the pretend AI on port 8787 |
| `npm run try-model` | Cost for each play, and how well the real model plays Quill |
| `npm run problems` | Lets the model invent problems and proves them. Better started on GitHub, see [below](#fill-the-pool-with-new-problems) |
| `npm run voices` | Records every spoken line that is new and deletes the ones nobody says any more, see `dev/make-voices.mjs`. After new problems were added to the pool: `npm run voices -- --pool https://the-address` |
| `npm run deploy` | Builds, updates the database and puts it live |

## The AI

One model on Microsoft Azure plays Quill and the clients, and invents the problems. Three things turn it on. If one is missing, the practice crew plays and nothing is spent.

| Setting | Where | Meaning |
|---|---|---|
| `AI_ENDPOINT` | `wrangler.jsonc` | The address of your Azure resource, for example `https://my-name.openai.azure.com`. The long address from Azure's sample code works too |
| `AI_MODEL` | `wrangler.jsonc` | The name of the **deployment** in Azure |
| `AZURE_API_KEY` | GitHub secret | The key. It never goes in a file that is committed |

These are optional, and also in `wrangler.jsonc`:

| Setting | Meaning |
|---|---|
| `AI_OPTIONS` | Extra settings for the model as JSON, for example `{"thinking":{"type":"disabled"}}`. This keeps "thinking" models fast and cheap. If the model does not know a setting, the game asks again without it |
| `AI_PRICE_IN`, `AI_PRICE_OUT` | Your model's price in dollars for a million tokens. Every limit in dollars is counted with these, so keep them right |

**The limits** are in `wrangler.jsonc` too. The first one that is reached wins. When it is about money or questions, the practice crew takes over; when it is about new jobs, the ready ones still ring. Days and months are counted in UTC.

| Setting | Now | What it limits |
|---|---|---|
| `AI_DOLLARS_PER_DAY` | $1 | What everybody together may cost in a day |
| `AI_DOLLARS_PER_MONTH` | $10 | What everybody together may cost in a month |
| `AI_DOLLARS_PER_VISITOR` | $0.01 | What one visitor may cost in a day by playing |
| `AI_DOLLARS_TO_INVENT` | $0.01 | What new jobs for one visitor may cost in a day |
| `AI_CALLS_PER_VISITOR` | 40 | Questions one visitor may ask in a day |
| `AI_ANSWERS_KEPT` | 3 | How many answers are kept for the same papers without typed words. After that one of them is drawn, and it costs nothing. 0 keeps none |
| `MISSIONS_PER_VISITOR` | 2 | Jobs one visitor may order in a day with "Make your own job" |
| `FRESH_PER_VISITOR` | 1 | New jobs the AI invents in a day for one visitor, while they play |

Keep all of them. Without a limit in dollars, or with one that is not a number, the AI stays off. What a game costs, how the limits work together and what they do not count is in [COSTS.md](COSTS.md).

**The real AI on your own computer:** make a file `.dev.vars` in the main folder. Git ignores it, so nothing of it gets into a commit. What stands there wins over `wrangler.jsonc`:

```bash
AI_ENDPOINT=https://my-name.openai.azure.com
AI_MODEL=my-deployment
AI_API_KEY=your-key
AI_PRICE_IN=0.30
AI_PRICE_OUT=1.20
```

Put in the prices of your own model, then start `npm run dev`. From then on the game on your computer spends real money, up to the limits above. It counts on its own and does not see what the live site has spent.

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

New problems have no voices yet. `npm run voices -- --pool https://the-address` records them. It needs the Kokoro model on your computer, see the top of `dev/make-voices.py`.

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
SITE_URL=https://your-address npm run deploy
```

`SITE_URL` is the address in the picture of shared links. Without it, they show the picture of our site.

**Another address or account?** Change `name` in `wrangler.jsonc`, and set the GitHub variable `SITE_URL` to the new address, so that the test after publishing and the picture of shared links use it. In a new account, run `npx wrangler d1 create skillset-ai-db` and put its id in `wrangler.jsonc`.

## Your numbers

Open `/numbers` on your own address, for example https://skillset-ai-web.mdmurtuzaali777.workers.dev/numbers, and type your key. No link in the game leads there. It shows the votes for a bigger version, starts, finishes, shares, where people stop, notes, and what the AI has cost each day. It needs the secret `OWNER_KEY`: in GitHub as above, or from your own computer with `npx wrangler secret put OWNER_KEY`. Without that secret the page stays closed.

The same as plain data:

```bash
curl -H "Authorization: Bearer YOUR_OWNER_KEY" https://skillset-ai-web.mdmurtuzaali777.workers.dev/api/stats
```

What the numbers should tell you is in [PLAN.md](PLAN.md#what-we-count).

## Picture quality

It follows the device, and goes down by itself when a device is slow. To look at one yourself, open the site with `?world=high`, `mid`, `low`, `still` or `off`.
