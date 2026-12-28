// Sweep every façade in the actual shipped tiles, including cold-load and
// eviction behaviour. No browser, network service or GPU required.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { city, readMap } from '../src/mapdata.js';

if (process.env.THREE_DIR) {
  const url=pathToFileURL(resolve(process.env.THREE_DIR,'build/three.module.js')).href;
  registerHooks({ resolve(name,context,next) {
    return name==='three' ? {shortCircuit:true,url} : next(name,context);
  } });
}
const { World }=await import('../src/world.js');
const { buildLandmarks }=await import('../src/landmarks.js');
const { buildBridges }=await import('../src/bridges.js');
const { profile }=await import('../src/frontage.js');
const { houses, fixtures, rows }=city.streetscape;
assert.equal(houses.length,city.skyline.length);
assert(fixtures.length>2500 && rows.length>700);
const world=new World(), stream=world.stream;
world.mats={shell:null};
world.keep=true;
for (const _ of buildLandmarks(world)) {}
buildBridges(world);
for (const b of world.tiles.landmark.values()) {
  assert.equal(b.stack.length,0);
  assert(b.P.subarray(0,b.n*3).every(Number.isFinite));
}
let walls=0,plates=0,cells=0;
function check(mesh) {
  const {attributes,index}=mesh.geometry;
  const sphere=mesh.geometry.boundingSphere.clone(), box=mesh.geometry.boundingBox.clone();
  mesh.geometry.computeBoundingSphere();
  mesh.geometry.computeBoundingBox();
  assert(box.equals(mesh.geometry.boundingBox));
  assert(sphere.equals(mesh.geometry.boundingSphere));
  assert(attributes.position.array.every(Number.isFinite));
  assert(attributes.uv.array.every(Number.isFinite));
  assert(index.array.every(i=>i<attributes.position.count));
  assert(index.count>0 && index.count%3===0);
}
for (const key of city.tiles) {
  const data=await readMap('blocks/'+key);
  for (const [index,[ring]] of data) {
    const info=houses[index], h=city.skyline[index];
    const p=profile(h,info);
    assert(p.eave>p.base && p.roof>=0 && Number.isInteger(p.tint));
    assert.deepEqual(p,profile(h,info));
    let previous=-1;
    for (const [i,red,blue,at] of info[3]) {
      assert(i>previous && i<ring.length);
      previous=i;
      if (red) {
        assert.match(red,/^[0-9]+$/);
        assert.match(blue,/^[0-9]+[a-z]?$/);
        assert(at>=0 && at<=1);
      }
    }
  }
  const tile={};
  for (const _ of stream.build(tile,data)) {}
  if (!tile.detail) continue;
  check(tile.detail);
  for (const c of tile.cells) {
    for (const _ of stream.decorate(c)) {}
    check(c.detail);
    cells++;
    walls+=c.walls.length;
    plates+=c.walls.filter(f=>f.red).length;
    stream.discard(c);
  }
  stream.discard(tile);
  assert.equal(world.group.children.length,0);
}
assert(walls>10000 && plates>5500);
stream.add('10-4',{visible:true});
const tile=stream.tiles[0];
await stream.prime(tile.x,tile.z);
stream.update(tile.x,tile.z,1);
assert(tile.detail.visible && !tile.mesh.visible && tile.cells.some(c=>c.detail?.visible));
stream.update(tile.x+810,tile.z,1);
assert(!tile.detail && !tile.cells && tile.mesh.visible);
assert.equal(world.group.children.length,0);
console.log({walls,plates,cells,fixtures:fixtures.length});
