// ================= INTEGRATION TEST HARNESS =================
import assert from 'node:assert';
let fakeT = 1000;
globalThis.performance = { now: () => fakeT };

function step(n) {
  for (let i = 0; i < n; i++) {
    fakeT += 16.7;
    const q = globalThis.__frames.splice(0);
    for (const cb of q) cb();
  }
}
function key(code) { __kd(code); }
function rel(code) { __ku(code); }
function press(code) { key(code); rel(code); }
function closeDialogue(max = 60) {
  let guard = 0;
  while (UI.Dialogue.active && guard++ < max) { press("KeyE"); }
  if (UI.Dialogue.active) console.log("     !! closeDialogue stuck: idx", UI.Dialogue.idx, "charIdx", UI.Dialogue.charIdx, "lines", UI.Dialogue.lines.length, JSON.stringify(UI.Dialogue.lines));
}
const fails = [];
function T(name, fn) {
  try { fn(); console.log('  ok -', name); }
  catch (e) { fails.push(name); console.error('  FAIL -', name, '::', e.message); }
}

console.log('== boot ==');
step(5);
T('starts on title screen', () => assert.strictEqual(gameStarted, false));
// the main menu is buttons-only — keyboard alone must not start the game
key('KeyE'); rel('KeyE');
T('keyboard alone does not start the game', () => assert.strictEqual(gameStarted, false));
startGame(); // what the START NEW GAME button calls
T('START NEW GAME starts the game', () => assert.strictEqual(gameStarted, true));
T('E starts the game + audio', () => { assert.strictEqual(gameStarted, true); assert.strictEqual(AudioSynth.started, true); });
step(10);

console.log('== walk to cafe & enter ==');
key('KeyW'); step(60); rel('KeyW');
Player.mesh.position.set(-13.6, 0, -6.4); step(3);
T('player moved toward cafe door', () => {
  const p = Player.mesh.position;
  console.log('     pos:', p.x.toFixed(1), p.z.toFixed(1), 'focus:', focus && focus.label);
  assert.ok(focus && focus.type === 'door', 'expected door focus, got ' + (focus && focus.label));
});
key('Space'); step(3); // held across frames so the rising edge registers
T('SPACE toggles the bike on at the door', () => assert.strictEqual(Player.onBike, true));
T('...but does not enter the door', () => assert.strictEqual(currentSceneName, 'town'));
rel('Space'); step(2);
key('Space'); step(3);
T('SPACE toggles the bike back off', () => assert.strictEqual(Player.onBike, false));
rel('Space'); step(2);
press('KeyE');
T('E enters, entered Kissa Sun 1F', () => assert.strictEqual(currentSceneName, 'cafe1f'));
T('player mesh re-parented into interior scene', () => assert.strictEqual(Player.mesh.parent, World.scenes.cafe1f.scene));

console.log('== quest framework: empty catalog posts nothing ==');
T('day 1 opens with an empty list while the catalog is empty', () =>
  assert.strictEqual(Quests.list.length, 0));
T('the todo panel renders nothing with no errands', () =>
  assert.strictEqual(document.getElementById('quest-list').innerHTML, ''));
T('the engine still renders an injected list (framework intact)', () => {
  Quests.list = [{ id: 't0', kind: 'fetch', item: 'milk', from: 'milk', label: 'Fetch milk & sugar', state: 'open', clearedAt: 0 }];
  UI.QuestList.render();
  const html = document.getElementById('quest-list').innerHTML;
  const ok = html.includes('KISSA SUN ERRANDS') && html.includes('ql-box');
  Quests.list = [];
  UI.QuestList.render();
  assert.ok(ok, html.slice(0, 80));
});

console.log('== quests: NPCs hand out errands in conversation ==');
ERRAND_CATALOG.push({ id: 'pq-test', giver: 'clerk', kind: 'fetch', item: 'milk', from: 'milk', label: 'Fetch milk & sugar from Yamabuki Mart' });
T('the clerk offers a catalog errand', () => assert.strictEqual(Quests.offersFor('clerk').length, 1));
T('other NPCs offer nothing', () => assert.strictEqual(Quests.offersFor('nurse').length, 0));
T('talking to the giver presents the offer', () => assert.strictEqual(offerQuests('clerk'), true));
closeDialogue(); // E confirms the first choice: "Leave it to me!"
T('accepting the offer populates the todo list', () =>
  assert.ok(Quests.list.length === 1 && Quests.list[0].state === 'open' && Quests.list[0].qid === 'pq-test'));
T('no duplicate offer while one is out', () => assert.strictEqual(Quests.offersFor('clerk').length, 0));
Quests.complete(Quests.list[0]);
step(180);
T('a finished errand can be offered again', () => assert.strictEqual(Quests.offersFor('clerk').length, 1));
ERRAND_CATALOG.pop();
T('empty catalog: nobody offers anything', () => assert.strictEqual(offerQuests('clerk'), false));

console.log('== errands: fetch milk, hand it in at master ==');
Quests.list = [{ id: 't1', kind: 'fetch', item: 'milk', from: 'milk', label: 'Fetch milk & sugar', state: 'open', clearedAt: 0 }];
UI.QuestList.render();
switchScene('mart', 3, 0.5, 0); step(3);
Player.mesh.position.set(6.0, 0, -1.2); step(3); // the drink fridge spot
T('milk fridge focus', () =>
  assert.ok(focus && focus.type === 'obj' && focus.ref.id === 'milk', 'focus=' + (focus && focus.label)));
