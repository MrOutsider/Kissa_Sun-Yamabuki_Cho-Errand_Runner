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
  const roadH = groundPlane(scene, 130, 8, roadMat, 8, 0, 0.02);
  const roadV = groundPlane(scene, 8, 130, M('asphalt', 1, 14), 0, -20, 0.02);
  // center lines
  const clMat = M('roadline', 20, 1);
  const clH = groundPlane(scene, 130, 0.5, clMat, 8, 0, 0.03);
  const clVTex = M('roadline', 1, 20); clVTex.map.center.set(0.5, 0.5); clVTex.map.rotation = Math.PI / 2;
  groundPlane(scene, 0.5, 130, clVTex, 0, -20, 0.03);
  // crosswalks at intersection
  groundPlane(scene, 3, 8, M('crosswalk', 1, 1), 6.5, 0, 0.035);
  groundPlane(scene, 3, 8, M('crosswalk', 1, 1), -6.5, 0, 0.035);
  groundPlane(scene, 8, 3, M('crosswalk', 1, 1), 0, 6.5, 0.035);
  groundPlane(scene, 8, 3, M('crosswalk', 1, 1), 0, -6.5, 0.035);

  mapRect(8, 0, 130, 8, '#555', 'Cafe St');
  mapRect(0, -20, 8, 130, '#555', 'Station Rd');

  // --- Sayogawa River (x = -35, N-S) with bridge at z=0 ---
  groundPlane(scene, 12, 200, flatMat('#6a7a5a'), -35, 0, -0.35); // riverbed
  const waterMat = M('water', 2, 30);
  const water = groundPlane(scene, 10, 200, waterMat, -35, 0, -0.15);
  World.animated.push({ update(dt) { waterMat.map.offset.y += dt * 0.12; } });
  // stone banks
  B(scene, 0.8, 0.7, 200, M('brick', 4, 20), -41.4, -0.1, 0);
  B(scene, 0.8, 0.7, 200, M('brick', 4, 20), -28.6, -0.1, 0);
  // bridge deck + railings (road continues across)
  B(scene, 16, 0.25, 9, M('asphalt', 3, 2), -35, 0.05, 0);
  B(scene, 16, 0.9, 0.25, flatMat('#b0b4b8'), -35, 0.7, 4.6);
  B(scene, 16, 0.9, 0.25, flatMat('#b0b4b8'), -35, 0.7, -4.6);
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
    // green awning with COFFEE
    const awn = B(scene, 6.5, 0.12, 1.6, M('awning', 3, 1), x, 2.9, z + d / 2 + 0.8);
    awn.rotation.x = 0.28;
    const signM = new THREE.MeshBasicMaterial({ map: TextureFactory.sign('COFFEE', '#2a5a3a', '#ffe9b0', 128, 36, 22) });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.85, 0.12), signM);
    sign.position.set(x, 3.55, z + d / 2 + 0.12); scene.add(sign);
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
    B(scene, 1.8, 1.6, 0.1, M('shoji', 1, 1), x, 4.6, z + d / 2 + 0.06); // glass doors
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
    // blue noren entrance (-Z side)
    B(scene, 2.4, 2.4, 0.12, M('shoji', 1, 1), x, 1.2, z - d / 2 - 0.07);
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

    const cx = 6;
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

  // --- Yamabuki Station (-65, -35), west of river ---
  {
    const x = -65, z = -35;
    // tracks along X
    groundPlane(scene, 60, 4, flatMat('#7a6a5a'), x, z - 8, 0.02);
    for (let i = -28; i <= 28; i += 2) B(scene, 0.4, 0.1, 2.6, M('wood', 1, 1), x + i, 0.07, z - 8);
    B(scene, 60, 0.12, 0.15, flatMat('#8a8a92'), x, 0.18, z - 8.8);
    B(scene, 60, 0.12, 0.15, flatMat('#8a8a92'), x, 0.18, z - 7.2);
    // platform
    B(scene, 24, 0.5, 6, M('tile', 8, 2), x, 0.25, z - 3, { solid: false });
    // station house
    B(scene, 8, 3, 5, M('plaster', 2, 1), x - 6, 1.5, z + 1, { solid: true });
    prismRoof(scene, 8.6, 5.6, 1.6, M('rooftile', 2, 2), x - 6, 3, z + 1);
    const stSign = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.7, 0.12),
      new THREE.MeshBasicMaterial({ map: TextureFactory.sign('YAMABUKI STATION', '#20408a', '#ffffff', 160, 28, 13) }));
    stSign.position.set(x - 6, 2.6, z - 1.55); scene.add(stSign);
    // covered platform roof + benches + bike rack
    B(scene, 14, 0.15, 4, M('corrugated', 3, 1), x + 3, 2.6, z - 3);
    [[-3.2], [0.5]].forEach(([ox]) => B(scene, 2.4, 0.12, 0.5, M('wood', 2, 1), x + ox, 0.95, z - 3.8));
    B(scene, 0.15, 0.8, 0.5, M('wood', 1, 1), x + 7, 0.65, z - 3.8);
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
      bike.position.set(x + 9 + i * 0.9, 0, z + 2);
      bike.rotation.y = 0.2;
      scene.add(bike);
    }
    // one-car diesel train on tracks
    const trainG = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(12, 2.6, 2.4), flatMat('#b03828'));
    body.position.y = 1.7;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(12.05, 0.5, 2.45), flatMat('#e8dcc0'));
    stripe.position.y = 1.5;
    const roofT = new THREE.Mesh(new THREE.BoxGeometry(12, 0.3, 2.2), flatMat('#5a5a60'));
    roofT.position.y = 3.1;
    trainG.add(body, stripe, roofT);
    for (let i = -2; i <= 2; i++) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.8, 2.5), flatMat('#1a2a3a'));
      win.position.set(i * 2.2, 2.2, 0); trainG.add(win);
    }
    trainG.position.set(x + 8, 0.3, z - 8);
    scene.add(trainG);
    mapRect(x, z, 20, 12, '#7080a0', 'Station');
    addTownDoor(scene, x - 6, z - 1.0, 'ENTER STATION ROOM', 'station', 0, 4.2, 0);
  }

  // --- Yakushi Shrine (15, -65) up the north path ---
  {
    const x = 15;
    // path from crossroads north
    groundPlane(scene, 4, 50, M('tile', 2, 12), x, -40, 0.025);
    // stone plaza
    groundPlane(scene, 16, 14, M('tile', 6, 5), x, -66, 0.03);
    // Torii gate
    const toriiM = flatMat('#c03020');
    const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 4.2, 8), toriiM);
    p1.position.set(x - 1.8, 2.1, -56); scene.add(p1);
    const p2 = p1.clone(); p2.position.x = x + 1.8; scene.add(p2);
    const beam1 = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.35, 0.4), toriiM);
    beam1.position.set(x, 4.35, -56); scene.add(beam1);
    const beam2 = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.28, 0.3), toriiM);
    beam2.position.set(x, 3.5, -56); scene.add(beam2);
    solid(scene, 0.7, 0.7, x - 1.8, -56); solid(scene, 0.7, 0.7, x + 1.8, -56);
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
    // honden (worship hall)
    B(scene, 6, 3.2, 5, M('wood', 2, 1), x, 1.6, -68, { solid: true });
    prismRoof(scene, 7, 6, 2.2, M('rooftile', 2, 2), x, 3.2, -68);
    B(scene, 1.6, 2.0, 0.1, M('wood', 1, 1), x, 1.0, -65.45);
    // offering box
    B(scene, 1.4, 0.9, 0.8, M('wood', 1, 1), x, 0.45, -64, { solid: true });
    const charmSign = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 0.1),
      new THREE.MeshBasicMaterial({ map: TextureFactory.sign('薬師神社', '#5a2a1a', '#ffe9b0', 96, 28, 16) }));
    charmSign.position.set(x, 2.6, -65.4); scene.add(charmSign);
    mapRect(x, -66, 16, 16, '#c08060', 'Shrine');
    mapRect(x, -40, 4, 50, '#a09080', 'Shrine Path');
  }

  // --- Rice paddies NW beyond station & fields east ---
  groundPlane(scene, 50, 40, M('ricePaddy', 8, 6), -70, -70, 0.015);
  groundPlane(scene, 40, 30, M('ricePaddy', 6, 5), 45, -45, 0.015);
  mapRect(-70, -70, 50, 40, '#8ab060', 'Paddies');
  mapRect(45, -45, 40, 30, '#8ab060', 'Fields');

  // --- Filler houses for atmosphere ---
  const houseSpots = [
    [28, -16, '#e8dcc0'], [38, -14, '#d8c8a8'], [-20, -22, '#e0d0b0'], [-26, 30, '#e8dcc0'],
    [14, 30, '#dcccb0'], [34, 30, '#e0d4b8'], [-48, 20, '#d8c8a8'], [-52, -14, '#e8dcc0'],
    [55, 0, '#e0d0b0'], [8, 32, '#e8dcc0'], [-8, 34, '#dcccb0'], [50, 32, '#d8c8a8'],
  ];
  houseSpots.forEach(([hx, hz, col], i) => {
    const w = 5 + (i % 3), d = 4 + (i % 2);
    B(scene, w, 2.6, d, M('plaster', 1.5, 1), hx, 1.3, hz, { solid: true });
    prismRoof(scene, w + 0.6, d + 0.6, 1.6, i % 2 ? M('corrugated', 2, 1) : M('rooftile', 2, 1), hx, 2.6, hz);
    mapRect(hx, hz, w, d, '#a89878');
  });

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
  buildMart();
  buildPostOffice();
  buildSento();
  buildStationRoom();
}

