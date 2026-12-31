# What a game costs, and what stops it

Measured on the live site on 31 December 2026, with DeepSeek V4.1 Flash on Azure, counted at $0.30 for a million tokens in and $1.20 out. **Check these two prices against your own Azure bill**, because every limit is counted with them (`AI_PRICE_IN` and `AI_PRICE_OUT` in `wrangler.jsonc`).

| What the AI does | Tokens in | Tokens out | Dollars |
|---|---|---|---|
| Quill repairs the machine once | 650 to 850 | 130 to 190 | 0.0004 |
| A client answers a question of your own | 530 to 690 | 10 to 40 | 0.0002 |
| Ledger understands a check in your own words | 190 | 7 | 0.0001 |
| The client reads your letter | 350 | 40 | 0.0002 |
| Inventing a new job, with its second reading | 9,700 to 12,900 | 2,800 to 3,000 | 0.006 to 0.008 |

**One full game round costs about a tenth of a cent**: one or two repairs and a few questions. Somebody who uses all power on repairs and asks everything in their own words gets to about $0.004. Voices, 3D, the ready jobs and the practice crew cost nothing.

The last line comes from three real jobs. A machine that has to be repaired first costs a little more, so we count with a cent.

Inventing is the expensive part, up to ten times a whole game. So it only starts for people who have finished a job, and once a day.

## The limits

All of them are in `wrangler.jsonc`. The first one that is reached wins.

| Setting | Now | What it means |
|---|---|---|
| `AI_DOLLARS_PER_VISITOR` | $0.01 a day | Playing: about ten games. A visitor is one home or phone connection. Below $0.002 a repair is too dear to start |
| `AI_DOLLARS_TO_INVENT` | $0.03 a day | New jobs for one visitor, apart from playing, so nobody loses their questions to them |
| `AI_CALLS_PER_VISITOR` | 40 a day | A second guard, against somebody who sends many tiny questions |
| `FRESH_PER_VISITOR` | 1 a day | New jobs that the AI invents while somebody plays |
| `MISSIONS_PER_VISITOR` | 2 a day | "Make your own job" |
| `AI_DOLLARS_PER_DAY` | $1 | Everybody together. At half of it the AI stops inventing on its own, so the rest is for playing and for jobs that somebody asks for |
| `AI_DOLLARS_PER_MONTH` | $10 | Everybody together. **The most the game spends in a month.** At half of it the AI stops inventing on its own here too |

The worst case is set aside before a call, and what is left is given back after it, so a thousand players at the same moment can't go over the limits for a day or a month. A call that breaks off counts in full there, because Azure may charge for it. The visitor does not pay for that, up to a point: with everything that is set aside or broken, one visitor can take five times their own part from the day, and no more. That is $0.05 for playing and $0.15 for new jobs.

Two things are not counted: `npm run try-model` and the action "Make problems", which has a limit of its own. So set a budget with an alert in Azure too (Cost Management, then Budgets).

**After a limit the game goes on.** The practice crew with fixed answers takes over, and the ready jobs still ring. The town, the envelope for Quill and "Make your own job" say so. It never asks for money. The page asks again after a minute, and then less and less often, so nobody has to reload it after midnight.

A visitor is known by a one-way code of their address that changes every day. People behind one address, such as a school class, share one visitor's part. Somebody who changes their address gets a new one. That is why the limits for a day and a month exist.

## Cloudflare, when many people come

The site itself is plain files, and those are free without a limit. Only the small API counts. These are the free limits for a day, with what we count for one player who finishes a job:

| Free for a day | One player | Enough for about |
|---|---|---|
| 100,000 requests to the Worker | 23 | 15,000 visitors |
| 100,000 written rows in the database | 70 | 7,000 visitors |

The visitors are a guess: most people look and leave, about one in seven finishes a job. After the database limit the game goes on with the practice crew and the problems in the code, but results are lost until midnight UTC, and a vote only arrives when that player comes back. So look at `/numbers` on a big day. With [Workers Paid](https://developers.cloudflare.com/workers/platform/pricing/), from $5 a month, 50,000 visitors on one day fit.
