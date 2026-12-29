// Run in the real game after boot with ?quiet&at=-86,190,0.
// await (await import('./tools/test-city.mjs')).checkCity(game)
import { Car, SPECS } from '../src/physics.js';

export function checkCity({ world }) {
  const input = { gas: 0, brake: 0, steer: 0, hand: 0 };
  const q = {};
  for (const spec of Object.values(SPECS)) {
    const car = new Car(spec);
    // Cruise the new underground routes in both directions. Turn into an
    // unoccupied bay between two columns, then reverse back into the aisle.
    for (const dir of [-1,1]) {
      for (const [x,south,north] of [[500,-534,-799],[0,-675,-987]]) {
        const start=dir===1 ? south : north;
        car.place(x+2.3*dir,start,dir===1 ? 0 : Math.PI,world);
        for (let i=0;i<3200 && (start-car.z)*dir<south-north;i++) {
          car.u=15;
          car.step(input,world);
          if (car.contact || car.dirt || !Number.isFinite(car.y))
            throw new Error(spec.id+' blocked near '+car.x+', '+car.z);
        }
        if (!((start-car.z)*dir>=south-north)) throw new Error('Failed to reach exit');
      }
    }
    car.place(1,-833.5,Math.PI/2,world);
    for (const dir of [1,-1]) {
      for (let i=0;i<500 && (dir===1 ? car.x<20 : car.x>2);i++) {
        car.u=dir*6;
        car.step(input,world);
        if (car.contact || car.dirt || world.query(car.x,car.z,q).cobble)
          throw new Error(spec.id+' blocked in parking bay at '+car.x+', '+car.z);
      }
      if (!(dir===1 ? car.x>=20 : car.x<=2)) throw new Error('Failed bay manoeuvre');
    }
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
  if(world.courts.length!==12) throw new Error('Missing courtyard entrance');
  for(const entry of world.courts) {
    const {x,z,nx,nz,half}=entry;
    for(const sign of [-1,1]) {
      if(!world.obs.find(x+6*nx-sign*half*nz,z+6*nz+sign*half*nx,.12,[],true))
        throw new Error('Missing passage wall at '+x+', '+z);
    }
    for(const spec of Object.values(SPECS)) {
      const car = new Car(spec);
      car.place(x-4*nx,z-4*nz,Math.atan2(nx,-nz),world);
      car.u = 10;
      let distance = -4;
      for(let j=0;j<320 && distance<18;j++) {
        car.step(input,world);
        distance = (car.x-x)*nx+(car.z-z)*nz;
        if(car.contact || (distance>3 && distance<16 && car.dirt))
          throw new Error(spec.id+' blocked at '+x+', '+z+' distance '+distance);
      }
      if(!(distance>=18)) throw new Error(spec.id+' failed to reach yard');
    }
  }
  for (const lot of world.lots) {
    if(lot.entry) continue;
    const [a,b] = lot.p;
    if (!world.obs.find((a[0]+b[0])/2,(a[1]+b[1])/2,0.12,[],true))
      throw new Error('Missing house wall at lot ' + lot.id);
  }
  return 'All three cars cleared both underground routes, the parking bay, the Hradčany gap and all 12 passages. Checked ' + (world.lots.length-world.courts.length) + ' solid house fronts.';
}
