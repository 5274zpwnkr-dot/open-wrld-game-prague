// 0-100 km/h and top speed of every car on a long flat road, plus cornering and stability checks.
import { Car, SPECS, FLAT, STEP } from '../src/physics.js';
const want = { golf: [5.9, 250], rs6: [3.4, 305], gt3: [3.4, 318] }; let ok = true;
for (const id in SPECS) {
  const c = new Car(SPECS[id]); c.place(0, 0, 0, FLAT); const inp = { steer: 0, gas: 1, brake: 0, hand: 0 };
  let t = 0, t100 = 0, t200 = 0, d250 = 0, d280 = 0; const g = [];
  while (t < 140) { const gg = c.gear; c.step(inp, FLAT); t += STEP; if (c.gear !== gg) g.push((c.kmh | 0)); if (!t100 && c.kmh >= 100) t100 = t; if (!t200 && c.kmh >= 200) t200 = t; if (!d250 && c.kmh > 249) d250 = c.odo; if (!d280 && c.kmh > 280) d280 = c.odo; }
  const top = c.kmh; inp.gas = 0; inp.brake = 1; const o0 = c.odo; let v100 = 0; while (c.speed > 0.3) { c.step(inp, FLAT); if (!v100 && c.kmh < 100) v100 = c.odo; }
  const pass = Math.abs(t100 - want[id][0]) <= 0.3 && Math.abs(top - want[id][1]) <= 5; ok &&= pass;
  console.log(id, '0-100', t100.toFixed(2), '0-200', t200.toFixed(1), 'top', top.toFixed(1), 'm to 250', d250 | 0, 'm to 280', d280 | 0, '100-0', (c.odo - v100).toFixed(1) + 'm', 'shifts', g.join(','), pass ? 'PASS' : 'FAIL');
  // steady cornering at a few speeds, full steer
  for (const kmh of [30, 60, 100, 160, 240]) {
    const k = new Car(SPECS[id]); k.place(0, 0, 0, FLAT); k.u = kmh / 3.6; const i2 = { steer: 1, gas: 0.3, brake: 0, hand: 0 }; let mb = 0, ay = 0;
    for (let i = 0; i < 360; i++) { i2.gas = k.kmh < kmh ? 0.7 : 0.1; k.step(i2, FLAT); mb = Math.max(mb, Math.abs(Math.atan2(k.v, k.u))); if (i > 240) ay = Math.max(ay, Math.abs(k.r * k.u) / 9.81); }
    process.stdout.write(`   ${kmh}: v=${k.kmh | 0} latG=${ay.toFixed(2)} R=${(k.u / k.r).toFixed(0)} slip=${(mb * 57).toFixed(0)}°`);
  }
  // power-on + handbrake slide then release: does it recover?
  const k = new Car(SPECS[id]); k.place(0, 0, 0, FLAT); k.u = 22; let mx = 0; const i3 = { steer: 1, gas: 0.2, brake: 0, hand: 1 };
  for (let i = 0; i < 720; i++) { if (i === 70) { i3.hand = 0; i3.gas = 1; } if (i === 300) { i3.steer = 0; i3.gas = 0.4; } k.step(i3, FLAT); const b = Math.abs(Math.atan2(k.v, k.u)) * 57; if (i < 300) mx = Math.max(mx, b); if (i === 290) process.stdout.write(`\n   slide: max ${mx.toFixed(0)}° held ${b.toFixed(0)}°`); }
  console.log(` after release ${(Math.abs(Math.atan2(k.v, k.u)) * 57).toFixed(1)}° at ${k.kmh | 0} km/h`);
}
console.log(ok ? 'ALL PASS' : 'FAILED'); process.exit(ok ? 0 : 1);