function registerInterior(name, scene, spawnZ = 3.6) {
  World.scenes[name] = { scene, spawn: { x: 0, z: spawnZ, ry: Math.PI }, outdoor: false };
  World.doors[name] = [{ x: 0, z: 4.6, r: 1.5, label: 'LEAVE', dest: 'town', sx: 0, sz: 0, sr: 0 }];
}

function buildCafe1F() {
  const s = newScene('#3a2a1a', 0.03);
  roomShell(s, 14, 10, 'wood', 'plaster');
  // counter with siphon coffee makers
  B(s, 6, 1.0, 1.2, M('wood', 3, 1), 0, 0.5, -2.4, { solid: true });
  const counterTop = B(s, 6.3, 0.1, 1.5, M('wood', 3, 1), 0, 1.05, -2.4);
  [-1.2, 0.6].forEach((sx) => {
    const glass1 = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), flatMat('#cfe0e8'));
    glass1.position.set(sx, 1.55, -2.5); s.add(glass1);
    const glass2 = glass1.clone(); glass2.position.y = 1.95; s.add(glass2);
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 5), flatMat('#8a6a30'));
    stand.position.set(sx, 1.32, -2.5); s.add(stand);
  });
  s.userData.coffeeCounter = { x: 0, z: -1.2 };
  // menu board on north wall
  const menu = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.6, 0.1),
    new THREE.MeshBasicMaterial({ map: TextureFactory.chalkboard() }));
  menu.position.set(0, 2.0, -4.85); s.add(menu);
  // green vinyl booths along west wall
  for (let i = 0; i < 3; i++) {
    B(s, 1.4, 0.5, 1.4, flatMat('#2a6a3a'), -5.6, 0.25, -3 + i * 3);
    B(s, 0.3, 1.4, 1.4, flatMat('#2a6a3a'), -6.5, 0.7, -3 + i * 3);
  }
  B(s, 1.0, 0.75, 1.0, M('wood', 1, 1), -4.0, 0.38, -3, { solid: true });
  // stairs to 2F (NE corner)
  for (let i = 0; i < 6; i++) B(s, 1.4, 0.25, 0.5, M('wood', 1, 1), 5.8, 0.13 + i * 0.25, -1.5 - i * 0.5);
  if (!World.doors.cafe1f) World.doors.cafe1f = [];
  World.doors.cafe1f.push({ x: 5.8, z: -0.5, r: 1.5, label: 'GO UP TO 2F', dest: 'apartment2f', sx: 0, sz: 2.5, sr: 0 });
  registerInterior('cafe1f', s);
}

