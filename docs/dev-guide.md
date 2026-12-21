# LLM Architectural & Implementation Guide: *Kissa Sun (喫茶サン) - Yamabuki-cho Errand Runner*

## 1. Project Overview & Core Vision
* **Genre:** Cozy 3D Exploration / Fetch-Quest Adventure / Slice-of-Life Sim
* **Aesthetic:** Early 2000s / Late PS1-era Japanese Rural Town (*Boku no Natsuyasumi* / *Shenmue* / *Chibi-Robo!* inspired). Low-poly architecture, crisp retro-styled UI, warm nostalgic lighting, and fixed/smooth-follow 3D camera angles.
* **Core Loop:** You play as a young child living in the 2F apartment above **Kissa Sun**, your family's corner kissaten (traditional Japanese coffee shop) in the rural town of **Yamabuki-cho (山吹町)**. Each day, you take coffee delivery orders and supply pickup requests from your grandfather/parent behind the counter, traverse the town on foot, interact with townsfolk, complete side quests, and manage your energy/time before returning home to sleep.
* **Technical Constraint:** **100% Self-Contained Single HTML File (`index.html`)**. All HTML, CSS, JavaScript, procedural 3D meshes, procedural canvas textures, and Web Audio API sound effects must reside in one file with zero external local asset dependencies (using reliable CDN imports like Three.js via ES Modules).

---

## 2. Technical Stack (Single-File Web Architecture)
To achieve a PS1/PS2-era 3D look inside a single HTML file without external `.glb` or `.png` files:

1. **Rendering Engine:** **Three.js** (loaded via `<script type="importmap">` from `unpkg` or `esm.sh`).
2. **Retro Post-Processing / Shader Feel:**
   * Render to a lower internal resolution (e.g., `640x360` or `800x450`) and upscale via CSS (`image-rendering: pixelated;`) for authentic retro crispness.
   * Use flat shading (`flatShading: true`) or vertex lighting with warm fog (`THREE.FogExp2`) to mimic PS1/early-PS2 draw distances and atmosphere.
3. **Procedural Textures (`HTML5 <canvas>`):**
   * Generate offscreen `<canvas>` elements converted to `THREE.CanvasTexture` (with `magFilter = THREE.NearestFilter`) for:
     * Asphalt roads with Japanese crosswalks and white lane lines.
     * Tatami mats, wooden cafe counters, tiled sento bathhouse floors, corrugated metal roofs, and shoji sliding doors.
     * Signage text (*"COFFEE"*, *"KISSA SUN"*, *"YAMABUKI STATION"*, *"湯"* noren curtain).
4. **Audio Engine (Web Audio API):**
   * Procedural lo-fi synthesizer / ambient generator: cicada chirps (filtered white noise + LFO), gentle river water rumble, footsteps on asphalt vs. wood, coffee pour sound, and cozy electric piano chords.
5. **UI Layer:**
   * Pure HTML/CSS overlay positioned over the `<canvas>` featuring a circular/square retro minimap, PlayStation-style context prompts (`[E / X] TALK`, `[SHIFT / R1] RUN`), an analog/digital clock (`14:20 SUN`), and a classic RPG dialogue box.

---

## 3. World Architecture & Map Layout (`Yamabuki-cho`)

Based on the town layout, organize the world into **one seamless exterior town zone** and **modular interior rooms** (stored at offset coordinates like `y = -500` or toggled via scene visibility groups to ensure instant, zero-loading transitions).

### A. Exterior Map (`Yamabuki-cho`)
Coordinate grid (`X, Z` in meters, centered at the main crossroads `[0, 0]`):
* **Central Crossroads (`[0, 0]`):** T-intersection of *Cafe Street* (East-West) and *Shrine/Station Road* (North-South) with white zebra crosswalks.
* **Kissa Sun - Main Building (`[-12, -12]`):** Corner 2-story building.
  * *1F:* Green canvas awning reading `COFFEE`, wooden sliding door, red vending machine outside, menu chalkboard.
  * *2F:* Apartment with wooden balcony railing, hanging laundry shirts, AC unit, and sliding glass doors.
