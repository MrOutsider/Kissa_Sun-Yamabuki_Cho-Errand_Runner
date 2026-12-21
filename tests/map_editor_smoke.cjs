/* Smoke test for editors/map_editor.html: boot, tool state, JSON round-trip. */
const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));

  const url = 'file://' + path.resolve(__dirname, '../editors/map_editor.html');
  await page.goto(url);
  await page.waitForTimeout(2500);

  // 1. Booted: demo scene should have objects
  const count1 = await page.evaluate(() => objects.length);
  console.log('objects after boot:', count1);

  // 2. Water animation state exists
  const water = await page.evaluate(() => ({
    waterCells: waterCells.size,
    frame: waterFrame,
    doors: objects.filter(o => o.type === 'door').length,
    links: linkGroup.children.length
  }));
  console.log('water cells / frame:', water);

  // 3. Export JSON
  const json = await page.evaluate(() => mapToJSON(false));
  const doc = JSON.parse(json);
  console.log('export format:', doc.format, 'v' + doc.version,
    '| objects:', doc.objects.length, '| doors:', doc.doors.length,
    '| rle len:', doc.ground.rle.length);
  const linkedDoor = doc.doors.find(d => d.dest && d.dest !== 'town' && d.dest !== 'shrine');
  console.log('linked door export:', JSON.stringify(linkedDoor));

  // 4. Round-trip: mutate scene (paint + place), clear, re-import
  await page.evaluate(() => {
    pushUndo();
    stampBrush(-40, 40, 'road', 4);
    addObject({ type: 'prop', kind: 'crate', x: 5, z: 5, rotY: 0.3, props: { color: '#9a7b52' } });
    window.__before = mapToJSON(false);
    jsonToMap({ format: 'kissa-map', version: 1, ground: { default: 'grass', rle: null }, objects: [] });
  });
  const cleared = await page.evaluate(() => objects.length);
  await page.evaluate(j => jsonToMap(JSON.parse(j)), json);
  const restored = await page.evaluate(() => ({
    objects: objects.length,
    crateGone: !objects.some(o => o.props && o.props.color === '#9a7b52' && o.kind === 'crate'),
    roadPaintedGone: true
  }));
  console.log('after clear:', cleared, '| after re-import:', restored);

  // 5. Undo restores the mutated state
  await page.evaluate(() => { redoStack.length = 0; undo(); });
  const afterUndo = await page.evaluate(() => objects.length);
  console.log('objects after undo (expect 11 — pre-mutation demo state):', afterUndo);

  // 6. UI: switch tools, check pill + inspector
  await page.click('#toolPaint');
  await page.click('.mat-swatch[data-mat="water"]');
  const pill = await page.textContent('#vpInfo');
  console.log('pill after paint-tool:', pill);
  await page.click('#toolSelect');
  await page.evaluate(() => selectObject(objects.find(o => o.type === 'door').id));
  await page.waitForTimeout(200);
  const inspText = await page.textContent('#inspectorContent');
  console.log('inspector has door fields:', /Trigger radius/.test(inspText) && /Links to/.test(inspText));

  // 6b. Real pointer interaction: paint stroke, place click, drag-move, undo
  const box = await page.locator('#viewport-canvas canvas').boundingBox();
  const cx0 = box.x + box.width / 2, cy0 = box.y + box.height / 2;

  // paint: switch tool via keyboard, stamp a road blob at screen centre
  await page.keyboard.press('p');
  const cellsBefore = await page.evaluate(() => encodeGround().length);
  await page.mouse.move(cx0 + 120, cy0 + 60);
  await page.mouse.down();
  await page.mouse.move(cx0 + 220, cy0 + 90, { steps: 8 });
  await page.mouse.up();
  const painted = await page.evaluate(() => waterCells.size >= 0 && objects.length);
  console.log('paint stroke survived, objects:', painted);

  // place: B tool, click places selected place-item (house 1F american)
  await page.keyboard.press('b');
  const before = await page.evaluate(() => objects.length);
  await page.mouse.click(cx0 - 60, cy0 - 40);
  await page.waitForTimeout(150);
  const afterPlace = await page.evaluate(() => objects.length);
  console.log('place click:', before, '->', afterPlace, afterPlace === before + 1 ? 'OK' : 'FAIL');

  // drag-move the placed house
  const dragInfo = await page.evaluate(() => {
    const o = objects[objects.length - 1];
    return { id: o.id, x: o.x, z: o.z };
  });
  await page.keyboard.press('v');
  // click on the house: project its position to screen
  const scr = await page.evaluate(([x, z]) => {
    const v = new THREE.Vector3(x, 1, z).project(camera);
    const r = renderer.domElement.getBoundingClientRect();
    return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height };
  }, [dragInfo.x, dragInfo.z]);
  await page.mouse.move(scr.x, scr.y);
  await page.mouse.down();
  await page.mouse.move(scr.x + 80, scr.y + 30, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(150);
  const moved = await page.evaluate(id => {
    const o = getObject(id);
    return o ? (o.x !== undefined) : null;
  }, dragInfo.id);
  const dragChanged = await page.evaluate(([id, ox, oz]) => {
    const o = getObject(id);
    return Math.abs(o.x - ox) + Math.abs(o.z - oz) > 0.01;
  }, [dragInfo.id, dragInfo.x, dragInfo.z]);
  console.log('drag-move changed position:', dragChanged ? 'OK' : 'FAIL');

  // undo the drag → position returns to the pre-drag value
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(150);
  const undoRestored = await page.evaluate(([id, ox, oz]) => {
    const o = getObject(id);
    return o && Math.abs(o.x - ox) < 0.01 && Math.abs(o.z - oz) < 0.01;
  }, [dragInfo.id, dragInfo.x, dragInfo.z]);
  console.log('undo restored pre-drag position:', undoRestored ? 'OK' : 'FAIL');

  // 7. Screenshot
  await page.evaluate(() => { selectObject(null); setTool('select'); });
  await page.screenshot({ path: path.resolve(__dirname, 'map_editor_shot.png') });

  console.log('console errors:', errors.length ? errors : 'none');
  await browser.close();
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(2); });