// Integration of the street clock, car controllers, rail vehicles and walkers.
import assert from 'node:assert/strict';
import { Traffic } from '../src/traffic.js';
import { approaches, CYCLE, WALK, makeTrams, phase, signal } from '../src/mobility.js';
import { makeWalkers, walk } from '../src/streetlife.js';
import { nodes } from '../src/roads.js';

const dt=1/30, player={x:1700,z:1700,h:0,vx:0,vz:0,hx:.9,hz:2};
const traffic=new Traffic({});
const controlled=new Set(approaches.map(a=>a.node));
for(const id of controlled) {
  const arms=approaches.filter(a=>a.node===id);
  for(let i=0;i<32*10;i++) {
    const green=arms.filter(a=>signal(a,i/10)==='green');
    assert(new Set(green.map(a=>a.group)).size<=1);
    if(phase(arms[0],i/10)>=WALK) assert.equal(green.length,0);
  }
  for(const a of arms) {
    // Start just after red. No lead car or tram should influence this stop.
    const T=new Traffic({}), c=T.cars[0];
    T.trams.length=0;
    c.active=true; c.seg[0].lane(a.e,a.dir,a.e.w/4,a.line-32*a.dir);
    T.plan(c,1); T.plan(c,2); c.v=10; T.pose(c,1);
    T.time=CYCLE-a.offset+10+a.group*11;
    for(let i=0;i<200;i++) {
      T.time+=dt; T.drive(c,dt,player);
      assert(c.t+c.hz<=32.001,'Crossed red at '+nodes[id].id);
    }
    assert(c.v<.4 && c.t>24 && c.why==='light','Did not brake at '+nodes[id].id);
    T.time=CYCLE-a.offset+a.group*11;
    for(let i=0;i<85;i++) { T.time+=dt; T.drive(c,dt,player); }
    assert(c.v>2,'Did not move on green');
  }
}
console.log(controlled.size+' junctions, '+approaches.length+' approaches passed stop and release checks');

for(const t of makeTrams()) {
  const stops=new Set();
  let reversed=false;
  for(let i=0;i<420/dt;i++) {
    const x=t.x,z=t.z,dir=t.dir;
    t.step(dt,i*dt,player,[]);
    if(t.lastStop>=0) stops.add(t.lastStop);
    if(t.dir!==dir) reversed=true;
    assert(Math.hypot(t.x-x,t.z-z)<.7,'Track discontinuity on line '+t.line.number);
  }
  assert(stops.size>0 && reversed,'No stop or turnaround on line '+t.line.number);
  console.log('Tram '+t.line.number+' stopped, changed ends and returned');
}

const people=makeWalkers({obs:{find:()=>0}});
const p=people.find(p=>p.cross), a=p.cross, side=p.side;
traffic.time=CYCLE-a.offset+WALK-1;
for(let i=0;i<27;i++) { traffic.time+=dt; walk(p,dt,traffic,player); }
assert.equal(p.d,side*p.width);
for(let i=0;i<255;i++) { traffic.time+=dt; walk(p,dt,traffic,player); }
assert.equal(p.d,-side*p.width);
traffic.time=2*CYCLE-a.offset+WALK;
walk(p,dt,traffic,{...player,x:p.x,z:p.z});
assert.equal(p.moving,false);
console.log('Pedestrian waited, crossed and stayed back for a vehicle');

// A blocked rail vehicle must stop and continue when its path is clear.
const tram=makeTrams()[2];
const obstacle={...player,x:tram.x+tram.s*23,z:tram.z-tram.c*23,h:tram.h};
for(let i=0;i<180;i++) tram.step(dt,i*dt,obstacle,[]);
assert.equal(tram.v,0);
assert(Math.hypot(tram.x-obstacle.x,tram.z-obstacle.z)>tram.hz+obstacle.hz);
for(let i=0;i<60;i++) tram.step(dt,6+i*dt,player,[]);
assert(tram.v>1);
console.log('Tram stopped for a blocked track and resumed');
