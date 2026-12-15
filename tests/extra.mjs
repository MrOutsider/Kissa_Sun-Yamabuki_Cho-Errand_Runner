
console.log('== postcard quest ==');
switchScene('postoffice', 0, 0, Math.PI); step(3);
Player.mesh.position.set(0, 0, -1.2); step(3);
T('postmaster focus', () => assert.ok(focus && focus.ref && focus.ref.id === 'postmaster'));
press('KeyE'); closeDialogue();
T('postcard obtained', () => qActive('postcard') && hasItem('postcard'));
switchScene('town', -69, -35, 0); step(3);
Player.mesh.position.set(-69, 0, -36.2); step(3);
T('commuter focus', () => assert.ok(focus && focus.ref && focus.ref.id === 'commuter'));
const mP = GameState.money;
press('KeyE'); closeDialogue();
T('postcard delivered', () => qDone('postcard') && !hasItem('postcard') && GameState.money >= mP + 250);

console.log('== parcel & charm via master ==');
switchScene('cafe1f', 0, -1.4, Math.PI); step(3);
press('KeyE'); closeDialogue(); // master offers parcel
T('parcel quest active', () => qActive('parcel'));
switchScene('postoffice', 3.5, -1.8, 0); step(3);
T('parcel spot focus', () => assert.ok(focus && focus.type === 'obj' && focus.ref.id === 'parcel'));
press('KeyE'); closeDialogue();
T('parcel carried', () => hasItem('parcel'));
switchScene('cafe1f', 0, -1.4, Math.PI); step(3);
const mQ = GameState.money;
press('KeyE'); closeDialogue();
T('parcel returned + rewarded', () => qDone('parcel') && GameState.money >= mQ + 250);
press('KeyE'); closeDialogue(); // master offers charm
T('charm quest active', () => qActive('charm'));
switchScene('town', 15, -61.5, 0); step(3);
Player.mesh.position.set(15, 0, -62.2); step(3);
T('offerings focus', () => assert.ok(focus && focus.type === 'obj' && focus.ref.id === 'offerings'));
press('KeyE'); closeDialogue();
T('charm obtained', () => hasItem('charm'));
switchScene('cafe1f', 0, -1.4, Math.PI); step(3);
const mR = GameState.money;
press('KeyE'); closeDialogue();
T('charm returned + rewarded', () => qDone('charm') && GameState.money >= mR + 300);

console.log('== coffee goes cold ==');
if (!qActive('coffee')) { Player.mesh.position.set(0, 0, -1.4); step(3); press('KeyE'); closeDialogue(); }
Player.mesh.position.set(2.0, 0, -0.8); step(3);
press('KeyE'); // pick up coffee
assert.ok(!UI.Dialogue.active, 'pickup should not open dialogue');
T('coffee picked again', () => hasItem('coffee'));
GameState.coffeeWarmth = 2; // nearly cold, then let time pass
for (let i = 0; i < 200 && hasItem('coffee'); i++) { fakeT += 100; const q = globalThis.__frames.splice(0); for (const cb of q) cb(); }
console.log('     cold-dbg warmth:', GameState.coffeeWarmth, 'carrying:', GameState.carryingCoffee, 'dlg:', UI.Dialogue.active, 'dlgName:', UI.Dialogue.name, 'lines:', JSON.stringify(UI.Dialogue.lines), 'started:', gameStarted);
T('cold coffee removed after time', () => assert.ok(!hasItem('coffee') && !GameState.carryingCoffee));
closeDialogue();
T('coffee quest reset after spill', () => assert.ok(!qActive('coffee')));

console.log('== unstuck button path ==');
UI.Map.toggleMap();
switchScene('cafe1f', 0, 3.6, Math.PI);
UI.Map.toggleMap();
T('returned to cafe via unstuck', () => assert.strictEqual(currentSceneName, 'cafe1f') && !UI.Map.open);

console.log('== river collision ==');
switchScene('town', 0, 20, -Math.PI / 2); step(3);
Cam.yaw = Math.PI / 2; // camera faces west so KeyW walks due west
T('river blocks crossing away from bridge', () => {
  Player.mesh.position.set(-26, 0, 20); step(2);
  key('KeyW'); step(150); rel('KeyW');
  const p = Player.mesh.position;
  console.log('     walked west, pos:', p.x.toFixed(1), p.z.toFixed(1));
  assert.ok(p.x > -30.5, 'should be blocked by the east bank, x=' + p.x.toFixed(1));
});
T('bridge is the only crossing', () => {
  Player.mesh.position.set(-26, 0, 0); step(2);
  key('KeyW'); step(320); rel('KeyW');
  const p = Player.mesh.position;
  console.log('     crossed at bridge, pos:', p.x.toFixed(1), p.z.toFixed(1));
  assert.ok(p.x < -40, 'should cross the bridge to the west bank, x=' + p.x.toFixed(1));
});
T('player inside river is pushed out', () => {
  Player.mesh.position.set(-35, 0, 20); step(2);
  const p = Player.mesh.position;
  console.log('     pushed to x=', p.x.toFixed(1));
  assert.ok(Math.abs(p.x + 35) > 5.0, 'pushed out of river collider, x=' + p.x.toFixed(1));
});

