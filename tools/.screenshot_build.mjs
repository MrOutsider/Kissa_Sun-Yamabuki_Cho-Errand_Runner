import { THREE } from "file:///data/pi/Game/tests/three-real-wrapper.mjs";



/* =====================================================================
   1. AUDIO SYNTHESIZER — procedural Web Audio: cicadas, footsteps,
      coffee pour, e-piano chords, quest chime, river rumble
   ===================================================================== */
const AudioSynth = {
  ctx: null, master: null, started: false,
  cicadaGain: null, riverGain: null, ambienceOn: false,

  init() {
    if (this.started) return;
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(this.ctx.destination);
    this.started = true;
    this._buildAmbience();
    this._playAmbientChordLoop();
  },

  _noiseBuffer(seconds = 2) {
    const len = this.ctx.sampleRate * seconds;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  },

  _buildAmbience() {
    // Cicadas: band-passed noise pulsing with an LFO
    const cicSrc = this.ctx.createBufferSource();
    cicSrc.buffer = this._noiseBuffer(3); cicSrc.loop = true;
    const cicBP = this.ctx.createBiquadFilter();
    cicBP.type = 'bandpass'; cicBP.frequency.value = 5200; cicBP.Q.value = 14;
    this.cicadaGain = this.ctx.createGain(); this.cicadaGain.gain.value = 0.012;
    const lfo = this.ctx.createOscillator(); lfo.frequency.value = 7.3;
    const lfoAmt = this.ctx.createGain(); lfoAmt.gain.value = 0.008;
    lfo.connect(lfoAmt); lfoAmt.connect(this.cicadaGain.gain);
    cicSrc.connect(cicBP); cicBP.connect(this.cicadaGain);
    this.cicadaGain.connect(this.master);
    cicSrc.start(); lfo.start();

    // River rumble: low-passed noise
    const rivSrc = this.ctx.createBufferSource();
    rivSrc.buffer = this._noiseBuffer(4); rivSrc.loop = true;
    const rivLP = this.ctx.createBiquadFilter();
    rivLP.type = 'lowpass'; rivLP.frequency.value = 320;
    this.riverGain = this.ctx.createGain(); this.riverGain.gain.value = 0.02;
    rivSrc.connect(rivLP); rivLP.connect(this.riverGain);
    this.riverGain.connect(this.master);
    rivSrc.start();
  },

  setRiverIntensity(v) { // louder near the river
    if (this.riverGain) this.riverGain.gain.linearRampToValueAtTime(0.02 + v * 0.06, this.ctx.currentTime + 0.3);
  },
  setCicadaIntensity(v) {
    if (this.cicadaGain) this.cicadaGain.gain.linearRampToValueAtTime(0.008 + v * 0.02, this.ctx.currentTime + 0.5);
  },

  tone(freq, dur, type = 'sine', vol = 0.2, when = 0) {
    if (!this.started) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator(); o.type = type; o.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.05);
  },

  footstep(wood = false) {
    if (!this.started) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer(0.08);
    const f = this.ctx.createBiquadFilter();
    f.type = wood ? 'lowpass' : 'bandpass';
    f.frequency.value = wood ? 220 : 700;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(wood ? 0.10 : 0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t);
  },

  coffeePour() {
    if (!this.started) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer(0.9);
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.setValueAtTime(900, t);
    f.frequency.exponentialRampToValueAtTime(2400, t + 0.8); f.Q.value = 3;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.09, t + 0.1);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t);
  },

  chime() { // quest complete
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.16, i * 0.09));
  },
  pickup() { this.tone(660, 0.12, 'square', 0.10); this.tone(880, 0.18, 'square', 0.10, 0.09); },
  doorOpen() { this.tone(392, 0.14, 'sine', 0.12); this.tone(523.25, 0.2, 'sine', 0.12, 0.1); },

  _chordTimer: null,
  _playAmbientChordLoop() {
    // Cozy electric-piano chords: Fmaj7 - Am7 - Dm7 - Gm7 loop
    const chords = [
      [174.61, 220.00, 261.63, 329.63],
      [220.00, 261.63, 329.63, 392.00],
      [146.83, 220.00, 261.63, 349.23],
      [196.00, 233.08, 293.66, 349.23],
    ];
    let idx = 0;
    const play = () => {
      if (!this.started) return;
      const c = chords[idx % chords.length]; idx++;
      c.forEach((f, i) => {
        this.tone(f, 2.6, 'sine', 0.045, i * 0.04);
        this.tone(f * 2, 1.8, 'sine', 0.012, i * 0.04);
      });
    };
    play();
    this._chordTimer = setInterval(play, 3400);
  }
};

/* =====================================================================
   2. TEXTURE FACTORY — procedural canvas textures (PS1 aesthetic)
   ===================================================================== */
const TextureFactory = {
  cache: {},

  _make(key, w, h, draw) {
    if (this.cache[key]) return this.cache[key];
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    draw(g, w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    this.cache[key] = tex;
    return tex;
  },

  asphalt() {
    return this._make('asphalt', 64, 64, (g) => {
      g.fillStyle = '#3d3f45'; g.fillRect(0, 0, 64, 64);
      for (let i = 0; i < 260; i++) {
        g.fillStyle = Math.random() > 0.5 ? '#46484f' : '#34363c';
        g.fillRect(Math.random() * 64 | 0, Math.random() * 64 | 0, 1, 1);
      }
    });
  },

  crosswalk() {
    return this._make('crosswalk', 64, 64, (g) => {
      g.fillStyle = '#3d3f45'; g.fillRect(0, 0, 64, 64);
      g.fillStyle = '#e8e8e8';
      for (let x = 2; x < 64; x += 12) g.fillRect(x, 8, 7, 48);
      for (let i = 0; i < 120; i++) {
        g.fillStyle = 'rgba(61,63,69,0.5)';
        g.fillRect(Math.random() * 64 | 0, Math.random() * 64 | 0, 1, 1);
      }
    });
  },

  roadline() {
    return this._make('roadline', 64, 16, (g) => {
      g.fillStyle = '#3d3f45'; g.fillRect(0, 0, 64, 16);
      g.fillStyle = '#e0c840'; g.fillRect(0, 7, 34, 3);
    });
  },

  grass() {
    return this._make('grass', 64, 64, (g) => {
      g.fillStyle = '#5a8a3c'; g.fillRect(0, 0, 64, 64);
      for (let i = 0; i < 420; i++) {
        const shades = ['#4e7c33', '#649a44', '#6fa54c', '#547f38'];
        g.fillStyle = shades[Math.random() * 4 | 0];
        g.fillRect(Math.random() * 64 | 0, Math.random() * 64 | 0, 1 + (Math.random() * 2 | 0), 1);
      }
    });
  },

  ricePaddy() {
    return this._make('paddy', 64, 64, (g) => {
      g.fillStyle = '#7ab04a'; g.fillRect(0, 0, 64, 64);
      g.strokeStyle = '#8fc45c'; g.lineWidth = 1;
      for (let y = 2; y < 64; y += 5) {
        g.beginPath(); g.moveTo(0, y); g.lineTo(64, y); g.stroke();
      }
      for (let i = 0; i < 100; i++) {
        g.fillStyle = '#9ad066';
        g.fillRect(Math.random() * 64 | 0, Math.random() * 64 | 0, 1, 2);
      }
    });
  },

  water() {
    return this._make('water', 64, 64, (g) => {
      g.fillStyle = '#2e6a8f'; g.fillRect(0, 0, 64, 64);
      g.strokeStyle = 'rgba(160,220,240,0.5)'; g.lineWidth = 1;
      for (let i = 0; i < 10; i++) {
        const y = Math.random() * 64 | 0;
        g.beginPath(); g.moveTo(0, y);
        for (let x = 0; x <= 64; x += 8) g.lineTo(x, y + (Math.random() * 3 - 1.5 | 0));
        g.stroke();
      }
      for (let i = 0; i < 60; i++) {
        g.fillStyle = 'rgba(200,235,250,0.35)';
        g.fillRect(Math.random() * 64 | 0, Math.random() * 64 | 0, 2, 1);
      }
    });
  },

  wood(dark = false) {
    return this._make('wood' + dark, 64, 64, (g) => {
      const base = dark ? '#5a3a22' : '#9a6b3f';
      g.fillStyle = base; g.fillRect(0, 0, 64, 64);
      for (let y = 0; y < 64; y += 8) {
        g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, y, 64, 1);
        for (let i = 0; i < 10; i++) {
          g.fillStyle = 'rgba(0,0,0,0.06)';
          g.fillRect(Math.random() * 64 | 0, y + 2 + (Math.random() * 5 | 0), 8 + Math.random() * 20 | 0, 1);
        }
      }
    });
  },

  tatami() {
    return this._make('tatami', 64, 64, (g) => {
      g.fillStyle = '#b8a86a'; g.fillRect(0, 0, 64, 64);
      for (let y = 0; y < 64; y += 3) {
        g.fillStyle = y % 6 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.05)';
        g.fillRect(0, y, 64, 1);
      }
      g.fillStyle = '#3a5a3a';
      g.fillRect(0, 0, 3, 64); g.fillRect(61, 0, 3, 64);
    });
  },

  tile(color = '#cfd8dc') {
    return this._make('tile' + color, 64, 64, (g) => {
      g.fillStyle = color; g.fillRect(0, 0, 64, 64);
      g.strokeStyle = 'rgba(0,0,0,0.25)';
      for (let x = 0; x <= 64; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 64); g.stroke(); }
      for (let y = 0; y <= 64; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(64, y); g.stroke(); }
      for (let i = 0; i < 60; i++) {
        g.fillStyle = 'rgba(0,0,0,0.05)';
        g.fillRect(Math.random() * 64 | 0, Math.random() * 64 | 0, 2, 2);
      }
    });
  },

  brick() {
    return this._make('brick', 64, 64, (g) => {
      g.fillStyle = '#8a4a3a'; g.fillRect(0, 0, 64, 64);
      g.fillStyle = '#a05a46';
      for (let y = 0; y < 64; y += 8) {
        const off = (y / 8) % 2 ? 8 : 0;
        for (let x = -8; x < 64; x += 16) g.fillRect(x + off + 1, y + 1, 14, 6);
      }
      g.fillStyle = 'rgba(0,0,0,0.15)';
      for (let i = 0; i < 50; i++) g.fillRect(Math.random() * 64 | 0, Math.random() * 64 | 0, 1, 1);
    });
  },

  plaster(color = '#e8dcc0') {
    return this._make('plaster' + color, 64, 64, (g) => {
      g.fillStyle = color; g.fillRect(0, 0, 64, 64);
      for (let i = 0; i < 220; i++) {
        g.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.05)';
        g.fillRect(Math.random() * 64 | 0, Math.random() * 64 | 0, 1, 1);
      }
      g.fillStyle = 'rgba(90,70,50,0.5)';
      for (let y = 0; y < 64; y += 16) g.fillRect(0, y, 64, 1);
    });
  },

  corrugated() {
    return this._make('corrugated', 64, 64, (g) => {
      g.fillStyle = '#9aa4ac'; g.fillRect(0, 0, 64, 64);
      for (let x = 0; x < 64; x += 6) {
        g.fillStyle = 'rgba(0,0,0,0.16)'; g.fillRect(x, 0, 2, 64);
        g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x + 3, 0, 2, 64);
      }
    });
  },

  rooftile() {
    return this._make('rooftile', 64, 64, (g) => {
      g.fillStyle = '#4a5a6e'; g.fillRect(0, 0, 64, 64);
      for (let y = 0; y < 64; y += 10) {
        g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, y, 64, 2);
        g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(0, y + 2, 64, 2);
      }
    });
  },

  shoji() {
    return this._make('shoji', 64, 64, (g) => {
      g.fillStyle = '#f2ecd8'; g.fillRect(0, 0, 64, 64);
      g.strokeStyle = '#7a5a38'; g.lineWidth = 2;
      for (let x = 0; x <= 64; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 64); g.stroke(); }
      for (let y = 0; y <= 64; y += 10) { g.beginPath(); g.moveTo(0, y); g.lineTo(64, y); g.stroke(); }
      g.lineWidth = 4; g.strokeRect(0, 0, 64, 64);
    });
  },

  sign(text, bg = '#2a3a2a', fg = '#ffe9b0', w = 128, h = 48, font = 26) {
    return this._make('sign:' + text + bg, w, h, (g) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.strokeStyle = fg; g.lineWidth = 3; g.strokeRect(3, 3, w - 6, h - 6);
      g.fillStyle = fg; g.font = `bold ${font}px 'Courier New', monospace`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, w / 2, h / 2 + 1);
    });
  },

  stairsdown() {
    return this._make('stairsdown', 64, 64, (g) => {
      g.fillStyle = '#241a10'; g.fillRect(0, 0, 64, 64);      // dark stairwell
      // wooden frame around the opening
      g.fillStyle = '#6a4e30';
      g.fillRect(0, 0, 64, 7); g.fillRect(0, 57, 64, 7);
      g.fillRect(0, 0, 7, 64); g.fillRect(57, 0, 7, 64);
      // steps descending into shadow
      const cols = ['#8a6a48', '#6f5439', '#55402b', '#3d2e1e', '#2c2013'];
      cols.forEach((c, i) => { g.fillStyle = c; g.fillRect(9, 9 + i * 9, 46, 7); });
      // cream down-arrow
      g.fillStyle = '#ffe9b0';
      g.beginPath(); g.moveTo(24, 24); g.lineTo(40, 24); g.lineTo(32, 40); g.closePath(); g.fill();
    });
  },

  noren(char, bg = '#2a4a7a') {
    return this._make('noren' + char + bg, 64, 64, (g) => {
      g.fillStyle = bg; g.fillRect(0, 0, 64, 64);
      g.fillStyle = '#fff'; g.font = "bold 40px serif";
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(char, 32, 34);
      g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(0, 60, 64, 4);
    });
  },

  awning() {
    return this._make('awning', 64, 32, (g) => {
      for (let x = 0; x < 64; x += 8) {
        g.fillStyle = (x / 8) % 2 ? '#e8e0cc' : '#3a7a4a';
        g.fillRect(x, 0, 8, 32);
      }
      g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(0, 28, 64, 4);
    });
  },

  vending() {
    return this._make('vending', 64, 128, (g) => {
      g.fillStyle = '#b02828'; g.fillRect(0, 0, 64, 128);
      g.fillStyle = '#f0f0f0'; g.fillRect(6, 8, 52, 62);
      const cols = ['#e04040', '#4080e0', '#40c060', '#e0a020', '#9040c0', '#e07020'];
      for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) {
        g.fillStyle = cols[(r * 5 + c) % 6];
        g.fillRect(9 + c * 10, 12 + r * 20, 7, 14);
      }
      g.fillStyle = '#301010'; g.fillRect(8, 80, 48, 14);
      g.fillStyle = '#802020'; g.fillRect(6, 100, 52, 22);
      g.fillStyle = '#fff'; g.font = 'bold 9px monospace'; g.textAlign = 'center';
      g.fillText('ドリンク', 32, 90);
    });
  },

  fujiMural() {
    return this._make('fujimural', 128, 64, (g) => {
      const sky = g.createLinearGradient(0, 0, 0, 64);
      sky.addColorStop(0, '#7ab0d8'); sky.addColorStop(1, '#d8e8f0');
      g.fillStyle = sky; g.fillRect(0, 0, 128, 64);
      g.fillStyle = '#5a6a8a';
      g.beginPath(); g.moveTo(24, 64); g.lineTo(64, 12); g.lineTo(104, 64); g.closePath(); g.fill();
      g.fillStyle = '#fff';
      g.beginPath(); g.moveTo(52, 28); g.lineTo(64, 12); g.lineTo(76, 28);
      g.lineTo(70, 24); g.lineTo(64, 30); g.lineTo(58, 24); g.closePath(); g.fill();
      g.fillStyle = '#4a7a4a'; g.fillRect(0, 56, 128, 8);
    });
  },

  chalkboard() {
    return this._make('chalk', 64, 96, (g) => {
      g.fillStyle = '#6a4a2a'; g.fillRect(0, 0, 64, 96);
      g.fillStyle = '#20301f'; g.fillRect(5, 5, 54, 86);
      g.fillStyle = '#e8e8d8'; g.font = 'bold 10px monospace'; g.textAlign = 'center';
      g.fillText('MENU', 32, 20);
      g.font = '8px monospace';
      g.fillText('DRIP ¥350', 32, 36); g.fillText('CAFE ¥400', 32, 48);
      g.fillText('PARFAIT', 32, 60); g.fillText('¥450', 32, 70);
    });
  },

  timetable() {
    return this._make('timetable', 96, 64, (g) => {
      g.fillStyle = '#e8e4d0'; g.fillRect(0, 0, 96, 64);
      g.fillStyle = '#b02828'; g.fillRect(0, 0, 96, 12);
      g.fillStyle = '#fff'; g.font = 'bold 9px monospace'; g.textAlign = 'center';
      g.fillText('山吹駅 YAMABUKI', 48, 9);
      g.fillStyle = '#333'; g.font = '7px monospace'; g.textAlign = 'left';
      const rows = ['6:12  SAKURA', '8:45  LOCAL ', '12:03 LOCAL ', '17:30  LOCAL ', '19:55  LOCAL '];
      rows.forEach((r, i) => g.fillText(r, 8, 24 + i * 9));
    });
  },
};

