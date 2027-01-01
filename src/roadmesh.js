// Turns the road data into surfaces: roadway, kerbs, pavements, junctions, markings, tram rails.
import { edges, nodes, surf, edgeAt, PLAZAS, query, isTunnel } from './roads.js';
import { T } from './layers.js';

export const KERB = 0.13;
const o1 = {}, q = {};
export function inPlaza(x, z, m = 0) {
  for (const p of PLAZAS) {
    let inside = true; for (let i = 0; i < p.poly.length && inside; i++) { const a = p.poly[i], b = p.poly[(i + 1) % p.poly.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (((x - a[0]) * (b[1] - a[1]) - (z - a[1]) * (b[0] - a[0])) / l > m) inside = false; }
    if (inside) return p;
  } return null;
}
const surfLayer = e => e.k === 'cobble' ? T.cobble : e.k === 'bridge' ? T.setts : T.asphalt;
const surfTint = e => e.k === 'cobble' ? 0xebe9e6 : e.k === 'bridge' ? 0xf0e2cc : e.ring ? 0xd6d6da : 0xe4e2e2;

/** Work out how far each road is cut back at its junctions. */
export function junctions() {
  for (const e of edges) { e.t0 = 0; e.t1 = 0; }
  for (const n of nodes) {
    const E = n.ends.map(({ e: id, end }) => {
      const e = edges[id], s = Math.min(9, e.len * 0.3); edgeAt(e, end ? e.len - s : s, o1);
      const ux = o1.x - n.x, uz = o1.z - n.z, l = Math.hypot(ux, uz); return { e, end, ux: ux / l, uz: uz / l, h: e.w / 2, th: Math.atan2(ux, -uz), T: 0, sR: 0, sL: 0, fR: 0, fL: 0 };
    }).sort((a, b) => a.th - b.th);
    n.arms = E; const m = E.length;
    for (let i = 0; i < m; i++) {
      const a = E[i], b = E[(i + 1) % m]; let ph = b.th - a.th; if (ph <= 0) ph += Math.PI * 2; if (m === 1) ph = Math.PI * 2;
      a.phi = ph;
      if (ph < 2.88) {
        const c = Math.cos(ph), s = Math.sin(ph), sa = (b.h + a.h * c) / s, sb = (a.h + b.h * c) / s, big = a.e.ring || b.e.ring;
        const f = big ? 13 : a.e.flush || b.e.flush ? 1.5 : Math.min(a.h, b.h) > 5 ? 4.5 : 2.6;
        a.sR = Math.max(0, sa); b.sL = Math.max(0, sb); a.fR = f; b.fL = f; a.T = Math.max(a.T, sa + f); b.T = Math.max(b.T, sb + f); a.corner = true;
      } else a.corner = false;
    }
    for (const a of E) { a.T = Math.min(Math.max(a.T, 0.5), a.e.len * 0.42); if (a.end) a.e.t1 = a.T; else a.e.t0 = a.T; }
  }
}
// point on an arm at distance s from the node, offset d to the right of the outgoing direction
function armPt(a, s, d) { const e = a.e; edgeAt(e, a.end ? e.len - s : s, o1); const k = a.end ? -1 : 1; return [o1.x - o1.tz * k * d, o1.z + o1.tx * k * d]; }
const sideOf = (a, right) => { const r = a.end ? !right : right; return r ? a.e.R : a.e.L; };
const outer = code => code === 'q' || code === 'B' ? 0 : code === 'g' ? 1.2 : 1.6;

function paveLayer(b, e, code) {
  if (code === 'g') b.mat(T.asphalt, 0xb8b6b4);
  else if (e.k === 'bridge') b.mat(T.sand, 0xf0dcc0);
  else if (code === 't' || code === 's') b.mat(T.mosaic, 0xcfcac4);
  else b.mat(e.road.wide || e.x[0]<-170 ? T.chevron : T.mosaic, 0xf4ece2);
}
// One shallow, irregular depression per selected stretch. The visible patch
// and wheel samples share the same centre, radius and depth.
function wear(W, e, start, end) {
  if (e.ring || e.bridge || e.flush || e.road.bore || e.k !== 'asphalt' || end - start < 58) return;
  const p = {};
  if (e.id % 3 !== 1 && !e.road.tr) {
    edgeAt(e, start + (end - start) * (0.32 + e.id % 5 * 0.08), p);
    const d = (e.w / 4 + 0.72) * (e.id % 2 ? 1 : -1);
    const x = p.x - p.tz*d, z = p.z + p.tx*d, radius = 0.38 + e.id % 4 * 0.05;
    W.holes[e.id] = { x, z, radius, depth: 0.036 + (e.id % 5) * 0.009 };
    const b = W.detail(x,z);
    for (const scale of [1.2, 0.9]) {
      const outline = [];
      for (let i=0; i<10; i++) {
        const a = i * Math.PI / 5, r = scale * radius * (1 + 0.09 * Math.sin(i*4));
        outline.push([x+r*Math.cos(a),z+r*Math.sin(a)]);
      }
      b.mat(T.asphalt, scale > 1 ? 0xb5aa98 : 0x888379);
      b.cap2(outline, surf(x,z) + (scale > 1 ? 0.019 : 0.025));
    }
  }
  // Utility repairs, more common on the approaches than the main boulevards.
  for(let s=start+32+e.id%19; s<end-8; s+=e.main?119:68) {
    edgeAt(e,s,p);
    const d=(e.w/2-1.46)*(e.id%2 ? 1 : -1), b=W.detail(p.x,p.z);
    b.mat(T.asphalt,e.road.tr?0xb9b7b4:0xc2bdb6);
    stripe(b,e,s-1.3,s+1.5,d,1.2,.013,1.4);
    b.mat(T.asphalt,0x918c85);
    for(const sign of [-1,1]) stripe(b,e,s-1.3,s+1.5,d+.6*sign,.048,.016,1.4);
  }
  // Cast-iron kerb drains. Batch them into the existing detail tiles.
  for (let at = start + 16; at < end - 6; at += 42) {
    edgeAt(e, at, p);
    const d = (e.w/2 - 0.28) * (e.id % 2 ? 1 : -1);
    const x = p.x - p.tz*d, z = p.z + p.tx*d;
    const b = W.detail(x,z);
    b.push(x, surf(x,z)+0.018, z, Math.atan2(p.tx,-p.tz));
    b.mat(T.metal, 0x787777); b.box(0,0,0,0.42,0.01,0.64,'t');
    b.mat(T.dark, 0x403e40);
    for (let i=-3;i<=3;i++) b.box(0,0.012,i*0.08,0.34,0.01,0.043,'t');
    b.pop();
  }
}

export function buildRoads(W) {
  W.holes = [];
  junctions();
  // ---- straight stretches
  for (const e of edges) {
    const s0 = e.t0, s1 = e.len - e.t1, step = e.ring ? 9 : e.road.climb ? 4 : 7, n = Math.max(1, Math.round((s1 - s0) / step)), h = e.w / 2;
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const s = s0 + (s1 - s0) * i / n; edgeAt(e, s, o1);
      const { x, z, tx, tz } = o1, R = d => { const px = x - tz * d, pz = z + tx * d; return [px, surf(px, pz), pz]; };
      const cur = { s, x, z, tx, tz, L: R(-h), R: R(h), C: R(0), pl: inPlaza(x, z, -1) };
      if (prev) {
        const b = W.shell((x + prev.x) / 2, (z + prev.z) / 2); b.mat(surfLayer(e), surfTint(e));
        const P = prev, Q = cur, up = (p, u, v) => b.v(p[0], p[1], p[2], 0, 1, 0, u, v, 1), lift = e.flush ? 0.03 : 0;
        if (e.k === 'cobble' || e.k === 'bridge' || e.ring || h < 5) { const a = up(P.L, -h, P.s); up(P.R, h, P.s); up(Q.R, h, Q.s); up(Q.L, -h, Q.s); if (lift) for (let k = 0; k < 4; k++) b.P[(a + k) * 3 + 1] += lift; b.tri(a, a + 1, a + 2); b.tri(a, a + 2, a + 3); }
        else { // slightly darker, worn wheel tracks come from a crown split into two halves
          const a = up(P.L, -h, P.s); up(P.C, 0, P.s); up(P.R, h, P.s); up(Q.L, -h, Q.s); up(Q.C, 0, Q.s); up(Q.R, h, Q.s); for (const k of [0, 1]) { b.tri(a + k, a + k + 1, a + k + 4); b.tri(a + k, a + k + 4, a + k + 3); }
        }
        if (e.p > 0) for (const sd of [-1, 1]) {
          if (cur.pl || prev.pl) continue; const code = sd > 0 ? e.R : e.L, ex = outer(code), pa = sd > 0 ? P.R : P.L, pb = sd > 0 ? Q.R : Q.L;
          kerbStrip(b, W.mid((x + prev.x) / 2, (z + prev.z) / 2), e, code, [pa, pb], [[-P.tz * sd, P.tx * sd], [-Q.tz * sd, Q.tx * sd]], e.p + ex, [P.s, Q.s], sd);
        }
      }
      prev = cur;
    }
    if (e.k==='cobble' && !e.flush && s1-s0>6) {
      // Two courses of darker, straight drainage setts along the kerbs.
      const b=W.mid(e.x[e.n>>1],e.z[e.n>>1]);
      b.mat(T.setts,0x939497);
      for(const side of [-1,1]) stripe(b,e,s0,s1,side*(h-.17),.37,.019,3.8);
    }
    wear(W, e, s0, s1);
    markings(W, e, s0, s1);
  }
  // ---- junction patches
  for (const n of nodes) {
    const out = [], A = n.arms, m = A.length; if (m < 2) continue; const main = A.reduce((a, b) => b.e.w > a.e.w ? b : a).e;
    for (let i = 0; i < m; i++) {
      const a = A[i], b = A[(i + 1) % m]; out.push(armPt(a, a.T, -a.h), armPt(a, a.T, a.h));
      const inner = [], ho = a.h + 1, line = [armPt(a, a.T, a.h)];
      if (a.corner) {
        const c1 = Math.min(a.T, a.sR + a.fR), c2 = Math.min(b.T, b.sL + b.fL), p0 = armPt(a, c1, a.h), p2 = armPt(b, c2, -b.h);
        const C = [n.x + a.ux * a.sR - a.uz * a.h, n.z + a.uz * a.sR + a.ux * a.h];
        if (a.T - c1 > 0.6) { const k = Math.ceil((a.T - c1) / 6); for (let j = 1; j < k; j++) line.push(armPt(a, a.T - (a.T - c1) * j / k, a.h)); }
        const ns = a.fR > 8 ? 9 : 6; for (let j = 0; j <= ns; j++) { const t = j / ns, u = 1 - t; line.push([p0[0] * u * u + 2 * C[0] * u * t + p2[0] * t * t, p0[1] * u * u + 2 * C[1] * u * t + p2[1] * t * t]); }
        if (b.T - c2 > 0.6) { const k = Math.ceil((b.T - c2) / 6); for (let j = 1; j < k; j++) line.push(armPt(b, c2 + (b.T - c2) * j / k, -b.h)); }
      } else {
        const L = a.T + b.T, k = Math.max(2, Math.ceil(L / 6)); for (let j = 1; j < k; j++) { const s = L * j / k; if (s < a.T) line.push(armPt(a, a.T - s, a.h + (b.h - a.h) * s / L)); else line.push(armPt(b, s - a.T, -(a.h + (b.h - a.h) * s / L))); }
      }
      line.push(armPt(b, b.T, -b.h));
      // drop duplicates
      const ln = line.filter((p, j) => j === 0 || Math.hypot(p[0] - line[j - 1][0], p[1] - line[j - 1][1]) > 0.05);
      for (let j = 1; j < ln.length - 1; j++) out.push(ln[j]);
      // pavement round the corner
      const ca = sideOf(a, true), cb = sideOf(b, false), pa = a.e.p + outer(ca), pb = b.e.p + outer(cb);
      if (a.e.p > 0 && b.e.p > 0) {
        const nr = ln.map((p, j) => { const g = ln[Math.max(0, j - 1)], h2 = ln[Math.min(ln.length - 1, j + 1)]; let dx = h2[0] - g[0], dz = h2[1] - g[1]; const l = Math.hypot(dx, dz) || 1; return [dz / l, -dx / l]; });
        // offset outwards; keep the outer line from folding over itself on tight corners
        const op = ln.map((p, j) => { const t = j / (ln.length - 1), w = pa + (pb - pa) * t; return [p[0] + nr[j][0] * w, p[1] + nr[j][1] * w]; });
        if (a.corner) { const HA = a.h + pa, HB = b.h + pb, pc = cornerPt(n, a, b, HA, HB); if (pc) for (let j = 0; j < op.length; j++) {
          const qx = op[j][0] - n.x, qz = op[j][1] - n.z, da = qx * a.ux + qz * a.uz, db = qx * b.ux + qz * b.uz, la = -qx * a.uz + qz * a.ux, lb = qx * b.uz - qz * b.ux;
          if ((la < HA - 0.35 && da < pc[2] + a.fR + 1) || (lb < HB - 0.35 && db < pc[3] + b.fL + 1)) op[j] = [pc[0], pc[1]]; } }
        const bb = W.shell(n.x, n.z), bm = W.mid(n.x, n.z); let u = 0;
        for (let j = 1; j < ln.length; j++) {
          if (inPlaza(ln[j][0], ln[j][1], 1) || inPlaza(ln[j - 1][0], ln[j - 1][1], 1)) continue;
          const y0 = surf(ln[j - 1][0], ln[j - 1][1]), y1 = surf(ln[j][0], ln[j][1]), l = Math.hypot(ln[j][0] - ln[j - 1][0], ln[j][1] - ln[j - 1][1]);
          corner(bb, bm, a.e, ca === 'g' && cb !== 'g' ? cb : ca, ln[j - 1], ln[j], op[j - 1], op[j], y0, y1, u, l); u += l;
        }
      }
    }
    const b = W.shell(n.x, n.z); b.mat(surfLayer(main), surfTint(main)); const lift = A.every(a => a.e.flush) ? 0.03 : A.some(a => a.e.flush) ? 0.02 : 0, c = b.v(n.x, surf(n.x, n.z) + lift, n.z, 0, 1, 0, n.x, -n.z), f = b.n;
    const no = out.length; for (const t of [0.34, 0.67, 1]) for (const p of out) { const x = n.x + (p[0] - n.x) * t, z = n.z + (p[1] - n.z) * t; b.v(x, surf(x, z) + lift, z, 0, 1, 0, x, -z); } // rings keep the surface true to the driving height
    for (let i = 0; i < no; i++) { const j = (i + 1) % no; b.tri(c, f + j, f + i); for (const r of [0, no]) { b.tri(f + r + i, f + r + j, f + r + no + j); b.tri(f + r + i, f + r + no + j, f + r + no + i); } }
    if (main.ring) ringNodeLines(W, n); railCurves(W, n);
  }
  // ---- squares
  for (const p of PLAZAS) { const b = W.shell(p.x, p.z); b.mat(p.garage ? T.asphalt : T.cobble, 0xfff4e4); b.cap2([...p.poly].map(v => [v[0] + (v[0] - p.x) * 0.03, v[1] + (v[1] - p.z) * 0.03]), p.y); }
}
function cornerPt(n, a, b, ha, hb) { const s = Math.sin(a.phi), c = Math.cos(a.phi); if (Math.abs(s) < 0.1) return null; const sa = (hb + ha * c) / s, sb = (ha + hb * c) / s; return [n.x + a.ux * sa - a.uz * ha, n.z + a.uz * sa + a.ux * ha, sa, sb]; }
function kerbStrip(b, m, e, code, pts, nr, w, ss, sd) {
  const [p, q2] = pts, K = code === 'g' ? 0.02 : KERB, k = 0.28, A = (P, N, d, y) => [P[0] + N[0] * d, P[1] + y, P[2] + N[1] * d];
  const a0 = p, a1 = q2, b0 = A(p, nr[0], 0.02, K), b1 = A(q2, nr[1], 0.02, K), c0 = A(p, nr[0], k, K), c1 = A(q2, nr[1], k, K), d0 = A(p, nr[0], w, K), d1 = A(q2, nr[1], w, K);
  const Q = (x, y, z, w2, u0, v0, u1, v1, b = m) => sd < 0 ? b.quad(...x, ...y, ...z, ...w2, u0, v0, u1, v1) : b.quad(...y, ...x, ...w2, ...z, u0, v0, u1, v1);
  if (code !== 'g') { m.mat(T.sand, 0xc9c2b8, 0.8, 1); Q(a0, a1, b1, b0, ss[0], 0, ss[1], K); m.mat(T.sand, 0xd8d0c4); for (const q3 of [b0, b1, c0, c1]) q3[1] += 0.012; Q(b0, b1, c1, c0, ss[0], 0, ss[1], k); }
  paveLayer(b, e, code);
  if (code==='b') { b.ao0=.93; b.ao1=.5; }
  Q(code === 'g' ? a0 : a0.map((v, i) => i === 1 ? c0[1] : v), code === 'g' ? a1 : a1.map((v, i) => i === 1 ? c1[1] : v), d1, d0, ss[0], 0, ss[1], w, b);
}
function corner(b, m, e, code, p, q2, op, oq, y0, y1, u, l) {
  const K = code === 'g' ? 0.02 : KERB; m.mat(T.sand, 0xc9c2b8, 0.8, 1); m.quad(p[0], y0, p[1], q2[0], y1, q2[1], q2[0], y1 + K, q2[1], p[0], y0 + K, p[1], u, 0, u + l, K);
  paveLayer(b, e, code); const i = b.v(p[0], y0 + K, p[1], 0, 1, 0, p[0], -p[1]); b.v(q2[0], y1 + K, q2[1], 0, 1, 0, q2[0], -q2[1]); b.v(oq[0], y1 + K, oq[1], 0, 1, 0, oq[0], -oq[1]); b.v(op[0], y0 + K, op[1], 0, 1, 0, op[0], -op[1]); b.tri(i, i + 1, i + 2); b.tri(i, i + 2, i + 3);
}
/** thin strip painted on the road between distances s0..s1 at lateral offset d */
export function stripe(b, e, s0, s1, d, w, y = 0.022, step = 6) {
  const n = Math.max(1, Math.ceil((s1 - s0) / step)); let a = -1;
  for (let i = 0; i <= n; i++) {
    const s = s0 + (s1 - s0) * i / n; edgeAt(e, s, o1); const l = d - w / 2, r = d + w / 2, xl = o1.x - o1.tz * l, zl = o1.z + o1.tx * l, xr = o1.x - o1.tz * r, zr = o1.z + o1.tx * r;
    const c = b.v(xl, surf(xl, zl) + y, zl, 0, 1, 0, l, s); b.v(xr, surf(xr, zr) + y, zr, 0, 1, 0, r, s); if (a >= 0) { b.tri(a, a + 1, c + 1); b.tri(a, c + 1, c); } a = c;
  }
}
function markings(W, e, s0, s1) {
  const B = s => { edgeAt(e, s, o1); return W.mid(o1.x, o1.z); };
  const dash = (d, len, gap, w, col) => { for (let s = s0 + 1; s + len < s1; s += len + gap) { const b = B(s); b.mat(T.paint, col); stripe(b, e, s, s + len, d, w); } };
  const line = (d, w, col, a = s0, z = s1) => { for (let s = a; s < z - 0.5; s += 36) { const t = Math.min(z, s + 36), b = B((s + t) / 2); b.mat(T.paint, col); stripe(b, e, s, t, d, w, 0.022, e.ring ? 9 : 7); } };
  const W0 = 0xf6f0e4;
  if (e.ring) { for (const k of [-1, 1]) { line(k * 1.05, 0.16, W0); line(k * 12.45, 0.18, W0); dash(k * 4.85, 4, 8, 0.15, W0); dash(k * 8.65, 4, 8, 0.15, W0); } return; }
  if (e.road.wide) { for (const k of [-1, 1]) { line(k * 3.1, 0.14, W0, s0 + 2, s1 - 2); line(k * (e.w / 2 - 0.35), 0.1, W0); } for (let s = s0 + 2; s < s1 - 2; s += 36) { const t = Math.min(s1 - 2, s + 36), b = B((s + t) / 2); b.mat(T.setts, 0xd2c6b8); stripe(b, e, s, t, 0, 6.0, 0.014, 7); } return; }
  if (e.k !== 'asphalt') { if (e.road.tr) rails(W, e, s0, s1); return; }
  if (e.road.tr) { rails(W, e, s0, s1); } else if (e.w >= 11) dash(0, 3, 4.5, 0.13, W0);
  if (e.main && !e.road.climb) for (const k of [-1, 1]) line(k * (e.w / 2 - 0.35), 0.1, W0);
  // zebra crossings
  if (e.main && e.w >= 11 && e.len > 60 && !e.bridge) for (const [s, n] of [[s0 + 1.2, e.a], [s1 - 4.2, e.b]]) if (nodes[n].ends.length > 2 && !nodes[n].ring && !inPlaza(nodes[n].x, nodes[n].z)) { const b = B(s); b.mat(T.paint, W0); for (let d = -e.w / 2 + 0.7; d < e.w / 2 - 0.4; d += 1.05) stripe(b, e, s, s + 3, d, 0.52, 0.03); }
}
export function rails(W, e, s0, s1) {
  const a = e.t0 ? 0 : 0;
  for (let s = 0; s < e.len; s += 40) {
    const t = Math.min(e.len, s + 40); edgeAt(e, (s + t) / 2, o1); const b = W.mid(o1.x, o1.z);
    for (const c of [-1.75, 1.75]) { b.mat(T.setts, 0xb9b2ab); stripe(b, e, s, t, c, 2.35, 0.018, 4); b.mat(T.metal, 0xb8b2ac); for (const r of [-0.72, 0.72]) {
      b.mat(T.metal,0x544d42); stripe(b,e,s,t,c+r,.16,.03,4);
      b.mat(T.metal,0xbab9b6); stripe(b,e,s,t,c+r+Math.sign(r)*.025,.082,.038,4);
    } }
  }
}
/** tram curves where lines branch at a junction */
function railCurves(W, n) {
  const A = n.arms.filter(a => a.e.road.tr); if (A.length < 3) return; const b = W.mid(n.x, n.z), D = 15;
  for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const p = A[i], q = A[j]; if (p.ux * q.ux + p.uz * q.uz < -0.75 || p.e.len < D * 2 || q.e.len < D * 2) continue;
    for (const c of [-1.75, 1.75]) { const a = armPt(p, D, c), z = armPt(q, D, -c), pt = t => { const u = 1 - t; return [u * u * a[0] + 2 * u * t * m[0] + t * t * z[0], u * u * a[1] + 2 * u * t * m[1] + t * t * z[1]]; }; // corner point: where both track centre lines meet
      const cr = p.ux * q.uz - p.uz * q.ux, k = ((z[0] - a[0]) * q.uz - (z[1] - a[1]) * q.ux) / cr, m = [a[0] + p.ux * k, a[1] + p.uz * k]; if (Math.abs(cr) < 0.2) continue;
      for (const [d, w, y, mat, tint] of [[0, 2.35, 0.026, T.setts, 0xb9b2ab], [-0.72, 0.11, 0.042, T.metal, 0xb8b2ac], [0.72, 0.11, 0.042, T.metal, 0xb8b2ac]]) { b.mat(mat, tint); let l = -1; for (let i = 0; i <= 12; i++) { const t = i / 12, o = pt(t), g = pt(Math.min(1, t + 0.01)), h = pt(Math.max(0, t - 0.01)), dx = g[0] - h[0], dz = g[1] - h[1], L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L, P = s => { const x = o[0] + nx * s, z = o[1] + nz * s; return b.v(x, surf(x, z) + y, z, 0, 1, 0, s, t * 20); }, v = P(d - w / 2); P(d + w / 2); if (l >= 0) { b.tri(l, l + 1, v + 1); b.tri(l, v + 1, v); } l = v; } } } }
}
function ringNodeLines(W, n) {
  // keep the outer ring lines running through the junctions
  for (const a of n.arms) if (a.e.ring) { const e = a.e, s0 = a.end ? e.len - a.T : 0, s1 = a.end ? e.len : a.T, b = W.mid(n.x, n.z); b.mat(T.paint, 0xf6f0e4); stripe(b, e, s0, s1, -12.45, 0.18, 0.022, 9); for (let s = s0; s + 3 <= s1; s += 8) for (const d of [-8.65, -4.85, 4.85]) stripe(b, e, s, s + 3, d, 0.15, 0.022, 9); }
}
