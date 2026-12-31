import assert from 'node:assert/strict';
import { cruises, cruisePose, trainPose, rail, BUS } from '../src/transit.js';
import { Traffic, reseed } from '../src/traffic.js';
import { ObstacleGrid } from '../src/physics.js';
import { riverSd, edges } from '../src/roads.js';

// Check a whole trip, including the wrap used for the trail behind a launch.
for(const route of cruises) {
  const period=(4*route.l+2*Math.PI*route.r)/route.speed;
  let prev=cruisePose(route,-.1,{});
  for(let t=0;t<period+.1;t+=.1) {
    const p=cruisePose(route,t,{});
    const dx=p.x-prev.x,dz=p.z-prev.z;
    assert(Math.abs(Math.hypot(dx,dz)-.1*route.speed)<.001);
    assert(dx*p.s-dz*p.c > .099*route.speed);
    assert(riverSd(p.x,p.z)<-12,'launch too close to bank');
    prev=p;
  }
}
for(const t of [18,20,24.99]) assert.equal(trainPose(t,{}).x,rail.east);
for(const t of [61,64,67.99]) assert.equal(trainPose(t,{}).x,rail.west);
for(let t=0;t<86;t+=.5) {
  const p=trainPose(t,{}), q=trainPose(t+.5,{});
  assert.equal(p.z,rail.z);
  assert(p.x>=rail.west && p.x<=rail.east && Math.abs(p.x-q.x)<9);
}

const remote={x:2000,z:2000,h:0,vx:0,vz:0,hx:1,hz:2};
reseed(1988);
const obs=new ObstacleGrid(), traffic=new Traffic({obs});
traffic.density=2;
let bus;
for(let i=0;i<30 && !bus;i++) {
  traffic.fill({...remote,x:-1100,z:-160},{});
  bus=traffic.cars.find(c=>c.active && c.bus);
}
assert(bus && bus.mass===BUS.mass);
assert.equal(traffic.cars.filter(c=>c.active && c.bus).length,1);
// Advance more than a full circuit, including all the radial junctions.
for(let s=0;s<9200;s+=8) {
  bus.t+=8;
  traffic.advance(bus);
  for(const path of bus.seg) {
    if(path.curve) assert(path.nextE.ring);
    else assert(path.e.ring && path.off===10.5);
  }
}
console.log('Four launch routes, train stops and express bus ring circuit passed');

// An empty, straight part of a real city road. Exercise the same drive and
// look-ahead methods used each frame, then repeat with traffic in the way.
traffic.clear();
const c=traffic.cars.find(q=>!q.bus);
const road=edges.find(e=>e.name==='Sokolská' && e.len>240);
Object.assign(c,{active:true,hx:.9,hz:2.26,v:8,t:0,life:5,state:0});
c.seg[0].lane(road,1,road.w/4,44);
traffic.plan(c,1);traffic.plan(c,2);traffic.pose(c,1);
const observer={...remote,x:c.x+80,z:c.z+30};
assert(traffic.tryPark(c,observer),'empty bay');
const stop=c.park.stop, gap=c.park.offset;
const lane=c.seg[0].at(stop,0,{});
const passing={...remote,x:lane.x,z:lane.z,h:Math.atan2(lane.tx,-lane.tz),vx:lane.tx*9,vz:lane.tz*9};
c.park=null;
assert.equal(traffic.tryPark(c,passing),false,'wait if a car is passing');
assert(traffic.tryPark(c,observer));
for(let i=0;i<320 && c.t<stop;i++) traffic.drive(c,1/30,observer);
assert.equal(c.v,0);
assert.ok(Math.abs(Math.hypot(c.x-lane.x,c.z-lane.z)-gap)<.01);
for(let i=0;i<330;i++) traffic.drive(c,1/30,passing);
assert.equal(c.t,stop,'remain at kerb when exit blocked');
for(let i=0;i<220;i++) traffic.drive(c,1/30,observer);
assert(c.t>stop+14 && !c.park && c.v>3,'rejoin traffic');
const onRoad=c.seg[0].at(c.t,0,{});
assert(Math.hypot(c.x-onRoad.x,c.z-onRoad.z)<.01);
assert(traffic.tryPark(c,observer));
const parked=c.seg[0].at(c.park.stop,c.park.offset,{});
c.bump(10,0,c.x,c.z);
assert.equal(c.park,null,'collision cancels pull-in');
obs.box(parked.x,parked.z,1,2,0);
c.state=0;
assert.equal(traffic.tryPark(c,observer),false,'occupied bay');
console.log('Kerbside pull-in, wait, merge, collision cancellation and occupied bay passed');