press('KeyE'); closeDialogue();
T('milk in the bag, errand still open', () =>
  assert.ok(hasItem('milk') && Quests.openFor('milk', null, 'fetch')));
switchScene('cafe1f', 0, -1.4, Math.PI); step(3);
const mF = GameState.money;
press('KeyE'); closeDialogue();
T('master takes the milk, errand completed', () =>
  assert.ok(!hasItem('milk') && Quests.list[0].state === 'done'));
T('completion popup fired', () =>
  assert.ok(/ERRAND COMPLETE/.test(Quests.lastPopup.text) && Quests.lastPopup.kind === 'reward'));
T('the completed errand pays out', () => assert.ok(GameState.money > mF));
step(180); // ~3 s of game time: the resolved row fades out
T('the completed row clears from the list', () => assert.strictEqual(Quests.list.length, 0));

console.log('== errands: deliver coffee to the mart clerk ==');
Quests.list = [{ id: 't2', kind: 'deliver', item: 'coffee', to: 'clerk', label: 'Deliver hot drip coffee to the Mart clerk', state: 'open', clearedAt: 0 }];
UI.QuestList.render();
switchScene('cafe1f', 2.0, -0.8, 0); step(3);
T('counter focus', () => assert.ok(focus && focus.type === 'obj', 'focus=' + (focus && focus.label)));
press('KeyE');
T('fresh cup poured for the errand', () =>
  assert.ok(hasItem('coffee') && !UI.Dialogue.active));
switchScene('mart', 3, 0.5, 0); step(3);
key('KeyW'); step(80); rel('KeyW');
T('near clerk', () => assert.ok(focus && focus.type === 'npc' && focus.ref.id === 'clerk', 'focus=' + (focus && focus.label)));
const mD = GameState.money;
press('KeyE'); closeDialogue();
T('clerk receives the coffee, errand completed', () =>
  assert.ok(!hasItem('coffee') && Quests.list[0].state === 'done' && GameState.money > mD));
step(180);
T('the delivered row clears from the list', () => assert.strictEqual(Quests.list.length, 0));

console.log('== town map toggle ==');
switchScene('town', 0, 0, 0); step(3);
press('KeyM');
T('map opens', () => assert.strictEqual(UI.Map.open, true));
step(10);
T('the map is a straight top-down view of the town', () => {
  assert.ok(camera.position.y > 100, 'cam y=' + camera.position.y);
  assert.ok(Math.abs(camera.position.x) < 0.01 && Math.abs(camera.position.z) < 0.01,
    'cam xz=' + camera.position.x + ',' + camera.position.z);
  assert.strictEqual(camera.up.z, -1, 'north is not up');
});
Player.mesh.position.set(-12, 0, -2); step(3);
T('a traffic-paint arrow sits over the player', () => {
  assert.ok(UI.Map.arrow && UI.Map.arrow.parent === World.scenes.town.scene);
  assert.ok(Math.abs(UI.Map.arrow.position.x + 12) < 0.01 &&
    Math.abs(UI.Map.arrow.position.z + 2) < 0.01, 'arrow=' + UI.Map.arrow.position.toArray());
  // minimap-style arrow: glow halo + outline + solid yellow body
  const body = UI.Map.arrow.getObjectByName('arrow-body');
  const outline = UI.Map.arrow.getObjectByName('arrow-outline');
  const glow = UI.Map.arrow.getObjectByName('arrow-glow');
  assert.ok(body && outline && glow, 'missing arrow layers');
  assert.strictEqual(body.material.color.getHexString(), 'ffe14a');
  // the glow pulse animates: opacity differs across frames
  const op0 = glow.material.opacity;
  step(20);
  assert.notStrictEqual(glow.material.opacity, op0, 'glow does not pulse');
});
press('KeyM');
T('map closes', () => assert.strictEqual(UI.Map.open, false));
T('the arrow leaves the town with the map', () => assert.ok(!UI.Map.arrow.parent));

console.log('== vending machine does nothing ==');
const vm = World.scenes.town.scene.userData.vendingMachine;
Player.mesh.position.set(vm.x, 0, vm.z + 0.6); step(3);
const m2 = GameState.money;
T('no USE prompt at the machine any more', () =>
  assert.ok(!focus || focus.ref.id !== 'vending', 'focus: ' + (focus && focus.label)));
press('KeyE'); step(2);
T('E at the machine does nothing — no charge, no dialogue', () => {
  assert.strictEqual(GameState.money, m2);
  assert.strictEqual(UI.Dialogue.active, false);
});

console.log('== sleep offers choices, "until tomorrow" advances day ==');
const dayBefore = GameState.day;
switchScene('apartment2f', -4.2, -1.2, Math.PI); step(3);
press('KeyE'); // open the bed dialogue
T('sleep dialogue opened with choices', () => {
  assert.strictEqual(UI.Dialogue.active, true);
  assert.ok(Array.isArray(UI.Dialogue.choices) && UI.Dialogue.choices.length >= 3, 'choices present');
});
press('KeyE'); // skip the typing
press('KeyE'); // reveal the choice list
T('choice list is shown', () => assert.strictEqual(UI.Dialogue.choicesShown, true));
UI.Dialogue.moveChoice(1); // highlight "Sleep until tomorrow"
T('moveChoice wraps and selects', () => assert.strictEqual(UI.Dialogue.choiceIdx, 1));
press('KeyE'); // confirm
T('dialogue closed after picking', () => assert.strictEqual(UI.Dialogue.active, false));
T('day advanced', () => assert.strictEqual(GameState.day, dayBefore + 1));

