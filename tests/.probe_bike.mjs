// one-off visual probe: render the player mounted on the bike
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createCanvasEl } from '../tools/minicanvas.mjs';
import { encodePNG } from '../tools/png.mjs';
import { makeRenderer } from '../tools/softrender.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const GAME = path.resolve(HERE, '..');
const THREE = await import(pathToFileURL(path.join(GAME, 'tests', 'three.module.js')).href);
THREE.ColorManagement.enabled = false;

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
globalThis.requestAnimationFrame = () => {};

const html = fs.readFileSync(path.join(GAME, 'index.html'), 'utf8');
const body = html.match(/<script type="module">([\s\S]*?)<\/script>/)[1]
  .replace(/import \* as THREE from 'three';/, '');
const buildPath = path.join(HERE, '.build_probe_bike.mjs');
fs.writeFileSync(buildPath,
  `import { THREE } from ${JSON.stringify(pathToFileURL(path.join(GAME, 'tests', 'three-real-wrapper.mjs')).href)};\n` + body +
  `\nexport { World, Player, Bike, mountBike, dismountBike, updatePlayer };\n`);
const game = await import(pathToFileURL(buildPath).href + '?t=' + Date.now());
const { World, Player, Bike, mountBike, dismountBike, updatePlayer } = game;

const softRender = makeRenderer(THREE);

// mount on Cafe Street and simulate a few pedaling frames
Player.mesh.position.set(-6, 0, -2.2);
Player.facing = Math.PI / 2; // heading east (+X)
Player.mesh.rotation.y = Player.facing;
mountBike();
Player.speed = 7.0;
for (let i = 0; i < 6; i++) Player.walkPhase += 0.35;
// apply the riding pose manually (updatePlayer needs full game state)
{
  const s = Math.sin(Player.walkPhase) * 0.38;
  const { arms, legs } = Player.mesh.userData.limbs;
  legs[0].rotation.x = -0.6 + s;
  legs[1].rotation.x = -0.6 - s;
  arms[0].rotation.x = arms[1].rotation.x = -1.05;
  Player.mesh.position.y = 0.12;
  Bike.mesh.position.set(Player.mesh.position.x, 0, Player.mesh.position.z);
  Bike.mesh.rotation.y = Player.facing;
  Bike.spin = 2.0;
  for (const w of Bike.wheels) w.rotation.x = -Bike.spin;
  Bike.crank.rotation.x = -Bike.spin;
}
World.scenes.town.scene.add(Bike.mesh);

const shots = [
  { name: 'bike_side', pos: [-6, 1.0, 1.6], look: [-6, 0.7, -2.2], fov: 50 },
  { name: 'bike_behind', pos: [-9.5, 1.6, -2.2], look: [-6, 0.8, -2.2], fov: 55 },
  { name: 'bike_front34', pos: [-3.6, 1.4, 0.6], look: [-6, 0.8, -2.2], fov: 55 },
];
for (const shot of shots) {
  const camera = new THREE.PerspectiveCamera(shot.fov, 512 / 320, 0.1, 500);
  camera.userData.fogScale = 0.6;
  camera.position.set(...shot.pos);
  camera.lookAt(new THREE.Vector3(...shot.look));
  camera.updateProjectionMatrix();
  const rgba = softRender(World.scenes.town.scene, camera, 512, 320);
  fs.writeFileSync(path.join(GAME, 'screenshot', 'tmp', shot.name + '.png'), encodePNG(512, 320, rgba));
  console.log('wrote', shot.name);
}