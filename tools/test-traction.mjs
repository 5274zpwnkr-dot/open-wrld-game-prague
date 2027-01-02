// Compare the same cars and traffic in dry weather, rain and snow.
import assert from 'node:assert/strict';
import { Car, FLAT, SPECS, STEP } from '../src/physics.js';
import { Traffic, reseed } from '../src/traffic.js';
import { TUNNEL } from '../src/roads.js';
import { approaches, CYCLE } from '../src/mobility.js';

const gas = {gas:1,brake:0,steer:0,hand:0};
const brake = {...gas,gas:0,brake:1};
const steer = {...gas,gas:0,steer:1};
const dry = [0,0], rain = [1,0], snow = [0,1];

function measure(spec, weather, tc=true) {
  const c = new Car(spec);
  c.setWeather(...weather);
  c.place(0,0,0,FLAT);
  c.tc=tc;
  let spin=0;
  for (let i=0;i<240;i++) { c.step(gas,FLAT); spin+=c.spin*STEP; }
  const launch=c.speed;
  c.place(0,0,0,FLAT);
  c.u=100/3.6;
  for (let i=0;i<1800 && c.u>.6;i++) c.step(brake,FLAT);
  assert(c.u<=.6 && !c.reverse && !c.lock);
  const stop=-c.z;
  c.place(0,0,0,FLAT);
  c.u=20;
  for(let i=0;i<60;i++) c.step(steer,FLAT);
  return {spin,launch,stop,turn:c.h};
}

for (const spec of Object.values(SPECS)) {
  const a=measure(spec,dry), b=measure(spec,rain), c=measure(spec,snow);
  assert(a.spin<b.spin && b.spin<c.spin);
  assert(a.launch>b.launch && b.launch>c.launch);
  assert(a.stop*1.15<b.stop && b.stop*1.35<c.stop);
  assert(a.turn>b.turn && b.turn>c.turn && c.turn>0);
  assert(measure(spec,snow,false).spin>c.spin);
  assert(Math.abs(measure(spec,[1,1]).stop-c.stop)<.001);
  console.log(spec.id,'100 km/h stopping distance (m), dry / wet / snow',
    a.stop.toFixed(1),b.stop.toFixed(1),c.stop.toFixed(1));
}

// Update 7.5 distances in metres on level dry asphalt, same start speed.
const previous = {golf:45.4, rs6:41.8, gt3:35.9};
for (const spec of Object.values(SPECS)) {
  const car = new Car(spec);
  car.place(0,0,0,FLAT);
  car.u = 100/3.6;
  for (let i=0; i<5/STEP && car.speed>.1; i++) car.step(brake,FLAT);
  assert(car.speed<=.1 && -car.z < previous[spec.id]*.8, spec.id+' emergency stop');
  for (let i=0; i<.15/STEP; i++) car.step(brake,FLAT);
  assert(!car.reverse && car.speed<.1, 'settle before reversing');
  for (let i=0; i<.5/STEP; i++) car.step(brake,FLAT);
  assert(car.reverse && car.u<0, 'keep holding to reverse');

  for (const weather of [dry,rain,snow]) for (const amount of [-1,-.5,-.25,.25,.5,1]) {
    car.place(0,0,0,FLAT);
    car.setWeather(...weather);
    car.u = 100/3.6;
    const turn = {...brake, steer:amount};
    let slip = 0;
    for (let i=0; i<10/STEP && car.speed>.6; i++) {
      car.step(turn,FLAT);
      if (car.speed>5) slip = Math.max(slip, Math.abs(Math.atan2(car.v,car.u)));
    }
    assert(car.speed<=.6 && !car.reverse, 'stop under steering');
    assert(slip < .2 && car.x*amount > 0 && car.h*amount > 0, spec.id+' brake and turn');
  }
}
console.log('Emergency distances, reverse delay and 54 ABS turning stops passed');

// Each axle enters shelter independently. Wet stone has less grip than
// asphalt, and suddenly leaving the ground must never restore any grip.
const car=new Car(SPECS.golf);
car.setWeather(...rain);
car.place(TUNNEL.x1,TUNNEL.z,-Math.PI/2,FLAT);
assert.equal(car.frontGrip,1);
const wet=car.rearGrip;
assert(wet<1);
const mixed={...FLAT,height(x,z,q) {
  q.sd=q.rsd=-5; q.cobble=z<0;
  return 0;
}};
car.place(0,0,0,mixed);
assert(car.frontGrip<wet*.94 && car.rearGrip===wet);
car.corners.fill(1);
car.ground(mixed,false);
assert.equal(car.frontGrip+car.rearGrip,0);

// No ABS means an earlier lock-up when braking on snow.
for (const weather of [dry,snow]) {
  const c=new Car(SPECS.golf);
  c.setWeather(...weather);
  c.place(0,0,0,FLAT); c.abs=false; c.u=25;
  const partial={...brake,brake:.6};
  for (let i=0;i<25;i++) c.step(partial,FLAT);
  assert.equal(c.lock,weather===snow ? 1 : 0);
}

const player={x:1700,z:1700,h:0,vx:0,vz:0,hx:.9,hz:2};
function trafficSpeed(weather) {
  reseed(45);
  const T=new Traffic({});
  T.setWeather(...weather);
  T.fill({...player,x:-87,z:190});
  const active=T.cars.filter(c=>c.active);
  assert(active.length>6);
  return active.reduce((sum,c)=>sum+c.v,0)/active.length;
}
assert(trafficSpeed(dry)>trafficSpeed(rain) && trafficSpeed(rain)>trafficSpeed(snow));

// Same approach and starting speed in rain and snow. Stop before the
// junction on red and pull away on green.
for (const weather of [rain,snow]) {
  const dt=1/30;
  const T=new Traffic({}), c=T.cars[0];
  T.setWeather(...weather);
  T.trams.length=0;
  for (const a of approaches) {
    c.active=true; c.seg[0].lane(a.e,a.dir,a.e.w/4,a.line-32*a.dir);
    T.start(c); c.v=10; T.pose(c,1);
    T.time=CYCLE-a.offset+10+a.group*11;
    for(let i=0;i<270;i++) {
      T.time+=dt; T.drive(c,dt,player);
      assert(c.t+c.hz<=32.001);
    }
    assert(c.v<.4 && c.t>24 && c.why==='light');
    T.time=CYCLE-a.offset+a.group*11;
    for(let i=0;i<90;i++) { T.time+=dt; T.drive(c,dt,player); }
    assert(c.v>2);
  }
}
console.log('Mixed surfaces, shelter, ABS, traction control and',approaches.length,'wet and snowy signal approaches passed');
