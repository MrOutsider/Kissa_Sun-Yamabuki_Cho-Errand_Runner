// Headless screenshot tool for Kissa Sun.
// Renders the real three.js scene graphs with a software rasterizer
// (tools/softrender.mjs) and saves PNGs to ../screenshot/.
//
// Usage:  node tools/screenshot.mjs [nameFilter...]
// Examples:
//   node tools/screenshot.mjs                 # all shots
//   node tools/screenshot.mjs town_topdown    # only matching shots
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createCanvasEl } from './minicanvas.mjs';
import { encodePNG } from './png.mjs';
import { makeRenderer } from './softrender.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const GAME = path.resolve(HERE, '..');
const OUT_DIR = path.join(GAME, 'screenshot');
fs.mkdirSync(OUT_DIR, { recursive: true });

// three.js (shared with the test suite; download once if missing)
const THREE_PATH = path.join(GAME, 'tests', 'three.module.js');
if (!fs.existsSync(THREE_PATH)) {
  const { execSync } = await import('node:child_process');
  console.log('Downloading three.js...');
  execSync(`curl -sL https://unpkg.com/three@0.160.0/build/three.module.js -o ${THREE_PATH}`);
}
const THREE = await import(pathToFileURL(THREE_PATH).href);
THREE.ColorManagement.enabled = false; // keep authored sRGB colors as-is

// ---- DOM stubs: real mini-canvas for TextureFactory, stubs for everything else
function elemStub() {
  return new Proxy(function () {}, {
    get(t, p) {
      if (p === 'classList') return { add() {}, remove() {}, toggle() {} };
      if (p === 'style') return {};
      if (p === Symbol.toPrimitive) return () => 0;
      return elemStub();
    },
    set() { return true; },
    apply() { return elemStub(); },
    construct() { return elemStub(); },
  });
}
globalThis.document = {
  createElement: (tag) => (tag === 'canvas' ? createCanvasEl() : elemStub()),
  getElementById: () => elemStub(),
  querySelectorAll: () => [],
};
globalThis.window = { addEventListener: () => {}, AudioContext: undefined };
globalThis.requestAnimationFrame = () => {}; // never run the game loop

// ---- build the game module (same extraction as tests/run_tests.sh)
const html = fs.readFileSync(path.join(GAME, 'index.html'), 'utf8');
const scriptMatch = html.match(/<script type="module">([\s\S]*?)<\/script>/);
if (!scriptMatch) throw new Error('game script not found');
const body = scriptMatch[1].replace(/import \* as THREE from 'three';/, '');
const wrapperPath = path.join(GAME, 'tests', 'three-real-wrapper.mjs');
const buildPath = path.join(HERE, '.screenshot_build.mjs');
fs.writeFileSync(buildPath,
  `import { THREE } from ${JSON.stringify(pathToFileURL(wrapperPath).href)};\n` + body +
  `\nexport { World, Player, NPCs, MAP_PRESETS };\n`);
const game = await import(pathToFileURL(buildPath).href + '?t=' + Date.now());

const { World } = game;
const softRender = makeRenderer(THREE);

// Tessellate large planes so per-triangle fog/lighting interpolates smoothly
// (a single 400m quad would fog uniformly). Runs only in this tool.
function tessellate(scene) {
  const toReplace = [];
  scene.traverse((o) => {
    if (o.isMesh && o.geometry.type === 'PlaneGeometry') {
      const { width, height } = o.geometry.parameters;
      if (width > 24 || height > 24) toReplace.push(o);
    }
  });
  for (const o of toReplace) {
    const { width, height } = o.geometry.parameters;
    const seg = Math.min(64, Math.max(8, Math.round(Math.max(width, height) / 8)));
    o.geometry.dispose();
    o.geometry = new THREE.PlaneGeometry(width, height, seg, seg);
  }
}
if (!process.env.NOTESS) for (const key in World.scenes) tessellate(World.scenes[key].scene);