* **Sayogawa River & Bridge (`X = -35`):** Runs North-South on the west side of town. Concrete bridge at `[-35, 0]` connecting Cafe Street to Station Road.
* **Yamabuki Station (`[-65, -35]`):** Northwest across the river. Features a covered rural train platform, wooden benches, bicycle rack, ticket gate, and a stationary/periodic 1-car local diesel train overlooking green rice paddies.
* **Sento - Public Bathhouse (`[-22, 14]`):** Southwest corner near the river. Features a tall brick smokestack, traditional tiled roof, blue *noren* (`湯`) entrance curtain, and wooden benches where elders sit.
* **Yakushi Shrine (`[15, -65]`):** Up the sloped hillside path north of town. Red Torii gate, stone lanterns, stone steps, and wooden offering box.
* **Town Services (East & South along Cafe Street):**
  * **Post Office (`[14, -14]`):** Red postal symbol, sorting counter, cardboard parcels.
  * **Koban - Police Box (`[-10, 14]`):** Small neighborhood police station across from Kissa Sun.
  * **Yamabuki Clinic (`[6, 14]`):** Medical clinic next to the Koban.
  * **Yamabuki Mart (`[22, 14]`):** Convenience store with glowing drink coolers, snack aisles, and cashier counter.
  * **Town Hall (`[42, 14]`):** Larger municipal building at the east end.

> **Note (default-building swap):** only the three landmarks keep their bespoke
> exteriors — Kissa Sun (cafe), the Sento (onsen) and Yamabuki Station. Every
> other town building is now the **default building** imported from the building
> editor (`models/buildings/default_building_1f.html` / `_2f.html`, baked COPY
> blocks in `index.html`): the 2F flavour for the bigger services (Post Office,
> Mart, Town Hall, shrine honden), the 1F flavour for housing and the small
> buildings. Enterable shops keep their interiors and door triggers. Because the
> baked models share one fixed 5 x 4.2 m footprint, a build-time pass
> (`resolveBuildingOverlaps`) removes any building **without an interior** whose
> footprint intersects another building's.

### B. Interior Zones (Teleport / Scene-Swap Rooms)
When pressing the interact key at a door prompt:
1. **Kissa Sun (1F):** Wooden counter with siphon coffee makers, Master (Grandfather) behind the counter, green vinyl booth seating, menu board, and stairs leading up.
2. **2F Apartment (Above Cafe):** Tatami mat floor, low wooden *chabudai* table with tea set, folded futon (interact to sleep/advance day), CRT TV, and balcony door overlooking the crossroads.
3. **Yamabuki Mart:** Convenience store shelves stocked with colorful snacks, refrigerated drink wall, hot food display, and clerk.
4. **Yamabuki Post Office:** Partitioned glass counter, parcel scales, stacked boxes, and postmaster.
5. **Yamabuki Sento (Bathhouse):** Blue tiled washing stations with plastic stools/basins, hot bath pool with steam particles, and a painted Mount Fuji mural on the back wall.
6. **Yamabuki Station Waiting Room:** Wooden benches, timetable board, vending machine, and ticket window.

---

## 4. Core Gameplay Systems & Mechanics

### 1. Character Controller & Camera
* **Player Mesh:** Low-poly child character (brown hair, white t-shirt, blue shorts, sneakers, and a signature **brown leather backpack**). Simple procedural limb-swing animation tied to movement velocity.
* **Controls:**
  * `WASD` / `Arrow Keys`: Move (camera-relative or tank/directional steering).
  * `Shift` / `K`: Run (consumes minor stamina/energy, increases speed).
  * `E` / `Enter` / `Space`: Context Action (`TALK`, `ENTER`, `DELIVER`, `INSPECT`).
  * `Tab` / `M`: Open Full-Screen **Town Map Overview** (with camera angle presets: *North High View*, *South-West Overview*, *East River View*, *Cafe Close-Up*).
