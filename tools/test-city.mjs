// Run in the real game after boot with ?quiet&at=-86,190,0.
// await (await import('./tools/test-city.mjs')).checkCity(game)
import { Car, SPECS } from '../src/physics.js';

export function checkCity({ world }) {
  const input = { gas: 0, brake: 0, steer: 0, hand: 0 };
  const q = {};
  for (const spec of Object.values(SPECS)) {
    const car = new Car(spec);
    // An open gap near Hradčany used to stop the car at the pavement edge.
    car.place(-837.1052, -230.8255, -2.22108, world);
    car.u = 12;
    for (let i=0; i<135; i++) {
      car.step(input,world);
      if (car.contact) throw new Error(spec.id + ' hit an obstacle in the Hradčany gap');
    }
    if (world.query(car.x,car.z,q).sd < 5 || car.dirt !== 1)
      throw new Error(spec.id + ' did not reach open ground');
  }
  for (const lot of world.lots) {
    const [a,b] = lot.p;
    if (!world.obs.find((a[0]+b[0])/2,(a[1]+b[1])/2,0.12,[],true))
      throw new Error('Missing house wall at lot ' + lot.id);
  }
  return 'All three cars crossed the Hradčany gap. Checked ' + world.lots.length + ' house fronts.';
}