// ---- shot definitions
const shots = [
  // Top-down town view ("minimap" style), north up
  { name: 'town_topdown', scene: 'town', fov: 58, w: 512, h: 512, fogScale: 0.08,
    pos: [0, 165, -16], look: [0, 0, -16] },

  // The 4 town-map camera presets from the in-game map
  { name: 'angle1_north_high', scene: 'town', fov: 60, w: 480, h: 270, fogScale: 0.45,
    pos: [0, 75, -55], look: [0, 0, -10] },
  { name: 'angle2_southwest', scene: 'town', fov: 60, w: 480, h: 270, fogScale: 0.45,
    pos: [-75, 42, 75], look: [0, 0, -12] },
  { name: 'angle3_river', scene: 'town', fov: 60, w: 480, h: 270,
    pos: [-85, 16, 15], look: [-30, 0, -15] },
  { name: 'angle4_cafe', scene: 'town', fov: 60, w: 480, h: 270,
    pos: [-12, 7, 8], look: [-12, 3, -12] },

  // Ground-level street view (like the reference stills)
  { name: 'street_cafe_st', scene: 'town', fov: 60, w: 480, h: 270,
    pos: [-4, 2.2, 2], look: [-13, 2, -9] },
  // README hero: exact in-game map preset "☕ Kissa Sun Close-Up" (higher res)
  { name: 'closeup_kissa_sun', scene: 'town', fov: 60, w: 640, h: 360,
    pos: [-12, 7, 8], look: [-12, 3, -12] },
  { name: 'street_balcony', scene: 'town', fov: 66, w: 480, h: 270,
    pos: [-14.2, 5.2, -6.4], look: [2, 1.0, 12] },
  { name: 'street_crossroads', scene: 'town', fov: 60, w: 480, h: 270,
    pos: [17, 10, 17], look: [0, 0, -2] },
  { name: 'street_crossroads_n', scene: 'town', fov: 60, w: 480, h: 270,
    pos: [7, 12, -17], look: [0, 0, 3] },
  { name: 'street_bridge', scene: 'town', fov: 60, w: 480, h: 270,
    pos: [-29, 2.6, 8], look: [-40, 0.6, -3] },
  { name: 'street_bridge_s', scene: 'town', fov: 55, w: 480, h: 270,
    pos: [-50, 9, 20], look: [-33, 0.5, -1] },
  { name: 'street_village', scene: 'town', fov: 60, w: 480, h: 270,
    pos: [6, 2.0, 36.6], look: [24, 1.0, 26] },
  { name: 'street_station', scene: 'town', fov: 60, w: 480, h: 270,
    pos: [-57, 2.8, -18], look: [-75, 1.4, -34] },
  { name: 'street_station_door', scene: 'town', fov: 60, w: 480, h: 270,
    pos: [-73, 2.0, -26], look: [-67.4, 1.6, -34.5] },
  { name: 'street_shrine', scene: 'town', fov: 60, w: 480, h: 270,
    pos: [15, 2.0, -48], look: [15, 2.5, -66] },
  { name: 'street_tunnel', scene: 'town', fov: 60, w: 480, h: 270,
    pos: [-78, 2.2, -62], look: [-78, 2.4, -80] },

  // Interiors
  { name: 'interior_cafe1f', scene: 'cafe1f', fov: 62, w: 480, h: 270,
    pos: [0.5, 1.9, 4.0], look: [-0.5, 0.8, -3.5] },
  { name: 'interior_apartment2f', scene: 'apartment2f', fov: 66, w: 480, h: 270,
    pos: [-5.0, 2.3, 3.0], look: [4.5, 0.5, -2.2] },
  { name: 'interior_mart', scene: 'mart', fov: 62, w: 480, h: 270,
    pos: [-5.5, 2.0, 4.8], look: [4.5, 0.9, -2.5] },
  { name: 'interior_postoffice', scene: 'postoffice', fov: 62, w: 480, h: 270,
    pos: [0.5, 1.8, 4.0], look: [0, 1.0, -4.0] },
  { name: 'interior_sento', scene: 'sento', fov: 62, w: 480, h: 270,
    pos: [5.8, 2.0, 4.4], look: [-3.5, 1.0, -4.5] },
  { name: 'interior_station', scene: 'station', fov: 62, w: 480, h: 270,
    pos: [0.5, 1.8, 3.8], look: [0, 1.0, -4.0] },
];

const filters = process.argv.slice(2);
for (const shot of shots) {
  if (filters.length && !filters.some((f) => shot.name.includes(f))) continue;
  const target = World.scenes[shot.scene];
  if (!target) { console.error('no scene:', shot.scene); continue; }
  const camera = new THREE.PerspectiveCamera(shot.fov, shot.w / shot.h, 0.1, 500);
  camera.userData.fogScale = shot.fogScale ?? 1;
  camera.position.set(...shot.pos);
  camera.lookAt(new THREE.Vector3(...shot.look));
  camera.updateProjectionMatrix();
  const t0 = Date.now();
  const rgba = softRender(target.scene, camera, shot.w, shot.h);
  const png = encodePNG(shot.w, shot.h, rgba);
  const outPath = path.join(OUT_DIR, shot.name + '.png');
  fs.writeFileSync(outPath, png);
  console.log(`saved ${path.relative(GAME, outPath)}  (${shot.w}x${shot.h}, ${Date.now() - t0}ms)`);
}
console.log('done.');