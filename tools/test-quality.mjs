import assert from 'node:assert/strict';
import { AdaptiveQuality } from '../src/quality.js';
import { Traffic } from '../src/traffic.js';
import * as R from '../src/roads.js';

function replay(q, fps, seconds) {
  for (let i = 0; i < fps * seconds; i++) q.sample(1 / fps);
  return [q.ratio, q.step];
}

for (const dpr of [1, 1.5, 3]) {
  const q = new AdaptiveQuality(dpr);
  const changes = [];
  for (let i = 0; i < 39 * 20; i++) {
    const {ratio, step} = q;
    q.sample(1 / 39);
    if (q.ratio !== ratio || q.step !== step) changes.push([q.ratio, q.step]);
  }
  assert.deepEqual(changes.slice(-3), [[1, 1], [1, 2], [1, 3]]);
  assert.deepEqual(replay(q, 48, 10), [1, 3]);
  assert.deepEqual(replay(q, 60, 3), [1, 3]);
  assert.deepEqual(replay(q, 60, 60), [Math.min(dpr, 2), 0]);
  console.log('39 FPS, DPR', dpr, JSON.stringify(changes), 'recovered');
}
for (const rate of [27, 29, 31, 38, 42]) {
  assert.deepEqual(replay(new AdaptiveQuality(3), rate, 20), [1, 3]);
}
for (const rate of [27, 39, 60]) {
  const q = new AdaptiveQuality(3);
  assert.deepEqual(replay(q, 30, 30), [1.25, 0]);
  assert.deepEqual(replay(q, rate, 30), rate === 60 ? [2, 0] : [1, 3]);
}
const q = new AdaptiveQuality(2);
replay(q, 39, 1);
q.resetWindow();
assert.deepEqual(replay(q, 39, 1), [2, 0]);
replay(q, 39, 1);
replay(q, 60, 5);
assert.deepEqual(replay(q, 39, 2), [1.625, 0]);
assert.deepEqual(replay(q, 60, 5), [1.625, 0]); // failed raise delays retry

const traffic = new Traffic({height: (x, z, p) => R.query(x, z, p).y});
const player = {x:-86, z:190, vx:0, vz:0, h:0, hx:1, hz:2.4};
const eye = {x:-86, z:196, y:3, fx:0, fz:-1, cos:0.6};
traffic.fill(player, eye);
const visible = traffic.cars.filter(c => c.active && traffic.seen(c.x, c.y+1, c.z, eye));
traffic.cap = 9;
traffic.update(1/60, player, eye);
assert.ok(traffic.n <= 9);
assert.ok(visible.every(c => c.active));
traffic.fill(player, eye);
assert.equal(traffic.cars.filter(c => c.active).length, 9);
console.log('Quality and traffic checks passed');