function buildApartment2F() {
  const s = newScene('#3a3226', 0.03);
  roomShell(s, 12, 9, 'tatami', 'plaster');
  // chabudai low table + tea set
  B(s, 1.8, 0.35, 1.2, M('wood', 1, 1), 0, 0.18, 0, { solid: true });
  const pot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 7, 5), flatMat('#7a4a2a'));
  pot.position.set(0, 0.45, 0); s.add(pot);
  // folded futon corner
  B(s, 1.2, 0.25, 2.0, flatMat('#e8e0d0'), -4.2, 0.13, -2.6);
  const futon = B(s, 1.9, 0.12, 2.0, flatMat('#c85050'), -4.2, 0.32, -2.6);
  s.userData.sleepSpot = { x: -4.2, z: -2.6 };
  // CRT TV
  B(s, 1.6, 0.5, 0.8, M('wood', 1, 1), 4.2, 0.25, -2.5, { solid: true });
  B(s, 1.1, 0.85, 0.9, flatMat('#4a4a50'), 4.2, 0.95, -2.5);
  B(s, 0.9, 0.65, 0.05, flatMat('#203040'), 4.2, 0.98, -2.03);
  // balcony door on north wall (overlooking crossroads)
  const balcony = B(s, 2.0, 2.0, 0.1, M('shoji', 1, 1), 0, 1.1, -4.4);
  const bsign = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.4, 0.08),
    new THREE.MeshBasicMaterial({ map: TextureFactory.sign('BALECONY', '#5a3a1a', '#ffe9b0', 96, 20, 12) }));
  bsign.position.set(0, 2.35, -4.4); s.add(bsign);
  if (!World.doors.apartment2f) World.doors.apartment2f = [];
  World.doors.apartment2f.push({ x: 0, z: -3.6, r: 1.4, label: 'BALCONY / TOWN', dest: 'town', sx: -13.6, sz: -5.6, sr: Math.PI });
  // stairs down
  for (let i = 0; i < 6; i++) B(s, 1.2, 0.25, 0.5, M('wood', 1, 1), 5, 0.13 + i * 0.25, 1.0 + i * 0.5);
  World.doors.apartment2f.push({ x: 5, z: 0.2, r: 1.4, label: 'GO DOWN TO CAFE', dest: 'cafe1f', sx: 5.4, sz: 0.5, sr: 0 });
  registerInterior('apartment2f', s, 3.2);
}

