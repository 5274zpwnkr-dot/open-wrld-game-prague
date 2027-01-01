// node tools/test-streets.mjs
import assert from 'node:assert/strict';
import { nodes, edges, ROADS, nodeByName } from '../src/roads.js';
import { oldStreets } from '../src/oldtown.js';
import { roadPoint } from '../src/navigation.js';

const namesAt=id=>nodes[nodeByName[id]].ends.map(k=>edges[k.e].name);
for(const r of ROADS) {
  if(r.names) assert.equal(r.names.length,r.path.filter(p=>typeof p==='string').length-1,r.n);
}
for(const [id,street,cross] of [
  ['E3','Karlova','Karlův most'], ['LIL','Karlova','Liliová'],
  ['K1','Karlova','Husova'], ['JIL','Karlova','Jilská'],
  ['VP2','Kaprova','Valentinská'], ['K2','Kaprova','Žatecká'],
  ['SP','Široká','Pařížská'], ['SM1','Široká','Maiselova'],
  ['MIL','Dušní','Dvořákovo nábřeží'], ['RYB','Rybná','Dlouhá'],
  ['ML','Melantrichova','Na Můstku'], ['ZEL','Železná','Rytířská'],
  ['NAP','Betlémská','Smetanovo nábřeží'], ['DIV','Karoliny Světlé','Národní']
]) {
  const names=namesAt(id);
  assert.ok(names.includes(street) && names.includes(cross),street+' × '+cross);
}

for(const [x,z,name] of [
  [0,766,'Rašínovo nábřeží'],[-63,420,'Masarykovo nábřeží'],
  [-89,173,'Smetanovo nábřeží'],[-50,-93,'Křižovnická'],
  [54,-290,'17. listopadu'],[391,-349,'Dvořákovo nábřeží'],
  [707,-355,'nábřeží Ludvíka Svobody'],[54,-25,'Karlova']
]) assert.equal(roadPoint(x,z).name,name);

// Crossing centrelines should have a common junction. Without one the
// pavement can block an apparent turn, and GPS and traffic cannot use it.
const side=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(c.x-a.x)*(b.z-a.z);
const points=edges.map(e=>Array.from(e.x,(x,i)=>({x,z:e.z[i],y:e.y[i]})));
for(const e of edges) {
  if(!oldStreets.includes(e.road)) continue;
  const p=points[e.id];
  for(const other of edges) {
    if(e===other) continue;
    const q=points[other.id];
    for(let i=1;i<p.length;i++) for(let j=1;j<q.length;j++) {
      const a=p[i-1], b=p[i], c=q[j-1], d=q[j];
      if(Math.abs(a.y-c.y)>4 || side(a,b,c)*side(a,b,d)>=0) continue;
      assert.ok(side(c,d,a)*side(c,d,b)>=0,e.name+' cuts across '+other.name);
    }
  }
}
console.log('Old Town junctions, GPS street names and street crossings passed');
