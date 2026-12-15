const sc = World.scenes.town.scene;
const pts = sc.children.filter((o) => o.type === 'Points');
let n = 0, inRiver = 0, yok = 0;
for (const p of pts) {
  const a = p.geometry.attributes.position.array;
  n += a.length / 3;
  for (let i = 0; i < a.length; i += 3) {
    if (a[i] > -40.3 && a[i] < -29.7) inRiver++;
    if (a[i + 1] > 0.05 && a[i + 1] < 0.5) yok++;
  }
}
console.log('POINT SYSTEMS:', pts.length, 'PARTICLES:', n, 'in river band:', inRiver, 'at foam height:', yok);
const anim = World.animated.length;
console.log('animated entries:', anim);
