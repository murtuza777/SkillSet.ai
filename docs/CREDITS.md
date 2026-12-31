# Credits and licences

The code of SkillSet is [Apache 2.0](../LICENSE). This page lists what comes from other people. Thank you to all of them.

## Models

People, houses, streets, furniture and food are based on models by **Kay Lousberg** ([KayKit](https://github.com/KayKit-Game-Assets)). Every pack below is published as Creative Commons Zero (CC0), which asks for no credit. We give it with pleasure.

| Pack | Used for |
|---|---|
| [City Builder Bits](https://github.com/KayKit-Game-Assets/KayKit-City-Builder-Bits-1.0) | Houses, roads, cars, lamps |
| [Medieval Hexagon Pack](https://github.com/KayKit-Game-Assets/KayKit-Medieval-Hexagon-Pack-1.0) | Trees, rocks, clouds, some small buildings |
| [Furniture Bits](https://github.com/KayKit-Game-Assets/KayKit-Furniture-Bits-1.0) | The studio |
| [Restaurant Bits](https://github.com/KayKit-Game-Assets/KayKit-Restaurant-Bits-1.0) | Food, tables, jars |
| [Prototype Bits](https://github.com/KayKit-Game-Assets/KayKit-Prototype-Bits-1.0) | Parcels, a barrel, coins |
| [Adventurers Character Pack](https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0) | The bodies, heads and moves of the people |

`dev/pack-models.mjs` picks, recolours and packs them into `public/models/`.

The van, the three robots, the machine, the bugs and the dog are built in code, in `world/`.

## Voices

The recordings in `public/voice/` are made with [Kokoro](https://github.com/hexgrad/kokoro), an open text to speech model (Apache 2.0), run with [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) (MIT). Most people in the game are a mix of the voices that come with it, with their own speed and pitch, see `dev/make-voices.py`. They are not real people.

## Music and sounds

Our own. The band in `dev/make-music/` plays the music, and the effects in `ui/sound/` are made of tones and noise. No samples from anywhere.

## Fonts

All four are under the [SIL Open Font License 1.1](https://openfontlicense.org), and come from [Fontsource](https://fontsource.org).

| Font | Made by |
|---|---|
| [Gabarito](https://github.com/naipefoundry/gabarito) | The Gabarito Project Authors |
| [Courier Prime](https://github.com/quoteunquoteapps/CourierPrime) | The Courier Prime Project Authors |
| [Dela Gothic One](https://github.com/syakuzen/DelaGothic) | The Dela Gothic Project Authors. The letters over the studio (`world/sign-letters.json`) are outlines of this font |
| [Kalam](https://fontsource.org/fonts/kalam) | Indian Type Foundry |

## Pictures and film

The photos in `public/world/` and `docs/screens/`, the picture for shared links and the guide film are the game itself. The three newspaper photos in `public/art/` are our own scenes with KayKit models, made with the files in `docs/design/source/`.

The first design pictures in `docs/design/` also use icons from [Lucide](https://lucide.dev) and more fonts from Fontsource. Nothing of that is in the game.

## Libraries

What the player's browser and the server use:

| Library | Licence |
|---|---|
| [three.js](https://threejs.org) | MIT |
| [React](https://react.dev) and React DOM | MIT |
| [Next.js](https://nextjs.org) | MIT |
| [Motion](https://motion.dev) | MIT |
| [Zustand](https://github.com/pmndrs/zustand) | MIT |
| [Zod](https://zod.dev) | MIT |
| [Hono](https://hono.dev) | MIT |

The tools that build and test the game are in `package.json`, and `package-lock.json` names the licence of every package.
