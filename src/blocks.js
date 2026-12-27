// Finds the city blocks: everything that is not road, traced as closed outlines.
// Whatever stands on these outlines (houses, railings, hedges...) is exactly where the car stops.
import { query, WORLD_HALF, edges } from './roads.js';

const CELL = 2.5, N = Math.round(2 * WORLD_HALF / CELL) + 1, ORG = -WORLD_HALF;
export const field = { cell: CELL, n: N, org: ORG, sd: null };

/** Generator: yields progress 0..1 so that the page can keep updating. */
export function* buildField() {
  const f = new Float32Array(N * N), q = {};
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) f[j * N + i] = query(ORG + i * CELL, ORG + j * CELL, q).sd;
    if (j % 24 === 0) yield j / N;
  }
  field.sd = f;
}
export function sdAt(x, z) {
  const fx = (x - ORG) / CELL, fz = (z - ORG) / CELL, i = Math.floor(fx), j = Math.floor(fz);
  if (i < 0 || j < 0 || i >= N - 1 || j >= N - 1) return 99;
  const u = fx - i, v = fz - j, k = j * N + i, s = field.sd;
  const m = a => a > 60 ? 60 : a;
  return (m(s[k]) * (1 - u) + m(s[k + 1]) * u) * (1 - v) + (m(s[k + N]) * (1 - u) + m(s[k + N + 1]) * u) * v;
}

function trace() {
  // marching squares, blocks (sd > 0) on the right-hand side when walking along the outline
  const f = field.sd, next = new Int32Array(2 * N * N).fill(-1);
  const link = (a, b) => { next[a] = b; };
  for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) {
    const k = j * N + i, c = (f[k] > 0 ? 1 : 0) | (f[k + 1] > 0 ? 2 : 0) | (f[k + N + 1] > 0 ? 4 : 0) | (f[k + N] > 0 ? 8 : 0);
    if (c === 0 || c === 15) continue;
    const T = 2 * k, R = 2 * (k + 1) + 1, B = 2 * (k + N), L = 2 * k + 1; // cell edges
    switch (c) {
      case 1: link(T, L); break; case 2: link(R, T); break; case 3: link(R, L); break; case 4: link(B, R); break;
      case 5: link(T, R); link(B, L); break; case 6: link(B, T); break; case 7: link(B, L); break; case 8: link(L, B); break;
      case 9: link(T, B); break; case 10: link(R, B); link(L, T); break; case 11: link(R, B); break; case 12: link(L, R); break;
      case 13: link(T, R); break; case 14: link(L, T); break;
    }
  }
  const pt = e => {
    const k = e >> 1, i = k % N, j = (k / N) | 0, v = e & 1, a = f[k], b = v ? f[k + N] : f[k + 1], t = a / (a - b);
    return v ? [ORG + i * CELL, ORG + (j + t) * CELL] : [ORG + (i + t) * CELL, ORG + j * CELL];
  };
  const loops = [];
  for (let e = 0; e < next.length; e++) if (next[e] >= 0) {
    const l = []; let c = e; while (next[c] >= 0) { const n = next[c]; next[c] = -1; l.push(pt(c)); c = n; }
    if (l.length > 6) loops.push(l);
  }
  return loops;
}
function simplify(pts, tol) {
  // Douglas-Peucker on a closed loop
  const n = pts.length; let a = 0, b = 0, m = -1;
  for (let i = 1; i < n; i++) { const d = (pts[i][0] - pts[0][0]) ** 2 + (pts[i][1] - pts[0][1]) ** 2; if (d > m) { m = d; b = i; } }
  const keep = new Uint8Array(n + 1), P = [...pts, pts[0]], st = [[a, b], [b, n]]; keep[a] = keep[b] = keep[n] = 1;
  while (st.length) {
    const [i, j] = st.pop(); if (j - i < 2) continue;
    const ux = P[j][0] - P[i][0], uz = P[j][1] - P[i][1], l = Math.hypot(ux, uz) || 1e-6; let md = -1, mi = 0;
    for (let k = i + 1; k < j; k++) { const d = Math.abs((P[k][0] - P[i][0]) * uz - (P[k][1] - P[i][1]) * ux) / l; if (d > md) { md = d; mi = k; } }
    if (md > tol) { keep[mi] = 1; st.push([i, mi], [mi, j]); }
  }
  return P.slice(0, n).filter((_, i) => keep[i]);
}
function sharpen(p) {
  // marching squares cuts corners; put them back where the two long sides meet
  const out = []; const n = p.length;
  const len = i => Math.hypot(p[(i + 1) % n][0] - p[i][0], p[(i + 1) % n][1] - p[i][1]);
  const skip = new Uint8Array(n), rep = new Map();
  for (let i = 0; i < n; i++) {
    const a = (i + n - 1) % n, b = i, c = (i + 1) % n, d = (i + 2) % n;
    if (skip[b] || skip[c] || len(b) > 4.2 || len(a) < 4.5 || len(c) < 4.5) continue;
    const ux = p[b][0] - p[a][0], uz = p[b][1] - p[a][1], vx = p[c][0] - p[d][0], vz = p[c][1] - p[d][1], cr = ux * vz - uz * vx;
    if (Math.abs(cr) < 0.35 * Math.hypot(ux, uz) * Math.hypot(vx, vz)) continue;
    const t = ((p[d][0] - p[a][0]) * vz - (p[d][1] - p[a][1]) * vx) / cr, x = p[a][0] + ux * t, z = p[a][1] + uz * t;
    if (Math.hypot(x - p[b][0], z - p[b][1]) > 6) continue;
    rep.set(b, [x, z]); skip[c] = 1; skip[b] = 2;
  }
  for (let i = 0; i < n; i++) { if (rep.has(i)) out.push(rep.get(i)); else if (!skip[i]) out.push(p[i]); }
  return out;
}
/** Closed outlines: [{ pts:[[x,z]..], seg:[{code, edge}..], area }]. The block lies on the right of each segment. */
export function findBlocks() {
  const q = {}, res = [];
  for (const raw of trace()) {
    const p = sharpen(simplify(raw, 0.28)); if (p.length < 3) continue;
    const pts = [], seg = []; let area = 0;
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.05) continue;
      const nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; // into the block (right-hand side)
      area += (a[0] * b[1] - b[0] * a[1]) / 2;
      const cnt = l > 14 ? Math.ceil(l / 7) : 1; let start = 0, cur = null;
      for (let c = 0; c < cnt; c++) {
        const t = (c + 0.5) / cnt; query(a[0] + (b[0] - a[0]) * t - nx * 0.6, a[1] + (b[1] - a[1]) * t - nz * 0.6, q);
        const e = q.edge >= 0 ? edges[q.edge] : null, code = q.plaza ? q.plaza.side : e ? (q.d >= 0 ? e.R : e.L) : 'g', o = { code, edge: e, plaza: q.plaza };
        if (!cur) cur = o; else if (cur.code !== code || cur.edge !== e) { if (cur.code !== code) { pts.push([a[0] + (b[0] - a[0]) * start, a[1] + (b[1] - a[1]) * start]); seg.push(cur); start = c / cnt; } cur = o; }
      }
      pts.push([a[0] + (b[0] - a[0]) * start, a[1] + (b[1] - a[1]) * start]); seg.push(cur);
    }
    res.push({ pts, seg, area });
  }
  return res;
}