/* =====================================================================
   2b. RENDERER & CAMERA — low internal res, upscaled with pixelation
   ===================================================================== */
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.setSize(480, 270, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;

const camera = new THREE.PerspectiveCamera(60, 480 / 270, 0.1, 400);
camera.position.set(0, 10, 20);

/* =====================================================================
   3. WORLD BUILDER — Yamabuki-cho exterior + 6 interior rooms
   Coordinate system: -Z = North, +Z = South, X = East/West.
   Interiors live in their own THREE.Scene (zero-loading swaps).
   ===================================================================== */

const World = {
  scenes: {},     // name -> { scene, spawn: {x, z, ry}, outdoor: bool }
  doors: {},      // sceneName -> [{x,z,r,label,dest,sx,sz,sr}]
  mapRects: [],   // minimap: {x,z,w,d,c,label}
  animated: [],   // [{update(dt, t)}]
};

/* ---------- generic helpers ---------- */

function M(texKey, rx = 1, ry = 1, opts = {}) {
  const t = TextureFactory[texKey]().clone();
  t.needsUpdate = true; t.repeat.set(rx, ry);
  return new THREE.MeshLambertMaterial(Object.assign({ map: t }, opts));
}
function flatMat(color) { return new THREE.MeshLambertMaterial({ color, flatShading: true }); }

function B(scene, w, h, d, material, x, y, z, opts = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  if (opts.ry) m.rotation.y = opts.ry;
  scene.add(m);
  if (opts.solid) solid(scene, opts.solidW || w, opts.solidD || d, x, z);
  return m;
}

function solid(scene, w, d, x, z) {
  if (!scene.userData.colliders) scene.userData.colliders = [];
  scene.userData.colliders.push({ x1: x - w / 2, z1: z - d / 2, x2: x + w / 2, z2: z + d / 2 });
}

function newScene(bgColor, fogDensity) {
  const s = new THREE.Scene();
  s.background = new THREE.Color(bgColor);
  s.fog = new THREE.FogExp2(bgColor, fogDensity);
  const dl = new THREE.DirectionalLight('#ffdfba', 1.5);
  dl.position.set(-30, 50, 25);
  s.add(dl);
  s.add(new THREE.AmbientLight('#cfd8ff', 0.85));
  s.userData.colliders = [];
  return s;
}

function groundPlane(scene, w, d, material, x, z, y = 0) {
  const g = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material);
  g.rotation.x = -Math.PI / 2;
  g.position.set(x, y, z);
  scene.add(g);
  return g;
}

// Triangular prism roof (ridge along X)
function prismRoof(scene, w, d, h, material, x, y, z) {
  const hw = w / 2, hd = d / 2;
  const A = [-hw, 0, hd], Bv = [hw, 0, hd], C = [hw, 0, -hd], D = [-hw, 0, -hd];
  const R1 = [-hw, h, 0], R2 = [hw, h, 0];
  const tris = [A, Bv, R2, A, R2, R1, C, D, R1, C, R1, R2, Bv, C, R2, D, A, R1, A, D, C, A, C, Bv];
  const pos = new Float32Array(tris.flat());
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  scene.add(m);
  return m;
}

function tree(scene, x, z, s = 1) {
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * s, 0.26 * s, 1.4 * s, 5), flatMat('#5a3a22'));
  trunk.position.set(x, 0.7 * s, z);
  scene.add(trunk);
  const leafMat = flatMat(Math.random() > 0.5 ? '#4a7a34' : '#5c8c3e');
  const f1 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.3 * s, 0), leafMat);
  f1.position.set(x, 2.0 * s, z);
  scene.add(f1);
  const f2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9 * s, 0), leafMat);
  f2.position.set(x + 0.5 * s, 2.8 * s, z - 0.3 * s);
  scene.add(f2);
  solid(scene, 0.6 * s, 0.6 * s, x, z);
}

// Evergreen pine (dark stacked cones) — used at Yakushi Shrine per ref art
function pine(scene, x, z, s = 1) {
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.2 * s, 0.9 * s, 5), flatMat('#4a3220'));
  trunk.position.set(x, 0.45 * s, z);
  scene.add(trunk);
  const pm = flatMat('#2a5232');
  for (let i = 0; i < 3; i++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry((1.0 - i * 0.26) * s, 1.1 * s, 6), pm);
    cone.position.set(x, (1.0 + i * 0.75) * s, z);
    scene.add(cone);
  }
  solid(scene, 0.6 * s, 0.6 * s, x, z);
}

// Low-poly green hill on the horizon (ref: town ringed by mountains)
function hill(scene, x, z, r, h, tone = 0) {
  const cols = ['#4e7c3a', '#578844', '#456f34'];
  const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), flatMat(cols[tone % 3]));
  cone.position.set(x, h / 2 - 1, z);
  cone.rotation.y = Math.random() * Math.PI;
  scene.add(cone);
  solid(scene, r * 1.4, r * 1.4, x, z);
}

// Narrow street-facing row house (ref map: buildings line the streets)
function rowHouse(scene, x, z, w = 5, d = 4.5, i = 0, faceS = false) {
  const cols = ['#e8dcc0', '#d8c8a8', '#ccd2d6', '#e0d0b0', '#d6ccb4'];
  const wallMat = M('plaster', 1.5, 1);
  wallMat.color.set(cols[i % 5]); // tint the plaster texture per house
  B(scene, w, 3, d, wallMat, x, 1.5, z, { solid: true });
  prismRoof(scene, w + 0.5, d + 0.5, 1.5, i % 2 ? M('corrugated', 2, 1) : M('rooftile', 2, 1), x, 3, z);
  // window band + door facing the street side
  const fz = faceS ? -1 : 1; // face south (-z) if on the south side of the road
  B(scene, w * 0.6, 0.75, 0.08, flatMat('#5a7a8a'), x - w * 0.12, 2.0, z + fz * (d / 2 + 0.05));
  B(scene, 0.9, 1.9, 0.1, M('wood', 1, 1), x + w * 0.28, 0.95, z + fz * (d / 2 + 0.05));
  mapRect(x, z, w, d, '#a89878');
}

function powerPole(scene, x, z, wireTo) {
  const mat = flatMat('#6a5a48');
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 7, 6), mat);
  p.position.set(x, 3.5, z); scene.add(p);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 1.6), mat);
  arm.position.set(x, 6.3, z); scene.add(arm);
  if (wireTo) {
    const pts = [new THREE.Vector3(x, 6.3, z), new THREE.Vector3(wireTo[0], 6.3, wireTo[1])];
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: '#222222' }));
    scene.add(line);
  }
  solid(scene, 0.4, 0.4, x, z);
}

function streetLamp(scene, x, z) {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 4.5, 5), flatMat('#3a4a3a'));
  pole.position.set(x, 2.25, z); scene.add(pole);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 5), flatMat('#ffe9a0'));
  head.position.set(x, 4.6, z); scene.add(head);
  solid(scene, 0.3, 0.3, x, z);
}

function addTownDoor(scene, x, z, label, dest, sx, sz, sr, r = 1.6) {
  if (!World.doors.town) World.doors.town = [];
  World.doors.town.push({ x, z, r, label, dest, sx, sz, sr });
}

function mapRect(x, z, w, d, c, label) { World.mapRects.push({ x, z, w, d, c, label }); }

/* ---------- generic room shell for interiors ----------
   Door gap is on the +Z (south) wall, 2.4m wide, centered.        */
function roomShell(scene, w, d, floorTex, wallTex) {
  const H = 3.2;
  groundPlane(scene, w, d, M(floorTex, w / 2, d / 2), 0, 0, 0.01);
  const wallM = M(wallTex, w / 3, 1);
  const t = 0.3;
  // North wall
  B(scene, w, H, t, wallM, 0, H / 2, -d / 2, { solid: true });
  // East / West walls
  B(scene, t, H, d, wallM, w / 2, H / 2, 0, { solid: true });
  B(scene, t, H, d, wallM, -w / 2, H / 2, 0, { solid: true });
  // South wall with 2.4m door gap
  const gap = 2.4, side = (w - gap) / 2;
  B(scene, side, H, t, wallM, -(gap / 2 + side / 2), H / 2, d / 2, { solid: true });
  B(scene, side, H, t, wallM, gap / 2 + side / 2, H / 2, d / 2, { solid: true });
  B(scene, gap, H - 2.2, t, wallM, 0, H - (H - 2.2) / 2, d / 2); // lintel
  // Closed wooden door across the gap: the player cannot walk out into the void;
  // press E near it (LEAVE trigger) to exit.
  B(scene, gap, 2.2, t * 0.6, M('wood', 1, 2), 0, 1.1, d / 2, { solid: true });
  // Ceiling
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w, d), flatMat('#e8e0d0'));
  ceil.rotation.x = Math.PI / 2; ceil.position.y = H;
  scene.add(ceil);
  return H;
}

/* =====================================================================
   EXTERIOR — Yamabuki-cho
   ===================================================================== */