* **Camera System:** Smooth third-person follow camera behind the player (`lerp` position and `lookAt`), automatically adjusting distance indoors vs. outdoors.

### 2. Quest & Delivery Loop (State Machine)
Design a data-driven `QuestManager` supporting two quest types:

* **Main Cafe Errands (Repeatable & Story Progression):**
  * **Coffee Delivery:** Master brews a fresh thermos/tray of coffee. Player has a **Warmth/Spill Meter**—running too erratically or taking too long cools the coffee down, affecting tip rewards!
    * *Targets:* Station Master at Yamabuki Station, Postmaster at Post Office, Nurse at Yamabuki Clinic, Clerk at Yamabuki Mart.
  * **Supply Fetch:** Pick up items for the cafe and bring them back to Master.
    * *Examples:* Milk & sugar from *Yamabuki Mart*, coffee bean shipment parcel from *Yamabuki Post Office*, fresh spring water or charms from *Yakushi Shrine*.
* **Townsfolk Side Quests (Slice-of-Life):**
  * Help an elderly neighbor sitting outside the *Sento* find their lost handkerchief near *Sayogawa River Bridge*.
  * Deliver a postcard from the *Post Office* to a commuter waiting on the *Yamabuki Station* platform.
  * Clean the *2F Balcony* or buy a canned drink from the red vending machine outside Kissa Sun.

### 3. Time, Stamina & Economy
* **Clock:** Advances subtly while walking outdoors (`14:20 SUN`).
* **Inventory / Backpack:** Holds up to 3–4 quest items (e.g., *Hot Drip Coffee*, *Parcel Box*, *Carton of Milk*, *Train Ticket*).
* **Currency (`¥ Yen`) & Cafe Reputation:** Completing errands earns pocket money (to buy snacks/vending machine drinks or upgrade your backpack) and increases Kissa Sun's neighborhood rating.

---

## 5. Step-by-Step LLM Generation Prompting Blueprint

If instructing an LLM (or generating the code iteratively) to build this single-file HTML game, execute in **5 structured phases** so no system is truncated or buggy:

### Phase 1: Single-File Skeleton & Procedural Art Helpers
* Set up `<!DOCTYPE html>` with retro PS1 styling (`#000` letterboxing, CRT scanline subtle overlay, crisp pixel font).
* Import Three.js via ES module CDN.
* Write a `TextureFactory` class that generates procedural `<canvas>` textures for roads, grass, wood, tatami, tile, brick, and building signs (`KISSA SUN`, `COFFEE`, `湯`, etc.).

### Phase 2: 3D World Builder (`Yamabuki-cho` & Interiors)
* Implement a `BuildingBuilder` utility to construct low-poly Japanese houses, sloped tiled roofs, utility poles with power lines, the Sayogawa River with animated UV water flow, the bridge, train tracks, and Yakushi Shrine's Torii gate.
* Build the 6 interior rooms in an isolated coordinate space (`y = -100`) with collision bounding boxes (AABB) so the player cannot walk through walls or counters.

### Phase 3: Player, NPCs, Camera & Collision
* Create the articulated low-poly child mesh (head, torso, backpack, arms, legs) with walking/running animation cycles.
* Place interactive NPCs at key landmarks (Cafe Master, Mart Clerk, Postmaster, Station Attendant, Bathhouse Elders).
* Implement AABB collision detection and interactive proximity triggers (`distance < 2.5m`) that dynamically update the bottom-right HUD prompt (e.g., `[E] ENTER CAFE`, `[E] TALK`).

### Phase 4: Quest Engine, Dialogue & Inventory System
* Create a structured `QUESTS` dictionary containing dialogue trees, required items, target NPC IDs, and completion flags.
* Build the RPG dialogue box UI with typewriter text effect, speaker nameplates, and reward popups (`+¥300`, `Obtained: Fresh Drip Coffee`).
* Add the **Coffee Temperature / Timer** mechanic during active coffee deliveries.

