/* Equivalence probe: boots the game module (with Math.random seeded BEFORE
   the world builds) and dumps a deterministic snapshot: every scene graph,
   collider list, registry, NPC state — plus a full day/night sweep of the
   lighting rig. Usage:
     node tests/.probe_equiv.mjs <path-to-index.html> <out.json>          */
import fs from 'node:fs';

// deterministic PRNG (same seed every run, seeded before module import)
let seed = 123456789;
Math.random = () => {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
};

globalThis.performance = { now: () => 0 };
await import('./prelude.mjs');
await import('./three-real-wrapper.mjs');

const htmlPath = process.argv[2];
const html = fs.readFileSync(htmlPath, 'utf8');
const body = html.match(/<script type="module">([\s\S]*?)<\/script>/)[1]
  .replace(/import \* as THREE from 'three';/, '');
const tag = process.argv[3].replace(/\W/g, '_');
fs.writeFileSync(`./.build_probe_${tag}.mjs`,
  `import { THREE } from './three-real-wrapper.mjs';\n` + body +
  `\nexport { World, Player, NPCs, Quests, GameState, updateEnvironment, Cam, camera };\n`);
const { World, Player, NPCs, Quests, GameState, updateEnvironment } =
  await import(`./.build_probe_${tag}.mjs?t=${Date.now()}`);

const r6 = (v) => Math.round(v * 1e6) / 1e6;
const vec = (v) => [r6(v.x), r6(v.y), r6(v.z)];
const col = (c) => (c ? [r6(c.r), r6(c.g), r6(c.b)] : null);

function meshRecord(o) {
  const rec = { t: o.type, p: vec(o.position), r: vec(o.rotation), s: vec(o.scale) };
  if (o.geometry && o.geometry.parameters) rec.g = [o.geometry.type, o.geometry.parameters];
  const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
  rec.m = mats.map((m) => [m.type, m.color ? m.color.getHexString() : null,
    m.opacity, !!m.transparent, m.emissive ? m.emissive.getHexString() : null]);
  return rec;
}

function sceneDump(scene) {
  const objs = [];
  scene.traverse((o) => { if (o !== scene) objs.push(meshRecord(o)); });
  const ud = scene.userData;
  return {
    objs,
    bg: scene.background ? scene.background.getHexString() : null,
    fog: scene.fog ? [scene.fog.density] : null,
    colliders: (ud.colliders || []).map((c) => Object.fromEntries(
      Object.entries(c).map(([k, v]) => [k, typeof v === 'number' ? r6(v) : v]))),
    nightLights: (ud.nightLights || []).length,
    roomDims: ud.roomDims || null,
    balcony: ud.balcony || null,
    interactiveObjects: ud.interactiveObjects || [],
  };
}

function lightDump() {
  const out = {};
  for (const [name, s] of Object.entries(World.scenes)) {
    const li = s.scene.userData.lights;
    out[name] = {
      bg: col(s.scene.background),
      fogColor: col(s.scene.fog.color), fogDensity: r6(s.scene.fog.density),
      sun: li.sun ? { pos: vec(li.sun.position), color: col(li.sun.color), i: r6(li.sun.intensity),
        tgt: vec(li.sun.target.position) } : null,
      amb: li.amb ? { color: col(li.amb.color), i: r6(li.amb.intensity) } : null,
      hemi: li.hemi ? { i: r6(li.hemi.intensity) } : null,
      lamps: (s.scene.userData.indoorLamps || []).map((l) => r6(l.light.intensity)),
      nightLamps: (s.scene.userData.nightLights || []).map((l) => r6(l.light.intensity)),
      winFx: (s.scene.userData.windowFx || []).map((f) => [col(f.pane.color), col(f.patch.color), r6(f.patch.opacity)]),
    };
  }
  return out;
}

const snapshot = {};
for (const mins of [0, 5 * 60, 6 * 60 + 30, 12 * 60, 17 * 60, 18 * 60 + 30, 19 * 60 + 30, 21 * 60, 23 * 60 + 59]) {
  GameState.timeMin = mins;
  updateEnvironment();
  snapshot[mins] = lightDump();
}
GameState.timeMin = 9 * 60;

const out = {
  scenes: Object.fromEntries(Object.entries(World.scenes)
    .map(([name, s]) => [name, sceneDump(s.scene)])),
  doors: World.doors,
  mapRects: World.mapRects,
  trees: (World.trees || []).length,
  riverRocks: (World.riverRocks || []).map(([x, z]) => [r6(x), r6(z)]),
  animated: World.animated.length,
  npcs: Object.fromEntries(Object.entries(NPCs)
    .map(([id, n]) => [id, { pos: vec(n.mesh.position), ry: r6(n.mesh.rotation.y) }])),
  player: { pos: vec(Player.mesh.position), facing: r6(Player.facing) },
  questList: Quests.list,
  lighting: snapshot,
};
fs.writeFileSync(process.argv[3], JSON.stringify(out, null, 1));
console.log('probe written to', process.argv[3]);