function buildTown() {
  const scene = newScene('#ffd9a8', 0.010);
  const OUTDOOR = true;

  // Ground
  const gMat = M('grass', 60, 60);
  groundPlane(scene, 400, 400, gMat, 0, 0, 0);

  // --- Roads: Cafe St (E-W along z=0) & Station Rd (N-S along x=0) ---
  const roadMat = M('asphalt', 14, 1);
  const roadH = groundPlane(scene, 100, 8, roadMat, 23, 0, 0.02); // stops at the bridge (x=-27)
  const roadV = groundPlane(scene, 8, 130, M('asphalt', 1, 14), 0, -20, 0.02);
  // center lines
  const clMat = M('roadline', 20, 1);
  const clH = groundPlane(scene, 100, 0.5, clMat, 23, 0, 0.03);
  const clVTex = M('roadline', 1, 20); clVTex.map.center.set(0.5, 0.5); clVTex.map.rotation = Math.PI / 2;
  groundPlane(scene, 0.5, 130, clVTex, 0, -20, 0.03);
  // crosswalks at intersection
  groundPlane(scene, 3, 8, M('crosswalk', 1, 1), 6.5, 0, 0.035);
  groundPlane(scene, 3, 8, M('crosswalk', 1, 1), -6.5, 0, 0.035);
  groundPlane(scene, 8, 3, M('crosswalk', 1, 1), 0, 6.5, 0.035);
  groundPlane(scene, 8, 3, M('crosswalk', 1, 1), 0, -6.5, 0.035);

  mapRect(23, 0, 100, 8, '#555', 'Cafe St');
  mapRect(0, -20, 8, 130, '#555', 'Station Rd');

  // --- Sayogawa River (x = -35, N-S) with bridge at z=0 ---
  // NOTE: water must sit ABOVE the grass ground plane (y=0) or it is occluded.
  // The opaque water texture hides the grass beneath it.
  const waterMat = M('water', 2, 30);
  const water = groundPlane(scene, 10.6, 200, waterMat, -35, 0, 0.06);
  World.animated.push({ update(dt) { waterMat.map.offset.y += dt * 0.12; } });
  // stone banks (grey masonry, per ref bridge art)
  const stoneTex = TextureFactory.tile('#9a9a92').clone();
  stoneTex.needsUpdate = true; stoneTex.repeat.set(40, 2);
  const stoneMat = new THREE.MeshLambertMaterial({ map: stoneTex });
  B(scene, 0.8, 0.9, 200, stoneMat, -41.4, -0.05, 0);
  B(scene, 0.8, 0.9, 200, stoneMat, -28.6, -0.05, 0);
  // rocks in the river (water is impassable, so rocks are safe scenery)
  [[-37, -18], [-33.5, -12], [-36, 9], [-33, 16], [-38, 24], [-34.5, -28], [-37, 34]].forEach(([rx, rz], i) => {
    const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45 + (i % 3) * 0.2, 0), flatMat('#8a8a84'));
    rock.position.set(rx, 0.15, rz);
    rock.rotation.set(Math.random(), Math.random(), Math.random());
    scene.add(rock);
  });
  // bridge deck + railings (road continues across)
  B(scene, 16, 0.25, 9, M('asphalt', 3, 2), -35, 0.05, 0);
  B(scene, 16, 0.9, 0.25, flatMat('#b0b4b8'), -35, 0.7, 4.6);
  B(scene, 16, 0.9, 0.25, flatMat('#b0b4b8'), -35, 0.7, -4.6);
  // River collision: water is impassable EXCEPT across the bridge (z ∈ [-4.5, 4.5])
  solid(scene, 11.2, 95.5, -35, -52.25); // north stretch: z -100 .. -4.5
  solid(scene, 11.2, 95.5, -35, 52.25);  // south stretch: z 4.5 .. 100
  mapRect(-35, 0, 10, 200, '#3a7aa0', 'Sayogawa');

  // --- KISSA SUN: 2F corner building at (-12, -12), door faces +Z ---
  {
    const x = -12, z = -12, w = 10, d = 8, H = 6.6;
    B(scene, w, H, d, M('plaster', 3, 2), x, H / 2, z, { solid: true });
    prismRoof(scene, w + 0.8, d + 0.8, 2.2, M('rooftile', 3, 2), x, H, z);
    // 1F storefront: wooden sliding door + windows
    B(scene, 2.2, 2.3, 0.15, M('shoji', 1, 1), x - 1.6, 1.15, z + d / 2 + 0.08);
    B(scene, 2.6, 1.7, 0.1, flatMat('#a8c8d8'), x + 1.8, 1.5, z + d / 2 + 0.08); // window
    B(scene, 3.0, 0.2, 0.12, M('wood', 2, 1), x + 1.8, 0.62, z + d / 2 + 0.1);
    // brick base bands on the street-facing faces (ref: kissaten masonry base)
    B(scene, w, 1.0, 0.1, M('brick', 4, 1), x, 0.5, z + d / 2 + 0.04);
    B(scene, 0.1, 1.0, d, M('brick', 3, 1), x + w / 2 + 0.04, 0.5, z);
    B(scene, 0.1, 1.0, d, M('brick', 3, 1), x - w / 2 - 0.04, 0.5, z);
    // green awning with COFFEE (front)
    const awn = B(scene, 6.5, 0.12, 1.6, M('awning', 3, 1), x, 2.9, z + d / 2 + 0.8);
    awn.rotation.x = 0.28;
    const signM = new THREE.MeshBasicMaterial({ map: TextureFactory.sign('COFFEE', '#2a5a3a', '#ffe9b0', 128, 36, 22) });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.85, 0.12), signM);
    // hung on the balcony railing so the balcony doesn't block it
    sign.position.set(x, 3.92, z + d / 2 + 1.62); scene.add(sign);
    // KISSA SUN vertical sign
    const sign2 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.6, 0.3),
      new THREE.MeshBasicMaterial({ map: TextureFactory.sign('喫茶サン', '#7a2a1a', '#ffe9b0', 48, 128, 20) }));
    sign2.position.set(x - w / 2 - 0.4, 4.2, z + d / 2 - 0.5); scene.add(sign2);
    // menu chalkboard outside
    const chb = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.2, 0.1),
      new THREE.MeshBasicMaterial({ map: TextureFactory.chalkboard() }));
    chb.position.set(x + 0.8, 0.75, z + d / 2 + 1.3); chb.rotation.x = -0.15; scene.add(chb);
    // 2F: balcony, railing, laundry, AC, sliding glass
    B(scene, 6, 0.18, 1.6, M('wood', 2, 1), x, 3.35, z + d / 2 + 0.8);
    for (let i = -3; i <= 3; i++) B(scene, 0.08, 0.8, 0.08, M('wood', 1, 1), x + i * 0.9, 3.85, z + d / 2 + 1.5);
    B(scene, 6, 0.1, 0.1, M('wood', 3, 1), x, 4.25, z + d / 2 + 1.5);
    B(scene, 2.1, 1.9, 0.06, M('wood', 1, 1), x, 4.6, z + d / 2 + 0.04); // door frame
    B(scene, 1.8, 1.6, 0.1, M('shoji', 1, 1), x, 4.6, z + d / 2 + 0.08); // glass doors
    // 2F apartment windows flanking the balcony door — makes the flat read as a home
    [[-3.2], [3.2]].forEach(([wx]) => {
      B(scene, 1.6, 1.4, 0.06, M('wood', 1, 1), x + wx, 4.6, z + d / 2 + 0.04);
      B(scene, 1.35, 1.15, 0.1, flatMat('#a8c8d8'), x + wx, 4.6, z + d / 2 + 0.07);
      B(scene, 1.35, 0.08, 0.12, M('wood', 1, 1), x + wx, 4.6, z + d / 2 + 0.09);
    });
    // one apartment window on the east wall
    B(scene, 0.06, 1.4, 1.6, M('wood', 1, 1), x + w / 2 + 0.04, 4.6, z);
    B(scene, 0.1, 1.15, 1.35, flatMat('#a8c8d8'), x + w / 2 + 0.07, 4.6, z);
    const ac = B(scene, 0.7, 0.5, 0.3, flatMat('#d8d8d0'), x + 2.5, 4.1, z + d / 2 + 0.2);
    // hanging laundry shirts (sway)
    const shirts = [];
    ['#e05050', '#5080d0', '#e8e0c0'].forEach((c, i) => {
      const s = B(scene, 0.55, 0.65, 0.05, flatMat(c), x - 2 + i * 0.8, 4.6, z + d / 2 + 1.45);
      shirts.push(s);
    });
    World.animated.push({ update(dt, t) { shirts.forEach((s, i) => { s.rotation.x = Math.sin(t * 1.4 + i * 1.7) * 0.12; }); } });
    // red vending machine outside
    const ven = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.9, 0.8),
      [flatMat('#b02828'), flatMat('#b02828'), flatMat('#b02828'), flatMat('#b02828'),
       new THREE.MeshBasicMaterial({ map: TextureFactory.vending() }), flatMat('#802020')]);
    ven.position.set(x - 3.6, 0.95, z + d / 2 + 0.6); scene.add(ven);
    solid(scene, 1.0, 0.8, x - 3.6, z + d / 2 + 0.6);
    scene.userData.vendingMachine = { x: x - 3.6, z: z + d / 2 + 1.4 };
    mapRect(x, z, w, d, '#c8a060', 'Kissa Sun');
    addTownDoor(scene, x - 1.6, z + d / 2 + 1.2, 'ENTER KISSA SUN', 'cafe1f', 0, 4.2, Math.PI);
  }

  // --- Yamabuki Post Office (14, -14), faces +Z ---
  {
    const x = 14, z = -14, w = 8, d = 7;
    B(scene, w, 3.4, d, M('plaster', 2, 1), x, 1.7, z, { solid: true });
    prismRoof(scene, w + 0.6, d + 0.6, 1.8, M('rooftile', 2, 2), x, 3.4, z);
    B(scene, 1.8, 2.2, 0.12, M('wood', 1, 1), x, 1.1, z + d / 2 + 0.07);
    const postal = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 0.15),
      new THREE.MeshBasicMaterial({ map: TextureFactory.sign('〒郵便', '#b02828', '#ffffff', 64, 64, 24) }));
    postal.position.set(x - 2.4, 2.4, z + d / 2 + 0.1); scene.add(postal);
    mapRect(x, z, w, d, '#d8b080', 'Post Office');
    addTownDoor(scene, x, z + d / 2 + 1.2, 'ENTER POST OFFICE', 'postoffice', 0, 4.2, Math.PI);
  }

  // --- Sento (-22, 14), faces -Z (toward road) ---
  {
    const x = -22, z = 14, w = 10, d = 8;
    B(scene, w, 3.6, d, M('plaster', 3, 1), x, 1.8, z, { solid: true });
    prismRoof(scene, w + 0.8, d + 0.8, 2.4, M('rooftile', 3, 2), x, 3.6, z);
    // brick smokestack
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.65, 6, 8), M('brick', 2, 3));
    stack.position.set(x - 3.6, 3, z - 2); scene.add(stack);
    solid(scene, 1.2, 1.2, x - 3.6, z - 2);
    // blue noren entrance (-Z side) with raised entry gable (ref art)
    B(scene, 2.4, 2.4, 0.12, M('shoji', 1, 1), x, 1.2, z - d / 2 - 0.07);
    B(scene, 3.6, 0.5, 1.0, M('wood', 2, 1), x, 2.7, z - d / 2 - 0.3);
    prismRoof(scene, 4.0, 1.4, 0.9, M('rooftile', 2, 1), x, 2.95, z - d / 2 - 0.35);
    const norenM = new THREE.MeshBasicMaterial({ map: TextureFactory.noren('湯'), side: THREE.DoubleSide });
    const noren = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.3), norenM);
    noren.position.set(x, 2.0, z - d / 2 - 0.25); scene.add(noren);
    World.animated.push({ update(dt, t) { noren.rotation.x = Math.sin(t * 1.1) * 0.06; } });
    // steam from roof
    const steam = makeSteam(scene, x - 3.6, 6.2, z - 2, 14, 0.5);
    // wooden benches with elders' vibe
    B(scene, 2.2, 0.35, 0.5, M('wood', 2, 1), x + 3, 0.35, z - d / 2 - 0.8);
    mapRect(x, z, w, d, '#8090b0', 'Sento');
    addTownDoor(scene, x, z - d / 2 - 1.2, 'ENTER SENTO', 'sento', 0, 4.2, 0);
  }

  // --- Koban (-10, 14) & Clinic (6, 14), faces -Z ---
  {
    const x = -10, z = 14;
    B(scene, 4, 2.8, 4, M('plaster', 1, 1), x, 1.4, z, { solid: true });
    prismRoof(scene, 4.6, 4.6, 1.4, M('rooftile', 2, 2), x, 2.8, z);
    const kb = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.5, 0.1),
      new THREE.MeshBasicMaterial({ map: TextureFactory.sign('交番', '#20408a', '#ffffff', 64, 28, 18) }));
    kb.position.set(x, 2.3, z - 2.05); scene.add(kb);
    mapRect(x, z, 4, 4, '#90a0c0', 'Koban');

    const cx = 8.5; // shifted east so the building clears Station Rd
    B(scene, 6, 3.2, 6, M('plaster', 2, 1), cx, 1.6, z, { solid: true });
    prismRoof(scene, 6.6, 6.6, 1.7, M('corrugated', 2, 2), cx, 3.2, z);
    const cross = B(scene, 0.25, 0.9, 0.15, flatMat('#e04040'), cx - 1.8, 2.5, z - 3.05);
    B(scene, 0.9, 0.25, 0.15, flatMat('#e04040'), cx - 1.8, 2.5, z - 3.05);
    const cl = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.55, 0.1),
      new THREE.MeshBasicMaterial({ map: TextureFactory.sign('やまびき診療所', '#2a6a4a', '#ffffff', 128, 28, 14) }));
    cl.position.set(cx, 2.4, z - 3.05); scene.add(cl);
    mapRect(cx, z, 6, 6, '#90c0a0', 'Clinic');
  }

  // --- Yamabuki Mart (22, 14), faces -Z ---
  {
    const x = 22, z = 14, w = 10, d = 8;
    B(scene, w, 3.6, d, M('plaster', 3, 1), x, 1.8, z, { solid: true });
    prismRoof(scene, w + 0.6, d + 0.6, 1.6, M('corrugated', 3, 2), x, 3.6, z);
    B(scene, 2.6, 2.4, 0.12, flatMat('#a8d0e0'), x, 1.2, z - d / 2 - 0.07); // glass front
    B(scene, 1.8, 2.3, 0.14, M('wood', 1, 1), x + 2.6, 1.15, z - d / 2 - 0.07); // door
    const martSign = new THREE.Mesh(new THREE.BoxGeometry(5, 0.9, 0.2),
      new THREE.MeshBasicMaterial({ map: TextureFactory.sign('YAMABUKI MART', '#e07020', '#ffffff', 160, 32, 18) }));
    martSign.position.set(x, 3.1, z - d / 2 - 0.15); scene.add(martSign);
    mapRect(x, z, w, d, '#e0a060', 'Mart');
    addTownDoor(scene, x + 2.6, z - d / 2 - 1.2, 'ENTER MART', 'mart', 0, 4.2, 0);
  }

  // --- Town Hall (42, 14) ---
  {
    const x = 42, z = 14;
    B(scene, 12, 5, 8, M('plaster', 3, 2), x, 2.5, z, { solid: true });
    prismRoof(scene, 12.8, 8.8, 2.4, M('rooftile', 3, 2), x, 5, z);
    const th = new THREE.Mesh(new THREE.BoxGeometry(3, 0.8, 0.15),
      new THREE.MeshBasicMaterial({ map: TextureFactory.sign('山吹町役場', '#5a3a1a', '#ffe9b0', 128, 32, 16) }));
    th.position.set(x, 4.2, z - 4.1); scene.add(th);
    mapRect(x, z, 12, 8, '#b0a080', 'Town Hall');
  }

  // --- Yamabuki Station: tracks run N-S (along Z) west of the river ---
  {
    const x = -78, z = -35; // track centerline (well clear of the river at x=-35)
    // track bed along Z
    groundPlane(scene, 4, 70, flatMat('#7a6a5a'), x, z, 0.02);
    for (let i = -33; i <= 33; i += 2) B(scene, 2.6, 0.1, 0.4, M('wood', 1, 1), x, 0.07, z + i);
    B(scene, 0.15, 0.12, 70, flatMat('#8a8a92'), x - 0.8, 0.18, z);
    B(scene, 0.15, 0.12, 70, flatMat('#8a8a92'), x + 0.8, 0.18, z);
    // platform east of the tracks + yellow safety line at the track edge (ref art)
    B(scene, 6, 0.5, 24, M('tile', 2, 8), x + 6.5, 0.25, z, { solid: false });
    B(scene, 0.45, 0.06, 24, flatMat('#e8c830'), x + 3.8, 0.53, z);
    // catenary poles west of the tracks
    [z - 10, z, z + 10].forEach((cz) => {
      const cp = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 6.2, 5), flatMat('#5a6a5a'));
      cp.position.set(x - 2.5, 3.1, cz); scene.add(cp);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 0.08), flatMat('#5a6a5a'));
      arm.position.set(x - 1.3, 5.9, cz); scene.add(arm);
      solid(scene, 0.35, 0.35, x - 2.5, cz);
    });
    // station house east of the platform, door on its west face
    B(scene, 5, 3, 8, M('plaster', 1, 2), x + 13, 1.5, z, { solid: true });
    prismRoof(scene, 5.6, 8.6, 1.6, M('rooftile', 2, 2), x + 13, 3, z);
    const stSign = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.7, 0.12),
      new THREE.MeshBasicMaterial({ map: TextureFactory.sign('YAMABUKI STATION', '#20408a', '#ffffff', 160, 28, 13) }));
    stSign.position.set(x + 10.44, 2.6, z); stSign.rotation.y = Math.PI / 2; scene.add(stSign);
    // covered platform roof + posts + benches
    B(scene, 4, 0.15, 14, M('corrugated', 1, 3), x + 6.5, 2.6, z);
    [z - 6, z, z + 6].forEach((cz) => {
      B(scene, 0.18, 2.6, 0.18, flatMat('#6a6a72'), x + 4.9, 1.3, cz);
      B(scene, 0.18, 2.6, 0.18, flatMat('#6a6a72'), x + 8.1, 1.3, cz);
    });
    B(scene, 0.5, 0.12, 2.4, M('wood', 1, 2), x + 5.7, 0.95, z - 3.2);
    B(scene, 0.5, 0.12, 2.4, M('wood', 1, 2), x + 5.7, 0.95, z + 3.2);
    // bicycle rack + bikes
    for (let i = 0; i < 3; i++) {
      const bike = new THREE.Group();
      const wheelM = flatMat('#222');
      const w1 = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 5, 10), wheelM);
      const w2 = w1.clone();
      w1.position.set(-0.4, 0.32, 0); w2.position.set(0.4, 0.32, 0);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.06), flatMat(['#c03030', '#3060c0', '#30a050'][i]));
      frame.position.y = 0.55;
      bike.add(w1, w2, frame);
      bike.position.set(x + 11 + i * 0.9, 0, z + 5.5);
      bike.rotation.y = Math.PI / 2 + 0.2;
      scene.add(bike);
    }
    // one-car diesel train on tracks
    const trainG = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(12, 2.6, 2.4), flatMat('#e9e4d2'));
    body.position.y = 1.7;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(12.05, 0.45, 2.45), flatMat('#3f7a4e'));
    stripe.position.y = 1.35;
    const roofT = new THREE.Mesh(new THREE.BoxGeometry(12, 0.3, 2.2), flatMat('#5a5a60'));
    roofT.position.y = 3.1;
    // cream local with green stripe + dark front cab windows (ref art)
    trainG.add(body, stripe, roofT);
    for (let i = -2; i <= 2; i++) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.8, 2.5), flatMat('#1a2a3a'));
      win.position.set(i * 2.2, 2.2, 0); trainG.add(win);
    }
    trainG.rotation.y = Math.PI / 2; // sit along the Z-running tracks
    trainG.position.set(x, 0.3, z + 4);
    scene.add(trainG);
    mapRect(x + 6, z, 18, 30, '#7080a0', 'Station');
    addTownDoor(scene, x + 10.2, z, 'ENTER STATION ROOM', 'station', 0, 4.2, 0);
  }

  // --- Yakushi Shrine (15, -65) up the north path ---
  {
    const x = 15;
    // path from crossroads north
    groundPlane(scene, 4, 50, M('tile', 2, 12), x, -40, 0.025);
    // stone plaza
    groundPlane(scene, 16, 14, M('tile', 6, 5), x, -66, 0.03);
    // Grand red Torii gate with black kasagi cap (ref art)
    const toriiM = flatMat('#c03020');
    const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 5.2, 8), toriiM);
    p1.position.set(x - 2.2, 2.6, -56); scene.add(p1);
    const p2 = p1.clone(); p2.position.x = x + 2.2; scene.add(p2);
    const beam1 = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.4, 0.5), toriiM);
    beam1.position.set(x, 5.3, -56); scene.add(beam1);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(6.9, 0.22, 0.6), flatMat('#1a1a1a'));
    cap.position.set(x, 5.6, -56); scene.add(cap);
    const beam2 = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.3, 0.35), toriiM);
    beam2.position.set(x, 4.3, -56); scene.add(beam2);
    solid(scene, 0.8, 0.8, x - 2.2, -56); solid(scene, 0.8, 0.8, x + 2.2, -56);
    // stone retaining walls flanking the steps (ref: walled stairway)
    const wallTex2 = TextureFactory.tile('#a2a29a').clone();
    wallTex2.needsUpdate = true; wallTex2.repeat.set(6, 1);
    const wallMat2 = new THREE.MeshLambertMaterial({ map: wallTex2 });
    B(scene, 0.7, 1.4, 6, wallMat2, x - 2.8, 0.7, -63.5, { solid: true });
    B(scene, 0.7, 1.4, 6, wallMat2, x + 2.8, 0.7, -63.5, { solid: true });
    // evergreen pines around the shrine precinct
    pine(scene, x - 5.5, -58, 1.3); pine(scene, x + 5.5, -58, 1.2);
    pine(scene, x - 6, -69, 1.4); pine(scene, x + 6, -69, 1.3);
    pine(scene, x - 4, -73, 1.1); pine(scene, x + 4.5, -73.5, 1.2);
    pine(scene, x - 7, -50, 1.0); pine(scene, x + 7, -51, 1.1);
    // stone lanterns
    [x - 3.5, x + 3.5].forEach((lx) => {
      B(scene, 0.5, 0.5, 0.5, flatMat('#9a9a92'), lx, 0.25, -60);
      B(scene, 0.3, 0.9, 0.3, flatMat('#9a9a92'), lx, 0.95, -60);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.5, 4), flatMat('#8a8a82'));
      cap.position.set(lx, 1.6, -60); scene.add(cap);
      solid(scene, 0.6, 0.6, lx, -60);
    });
    // stone steps (decorative, walkable flat)
    for (let i = 0; i < 5; i++) B(scene, 4, 0.22, 0.9, M('tile', 2, 1), x, 0.11 + i * 0.22, -62 - i * 0.9);
    // honden (worship hall) with green copper roof (ref art)
    B(scene, 6, 3.2, 5, M('wood', 2, 1), x, 1.6, -68, { solid: true });
    prismRoof(scene, 7, 6, 2.2, flatMat('#4a7a5a'), x, 3.2, -68);
    B(scene, 1.6, 2.0, 0.1, M('wood', 1, 1), x, 1.0, -65.45);
    // offering box
    B(scene, 1.4, 0.9, 0.8, M('wood', 1, 1), x, 0.45, -64, { solid: true });
    const charmSign = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 0.1),
      new THREE.MeshBasicMaterial({ map: TextureFactory.sign('薬師神社', '#5a2a1a', '#ffe9b0', 96, 28, 16) }));
    charmSign.position.set(x, 2.6, -65.4); scene.add(charmSign);
    mapRect(x, -66, 16, 16, '#c08060', 'Shrine');
    mapRect(x, -40, 4, 50, '#a09080', 'Shrine Path');
  }

  // --- Rice paddies (kept east of the N-S tracks) & fields east ---
  groundPlane(scene, 28, 36, M('ricePaddy', 6, 6), -59, -72, 0.015);
  groundPlane(scene, 40, 30, M('ricePaddy', 6, 5), 45, -45, 0.015);
  mapRect(-59, -72, 28, 36, '#8ab060', 'Paddies');
  mapRect(45, -45, 40, 30, '#8ab060', 'Fields');

  // --- Filler houses for atmosphere ---
  const houseSpots = [
    [28, -16, '#e8dcc0'], [38, -14, '#d8c8a8'], [-20, -22, '#e0d0b0'], [-26, 30, '#e8dcc0'],
    [14, 30, '#dcccb0'], [34, 30, '#e0d4b8'], [-48, 20, '#d8c8a8'], [-52, -14, '#e8dcc0'],
    [55, 9, '#e0d0b0'], [8, 32, '#e8dcc0'], [-8, 34, '#dcccb0'], [50, 32, '#d8c8a8'],
  ];
  houseSpots.forEach(([hx, hz, col], i) => {
    const w = 5 + (i % 3), d = 4 + (i % 2);
    B(scene, w, 2.6, d, M('plaster', 1.5, 1), hx, 1.3, hz, { solid: true });
    prismRoof(scene, w + 0.6, d + 0.6, 1.6, i % 2 ? M('corrugated', 2, 1) : M('rooftile', 2, 1), hx, 2.6, hz);
    mapRect(hx, hz, w, d, '#a89878');
  });

  // --- Ref-map layout: buildings lining the streets ---
  // North side of Cafe Street (flanking Kissa Sun & Post Office)
  rowHouse(scene, -21.5, -12, 5.5, 7, 0);        // attached neighbor west of cafe
  rowHouse(scene, -6.5, -12, 4.6, 6, 1);         // attached neighbor east of cafe (clear of Station Rd)
  rowHouse(scene, 7.5, -13, 5, 5, 2);            // between cafe and post office (clear of Station Rd)
  rowHouse(scene, -8, -24, 5, 5, 3);             // up Station Road
  rowHouse(scene, 7, -26, 5, 4.5, 4);            // up Station Road, east side
  // South side of Cafe Street (filling gaps between services)
  rowHouse(scene, -15, 15, 3.5, 5, 1, true);     // between Sento and Koban
  rowHouse(scene, 14, 15, 4, 5, 3, true);        // between Clinic and Mart
  rowHouse(scene, 32, 15, 5, 5, 0, true);        // between Mart and Town Hall
  rowHouse(scene, -12, 25, 5, 4.5, 2, true);     // south village lane
  rowHouse(scene, 20, 25, 5, 4.5, 4, true);
  // Bike repair shop (ref map: south of the Koban)
  {
    const bx = -7.5, bz = 20.5;
    B(scene, 4, 2.4, 3.5, M('plaster', 1, 1), bx, 1.2, bz, { solid: true });
    prismRoof(scene, 4.5, 4, 1.3, M('corrugated', 2, 1), bx, 2.4, bz);
    const bikeSign = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 0.1),
      new THREE.MeshBasicMaterial({ map: TextureFactory.sign('BIKE REPAIR', '#3a4a5a', '#ffe9b0', 128, 24, 13) }));
    bikeSign.position.set(bx, 2.0, bz - 1.8); scene.add(bikeSign);
    for (let i = 0; i < 2; i++) {
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.04, 5, 10), flatMat('#222'));
      wheel.position.set(bx - 0.8 + i * 1.2, 0.3, bz - 2.2);
      scene.add(wheel);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.06, 0.06), flatMat(i ? '#c06020' : '#3070b0'));
      frame.position.set(bx - 0.8 + i * 1.2, 0.5, bz - 2.2);
      scene.add(frame);
    }
    mapRect(bx, bz, 4, 3.5, '#90a0b0', 'Bike Repair');
  }

  // --- Hills ringing the town (ref: low-poly mountains on the horizon) ---
  hill(scene, -10, -125, 38, 30, 0); hill(scene, 35, -118, 30, 24, 1);
  hill(scene, -55, -115, 26, 20, 2); hill(scene, 85, -85, 30, 22, 0);
  hill(scene, 120, -20, 34, 26, 1);  hill(scene, 115, 45, 28, 20, 2);
  hill(scene, 70, 95, 32, 22, 0);    hill(scene, 5, 120, 36, 26, 1);
  hill(scene, -65, 110, 28, 20, 2);  hill(scene, -115, 55, 30, 22, 0);
  hill(scene, -120, -30, 34, 26, 1); hill(scene, -95, -80, 26, 18, 2);
  // a couple of closer foothills behind the shrine & paddies
  hill(scene, 40, -80, 18, 12, 1); hill(scene, -85, 35, 15, 10, 0);

  // --- Trees, poles, lamps ---
  [[-18, -6], [-6, -18], [10, -8], [-24, 4], [18, 6], [30, 6], [-45, 8], [-58, -24],
   [20, -30], [35, -25], [-15, 24], [24, 24], [44, 22], [-40, -50], [6, -50], [24, -58],
   [-60, 10], [52, -8], [-30, 36], [40, 38]].forEach(([tx, tz], i) => tree(scene, tx, tz, 0.9 + (i % 3) * 0.25));

  const polePts = [[-40, 5], [-24, 5], [-8, 5], [8, 5], [24, 5], [40, 5], [56, 5], [0, -14], [0, -30], [0, -46], [0, 16], [0, 32]];
  polePts.forEach(([px, pz], i) => powerPole(scene, px, pz, polePts[i + 1]));
  [[-18, 5.5], [14, 5.5], [4, -20], [4, 20]].forEach(([lx, lz]) => streetLamp(scene, lx, lz));

  // town name signpost at crossroads
  const sp = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.5, 0.1),
    new THREE.MeshBasicMaterial({ map: TextureFactory.sign('山吹町', '#2a5a8a', '#ffffff', 96, 24, 15) }));
  sp.position.set(6, 1.6, 6); scene.add(sp);
  B(scene, 0.12, 1.6, 0.12, M('wood', 1, 1), 6, 0.8, 6);

  World.scenes.town = { scene, spawn: { x: -12, z: -4, ry: Math.PI }, outdoor: true };
  return scene;
}

