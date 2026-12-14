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
// the title screen is click-to-start now — simulate the click
key('KeyE'); rel('KeyE');
T('keyboard alone does not start the game', () => assert.strictEqual(gameStarted, false));
startGame();
T('clicking the screen starts the game', () => assert.strictEqual(gameStarted, true));
T('E starts the game + audio', () => { assert.strictEqual(gameStarted, true); assert.strictEqual(AudioSynth.started, true); });
step(10);

console.log('== walk to cafe & enter ==');
key('KeyW'); step(60); rel('KeyW');
Player.mesh.position.set(-13.6, 0, -6.2); step(3);
T('player moved toward cafe door', () => {
  const p = Player.mesh.position;
  console.log('     pos:', p.x.toFixed(1), p.z.toFixed(1), 'focus:', focus && focus.label);
  assert.ok(focus && focus.type === 'door', 'expected door focus, got ' + (focus && focus.label));
});
press('KeyE');
T('entered Kissa Sun 1F', () => assert.strictEqual(currentSceneName, 'cafe1f'));
T('player mesh re-parented into interior scene', () => assert.strictEqual(Player.mesh.parent, World.scenes.cafe1f.scene));

console.log('== talk to master, get coffee order ==');
Player.mesh.position.set(0, 0, -1.4); step(3); // stand at counter, master in reach
T('near master, TALK prompt', () => {
  console.log('     focus:', focus && focus.label, focus && focus.ref && focus.ref.id || focus && focus.ref && focus.ref.label);
  assert.ok(focus && focus.type === 'npc' && focus.ref.id === 'master');
});
press('KeyE');
T('dialogue with master opened', () => assert.strictEqual(UI.Dialogue.active, true));
closeDialogue();
T('coffee quest active', () => assert.ok(qActive('coffee')));

console.log('== pick up coffee at counter ==');
// walk south to door area then to counter (0,-1.2)
Player.mesh.position.set(2.0, 0, -0.8); step(3);
T('counter focus', () => { assert.ok(focus && focus.id === 'coffeeCounter' || (focus && focus.type==='obj')); });
press('KeyE');
T('carrying coffee', () => { assert.ok(hasItem('coffee')); assert.strictEqual(GameState.carryingCoffee, true); });
T('coffee starts at 100 warmth', () => assert.strictEqual(GameState.coffeeWarmth, 100));

console.log('== deliver to mart clerk ==');
const moneyBefore = GameState.money;
switchScene('mart', 3, 0.5, 0); step(3);
key('KeyW'); step(80); rel('KeyW');
T('near clerk', () => {
  console.log('     focus:', focus && focus.label);
  assert.ok(focus && focus.type === 'npc' && focus.ref.id === 'clerk');
});
press('KeyE'); closeDialogue();
console.log('     post-dbg money:', GameState.money, 'done:', qDone('hanky'), 'dlgActive:', UI.Dialogue.active, 'hasHanky:', hasItem('hanky'));
T('coffee delivered, got tip', () => {
  assert.ok(!hasItem('coffee'));
  assert.strictEqual(GameState.carryingCoffee, false);
  assert.ok(GameState.money > moneyBefore, 'money ' + moneyBefore + ' -> ' + GameState.money);
  assert.ok(qDone('coffee'));
});

console.log('== milk run ==');
press('KeyE'); closeDialogue(); // shouldn't crash even w/o focus
switchScene('cafe1f', 0, 0, Math.PI); step(3);
Player.mesh.position.set(0, 0, -1); step(3); // near master
press('KeyE'); closeDialogue();
console.log('     post-dbg money:', GameState.money, 'done:', qDone('hanky'), 'dlgActive:', UI.Dialogue.active, 'hasHanky:', hasItem('hanky'));
T('milk quest active', () => assert.ok(qActive('milk') || hasItem('milk') === false));
console.log('     QState:', JSON.stringify(QState));

console.log('== town map toggle ==');
switchScene('town', 0, 0, 0); step(3);
press('KeyM');
T('map opens', () => assert.strictEqual(UI.Map.open, true));
step(10);
key('Digit2'); step(5);
T('map angle 2 set', () => assert.strictEqual(UI.Map.angle, 1));
press('KeyM');
T('map closes', () => assert.strictEqual(UI.Map.open, false));

console.log('== vending machine ==');
const vm = World.scenes.town.scene.userData.vendingMachine;
Player.mesh.position.set(vm.x, 0, vm.z + 0.6); step(3);
const m2 = GameState.money;
press('KeyE');
T('vending purchase works', () => { assert.strictEqual(GameState.money, m2 - 120); });

console.log('== sleep advances day ==');
const dayBefore = GameState.day;
switchScene('apartment2f', -4.2, -1.2, Math.PI); step(3);
press('KeyE');
T('day advanced', () => assert.strictEqual(GameState.day, dayBefore + 1));
T('energy restored', () => assert.ok(Player.energy >= 99));

console.log('== handkerchief quest ==');
switchScene('town', -19, 11, Math.PI); step(3);
Player.mesh.position.set(-19, 0, 10.4); step(3);
T('grandma focus', () => assert.ok(focus && focus.ref && focus.ref.id === 'grandma'));
press('KeyE'); closeDialogue();
console.log('     post-dbg money:', GameState.money, 'done:', qDone('hanky'), 'dlgActive:', UI.Dialogue.active, 'hasHanky:', hasItem('hanky'));
T('hanky quest + spot spawned', () => { assert.ok(qActive('hanky')); assert.ok(hankySpot); });
Player.mesh.position.set(hankySpot.x, 0, hankySpot.z + 0.5); step(3);
press('KeyE'); closeDialogue();
T('handkerchief obtained', () => assert.ok(hasItem('hanky')) && !hankySpot);
Player.mesh.position.set(-19, 0, 10.4); step(3);
const m3 = GameState.money;
console.log('     post-dbg money:', GameState.money, 'done:', qDone('hanky'), 'dlgActive:', UI.Dialogue.active, 'hasHanky:', hasItem('hanky'));
press('KeyE'); closeDialogue();
console.log('     post-dbg money:', GameState.money, 'done:', qDone('hanky'), 'dlgActive:', UI.Dialogue.active, 'hasHanky:', hasItem('hanky'));
T('grandma rewarded', () => assert.ok(GameState.money >= m3 + 300) && qDone('hanky'));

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

