# Packaging: standalone binary (Neutralino)

Build a single self-contained executable of the game into `packaging/export/`:

```sh
node tools/build_binary.mjs
# -> packaging/export/KissaSun-linux-x64
# -> packaging/export/KissaSun-mac-universal  (runs on Intel + Apple Silicon)
# -> packaging/export/KissaSun-win-x64.exe
```

What it does (the repo's `index.html` is never modified — the GitHub copy
stays CDN-based and playable in a browser):

1. Vendors `three.module.js` + the Neutralino client lib into `packaging/app/resources/js/`
   (cached; re-fetch with `--fresh-three` or by deleting `packaging/app/`).
2. Copies `index.html` to `packaging/app/index.html` and patches **that copy**:
   - import map resolves `three` to the local file instead of the CDN — this
     is what makes the binary fully offline;
   - mouse-look compat for WebKitGTK's buggy pointer lock: if the "lock" is
     fake (clientX still moving), clientX deltas are used instead of the
     mis-scaled `movementX`; plus `[` / `]` keys scale look sensitivity
     (persisted via localStorage) in case your display scaling still makes
     it feel off.
3. Runs `neu build --release --embed-resources` (downloads Neutralino
   runtimes via `neu update` if `packaging/bin/` is missing).
4. Copies the linux-x64, mac-universal and win-x64 binaries from
   `packaging/dist/KissaSun/` into `packaging/export/` (all platforms are
   always built; other variants — linux_arm64/armhf, mac_x64/arm64 — stay in
   `packaging/dist/`). The `neu` CLI runs inside `packaging/`, where
   `neutralino.config.json` and `package.json` live.

Runtime notes:

- Linux: needs `libwebkit2gtk-4.0` (or `-4.1`) + GTK3. Import maps require
  WebKitGTK ≥ 2.42 (Ubuntu ≥ 22.10, Debian ≥ 13, Fedora ≥ 37; fine on Win/mac).
- Windows: needs Edge WebView2 (preinstalled on Win 10/11).
  macOS: uses the system WKWebView — nothing to install.
  Cross-building all targets works from any one OS; no per-OS build needed.
- All generated dirs (`packaging/app/`, `packaging/bin/`, `packaging/dist/`,
  `packaging/export/`, `packaging/node_modules/`) are gitignored.

# Headless Screenshot Pipeline

Renders the game's **real three.js scene graphs** to PNGs without a browser,
using a small software rasterizer. Useful for minimap-style top-down views,
overhead QA angles, street views, and interiors.

## Usage

```sh
# from the repo root
node tools/screenshot.mjs              # render all shots -> screenshot/
node tools/screenshot.mjs street cafe  # only shots whose name contains "street" or "cafe"
NOTESS=1 node tools/screenshot.mjs x   # skip ground/water plane tessellation (debug)
```

Output lands in `screenshot/*.png` (per-building QA renders in `screenshot/tmp/`).

## How it works

1. `screenshot.mjs` extracts the `<script type="module">` body from
   `index.html`, stubs the DOM (`minicanvas.mjs` provides a real-pixel
   Canvas2D so `TextureFactory` produces genuine texture data), imports the
   real three.js (`tests/three-real-wrapper.mjs`), builds every scene, then
   renders each shot in `SHOTS` with a perspective camera.
2. `softrender.mjs` is a z-buffered triangle rasterizer supporting Lambert /
   Basic materials, per-texel sampling with the texture matrix (repeat /
   offset / rotation), ambient + directional + point lights, FogExp2
   (`camera.userData.fogScale` scales fog per shot), transparency,
   multi-material groups, near-plane clipping (Sutherland–Hodgman), and
   perspective-correct depth/UV interpolation.
3. `minicanvas.mjs` implements the slice of Canvas2D the game uses
   (fillRect, gradients, strokeRect, 5x7 pixel-font fillText, polygon fill).
4. `png.mjs` encodes RGBA buffers to PNG via `node:zlib`.

## Notes / limitations

- Kanji/kana signs render as solid blobs (the 5x7 font covers Latin, digits,
  and a few symbols only).
- `fillText` measures text with the pixel font metrics, not real font metrics.
- The renderer flips texture V to match three.js `flipY` semantics.
- Large planes (>24 m) are tessellated before rendering so per-triangle fog
  and near-plane clipping interpolate smoothly.
## Packaging: map editor binary (Neutralino)

The map editor is its own standalone application with its own packaging
project (`packaging-editor/`):

```sh
node tools/build_editor_binary.mjs
# -> packaging-editor/export/KissaMapEditor-linux-x64
# -> packaging-editor/export/KissaMapEditor-mac-universal
# -> packaging-editor/export/KissaMapEditor-win-x64.exe
```

Same approach as the game build: `editors/map_editor.html` is never modified —
the script copies it to `packaging-editor/app/index.html` and patches that copy
so the Three.js r128 + OrbitControls CDN `<script>` tags resolve to vendored
local files (`app/resources/js/`), making the binary fully offline. Runtime
notes are the same as the game build above.