// small steam particle system (sento, etc.)
function makeSteam(scene, x, y, z, count = 12, size = 0.6) {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const seeds = [];
  for (let i = 0; i < count; i++) {
    positions[i * 3] = x + (Math.random() - 0.5) * 0.8;
    positions[i * 3 + 1] = y + Math.random() * 2;
    positions[i * 3 + 2] = z + (Math.random() - 0.5) * 0.8;
    seeds.push(Math.random() * 10);
  }
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const matP = new THREE.PointsMaterial({ color: '#ffffff', size, transparent: true, opacity: 0.35, depthWrite: false });
  const pts = new THREE.Points(geo, matP);
  scene.add(pts);
  World.animated.push({
    update(dt, t) {
      const p = geo.attributes.position.array;
      for (let i = 0; i < count; i++) {
        p[i * 3 + 1] += dt * (0.4 + (seeds[i] % 0.3));
        p[i * 3] += Math.sin(t * 0.8 + seeds[i]) * dt * 0.15;
        if (p[i * 3 + 1] > y + 3.5) {
          p[i * 3] = x + (Math.random() - 0.5) * 0.8;
          p[i * 3 + 1] = y;
          p[i * 3 + 2] = z + (Math.random() - 0.5) * 0.8;
        }
      }
      geo.attributes.position.needsUpdate = true;
    }
  });
  return pts;
}

/* =====================================================================
   INTERIORS — each in its own scene at origin, door on south (+Z) wall
   ===================================================================== */
function buildInteriors() {
  buildCafe1F();
  buildApartment2F();
  buildBalcony();
  buildMart();
  buildPostOffice();
  buildSento();
  buildStationRoom();
}

function registerInterior(name, scene, spawnZ = 3.6, townSpawn = { x: 0, z: 0, ry: 0 }) {
  World.scenes[name] = { scene, spawn: { x: 0, z: spawnZ, ry: Math.PI }, outdoor: false };
  // Prepend the LEAVE door but KEEP any doors the room already pushed
  // (e.g. cafe stairs up, apartment balcony / stairs down).
  const extra = World.doors[name] || [];
  World.doors[name] = [{ x: 0, z: 4.6, r: 1.5, label: 'LEAVE', dest: 'town',
    sx: townSpawn.x, sz: townSpawn.z, sr: townSpawn.ry }, ...extra];
}

// ---- interior furniture helpers (ref-art pass) ----
function ceilingLamp(scene, x, z, y = 3.2, warm = '#ffe2b8', intensity = 0.55) {
  const shade = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, 0.9), flatMat('#f7ecd0'));
  shade.position.set(x, y - 0.14, z); scene.add(shade);
  const pl = new THREE.PointLight(warm, intensity, 10);
  pl.position.set(x, y - 0.45, z); scene.add(pl);
}
function poster(scene, x, y, z, color, ry = 0, w = 0.55, h = 0.75) {
  const p = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.03), flatMat(color));
  p.position.set(x, y, z); p.rotation.y = ry; scene.add(p);
}
function barStool(scene, x, z, color = '#a03828') {
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.09, 8), flatMat(color));
  seat.position.set(x, 0.62, z); scene.add(seat);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.58, 6), flatMat('#8a8a92'));
  post.position.set(x, 0.3, z); scene.add(post);
}
function wallClock(scene, x, y, z, ry = 0) {
  const face = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.06, 12), flatMat('#f0f0e8'));
  face.rotation.x = Math.PI / 2; face.rotation.z = ry;
  face.position.set(x, y, z); scene.add(face);
  const hand = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.18, 0.03), flatMat('#222'));
  hand.position.set(x, y + 0.08, z + 0.05); scene.add(hand);
}
function timberFrame(scene, w, d, H) {
  const bm = flatMat('#5a4028');
  [[-w / 2 + 0.25, -d / 2 + 0.25], [w / 2 - 0.25, -d / 2 + 0.25],
   [-w / 2 + 0.25, d / 2 - 0.25], [w / 2 - 0.25, d / 2 - 0.25]].forEach(([px, pz]) =>
    B(scene, 0.24, H, 0.24, bm, px, H / 2, pz));
  B(scene, w - 0.3, 0.2, 0.24, bm, 0, H - 0.1, -d / 2 + 0.25);
  B(scene, w - 0.3, 0.2, 0.24, bm, 0, H - 0.1, d / 2 - 0.25);
  B(scene, 0.24, 0.2, d - 0.3, bm, -w / 2 + 0.25, H - 0.1, 0);
  B(scene, 0.24, 0.2, d - 0.3, bm, w / 2 - 0.25, H - 0.1, 0);
}

function buildCafe1F() {
  const s = newScene('#3a2a1a', 0.03);
  const H = roomShell(s, 14, 10, 'wood', 'plaster');
  timberFrame(s, 14, 10, H);
  // wood wainscot on N/E/W walls (ref: paneled kissaten interior)
  const wainsM = M('wood', 4, 1, { color: '#c0a080' });
  B(s, 13.7, 1.05, 0.07, wainsM, 0, 0.53, -4.8);
  B(s, 0.07, 1.05, 9.7, wainsM, -6.8, 0.53, 0);
  B(s, 0.07, 1.05, 9.7, wainsM, 6.8, 0.53, 0);
  // ceiling beams
  [-3, 0, 3].forEach((bz) => B(s, 13.7, 0.15, 0.26, flatMat('#5a4028'), 0, H - 0.08, bz));
  // long wooden counter + top + register (ref art)
  B(s, 6, 1.0, 1.2, M('wood', 3, 1), 0, 0.5, -2.4, { solid: true });
  B(s, 6.3, 0.1, 1.5, M('wood', 3, 1), 0, 1.05, -2.4);
  B(s, 0.4, 0.28, 0.34, flatMat('#8a8a92'), -2.5, 1.24, -2.4);
  // siphon coffee makers on the counter
  [-1.2, 0.6].forEach((sx) => {
    const glass1 = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), flatMat('#cfe0e8'));
    glass1.position.set(sx, 1.55, -2.5); s.add(glass1);
    const glass2 = glass1.clone(); glass2.position.y = 1.95; s.add(glass2);
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 5), flatMat('#8a6a30'));
    stand.position.set(sx, 1.32, -2.5); s.add(stand);
  });
  // red bar stools in front of the counter
  [-2.4, -1.4, -0.4, 0.6].forEach((sx) => barStool(s, sx, -1.35));
  s.userData.coffeeCounter = { x: 2.4, z: -1.4 };
  // back-bar shelving: grinders, cups, bean jars (ref art)
  [1.55, 2.2].forEach((sy) => B(s, 4.5, 0.07, 0.45, M('wood', 2, 1), -2.2, sy, -4.68));
  for (let i = 0; i < 5; i++) {
    const gx = -4.0 + i * 0.9;
    if (i % 2) {
      B(s, 0.22, 0.3, 0.22, flatMat('#5a3a22'), gx, 1.74, -4.68);
      const hop = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.18, 6), flatMat('#8a6a40'));
      hop.position.set(gx, 1.98, -4.68); s.add(hop);
    } else {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.16, 7), flatMat(i % 4 === 0 ? '#d8e8f0' : '#f0ece0'));
      cup.position.set(gx, 1.67, -4.68); s.add(cup);
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.24, 7), flatMat('#a8845a'));
      jar.position.set(gx, 2.36, -4.68); s.add(jar);
    }
  }
  // menu chalkboard + wall clock on north wall
  const menu = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.6, 0.1),
    new THREE.MeshBasicMaterial({ map: TextureFactory.chalkboard() }));
  menu.position.set(3.0, 2.0, -4.79); s.add(menu);
  wallClock(s, -5.2, 2.55, -4.79);
  // green vinyl booth sets with wooden tables (ref art)
  [[-5.7, -2.6], [-5.7, 0.6]].forEach(([bx, bz]) => {
    B(s, 1.2, 0.55, 2.4, flatMat('#2a6a3a'), bx, 0.28, bz, { solid: true });
    B(s, 0.3, 1.6, 2.4, flatMat('#256034'), bx - 0.85, 0.8, bz);
    B(s, 1.1, 0.72, 1.1, M('wood', 1, 1), bx + 1.7, 0.36, bz, { solid: true });
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.09, 6), flatMat('#f0f0e8'));
    cup.position.set(bx + 1.7, 0.77, bz + 0.2); s.add(cup);
  });
  ceilingLamp(s, -2, -1.5, H); ceilingLamp(s, 2.5, 1.5, H);
  // stairs to 2F (NE corner) with landing + dark doorway into the apartment above
  for (let i = 0; i < 6; i++) B(s, 1.4, 0.25, 0.5, M('wood', 1, 1), 5.8, 0.13 + i * 0.25, -1.5 - i * 0.5);
  B(s, 1.6, 0.16, 0.9, M('wood', 1, 1), 5.8, 1.55, -4.4); // top landing
  B(s, 1.5, 2.1, 0.1, flatMat('#241a10'), 5.8, 2.6, -4.79); // open doorway (dark 2F beyond)
  B(s, 0.12, 2.3, 0.14, M('wood', 1, 1), 5.0, 2.6, -4.78); // door frame
  B(s, 0.12, 2.3, 0.14, M('wood', 1, 1), 6.6, 2.6, -4.78);
  B(s, 1.72, 0.12, 0.14, M('wood', 1, 1), 5.8, 3.72, -4.78);
  const rail = B(s, 0.08, 0.08, 3.3, M('wood', 1, 1), 5.05, 1.75, -2.75); // handrail down the stairs
  rail.rotation.x = 0.42;
  // collider so the player can't walk through the staircase (prompt at the foot still works)
  solid(s, 1.7, 3.7, 5.8, -3.0);
  if (!World.doors.cafe1f) World.doors.cafe1f = [];
  World.doors.cafe1f.push({ x: 5.8, z: -0.5, r: 1.5, label: 'GO UP TO 2F', dest: 'apartment2f', sx: 0, sz: 2.5, sr: 0 });
  registerInterior('cafe1f', s, 3.6, { x: -13.6, z: -6.2, ry: 0 });
}

function buildApartment2F() {
  const s = newScene('#3a3226', 0.03);
  const H = roomShell(s, 12, 9, 'tatami', 'plaster');
  timberFrame(s, 12, 9, H);
  // chabudai low table + tea set (ref art)
  B(s, 1.8, 0.32, 1.2, M('wood', 1, 1), 0, 0.16, -0.4, { solid: true });
  const pot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 7, 5), flatMat('#7a4a2a'));
  pot.position.set(0, 0.42, -0.4); s.add(pot);
  [[-0.4, -0.1], [0.35, -0.65]].forEach(([cx, cz]) => {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.08, 6), flatMat('#e8f0e0'));
    cup.position.set(cx, 0.36, cz); s.add(cup);
  });
  // folded futon corner (sleep spot) + spare futon stack (ref art)
  B(s, 1.2, 0.25, 2.0, flatMat('#e8e0d0'), -4.2, 0.13, -2.6);
  B(s, 1.9, 0.12, 2.0, flatMat('#c85050'), -4.2, 0.32, -2.6);
  s.userData.sleepSpot = { x: -4.2, z: -2.6 };
  [[0.09, '#e8e4d4'], [0.27, '#d8d4c4'], [0.45, '#e8e4d4']].forEach(([fy, fc]) =>
    B(s, 1.1, 0.17, 1.9, flatMat(fc), -4.4, fy, 3.0));
  solid(s, 1.1, 1.9, -4.4, 3.0);
  // CRT TV on low stand
  B(s, 1.6, 0.5, 0.8, M('wood', 1, 1), 4.2, 0.25, -2.5, { solid: true });
  B(s, 1.1, 0.85, 0.9, flatMat('#4a4a50'), 4.2, 0.95, -2.5);
  B(s, 0.9, 0.65, 0.05, flatMat('#203040'), 4.2, 0.98, -2.03);
  // wide sliding glass balcony doors w/ white frames + shoji side panels (ref art)
  const frameM = flatMat('#f0ece0');
  B(s, 3.7, 2.6, 0.12, frameM, 0, 1.3, -4.39);
  B(s, 1.6, 2.15, 0.06, flatMat('#b8d8e8'), -0.88, 1.25, -4.32);
  B(s, 1.6, 2.15, 0.06, flatMat('#b8d8e8'), 0.88, 1.25, -4.32);
  B(s, 0.1, 2.15, 0.1, frameM, 0, 1.25, -4.31);
  B(s, 1.7, 2.6, 0.08, M('shoji', 1, 1), -3.0, 1.3, -4.39);
  B(s, 1.7, 2.6, 0.08, M('shoji', 1, 1), 3.0, 1.3, -4.39);
  // potted plant by the doors
  const potPlant = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.25, 6), flatMat('#a05a30'));
  potPlant.position.set(-1.9, 0.13, -3.9); s.add(potPlant);
  const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 0), flatMat('#4a7a3a'));
  bush.position.set(-1.9, 0.5, -3.9); s.add(bush);
  // compact kitchen counter + sink + upper cabinets (east wall, ref art)
  B(s, 0.9, 0.85, 2.4, flatMat('#e4e0d4'), 5.35, 0.43, -0.7, { solid: true });
  B(s, 0.95, 0.06, 2.5, flatMat('#b8b4a8'), 5.35, 0.88, -0.7);
  B(s, 0.5, 0.1, 0.6, flatMat('#9aa4ac'), 5.35, 0.92, -1.3);
  B(s, 0.55, 0.65, 2.0, flatMat('#ece8dc'), 5.55, 2.25, -0.7);
  // wall AC unit near the balcony doors
  B(s, 0.85, 0.35, 0.22, flatMat('#e8e8e0'), 3.4, 2.75, -4.28);
  poster(s, -5.85, 1.9, -1.0, '#d8a060', Math.PI / 2);
  ceilingLamp(s, 0, 0, H, '#ffedc8', 0.65);
  if (!World.doors.apartment2f) World.doors.apartment2f = [];
  // sliding glass doors lead out to the balcony (and back)
  World.doors.apartment2f.push({ x: 0, z: -3.9, r: 1.6, label: 'STEP OUT TO BALCONY', dest: 'balcony', sx: 0, sz: 0.3, sr: Math.PI });
  // stair hatch down to the cafe: a framed floor opening (no protruding
  // staircase cluttering the room)
  const sdDecal = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6),
    new THREE.MeshLambertMaterial({ map: TextureFactory.stairsdown() }));
  sdDecal.rotation.x = -Math.PI / 2;
  sdDecal.position.set(5, 0.025, 2.2);
  s.add(sdDecal);
  World.doors.apartment2f.push({ x: 5, z: 1.3, r: 1.4, label: 'GO DOWN TO CAFE', dest: 'cafe1f', sx: 5.4, sz: 0.5, sr: 0 });
  registerInterior('apartment2f', s, 3.2);
}

