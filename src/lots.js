// Cuts the block outlines into building plots.
import { sdAt } from './blocks.js';
import { surf, riverSd } from './roads.js';

export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function inBox(o, x, z, m = 0) { const c = Math.cos(o[4] || 0), s = Math.sin(o[4] || 0), dx = x - o[0], dz = z - o[1]; return Math.abs(dx * c + dz * s) < o[2] + m && Math.abs(-dx * s + dz * c) < o[3] + m; }

function depthAt(x, z, nx, nz, max) {
  let d = 2; for (; d <= max; d += 1) { if (sdAt(x + nx * d, z + nz * d) < d * 0.93 - 1.1) break; } return Math.min(max, d - 0.5);
}
// Block corner -> original subdivision seed and first house number. Expanding
// the north bank must not move existing coach entrances or change their shops.
const historic = {
  '753,-348':[6,89], '363,-338':[7,168], '223,-330':[8,237], '70,-289':[9,285],
  '-197,-276':[11,309], '465,-208':[12,356], '10,-179':[13,392], '-760,-176':[14,424],
  '78,-161':[15,476], '-380,-81':[16,504], '325,-76':[17,575], '710,-78':[18,627],
  '757,-78':[19,677], '150,-73':[20,750], '498,-69':[21,795], '38,-53':[22,863],
  '1098,-30':[23,926], '198,47':[25,1011], '685,130':[26,1058], '318,132':[27,1131],
  '98,229':[28,1208], '-352,281':[29,1281], '576,451':[31,1362],
};
/** lots: {p:[A,B,Bi,Ai]} A→B along the street (block on the right), Bi/Ai the back corners */
export function makeLots(blocks, reserved) {
  const lots = [], gaps = [];
  blocks.forEach((bl, bi) => {
    let area = 0; bl.pts.forEach((p, i) => { const r = bl.pts[(i + 1) % bl.pts.length]; area += (p[0] * r[1] - r[0] * p[1]) / 2; }); if (Math.abs(area) < 190) return; // islands between lanes stay open
    const corner=bl.pts[0].map(Math.round), legacy=historic[corner.join(',')];
    const seed=legacy ? legacy[0] : (corner[0]+1400)*3000+corner[1]+1400;
    const first=legacy ? legacy[1] : 10000+bi*1000, start=lots.length;
    const n = bl.pts.length, R = rng(seed * 7919 + 13), isB = i => { const c = bl.seg[(i + n) % n].code; return c === 'b' || c === 's'; };
    const dir = i => { const a = bl.pts[(i + n) % n], b = bl.pts[(i + 1 + n) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l, l]; };
    // mitre vectors at the corners
    const vtx = [];
    for (let i = 0; i < n; i++) {
      const p = bl.pts[i], d0 = dir(i - 1), d1 = dir(i), n0 = [-d0[1], d0[0]], n1 = [-d1[1], d1[0]], b0 = isB(i - 1), b1 = isB(i);
      let mx, mz, k = 1; if (b0 && b1) { mx = n0[0] + n1[0]; mz = n0[1] + n1[1]; const l = Math.hypot(mx, mz) || 1; mx /= l; mz /= l; k = 1 / Math.max(0.42, mx * n1[0] + mz * n1[1]); } else { const m = b1 ? n1 : n0; mx = m[0]; mz = m[1]; }
      const cr = d0[0] * d1[1] - d0[1] * d1[0]; vtx.push({ mx, mz, k, cr, D: 13 });
    }
    for (let i = 0; i < n; i++) {
      if (!isB(i)) continue; const L = dir(i)[2], j = (i + 1) % n, inset = v => { const d = dir(i); return Math.abs(v.mx * d[0] + v.mz * d[1]) * v.k; };
      const a = vtx[i].cr > 0 ? inset(vtx[i]) : 0, b = vtx[j].cr > 0 ? inset(vtx[j]) : 0, m = (L - 1.5) / Math.max(0.05, a + b); if (m < 13) { vtx[i].D = Math.min(vtx[i].D, Math.max(3.5, m)); vtx[j].D = Math.min(vtx[j].D, Math.max(3.5, m)); }
      for (const v of [i, j]) { const p = bl.pts[v], w = vtx[v]; vtx[v].D = Math.min(w.D, Math.max(3.5, depthAt(p[0], p[1], w.mx, w.mz, 13 * w.k) / w.k)); }
    }
    for (let i = 0; i < n; i++) {
      if (!isB(i)) continue; const seg = bl.seg[i], [dx, dz, L] = dir(i), nx = -dz, nz = dx, a = bl.pts[i], sub = seg.code === 's', tgt = sub ? 15 + R() * 6 : 11.5 + R() * 4.5, cnt = Math.max(1, Math.round(L / tgt));
      const ts = [0]; for (let k = 1; k < cnt; k++) ts.push((k + (R() - 0.5) * 0.42) / cnt); ts.push(1);
      const back = (t, k) => {
        if (k === 0) { const v = vtx[i]; return [a[0] + v.mx * v.k * v.D, a[1] + v.mz * v.k * v.D]; } if (k === cnt) { const j = (i + 1) % n, v = vtx[j], b = bl.pts[j]; return [b[0] + v.mx * v.k * v.D, b[1] + v.mz * v.k * v.D]; }
        const x = a[0] + dx * L * t, z = a[1] + dz * L * t, d = Math.max(3.5, depthAt(x, z, nx, nz, 13)); return [x + nx * d, z + nz * d];
      };
      let prev = null, wasGap = false; for (let k = 0; k < cnt; k++) {
        const A = [a[0] + dx * L * ts[k], a[1] + dz * L * ts[k]], B = [a[0] + dx * L * ts[k + 1], a[1] + dz * L * ts[k + 1]], Bi = back(ts[k + 1], k + 1), Ai = back(ts[k], k), w = L * (ts[k + 1] - ts[k]);
        const cx = (A[0] + B[0] + Ai[0] + Bi[0]) / 4, cz = (A[1] + B[1] + Ai[1] + Bi[1]) / 4, lot = { p: [A, B, Bi, Ai], w, nx, nz, dx, dz, code: seg.code, edge: seg.edge, plaza: seg.plaza, r: R(), r2: R(), r3: R(), id: first+lots.length-start, block: bi, y: surf((A[0] + B[0]) / 2 - nx * 0.5, (A[1] + B[1]) / 2 - nz * 0.5), cornerA: k === 0 && vtx[i].cr > 0.5 && isB(i - 1), cornerB: k === cnt - 1 && vtx[(i + 1) % n].cr > 0.5 && isB(i + 1) };
        lot.yA = surf(A[0] - nx * 0.5, A[1] - nz * 0.5); lot.yB = surf(B[0] - nx * 0.5, B[1] - nz * 0.5);
        const bad = reserved.some(o => inBox(o, cx, cz, 1) || inBox(o, Ai[0], Ai[1], 0.5) || inBox(o, Bi[0], Bi[1], 0.5) || inBox(o, (A[0] + B[0]) / 2 + nx * 2, (A[1] + B[1]) / 2 + nz * 2, 0) || inBox(o, A[0] + dx + nx, A[1] + dz + nz) || inBox(o, B[0] - dx + nx, B[1] - dz + nz)) || riverSd(cx, cz) < 6 || riverSd(Ai[0], Ai[1]) < 3 || riverSd(Bi[0], Bi[1]) < 3;
        if (bad || (sub && R() < 0.16)) { gaps.push(lot); if (prev) prev.openB = true; prev = null; wasGap = true; } else { lots.push(lot); lot.openA = wasGap || sub && k === 0; if (sub && k === cnt - 1) lot.openB = true; prev = lot; wasGap = false; }
      }
    }
  });
  // slivers at a street corner are only built as part of a row, never on their own
  const ok = new Set(lots.filter(l => l.w >= 6)), same = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.3; for (let k = 0; k < 4; k++) for (const l of lots) if (!ok.has(l)) for (const o of ok) if (o.block === l.block && (same(l.p[0], o.p[1]) || same(l.p[1], o.p[0]))) { ok.add(l); break; }
  for (const l of lots) if (!ok.has(l)) gaps.push(l); return { lots: lots.filter(l => ok.has(l)), gaps };
}
