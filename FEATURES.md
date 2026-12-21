# Features

## Quest System

The game ships with a full quest engine: townsfolk hand out errands in conversation — talking to an NPC with a quest to offer makes them ask for help, and accepting it populates the top-left todo panel with fill-in checkboxes. Unfinished errands fail at sundown. Quests are authored in the `ERRAND_CATALOG` (fetch and deliver missions, each with a giver NPC, wired to items and town locations); the catalog is currently empty, ready for new quests to be added.

## Movement

The player moves freely around Yamabuki-cho:

- **Walk** — move with WASD or the arrow keys.
- **Run** — hold SHIFT to sprint, which grants a 25% speed boost (no stamina system).
- **Ride** — press SPACE to mount or dismount a bicycle, with momentum-based steering, coasting, and a high gear for a faster top speed.

## Extras

- Day/night cycle with procedurally generated music and ambient sound.
- Town map (M) and configurable menu with master audio volume, mouse sensitivity and key rebinding (TAB).
- Six explorable interiors, including your apartment and the café.
- A follow camera with collider-aware wall clamping and a CRT-style visual filter.