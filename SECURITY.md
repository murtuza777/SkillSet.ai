# Security

## Which version

Only `main`. It goes live by itself after every change, so what you see on the site is what is in the repository.

## How to report

Please do not open a public issue. Open the [Security tab](https://github.com/murtuza777/SkillSet.ai/security) and choose **Report a vulnerability**. Only the owner of the repository and you can read it.

If that button is not there, open an issue that says only "I found a security problem", without any detail, and we will open a private place to talk.

Tell us what somebody could do, how you did it step by step, and what you think it could cost whom. One person looks after this project in free time, so we promise no fixed time. We will tell you what we think, and name you when it is repaired, if you like.

**Please try it on your own computer.** `npm run dev:fake` starts the whole game with a pretend AI, see [CONTRIBUTING.md](CONTRIBUTING.md#set-it-up). On the live site, do not run load tests, do not try to use up the day's money, and do not touch the data of others.

## What we would love to hear about

- **A way out of the locked box.** Code that an AI or a player wrote runs in a worker inside a frame without an origin and without network (`game/box.ts`, `game/kit.ts`). It must never reach the page, the saved game or the internet, and never answer in the name of the checks.
- **A link that harms whoever opens it.** Invented problems can be shared with `?job=`. Everything in them came from an AI and from what a player typed.
- **A way around the money limits.** The money for each question is set aside before it is asked, there are limits for each day, each month and each visitor (`server/ai.ts`, `server/money.ts`). Anything that spends more than that, or uses up everybody's share alone.
- **The owner's page.** `/api/stats` must stay closed without the secret `OWNER_KEY`.
- **A secret that gets out**: the key of the AI, `OWNER_KEY`, or a token of a GitHub workflow. For example through an answer of the AI, a log or a pull request.
- **Data of players.** The card from the start (username, age group, work, and an email if given) is only for the owner. Anything that shows it to somebody else, or keeps anything about a child, we want to know.
- **Changing what other players get**, for example a problem in the pool.

## What protects the game now

- The key of the AI is a secret of the Worker. It is not in the repository, not in the browser, and only goes to the address in `AI_ENDPOINT`. The log keeps the name of an error, never the text around it.
- Money is set aside before each question. There are limits for one visitor, one network, a day and a month, and a "no" writes nothing.
- 240 requests in a minute from one address. Other websites can not use the API.
- The box locks everything it needs before the first line of a mission runs, and a file that breaks out of its own function is not where the key is. We know of no trick that works, but this is not a proof: a result is only as honest as the browser it comes from.
- The owner key can be guessed 20 times a day from one address. Make a long one: `openssl rand -base64 32`.
- Actions are fixed to one commit, install scripts of packages do not run, and only the steps that publish see a token.
- The card of a player goes when they delete it, or a year after they last played. Results are deleted after 180 days, codes of visitors after a day, and words for a job that nobody finished after about two days.

## What is not a security hole

- Cheating in your own browser. The rules run there, the save is yours, and the answers are in this public repository.
- Sending invented results or votes for yourself. They are limited, and we know that they are not exact.
- Making the AI say something silly to you alone.
- The address and the name of the AI model in `wrangler.jsonc`. They are public on purpose. The key is not there.
- Code that eats memory without end in the locked box. It is stopped after some seconds, but on a weak device it can take its own tab down. A refresh brings the game back.
- A missing header or an old package without a way to use it against somebody. A pull request is welcome.
