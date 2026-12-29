# Scene source for the design PNGs

Mock-ups, not product code. `src/diner.js`, `src/town.js` and `src/cast.js` hold the 3D scenes and characters.

To re-render: clone the [KayKit packs](https://github.com/KayKit-Game-Assets) (CC0), install `three@0.180`, `esbuild`, `lucide-static` and the fonts named in `fonts.css`, build `models.json` (model name to file path), then use `serve.cjs` and `shot.cjs`. Both scripts use fixed local paths that need changing.