console.log('== "sleep until night" keeps the same day ==');
switchScene('apartment2f', -4.2, -1.2, Math.PI); step(3);
GameState.timeMin = 9 * 60;
const dayBefore2 = GameState.day;
press('KeyE'); press('KeyE'); press('KeyE'); // open, skip typing, show choices
T('choices shown again', () => assert.strictEqual(UI.Dialogue.choicesShown, true));
UI.Dialogue.moveChoice(-1); // wraps past the top to the last option
T('moveChoice wraps backwards', () => assert.strictEqual(UI.Dialogue.choiceIdx, 2));
UI.Dialogue.moveChoice(1); // wrap back around to the first: "until night"
T('selection wrapped to first choice', () => assert.strictEqual(UI.Dialogue.choiceIdx, 0));
press('KeyE');
T('same day, now 18:00', () => {
  assert.strictEqual(GameState.day, dayBefore2);
  assert.strictEqual(GameState.timeMin, 18 * 60);
});

console.log('== bike: space toggles it on/off ==');
switchScene('town', -12, -2, 0); step(2);
T('no stamina/energy system left', () => {
  assert.strictEqual(Player.energy, undefined);
  assert.strictEqual(Player.running, undefined);
});
key('Space'); step(3);
T('pressing SPACE mounts the bike', () => assert.strictEqual(Player.onBike, true));
T('bike spawns into the current scene', () => assert.ok(Bike.mesh && Bike.mesh.parent === World.scenes.town.scene));
T('smoke pool spawns with the bike', () => assert.ok(BikeSmoke.pts && BikeSmoke.pts.parent === World.scenes.town.scene));
T('a helmet appears on the rider\u2019s head', () =>
  assert.ok(Player.mesh.userData.helmet.visible));
T('the helmet carries a forehead headlamp', () => {
  let lamp = false, lens = false;
  Player.mesh.userData.helmet.traverse((o) => {
    if (o.isSpotLight) lamp = true;
    if (o.isMesh && o.material.isMeshBasicMaterial) lens = true;
  });
  assert.ok(lamp && lens, 'lamp=' + lamp + ' lens=' + lens);
});
T('pedaling pose: legs pitched forward, arms on the bars', () => {
  const { arms, legs } = Player.mesh.userData.limbs;
  assert.ok(legs[0].rotation.x < -0.1 && legs[1].rotation.x < -0.1, 'legs not pedaling: ' + legs[0].rotation.x + '/' + legs[1].rotation.x);
  assert.ok(Math.abs(arms[0].rotation.x + 1.05) < 1e-6, 'arms not on the bars');
});
step(20); // keep space held: the toggle must NOT flip back while held
T('holding SPACE keeps you mounted (it is a toggle, not a hold)', () =>
  assert.strictEqual(Player.onBike, true));
rel('Space'); step(3);
T('releasing SPACE keeps you mounted too', () => assert.strictEqual(Player.onBike, true));
key('Space'); step(3);
T('pressing SPACE again toggles the bike off', () => assert.strictEqual(Player.onBike, false));
T('bike despawns from the scene graph', () => assert.ok(!Bike.mesh.parent));
T('smoke pool leaves the scene on dismount', () => assert.ok(!BikeSmoke.pts.parent));
T('the helmet comes off with the dismount', () =>
  assert.ok(!Player.mesh.userData.helmet.visible));
T('limbs return to neutral', () => {
  const { arms, legs } = Player.mesh.userData.limbs;
  assert.ok(Math.abs(arms[0].rotation.x) < 1e-9 && Math.abs(legs[0].rotation.x) < 1e-9);
});

console.log('== sprint: shift runs 25% over the walk ==');
switchScene('town', -12, -2, 0); step(2);
key('KeyW'); step(6);
T('walking speed is 4.0', () => assert.ok(Math.abs(Player.speed - 4.0) < 1e-9, 'speed=' + Player.speed));
key('ShiftLeft'); step(6);
T('SHIFT sprints 25% faster than the walk (5.0)', () =>
  assert.ok(Math.abs(Player.speed - 5.0) < 1e-9, 'speed=' + Player.speed));
rel('ShiftLeft'); step(6);
T('releasing shift drops back to the walk', () =>
  assert.ok(Math.abs(Player.speed - 4.0) < 1e-9, 'speed=' + Player.speed));
rel('KeyW'); step(2);
T('no stamina system gates any of it', () => {
  assert.strictEqual(Player.energy, undefined);
  assert.strictEqual(Player.stamina, undefined);
});