console.log('== bridge sidewalks ==');
switchScene('town', -26, 6.4, -Math.PI / 2); step(2);
Cam.yaw = Math.PI / 2; // walk west along the bridge's south sidewalk
T('sidewalk rides the camber, not the river', () => {
  key('KeyW'); step(120);
  const midY = Player.baseY;
  const midX = Player.mesh.position.x;
  step(220); rel('KeyW');
  const p = Player.mesh.position;
  console.log('     mid x=', midX.toFixed(1), 'y=', midY.toFixed(2), '-> end x=', p.x.toFixed(1));
  assert.ok(midX > -40 && midX < -30, 'sampled on the deck, x=' + midX.toFixed(1));
  assert.ok(midY > 0.2, 'riding the camber on the sidewalk, y=' + midY.toFixed(2));
  assert.ok(p.x < -40, 'crossed to the west bank, x=' + p.x.toFixed(1));
});

console.log('== interior door blocks the void ==');
switchScene('mart', 0, 3.6, 0); step(2);
Player.mesh.position.set(0, 0, 3); step(2);
Cam.yaw = Math.PI; // face south (+Z), toward the entry door
  key('KeyW'); step(150); rel('KeyW');
  updateFocus();
  T('closed door stops the player at the entry', () => {
    const p = Player.mesh.position;
    console.log('     walked south, z=', p.z.toFixed(1));
    assert.ok(p.z < 5.7, 'should be blocked by the closed door, z=' + p.z.toFixed(1));
  });
T('LEAVE prompt is reachable at the door', () => {
  assert.ok(focus && focus.label === 'LEAVE', 'focus=' + (focus && focus.label));
});

console.log('== stairs / balcony triggers survive registerInterior ==');
switchScene('cafe1f', 0, 3.6, 0); step(2);
Player.mesh.position.set(5.8, 0, -0.5); step(2); updateFocus();
T('cafe stair trigger is reachable', () => {
  assert.ok(focus && focus.label === 'GO UP TO 2F', 'focus=' + (focus && focus.label));
});
UI.interact(); step(2);
T('stairs lead up to the apartment', () => {
  assert.strictEqual(currentSceneName, 'apartment2f');
});
Player.mesh.position.set(0, 0, -3.9); step(2); updateFocus();
T('sliding door trigger is reachable', () => {
  assert.ok(focus && focus.label === 'STEP OUT ONTO BALCONY', 'focus=' + (focus && focus.label));
});
UI.interact(); step(2);
T('sliding door steps out onto the town balcony', () => {
  assert.strictEqual(currentSceneName, 'town');
  assert.ok(Math.abs(Player.mesh.position.y - 3.44) < 0.01, 'y=' + Player.mesh.position.y);
});
Player.mesh.position.set(-12, 3.44, -8.0); step(2); updateFocus();
T('balcony door prompt is reachable from the balcony', () => {
  assert.ok(focus && focus.label === 'ENTER MY ROOM', 'focus=' + (focus && focus.label));
});
UI.interact(); step(2);
T('balcony door leads into the room', () => {
  assert.strictEqual(currentSceneName, 'apartment2f');
  assert.ok(Player.mesh.position.y < 0.01);
});
// the balcony is room-only: no street-level triggers lead to it
T('no street triggers lead to the balcony', () => {
  const climbs = (World.doors.town || []).filter(d => /CLIMB|BALCONY/.test(d.label));
  assert.strictEqual(climbs.length, 0, 'found: ' + climbs.map(d => d.label).join(', '));
});
// height gating: street-level prompts stay hidden while up on the balcony
switchScene('town', -10.2, -8.0, 0, 3.44); step(2); updateFocus();
T('cafe door prompt does not fire from the balcony', () => {
  assert.ok(!focus || focus.label !== 'ENTER KISSA SUN', 'focus=' + (focus && focus.label));
});
T('the flat has no LEAVE door to the middle of town', () => {
  const leave = (World.doors.apartment2f || []).filter(d => d.label === 'LEAVE');
  assert.strictEqual(leave.length, 0, 'found ' + leave.length + ' LEAVE door(s)');
});
switchScene('apartment2f', 5, 0.2, 0); step(2); updateFocus();
T('stairs-down trigger is reachable', () => {
  assert.ok(focus && focus.label === 'GO DOWN TO CAFE', 'focus=' + (focus && focus.label));
});
UI.interact(); step(2);
T('stairs-down lead back to the cafe', () => {
  assert.strictEqual(currentSceneName, 'cafe1f');
});

