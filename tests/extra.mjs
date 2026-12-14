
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

console.log(fails.length ? '\nFAILURES: ' + fails.join(', ') : '\nALL EXTENDED TESTS PASSED');
process.exit(fails.length ? 1 : 0);