console.log('== bike: tank controls, momentum & skid smoke ==');
rel('Space'); step(2); // clear the held state from the toggle-off above
key('Space'); step(2); rel('Space'); step(2);
T('shift toggles back on', () => assert.strictEqual(Player.onBike, true));
T('tank controls: A/D steer the heading instead of strafing', () => {
  Player.facing = 0;
  key('KeyA'); step(12); rel('KeyA');
  assert.ok(Player.facing > 0.3, 'facing=' + Player.facing); // ~2.5 rad/s * 0.2 s
});
T('tank controls: W drives along the heading, not the camera', () => {
  Player.facing = 0;
  Bike.vel = 0;
  Player.mesh.position.set(-12, 0, -2);
  key('KeyW'); step(30); rel('KeyW');
  const p = Player.mesh.position;
  assert.ok(p.z > -1.3, 'z=' + p.z.toFixed(2));
  assert.ok(Math.abs(p.x + 12) < 0.01, 'x drifted: ' + p.x);
});
T('momentum: W accelerates gradually toward the 10.0 base cruise', () => {
  Bike.vel = 0;
  Bike.gear = 'base'; Bike.straightFor = 0;
  // west along the clear riverside lane: long enough to wind up without
  // clipping anything at speed (clipping at speed is a wipeout now)
  Player.facing = -Math.PI / 2;
  Player.mesh.position.set(-6, 0, 2);
  key('KeyW'); step(50); // ~0.83 s of throttle, inside the 1 s gear window
  assert.ok(Player.speed > 5 && Player.speed < 10.0, 'speed=' + Player.speed);
  assert.strictEqual(Bike.gear, 'base');
  rel('KeyW');
});
T('momentum: letting off slides (coasts) instead of stopping dead', () => {
  const v0 = Bike.vel;
  step(15);
  assert.ok(Bike.vel > 0 && Bike.vel < v0, 'vel ' + v0.toFixed(2) + ' -> ' + Bike.vel.toFixed(2));
});
T('skidding at speed blows tire smoke off the rear wheel', () => {
  const alive = [...BikeSmoke.life].filter((l) => l > 0).length;
  assert.ok(alive > 0, 'no live smoke particles while coasting at ' + Bike.vel.toFixed(1));
});
T('coasting from cruise scrubs to a stop within 0.5 s (base gear)', () => {
  Bike.gear = 'base'; Bike.straightFor = 0;
  Bike.vel = 10.0;
  let frames = 0;
  while (Bike.vel > 0 && frames < 60) { step(1); frames++; }
  assert.ok(frames <= 31, 'took ' + frames + ' frames (> 0.5 s)');
  assert.strictEqual(Bike.vel, 0);
});
step(60);
T('coast friction eventually slides to a full stop', () => assert.strictEqual(Bike.vel, 0));
T('no smoke once stopped', () => {
  step(60); // let the pool expire
  assert.strictEqual([...BikeSmoke.life].filter((l) => l > 0).length, 0);
});
switchScene('town', -12, -2, 0); step(2); // simulate a scene switch mid-ride
T('bike + smoke re-home into the scene after a switch', () =>
  assert.ok(Bike.mesh.parent === World.scenes.town.scene && BikeSmoke.pts.parent === World.scenes.town.scene));
key('Space'); step(2); rel('Space'); step(2);
T('final toggle dismounts', () => assert.strictEqual(Player.onBike, false));

console.log('== bike: high gear, pedals & indoors ==');
switchScene('town', -6, 2, -Math.PI / 2); step(2); // west lane, clear to the bridge
key('Space'); step(2); rel('Space'); step(2);
T('mounted for the gear test', () => assert.strictEqual(Player.onBike, true));
T('fresh mount starts in base gear', () => assert.strictEqual(Bike.gear, 'base'));
key('KeyW'); step(40); // ~0.67 s: not yet
T('gear stays base for the first second of straight riding', () =>
  assert.strictEqual(Bike.gear, 'base'));
step(35); // now past one clean second
T('one second of straight-line riding shifts into high gear', () =>
  assert.strictEqual(Bike.gear, 'high'));
T('the pedals spin the other way round now', () => {
  const c0 = Bike.crank.rotation.x;
  step(5);
  assert.ok(Bike.crank.rotation.x > c0, 'crank delta=' + (Bike.crank.rotation.x - c0));
});
Player.mesh.position.set(-6, 0, 2); // back to the clear lane for the top-speed run
step(60); // wind up to the tall top speed
T('high gear tops higher than the base cruise', () =>
  assert.ok(Bike.vel > 10.0 && Bike.vel <= 15.0, 'vel=' + Bike.vel));
T('the rider leans forward while rolling fast', () =>
  assert.ok(Player.mesh.userData.upper.rotation.x > 0.2,
    'lean=' + Player.mesh.userData.upper.rotation.x));
rel('KeyW');
let gearFrames = 0;
while (Bike.vel > 0 && gearFrames < 200) { step(1); gearFrames++; }
T('stopping from high gear takes ~1 s, not 0.5', () =>
  assert.ok(gearFrames > 40 && gearFrames <= 65, 'frames=' + gearFrames));
T('slowing releases the crouch even while the gear stays high', () =>
  assert.ok(Bike.gear === 'high' && Player.mesh.userData.upper.rotation.x < 0.05,
    'gear=' + Bike.gear + ' lean=' + Player.mesh.userData.upper.rotation.x));
Player.mesh.position.set(-6, 0, 2); // clear lane again for the re-wind-up
key('KeyW'); step(130); // wind up in high gear again
T('high gear remains engaged while coasting/stopped', () =>
  assert.strictEqual(Bike.gear, 'high'));
