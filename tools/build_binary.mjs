#!/usr/bin/env node
/**
 * Builds the standalone Neutralino binary into export/.
 *
 * The repo's index.html is NEVER modified. This script copies it into
 * app/index.html and patches that copy so the Three.js import map points
 * at a local file instead of the CDN — that's what makes the packaged
 * binary work fully offline.
 *
 * Usage: node tools/build_binary.mjs
 */
import { readFile, writeFile, mkdir, copyFile, access, readdir, stat } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import os from 'node:os';

const ROOT = path.resolve(import.meta.dirname, '..');
const APP = path.join(ROOT, 'app');
const EXPORT = path.join(ROOT, 'export');
const THREE_URL = 'https://unpkg.com/three@0.160.0/build/three.module.js';
const NEU_CLIENT_URL = 'https://github.com/neutralinojs/neutralino.js/releases/download/v6.11.0/neutralino.js';
const BINARY_NAME = 'KissaSun';

async function fetchTo(url, dest) {
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) throw new Error('download failed (' + res.status + '): ' + url);
  await writeFile(dest, Buffer.from(await res.arrayBuffer()));
}

async function ensure(p) { await mkdir(p, { recursive: true }); }

// 1. Vendor three.module.js into app/resources/js/ (cached; refetch with --fresh-three)
const threePath = path.join(APP, 'resources', 'js', 'three.module.js');
await ensure(path.dirname(threePath));
const fresh = process.argv.includes('--fresh-three');
let needThree = fresh;
if (!needThree) {
  try { await access(threePath); } catch { needThree = true; }
}
if (needThree) {
  console.log('[build] fetching three.module.js ...');
  await fetchTo(THREE_URL, threePath);
}

// 1b. Vendor the Neutralino client library (required by neu build)
const clientPath = path.join(APP, 'resources', 'js', 'neutralino.js');
try { await access(clientPath); }
catch {
  console.log('[build] fetching neutralino.js client library ...');
  await ensure(path.dirname(clientPath));
  await fetchTo(NEU_CLIENT_URL, clientPath);
}

// 2. Copy + patch index.html into app/ (original stays untouched)
const src = await readFile(path.join(ROOT, 'index.html'), 'utf8');
if (!src.includes(THREE_URL)) throw new Error('CDN url not found in index.html — patch target changed');
let patched = src.replace(THREE_URL, './resources/js/three.module.js');

