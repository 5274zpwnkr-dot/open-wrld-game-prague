// Exercise the shipped files, including their decompression and ID references.
import assert from 'node:assert/strict';
import { readMap } from '../src/mapdata.js';
import * as R from '../src/roads.js';

const { city, edges, nodes } = R;
assert(city);
assert.deepEqual(city.bounds,[2112,1584]);
assert.equal(city.tile,264);
assert.equal(city.land.cover.length,352*264);
assert.equal(city.land.heights.length,353*265);
assert(city.stops.length >= 100 && city.tracks.length >= 400 && city.parks.length > 800);

const reached = new Set([0]);
for (const id of reached) {
  for (const { e } of nodes[id].ends) {
    reached.add(edges[e].a); reached.add(edges[e].b);
  }
}
assert.equal(reached.size,nodes.length,'Disconnected street fragment');
const q = {};
let metres=0, samples=0;
const start=performance.now();
for (const e of edges) {
  assert(e.len>0 && e.w>0);
  metres+=e.len;
  for (let i=0; i<e.n; i++) {
    R.query(e.x[i],e.z[i],q);
    assert(q.sd<0 && q.edge>=0 && Number.isFinite(q.y),e.name);
    assert(Math.abs(q.y-e.y[i])<.001);
    samples++;
  }
}
assert(metres>180000 && metres<195000);
console.log(edges.length, 'streets and segments,', Math.round(metres), 'metres,',
            samples, 'surface checks in', Math.round(performance.now()-start), 'ms');

for (const [x,z,name] of [
  [799,-499,'Staroměstské náměstí'],[730,910,'Karlovo náměstí'],[1340,275,'Václavské náměstí'],
  [-477,-540,'Malostranské náměstí'],[-740,-922,'Hradčany'],[638,-829,'Josefov'],
  [243,-98,'Staré Město'],[311,587,'Nové Město'],[-433,-397,'Malá Strana']
]) assert.equal(R.areaName(x,z),name);

for (const [x,z,heading,name] of [
  [245,-101,0,'Smetanovo nábřeží'], [627,-818,156,'Pařížská'], [-433,-397,350,'Karmelitská'],
  [-805,-610,270,'Nerudova'], [1077,-14,315,'Václavské náměstí'], [727,987,10,'Karlovo náměstí'],
  [120,-380,283,'Karlův most'], [-715,-1159,78,'Mariánské hradby']
]) {
  const pos=R.closest(x,z,heading*Math.PI/180,{});
  assert.equal(edges[pos.edge].name,name);
  assert(R.query(pos.x,pos.z,q).sd < -1);
  if (edges[pos.edge].road.oneway) assert.equal(pos.dir,1);
}
assert(R.terrain(-675,-874) - R.terrain(73,-392)>45);
assert(Math.abs(R.terrain(-805,-610)-R.terrain(-805,-608))<.2);
assert(R.riverSd(73,-392)<10);
const bridge=city.bridges.find(([name])=>name==='Karlův most');
const [,width,axis] = bridge;
const length=axis.slice(1).reduce((sum,[x,z],i)=>sum+Math.hypot(x-axis[i][0],z-axis[i][1]),0);
assert(width>9 && width<12 && length>490 && length<535);

const covered = new Set();
for (const key of city.tiles) {
  const blocks=await readMap('blocks/'+key);
  for (const [index,rings] of blocks) {
    assert(!covered.has(index));
    covered.add(index);
    const [,x,z]=city.skyline[index];
    assert.equal(key,Math.floor((x+2112)/264)+'-'+Math.floor((z+1584)/264));
    for (const ring of rings) assert(ring.length>=3);
  }
}
assert.equal(covered.size,city.skyline.length);
console.log(city.tiles.length, 'blocks,',covered.size,'building outlines, all starting points and places passed');