Player.mesh.position.set(-6, 0, 2); // ...and again before the correction flicks
rel('KeyW');
Bike.vel = 3.0; // gentle roll: the flicks can't drift the bike into scenery
key('KeyA'); step(6); rel('KeyA'); step(30); // little correction, then straight
key('KeyD'); step(6); rel('KeyD'); step(30); // a second little correction
T('little corrections here and there keep high gear', () =>
  assert.strictEqual(Bike.gear, 'high'));
T('at a slow roll the rider sits upright despite the gear', () =>
  assert.ok(Player.mesh.userData.upper.rotation.x < 0.05,
    'lean=' + Player.mesh.userData.upper.rotation.x));
rel('KeyW'); step(50); // coast under wipeout speed first: a 15 m/s turn
// would circle straight into the town and end in a ragdoll
T('coasted below wipeout speed', () =>
  assert.ok(Math.abs(Bike.vel) < SPRINT_SPEED, 'vel=' + Bike.vel));
key('KeyA'); step(90); rel('KeyA'); // ~1.5 s of hard turning
T('trying to turn a lot drops back to base gear', () =>
  assert.strictEqual(Bike.gear, 'base'));
step(40);
T('...and the rider straightens back up', () =>
  assert.ok(Player.mesh.userData.upper.rotation.x < 0.05,
    'lean=' + Player.mesh.userData.upper.rotation.x));
rel('KeyW'); step(90); // coast to a halt, then dismount
key('Space'); step(2); rel('Space'); step(2);
T('dismounted', () => assert.strictEqual(Player.onBike, false));
// indoors: entering forces a dismount, mounting is refused
key('Space'); step(2); rel('Space'); step(2);
T('mounted outdoors again', () => assert.strictEqual(Player.onBike, true));
switchScene('cafe1f', 0, -1.4, 0); step(2);
T('going indoors forces the rider off', () =>
  assert.strictEqual(Player.onBike, false));
T('bike despawns indoors', () => assert.ok(!Bike.mesh.parent));
key('Space'); step(3); rel('Space'); step(2);
T('and cannot be mounted indoors', () => assert.strictEqual(Player.onBike, false));
switchScene('town', -12, -2, 0); step(2);
key('Space'); step(3); rel('Space'); step(2);
T('...but again outdoors', () => assert.strictEqual(Player.onBike, true));
key('Space'); step(2); rel('Space'); step(2);

console.log('== bike: cannot hop off above sprint speed ==');
switchScene('town', -6, 2, -Math.PI / 2); step(2); // west lane, clear to the bridge
key('Space'); step(2); rel('Space'); step(2);
key('KeyW'); step(120); rel('KeyW'); // wind up past the sprint speed
T('wound up past sprint speed', () =>
  assert.ok(Math.abs(Bike.vel) > SPRINT_SPEED, 'vel=' + Bike.vel));
key('Space'); step(2); rel('Space'); step(2);
T('at speed the rider cannot hop off', () =>
  assert.strictEqual(Player.onBike, true));
key('KeyS'); step(70); rel('KeyS'); // brake hard (high gear carries more speed)
T('braked below sprint speed', () =>
  assert.ok(Math.abs(Bike.vel) < SPRINT_SPEED, 'vel=' + Bike.vel));
key('Space'); step(2); rel('Space'); step(2);
T('slow enough now, the rider hops off', () =>
  assert.strictEqual(Player.onBike, false));

console.log('== bike: wipeout ragdoll over sprint speed ==');
switchScene('town', -12, -4, Math.PI); step(2); // facing the Kissa Sun wall to the north
key('Space'); step(2); rel('Space'); step(2);
T('mounted for the wipeout run', () => assert.strictEqual(Player.onBike, true));
key('KeyW'); // full throttle into the cafe wall
let wipeFrames = 0;
while (!Bike.crash && wipeFrames < 140) { step(1); wipeFrames++; } // poll: contact frame varies
T('clipping the wall over sprint speed crashes', () => assert.ok(Bike.crash, 'no crash'));
T('the impact rips the helmet off the rider\u2019s head', () =>
  assert.ok(!Player.mesh.userData.helmet.visible));
T('a loose helmet is flung into the street', () =>
  assert.ok(EjectedHelmet.mesh, 'no ejected helmet'));
step(15);
T('the rider tumbles during the ragdoll', () =>
  assert.ok(Math.abs(Player.mesh.rotation.x) > 0.3, 'rot=' + Player.mesh.rotation.x));
T('the ragdoll still runs past the old 1.15 s duration', () =>
  assert.ok(Bike.crash && Bike.crash.t < 3.0, 'crash already over at t=' + (Bike.crash && Bike.crash.t)));
step(90); rel('KeyW');
T('...and is still tumbling 1.75 s in', () => assert.ok(Bike.crash, 'crash ended early'));
let crashGuard = 0;
while (Bike.crash && crashGuard++ < 300) step(1);
rel('KeyW');
T('the bike despawns out of the wipeout', () => {
  assert.strictEqual(Bike.crash, null);
  assert.strictEqual(Player.onBike, false);
  assert.ok(!Bike.mesh.parent);
});
T('the player stands back up', () =>
  assert.ok(Math.abs(Player.mesh.rotation.x) < 0.01 && Math.abs(Player.mesh.rotation.z) < 0.01));