function buildMart() {
  const s = newScene('#2a2a30', 0.03);
  roomShell(s, 16, 12, 'tile', 'plaster');
  // snack shelves
  const shelfCols = ['#e05050', '#e0a020', '#40a060', '#4080d0', '#9050c0'];
  for (let row = 0; row < 2; row++) {
    const zRow = -3 + row * 3;
    B(s, 8, 1.8, 0.8, M('wood', 3, 1), -2, 0.9, zRow, { solid: true });
    for (let i = 0; i < 10; i++) {
      B(s, 0.5, 0.4, 0.3, flatMat(shelfCols[(i + row) % 5]), -5.5 + i * 0.75, 2.0, zRow);
    }
  }
  // refrigerated drink wall (east)
  B(s, 0.8, 2.4, 6, flatMat('#e8f0f4'), 7.2, 1.2, -2, { solid: true });
  const drinkCols = ['#e04040', '#4080e0', '#40c060', '#e0c020'];
  for (let i = 0; i < 8; i++) {
    B(s, 0.1, 1.2, 0.5, flatMat(drinkCols[i % 4]), 6.75, 1.3, -4.2 + i * 0.65);
  }
  const glow = new THREE.PointLight('#cfe8ff', 0.8, 8);
  glow.position.set(6, 2, -2); s.add(glow);
  // hot food display + cashier counter
  B(s, 3, 0.9, 0.9, M('wood', 2, 1), 3, 0.45, 4.2, { solid: true });
  B(s, 2.8, 0.5, 0.8, flatMat('#d8c8a0'), 3, 1.15, 4.2);
  s.userData.martCounter = { x: 3, z: 3.2 };
  s.userData.milkSpot = { x: 6.0, z: -2 };
  registerInterior('mart', s);
}

