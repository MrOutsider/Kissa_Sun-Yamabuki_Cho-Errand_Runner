#!/usr/bin/env node
/**
 * Builds the standalone Neutralino binary into packaging/export/.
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
const PKG = path.join(ROOT, 'packaging');   // neu project: config, node_modules, build outputs
const APP = path.join(PKG, 'app');
const EXPORT = path.join(PKG, 'export');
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

// --- Webview mouse-look compat patch (WebKitGTK pointer lock is unreliable:
// movementX can be mis-scaled, or the lock can be fake while clientX keeps
// moving). Applied only to the binary's copy; the repo's index.html is
// untouched. (Sensitivity is no longer patched in — index.html now ships
// the Options slider + [ / ] keys itself.)
const PATCHES = [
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
try { await access(path.join(PKG, 'bin')); }
catch {
  console.log('[build] bin/ missing — fetching Neutralino runtimes (neu update) ...');
  execFileSync('npx', ['neu', 'update'], { cwd: PKG, stdio: 'inherit' });
}

// 4. neu build (single binary, resources embedded; runs in packaging/ where
//    neutralino.config.json + package.json now live)
console.log('[build] running neu build --release --embed-resources ...');
execFileSync('npx', ['neu', 'build', '--release', '--embed-resources', '--clean'],
  { cwd: PKG, stdio: 'inherit' });

// 5. Copy the release binaries to export/ (neu builds all platforms every run)
const TARGETS = [
  { tag: 'linux_x64',    out: 'KissaSun-linux-x64' },
  { tag: 'mac_universal', out: 'KissaSun-mac-universal' },
  { tag: 'win_x64',      out: 'KissaSun-win-x64.exe' },
];
await ensure(EXPORT);
for (const t of TARGETS) {
  const built = path.join(PKG, 'dist', BINARY_NAME, BINARY_NAME + '-' + t.tag + (t.out.endsWith('.exe') ? '.exe' : ''));
  await access(built);
  await copyFile(built, path.join(EXPORT, t.out));
  const s = (await stat(path.join(EXPORT, t.out))).size / 1048576;
  console.log(`[build] export/${t.out}  (${s.toFixed(1)} MB)`);
}
// neu leaves stray artifacts around; keep export/ to just the binary
const { rm } = await import('node:fs/promises');
for (const junk of ['.tmp', 'neutralinojs.log']) {
  await rm(path.join(EXPORT, junk), { recursive: true, force: true });
}
console.log('[build] done');