# Kissa Sun — Yamabuki-cho Errand Runner

A cozy 3D exploration / fetch-quest game set in a small Japanese town, rendered in a
PS1-style low-poly aesthetic. Everything — geometry, textures, audio — is generated
procedurally at runtime. The whole game ships as **one self-contained HTML file**
(`index.html`, ~4k lines) with zero external local assets; Three.js comes from a CDN
via an import map.

<img src="hero.png" alt="Kissa Sun — Yamabuki-cho" width="100%">

## Playing

**▶ [Play in the browser](https://mroutsider.github.io/Kissa_Sun-Yamabuki_Cho-Errand_Runner/)** — no download needed.

Or open `index.html` in any modern browser (or serve the folder — e.g.
`python3 -m http.server` / `npx serve`). Click once to insert the coin and start.

- **WASD / arrows** — move, **SHIFT** — sprint (+25% speed, no stamina system), **SPACE** — toggle the bike on/off (tank controls with momentum: W accelerates, S brakes/reverses, A/D steer, let off to coast — the tires smoke when you slide). Hold a straight line for 2 s to shift into **high gear** (faster top speed, a full second to stop; any steering drops it back). No bikes indoors — stepping inside forces you off; you can't hop off above sprint speed either
- **E** — interact, talk, pick up (SPACE deliberately does nothing)
- **~** — debug menu (centered box, scrollable): set the time of day; the town clock pauses while it's open
- **mouse drag / click** — look around (optional pointer lock), **wheel** — zoom
- **M** — town map (just the map; camera angles with **1-4**)
- **TAB** — menu pop-up with ⚙ Options: mouse sensitivity (0.25–2×, default 1×, also `[` / `]`) + key rebinding for move / interact / map / menu / unstuck keys; both settings persist in localStorage
- click dialogue to advance

## The town

Yamabuki-cho has a crossroads with a roundabout, roundabouts at the map ends,
a river with an arched bridge, a station with a rail car and tunnel portals,
a shrine on a hill, rice paddies, a forest ring and a ring of horizon mountains.
Interiors: your apartment (with a walkable 2F balcony), Kissa Sun cafe, the
sento, the mart, the post office, the bike repair shop (home of a very
opinionated mechanic) and the station room.

Every morning the cafe owner posts a fresh list of 3-5 fetch/deliver errands
(coffee runs for the townsfolk, milk from the mart, parcels, charms, a lost
handkerchief...) shown as a top-left todo list with fill-in checkboxes. Miss
them all: the list dies at sundown. Yen, reputation and a day cycle tie it
together.

## Contents

| path | what it is |
|---|---|
| `index.html` | the entire game: renderer boot, CRT HUD, procedural texture & audio factories, town + six interiors, player, NPCs, follow camera with wall clamping, quest engine, dialogues, economy, day cycle, minimap, town map modal |
| `tests/` | headless Node test harness (game module body + DOM/Three stubs) and an extended suite; `bash tests/run_tests.sh` |
| `tools/` | headless software-rasterized screenshot pipeline (`node tools/screenshot.mjs [view]`) used as visual QA: `minicanvas`, `png`, `softrender`, `screenshot` |
| `screenshot/` | QA renders used during development (top-down, street views, interiors, tunnel portals) |
| `tools/README.md` | notes on the rasterizer and the view list |
| `docs/dev-guide.md` | the original architectural & implementation guide for the single-file game |

## Development

- **No build step.** `index.html` is the source of truth; commit per change.
- **Tests:** `bash tests/run_tests.sh` (from the repo root) — boots the game module headlessly,
  simulates input, exercises collision (including oriented-box colliders for
  rotated buildings), scene switching, the daily errand system and the camera wall clamp.
- **Visual QA:** `node tools/screenshot.mjs` renders every view through a
  software rasterizer and writes PNGs to `screenshot/`. `THREE.Points` and
  `THREE.Line` do not rasterize, so particles/wires are verified with scene
  probes instead (see `tests/.probe_equiv.mjs` — a seeded scene-state
  snapshot you can diff across refactors).
- **Layout rule for flat overlays:** every coplanar-ish quad needs ≥1 cm of y
  separation (roads 0.02, centre lines 0.03, rings 0.03/0.032, apron links 0.04,
  crosswalks 0.06, sidewalks 0.028, water 0.06) because perspective depth
  precision is poor at map-view distances.

## Tech notes

- Three.js r160 via CDN import map — the only dependency.
- Procedural canvas textures (NearestFilter, sRGB) for plaster, wood, tile,
  asphalt, signage (incl. stacked-letter vertical KISSA SUN blade), kanji signs.
- Procedural Web Audio: day/night-aware background music — a Japanese-jazz
  loop by day (swing comping, walking bass, pentatonic melody) that crossfades
  to a quiet, somber folk piece at night (D in-scale drone, koto plucks,
  shakuhachi-like melody, ducked volume), plus pronounced cicadas, river
  rumble + flow hiss, footsteps, coin insert, door sounds — all synthesized,
  no audio files.
- Follow camera with collider-aware wall clamping (snap in / ease out, no
  vibration), PS1-style nearest-filtered textures, CRT vignette + scanlines.

## License

MIT — see [LICENSE](LICENSE).