function buildBalcony() {
  const s = newScene('#ffd9a8', 0.006);
  // wood deck (matches the cafe's 2F balcony in town)
  B(s, 6, 0.16, 2.4, M('wood', 3, 1), 0, -0.08, 0);
  // cafe wall on the south with the sliding doors you came through
  B(s, 6, 3.2, 0.2, M('plaster', 2, 1), 0, 1.6, 1.3, { solid: true });
  B(s, 2.1, 1.9, 0.08, M('wood', 1, 1), 0, 1.35, 1.18);
  B(s, 1.8, 1.6, 0.1, M('shoji', 1, 1), 0, 1.3, 1.14);
  // railings on the open sides
  const railM = M('wood', 1, 1);
  for (let i = -3; i <= 3; i += 1) B(s, 0.08, 0.95, 0.08, railM, i, 0.47, -1.15);
  B(s, 6.2, 0.09, 0.1, railM, 0, 0.95, -1.15);
  B(s, 6.2, 0.07, 0.1, railM, 0, 0.45, -1.15);
  for (const sx of [-3, 3]) {
    for (const sz of [-0.4, 0.5]) B(s, 0.08, 0.95, 0.08, railM, sx, 0.47, sz);
    B(s, 0.1, 0.09, 2.4, railM, sx, 0.95, 0);
    B(s, 0.1, 0.07, 2.4, railM, sx, 0.45, 0);
  }
  // keep the player on the deck
  solid(s, 6.4, 0.3, 0, -1.15);
  solid(s, 0.3, 2.6, -3, 0);
  solid(s, 0.3, 2.6, 3, 0);
  // planters + a drying shirt on the rail
  [[-2.2], [2.2]].forEach(([px]) => {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.28, 6), flatMat('#a05a30'));
    pot.position.set(px, 0.14, -0.9); s.add(pot);
    const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 0), flatMat('#4a7a3a'));
    bush.position.set(px, 0.5, -0.9); s.add(bush);
  });
  const shirt = B(s, 0.55, 0.65, 0.05, flatMat('#5080d0'), -1.2, 0.62, -1.2);
  World.animated.push({ update(dt, t) { shirt.rotation.x = Math.sin(t * 1.3) * 0.14; } });
  // The real town as the view: capture a 360° panorama of the town scene
  // from 2F height and use it as the sky/background.
  try {
    const cubeRT = new THREE.WebGLCubeRenderTarget(1024);
    const cubeCam = new THREE.CubeCamera(0.5, 500, cubeRT);
    cubeCam.position.set(-12, 6.5, -4); // just off the cafe's 2F balcony
    cubeCam.update(renderer, World.scenes.town.scene);
    s.background = cubeRT.texture;
  } catch (e) { /* no WebGL (tests / headless): keep the sky color */ }
  // Near foreground below the balcony so the view has parallax close-up
  const below = new THREE.Group();
  below.position.y = -4.6;
  s.add(below);
  groundPlane(below, 300, 200, M('grass', 30, 20), 0, -60, 0);
  hill(below, -18, -85, 22, 14, 0); hill(below, 20, -95, 28, 18, 2); hill(below, -60, -105, 26, 15, 1);
  // the street below: asphalt strip + houses lining it
  groundPlane(below, 90, 7, M('asphalt', 8, 1), 0, -28, 0.012);
  groundPlane(below, 90, 0.4, M('roadline', 14, 1), 0, -28, 0.02);
  const houseCols = ['#e8dcc0', '#d8c8a8', '#e0d0b0', '#dcccb0'];
  [[-24, -21], [-10, -22], [4, -21], [18, -22], [-17, -35], [-3, -34], [11, -35], [25, -34]].forEach(([hx, hz], i) => {
    B(below, 5, 2.6, 4.5, M('plaster', 1.5, 1), hx, 1.3, hz);
    prismRoof(below, 5.6, 5.1, 1.5, i % 2 ? M('corrugated', 2, 1) : M('rooftile', 2, 1), hx, 2.6, hz);
  });
  tree(below, -14, -25, 1.6); tree(below, 9, -32, 2.2); tree(below, 26, -20, 1.4); tree(below, -30, -38, 2.0);
  World.scenes.balcony = { scene: s, spawn: { x: 0, z: 0.3, ry: Math.PI }, outdoor: true };
  World.doors.balcony = [{ x: 0, z: 0.7, r: 1.4, label: 'GO INSIDE', dest: 'apartment2f', sx: 0, sz: -3.3, sr: 0 }];
}

function buildMart() {
  const s = newScene('#2a2a30', 0.03);
  const H = roomShell(s, 16, 12, 'tile', 'plaster');
  // convenience-store stripe trim around the walls (ref art)
  const stripe = (y, color) => {
    B(s, 15.7, 0.13, 0.05, flatMat(color), 0, y, -5.82);
    B(s, 15.7, 0.13, 0.05, flatMat(color), 0, y, 5.82);
    B(s, 0.05, 0.13, 11.7, flatMat(color), -7.82, y, 0);
    B(s, 0.05, 0.13, 11.7, flatMat(color), 7.82, y, 0);
  };
  stripe(2.75, '#3f7a4e'); stripe(2.55, '#e07020'); stripe(2.35, '#c03028');
  // bright fluorescent ceiling panels + cool light
  [[-4, -2.5], [3, -2.5], [-4, 2.5], [3, 2.5]].forEach(([lx, lz]) =>
    B(s, 2.6, 0.06, 0.55, flatMat('#ffffff'), lx, H - 0.05, lz));
  const l1 = new THREE.PointLight('#f2f6ff', 0.5, 15); l1.position.set(-3.5, 2.8, 0); s.add(l1);
  const l2 = new THREE.PointLight('#f2f6ff', 0.5, 15); l2.position.set(4, 2.8, 0); s.add(l2);
  // white stepped gondola shelves, two tiers of colorful stock (ref art)
  const shelfCols = ['#e05050', '#e0a020', '#40a060', '#4080d0', '#9050c0', '#e07020'];
  for (let row = 0; row < 2; row++) {
    const zRow = -3 + row * 3;
    B(s, 8, 1.1, 0.9, flatMat('#e6e6e2'), -2, 0.55, zRow, { solid: true });
    B(s, 8, 0.7, 0.45, flatMat('#dcdcd8'), -2, 1.45, zRow - 0.2);
    for (let i = 0; i < 11; i++) {
      B(s, 0.5, 0.38, 0.28, flatMat(shelfCols[(i + row) % 6]), -5.6 + i * 0.72, 1.3, zRow + 0.22);
      B(s, 0.5, 0.34, 0.26, flatMat(shelfCols[(i + row + 3) % 6]), -5.6 + i * 0.72, 1.98, zRow - 0.2);
    }
  }
  // refrigerated drink wall (east): glass doors, two stocked tiers, glow (ref art)
  B(s, 0.8, 2.5, 6.5, flatMat('#eef2f4'), 7.3, 1.25, -2, { solid: true });
  const drinkCols = ['#e04040', '#4080e0', '#40c060', '#e0c020'];
  for (let tier = 0; tier < 2; tier++) {
    for (let i = 0; i < 9; i++) {
      B(s, 0.12, 0.5, 0.42, flatMat(drinkCols[(i + tier) % 4]), 6.95, 0.85 + tier * 0.8, -4.9 + i * 0.72);
    }
  }
  B(s, 0.06, 2.1, 6.3, new THREE.MeshLambertMaterial({ color: '#cfe8ff', transparent: true, opacity: 0.28 }), 6.84, 1.35, -2);
  const glow = new THREE.PointLight('#cfe8ff', 0.9, 9);
  glow.position.set(6, 2, -2); s.add(glow);
  // cashier counter: register, microwave, hot-food case (ref art)
  B(s, 3.4, 0.9, 0.9, flatMat('#e0dcd0'), 3, 0.45, 4.2, { solid: true });
  B(s, 3.5, 0.08, 1.0, flatMat('#b8b4a8'), 3, 0.94, 4.2);
  B(s, 0.42, 0.3, 0.36, flatMat('#8a8a92'), 2.1, 1.13, 4.2);
  B(s, 0.5, 0.3, 0.4, flatMat('#c8c8cc'), 3.5, 1.13, 4.35);
  B(s, 0.9, 0.12, 0.6, flatMat('#e8a040'), 4.35, 1.05, 4.1);
  B(s, 1.0, 0.5, 0.7, new THREE.MeshLambertMaterial({ color: '#f4e8c8', transparent: true, opacity: 0.32 }), 4.35, 1.24, 4.1);
  // wall posters
  poster(s, -7.8, 1.9, 2.0, '#e8c860', Math.PI / 2);
  poster(s, -7.8, 1.9, 3.3, '#d06060', Math.PI / 2);
  poster(s, 7.8, 1.9, 3.6, '#60a0d0', -Math.PI / 2);
  s.userData.martCounter = { x: 3, z: 3.2 };
  s.userData.milkSpot = { x: 6.0, z: -2 };
  registerInterior('mart', s, 3.6, { x: 24.6, z: 8.2, ry: Math.PI });
}

function buildPostOffice() {
  const s = newScene('#2e2a22', 0.03);
  const H = roomShell(s, 12, 10, 'wood', 'plaster');
  timberFrame(s, 12, 10, H);
  // partitioned glass counter (ref art)
  B(s, 7, 1.0, 0.9, M('wood', 3, 1), 0, 0.5, -2.0, { solid: true });
  B(s, 7, 1.2, 0.06, new THREE.MeshLambertMaterial({ color: '#c8dce8', transparent: true, opacity: 0.3 }), 0, 1.7, -2.0);
  B(s, 7.1, 0.08, 0.2, M('wood', 3, 1), 0, 2.32, -2.0);
  s.userData.postCounter = { x: 0, z: -0.8 };
  // mail pigeonhole sorting rack behind the counter (ref art)
  B(s, 4.2, 1.7, 0.14, M('wood', 2, 1), 0, 1.95, -4.78);
  for (let c = 0; c <= 5; c++) B(s, 0.05, 1.6, 0.16, flatMat('#5a3a22'), -2.1 + c * 0.84, 1.95, -4.76);
  for (let r = 0; r <= 3; r++) B(s, 4.1, 0.05, 0.16, flatMat('#5a3a22'), 0, 1.15 + r * 0.53, -4.76);
  poster(s, -1.7, 1.42, -4.72, '#f0ead8', 0, 0.5, 0.35);
  poster(s, -0.05, 2.45, -4.72, '#e8e0c8', 0, 0.5, 0.35);
  poster(s, 1.6, 1.95, -4.72, '#f4efe0', 0, 0.5, 0.35);
  // postal symbol + clock on the wall
  const postal = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 0.08),
    new THREE.MeshBasicMaterial({ map: TextureFactory.sign('〒郵便', '#b02828', '#ffffff', 96, 56, 22) }));
  postal.position.set(-4.2, 2.5, -4.8); s.add(postal);
  wallClock(s, 4.2, 2.55, -4.79);
  // notices on the east wall
  poster(s, 5.85, 1.9, -1.5, '#d8e0c0', -Math.PI / 2);
  poster(s, 5.85, 1.9, -0.3, '#e8d0a0', -Math.PI / 2);
  // parcel scale
  const scale = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 0.5, 8), flatMat('#707880'));
  scale.position.set(-4, 0.25, -3.5); s.add(scale);
  solid(s, 0.9, 0.9, -4, -3.5);
  // stacked parcels
  [[3.5, -3.5, 0.9], [4.4, -3.6, 0.7], [3.9, -3.5, 1.5], [2.6, -3.4, 0.6]].forEach(([px, pz, py], i) => {
    const sz = [0.8, 0.6, 0.55, 0.5][i];
    B(s, sz, sz, sz, flatMat('#b8905a'), px, py + sz / 2 - (py > 1 ? 0.5 : 0), pz, i < 3 ? { solid: true } : {});
  });
  ceilingLamp(s, 0, 1, H);
  s.userData.parcelSpot = { x: 3.5, z: -2.4 };
  registerInterior('postoffice', s, 3.6, { x: 14, z: -8.7, ry: 0 });
}

function buildSento() {
  const s = newScene('#20303a', 0.03);
  const H = roomShell(s, 14, 11, 'tile', 'tile');
  // blue accent tile bands along the walls (ref art)
  const bandTex = TextureFactory.tile('#a8ccde').clone();
  bandTex.needsUpdate = true; bandTex.repeat.set(8, 1);
  const bandM = new THREE.MeshLambertMaterial({ map: bandTex });
  B(s, 0.06, 0.9, 10.7, bandM, -6.82, 1.5, 0);
  B(s, 0.06, 0.9, 10.7, bandM, 6.82, 1.5, 0);
  B(s, 3.0, 0.9, 0.06, bandM, -5.3, 1.5, -5.32);
  B(s, 3.0, 0.9, 0.06, bandM, 5.3, 1.5, -5.32);
  // Mt Fuji mural, large, centered on north wall (ref art)
  const mural = new THREE.Mesh(new THREE.BoxGeometry(7, 2.8, 0.1),
    new THREE.MeshBasicMaterial({ map: TextureFactory.fujiMural() }));
  mural.position.set(0, 1.75, -5.38); s.add(mural);
  // clerestory windows flanking the mural
  [[-5.3], [5.3]].forEach(([wx]) => {
    B(s, 2.0, 1.0, 0.08, flatMat('#f0f0e8'), wx, 2.6, -5.4);
    B(s, 1.8, 0.8, 0.1, flatMat('#d8ecf6'), wx, 2.6, -5.38);
  });
  // hot bath pool (west half)
  B(s, 5.5, 0.5, 8, M('tile', 3, 4), -4, 0.25, -1, { solid: false });
  const bath = groundPlane(s, 5, 7.5, M('water', 2, 3), -4, -1, 0.52);
  World.animated.push({ update(dt) { bath.material.map.offset.y += dt * 0.05; } });
  B(s, 5.5, 0.5, 0.4, M('tile', 3, 1), -4, 0.5, -5.2);
  B(s, 5.5, 0.5, 0.4, M('tile', 3, 1), -4, 0.5, 3.2);
  B(s, 0.4, 0.5, 8, M('tile', 1, 4), -6.9, 0.5, -1);
  solid(s, 5.9, 8.4, -4, -1);
  makeSteam(s, -4, 0.8, -1, 16, 0.8);
  // wooden buckets + stools by the tub step
  [[-0.6, -4.6], [-0.6, -3.9]].forEach(([bx, bz], i) => {
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.22, 8), flatMat('#b8905a'));
    bucket.position.set(bx, 0.62, bz); s.add(bucket);
  });
  // washing stations (east wall): blue stools, basins, faucets, mirror (ref art)
  B(s, 0.05, 0.9, 7.6, flatMat('#d8e8f0'), 6.75, 1.95, -0.5);
  for (let i = 0; i < 4; i++) {
    const z = -3.5 + i * 2;
    const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.3, 8), flatMat('#6aa8c8'));
    stool.position.set(5.6, 0.15, z); s.add(stool);
    B(s, 0.8, 0.4, 1.2, M('tile', 1, 1), 6.4, 0.5, z, { solid: true });
    B(s, 0.5, 0.15, 0.5, flatMat('#a0c0d0'), 6.4, 0.75, z);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.45, 5), flatMat('#b8bcc0'));
    pipe.position.set(6.65, 0.95, z); s.add(pipe);
    const spout = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.05), flatMat('#b8bcc0'));
    spout.position.set(6.56, 1.15, z); s.add(spout);
  }
  ceilingLamp(s, 3.5, 0, H, '#eaf4ff', 0.5);
  s.userData.sentoSpot = { x: 3.5, z: 2 };
  registerInterior('sento', s, 3.6, { x: -22, z: 8.2, ry: Math.PI });
}