function buildPostOffice() {
  const s = newScene('#2e2a22', 0.03);
  roomShell(s, 12, 10, 'tile', 'plaster');
  // partitioned glass counter
  B(s, 7, 1.0, 0.9, M('wood', 3, 1), 0, 0.5, -2.0, { solid: true });
  B(s, 7, 1.2, 0.06, flatMat('#c8dce8'), 0, 1.7, -2.0);
  s.userData.postCounter = { x: 0, z: -0.8 };
  // parcel scale
  const scale = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 0.5, 8), flatMat('#707880'));
  scale.position.set(-4, 0.25, -3.5); s.add(scale);
  solid(s, 0.9, 0.9, -4, -3.5);
  // stacked parcels
  [[3.5, -3.5, 0.9], [4.4, -3.6, 0.7], [3.9, -3.5, 1.5], [2.6, -3.4, 0.6]].forEach(([px, pz, py], i) => {
    const sz = [0.8, 0.6, 0.55, 0.5][i];
    B(s, sz, sz, sz, flatMat('#b8905a'), px, py + sz / 2 - (py > 1 ? 0.5 : 0), pz, i < 3 ? { solid: true } : {});
  });
  s.userData.parcelSpot = { x: 3.5, z: -2.4 };
  registerInterior('postoffice', s);
}

function buildSento() {
  const s = newScene('#20303a', 0.03);
  roomShell(s, 14, 11, 'tile', 'tile');
  // Mt Fuji mural on north wall
  const mural = new THREE.Mesh(new THREE.BoxGeometry(6, 3, 0.1),
    new THREE.MeshBasicMaterial({ map: TextureFactory.fujiMural() }));
  mural.position.set(0, 1.7, -5.4); s.add(mural);
  // hot bath pool (west half)
  B(s, 5.5, 0.5, 8, M('tile', 3, 4), -4, 0.25, -1, { solid: false });
  const bath = groundPlane(s, 5, 7.5, M('water', 2, 3), -4, -1, 0.52);
  World.animated.push({ update(dt) { bath.material.map.offset.y += dt * 0.05; } });
  B(s, 5.5, 0.5, 0.4, M('tile', 3, 1), -4, 0.5, -5.2);
  B(s, 5.5, 0.5, 0.4, M('tile', 3, 1), -4, 0.5, 3.2);
  B(s, 0.4, 0.5, 8, M('tile', 1, 4), -6.9, 0.5, -1);
  solid(s, 5.9, 8.4, -4, -1);
  makeSteam(s, -4, 0.8, -1, 16, 0.8);
  // washing stations (east wall): stools + basins
  for (let i = 0; i < 4; i++) {
    const z = -3.5 + i * 2;
    const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.3, 8), flatMat('#e0e0d8'));
    stool.position.set(5.6, 0.15, z); s.add(stool);
    B(s, 0.8, 0.4, 1.2, M('tile', 1, 1), 6.4, 0.5, z, { solid: true });
    B(s, 0.5, 0.15, 0.5, flatMat('#a0c0d0'), 6.4, 0.75, z);
  }
  s.userData.sentoSpot = { x: 3.5, z: 2 };
  registerInterior('sento', s);
}

function buildStationRoom() {
  const s = newScene('#2c2820', 0.03);
  roomShell(s, 12, 9, 'wood', 'plaster');
  // benches
  B(s, 3, 0.45, 0.6, M('wood', 2, 1), -3.5, 0.23, 2.5);
  B(s, 3, 0.45, 0.6, M('wood', 2, 1), 3.5, 0.23, 2.5);
  // timetable board
  const tt = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 0.08),
    new THREE.MeshBasicMaterial({ map: TextureFactory.timetable() }));
  tt.position.set(-3, 1.9, -4.4); s.add(tt);
  // vending machine
  const ven = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.8, 0.7),
    [flatMat('#2050a0'), flatMat('#2050a0'), flatMat('#2050a0'), flatMat('#2050a0'),
     new THREE.MeshBasicMaterial({ map: TextureFactory.vending() }), flatMat('#183a78')]);
  ven.position.set(4.8, 0.9, -3.8); s.add(ven);
  solid(s, 0.9, 0.7, 4.8, -3.8);
  // ticket window
  B(s, 2.5, 1.0, 0.8, M('wood', 2, 1), 0, 0.5, -3.6, { solid: true });
  B(s, 2.5, 1.0, 0.06, flatMat('#c8dce8'), 0, 1.6, -3.6);
  s.userData.ticketWindow = { x: 0, z: -2.6 };
  registerInterior('station', s);
}

/* ---- Build the whole world ---- */
buildTown();
buildInteriors();