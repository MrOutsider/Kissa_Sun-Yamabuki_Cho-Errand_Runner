# Kissa Sun: Yamabuki-cho Errand Runner

A cozy 3D exploration and fetch-quest game set in a small Japanese town, rendered in a PS1-style low-poly aesthetic. The entire game ships as a single self-contained HTML file.

<img src="hero.png" alt="Kissa Sun: Yamabuki-cho Errand Runner" width="100%">

## Story

Summer break has begun, and you are a teenager who has just moved into the apartment above Kissa Sun, the family-run café you now call home. With the whole season ahead of you, you take on odd jobs around town — delivering parcels, fetching coffee, and running errands for the neighbors — to earn yen, build your reputation, and get to know the quiet hilltop town of Yamabuki-cho.

## Features

For a full list of features, see [FEATURES.md](FEATURES.md). Highlights include the daily errand quest system and free movement with walking, running, and sprinting.

## Project layout

```
index.html   the entire game (self-contained)
packaging/   npm + Neutralino desktop-build config for the game
packaging-editor/ Neutralino desktop build of the map editor
                 (node tools/build_editor_binary.mjs)
tests/       headless test suite
tools/       screenshot pipeline + binary builders
editors/     level / NPC / map editor pages
models/      entity definitions
docs/        development guide
```

## Playing

▶ **[Play in the browser](https://mroutsider.github.io/Kissa_Sun-Yamabuki_Cho-Errand_Runner/)** — or open `index.html` in any modern browser.

## License

MIT — see [LICENSE](LICENSE).