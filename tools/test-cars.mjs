// Node checks for player-car handling, damage and procedural sound.
import assert from 'node:assert/strict';
import { Car, SPECS, FLAT } from '../src/physics.js';
import { engineLoop } from '../src/audio.js';

const gas = {gas:1,brake:0,hand:0,steer:0};
const idle = {...gas,gas:0};
const samples = new Set();

for (const spec of Object.values(SPECS)) {
  const car = new Car(spec);
  car.place(0,0,0,FLAT);
  for (let i=0;i<120;i++) car.step(gas,FLAT);
  if (spec.id==='gt3') assert.equal(car.boost,0);
  else assert.ok(car.boost>.6);
  for (let i=0;i<90;i++) car.step(idle,FLAT);
  assert.ok(car.boost<.01);

  // The straight edge runs between the two axles.
  const mixed = {...FLAT,freeRoam:true,height(x,z,q) {
    q.rsd=q.sd=-z;
    return 0;
  }};
  car.place(0,0,0,mixed);
  assert.equal(car.frontGrip,.56);
  assert.equal(car.rearGrip,1);
  car.place(0,0,Math.PI,mixed);
  assert.equal(car.frontGrip,1);
  assert.equal(car.rearGrip,.56);
  for (const front of [true,false]) {
    car.place(0,0,0,FLAT);
    // Raise just one axle beyond suspension travel.
    car.corners.fill(1,front?0:2,front?2:4);
    car.ground(FLAT,false);
    assert.equal(car.frontGrip,front?0:1);
    assert.equal(car.rearGrip,front?1:0);
    car.gPitch=0; // Isolate tyre force from gravity on the tilted body.
    car.step(gas,FLAT);
    const driven = front ? spec.front<1 : spec.front>0;
    assert.ok(Number.isFinite(car.u) && (driven ? car.u>0 : car.u===0));
  }
  car.place(0,0,0,FLAT);
  car.u=1;
  car.corners.fill(1);
  car.ground(FLAT,false);
  car.step({...gas,steer:1},FLAT);
  assert.equal(car.r,0);
  assert.equal(car.v,0);

  const nose = (speed,mass=0) => {
    car.place(0,0,Math.PI/2,FLAT);
    car.u=speed;
    car.push(car.cOff,0,-1,0,.01,0,0,mass,null);
  };
  nose(.4);
  assert.equal(car.damage.marks.length,0);
  nose(8,spec.mass);
  const mild=car.damage.marks[0];
  assert.ok(mild.z < -spec.len/2+.02 && mild.nz>.99 && mild.depth>0);
  car.damage.clear();
  nose(8);
  const hard=car.damage.marks[0], depth=hard.depth;
  assert.ok(depth>mild.depth);
  nose(5);
  assert.equal(car.damage.marks.length,1);
  assert.ok(hard.depth>depth);
  car.place(0,0,0,FLAT);
  car.u=-6;
  car.push(0,car.cOff,0,-1,.01,0,0,0,null);
  assert.ok(car.damage.marks[1].z>0 && car.damage.marks[1].nz===-1);
  car.setSpec(spec.id==='golf'?SPECS.rs6:SPECS.golf);
  assert.equal(car.damage.marks.length,0);
  car.setSpec(spec);
  assert.equal(car.damage.marks.length,2);
  car.damage.clear();
  assert.equal(car.damage.marks.length,0);
  const wave=engineLoop(spec.id,3600);
  assert.ok(wave.every(Number.isFinite) && wave.some(v=>Math.abs(v)>.01));
  samples.add(wave.slice(0,128).join());
  console.log(spec.id,'axle contact, boost, impacts, repair and engine passed');
}
assert.equal(samples.size,3);
