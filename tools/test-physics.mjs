// Fixed-step tests on dry, flat asphalt. All runs are bounded, even if a car fails to stop.
import assert from 'node:assert/strict';
import { Car, SPECS, FLAT, STEP, G } from '../src/physics.js';

const degrees = 180 / Math.PI;
const targets = {
  golf: { sprint: 5.925, top: 249.1, stop: 36, maxRadius: 12.6, minTurn: 1.85 },
  rs6:  { sprint: 3.52, top: 304.3, stop: 34, maxRadius: 12.7, minTurn: 1.55 },
  gt3:  { sprint: 3.37, top: 317.0, stop: 31, maxRadius: 11.5, minTurn: 2.60 },
};

function start(spec, kmh) {
  const car = new Car(spec);
  car.place(0, 0, 0, FLAT);
  car.u = kmh / 3.6;
  car.setSpec(spec); // pick a gear for a rolling start
  return car;
}

function acceleration(spec, target) {
  const car = start(spec, 0), input = { steer: 0, gas: 1, brake: 0, hand: 0 };
  let t100 = 0, t200 = 0, d250 = 0, d280 = 0;
  const shifts = [];
  for (let step = 1; step <= 140 / STEP; step++) {
    const gear = car.gear;
    car.step(input, FLAT);
    if (car.gear !== gear) shifts.push(Math.floor(car.kmh));
    if (!t100 && car.kmh >= 100) t100 = step * STEP;
    if (!t200 && car.kmh >= 200) t200 = step * STEP;
    if (!d250 && car.kmh > 249) d250 = car.odo;
    if (!d280 && car.kmh > 280) d280 = car.odo;
  }
  console.log(spec.id, '0-100', t100.toFixed(3), '0-200', t200.toFixed(1), 'top', car.kmh.toFixed(1),
    'm to 250', Math.floor(d250), 'm to 280', Math.floor(d280), 'shifts', shifts.join(','));
  assert.ok(Math.abs(t100 - target.sprint) < 0.05 && Math.abs(car.kmh - target.top) < 0.5, 'straight-line performance changed');
}

function braking(spec, target) {
  // Start measuring on the first pedal press, including the rise in brake pressure.
  const car = start(spec, 100), input = { steer: 0, gas: 0, brake: 1, hand: 0 };
  let dive = 0;
  for (let i = 0; i < 4 / STEP && car.speed > 0; i++) {
    car.step(input, FLAT);
    dive = Math.max(dive, -car.pitch);
  }
  console.log('  100-0', (-car.z).toFixed(2), 'm, nose dive', (dive * degrees).toFixed(1), 'degrees');
  assert.equal(car.speed, 0, 'failed to stop');
  assert.ok(Math.abs(car.z + target.stop) < 0.5 && Math.abs(car.x) < 0.01, 'missed stopping target');
  assert.ok(dive > 0.015 && dive < 0.055, 'brake dive outside suspension travel');
  for (let i = 0; i < 0.1 / STEP; i++) car.step(input, FLAT);
  assert.ok(!car.reverse && car.speed === 0, 'backed up before driver could release brake');
  for (let i = 0; i < 0.5 / STEP; i++) car.step(input, FLAT);
  assert.ok(car.reverse && car.u < -0.5, 'holding brake should still reverse');

  // Partial steering can be less stable than full lock. Test both directions.
  for (const steer of [-1, -0.5, 0.5, 1]) {
    const turning = start(spec, 100);
    input.steer = steer;
    for (let i = 0; i < 5 / STEP && turning.speed > 0; i++) {
      turning.step(input, FLAT);
      if (turning.kmh > 25) assert.ok(Math.abs(Math.atan2(turning.v, turning.u)) < 0.2, 'lost rear grip under braking');
    }
    assert.equal(turning.speed, 0, 'failed to stop in bend');
    assert.ok(turning.x * Math.sign(steer) > 4 && Math.abs(turning.h) < Math.PI / 2, 'ran straight or spun under braking');
  }
}

function cornering(spec, target) {
  for (const kmh of [30, 40, 60, 100, 160, 240]) {
    const car = start(spec, kmh), input = { steer: 1, gas: 0, brake: 0, hand: 0 };
    let slip = 0, latG = 0, turn = 0, distance = 0, heading = 0;
    for (let i = 1; i <= 3 / STEP; i++) {
      input.gas = car.kmh < kmh ? 0.7 : 0.1;
      car.step(input, FLAT);
      slip = Math.max(slip, Math.abs(Math.atan2(car.v, car.u)) * degrees);
      if (i === Math.round(0.15 / STEP)) turn = car.h * degrees;
      if (i === 2 / STEP) heading = car.h;
      if (i > 2 / STEP) {
        distance += car.speed * STEP;
        latG = Math.max(latG, Math.abs(car.r * car.u) / G);
      }
    }
    const radius = distance / (car.h - heading);
    console.log(' ', kmh, 'km/h, turn at 150 ms', turn.toFixed(2), 'degrees, radius', radius.toFixed(2),
      'm, lateral g', latG.toFixed(2), 'max slip', slip.toFixed(1), 'degrees');
    assert.ok(slip < 12 && radius > 0, 'unstable corner');
    if (kmh === 40) {
      assert.ok(Math.abs(car.kmh - kmh) < 1 && radius < target.maxRadius, 'ran wide or slowed too much');
      assert.ok(turn >= target.minTurn, 'slow turn-in');
      assert.ok(car.roll < -0.02 && car.roll > -0.09, 'body must lean out of the bend');
    }
    if (kmh >= 160) assert.ok(turn < 1 && slip < 8, 'too twitchy at speed');
  }
}

// Touch controls go straight from full throttle in a right turn to full braking
// and left lock. The car should change direction without sliding sideways.
function changeDirection(spec) {
  for (const speed of [40, 130, 200]) {
    const car = start(spec, speed), input = { steer: 1, gas: 1, brake: 0, hand: 0 };
    for (let i = 0; i < 1 / STEP; i++) car.step(input, FLAT);
    if (speed === 40) assert.ok(car.h * degrees > 33 && car.kmh > speed, 'ran wide on power');
    input.steer = -1; input.gas = 0; input.brake = 1;
    for (let i = 0; i < 0.5 / STEP; i++) {
      car.step(input, FLAT);
      assert.ok(Math.abs(Math.atan2(car.v, car.u)) < 0.2, 'lost control changing direction');
    }
    assert.ok(car.r < 0 && car.kmh < speed, 'could not steer left on the brakes');
  }
}

function slideRecovery(spec) {
  const car = start(spec, 79.2), input = { steer: 1, gas: 0.2, brake: 0, hand: 1 };
  let peak = 0;
  for (let i = 0; i < 720; i++) {
    if (i === 70) { input.hand = 0; input.gas = 1; }
    if (i === 300) { input.steer = 0; input.gas = 0.4; }
    car.step(input, FLAT);
    peak = Math.max(peak, Math.abs(Math.atan2(car.v, car.u)) * degrees);
  }
  console.log('  handbrake slide', peak.toFixed(1), 'degrees, after release', (Math.atan2(car.v, car.u) * degrees).toFixed(1));
  assert.ok(peak > 4 && Math.abs(car.v) < 0.3 && car.u > 10, 'could not initiate or recover from a slide');
}

for (const [id, spec] of Object.entries(SPECS)) {
  acceleration(spec, targets[id]);
  braking(spec, targets[id]);
  cornering(spec, targets[id]);
  changeDirection(spec);
  slideRecovery(spec);
}
console.log('ALL PASS');
