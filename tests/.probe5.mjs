const sc = World.scenes.town.scene;
const obbs = sc.userData.colliders.filter((c) => c.obb);
console.log('obb count:', obbs.length);
const h = obbs.find((c) => c.ox === 5 && c.oz === -79);
console.log('house obb:', JSON.stringify(h));
const p = new THREE.Vector3(5.233, 0, -77.605);
resolveCollisions(sc, p, Player.radius);
console.log('after resolve:', p.x.toFixed(3), p.z.toFixed(3));
