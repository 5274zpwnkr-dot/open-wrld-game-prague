// Ten simulated minutes of traffic round a moving player: node tools/test-traffic.mjs [minutes]
import * as R from '../src/roads.js'; import { Traffic, reseed } from '../src/traffic.js';
const node = typeof process !== 'undefined', min = node ? +(process.argv[2] || 10) : 10, dt = 1 / 30; let bad = 0;
const lap = [];
/** a player who follows roads, turns at random, and now and then parks in the lane */
export function run(name, seed, start, style, real) {
  reseed(seed); let rs = seed * 7 + 1; const rnd = () => (rs = rs * 16807 % 2147483647) / 2147483647; const world = real || { height: (x, z, q) => R.query(x, z, q).y }, T = new Traffic(world), o = {}, pl = { x: 0, z: 0, h: 0, vx: 0, vz: 0, hx: 0.95, hz: 2.4, state: 0 }, view = { x: 0, y: 3, z: 0, fx: 0, fz: 1, cos: Math.cos(0.75) };
  let e = R.edges.find(e => e.name === start), dir = 1, s = 5, v = 0, park = 0, sumN = 0, minN = 99, steps = 0, maxWait = 0, longest = 0, hits = 0, overlap = 0, pops = 0, trav = 0, jump = 0, off = 0, hitT = 4; const was = new Map(), stuck = new Map();
  const place = () => { R.edgeAt(e, s, o); const w = R.laneOffset(e) * dir; pl.x = o.x - o.tz * w; pl.z = o.z + o.tx * w; pl.h = Math.atan2(o.tx * dir, -o.tz * dir); pl.vx = o.tx * dir * v; pl.vz = o.tz * dir * v; view.fx = o.tx * dir; view.fz = o.tz * dir; view.x = pl.x - view.fx * 6; view.z = pl.z - view.fz * 6; view.y = o.y + 2.5; };
  place(); T.fill(pl, view);
  for (let t = 0; t < min * 60; t += dt) {
    const top = style === 'fast' ? (e.ring ? 75 : 22) : style === 'crash' ? 18 : e.ring ? 30 : 12; if (park > 0) { park -= dt; v = Math.max(0, v - 8 * dt); } else { v += (top - v) * dt * 0.5; if (style === 'park' && rnd() < dt / 25) park = 10 + rnd() * 25; }
    if (style !== 'crash') { let g = 99; for (const c of T.cars) if (c.active) { const dx = c.x - pl.x, dz = c.z - pl.z, f = dx * view.fx + dz * view.fz, l = Math.abs(dx * view.fz - dz * view.fx); if (f > 0 && l < 2) g = Math.min(g, f); } if (g < 8 + v * 1.2) v = Math.max(0, v - 9 * dt); }
    s += v * dt * dir; if (s > e.len || s < 0) { const n = R.nodes[s > e.len ? e.b : e.a], k = n.ends.filter(k => R.edges[k.e] !== e && (!k.end || !R.edges[k.e].road.oneway)), q = k[rnd() * k.length | 0] || n.ends[0]; e = R.edges[q.e]; dir = q.end ? -1 : 1; s = q.end ? e.len : 0; } place(); if (style === 'crash' && (hitT -= dt) < 0) { hitT = 4; const L = T.cars.filter(c => c.active && c.state === 0); if (L.length) { const c = L[rnd() * L.length | 0], a = rnd() * 6.28, I = 1500 * (4 + rnd() * 16); hits++; c.bump(Math.cos(a) * I, Math.sin(a) * I, c.x - Math.cos(a) + rnd() * 2 - 1, c.z - Math.sin(a) + rnd() * 2 - 1); } } T.update(dt, pl, view); steps++; let n = 0;
    for (const c of T.cars) { if (!c.active) { was.delete(c); stuck.delete(c); continue; } n++; const w = was.get(c), d = Math.hypot(c.x - pl.x, c.z - pl.z); if (!w || c.life < dt * 0.5) { if (t > 0.1 && T.seen(c.x, c.y + 1, c.z, view)) pops++; was.set(c, { x: c.x, z: c.z }); } else { const m = Math.hypot(c.x - w.x, c.z - w.z); if (m > (c.v + 3) * dt + 0.25) jump++; w.x = c.x; w.z = c.z; }
      if (c.v < 0.3) { const q = (stuck.get(c) || 0) + dt; stuck.set(c, q); if (c.why !== 'player' || q > 60) { if (q > maxWait) { maxWait = q; } } } else stuck.set(c, 0); trav += c.v * dt; R.query(c.x, c.z, o); if (o.sd > -0.2 && c.state === 0) off++; }
    for (let i = 0; i < 16; i++) for (let j = i + 1; j < 16; j++) { const a = T.cars[i], b = T.cars[j]; if (a.active && b.active && Math.hypot(a.x - b.x, a.z - b.z) < 1.7) overlap++; } sumN += n; if (t > 10) minN = Math.min(minN, n);
  }
  const jams = T.cars.reduce((a, c) => a + (c.jams || 0), 0), ok = maxWait < 30 && pops === 0 && jump < 10 && sumN / steps > 11 && overlap * dt < 6; if (!ok) bad++;
  const text = (`${name}: cars ${(sumN / steps).toFixed(1)} (min ${minN}), average speed ${(trav / (sumN * dt) * 3.6).toFixed(0)} km/h, longest standstill ${maxWait.toFixed(0)} s, forced past a jam ${jams}, hits ${hits}, overlaps ${(overlap * dt).toFixed(1)} s, appeared in sight ${pops}, jumps ${jump}, off the road ${(off * dt).toFixed(1)} s ${ok ? 'PASS' : 'FAIL'}`); if (node) console.log(text); return text;
}
export const S = { town: ['town', 3, 'Celetná', 'calm'], roads: ['main roads', 5, 'Národní', 'park'], ring: ['ring', 7, 'Městský okruh', 'fast'], crash: ['crashing', 11, 'Vodičkova', 'crash'] };
if (node) {
  for (const k of (process.argv[3] || 'town,roads,ring,crash').split(',')) {
    if (k === 'ring' && R.city) {
      const { spawnSync } = await import('node:child_process');
      const child = spawnSync(process.execPath, [process.argv[1], min, 'ring'],
        { stdio: 'inherit', env: { ...process.env, PRAGUE_CIRCUIT: '1' } });
      if (child.status !== 0) bad++;
    } else run(...S[k]);
  }
  process.exit(bad ? 1 : 0);
}
