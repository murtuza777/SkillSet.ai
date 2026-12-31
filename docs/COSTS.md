# What a game costs, and what stops it

Measured on the live site on 31 December 2026, with DeepSeek V4.1 Flash on Azure, counted at $0.30 for a million tokens in and $1.20 out. **Check these two prices against your own Azure bill**, because every limit is counted with them (`AI_PRICE_IN` and `AI_PRICE_OUT` in `wrangler.jsonc`).

| What the AI does | Tokens in | Tokens out | Dollars |
|---|---|---|---|
| Quill repairs the machine once | 650 to 850 | 130 to 190 | 0.0004 |
| A client answers a question of your own | 530 to 690 | 10 to 40 | 0.0002 |
| Ledger understands a check in your own words | 190 | 7 | 0.0001 |
| The client reads your letter | 350 | 40 | 0.0002 |
| Inventing a new job, with its repairs and its second reading | about 12,000 | about 5,000 | about 0.01 |

**One full game round costs about a tenth of a cent**: one or two repairs and a few questions. Somebody who uses all power on repairs and asks everything in their own words gets to about $0.004. Voices, 3D, the ready jobs and the practice crew cost nothing.

Inventing is the expensive part, ten times a whole game. So it only starts for people who have finished a job, and once a day.

## The limits

All of them are in `wrangler.jsonc`. The first one that is reached wins.

| Setting | Now | What it means |
|---|---|---|
| `AI_DOLLARS_PER_VISITOR` | $0.02 a day | One invented job, one job of their own, and some games. A visitor is one home or phone connection |
| `AI_CALLS_PER_VISITOR` | 40 a day | A second guard, against somebody who sends many tiny questions |
| `FRESH_PER_VISITOR` | 1 a day | New jobs that the AI invents while somebody plays |
| `MISSIONS_PER_VISITOR` | 1 a day | "Make your own job" |
| `AI_DOLLARS_PER_DAY` | $1 | Everybody together. Inventing stops at half of it, so the rest is for playing |
| `AI_DOLLARS_PER_MONTH` | $10 | Everybody together. **The most you can lose in a month**, whatever happens |

The money is set aside before a call and given back after it, so a thousand players at the same moment can't go over the limits for a day or a month.

**After a limit the game goes on.** The practice crew with fixed answers takes over, the ready jobs still ring, and the game says so. It never shows an error and never asks for money.

A visitor is known by a one-way code of their address that changes every day. People behind one address, such as a school class, share one visitor's part. Somebody who changes their address gets a new one. That is why the limits for a day and a month exist.
