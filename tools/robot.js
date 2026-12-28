// A simple robot driver plus crash tests. Runs in Node (roads only) or inside the page (with every obstacle).
export function robotTest({ Car, SPECS, STEP }, R, world, { crashes = 200, ids = Object.keys(SPECS), seed = 5, part = 0, parts = 1 } = {}) {
  let turn = 0; const mine = () => turn++ % parts === part; seed += part * 7919;
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, out = { edges: 0, stuck: [], outside: 0, nan: 0, maxPen: 0, km: 0, crash: { n: 0, stuck: 0, nan: 0, jitter: 0, outside: 0, jump: 0 } }, q = {}, o = {};
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), inp = { steer: 0, gas: 0, brake: 0, hand: 0 };
  const check = c => { if (![c.x, c.y, c.z, c.h, c.u, c.v, c.r].every(Number.isFinite)) { out.nan++; return false; } world.query(c.x, c.z, q); if (q.sd > -0.3) out.outside++; return true; };
  // drive every road in both directions
  for (const e of R.edges) for (const dir of [1, -1]) {
    if (!mine()) continue;
    const c = new Car(SPECS[ids[(e.id + (dir > 0 ? 0 : 1)) % ids.length]]); const off = R.laneOffset(e); let st = dir > 0 ? 3 : e.len - 3; R.edgeAt(e, st, o); const h = Math.atan2(o.tx * dir, -o.tz * dir); c.place(o.x - o.tz * off * dir, o.z + o.tx * off * dir, h, world);
    let t = 0, slow = 0, done = false; while (t < e.len / 4 + 30) {
      world.query(c.x, c.z, q); let sNow = q.edge === e.id ? (q.i + q.t) * e.step : null; if (sNow !== null) st = sNow;
      else if (R.city) {
        // At multi-lane junctions the widest road can win the surface query.
        // Track progress on the actual test road until we exit the junction.
        let best = Infinity;
        for (let j = 0; j < e.n; j++) {
          const d = (c.x - e.x[j]) ** 2 + (c.z - e.z[j]) ** 2;
          if (d < best) { best = d; st = j * e.step; }
        }
      } const nd = R.nodes[dir > 0 ? e.b : e.a]; if ((dir > 0 ? e.len - st : st) < 5 || Math.hypot(c.x - nd.x, c.z - nd.z) < (e.ring ? 30 : 13)) { done = true; break; }
      const la = R.city ? 4 + c.speed * 0.55 : 5 + c.speed * 0.75, sa = st + dir * la; R.edgeAt(e, Math.min(e.len, Math.max(0, sa)), o); const tx = o.x - o.tz * off * dir, tz = o.z + o.tx * off * dir; let da = wrap(Math.atan2(tx - c.x, -(tz - c.z)) - c.h);
      // look at the bend ahead to choose a speed
      let v = e.ring ? 60 : R.city ? (e.main ? 16 : 10) : 25; for (let k = 1; k < 9; k++) { const s1 = Math.min(e.len, Math.max(0, st + dir * k * 7)), a = o.tx, b = o.tz; R.edgeAt(e, s1, o); const hh = Math.atan2(o.tx * dir, -o.tz * dir), bend = Math.abs(wrap(hh - c.h)); if (bend > 0.25) v = Math.min(v, 6 + 3 / bend + k * 0.9); }
      inp.steer = Math.max(-1, Math.min(1, da * 2.6)); inp.gas = c.speed < v ? 0.7 : 0; inp.brake = c.speed > v + 2 && c.u > 2 ? 0.6 : 0; c.step(inp, world); t += STEP; if (!check(c)) break; if (c.speed < 0.6 && t > 3) slow += STEP; else slow = 0; if (slow > 4) break; }
    out.edges++; out.km += c.odo / 1000; if (!done) out.stuck.push(`${e.name} ${R.nodes[e.a].id}-${R.nodes[e.b].id} ${dir} at ${c.x | 0},${c.z | 0} v=${c.speed.toFixed(1)} t=${t.toFixed(0)} of ${(e.len / 4 + 30) | 0} st=${st | 0}/${e.len | 0}`);
  }
  // crash into things at random speeds and angles, then try to drive away
  for (let i = 0; i < crashes / parts; i++) {
    const e = R.edges[(rnd() * R.edges.length) | 0], c = new Car(SPECS[ids[i % ids.length]]); R.edgeAt(e, rnd() * e.len, o); c.place(o.x, o.z, rnd() * 6.283, world); c.u = 5 + rnd() * (e.ring ? 80 : 45); inp.steer = rnd() < 0.5 ? 0 : rnd() * 2 - 1; inp.gas = 1; inp.brake = 0; inp.hand = rnd() < 0.2 ? 1 : 0; let bad = false, ly = c.y;
    for (let k = 0; k < 480; k++) { const x0 = c.x, z0 = c.z, sp = c.speed; c.step(inp, world); if (![c.x, c.y, c.z, c.h, c.u].every(Number.isFinite)) { out.crash.nan++; bad = true; break; } if (k > 3 && (Math.abs(c.y - ly) > 0.6 || Math.hypot(c.x - x0, c.z - z0) > Math.max(sp, 1) * STEP + 1.4)) { out.crash.jump++; (out.crash.jumps ||= []).push(`${e.name} ${c.x | 0},${c.z | 0} v=${sp.toFixed(0)} dy=${(c.y - ly).toFixed(2)} moved ${Math.hypot(c.x - x0, c.z - z0).toFixed(1)}`); } ly = c.y; } if (bad) continue;
    // let go: the car must come to rest without shaking
    inp.gas = 0; inp.steer = 0; inp.hand = 1; inp.brake = 0; c.u *= 0.2; c.v *= 0.2; for (let k = 0; k < 1200; k++) c.step(inp, world); let shake = 0; const x1 = c.x, z1 = c.z, h1 = c.h; for (let k = 0; k < 120; k++) { c.step(inp, world); shake = Math.max(shake, Math.hypot(c.x - x1, c.z - z1), Math.abs(c.h - h1)); } if (shake > 0.05 && c.speed < 1) { out.crash.jitter++; (out.crash.where ||= []).push(`${e.name} ${c.x | 0},${c.z | 0} moved ${shake.toFixed(2)} u=${c.u.toFixed(2)} v=${c.v.toFixed(2)} contact=${c.contact}`); }
    world.query(c.x, c.z, q); if (q.sd > 0) out.crash.outside++;
    // escape: back up, turn, drive
    inp.hand = 0; const sx = c.x, sz = c.z; let far = 0; for (let k = 0; k < 2400 && far < 9; k++) { const ph = (k / 260 | 0) % 2; inp.gas = ph ? 1 : 0; inp.brake = ph ? 0 : 1; inp.steer = (ph ? 1 : -1) * ((k / 1040 | 0) % 2 ? -1 : 1); c.step(inp, world); far = Math.max(far, Math.hypot(c.x - sx, c.z - sz)); } inp.brake = 0; if (far < 5) { out.crash.stuck++; } out.crash.n++;
  }
  return out;
}
