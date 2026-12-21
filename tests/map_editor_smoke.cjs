/* Smoke test for editors/map_editor.html (v2): boot, tools, JSON round-trip,
   map resize, fill tool, menus. */
const { chromium } = require('playwright');
const path = require('path');

const URL = 'file://' + path.resolve(__dirname, '../editors/map_editor.html');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1500, height: 940 } });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));

  await page.goto(URL);
  await page.waitForTimeout(6000); // 512m ground build + demo scene

  const fails = [];
  const check = (name, ok, extra) => {
    console.log((ok ? 'PASS' : 'FAIL') + ' | ' + name + (extra !== undefined ? ' | ' + extra : ''));
    if (!ok) fails.push(name);
  };

  // 1. Boot state
  const boot = await page.evaluate(() => ({
    objects: objects.length,
    size: G.size,
    chunks: G.chunks.length,
    waterCells: waterCells.size,
    doors: objects.filter(o => o.type === 'door').length,
    links: linkGroup.children.length
  }));
  check('boot: 512m map, 16 chunks', boot.size === 512 && boot.chunks === 16, JSON.stringify(boot));
  check('boot: demo objects placed', boot.objects >= 14, boot.objects);
  check('boot: river + linked doors', boot.waterCells > 500 && boot.doors === 2 && boot.links === 1);

  // 2. Export JSON
  const doc = JSON.parse(await page.evaluate(() => mapToJSON(false)));
  check('export: kissa-map v1', doc.format === 'kissa-map' && doc.version === 1);
  check('export: ground cols match', doc.ground.cols === 512 && doc.ground.rle.length > 100,
    'rle ' + doc.ground.rle.length + ' chars');
  const linked = doc.doors.find(d => d.dest && d.dest !== 'town' && d.dest !== 'shrine');
  check('export: linked door resolves target transform', !!linked && typeof linked.sx === 'number',
    JSON.stringify(linked));

  // 3. Round-trip: mutate, clear, re-import
  await page.evaluate(() => {
    pushUndo();
    stampBrush(-60, 60, 'road', 5);
    addObject({ type: 'prop', kind: 'crate', x: 5, z: 5, rotY: 0.3, props: { color: '#9a7b52' } });
    jsonToMap({ format: 'kissa-map', version: 1, ground: { default: 'grass', rle: null }, objects: [] });
  });
  const cleared = await page.evaluate(() => objects.length);
  await page.evaluate(j => jsonToMap(JSON.parse(j)), await page.evaluate(() => mapToJSON(false)) && JSON.stringify(doc));
  const restored = await page.evaluate(() => ({
    objects: objects.length,
    crateGone: !objects.some(o => o.kind === 'crate'),
    water: waterCells.size
  }));
  check('round-trip: clear then re-import restores demo', cleared === 0 && restored.objects === boot.objects && restored.crateGone && restored.water === boot.waterCells,
    JSON.stringify(restored));

  // 4. Undo restores the pre-mutation state
  await page.evaluate(() => { redoStack.length = 0; undo(); });
  check('undo: state restored', await page.evaluate(() => objects.length) === boot.objects);

  // 5. Fill tool via real pointer drag (road brush)
  await page.keyboard.press('p'); // paint tool enables the brush palette
  await page.click('.mat-swatch[data-mat="road"]');
  await page.keyboard.press('g');
  const roadBefore = await page.evaluate(() => {
    let n = 0; for (const v of cells) if (v === MAT_INDEX.road) n++; return n;
  });
  const box = await page.locator('#viewport-canvas canvas').boundingBox();
  const cx0 = box.x + box.width / 2, cy0 = box.y + box.height / 2;
  await page.mouse.move(cx0 - 380, cy0 + 120);
  await page.mouse.down();
  await page.mouse.move(cx0 - 120, cy0 + 260, { steps: 8 });
  await page.mouse.up();
  const roadAfter = await page.evaluate(() => {
    let n = 0; for (const v of cells) if (v === MAT_INDEX.road) n++; return n;
  });
  check('fill tool: rectangle painted', roadAfter > roadBefore + 100, roadBefore + ' -> ' + roadAfter);

  // 6. Place via click + drag-move + undo
  await page.keyboard.press('b');
  const before = await page.evaluate(() => objects.length);
  await page.mouse.click(cx0 - 80, cy0 - 60);
  await page.waitForTimeout(150);
  const placed = await page.evaluate(() => objects.length);
  check('place tool: click places object', placed === before + 1);

  const dragInfo = await page.evaluate(() => {
    const o = objects[objects.length - 1];
    return { id: o.id, x: o.x, z: o.z };
  });
  await page.keyboard.press('v');
  const scr = await page.evaluate(([x, z]) => {
    const v = new THREE.Vector3(x, 1, z).project(camera);
    const r = renderer.domElement.getBoundingClientRect();
    return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
  }, [dragInfo.x, dragInfo.z]);
  await page.mouse.move(scr.x, scr.y);
  await page.mouse.down();
  await page.mouse.move(scr.x + 90, scr.y + 40, { steps: 6 });
  await page.mouse.up();
  const dragMoved = await page.evaluate(([id, ox, oz]) => {
    const o = getObject(id);
    return Math.abs(o.x - ox) + Math.abs(o.z - oz) > 0.01;
  }, [dragInfo.id, dragInfo.x, dragInfo.z]);
  check('select tool: drag moves object', dragMoved);
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(150);
  const undoOk = await page.evaluate(([id, ox, oz]) => {
    const o = getObject(id);
    return o && Math.abs(o.x - ox) < 0.01 && Math.abs(o.z - oz) < 0.01;
  }, [dragInfo.id, dragInfo.x, dragInfo.z]);
  check('undo: drag reverted', undoOk);

  // 7. Fly camera (W key)
  const t0 = await page.evaluate(() => controls.target.z);
  await page.keyboard.down('w');
  await page.waitForTimeout(400);
  await page.keyboard.up('w');
  const t1 = await page.evaluate(() => controls.target.z);
  check('fly camera: W pans target', Math.abs(t1 - t0) > 0.5, t0.toFixed(1) + ' -> ' + t1.toFixed(1));

  // 8. Menus + modals
  await page.click('#menuFile .menu-btn');
  check('menu: File dropdown opens', await page.isVisible('#menuFile .menu-drop'));
  await page.click('#menuFile .menu-item[data-act="new"]');
  check('menu: New Map modal opens', await page.isVisible('#newModal.open'));
  await page.check('input[name="newsize"][value="256"]');
  await page.click('#btnCreateNew');
  await page.waitForTimeout(800);
  const small = await page.evaluate(() => ({ size: G.size, chunks: G.chunks.length, objects: objects.length }));
  check('new map: 256m rebuilt', small.size === 256 && small.chunks === 4 && small.objects === 0, JSON.stringify(small));

  // 9. Import a 512m map JSON → ground auto-resizes
  await page.evaluate(j => jsonToMap(JSON.parse(j)), JSON.stringify(doc));
  const back512 = await page.evaluate(() => ({ size: G.size, objects: objects.length }));
  check('import: auto-resize back to 512m', back512.size === 512 && back512.objects === doc.objects.length, JSON.stringify(back512));

  // 10. Inspector shows door fields; minimap draws
  await page.evaluate(() => selectObject(objects.find(o => o.type === 'door').id));
  await page.waitForTimeout(150);
  const insp = await page.textContent('#inspectorContent');
  check('inspector: door properties', /Trigger radius/.test(insp) && /Links to/.test(insp));
  const mmDrawn = await page.evaluate(() => {
    drawMinimap();
    const d = mmCtx.getImageData(0, 0, MM, MM).data;
    let nonBg = 0;
    for (let i = 0; i < d.length; i += 400) if (d[i] > 30 || d[i + 1] > 40) nonBg++;
    return nonBg > 50;
  });
  check('minimap: renders terrain', mmDrawn);

  // 11. Screenshot
  await page.evaluate(() => {
    selectObject(null);
    setTool('select');
    camera.position.set(52, 44, 62);
    controls.target.set(0, 0, 0);
    controls.update();
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.resolve(__dirname, 'map_editor_shot.png') });

  console.log('console errors:', errors.length ? errors : 'none');
  await browser.close();
  if (fails.length || errors.length) { console.log('RESULT: FAIL (' + fails.length + ' checks)'); process.exit(1); }
  console.log('RESULT: ALL PASS');
})().catch(e => { console.error('FATAL', e); process.exit(2); });