const bhOf = { 'Kissa Sun': 6.6, 'Town Hall': 6.2, 'Sento': 5.6, 'Post Office': 5.4, 'Mart': 4.8, 'Koban': 4.6, 'Clinic': 4.6, 'Station': 4.4 };
const b = World.mapRects.filter((r) => r.c === '#a89878' || bhOf[r.label]);
console.log('BUILDINGS WIRED:', b.length, 'houses:', b.filter((r) => r.c === '#a89878').length);
const sc = World.scenes.town.scene;
console.log('LINES IN TOWN:', sc.children.filter((o) => o.type === 'Line').length);
