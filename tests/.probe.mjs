// --- probe: boxes on roads, tree canopies in buildings / on roads ---
const town = World.scenes.town.scene;
const roads = [
  ['Cafe St', -68, 65, -4, 4],
  ['Station Rd', -4, 4, -72, 52],
  ['West Rd', -60, -52, -43, 43],
  ['North Lane', -26, 4, -34, -26],
  ['South Rd', -26, 46, 36, 44],
  ['bridge', -43, -27, -8.8, 8.8],
];
const rings = [[-68, 0, 8.5], [65, 0, 8.5], [-56, -43, 8.5], [-56, 43, 8.5], [0, -72, 8.5], [0, 52, 8.5], [46, 40, 8.5]];
const bLabels = ['Kissa Sun', 'Post Office', 'Sento', 'Koban', 'Clinic', 'Mart', 'Town Hall', 'Station', 'Shrine'];
const v = new THREE.Vector3();
town.traverse((o) => {
  if (!o.isMesh || !o.geometry) return;
  o.getWorldPosition(v);
  if (o.geometry.type === 'BoxGeometry') {
    const p = o.geometry.parameters;
    if (p.width >= 2 && p.depth >= 2) {
      for (const [n, x1, x2, z1, z2] of roads)
        if (v.x > x1 && v.x < x2 && v.z > z1 && v.z < z2)
          console.log('BOX ON ROAD |', n, v.x.toFixed(1), v.z.toFixed(1), p.width, p.depth);
      for (const [rx, rz, rr] of rings)
        if (Math.hypot(v.x - rx, v.z - rz) < rr)
          console.log('BOX ON RING |', rx, rz, v.x.toFixed(1), v.z.toFixed(1));
    }
  } else if (o.geometry.type === 'IcosahedronGeometry') {
    for (const [n, x1, x2, z1, z2] of roads)
      if (v.x > x1 && v.x < x2 && v.z > z1 && v.z < z2)
        console.log('TREE ON ROAD |', n, v.x.toFixed(1), v.z.toFixed(1));
    for (const [rx, rz, rr] of rings)
      if (Math.hypot(v.x - rx, v.z - rz) < rr)
        console.log('TREE ON RING |', rx, rz, v.x.toFixed(1), v.z.toFixed(1));
    for (const r of World.mapRects) {
      const isB = bLabels.includes(r.label) || r.c === '#a89878';
      if (isB && v.x > r.x - r.w / 2 && v.x < r.x + r.w / 2 && v.z > r.z - r.d / 2 && v.z < r.z + r.d / 2)
        console.log('TREE IN BUILDING |', r.label || r.c, v.x.toFixed(1), v.z.toFixed(1));
    }
  }
});
console.log('PROBE DONE');
