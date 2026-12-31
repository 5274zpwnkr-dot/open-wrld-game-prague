import assert from 'node:assert/strict';
import { Climate, WEATHER, clockText } from '../src/climate.js';

const c=new Climate();
assert.deepEqual([c.weather,c.hour,c.cycle,c.day,c.direct,c.beams],['clear',12,true,1,1,0]);
c.update(60);
assert.equal(clockText(c.hour),'13:00');
c.update(11*60);
assert.equal(clockText(c.hour),'00:00');
assert.equal(c.lamps,1);
assert.equal(c.day,0);
c.cycle=false;
c.setHour(18.75);
c.update(120);
assert.equal(clockText(c.hour),'18:45');
assert(c.dusk>.8);
for(const mode of Object.keys(WEATHER)) {
  c.setWeather(mode);
  c.setHour(0);
  c.cycle=true;
  const start=[c.sx,c.sy,c.sz];
  for(let i=0;i<1440;i++){
    c.update(1);
    for(const k of ['day','direct','dusk','lamps','beams','cloud','wet','fog','snow']) {
      assert(c[k]>=0 && c[k]<=1,mode+' '+k);
    }
    if(['fog','rain','snow'].includes(mode)) assert.equal(c.beams,1);
    assert(Math.abs(Math.hypot(c.sx,c.sy,c.sz)-1)<1e-6);
  }
  assert.equal(clockText(c.hour),'00:00');
  // The moon is fixed. Solar lighting must be off at the midnight wrap.
  assert.equal(c.direct,0);
  assert(c.sy<0 && start[1]<0);
}
assert.equal(new Climate({hour:Infinity}).hour,12);
assert.equal(new Climate({weather:'constructor'}).weather,'clear');
console.log('24 h clock, manual time, all five skies, light ranges and invalid preferences passed');
