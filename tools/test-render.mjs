// Run with Node. The browser needs no testing dependencies.
import assert from 'node:assert/strict';
import { LAYERS, T } from '../src/layers.js';
import { MAP_SIZE as N, packSurface } from '../src/surfaces.js';
import { prepareDetail, updateDetail } from '../src/detail.js';

const stride=4*N*N, maps=new Uint8Array(stride*LAYERS.length);
assert.ok(maps.length*4/3 < 4*1024*1024); // include mip levels
const size=N*4, image=new Uint8Array(size*size*4).fill(255);
const read=(layer,x,y)=>maps.subarray(layer*stride+4*(y*N+x),layer*stride+4*(y*N+x+1));
for(const layer of [T.plain,T.asphalt,T.gold,T.metal]) packSurface(maps,layer,image,size);
assert.deepEqual([...read(T.plain,0,0)],[128,128,204,0]);
assert.ok(read(T.gold,0,0)[3]>220 && read(T.metal,0,0)[3]>170);
assert.ok(read(T.asphalt,0,0)[2]>read(T.gold,0,0)[2]);

// A dark glass pane at canvas top left becomes a recess at texture top
// left. Its slope wraps into the neighbouring repeat on both axes.
for(let y=0;y<4;y++) image.fill(0,y*size*4,y*size*4+16);
packSurface(maps,T.shopA,image,size);
const pane=read(T.shopA,0,N-1);
assert.ok(pane[2]<55 && pane[3]===0);
assert.ok(read(T.shopA,0,0)[2]>150);
assert.ok(read(T.shopA,1,N-1)[0]<128 && read(T.shopA,N-1,N-1)[0]>128);
assert.ok(read(T.shopA,0,0)[1]<128 && read(T.shopA,0,N-2)[1]>128);
console.log('Packed surface maps, orientation, repeat seams and mip budget passed');

// Two parts sharing a tile. The arch should retire before the main facade,
// reappear on return and not flicker on the range threshold.
const mesh={
  attributes:{position:{array:new Float32Array([0,0,0, 1,0,0, 0,1,0])}},
  index:{array:new Uint16Array([0,1,2,2,1,0]),count:6,
    onUpload(){},clearUpdateRanges(){},addUpdateRange(){}},
  setDrawRange(start,count){this.count=count;}
};
const state=prepareDetail(mesh,[0,3],new Set([3]));
for(const [x,count] of [[100,0],[61,3],[40,6],[44,6],[49,3],[0,6]]) {
  updateDetail(mesh,state,x,0,80);
  assert.equal(mesh.count,count);
}
assert.deepEqual([...mesh.index.array],[0,1,2,2,1,0]);
console.log('Close facade detail range, hysteresis and index restoration passed');
