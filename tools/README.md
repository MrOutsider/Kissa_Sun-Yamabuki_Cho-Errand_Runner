# Headless Screenshot Pipeline

Renders the game's **real three.js scene graphs** to PNGs without a browser,
using a small software rasterizer. Useful for minimap-style top-down views,
map presets, street views, and interiors.

## Usage

```sh
cd Game
node tools/screenshot.mjs              # render all shots -> ../screenshot/
node tools/screenshot.mjs street cafe  # only shots whose name contains "street" or "cafe"
NOTESS=1 node tools/screenshot.mjs x   # skip ground/water plane tessellation (debug)
```

Output lands in `Game/screenshot/*.png`.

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