T('the loose helmet settles on the ground nearby', () =>
  assert.ok(EjectedHelmet.mesh && EjectedHelmet.settled, 'helmet not settled'));
Player.mesh.position.set(EjectedHelmet.mesh.position.x, 0, EjectedHelmet.mesh.position.z);
step(2);
T('walking back over it recovers the helmet onto the head', () =>
  assert.ok(!EjectedHelmet.mesh && Player.mesh.userData.helmet.visible));
console.log('== bike: entering a building mid-wipeout stands the rider up ==');
switchScene('town', -12, -4, Math.PI); step(2);
key('Space'); step(2); rel('Space'); step(2);
key('KeyW');
wipeFrames = 0;
while (!Bike.crash && wipeFrames < 140) { step(1); }
rel('KeyW');
T('second wipeout for the door test', () => assert.ok(Bike.crash, 'no crash'));
switchScene('cafe1f', 0, 3.6, Math.PI); step(2);
T('the ragdoll is cancelled on the doorstep', () => assert.strictEqual(Bike.crash, null));
T('the rider is not left tilted', () =>
  assert.ok(Math.abs(Player.mesh.rotation.x) < 0.01 && Math.abs(Player.mesh.rotation.z) < 0.01,
    'rot=' + Player.mesh.rotation.x + '/' + Player.mesh.rotation.z));
T('the rider is not left mid-hop', () =>
  assert.ok(Math.abs(Player.mesh.position.y - Player.baseY) < 0.01));

console.log('== town sign collision ==');
switchScene('town', 2.5, -4.9, Math.PI / 2); step(2); // face the signpost from the west
key('KeyW'); step(50); rel('KeyW');
T('the town name signpost is solid', () =>
  assert.ok(Player.mesh.position.x < 4.0, 'x=' + Player.mesh.position.x.toFixed(2)));

console.log('== collision sanity ==');
switchScene('town', -12, -4, 0); step(2);
key('KeyW'); // walk north into Kissa Sun walls
for (let i = 0; i < 40; i++) { fakeT += 16.7; const q = globalThis.__frames.splice(0); for (const cb of q) cb(); }
rel('KeyW');
T('player blocked by cafe building', () => {
  const p = Player.mesh.position;
  console.log('     pos:', p.x.toFixed(1), p.z.toFixed(1));
  assert.ok(p.z > -8.5, 'should not pass through building, z=' + p.z.toFixed(2));
});


console.log('== errands: sundown fails what is left ==');
Quests.list = [{ id: 't3', kind: 'fetch', item: 'charm', from: 'offerings', label: 'Fetch a blessing charm', state: 'open', clearedAt: 0 }];
Quests.failedDay = 0; // allow the sweep to fire again for this probe
UI.QuestList.render();
GameState.timeMin = QUEST_SUNDOWN - 2;
for (let i = 0; i < 300 && Quests.list[0] && Quests.list[0].state === 'open'; i++) {
  fakeT += 16.7; const q = globalThis.__frames.splice(0); for (const cb of q) cb();
}
T('sundown fails the open errand', () =>
  assert.ok(Quests.list.length === 0 || Quests.list[0].state === 'failed'));
T('failure popup fired', () =>
  assert.ok(/ERRAND FAILED/.test(Quests.lastPopup.text) && Quests.lastPopup.kind === 'fail'));
step(180);
T('the failed row clears from the list', () => assert.strictEqual(Quests.list.length, 0));

console.log('== errands: a new day rolls the list ==');
Quests.list = [{ id: 't4', kind: 'deliver', item: 'coffee', to: 'nurse', label: 'Deliver coffee to the Nurse', state: 'open', clearedAt: 0 }];
sleepAndAdvanceDay();
T('sleeping past sundown fails the leftover errand', () =>
  assert.ok(Quests.lastPopup && /ERRAND FAILED/.test(Quests.lastPopup.text)));
step(180); // the failed leftover row fades out of the list
T('the new day starts with no auto-posted errands', () =>
  assert.strictEqual(Quests.list.length, 0));

console.log('== system menu (Tab) + unstuck ==');
switchScene('town', 0, 0, 0); step(2);
press('Tab');
T('Tab opens the centered menu pop-up', () => assert.strictEqual(UI.Menu.open, true));
T('...and the map stays closed — the map is just a map now', () =>
  assert.strictEqual(UI.Map.open, false));
T('the menu shows the Options button view first', () =>
  assert.strictEqual(UI.Menu.view, 'main'));
press('Tab');
T('Tab closes the menu again', () => assert.strictEqual(UI.Menu.open, false));
press('KeyM');
T('M still opens the plain map', () => assert.strictEqual(UI.Map.open, true));
Player.mesh.position.set(-12, 0, -2); step(3);
T('the arrow follows the player across the map', () =>
  assert.ok(Math.abs(UI.Map.arrow.position.x + 12) < 0.01 &&
    Math.abs(UI.Map.arrow.position.z + 2) < 0.01));
press('KeyM');
T('map closes', () => assert.strictEqual(UI.Map.open, false));
press('Tab'); UI.Menu.showView('options');
T('the options view holds sensitivity + key rebinding', () =>
  assert.strictEqual(UI.Menu.view, 'options'));