function buildStationRoom() {
  const s = newScene('#2c2820', 0.03);
  const H = roomShell(s, 12, 9, 'wood', 'plaster');
  timberFrame(s, 12, 9, H);
  // wood wainscot (ref art)
  const wainsM = M('wood', 4, 1, { color: '#c0a080' });
  B(s, 11.7, 1.0, 0.07, wainsM, 0, 0.53, -4.32);
  B(s, 0.07, 1.0, 8.7, wainsM, -5.82, 0.53, 0);
  B(s, 0.07, 1.0, 8.7, wainsM, 5.82, 0.53, 0);
  // windows on the north wall (ref art)
  [[-5.0], [2.9]].forEach(([wx]) => {
    B(s, 2.0, 1.35, 0.1, flatMat('#f0ece0'), wx, 1.95, -4.42);
    B(s, 1.8, 1.15, 0.12, flatMat('#cfe4f0'), wx, 1.95, -4.4);
  });
  // fluorescent ceiling panels
  [[-2.5], [2.5]].forEach(([lx]) => {
    B(s, 2.4, 0.06, 0.5, flatMat('#ffffff'), lx, H - 0.05, 0);
  });
  const fl = new THREE.PointLight('#f4f8ff', 0.5, 13); fl.position.set(0, 2.8, 0); s.add(fl);
  // facing bench rows (ref art)
  [[-3.5, 2.5], [3.5, 2.5]].forEach(([bx, bz]) =>
    B(s, 3, 0.45, 0.6, M('wood', 2, 1), bx, 0.23, bz));
  [[-3.5, 0.9], [3.5, 0.9]].forEach(([bx, bz]) => {
    B(s, 3, 0.45, 0.55, M('wood', 2, 1), bx, 0.23, bz, { solid: true });
    B(s, 3, 0.6, 0.1, M('wood', 2, 1), bx, 0.75, bz + 0.3);
  });
  // timetable board
  const tt = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 0.08),
    new THREE.MeshBasicMaterial({ map: TextureFactory.timetable() }));
  tt.position.set(-3, 1.9, -4.3); s.add(tt);
  // red vending machine (ref art)
  const ven = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.8, 0.7),
    [flatMat('#b02828'), flatMat('#b02828'), flatMat('#b02828'), flatMat('#b02828'),
     new THREE.MeshBasicMaterial({ map: TextureFactory.vending() }), flatMat('#802020')]);
  ven.position.set(4.8, 0.9, -3.8); s.add(ven);
  solid(s, 0.9, 0.7, 4.8, -3.8);
  // ticket window with sign + glass (ref art)
  B(s, 2.5, 1.0, 0.8, M('wood', 2, 1), 0, 0.5, -3.6, { solid: true });
  B(s, 2.5, 1.0, 0.06, flatMat('#c8dce8'), 0, 1.6, -3.6);
  B(s, 2.6, 0.08, 0.25, M('wood', 2, 1), 0, 2.14, -3.6);
  const tkSign = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.4, 0.06),
    new THREE.MeshBasicMaterial({ map: TextureFactory.sign('券売所', '#20408a', '#ffffff', 80, 24, 15) }));
  tkSign.position.set(0, 2.5, -3.6); s.add(tkSign);
  s.userData.ticketWindow = { x: 0, z: -2.6 };
  registerInterior('station', s, 3.6, { x: -68.6, z: -35, ry: -Math.PI / 2 });
}

/* ---- Build the whole world ---- */
buildTown();
buildInteriors();
/* =====================================================================
   4. ENTITY MANAGER — Player child, town NPCs, follow camera, input
   ===================================================================== */

/* ---------- Input ---------- */
const Keys = {};
let gameStarted = false;
window.addEventListener('keydown', (e) => {
  Keys[e.code] = true;
  if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (!gameStarted) { startGame(); return; }
  if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') {
    if (UI.Dialogue.active) UI.Dialogue.advance();
    else if (!UI.Map.open) UI.interact();
  }
  if (e.code === 'KeyM' || e.code === 'Tab') {
    if (!UI.Dialogue.active) UI.Map.toggleMap();
  }
  if (e.code === 'Escape') {
    if (UI.Map.open) UI.Map.toggleMap();
  }
  if (UI.Map.open && ['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(e.code)) {
    UI.Map.setAngle(parseInt(e.code.slice(-1)) - 1);
  }
});
window.addEventListener('keyup', (e) => { Keys[e.code] = false; });

/* ---------- Mouse look: pointer lock (click) or click-drag fallback ---------- */
let mouseDrag = null;
function applyMouseLook(dx, dy) {
  if (!gameStarted || UI.Dialogue.active || UI.Map.open) return;
  Cam.yaw -= dx * 0.0042;
  Cam.pitch = Math.max(0.10, Math.min(1.30, Cam.pitch + dy * 0.0032));
  Cam.manual = true;
}
canvas.addEventListener('mousedown', (e) => {
  if (!gameStarted || UI.Dialogue.active || UI.Map.open) return;
  mouseDrag = { x: e.clientX, y: e.clientY };
  if (canvas.requestPointerLock && document.pointerLockElement !== canvas) {
    try { canvas.requestPointerLock(); } catch (err) { /* not available; drag still works */ }
  }
});
window.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === canvas) {
    applyMouseLook(e.movementX || 0, e.movementY || 0);
  } else if (mouseDrag) {
    applyMouseLook(e.clientX - mouseDrag.x, e.clientY - mouseDrag.y);
    mouseDrag = { x: e.clientX, y: e.clientY };
  }
});
window.addEventListener('mouseup', () => { mouseDrag = null; });
window.addEventListener('wheel', (e) => {
  if (!gameStarted || UI.Map.open) return;
  Cam.dist = Math.max(2.5, Math.min(Cam.maxDist, Cam.dist + e.deltaY * 0.005));
}, { passive: true });

/* ---------- Player: low-poly child with backpack ---------- */
function makeChildMesh(shirtColor = '#f0f0e8', shortsColor = '#3a5a9a', hairColor = '#5a3a22') {
  const g = new THREE.Group();
  const skin = flatMat('#e8b890');
  // legs (pivot groups at hip)
  const legs = [];
  [-0.13, 0.13].forEach((ox) => {
    const pivot = new THREE.Group();
    pivot.position.set(ox, 0.52, 0);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.4, 0.16), skin);
    leg.position.y = -0.2;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.24), flatMat('#d0d0d0'));
    shoe.position.set(0, -0.44, 0.03);
    pivot.add(leg, shoe);
    g.add(pivot); legs.push(pivot);
  });
  // torso (white t-shirt) + shorts
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.5, 0.26), flatMat(shirtColor));
  torso.position.y = 0.78;
  const shorts = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.25), flatMat(shortsColor));
  shorts.position.y = 0.56;
  g.add(torso, shorts);
  // arms (pivot at shoulder)
  const arms = [];
  [-0.29, 0.29].forEach((ox) => {
    const pivot = new THREE.Group();
    pivot.position.set(ox, 0.98, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.42, 0.12), flatMat(shirtColor));
    arm.position.y = -0.18;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), skin);
    hand.position.y = -0.4;
    pivot.add(arm, hand);
    g.add(pivot); arms.push(pivot);
  });
  // head + hair
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.28), skin);
  head.position.y = 1.22;
  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.32), flatMat(hairColor));
  hair.position.y = 1.36;
  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.1), flatMat(hairColor));
  hairBack.position.set(0, 1.26, -0.13);
  g.add(head, hair, hairBack);
  // signature brown leather backpack
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.4, 0.18), flatMat('#7a4a28'));
  pack.position.set(0, 0.85, -0.22);
  const flap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.2), flatMat('#6a3c20'));
  flap.position.set(0, 1.0, -0.22);
  g.add(pack, flap);
  g.userData.limbs = { arms, legs };
  return g;
}

const Player = {
  mesh: makeChildMesh(),
  radius: 0.38,
  walkPhase: 0,
  stepDist: 0,
  speed: 0,
  running: false,
  energy: 100,
  facing: Math.PI, // radians, model faces +Z at 0 — start facing the cafe
};
Player.mesh.position.set(-12, 0, -4);
Player.mesh.rotation.y = Math.PI;
World.scenes.town.scene.add(Player.mesh);

/* ---------- NPCs ---------- */
const NPC_DEFS = [
  { id: 'master',   scene: 'cafe1f',      x: 0,    z: -3.8, name: 'マスター Master',  shirt: '#e8e0d0', hat: '#ffffff', talkR: 3.2 },
  { id: 'clerk',    scene: 'mart',        x: 3,    z: 5.2,  name: '店員 Clerk',        shirt: '#e07020', hat: '#e07020' },
  { id: 'postmaster', scene: 'postoffice', x: 0,   z: -3.2, name: '局長 Postmaster',   shirt: '#20408a', hat: '#20408a' },
  { id: 'attendant', scene: 'station',    x: 2.2,  z: -3.8, name: '駅員 Attendant',    shirt: '#303a4a', hat: '#303a4a' },
  { id: 'stationmaster', scene: 'town',   x: -60,  z: -38,  name: '駅長 Station Master', shirt: '#303a4a', hat: '#303a4a' },
  { id: 'nurse',    scene: 'town',        x: 8.5,  z: 9.5,  name: '看護師 Nurse',      shirt: '#f0f0f0', hat: '#e05050' },
  { id: 'grandma',  scene: 'town',        x: -19,  z: 9.0,  name: 'おばあさん Grandma', shirt: '#8a5a8a', hat: null },
  { id: 'commuter', scene: 'town',        x: -69,  z: -37.5, name: '通勤客 Commuter',  shirt: '#5a5a68', hat: null },
];

function makeNPCMesh(def) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 1.0, 7), flatMat(def.shirt));
  body.position.y = 0.62;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), flatMat('#e8b890'));
  head.position.y = 1.35;
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.23, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), flatMat('#3a3a3a'));
  hair.position.y = 1.38;
  g.add(body, head, hair);
  if (def.hat) {
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.12, 8), flatMat(def.hat));
    hat.position.y = 1.55;
    g.add(hat);
  }
  g.userData.id = def.id;
  return g;
}

const NPCs = {};
NPC_DEFS.forEach((def) => {
  const mesh = makeNPCMesh(def);
  mesh.position.set(def.x, 0, def.z);
  mesh.rotation.y = def.scene === 'town' ? 0 : Math.PI;
  World.scenes[def.scene].scene.add(mesh);
  NPCs[def.id] = { ...def, mesh, talkR: 2.5 };
});

/* ---------- Camera Controller ---------- */
const Cam = {
  yaw: Math.PI, pitch: 0.42, dist: 7.5, maxDist: 14,
  manual: false, // true once the player has used mouse look
  pos: new THREE.Vector3(-12, 5, 4),
  look: new THREE.Vector3(-12, 1, -4),
  shake: 0,
};

// Orbit-camera position for the current yaw/pitch/dist around a world point.
function camDesired(p, outdoor = World.scenes[currentSceneName].outdoor) {
  const hr = Cam.dist * Math.cos(Cam.pitch);
  let hy = 1.2 + Cam.dist * Math.sin(Cam.pitch);
  if (!outdoor) hy = Math.min(hy, 2.9); // stay under the indoor ceiling
  return new THREE.Vector3(p.x + Math.sin(Cam.yaw) * hr, hy, p.z + Math.cos(Cam.yaw) * hr);
}

function lerpAngle(a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

function updateCamera(dt, outdoor) {
  const p = Player.mesh.position;
  if (!Cam.manual) {
    const targetYaw = Player.facing + Math.PI; // behind player
    Cam.yaw = lerpAngle(Cam.yaw, targetYaw, 1 - Math.pow(0.02, dt));
  }
  const desired = camDesired(p, outdoor);
  Cam.pos.lerp(desired, 1 - Math.pow(0.001, dt));
  Cam.look.lerp(new THREE.Vector3(p.x, 1.2, p.z), 1 - Math.pow(0.0005, dt));
  camera.position.copy(Cam.pos);
  if (Cam.shake > 0) {
    Cam.shake = Math.max(0, Cam.shake - dt);
    camera.position.x += (Math.random() - 0.5) * 0.03;
    camera.position.y += (Math.random() - 0.5) * 0.03;
  }
  camera.lookAt(Cam.look);
}

/* ---------- AABB collision resolution ---------- */
function resolveCollisions(scene, pos, radius) {
  const cols = scene.userData.colliders || [];
  for (const c of cols) {
    const x1 = c.x1 - radius, x2 = c.x2 + radius;
    const z1 = c.z1 - radius, z2 = c.z2 + radius;
    if (pos.x > x1 && pos.x < x2 && pos.z > z1 && pos.z < z2) {
      const dx1 = pos.x - x1, dx2 = x2 - pos.x;
      const dz1 = pos.z - z1, dz2 = z2 - pos.z;
      const m = Math.min(dx1, dx2, dz1, dz2);
      if (m === dx1) pos.x = x1;
      else if (m === dx2) pos.x = x2;
      else if (m === dz1) pos.z = z1;
      else pos.z = z2;
    }
  }
  // NPC circle obstacles
  for (const id in NPCs) {
    const n = NPCs[id];
    if (n.scene !== currentSceneName) continue;
    const dx = pos.x - n.x, dz = pos.z - n.z;
    const d2 = dx * dx + dz * dz, minD = radius + 0.45;
    if (d2 < minD * minD && d2 > 0.0001) {
      const d = Math.sqrt(d2);
      pos.x = n.x + (dx / d) * minD;
      pos.z = n.z + (dz / d) * minD;
    }
  }
}

/* ---------- Scene Manager ---------- */
let currentSceneName = 'town';
let currentScene = World.scenes.town.scene;

function switchScene(name, sx, sz, sr) {
  const target = World.scenes[name];
  if (!target) return;
  currentSceneName = name;
  currentScene = target.scene;
  // re-parent the player mesh into the target scene (Three.js objects
  // can only live in one scene graph at a time)
  target.scene.add(Player.mesh);
  Player.mesh.position.set(sx ?? target.spawn.x, 0, sz ?? target.spawn.z);
  Player.facing = sr ?? target.spawn.ry;
  Player.mesh.rotation.y = Player.facing;
  // teleport camera instantly behind the player, back to auto-follow
  Cam.manual = false;
  Cam.dist = target.outdoor ? 7.5 : 4.6;
  Cam.maxDist = target.outdoor ? 14 : 6.5;
  Cam.yaw = Player.facing + Math.PI;
  Cam.pos.copy(camDesired(Player.mesh.position));
  Cam.look.set(Player.mesh.position.x, 1.2, Player.mesh.position.z);
  AudioSynth.doorOpen();
}

/* ---------- Player update: movement, animation, footsteps ---------- */
function updatePlayer(dt) {
  const scene = currentScene;
  const outdoor = World.scenes[currentSceneName].outdoor;

  // input vector relative to camera yaw
  let ix = 0, iz = 0;
  if (Keys['KeyW'] || Keys['ArrowUp']) iz -= 1;
  if (Keys['KeyS'] || Keys['ArrowDown']) iz += 1;
  if (Keys['KeyA'] || Keys['ArrowLeft']) ix -= 1;
  if (Keys['KeyD'] || Keys['ArrowRight']) ix += 1;
  const hasInput = (ix !== 0 || iz !== 0);

  const wantRun = (Keys['ShiftLeft'] || Keys['ShiftRight'] || Keys['KeyK']) && Player.energy > 5;
  Player.running = wantRun && hasInput;
  const maxSpeed = Player.running ? 6.2 : 3.1;

  if (hasInput) {
    // rotate input by camera yaw (camera looks from behind)
    const cy = Math.cos(Cam.yaw), sy = Math.sin(Cam.yaw);
    // camera forward on XZ: (-sin(yaw), -cos(yaw)) since cam sits behind at +yaw
    const fwdX = -Math.sin(Cam.yaw), fwdZ = -Math.cos(Cam.yaw);
    const rightX = -fwdZ, rightZ = fwdX;
    let mx = fwdX * -iz + rightX * ix;
    let mz = fwdZ * -iz + rightZ * ix;
    const len = Math.hypot(mx, mz);
    mx /= len; mz /= len;
    Player.mesh.position.x += mx * maxSpeed * dt;
    Player.mesh.position.z += mz * maxSpeed * dt;
    Player.speed = maxSpeed;
    Player.facing = lerpAngle(Player.facing, Math.atan2(mx, mz), 1 - Math.pow(0.0001, dt));
    Player.mesh.rotation.y = Player.facing;
  } else {
    Player.speed = 0;
  }

  // energy drain/regen
  if (Player.running) Player.energy = Math.max(0, Player.energy - dt * 7);
  else Player.energy = Math.min(100, Player.energy + dt * 4);

  // collisions
  resolveCollisions(scene, Player.mesh.position, Player.radius);

  // limb-swing animation tied to velocity
  const m = Player.mesh;
  if (Player.speed > 0) {
    Player.walkPhase += dt * Player.speed * 2.4;
    const s = Math.sin(Player.walkPhase) * (Player.running ? 0.85 : 0.55);
    const { arms, legs } = m.userData.limbs;
    arms[0].rotation.x = s; arms[1].rotation.x = -s;
    legs[0].rotation.x = -s; legs[1].rotation.x = s;
    m.position.y = Math.abs(Math.sin(Player.walkPhase)) * 0.06;
    // footsteps
    Player.stepDist += Player.speed * dt;
    const stepLen = Player.running ? 1.5 : 1.2;
    if (Player.stepDist > stepLen) {
      Player.stepDist = 0;
      AudioSynth.footstep(!outdoor);
    }
  } else {
    const { arms, legs } = m.userData.limbs;
    arms[0].rotation.x *= 0.85; arms[1].rotation.x *= 0.85;
    legs[0].rotation.x *= 0.85; legs[1].rotation.x *= 0.85;
    m.position.y = 0;
  }

  // ambience intensity
  if (outdoor) {
    const riverDist = Math.abs(Player.mesh.position.x + 35);
    AudioSynth.setRiverIntensity(Math.max(0, 1 - riverDist / 25));
    AudioSynth.setCicadaIntensity(0.7);
  } else {
    AudioSynth.setRiverIntensity(0);
    AudioSynth.setCicadaIntensity(0.05);
  }
}

/* ---------- Focus / interaction detection ---------- */
let focus = null; // {type:'door'|'npc'|'obj', label, ref}

function updateFocus() {
  focus = null;
  const p = Player.mesh.position;
  const doors = World.doors[currentSceneName] || [];
  let best = null, bestD = 1e9;
  for (const d of doors) {
    const dist = Math.hypot(p.x - d.x, p.z - d.z);
    if (dist < d.r && dist < bestD) { best = { type: 'door', label: d.label, ref: d }; bestD = dist; }
  }
  for (const id in NPCs) {
    const n = NPCs[id];
    if (n.scene !== currentSceneName) continue;
    const dist = Math.hypot(p.x - n.x, p.z - n.z);
    if (dist < n.talkR && dist < bestD) { best = { type: 'npc', label: 'TALK', ref: n }; bestD = dist; }
  }
  // interactive objects registered per scene
  const objs = currentScene.userData.interactiveObjects || [];
  for (const o of objs) {
    const dist = Math.hypot(p.x - o.x, p.z - o.z);
    if (dist < (o.r || 1.8) && dist < bestD) { best = { type: 'obj', label: o.label, ref: o }; bestD = dist; }
  }
  focus = best;
}

// interactive objects (vending machine, sleep futon, counters, etc.)
World.scenes.town.scene.userData.interactiveObjects = [
  { x: World.scenes.town.scene.userData.vendingMachine.x, z: World.scenes.town.scene.userData.vendingMachine.z, label: 'USE VENDING MACHINE', id: 'vending' },
];
World.scenes.cafe1f.scene.userData.interactiveObjects = [
  { ...World.scenes.cafe1f.scene.userData.coffeeCounter, label: 'PICK UP COFFEE', id: 'coffeeCounter' },
];
World.scenes.apartment2f.scene.userData.interactiveObjects = [
  { ...World.scenes.apartment2f.scene.userData.sleepSpot, label: 'SLEEP (END DAY)', id: 'sleep' },
];
World.scenes.mart.scene.userData.interactiveObjects = [
  { ...World.scenes.mart.scene.userData.milkSpot, label: 'GRAB MILK & SUGAR', id: 'milk' },
];
World.scenes.postoffice.scene.userData.interactiveObjects = [
  { ...World.scenes.postoffice.scene.userData.parcelSpot, label: 'GRAB PARCEL', id: 'parcel' },
];
World.scenes.sento.scene.userData.interactiveObjects = [
  { ...World.scenes.sento.scene.userData.sentoSpot, label: 'REST AT SENTO', id: 'sentoRest' },
];
World.scenes.station.scene.userData.interactiveObjects = [
  { ...World.scenes.station.scene.userData.ticketWindow, label: 'TICKET WINDOW', id: 'tickets' },
];

/* =====================================================================
   8. MAIN LOOP (Phase 3 version — full UI/quest wiring arrives later)
   ===================================================================== */
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.1);
  const t = clock.elapsedTime;

  if (gameStarted && !UI.Dialogue.active && !UI.Map.open) {
    updatePlayer(dt);
  }
  if ((UI.Dialogue.active || UI.Map.open) && document.pointerLockElement === canvas && document.exitPointerLock) {
    document.exitPointerLock(); // free the cursor for UI clicks
  }
  if (gameStarted) GameLoop.tick(dt, !UI.Dialogue.active && !UI.Map.open);
  updateFocus();
  UI.updatePrompt(focus);
  if (UI.Map.open) UI.Map.render(dt);
  else updateCamera(dt, World.scenes[currentSceneName].outdoor);
  World.animated.forEach((a) => a.update(dt, t));
  UI.Map.drawMinimap();
  renderer.render(UI.Map.open ? World.scenes.town.scene : currentScene, camera);
}
requestAnimationFrame(animate);

