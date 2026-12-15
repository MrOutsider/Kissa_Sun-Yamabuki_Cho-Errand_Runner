const town = World.scenes.town.scene;
const v = new THREE.Vector3();
town.traverse((o) => {
  if (!o.isMesh || !o.geometry) return;
  if (o.geometry.type !== 'BoxGeometry') return;
  const p = o.geometry.parameters;
  o.getWorldPosition(v);
  if (v.x > -60 && v.x < -45 && v.z > -45 && v.z < 0 && p.width > 1)
    console.log('BOX', v.x.toFixed(1), v.z.toFixed(1), 'size', p.width, p.height, p.depth, o.material && o.material.color ? o.material.color.getHexString() : o.material.type);
});
console.log('PROBE2 DONE');