UI.Menu.rebind('forward');
T('rebinding listens for the next key', () => assert.strictEqual(UI.Menu.rebinding, 'forward'));
key('KeyJ'); rel('KeyJ');
T('a pressed key rebinds the action', () => assert.strictEqual(Binds.forward, 'KeyJ'));
T('...and the binding is persisted to localStorage', () =>
  assert.strictEqual(JSON.parse(localStorage.getItem('ks_keybinds')).forward, 'KeyJ'));
press('Tab'); // close the menu — gameplay keys only run outside modals
Player.mesh.position.set(0, 0, -2); step(1);
const mz0 = Player.mesh.position.z;
key('KeyJ'); step(20); rel('KeyJ');
T('the new key drives movement', () =>
  assert.ok(Math.abs(Player.mesh.position.z - mz0) > 0.01, 'z stayed ' + Player.mesh.position.z));
const mz1 = Player.mesh.position.z;
key('KeyW'); step(10); rel('KeyW');
T('the old key no longer moves', () =>
  assert.ok(Math.abs(Player.mesh.position.z - mz1) < 1e-9));
press('Tab'); UI.Menu.showView('options'); // reopen for the conflict test
UI.Menu.rebind('forward');
key('KeyM'); rel('KeyM'); // already bound to TOWN MAP
T('a key already bound elsewhere is refused', () => assert.strictEqual(Binds.forward, 'KeyJ'));
key('Escape'); rel('Escape');
T('ESC does nothing — the rebind keeps listening', () =>
  assert.strictEqual(UI.Menu.rebinding, 'forward') &&
  assert.strictEqual(Binds.forward, 'KeyJ'));
T('...and ESC does not close the menu either', () =>
  assert.strictEqual(UI.Menu.open, true));
UI.Menu.cancelRebind(); // in-game that's a second click on the listening key
UI.Menu.resetAll();
T('reset all restores the default binds', () => assert.strictEqual(Binds.forward, 'KeyW'));
UI.Menu.close();
T('the bottom CLOSE button action shuts the menu', () =>
  assert.strictEqual(UI.Menu.open, false));

console.log('== options: audio volume slider ==');
T('volume defaults to 55%', () => assert.strictEqual(VOLUME, 0.55));
setVolume(0.8);
T('setVolume updates readout + slider and persists', () => {
  assert.strictEqual(VOLUME, 0.8);
  assert.strictEqual(localStorage.getItem('ks_volume'), '0.8');
  assert.strictEqual(document.getElementById('vol-val').textContent, '80%');
  assert.strictEqual(document.getElementById('vol-slider').value, '80');
});
setVolume(1.4);
T('setVolume clamps above 100%', () => assert.strictEqual(VOLUME, 1));
setVolume(-0.2);
T('setVolume clamps below 0% (mute)', () => assert.strictEqual(VOLUME, 0));
UI.Menu.showView('options');
T('syncOptions mirrors the persisted volume into the view', () => {
  assert.strictEqual(document.getElementById('vol-slider').value, '0');
  assert.strictEqual(document.getElementById('vol-val').textContent, '0%');
});
setVolume(0.55); // leave the default for later tests
UI.Menu.close();
// UNSTUCK used to be a button in the map panel; it is a key now
switchScene('town', 0, 20, 0); step(2);
press('KeyU'); step(2);
T('UNSTUCK key returns you to Kissa Sun', () =>
  assert.strictEqual(currentSceneName, 'cafe1f'));
T('menu closes cleanly', () => assert.strictEqual(UI.Menu.open, false));

console.log('== river collision ==');
T('rocks mix banks and midstream along the whole river', () => {
  const r = World.riverRocks;
  assert.ok(r && r.length >= 22, 'n=' + (r && r.length));
  const zs = r.map((p) => p[1]);
  assert.ok(Math.min(...zs) < -90 && Math.max(...zs) > 90, 'z span');
  assert.ok(r.some((p) => p[0] < -37), 'west bank rocks');
  assert.ok(r.some((p) => p[0] > -33.3), 'east bank rocks');
  assert.ok(r.some((p) => Math.abs(p[0] + 35) < 1.5), 'midstream rocks');
});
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

console.log('== bike repair shop interior + mechanic ==');
switchScene('town', -8.6, 21.6, 0); step(3);
T('bike shop door prompt is reachable outside', () => {
  assert.ok(focus && focus.label === 'ENTER BIKE SHOP', 'focus=' + (focus && focus.label));
});
press('KeyE');
T('entered the bike shop', () => assert.strictEqual(currentSceneName, 'bikeshop'));
T('town LEAVE spawn puts you back at the shop door', () => {
  const d = (World.doors.bikeshop || []).find((x) => x.label === 'LEAVE');
  assert.ok(d && d.dest === 'town' && Math.abs(d.sx + 8.6) < 0.01 && Math.abs(d.sz - 21.6) < 0.01);
});
Player.mesh.position.set(-1.2, 0, -1.6); step(3);
T('mechanic TALK prompt', () => {
  assert.ok(focus && focus.type === 'npc' && focus.ref.id === 'mechanic', 'focus=' + (focus && focus.label));
});
press('KeyE');
T('mechanic dialogue opens', () => assert.strictEqual(UI.Dialogue.active, true));
T('and insults the player\'s bike-riding skill', () => {
  const txt = UI.Dialogue.lines.join(' ');
  assert.ok(/ride|rides|pedal|riding|wobbl|steer/i.test(txt), 'no riding insult in: ' + txt);
});
closeDialogue();
T('mechanic rocks a dark-haired man bun', () => {
  const l = NPCs.mechanic.look;
  assert.strictEqual(l.hairStyle, 'manbun');
  assert.ok(parseInt(l.hair.slice(1), 16) < 0x222222, 'hair not dark: ' + l.hair);
});
Player.mesh.position.set(0, 0, 4.0); step(2); updateFocus();
T('LEAVE prompt is reachable at the shop door', () => assert.ok(focus && focus.label === 'LEAVE', 'focus=' + (focus && focus.label)));
press('KeyE');
T('back outside the bike shop', () => assert.strictEqual(currentSceneName, 'town'));