// --- Webview mouse-look compat patches (WebKitGTK pointer lock is unreliable:
// movementX can be mis-scaled, or the lock can be fake while clientX keeps
// moving). Applied only to the binary's copy; the repo's index.html is untouched.
const PATCHES = [
  {
    name: 'look sensitivity + toast',
    find: `let mouseDrag = null;
function applyMouseLook(dx, dy) {
  if (!gameStarted || UI.Dialogue.active || UI.Map.open) return;
  Cam.yaw -= dx * 0.0042;
  Cam.pitch = Math.max(0.10, Math.min(1.30, Cam.pitch + dy * 0.0032));
  Cam.manual = true;
}`,
    replace: `let mouseDrag = null;
/* [binary patch] tunable look sensitivity, [ / ] keys, persisted */
let LOOK_SENS = 1;
try { LOOK_SENS = parseFloat(localStorage.getItem('ks_look_sens')) || 1; } catch (e) {}
function lookSensSet(v) {
  LOOK_SENS = Math.max(0.25, Math.min(4, v));
  try { localStorage.setItem('ks_look_sens', String(LOOK_SENS)); } catch (e) {}
  let t = document.getElementById('__looktoast');
  if (!t) { t = document.createElement('div'); t.id = '__looktoast';
    t.style.cssText = 'position:absolute;left:50%;top:40%;transform:translateX(-50%);color:#ffe9c4;font:bold 18px "Courier New",monospace;text-shadow:1px 1px 0 #000;z-index:60;pointer-events:none;';
    document.body.appendChild(t); }
  t.textContent = 'look sensitivity x' + LOOK_SENS.toFixed(2);
  clearTimeout(t.__h); t.__h = setTimeout(() => t.remove(), 1500);
}
window.addEventListener('keydown', (e) => {
  if (e.code === 'BracketLeft') lookSensSet(LOOK_SENS / 1.25);
  if (e.code === 'BracketRight') lookSensSet(LOOK_SENS * 1.25);
});
function applyMouseLook(dx, dy) {
  if (!gameStarted || UI.Dialogue.active || UI.Map.open) return;
  dx *= LOOK_SENS; dy *= LOOK_SENS;
  Cam.yaw -= dx * 0.0042;
  Cam.pitch = Math.max(0.10, Math.min(1.30, Cam.pitch + dy * 0.0032));
  Cam.manual = true;
}`,
  },
  {
    name: 'pointer-lock fallback to clientX deltas',
    find: `window.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === canvas) {
    applyMouseLook(e.movementX || 0, e.movementY || 0);
  } else if (mouseDrag) {
    applyMouseLook(e.clientX - mouseDrag.x, e.clientY - mouseDrag.y);
    mouseDrag = { x: e.clientX, y: e.clientY };
  }
});`,
    replace: `window.addEventListener('mousemove', (e) => {
  /* [binary patch] WebKitGTK pointer-lock compat: if the cursor's clientX is
     still moving while 'locked', the lock is fake/mis-scaled — prefer the
     reliable clientX deltas over movementX. Under a real lock clientX is
     frozen, so this is a no-op on Chromium. */
  const locked = document.pointerLockElement === canvas;
  const liveDrag = mouseDrag && (e.clientX !== mouseDrag.x || e.clientY !== mouseDrag.y);
  if (locked && !liveDrag) {
    applyMouseLook(e.movementX || 0, e.movementY || 0);
  } else if (mouseDrag) {
    applyMouseLook(e.clientX - mouseDrag.x, e.clientY - mouseDrag.y);
    mouseDrag = { x: e.clientX, y: e.clientY };
  }
});`,
  },
];
for (const p of PATCHES) {
  if (!patched.includes(p.find)) throw new Error('mouse-look patch target not found: ' + p.name);
  patched = patched.replace(p.find, p.replace);
}
console.log('[build] applied ' + PATCHES.length + ' mouse-look compat patches');

await ensure(APP);
await writeFile(path.join(APP, 'index.html'), patched);
console.log('[build] app/index.html written (import map -> local three.module.js)');

// 3. Ensure Neutralino runtime binaries exist in bin/ (download once via neu)
try { await access(path.join(ROOT, 'bin')); }
catch {
  console.log('[build] bin/ missing — fetching Neutralino runtimes (neu update) ...');
  execFileSync('npx', ['neu', 'update'], { cwd: ROOT, stdio: 'inherit' });
}

// 4. neu build (single binary, resources embedded)
console.log('[build] running neu build --release --embed-resources ...');
execFileSync('npx', ['neu', 'build', '--release', '--embed-resources', '--clean'],
  { cwd: ROOT, stdio: 'inherit' });

// 5. Copy the binary for the current platform to export/
const platformTag =
  os.platform() === 'linux'   ? (os.arch() === 'arm64' ? 'linux_arm64' : os.arch() === 'arm' ? 'linux_armhf' : 'linux_x64') :
  os.platform() === 'darwin'  ? (os.arch() === 'arm64' ? 'mac_arm64' : 'mac_x64') :
  os.platform() === 'win32'   ? 'win_x64' : null;
if (!platformTag) throw new Error('unsupported platform');
const suffix = os.platform() === 'win32' ? '.exe' : '';
const built = path.join(ROOT, 'dist', BINARY_NAME, BINARY_NAME + '-' + platformTag + suffix);
await access(built);
await ensure(EXPORT);
const dest = path.join(EXPORT, BINARY_NAME + suffix);
await copyFile(built, dest);
// neu leaves stray artifacts around; keep export/ to just the binary
const { rm } = await import('node:fs/promises');
for (const junk of ['.tmp', 'neutralinojs.log']) {
  await rm(path.join(EXPORT, junk), { recursive: true, force: true });
}
console.log(`[build] done -> ${path.relative(ROOT, dest)}  (${((await stat(dest)).size / 1048576).toFixed(1)} MB)`);