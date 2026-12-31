# How to help

Thank you for looking. You do not need to be a programmer: a mistake you have really seen an AI make at work is worth a lot here.

- [Set it up](#set-it-up)
- [Tests and checks](#tests-and-checks)
- [Good first ideas](#good-first-ideas)
- [Add a kind of mistake (one line)](#add-a-kind-of-mistake-one-line)
- [Add a problem by hand](#add-a-problem-by-hand)
- [Add or change a spoken line](#add-or-change-a-spoken-line)
- [Add a shop](#add-a-shop)
- [Add a career](#add-a-career)
- [Where things are](#where-things-are)
- [How we write](#how-we-write)
- [How a change gets in](#how-a-change-gets-in)

## Set it up

You need Node 22.19 or newer. Wrangler, the tool of Cloudflare, does not start with an older one.

```bash
git clone https://github.com/murtuza777/SkillSet.ai.git
cd SkillSet.ai
npm install
npm run dev:fake
```

Open http://localhost:3000. You need no key, no Cloudflare account and no Azure account. The database is a file on your computer, in `.wrangler/`.

| Command | Who plays the AI |
|---|---|
| `npm run dev:fake` | A pretend AI (`dev/fake-ai.ts`). Every feature works, also inventing jobs, and the answers are always the same kind |
| `npm run dev` | The practice crew with fixed answers. This is what players see when the AI is off |

Both use the ports 3000 (the site) and 8787 (the API).

No 3D on your computer, or it is slow? Add `?world=still` or `?world=off` to the address.

**To start over**, delete the site's data in your browser: the whole saved game is there.

## Tests and checks

This is what GitHub runs for every pull request. Run it before you open one:

```bash
npm run lint
npm run build
npm run typecheck
npm test
```

While you work, one file is faster:

```bash
npx vitest run --project game test/unit/cases.test.ts
```

`--project game` are the rules, puzzles and texts. `--project server` is the API with a real local database.

The tests also play: robot players go through whole jobs, and every invented problem is proven again.

The boxes that run code stop after a short time. On a computer that is very busy with something else, a test may fail because of that. Run it again before you search for the reason.

## Good first ideas

- **A kind of mistake** that really happens at work. One line, see below.
- **A whole problem** by hand, for a job you know well.
- **Try it in Safari or Firefox**, or on an old phone, and tell us what breaks. Nobody has tested those properly yet.
- **Read the texts.** A sentence that is hard to understand is a bug.
- **Play with only the keyboard, or with a screen reader**, and tell us where you get stuck.

Look at the issues with the label [good first issue](https://github.com/murtuza777/SkillSet.ai/labels/good%20first%20issue).

## Add a kind of mistake (one line)

The AI invents problems from seeds. One kind of seed is a list of mistakes that really happen, in `game/traps.ts`, at the top, under `TRAPS`. Find your field (`code`, `marketing`, `business`) and size (`shop`, `mid`, `big`) and add a line:

```ts
'a table is called free as soon as the guests ask for the bill',
```

A good one is told as a whole in one sentence, happens at a real job, is about a rule, a number, a date, a list or a text, and names no real company. Then run `npx vitest run --project game test/unit/traps.test.ts`.

## Add a problem by hand

A problem is only data: a chain of small steps, one of them broken, and the words around it. You need no new code.

1. **Copy a file** in `game/cases/`. `first.ts` is the smallest. `newsletter.ts` is for a mid-size company, where a second person disagrees.
2. **Give it a new `id`** (small letters, numbers and dashes) and a new name after `export const`.
3. **Write the steps.** Each one is a few lines of JavaScript with `exports.run`. It gets what the step before it returns. The last one returns the words that people see. One step is wrong: its name goes into `broken`.
4. **Write three repairs.** `right` holds. `quick` looks good and goes wrong in another situation. `over` "solves" it by taking something away from everybody.
5. **Write six or more situations** in `tries`: what goes in, and the exact words that must come out. The order matters: first what the client saw, then a normal day, then two that the player can try by hand. The quick repair has to go wrong in one of those two.
6. **Write the people**: the client, the wrong guess, the clue, the questions, the decision, the letter. `game/types.ts` explains the fields.
7. **Add it to the list** in `game/cases/index.ts`.

Then let the tests prove it:

```bash
npx vitest run --project game test/unit/cases.test.ts
```

They run every version in every situation and tell you in words what does not hold, for example that the quick repair is really right.

**Play it:** start `npm run dev:fake` and open `http://localhost:3000/?job=your-id`. If you have never played, the opening comes first.

**When do players get it?** Calls come from the pool in the database first. A problem in `game/cases/` rings when a player has seen all of those for that career and size, or when the database is away. The link works always.

**One test will still fail**, in `voices.test.ts`: your client has no voice yet. That is fine, see the next part.

Some rules for the words: every company and person is made up, and nobody else may have that name. The player never hides a mistake from people, so no choice says "fix it quietly". The guess and the clue must not give the answer away.

## Add or change a spoken line

What people in the game say is recorded ahead of time. The game finds a recording by who says what, so a changed word needs a new recording. `voices.test.ts` tells you which one is missing.

- **You do not have to record anything.** Write in your pull request that the voices are missing. We record them when we can, so it may take a while.
- **You want to record it yourself?** Install Kokoro as described at the top of `dev/make-voices.py`, then run `npm run voices`. It records what is new and deletes what nobody says any more. Commit the files in `public/voice/` and `ui/sound/recorded.json`.
- **You only want the list of missing lines?** With Python and numpy, without Kokoro: `KOKORO_PYTHON=python3 npm run voices -- --list`.

The script finds fixed text like `{ by: 'quill', text: 'Done.' }` by itself. A line with changing parts has to be told by a function `spoken()` in its file. `game/mission.ts` shows how. The same line works for everybody who can say it, so keep names and numbers out of lines that come back often.

## Add a shop

**First ask yourself if it has to be a new house.** A problem that you add by hand needs none: when it rings, it takes an empty shop, office or tower in town and puts its own name over the door. Most ideas need nothing more.

A shop with a house and a client that are always there, like Rosa's Diner, is more work. Open an issue first. These places have to know it:

1. `game/skins.ts`: the shop, the client and what they say. `family` is one of the four puzzles in `game/families/`, each with several hidden causes.
2. `game/fields.ts`: the `id` goes into `jobs` of its career.
3. `world/stage.ts` (`StopId`), `world/town-map.ts` (a letter on the map, and its stop) and `world/town-scenery.ts` (sign, neon, lamp).
4. `world/town.ts` (`USUAL`) and `ui/world-view.tsx`: who stands at the door.
5. `ui/play/play.tsx` (`stopOf`): the door that belongs to the job.
6. A new face also needs `LOOKS` in `game/types.ts`, `world/people.ts`, a voice in `ui/sound/voice.ts` and `dev/make-voices.py`, and reactions in `ui/sound/spoken.ts`.
7. A photo for people without 3D in `public/world/`.

Start with `StopId`. `npm run typecheck` then shows you the map, the scenery and `USUAL`. The other places you have to find with this list.

A new puzzle family (new file in `game/families/`, new table in `world/machine/`) is the biggest thing you can add. June's ice cream report is a complete example: `git show 19423be --stat`.

## Add a career

Talk to us first, because a career needs people who know the work, and a set of proven problems. Then:

1. Add its short name to `FieldId` in `game/types.ts`. `npm run typecheck` now lists nearly everything else: how Quill talks about it (`game/case.ts`), the seeds for new problems (`game/traps.ts`), what the AI is told (`server/case-job.ts`), the first caller (`ui/game.tsx`), the saved good name (`ui/store.ts`) and its colours in town (`world/callers.ts`).
2. What the type check does **not** find: the card in `FIELDS` (`game/fields.ts`), the list of allowed fields in `server/index.ts`, and the lists in `dev/make-problems.ts` and `dev/make-voices.mjs`.
3. Write at least one problem by hand for each size, so there is something to play when the AI is away.

## Where things are

| Folder or file | What is in it |
|---|---|
| `game/` | The rules, puzzles, scoring and the locked box. No React, no network |
| `game/case.ts` | Turns a problem that is only data into a job. All invented problems use it |
| `game/cases/` | Our own problems of this kind, and invented ones that come with the game, for when the database or the AI is away |
| `game/prove-case.ts` | Proves a problem before anybody plays it |
| `game/families/` | Rosa, Theo, Mina and June: the client's app, causes, fixes and checks |
| `game/calls.ts`, `game/trust.ts` | Who calls and when, and your good name |
| `game/fields.ts` | The three careers |
| `game/ad*.ts`, `ui/ad/` | Walt's job: the ad, its readers and the score |
| `ui/guide/` | The guide for new players: a film (`public/guide/`), and the same in words |
| `world/` | The live 3D world: town, van, studio, crew, the machine, the bugs, the camera. Plain [three.js](https://threejs.org), no React inside |
| `ui/`, `app/` | Everything made of words: talk, choices, papers, sound, styles |
| `server/` | The API: Azure model, prompts, limits, results. `case-job.ts` tells the AI how to invent a problem |
| `d1/migrations/` | The database |
| `dev/` | The pretend AI, the model test, the problem maker, the live-site test, `pack-models.mjs`, which packs the 3D models, `make-music.mjs`, which plays the music once and saves it for the game, and `make-voices`, which records the voices |
| `test/` | Tests, with robot players |
| `public/models/` | The packed 3D models |
| `public/world/` | Photos of the 3D world, for people whose browser has no 3D |

**How the two halves talk:** the screens say what should be seen (`setStage({ place, shot, machine, bug })` in `world/stage.ts`), and the world shows it. The world never decides anything about the game.

[docs/PLAN.md](docs/PLAN.md) explains the game and the technique behind it. [docs/RUN-IT.md](docs/RUN-IT.md) is for whoever runs it.

## How we write

There is no formatter. Look at the file you are in, and write like that.

**Code**

- TypeScript, strict, no `any`. Single quotes, two spaces, semicolons, a comma after the last item of a list.
- Small arrow functions in a `const`, not `function`. Classes only where something in the 3D world lives and moves.
- Plain names that say what a thing is in the game: `afterJob`, `wordOfMouth`, `freeDoor`, `patience`. No `handleX`, no `utils`.
- A comment says **why**, in one short sentence, above the thing. What the code does, the code says.
- A line may be long when it is one thought.
- The rules in `game/` stay free of React, the network and the clock where they can: chance comes in as `dice`, so that a test can roll it.
- Everything that comes from outside (a player, a browser, the AI) is checked with [zod](https://zod.dev) before it is used.
- No new package without a good reason. Say it in the pull request.

**Words in the game**

- Short, plain English that somebody of 13 with English as a second language understands. No words from the trade: not "deploy", "debug", "retry" or "click". A test looks for them in the guide.
- No long dashes, no emojis.
- Funny is good. Never at the cost of a real person, company or country.
- `aria-label`s and `alt` texts count as words in the game too.

**Tests**

- The name of a test is a sentence that is true: `it('never goes over the daily limit, even with forty players at once')`.
- A repaired bug gets a test that fails without the repair.

**Commits**

- One thought for each commit. The first line says what changes for people, in plain words: "Keep every word readable on the smallest phones". The body says why, when it is not clear.

## How a change gets in

1. For anything bigger than a small repair, open an issue first. It would be sad if you did the work for nothing.
2. Open a pull request against `main`. The form asks what, why and how you tested it. Add pictures when something looks different, also from a phone.
3. The checks have to be green. A missing voice is the one exception. We record it before the change goes in.
4. The owner of the repository reads it. We look at: is it true, is it easy to understand, is it fair to the player, can it cost money, does it work on a small phone and without 3D.
5. **Everything on `main` goes live by itself**, so nothing is merged half done.

By sending a change you agree that it is published under the [Apache 2.0 licence](LICENSE), as its section 5 says. Only send models, sounds, pictures and texts that you made yourself or that have an open licence, and write their origin into [docs/CREDITS.md](docs/CREDITS.md). If an AI helped you, that is fine. You answer for the result, as in the game.