console.log('== staircase colliders ==');
switchScene('cafe1f', 0, 3.6, Math.PI); step(2);
Player.mesh.position.set(5.8, 0, 1.0); step(2);
Cam.yaw = 0; // face north (-Z), straight into the stairs (matches facing+PI so auto-follow is stable)
key('KeyW'); step(150); rel('KeyW');
T('player cannot walk into the cafe stairs', () => {
  const p = Player.mesh.position;
  console.log('     walked north, z=', p.z.toFixed(2));
  assert.ok(p.z > -1.1, 'should be blocked by the stairs, z=' + p.z.toFixed(2));
});
updateFocus();
T('cafe stairs prompt still reachable with collider', () => {
  assert.ok(focus && focus.label === 'GO UP TO 2F', 'focus=' + (focus && focus.label));
});
switchScene('apartment2f', 5, -1, 0); step(2);
Player.mesh.position.set(5, 0, 1.3); step(2); updateFocus();
T('stair hatch prompt reachable in the apartment', () => {
  assert.ok(focus && focus.label === 'GO DOWN TO CAFE', 'focus=' + (focus && focus.label));
});

console.log('== mouse look ==');
switchScene('town', 0, 20, 0); step(2);
const yaw0 = Cam.yaw;
applyMouseLook(200, -100);
T('mouse look rotates yaw and tilts pitch', () => {
  assert.ok(Math.abs(Cam.yaw - (yaw0 - 200 * 0.0042)) < 1e-6, 'yaw=' + Cam.yaw);
  assert.ok(Cam.pitch < 0.42 && Cam.manual === true, 'pitch=' + Cam.pitch);
});
T('pitch stays clamped', () => {
  applyMouseLook(0, -100000);
  assert.ok(Cam.pitch <= 1.30 + 1e-9, 'pitch=' + Cam.pitch);
  applyMouseLook(0, 100000);
  assert.ok(Cam.pitch >= 0.10 - 1e-9, 'pitch=' + Cam.pitch);
});
T('mouse look freezes auto-follow yaw', () => {
  const y = Cam.yaw; step(30);
  assert.ok(Math.abs(Cam.yaw - y) < 1e-9, 'yaw drifted while manual');
});
T('scene switch restores auto-follow', () => {
  switchScene('cafe1f', 0, 3.6, 0);
  assert.strictEqual(Cam.manual, false);
});
T('rotated house obb blocks inside', () => {
  // house at (5,-79) rot -0.62: local (1,1) is world (5.233,-77.605),
  // inside the rotated walls — the resolver must shove the player out
  switchScene('town', 5.233, -77.605, 0);
  step(2);
  const p = Player.mesh.position;
  assert.ok(Math.hypot(p.x - 5.233, p.z + 77.605) > 1.0, 'player stuck inside obb');
});
T('rotated house obb leaves corner free', () => {
  // old bounding-box collider blocked this corner; the obb must not
  switchScene('town', 7.9, -76.5, 0);
  step(2);
  const p = Player.mesh.position;
  assert.ok(Math.hypot(p.x - 7.9, p.z + 76.5) < 0.01, 'corner wrongly blocked');
});

T('camera does not vibrate at walls', () => {
  // pinned against the cafe wall and strafing along it: the old clamp
  // wrote back into Cam.pos and the follow lerp fought it every frame
  switchScene('town', -12, -7.6, 0);
  Player.facing = 0; Cam.yaw = Math.PI;
  Cam.manual = true; // freeze the swing so we measure clamp jitter only
  step(20);
  key('KeyA'); // strafe along the wall
  let prev = camera.position.clone(), maxJump = 0;
  for (let i = 0; i < 40; i++) {
    step(1);
    maxJump = Math.max(maxJump, camera.position.distanceTo(prev));
    prev = camera.position.clone();
  }
  rel('KeyA');
  Cam.manual = false;
  assert.ok(maxJump < 0.6, 'camera jumped ' + maxJump.toFixed(2) + ' per frame');
});

T('camera never sits inside a wall', () => {
  // player just south of the Kissa Sun block; camera forced behind the
  // player puts the wall between camera and player -> must pull in
  switchScene('town', -12, -7.6, 0);
  Player.facing = 0; // follow cam settles behind at -z, into the cafe wall
  Cam.yaw = Math.PI;
  step(12);
  const sc = World.scenes.town.scene;
  const c = camera.position;
  assert.ok(!camBlockedAt(sc, c.x, c.y, c.z), 'camera inside cafe collider');
  const head = new THREE.Vector3(Player.mesh.position.x, Player.mesh.position.y + 1.55, Player.mesh.position.z);
  assert.ok(c.distanceTo(head) < 6.5, 'camera not pulled in: ' + c.distanceTo(head).toFixed(2));
});

console.log(fails.length ? '\nFAILURES: ' + fails.join(', ') : '\nALL EXTENDED TESTS PASSED');
process.exit(fails.length ? 1 : 0);