console.log('== river runs to the horizon + mountains are solid ==');
T('river water plane runs the full map length (z -200..200)', () => {
  let found = false;
  World.scenes.town.scene.traverse((o) => {
    if (!o.isMesh || o.geometry.type !== 'PlaneGeometry') return;
    const p = o.geometry.parameters;
    if (p.width > 10 && p.width < 11 && p.height > 300) found = true;
  });
  assert.ok(found, 'no horizon-length river plane found');
});
T('river colliders reach the map edge too', () => {
  const cols = World.scenes.town.scene.userData.colliders;
  const spans = cols.filter((c) => c.x1 !== undefined
    && Math.abs((c.x1 + c.x2) / 2 + 35) < 0.01 && c.z2 - c.z1 > 180);
  assert.ok(spans.length >= 2, 'found ' + spans.length + ' long river collider(s)');
});
T('mountain skirts are solid — no clipping into the cone', () => {
  // foothill at (40,-80) r18: its ground-level base edge is z -62; the old
  // 1.4r collider let the player walk inside the visible slope
  switchScene('town', 40, -58, 0); step(2);
  Cam.yaw = 0; // walk north (-Z) straight into the hill
  key('KeyW'); step(120); rel('KeyW');
  const p = Player.mesh.position;
  assert.ok(p.z > -62.5, 'sank into the mountain, z=' + p.z.toFixed(2));
});

console.log('== pointer lock: recapture after dialogue ==');
// stub the pointer-lock API onto the game's canvas object
canvas.requestPointerLock = () => { document.pointerLockElement = canvas; };
document.exitPointerLock = () => { document.pointerLockElement = null; };
document.pointerLockElement = canvas;
UI.Dialogue.active = true; step(1);
T('an open dialogue frees the mouse for UI clicks', () =>
  assert.strictEqual(document.pointerLockElement, null));
UI.Dialogue.active = false; step(1);
T('finishing the dialogue recaptures the mouse', () =>
  assert.strictEqual(document.pointerLockElement, canvas));
delete document.exitPointerLock;

console.log('== mouse sens range ==');
T('look sens clamps to 0.25..2 with 1.0 default', () => {
  setLookSens(1);
  assert.strictEqual(LOOK_SENS, 1);
  setLookSens(10); assert.strictEqual(LOOK_SENS, 2);
  setLookSens(0.001); assert.strictEqual(LOOK_SENS, 0.25);
  setLookSens(1.5); assert.strictEqual(LOOK_SENS, 1.5);
  setLookSens(1); // leave it at the default
});

console.log('== debug menu (~) ==');
switchScene('town', -12, -2, 0); step(2);
press('Backquote');
T('~ opens the debug menu', () => assert.strictEqual(UI.Debug.open, true));
const dpx = Player.mesh.position.x, dpz = Player.mesh.position.z;
key('KeyW'); step(20); rel('KeyW');
T('player is frozen while the menu is open', () => {
  assert.strictEqual(Player.mesh.position.x, dpx);
  assert.strictEqual(Player.mesh.position.z, dpz);
});
const t0 = GameState.timeMin; step(30);
T('the town clock is paused while the menu is open', () =>
  assert.strictEqual(GameState.timeMin, t0));
press('KeyM');
T('gameplay keys are swallowed while the menu is open', () =>
  assert.strictEqual(UI.Map.open, false));
UI.Debug.setTime(22 * 60);
step(2);
T('setting the time drives the lighting rig (night)', () =>
  assert.ok(SkyState.nightF > 0.5, 'nightF=' + SkyState.nightF));
UI.Debug.setTime(12 * 60);
step(2);
T('...and back to noon', () => assert.ok(SkyState.nightF < 0.2, 'nightF=' + SkyState.nightF));
UI.Debug.setTime(-60);
T('times wrap around the 24 h clock', () => assert.strictEqual(GameState.timeMin, 1380));
press('Backquote');
T('~ closes the debug menu', () => assert.strictEqual(UI.Debug.open, false));
key('KeyW'); step(20); rel('KeyW');
T('player moves again after closing', () =>
  assert.ok(Math.abs(Player.mesh.position.x - dpx) + Math.abs(Player.mesh.position.z - dpz) > 0.01));
step(10);
T('clock runs again after closing', () => assert.ok(GameState.timeMin !== 1380));

console.log(fails.length ? '\nFAILURES: ' + fails.join(', ') : '\nALL EXTENDED TESTS PASSED');
process.exit(fails.length ? 1 : 0);
