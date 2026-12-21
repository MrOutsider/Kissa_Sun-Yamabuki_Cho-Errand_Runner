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
  `\nexport { World, Player, NPCs };\n`);
const game = await import(pathToFileURL(buildPath).href + '?t=' + Date.now());

const { World, Player } = game;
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

  // Player model close-up at the spawn point (editor-model QA)
  { name: 'player_closeup', scene: 'town', fov: 45, w: 480, h: 360,
    pos: [-10.6, 1.5, -1.9], look: [-12, 0.8, -4] },
  { name: 'player_closeup_bike', scene: 'town', fov: 45, w: 480, h: 360,
    pos: [-10.6, 1.5, -1.9], look: [-12, 0.8, -4], helmet: true },

  // Overhead QA angles (the in-game map is a single top-down view now)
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
    pos: [-57, 2.8, -22], look: [-66, 1.6, -41] },
  { name: 'street_station_door', scene: 'town', fov: 60, w: 480, h: 270,
    pos: [-73, 2.0, -33], look: [-67.4, 1.6, -41] },
  { name: 'street_shrine', scene: 'town', fov: 60, w: 480, h: 270,
    pos: [15, 2.0, -48], look: [15, 2.5, -66] },
  { name: 'street_tunnel', scene: 'town', fov: 60, w: 480, h: 270,
    pos: [-78, 2.2, -62], look: [-78, 2.4, -80] },

  // ---- per-building QA shots (screenshot/tmp/): one per structure, framed
  // from the sidewalk its door should be reachable from ----
  ...[
    // north side of Cafe St (facades face +Z toward the road)
    ['b_kissa_sun',    [-13.6, 2.4, 0.5], [-13.6, 2.2, -10]],
    ['b_post_office',  [24, 2.4, 0.5],    [24, 2.2, -10]],
    ['b_neighbor_west',[ -21.5, 2.4, -1], [-21.5, 1.8, -12]],
    ['b_north_lane',   [-19, 55, -25], [-19, 0, -25], 40],
    ['b_corner_shop',  [-11, 2.4, -33],   [-11, 1.6, -42]],
    ['b_east_row',     [38, 2.6, -3],     [38, 1.6, -13]],
    ['b_north_filler', [33, 3.0, -6],     [33, 1.2, -16]],
    ['b_north_ring',   [0, 5.0, -64],     [0, 1.2, -78]],
    // south side of Cafe St (facades face -Z toward the road)
    ['b_sento',        [-22, 2.4, -0.5],  [-22, 2.2, 10]],
    ['b_koban',        [-10, 2.4, -0.5],  [-10, 2.2, 10]],
    ['b_clinic',       [6, 2.4, -0.5],    [6, 2.2, 10]],
    ['b_mart',         [24.6, 2.4, -0.5], [22, 2.2, 10]],
    ['b_town_hall',    [42, 2.4, -0.5],   [42, 2.2, 10]],
    ['b_south_gap',    [-15, 2.6, 6],     [-15, 1.5, 16]],
    // west of the crossroads
    ['b_bike_repair',  [-3.5, 2.2, 20.5], [-11, 1.6, 20.5]],
    ['b_west_cottages',[-36, 4.5, 22],    [-47, 1.5, 22]],
    ['b_station',      [-71.0, 2.4, -37.5], [-67.4, 1.8, -41.5]],
    ['b_station_platform', [-70, 3.0, -20], [-70, 1.0, -38]],
    // shrine + north path
    ['b_shrine',       [15, 2.4, -48],    [15, 2.6, -66]],
    ['b_shrine_path',  [15, 3.0, -30],    [15, 1.5, -44]],
    // village clusters
    ['b_se_village',   [31, 6.0, 17.5],   [25, 1.2, 30]],
    ['b_south_village',[25, 4.0, 40],     [25, 1.2, 54]],
    ['b_south_ring',   [0, 5.0, 47],      [0, 1.2, 59]],
    ['b_east_ring',    [64, 3.0, 1],      [74, 1.4, -3]],
  ].map(([name, pos, look, fov]) => ({
    name, scene: 'town', fov: fov ?? 62, w: 512, h: 320, fogScale: 0.5, pos, look, tmp: true,
  })),
  // fresh high-res top-down for layout QA
  { name: 'tmp_topdown', scene: 'town', fov: 58, w: 1024, h: 1024, fogScale: 0.05,
    pos: [0, 150, -12], look: [0, 0, -12], tmp: true },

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
  // optional rider pose for player QA shots: helmet on, mid walk cycle
  const helmetWas = Player.mesh.userData.helmet.visible;
  if (shot.helmet) Player.mesh.userData.helmet.visible = true;
  const t0 = Date.now();
  const rgba = softRender(target.scene, camera, shot.w, shot.h);
  Player.mesh.userData.helmet.visible = helmetWas;
  const png = encodePNG(shot.w, shot.h, rgba);
  const outDir = shot.tmp ? path.join(OUT_DIR, 'tmp') : OUT_DIR;
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, shot.name + '.png');
  fs.writeFileSync(outPath, png);
  console.log(`saved ${path.relative(GAME, outPath)}  (${shot.w}x${shot.h}, ${Date.now() - t0}ms)`);
}
console.log('done.');