// Headless "title menu" screenshot for the README.
// Renders the town with the real in-game title camera pose (updateTitleCam,
// t=0 — exactly what a fresh page load shows) using tools/softrender.mjs,
// then composites a faithful recreation of the DOM #title-screen overlay
// (panel, title, subtitle, main-menu buttons) with tools/minicanvas.mjs.
//
// NOTE: the pixel font has no CJK glyphs, so the 喫茶サン headline is drawn
// as its romanization "KISSA SUN" (the game's own 3D signage is Latin-only
// too; the real menu uses a browser font for the kanji).
//
// Usage: node tools/title_shot.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createCanvasEl } from './minicanvas.mjs';
import { encodePNG } from './png.mjs';
import { makeRenderer } from './softrender.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const GAME = path.resolve(HERE, '..');
const OUT = path.join(GAME, 'screenshot', 'title_menu.png');
const W = 960, H = 540;

// ---- three.js + DOM stubs (same as screenshot.mjs)
const THREE_PATH = path.join(GAME, 'tests', 'three.module.js');
const THREE = await import(pathToFileURL(THREE_PATH).href);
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

// ---- build the game module
const html = fs.readFileSync(path.join(GAME, 'index.html'), 'utf8');
const body = html.match(/<script type="module">([\s\S]*?)<\/script>/)[1]
  .replace(/import \* as THREE from 'three';/, '');
const wrapperPath = path.join(GAME, 'tests', 'three-real-wrapper.mjs');
const buildPath = path.join(HERE, '.title_build.mjs');
fs.writeFileSync(buildPath,
  `import { THREE } from ${JSON.stringify(pathToFileURL(wrapperPath).href)};\n` + body +
  `\nexport { World };\n`);
const { World } = await import(pathToFileURL(buildPath).href + '?t=' + Date.now());

// ---- render the town with the real title camera pose (index.html updateTitleCam, t=0)
const town = World.scenes.town;
const camera = new THREE.PerspectiveCamera(60, W / H, 0.1, 400);
const titleT = 0; // fresh page load
const R = 62 + Math.sin(titleT * 0.11) * 6;
const a = titleT * 0.045;
const h = 30 + Math.sin(titleT * 0.07) * 2.5;
camera.position.set(Math.sin(a) * R, h, Math.cos(a) * R - 10);
camera.lookAt(0, 0, -10);
camera.updateProjectionMatrix();
const softRender = makeRenderer(THREE);
const rgba = softRender(town.scene, camera, W, H);

// ---- composite the #title-screen overlay
const cv = createCanvasEl();
cv.width = W; cv.height = H;
cv.data.set(rgba); // start from the 3D frame, alpha already 255
const ctx = cv.getContext('2d');
ctx.textAlign = 'center';

// full-screen tint: linear-gradient(rgba(8,10,22,0.08) -> rgba(8,10,22,0.42))
// (drawn strip-by-strip: minicanvas fillRect ignores gradient alpha)
for (let y = 0; y < H; y++) {
  const a = 0.08 + (0.42 - 0.08) * (y / H);
  ctx.fillStyle = `rgba(8,10,22,${a.toFixed(3)})`;
  ctx.fillRect(0, y, W, 1);
}
// radial warm glow at bottom center (approximation of the CSS radial-gradient)
for (let i = 24; i >= 1; i--) {
  ctx.fillStyle = `rgba(106,74,110,${(0.30 * (1 - i / 25)).toFixed(3)})`;
  const rr = i * 22;
  ctx.fillRect(W / 2 - rr, H * 1.2 - rr * 0.5, rr * 2, rr);
}

// ---- title panel: rgba(8,10,20,0.72), 1px border rgba(255,217,160,0.30), radius 18
const PW = 720, PH = 330, PX = (W - PW) / 2, PY = 140, RAD = 18;
function panelFill(style) {
  ctx.fillStyle = style;
  // rounded rect via stacked horizontal strips
  for (let y = 0; y < PH; y++) {
    let inset = 0;
    const dy = Math.min(y, PH - 1 - y);
    if (dy < RAD) inset = Math.round(RAD - Math.sqrt(RAD * RAD - (RAD - dy) * (RAD - dy)));
    ctx.fillRect(PX + inset, PY + y, PW - 2 * inset, 1);
  }
}
panelFill('rgba(8,10,20,0.72)');
// border (1px, inset by the rounded shape)
ctx.fillStyle = 'rgba(255,217,160,0.30)';
for (let y = 0; y < PH; y++) {
  let inset = 0;
  const dy = Math.min(y, PH - 1 - y);
  if (dy < RAD) inset = Math.round(RAD - Math.sqrt(RAD * RAD - (RAD - dy) * (RAD - dy)));
  if (inset === 0 || y === 0 || y === PH - 1) {
    ctx.fillRect(PX + inset, PY + y, 1, 1);
    ctx.fillRect(PX + PW - 1 - inset, PY + y, 1, 1);
  }
}
ctx.fillRect(PX + RAD, PY, PW - 2 * RAD, 1);
ctx.fillRect(PX + RAD, PY + PH - 1, PW - 2 * RAD, 1);

const cx = W / 2;
// h1: 64px letterspaced gold with hard shadows (drawn as KISSA SUN)
function bigTitle(text, dx, dy, color) {
  const scale = 8, cw = 6 * scale + 4; // glyph advance + 10px letter-spacing
  const total = text.length * cw - 4;
  let tx = cx - total / 2 + dx;
  ctx.font = '58px monospace';
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  for (const ch of text) {
    ctx.fillText(ch, tx, 236 + dy);
    tx += cw;
  }
  ctx.textAlign = 'center';
}
bigTitle('KISSA SUN', 7, 7, 'rgba(0,0,0,0.55)'); // 7px 7px 0 rgba(0,0,0,0.55)
bigTitle('KISSA SUN', 3, 3, '#7a3a10');          // 3px 3px 0 #7a3a10
bigTitle('KISSA SUN', 0, 0, '#ffdf9a');

// h2: subtitle with top/bottom rules
ctx.font = '17px monospace';
ctx.fillStyle = '#a8c4e8';
ctx.fillText('YAMABUKI-CHO ERRAND RUNNER', cx, 280);
ctx.fillStyle = 'rgba(168,196,232,0.5)';
ctx.fillRect(cx - 200, 258, 400, 1);
ctx.fillRect(cx - 200, 288, 400, 1);

// main-menu buttons: three stacked .menu-btn plates (330px wide, centered)
function menuButton(label, y, disabled) {
  const bw = 330 * (W / 960), bh = 42 * (W / 960), bx = cx - bw / 2;
  ctx.fillStyle = disabled ? 'rgba(38,53,90,0.45)' : '#22304f';
  ctx.fillRect(bx, y, bw, bh);
  ctx.strokeStyle = '#50679a';
  ctx.strokeRect(bx + 0.5, y + 0.5, bw - 1, bh - 1);
  ctx.font = '15px monospace';
  ctx.fillStyle = disabled ? 'rgba(207,224,255,0.45)' : '#cfe0ff';
  ctx.fillText(label, cx, y + bh / 2 + 5);
}
menuButton('> START NEW GAME', 330, false);
menuButton('> CONTINUE', 382, true);
menuButton('* OPTIONS', 434, false);

fs.writeFileSync(OUT, encodePNG(W, H, cv.data));
fs.unlinkSync(buildPath);
console.log('saved', path.relative(GAME, OUT), `(${W}x${H})`);