function startGame() {
  if (gameStarted) return;
  gameStarted = true;
  AudioSynth.init();
  document.getElementById('title-screen').classList.add('hidden');
}
document.getElementById('title-screen').addEventListener('click', startGame);
/* =====================================================================
   5. GAME STATE & QUEST DATABASE
   ===================================================================== */

const WEEKDAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

const GameState = {
  money: 500,
  rep: 0,               // Kissa Sun neighborhood rating (0-100)
  day: 1,
  timeMin: 9 * 60,      // minutes since midnight
  inventory: [],        // [{id, name, icon}]
  flags: {},            // free-form story flags
  coffeeWarmth: 100,    // while carrying coffee
  carryingCoffee: false,
};

const ITEMS = {
  coffee:   { name: 'Hot Drip Coffee', icon: '☕' },
  milk:     { name: 'Milk & Sugar',    icon: '🥛' },
  parcel:   { name: 'Bean Parcel',     icon: '📦' },
  charm:    { name: 'Shrine Charm',    icon: '🎐' },
  hanky:    { name: 'Handkerchief',    icon: '🧣' },
  postcard: { name: 'Postcard',        icon: '✉️' },
  ticket:   { name: 'Train Ticket',    icon: '🎫' },
};

const QuestDB = {
  coffee:   { title: 'COFFEE DELIVERY', desc: 'Master needs hot coffee delivered around town.' },
  milk:     { title: 'MILK & SUGAR RUN', desc: 'Pick up milk & sugar from Yamabuki Mart.' },
  parcel:   { title: 'BEAN PARCEL', desc: 'Collect the coffee bean parcel at the Post Office.' },
  charm:    { title: 'SHRINE CHARM', desc: 'Fetch a blessing charm from Yakushi Shrine.' },
  hanky:    { title: 'LOST HANDKERCHIEF', desc: 'Grandma lost her handkerchief near the bridge.' },
  postcard: { title: 'POSTCARD FOR COMMUTER', desc: 'Deliver a postcard to the commuter at the platform.' },
};

const QState = {}; // id -> { status: 'active'|'done', data }
function qActive(id) { return QState[id] && QState[id].status === 'active'; }
function qDone(id) { return QState[id] && QState[id].status === 'done'; }
function qStart(id) { QState[id] = { status: 'active' }; refreshTracker(); }
function qFinish(id) { QState[id] = { status: 'done' }; refreshTracker(); }

const COFFEE_TARGETS = ['stationmaster', 'postmaster', 'nurse', 'clerk'];
const MASTER_TASKS = ['coffee', 'milk', 'parcel', 'charm'];

function nextMasterTask() {
  for (const t of MASTER_TASKS) {
    if (!qActive(t) && !qDone(t)) return t;
  }
  // all done — coffee delivery is repeatable
  if (!qActive('coffee')) return 'coffee';
  return null;
}

function refreshTracker() {
  let txt = null;
  for (const id in QState) {
    if (QState[id].status === 'active') {
      txt = 'ACTIVE: ' + QuestDB[id].title + ' — ' + QuestDB[id].desc;
      break;
    }
  }
  if (!txt) {
    if (currentSceneName === 'cafe1f') txt = 'ACTIVE: Talk to Master behind the counter';
    else txt = 'Tip: Visit Master at Kissa Sun for errands';
  }
  UI.setTracker(txt);
}

function hasItem(id) { return GameState.inventory.some((it) => it.id === id); }

function addItem(id) {
  if (GameState.inventory.length >= 4) {
    UI.toast('Backpack is full! (4 items)', '');
    return false;
  }
  const def = ITEMS[id];
  GameState.inventory.push({ id, name: def.name, icon: def.icon });
  UI.renderInv();
  UI.toast('Obtained: ' + def.name, 'reward');
  AudioSynth.pickup();
  return true;
}

function removeItem(id) {
  const i = GameState.inventory.findIndex((it) => it.id === id);
  if (i >= 0) GameState.inventory.splice(i, 1);
  UI.renderInv();
}

function earnYen(amount) {
  GameState.money += amount;
  UI.toast('+¥' + amount, 'reward');
  UI.updateStatus();
}

function addRep(amount) {
  GameState.rep = Math.min(100, GameState.rep + amount);
}

/* =====================================================================
   6. UI MANAGER — dialogue, toasts, inventory, prompts, status
   ===================================================================== */
const UI = {
  /* ---- dialogue box with typewriter ---- */
  Dialogue: {
    active: false, lines: [], idx: 0, charIdx: 0, timer: null, onDone: null, name: '',
    el: document.getElementById('dialogue-box'),
    textEl: document.getElementById('dlg-text'),
    nameEl: document.getElementById('dlg-nameplate'),

    start(name, lines, onDone = null) {
      this.active = true;
      this.lines = lines; this.idx = 0;
      this.onDone = onDone;
      this.name = name;
      this.nameEl.textContent = name;
      this.el.classList.remove('hidden');
      this._showLine();
    },
    _showLine() {
      this.charIdx = 0;
      this.textEl.textContent = '';
      clearInterval(this.timer);
      const line = this.lines[this.idx];
      this.timer = setInterval(() => {
        this.charIdx++;
        this.textEl.textContent = line.slice(0, this.charIdx);
        if (this.charIdx >= line.length) clearInterval(this.timer);
      }, 22);
    },
    advance() {
      const line = this.lines[this.idx];
      if (this.charIdx < line.length) { // skip typing
        clearInterval(this.timer);
        this.charIdx = line.length;
        this.textEl.textContent = line;
        return;
      }
      this.idx++;
      if (this.idx < this.lines.length) this._showLine();
      else this.close();
    },
    close() {
      this.active = false;
      clearInterval(this.timer);
      this.el.classList.add('hidden');
      const cb = this.onDone; this.onDone = null;
      if (cb) cb();
    },
  },

  /* ---- toasts ---- */
  toast(text, cls = '') {
    const stack = document.getElementById('toast-stack');
    const el = document.createElement('div');
    el.className = 'toast badge ' + cls;
    el.textContent = text;
    stack.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .4s'; }, 2200);
    setTimeout(() => el.remove(), 2700);
  },

  /* ---- quest tracker ---- */
  setTracker(txt) {
    const el = document.getElementById('quest-tracker');
    if (!txt) el.classList.add('hidden');
    else { el.classList.remove('hidden'); el.textContent = txt; }
  },

  /* ---- inventory ---- */
  renderInv() {
    const bar = document.getElementById('inventory-bar');
    bar.innerHTML = '';
    for (let i = 0; i < 4; i++) {
      const slot = document.createElement('div');
      slot.className = 'inv-slot';
      const it = GameState.inventory[i];
      slot.innerHTML = it ? `${it.icon}<span>${it.name}</span>` : '';
      bar.appendChild(slot);
    }
  },

  /* ---- status bar ---- */
  updateStatus() {
    const h = String(Math.floor(GameState.timeMin / 60) % 24).padStart(2, '0');
    const m = String(Math.floor(GameState.timeMin % 60)).padStart(2, '0');
    const wd = WEEKDAYS[(GameState.day - 1) % 7];
    document.getElementById('status-bar').innerHTML =
      `${h}:${m} ${wd} | DAY ${GameState.day} | YAMABUKI-CHO | <span class="yen">¥${GameState.money}</span> | ★${GameState.rep}`;
  },

  /* ---- coffee warmth meter ---- */
  updateCoffeeMeter() {
    const wrap = document.getElementById('coffee-wrap');
    if (GameState.carryingCoffee) {
      wrap.classList.remove('hidden');
      document.getElementById('coffee-bar').style.width = GameState.coffeeWarmth + '%';
    } else wrap.classList.add('hidden');
  },

  /* ---- contextual action prompt ---- */
  updatePrompt(f) {
    const el = document.getElementById('action-prompt');
    if (!f || UI.Dialogue.active || UI.Map.open) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    document.getElementById('action-prompt-text').textContent = f.label;
  },

  /* ---- interaction dispatch ---- */
  interact() {
    if (!focus) return;
    if (focus.type === 'door') {
      const d = focus.ref;
      switchScene(d.dest, d.sx, d.sz, d.sr);
      refreshTracker();
    } else if (focus.type === 'npc') {
      focus.ref.onTalk();
    } else if (focus.type === 'obj') {
      interactObject(focus.ref.id);
    }
  },

  /* ---- town map (implemented in Phase 5) ---- */
  Map: {
    open: false,
    toggleMap() {},
    setAngle() {},
  },
};

/* =====================================================================
   7. QUEST LOGIC & NPC CONVERSATIONS
   ===================================================================== */

function giveCoffeeOrder() {
  qStart('coffee');
  UI.Dialogue.start('マスター Master', [
    'Yo, kiddo! The morning roast is fresh.',
    'Fill a cup at the counter and make a delivery round — Station Master, Postmaster, Nurse, or the Mart clerk.',
    'But HURRY... cold coffee is nobody\'s coffee. The warmer it arrives, the bigger the tip!',
  ], () => {
    UI.toast('Fill a cup at the counter →', 'reward');
  });
}

function completeCoffeeDelivery(targetNpc) {
  const warmth = Math.round(GameState.coffeeWarmth);
  const tip = 150 + Math.round(warmth * 1.5);
  removeItem('coffee');
  GameState.carryingCoffee = false;
  UI.updateCoffeeMeter();
  qFinish('coffee');
  GameState.flags.coffeeDeliveries = (GameState.flags.coffeeDeliveries || 0) + 1;
  addRep(5);
  AudioSynth.chime();
  earnYen(tip);
  UI.toast(warmth > 70 ? 'Served piping hot! ★+5' : 'A bit cooled down... ★+5', 'reward');
}

function talkMaster() {
  if (hasItem('coffee')) {
    UI.Dialogue.start('マスター Master', ['Careful now! That coffee won\'t deliver itself.', 'Running cools it faster than walking. You\'re done for if it goes cold!']);
    return;
  }
  if (qActive('coffee')) {
    UI.Dialogue.start('マスター Master', ['Grab a cup from the counter, then head out!', 'Try the station, post office, clinic, or mart.']);
    return;
  }
  if (hasItem('milk') && qActive('milk')) {
    removeItem('milk'); qFinish('milk'); addRep(5); AudioSynth.chime(); earnYen(200);
    UI.Dialogue.start('マスター Master', ['Ah, milk and sugar! Perfect timing.', 'Here\'s your pocket money. You\'re a natural, you know.']);
    return;
  }
  if (hasItem('parcel') && qActive('parcel')) {
    removeItem('parcel'); qFinish('parcel'); addRep(5); AudioSynth.chime(); earnYen(250);
    UI.Dialogue.start('マスター Master', ['The bean shipment! Heavy work, that.', 'These are the best beans in all of Yamabuki-cho. Take a yen for your trouble.']);
    return;
  }
  if (hasItem('charm') && qActive('charm')) {
    removeItem('charm'); qFinish('charm'); addRep(8); AudioSynth.chime(); earnYen(300);
    UI.Dialogue.start('マスター Master', ['A charm from Yakushi Shrine? ', 'Master gets blessed AND the shop gets lucky? Deal. Take this.']);
    return;
  }
  const task = nextMasterTask();
  if (task === 'milk') {
    UI.Dialogue.start('マスター Master', [
      'We\'re out of milk and sugar. Yamabuki Mart, just across the way.',
      'Grab a carton from the drink fridge and bring it home to me.',
    ], () => qStart('milk'));
  } else if (task === 'parcel') {
    UI.Dialogue.start('マスター Master', [
      'A coffee bean shipment arrived at the Post Office.',
      'The parcel\'s by the stacked boxes inside — haul it back for me, will you?',
    ], () => qStart('parcel'));
  } else if (task === 'charm') {
    UI.Dialogue.start('マスター Master', [
      'Mrs. Tanaka swears by charms from Yakushi Shrine.',
      'Fetch one from the offering box up the hill and I\'ll send her a pot of free drip.',
    ], () => qStart('charm'));
  } else if (task === 'coffee') {
    giveCoffeeOrder();
  } else {
    UI.Dialogue.start('マスター Master', ['All errands done? Then the family nap... I mean, I\'ll rest too.', 'Come back tomorrow, and mind the 19:55 local at the station.']);
  }
}

function talkStationmaster() {
  if (hasItem('coffee') && qActive('coffee')) {
    UI.Dialogue.start('駅長 Station Master', [
      'Ah! Fresh coffee for the evening shift! Ahh... that\'s the stuff.',
    ], () => completeCoffeeDelivery('stationmaster'));
    return;
  }
  UI.Dialogue.start('駅長 Station Master', [
    'The 19:55 local is the last one tonight. After that, it\'s footsteps home.',
    'Rural life... it grows on you.',
  ]);
}

function talkPostmaster() {
  if (hasItem('coffee') && qActive('coffee')) {
    UI.Dialogue.start('局長 Postmaster', ['Coffee at the post office? You are too kind!', 'Sorting mail tastes better with a good drip.'], () => completeCoffeeDelivery('postmaster'));
    return;
  }
  if (!qActive('postcard') && !qDone('postcard') && !hasItem('postcard')) {
    UI.Dialogue.start('局長 Postmaster', [
      'A young visitor! I have a favor — a commuter on the platform',
      'forgot to send this postcard to his granddaughter. Could you pass it along?',
    ], () => { qStart('postcard'); if (addItem('postcard')) {} });
    return;
  }
  if (hasItem('postcard') && qActive('postcard')) {
    UI.Dialogue.start('局長 Postmaster', ['The commuter waits on the platform, near the benches. Mind the train!']);
    return;
  }
  if (qDone('postcard')) {
    UI.Dialogue.start('局長 Postmaster', ['She wrote back! "Grandma got it!" Ha. That\'s why we do this job.']);
    return;
  }
  UI.Dialogue.start('局長 Postmaster', ['Parcels, letters, and small town secrets. All sorted.']);
}

function talkNurse() {
  if (hasItem('coffee') && qActive('coffee')) {
    UI.Dialogue.start('看護師 Nurse', ['Just the caffeine I need before clinic hours!', 'Tell your grandpa the espresso machine he donated was wonderful.'], () => completeCoffeeDelivery('nurse'));
    return;
  }
  UI.Dialogue.start('看護師 Nurse', ['Keep well, little one. Wash your hands before snack time!', 'Coffee for the grown-ups? Try Kissa Sun — the Master\'s drip is famous five towns over.']);
}

