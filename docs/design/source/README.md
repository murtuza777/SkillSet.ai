# Scene source for the pictures

Not part of the game. The game uses the ready pictures in `public/art`. `src/diner.js`, `src/town.js` and `src/cast.js` hold the 3D scenes and characters.

To re-render: clone the [KayKit packs](https://github.com/KayKit-Game-Assets) (CC0), install `three@0.180`, `esbuild`, `lucide-static` and the fonts named in `fonts.css`, build `models.json` (model name to file path), then use `serve.cjs` and `shot.cjs`. Both scripts use fixed local paths that need changing.

`m1.html`, `m2.html` and `m3.html` are the mixed look. `m2.html` needs a render of the studio without its text (`out/m1-bare.png`).

**The game's own pictures** come from `gstudio.html`, `gtown.html`, `news.html`, `portrait.html` and `toon.html`. `batch.cjs jobs.json` renders every studio, town and character picture, four at a time. They are then cut to size and saved as WebP. `ui/sprites.json` holds where each character stands in the studio picture.
