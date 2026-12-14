# 喫茶サン Kissa Sun — Yamabuki-cho Errand Runner

A cozy PS1-era-inspired 3D exploration / fetch-quest game, built as a
**100% self-contained single HTML file** (`index.html`) per
`kissa_sun_single_file_web_game_llm_dev_guide.md`.

## Play
Open `index.html` in any modern browser (needs internet once for the
Three.js CDN import). Press **E** to start.

- **WASD / Arrows** — move (camera-relative) · **Shift** — run (drains energy)
- **E / Enter / Space** — interact (talk, enter, deliver, pick up)
- **M / Tab** — town map (4 camera angles + quest log) · **Esc** — close

## Features
- Procedural PS1-style world of Yamabuki-cho: Kissa Sun (2F), river +
  bridge, station with diesel train, sento, Yakushi Shrine, mart, post
  office, koban, clinic, town hall, paddies — all low-poly meshes and
  canvas-generated textures, zero external assets.
- 6 interior rooms with instant zero-loading scene swaps.
- Quest engine: coffee deliveries with a cooling **Warmth meter**,
  supply fetches (milk, bean parcel, shrine charm), and slice-of-life
  side quests (lost handkerchief, postcard run, vending machine).
- Day cycle, sleep, ¥ yen economy, café reputation, 4-slot backpack.
- Web Audio API soundscape: cicadas, river, footsteps, coffee pour,
  electric-piano chords, quest chimes.
- Circular minimap with quest `!` markers, typewriter RPG dialogue.

## Dev
Phases 1–5 of the guide were implemented incrementally (see git log).
A headless integration test suite (real three.js + DOM stubs) lives in
`tests/`:

```bash
bash tests/run_tests.sh   # 40 assertions across all quest flows
```
