#!/usr/bin/env node
/**
 * Builds the standalone Yamabuki-cho Map Editor binary into
 * packaging-editor/export/.
 *
 * The repo's editors/map_editor.html is NEVER modified. This script copies it
 * into packaging-editor/app/index.html and patches that copy so the Three.js
 * and OrbitControls CDN <script> tags point at vendored local files — that's
 * what makes the packaged binary work fully offline.
 *
 * Usage: node tools/build_editor_binary.mjs [--fresh]
 *   --fresh  re-download the vendored libraries even if cached
 */
import { readFile, writeFile, mkdir, access, stat, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const PKG = path.join(ROOT, 'packaging-editor');   // neu project: config, node_modules, outputs
const APP = path.join(PKG, 'app');
const EXPORT = path.join(PKG, 'export');
const SRC = path.join(ROOT, 'editors', 'map_editor.html');
const BINARY_NAME = 'KissaMapEditor';

const VENDOR = {
  'three.min.js': 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',
  'OrbitControls.js': 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js',
  'neutralino.js': 'https://github.com/neutralinojs/neutralino.js/releases/download/v6.11.0/neutralino.js',
};

async function fetchTo(url, dest) {
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) throw new Error('download failed (' + res.status + '): ' + url);
  await writeFile(dest, Buffer.from(await res.arrayBuffer()));
}
async function ensure(p) { await mkdir(p, { recursive: true }); }

const fresh = process.argv.includes('--fresh');

// 1. Vendor three.js r128 (UMD), OrbitControls (examples/js global build)
//    and the Neutralino client library into app/resources/js/ (cached).
const resDir = path.join(APP, 'resources', 'js');
await ensure(resDir);
for (const [name, url] of Object.entries(VENDOR)) {
  const dest = path.join(resDir, name);
  try {
    if (fresh) throw new Error('fresh');
    await access(dest);
  } catch {
    console.log('[build] fetching ' + name + ' ...');
    await fetchTo(url, dest);
  }
}

// 2. Copy + patch the editor into app/ (the repo copy stays untouched)
let patched = await readFile(SRC, 'utf8');
const PATCHES = [
  ['https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', './resources/js/three.min.js'],
  ['https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js', './resources/js/OrbitControls.js'],
];
for (const [find, replace] of PATCHES) {
  if (!patched.includes(find)) throw new Error('patch target not found in map_editor.html: ' + find);
  patched = patched.replace(find, replace);
}
await ensure(APP);
await writeFile(path.join(APP, 'index.html'), patched);
console.log('[build] app/index.html written (CDN scripts -> local resources/js/)');

// 3. Ensure neu is installed in the packaging project
try { await access(path.join(PKG, 'node_modules', '.bin', 'neu')); }
catch {
  console.log('[build] installing @neutralinojs/neu ...');
  execFileSync('npm', ['install', '--no-audit', '--no-fund'], { cwd: PKG, stdio: 'inherit' });
}

// 4. Ensure Neutralino runtime binaries exist (download once via neu update)
try { await access(path.join(PKG, 'bin')); }
catch {
  console.log('[build] bin/ missing — fetching Neutralino runtimes (neu update) ...');
  execFileSync('npx', ['neu', 'update'], { cwd: PKG, stdio: 'inherit' });
}

// 5. neu build (resources embedded)
console.log('[build] running neu build --release --embed-resources --clean ...');
execFileSync('npx', ['neu', 'build', '--release', '--embed-resources', '--clean'],
  { cwd: PKG, stdio: 'inherit' });

// 6. Copy the release binaries to export/
const TARGETS = [
  { tag: 'linux_x64',    out: 'KissaMapEditor-linux-x64' },
  { tag: 'mac_universal', out: 'KissaMapEditor-mac-universal' },
  { tag: 'win_x64',      out: 'KissaMapEditor-win-x64.exe' },
];
await ensure(EXPORT);
for (const t of TARGETS) {
  const built = path.join(PKG, 'dist', BINARY_NAME,
    BINARY_NAME + '-' + t.tag + (t.out.endsWith('.exe') ? '.exe' : ''));
  await access(built);
  await writeFile(path.join(EXPORT, t.out), await readFile(built));
  const s = (await stat(path.join(EXPORT, t.out))).size / 1048576;
  console.log(`[build] export/${t.out}  (${s.toFixed(1)} MB)`);
}
for (const junk of ['.tmp', 'neutralinojs.log']) {
  await rm(path.join(EXPORT, junk), { recursive: true, force: true });
}
console.log('[build] done');