### Phase 5: HUD, Dynamic Minimap & Multi-Angle Town Map
* Render a real-time 2D `<canvas>` minimap in the bottom-left corner showing nearby roads, buildings, player heading arrow, and active quest objective marker (`!`).
* Implement the pause/map overlay (`M` key) replicating the multi-angle town camera viewer (*North High View*, *South-West*, *East River*, *Cafe Close-Up*) and active quest log.
* Add Web Audio API ambient soundscapes (cicadas, footsteps, chime on quest complete).

---

## 6. Code Architecture Template (Single-File Structure)

When generating the final `index.html`, structure the file cleanly using this exact layout:

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Kissa Sun - Yamabuki-cho Errand Runner</title>
  <style>
    /* 1. Retro Viewport, CRT Scanlines, HUD & Minimap CSS */
    /* 2. RPG Dialogue Box & Interactive Prompt Pills ([X] TALK, [△] INSPECT) */
    /* 3. Multi-Angle Town Map Modal CSS */
  </style>
  <script type="importmap">
    {
      "imports": {
        "three": "https://unpkg.com/three@0.160.0/build/three.module.js"
      }
    }
  </script>
</head>
<body>
  <canvas id="game-canvas"></canvas>

  <!-- Retro HUD Overlay -->
  <div id="hud">
    <div id="minimap-container"><canvas id="minimap" width="140" height="140"></canvas></div>
    <div id="status-bar">14:20 SUN | YAMABUKI-CHO | ¥500</div>
    <div id="quest-tracker">ACTIVE: Talk to Master in Kissa Sun</div>
    <div id="action-prompt" class="hidden">[E] TALK</div>
  </div>

  <!-- Dialogue & Map Modals -->
  <div id="dialogue-box" class="hidden">...</div>
  <div id="town-map-modal" class="hidden">...</div>

  <script type="module">
    import * as THREE from 'three';

    // 1. AudioSynthesizer (Web Audio API: cicadas, footsteps, chimes)
    // 2. TextureGenerator (Procedural canvas textures for PS1 aesthetic)
    // 3. GameState & QuestDatabase (Quests, inventory, time, flags)
    // 4. WorldBuilder (Exterior Yamabuki-cho + 6 Interior Scenes + Colliders)
    // 5. EntityManager (Player child w/ backpack + Town NPCs)
    // 6. CameraController (Follow cam + 4 Town Map overview angles)
    // 7. UIManager (Minimap renderer, typewriter dialogue, prompt updater)
    // 8. MainLoop (Delta time, physics/AABB collision, animation, render)
  </script>
</body>
</html>
```

---

## 7. Key Polish Details to Include for Authenticity
* **PS1 Visual Touches:** Add subtle vertex jitter or low-res render scaling (`renderer.setPixelRatio(0.65)`), warm late-afternoon sunlight (`#ffdfba`), and dark outline/drop-shadow UI badges.
* **Environmental Storytelling:** Place a red beverage vending machine right outside Kissa Sun, laundry shirts swaying gently on the 2F balcony, bicycles parked at Yamabuki Station, and steam rising from the Sento bathhouse.
* **Zero Soft-Locks:** Include an "Unstuck / Return to Cafe" option in the pause menu and clear minimap waypoint arrows pointing toward the current quest objective.
---

## 8. Map Editor (`editors/map_editor.html`) — standalone software v2

A self-contained, Quake-style level editor for authoring **large town maps**,
styled after the building/NPC editors and shipped as its own application:
menu bar (File/Edit/View/Help), tool ribbon, collapsible Scene & Inspector
docks, a live **minimap** (click to jump the camera) and a status bar with
cursor coordinates, FPS and autosave state. It exports the whole scene as a
`kissa-map` JSON document that imports back losslessly.

