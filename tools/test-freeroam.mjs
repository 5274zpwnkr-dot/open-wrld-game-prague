// Run with Node. These scenarios exercise open terrain in addition to the
// existing road-only robot tests.
import assert from 'node:assert/strict';
import { Car, SPECS, ObstacleGrid, STEP, FLAT } from '../src/physics.js';
import { terrainHeight } from '../src/ground.js';

const idle = { gas: 0, hand: 0, brake: 0, steer: 0 };
const edge = (x,z,q) => { q.edge = 0; q.rsd = -z-2; q.sd = -z-4; q.nx = 0; q.nz = -1; };
const grid = new ObstacleGrid();
grid.wall(-12,-18,12,-18);
const park = {
  freeRoam: true, query: edge,
  height(x,z,q) { edge(x,z,q); return q.rsd > 0 ? 0.13 : 0; },
  obstacles: (x,z,r,out) => grid.find(x,z,r,out)
};
const mesh = { H: [0,1,2,1,2,3,2,3,4], Hc: 1, Hn: 2, coarse: [0] };
assert.equal(terrainHeight(mesh, 0.2, 0.3), 2.5);
mesh.coarse[0] = 1;
assert.equal(terrainHeight(mesh, -0.5, 0.25), 1.75);

for (const spec of Object.values(SPECS)) {
  const car = new Car(spec);
  car.place(0,0,0,park); car.u = 12;
  let kerb = false, impact = false;
  for (let i=0; i<240; i++) {
    car.step(idle,park);
    if (car.wh[0] > car.wh[2] + 0.08 && car.y < car.wh[0]) kerb = true;
    if (car.contact) { impact = true; break; }
  }
  assert(kerb, 'front wheels should climb first');
  assert(impact && car.z < -14 && car.z >= -18+spec.len/2-0.01, 'cross open ground and stop at wall');
  assert.equal(car.dirt,1);
  assert(car.hit > 5 && car.u < 0, 'wall impact and rebound');

  const drop = { ...FLAT, height: (x,z,q) => { q.rsd=-5; return z < -2 ? 0 : 1; } };
  car.place(0,0,0,drop); car.u=20;
  let flew = false;
  for (let i=0; i<240; i++) {
    const vy = car.vy;
    car.step(idle,drop);
    if (!car.grip && car.y > 0.25) { flew = true; assert(Math.abs(car.vy - vy + 9.81*STEP)<1e-6); }
  }
  assert(flew && Math.abs(car.y)<0.001 && car.grip===1, 'gravity and settled landing');

  const stop = abs => {
    car.place(0,0,0,FLAT); car.abs=abs; car.u=25;
    const brake = {...idle,brake:1};
    for (let i=0; i<600 && car.u>1; i++) car.step(brake,FLAT);
    return -car.z;
  };
  assert(stop(true)<stop(false), 'locked tyres should extend the stopping distance');
  console.log(spec.id,'open ground, kerb, wall, gravity, landing and ABS passed');
}