function talkClerk() {
  if (hasItem('coffee') && qActive('coffee')) {
    UI.Dialogue.start('店員 Clerk', ['Whoa, real kissaten coffee on night shift...', 'The cooler restock can wait five minutes. Thanks!'], () => completeCoffeeDelivery('clerk'));
    return;
  }
  UI.Dialogue.start('店員 Clerk', ['Welcome to Yamabuki Mart! Milk in the fridge, snacks in the aisle.', '...The microwave noodles are good too, if you\'re brave.']);
}

function talkAttendant() {
  if (hasItem('ticket')) {
    removeItem('ticket');
    AudioSynth.chime();
    UI.Dialogue.start('駅員 Attendant', ['Ticket validated. All ABOARD the 19:55 local!', 'Choo choo — see you at the next stop of life.']);
    return;
  }
  UI.Dialogue.start('駅員 Attendant', ['One-car trains run all day and all night.', 'Tickets at the window — or just daydream on the bench. Free of charge.']);
}

function talkGrandma() {
  if (hasItem('hanky') && qActive('hanky')) {
    UI.Dialogue.start('おばあさん Grandma', ['My handkerchief! Where did I drop it...', 'Oh! It\'s right here. Thank you, dear. Take this for your kindness.'], () => {
      removeItem('hanky'); qFinish('hanky'); addRep(6); AudioSynth.chime(); earnYen(300);
    });
    return;
  }
  if (qActive('hanky')) {
    UI.Dialogue.start('おばあさん Grandma', ['I was sitting by the Sayogawa Bridge this morning...', 'It must have slipped off near the railing. Could you look, dear?']);
    return;
  }
  if (qDone('hanky')) {
    UI.Dialogue.start('おばあさん Grandma', ['The river breeze is nice today, isn\'t it?', 'Come sit with me sometime. I\'ll tell you stories about old Yamabuki-cho.']);
    return;
  }
  UI.Dialogue.start('おばあさん Grandma', [
    'Oh my... you can\'t see me from here? I\'m right by the sento bench.',
    'Oh dear. My handkerchief... I think I dropped it near the Sayogawa Bridge.',
    'It\'s the one my late husband gave me. Would you find it, dear?',
  ], () => {
    qStart('hanky');
    spawnHandkerchiefSpot();
    UI.toast('Search near the bridge!', 'reward');
  });
}

function talkCommuter() {
  if (hasItem('postcard') && qActive('postcard')) {
    UI.Dialogue.start('通勤客 Commuter', ['A postcard?! For my granddaughter?!', 'I completely forgot to mail it. You\'re a lifesaver!'], () => {
      removeItem('postcard'); qFinish('postcard'); addRep(4); AudioSynth.chime(); earnYen(250);
    });
    return;
  }
  UI.Dialogue.start('通勤客 Commuter', ['Two trains a day out to the city. Long rides, quiet cars.', 'The best seat is by the window, opposite the sunset.']);
}

/* ---- interactive object handlers ---- */
function interactObject(id) {
  switch (id) {
    case 'vending': {
      if (GameState.money < 120) { UI.Dialogue.start('', ['The vending machine hums cheerfully. You need ¥120...']); break; }
      GameState.money -= 120;
      Player.energy = Math.min(100, Player.energy + 35);
      AudioSynth.pickup();
      UI.toast('-¥120 | Cold corn soup! Energy +35', 'reward');
      UI.updateStatus();
      GameState.flags.vendingDrinks = (GameState.flags.vendingDrinks || 0) + 1;
      break;
    }
    case 'coffeeCounter': {
      if (qActive('coffee') && !hasItem('coffee')) {
        if (addItem('coffee')) {
          GameState.carryingCoffee = true;
          GameState.coffeeWarmth = 100;
          AudioSynth.coffeePour();
          UI.updateCoffeeMeter();
          UI.toast('Deliver it while it\'s HOT!', 'reward');
        }
      } else {
        UI.Dialogue.start('', ['Two siphon coffee makers hiss and bubble softly.', 'The whole cafe smells like a warm hug.']);
      }
      break;
    }
    case 'milk': {
      if (qActive('milk') && !hasItem('milk')) {
        if (addItem('milk')) UI.toast('Milk & sugar for the cafe!', 'reward');
      } else {
        UI.Dialogue.start('', ['The drink fridge glows with cold bottles.', qActive('milk') ? '' : 'Master didn\'t ask for milk today...']);
      }
      break;
    }
    case 'parcel': {
      if (qActive('parcel') && !hasItem('parcel')) {
        if (addItem('parcel')) UI.toast('Heavy... but it smells like roasted beans.', 'reward');
      } else {
        UI.Dialogue.start('', ['Stacks of parcels for the whole town.', 'Someone\'s rice, someone\'s New Year cards...']);
      }
      break;
    }
    case 'offerings': {
      if (qActive('charm') && !hasItem('charm')) {
        if (addItem('charm')) UI.toast('A lucky charm from Yakushi Shrine!', 'reward');
      } else {
        UI.Dialogue.start('', ['Coins clink softly in the offering box.', 'You wish for lemon ice cream and a sunny tomorrow.']);
      }
      break;
    }
    case 'handkerchief': {
      if (qActive('hanky')) {
        removeHankySpot();
        addItem('hanky');
        UI.Dialogue.start('', ['There it is — caught on a reed by the railing.', 'It smells faintly of river water and lavender.']);
      }
      break;
    }
    case 'sleep': {
      sleepAndAdvanceDay();
      break;
    }
    case 'sentoRest': {
      Player.energy = 100;
      AudioSynth.chime();
      UI.toast('Steam soaks your bones. Energy restored!');
      GameState.timeMin += 45;
      UI.updateStatus();
      break;
    }
    case 'tickets': {
      if (GameState.money < 150) { UI.toast('Need ¥150 for a ticket', ''); break; }
      GameState.money -= 150;
      UI.updateStatus();
      if (addItem('ticket')) UI.toast('One-way to Nowhere-in-Particular', 'reward');
      break;
    }
  }
}

function sleepAndAdvanceDay() {
  GameState.day++;
  GameState.timeMin = 7 * 60;
  Player.energy = 100;
  // repeatable coffee delivery resets overnight
  if (qDone('coffee')) delete QState.coffee;
  AudioSynth.chime();
  UI.toast('Day ' + GameState.day + ' begins over Kissa Sun...', 'reward');
  UI.updateStatus();
  refreshTracker();
}

/* ---- handkerchief quest spot ---- */
let hankySpot = null;
function spawnHandkerchiefSpot() {
  hankySpot = { x: -32.5, z: 3.2, r: 2.0, label: 'PICK UP HANDKERCHIEF', id: 'handkerchief' };
  const townObjs = World.scenes.town.scene.userData.interactiveObjects;
  townObjs.push(hankySpot);
  // little visual: white cloth on the reeds
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.3), flatMat('#f0f0e8'));
  cloth.position.set(hankySpot.x, 0.15, hankySpot.z);
  cloth.name = 'hankyVisual';
  World.scenes.town.scene.add(cloth);
}
function removeHankySpot() {
  const objs = World.scenes.town.scene.userData.interactiveObjects;
  const i = objs.indexOf(hankySpot);
  if (i >= 0) objs.splice(i, 1);
  const cloth = World.scenes.town.scene.getObjectByName('hankyVisual');
  if (cloth) World.scenes.town.scene.remove(cloth);
  hankySpot = null;
}

/* ---- wire NPC talk handlers ---- */
NPCs.master.onTalk = talkMaster;
NPCs.stationmaster.onTalk = talkStationmaster;
NPCs.postmaster.onTalk = talkPostmaster;
NPCs.nurse.onTalk = talkNurse;
NPCs.clerk.onTalk = talkClerk;
NPCs.attendant.onTalk = talkAttendant;
NPCs.grandma.onTalk = talkGrandma;
NPCs.commuter.onTalk = talkCommuter;

/* ---- shrine offering box interactive (town) ---- */
World.scenes.town.scene.userData.interactiveObjects.push(
  { x: 15, z: -63.2, r: 1.8, label: 'OFFERINGS / CHARM', id: 'offerings' }
);

/* =====================================================================
   8b. GAME LOOP TICK — time, coffee warmth, HUD refresh
   ===================================================================== */
const GameLoop = {
  acc: 0,
  tick(dt, playing) {
    // clock advances while playing (faster outdoors on foot)
    if (playing) {
      const outdoor = World.scenes[currentSceneName].outdoor;
      const rate = outdoor ? (Player.speed > 0 ? 0.9 : 0.45) : 0.5; // game-min per sec
      GameState.timeMin += dt * rate * (Player.running ? 1.3 : 1);
      // coffee cools: walking 1.1/s, running 3.2/s
      if (GameState.carryingCoffee) {
        const cool = Player.running ? 3.2 : (Player.speed > 0 ? 1.1 : 0.25);
        GameState.coffeeWarmth = Math.max(0, GameState.coffeeWarmth - dt * cool);
        if (GameState.coffeeWarmth <= 0 && !GameState.flags.coffeeGone) {
          GameState.flags.coffeeGone = true;
          removeItem('coffee');
          GameState.carryingCoffee = false;
          UI.updateCoffeeMeter();
          UI.toast('The coffee went cold... Master will understand. (Mostly.)', '');
          UI.Dialogue.start('', ['The last drop is lukewarm.', 'Well... you can\'t Un-Deliver coffee. Back to Master empty-handed!'], () => {
            delete QState.coffee;
            refreshTracker();
            GameState.flags.coffeeGone = false;
          });
        }
      }
    }
    // HUD refresh ~4x/sec
    this.acc += dt;
    if (this.acc > 0.25) {
      this.acc = 0;
      UI.updateStatus();
      UI.updateCoffeeMeter();
    }
  },
};

document.getElementById('dialogue-box').addEventListener('click', () => {
  if (UI.Dialogue.active) UI.Dialogue.advance();
});

UI.renderInv();
UI.updateStatus();
/* =====================================================================
   9. HUD — DYNAMIC MINIMAP + MULTI-ANGLE TOWN MAP + QUEST LOG
   ===================================================================== */

const MAP_PRESETS = [
  { name: '▲ North High View',       pos: [0, 75, -55],   look: [0, 0, -10] },
  { name: '◢ South-West Overview',   pos: [-75, 42, 75],  look: [0, 0, -12] },
  { name: '〰 Sayogawa River View',  pos: [-85, 16, 15],  look: [-30, 0, -15] },
  { name: '☕ Kissa Sun Close-Up',    pos: [-12, 7, 8],    look: [-12, 3, -12] },
];

// objective markers for the current quest state
function questMarkers() {
  const marks = [];
  for (const id in QState) {
    if (QState[id].status !== 'active') continue;
    if (id === 'coffee') {
      marks.push({ x: -60, z: -38 }, { x: 14, z: -12 }, { x: 8.5, z: 9.5 }, { x: 22, z: 10 });
    } else if (id === 'milk') marks.push({ x: 22, z: 10 });
    else if (id === 'parcel') marks.push({ x: 14, z: -12 });
    else if (id === 'charm') marks.push({ x: 15, z: -62 });
    else if (id === 'hanky') marks.push(hankySpot ? { x: hankySpot.x, z: hankySpot.z } : { x: -19, z: 9 });
    else if (id === 'postcard') marks.push({ x: -69, z: -37.5 });
  }
  if (marks.length === 0) marks.push({ x: -12, z: -8 }); // home sweet home
  return marks;
}

UI.Map = {
  open: false,
  angle: 0,
  mmCanvas: document.getElementById('minimap'),
  mm: document.getElementById('minimap').getContext('2d'),
  modal: document.getElementById('town-map-modal'),
  curPos: new THREE.Vector3(0, 75, -55),
  curLook: new THREE.Vector3(0, 0, -10),

  toggleMap() {
    this.open = !this.open;
    if (this.open) {
      this.modal.classList.remove('hidden');
      this.setAngle(this.angle);
      this.renderQuestLog();
      AudioSynth.doorOpen();
    } else {
      this.modal.classList.add('hidden');
      AudioSynth.doorOpen();
    }
  },

  setAngle(i) {
    this.angle = i;
    const p = MAP_PRESETS[i];
    this.curPos.set(p.pos[0], p.pos[1], p.pos[2]);
    this.curLook.set(p.look[0], p.look[1], p.look[2]);
    camera.position.copy(this.curPos);
    camera.lookAt(this.curLook);
    document.querySelectorAll('.map-angle-btn').forEach((b, j) => {
      if (j < MAP_PRESETS.length) b.classList.toggle('active', j === i);
    });
  },

  render(dt) {
    // smooth drift between presets
    const p = MAP_PRESETS[this.angle];
    this.curPos.lerp(new THREE.Vector3(...p.pos), 1 - Math.pow(0.005, dt));
    this.curLook.lerp(new THREE.Vector3(...p.look), 1 - Math.pow(0.005, dt));
    camera.position.copy(this.curPos);
    camera.lookAt(this.curLook);
  },

  renderQuestLog() {
    const log = document.getElementById('quest-log');
    log.innerHTML = '';
    let any = false;
    for (const id in QuestDB) {
      const st = QState[id];
      if (!st) continue;
      any = true;
      const div = document.createElement('div');
      div.className = 'q' + (st.status === 'done' ? ' done' : '');
      div.innerHTML = `<b>${st.status === 'done' ? '✓' : '▶'} ${QuestDB[id].title}</b><br>${QuestDB[id].desc}`;
      log.appendChild(div);
    }
    if (!any) log.innerHTML = '<div class="q">No active quests. Visit Master at Kissa Sun ☕</div>';
  },

  drawMinimap() {
    const g = this.mm, S = 150, C = S / 2;
    g.clearRect(0, 0, S, S);
    // circular clip
    g.save();
    g.beginPath(); g.arc(C, C, C - 1, 0, Math.PI * 2); g.clip();

    const outdoor = World.scenes[currentSceneName].outdoor;
    const p = Player.mesh.position;

    if (outdoor) {
      const scale = 1.15; // px per meter
      g.fillStyle = '#2a3d22';
      g.fillRect(0, 0, S, S);
      g.save();
      g.translate(C, C);
      // draw map rects relative to player
      for (const r of World.mapRects) {
        g.fillStyle = r.c;
        g.fillRect((r.x - p.x) * scale - (r.w * scale) / 2, (r.z - p.z) * scale - (r.d * scale) / 2,
          r.w * scale, r.d * scale);
      }
      // doors
      for (const d of (World.doors.town || [])) {
        g.fillStyle = '#ffd54a';
        g.fillRect((d.x - p.x) * scale - 1.5, (d.z - p.z) * scale - 1.5, 3, 3);
      }
      // quest markers with "!"
      for (const m of questMarkers()) {
        let mx = (m.x - p.x) * scale, mz = (m.z - p.z) * scale;
        const dist = Math.hypot(mx, mz);
        const maxR = C - 12;
        if (dist > maxR) { mx = (mx / dist) * maxR; mz = (mz / dist) * maxR; }
        g.fillStyle = '#ffd54a';
        g.beginPath(); g.arc(mx, mz, 5.5, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#201408';
        g.font = 'bold 9px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('!', mx, mz + 0.5);
      }
      g.restore();
      // player heading arrow (center)
      g.save();
      g.translate(C, C);
      g.rotate(-Player.facing + Math.PI);
      g.fillStyle = '#ffffff';
      g.strokeStyle = '#000';
      g.beginPath();
      g.moveTo(0, -6); g.lineTo(4.5, 5); g.lineTo(0, 2.5); g.lineTo(-4.5, 5);
      g.closePath(); g.fill(); g.stroke();
      g.restore();
      // north indicator
      g.fillStyle = '#ffd54a';
      g.font = 'bold 10px monospace'; g.textAlign = 'center';
      g.fillText('N', C, 12);
    } else {
      // interior: simple room outline
      g.fillStyle = '#241c12';
      g.fillRect(0, 0, S, S);
      const scale = 7;
      g.save();
      g.translate(C, C);
      const rw = 15 * scale, rd = 11 * scale;
      g.fillStyle = '#4a3a26';
      g.fillRect(-rw / 2, -rd / 2, rw, rd);
      g.strokeStyle = '#8a6f4a'; g.lineWidth = 2;
      g.strokeRect(-rw / 2, -rd / 2, rw, rd);
      // door gap on south wall
      g.strokeStyle = '#ffd54a';
      g.beginPath(); g.moveTo(-8, rd / 2); g.lineTo(8, rd / 2); g.stroke();
      // quest target dots
      for (const m of questMarkers()) {
        // interior has no world coords — skip unless it's a return-home hint
      }
      // player
      g.fillStyle = '#fff';
      g.beginPath(); g.arc(p.x * scale, p.z * scale, 3.5, 0, Math.PI * 2); g.fill();
      g.restore();
      g.fillStyle = '#cfe0ff';
      g.font = 'bold 9px monospace'; g.textAlign = 'center';
      g.fillText(currentSceneName.toUpperCase().replace(/\d+F?/, ''), C, 12);
    }
    g.restore();
  },
};

/* ---- build map angle buttons + unstuck ---- */
{
  const anglesEl = document.getElementById('map-angles');
  MAP_PRESETS.forEach((p, i) => {
    const b = document.createElement('button');
    b.className = 'map-angle-btn';
    b.textContent = `${i + 1}. ${p.name}`;
    b.addEventListener('click', () => UI.Map.setAngle(i));
    anglesEl.appendChild(b);
  });
  document.getElementById('btn-unstuck').addEventListener('click', () => {
    UI.Map.toggleMap();
    switchScene('cafe1f', 0, 3.6, Math.PI);
    UI.toast('Returned to Kissa Sun. No harm, no foul!', 'reward');
  });
}

export { World, Player, NPCs, MAP_PRESETS };