* **Map sizes** — 256 / 512 / 1024 m squares (File ▸ New Map); importing a
  JSON of a different size rebuilds the ground automatically.
* **Chunked ground rendering** — the map is split into 128 m chunks, each a
  512 px canvas texture; painting re-uploads only the touched chunk(s) and
  the water animation only redraws chunks containing water, so 1024 m maps
  stay smooth. Shadows follow the camera; labels are distance-culled.
* **Tools** — `V` select (drag-move with grid snap), `P` paint brush
  (grass, dirt, sand, road, sidewalk, plaza, **animated water**), `G` fill
  rectangle, `B` place. Camera: RMB orbit / MMB pan / wheel zoom plus a
  `WASD`/`QE`/`RF` fly mode; double-click frames an object.
* **Prefabs** — parametric building presets (American/Japanese 1F/2F houses,
  Yamabuki Mart shop, school hall) built by the same style of config-driven
  generator as the building editor.
* **Entities** — vending machines, benches, bins, street lamps, trees, poles,
  crates, signposts; **NPC spawn points** (name, outfit, quest-giver flag);
  **teleport doors** with label, trigger radius and a link to another door
  (dashed arc visualised in the viewport) or a free spawn point.
* **Persistence** — Export/Import JSON modals, Download `.json`, plus
  Save/Load to `localStorage` (autosaved on every change, restored on boot).
  Undo/redo (Ctrl+Z/Y, 30 steps) covers objects, terrain paint and map size.
* **Desktop builds** — `node tools/build_editor_binary.mjs` packages the
  editor as its own Neutralino application (`packaging-editor/`, binary
  `KissaMapEditor`); the CDN `<script>` tags are patched to vendored local
  Three.js r128 files so the binary runs fully offline. Output lands in
  `packaging-editor/export/` (linux-x64, mac-universal, win-x64).

### `kissa-map` JSON schema (v1)

```json
{
  "format": "kissa-map", "version": 1,
  "meta":   { "name": "Yamabuki-cho", "gridSize": 200, "snap": 1 },
  "ground": { "cell": 1, "cols": 200, "rows": 200, "default": "grass",
              "rle": "0x8192,3x64,…" },
  "objects": [
    { "id": "p1", "type": "prefab", "prefab": "house_2f_japanese",
      "x": -4, "z": -22, "rotY": 3.142, "scale": 1 },
    { "id": "e1", "type": "prop", "kind": "vending", "x": 9.5, "z": 6,
      "rotY": -1.571, "props": { "color": "#8f3a3a" } },
    { "id": "n1", "type": "npc", "x": -10, "z": -10, "rotY": 0,
      "props": { "name": "Keiko", "color": "#bf616a", "questGiver": true } },
    { "id": "d1", "type": "door", "x": -18, "z": 4, "rotY": 0,
      "props": { "label": "Shrine Gate", "link": "", "radius": 1.5,
                 "destName": "shrine", "spawnX": 40, "spawnZ": 30, "spawnRot": 3.14 } }
  ],
  "doors": [
    { "x": -18, "z": 4, "r": 1.5, "label": "Shrine Gate",
      "dest": "shrine", "sx": 40, "sz": 30, "sr": 3.14 }
  ]
}
```

* `ground.rle` is a run-length encoding of the 1 m paint grid
  (`materialIndex x count`, row-major). Materials: index into the paint
  palette order (`grass, dirt, sand, road, sidewalk, plaza, water`).
* `doors[]` is a **game-ready convenience array**: each entry matches the
  `World.doors` trigger format used by `index.html`
  (`{x, z, r, label, dest, sx, sz, sr}`) — linked doors resolve to their
  target door's transform, free doors use their spawn offset.
* Smoke test: `tests/map_editor_smoke.cjs` (headless Playwright — boot,
  export/import round-trip, fill/paint/place/drag interactions, undo,
  fly camera, map resize on new/import, minimap render).
