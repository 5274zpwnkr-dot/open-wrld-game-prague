// Prague's houses: continuous rows with shopfronts, cornices, tiled roofs, dormers, gables and corner turrets.
import { T, SIZE } from './layers.js';
import { rng } from './lots.js';
import { sdAt } from './blocks.js';
import { query, terrain, riverSd } from './roads.js';
import { RESERVED } from './landmarks.js';
import { inBox } from './lots.js';

export const GROUND = 4.3, FLOOR = 3.35;
const PASTEL = [0xf4dfb0, 0xf6ecd8, 0xf0c6b6, 0xd2dcc2, 0xe8c698, 0xf2d6b2, 0xf8f2e6, 0xe6d2c4, 0xecb8a2, 0xdce3da, 0xf0e2c0, 0xe2caae, 0xd4dbe4, 0xf0cfc8, 0xc8d6d4];
const TILE = [0xf2c4ac, 0xe8b098, 0xffd2b4, 0xd8a088, 0xf6bc9a, 0xe0a890], SLATE = [0x9a9ca8, 0x8a8c94, 0xb0a8a4];
const OLD = ['f0', 'f5', 'f4', 'f10', 'f1', 'f0', 'f2', 'f5', 'f6', 'f9'], NEW = ['f2', 'f3', 'f6', 'f11', 'f7', 'f0', 'f8', 'f11', 'f3', 'f9'], SUB = ['f4', 'f11', 'f8', 'f4', 'f5', 'f7'];
export const district = (x, z) => (x < -170 && x > -640 && z < 290 && z > -400) || (x > -110 && x < 485 && z < 160 && z > -300 && !(x > 150 && z < -165)) ? 'old' : 'new';
const pick = (a, r) => a[Math.min(a.length - 1, (r * a.length) | 0)];
const mix = (c, k) => { const f = v => Math.round(v + (255 - v) * k); return f(c >> 16 & 255) << 16 | f(c >> 8 & 255) << 8 | f(c & 255); };

export function* buildHouses(W, lots) {
  let i = 0; for (const l of lots) { house(W, l); if (++i % 40 === 0) yield i / lots.length * 0.95; } inner(W); yield 1;
}
function house(W, l) {
  const [A, B, Bi, Ai] = l.p, R = rng(l.id * 2654435761 + 7), cx = (A[0] + Bi[0]) / 2, cz = (A[1] + Bi[1]) / 2, sub = l.code === 's', dist = sub ? 'sub' : district(cx, cz), old = dist === 'old';
  const b = W.shell(cx, cz), D = W.detail((A[0] + B[0]) / 2, (A[1] + B[1]) / 2), M = W.mid(cx, cz);
  for (let i = 0; i < 4; i++) W.obs.wall(...l.p[i], ...l.p[(i+1)%4]);
  // seen from the street: left = B, right = A
  const ex = -l.dx, ez = -l.dz, ox = -l.nx, oz = -l.nz, w = l.w; // e: along the front to the right, o: out to the street
  const style = pick(sub ? SUB : old ? OLD : NEW, R()), layer = T[style], modern = style === 'f8', tint = style === 'f7' ? pick([0xfff0e6, 0xf6e0d0], R()) : pick(PASTEL, R()), light = mix(tint, 0.55);
  let n = sub ? 1 + (R() * 3 | 0) : old ? 2 + (R() * 2.4 | 0) : 3 + (R() * 2.5 | 0); if (l.plaza) n = 3 + (R() * 1.5 | 0); if (cx < -170 && old) n = Math.min(n, 2 + (R() * 1.5 | 0)); if (l.edge && l.edge.name === 'Na Kampě') n = 1 + (R() * 1.7 | 0); n = Math.max(1, n);
  const gh = sub ? 3.7 : GROUND, fh = FLOOR * (0.96 + R() * 0.09), yG = Math.max(l.yA, l.yB) + 0.12, yB = Math.min(l.yA, l.yB) - 1.2, h = yG + gh + n * fh + 0.35, nb = Math.max(1, Math.round(w / 3.15));
  const P = (t, out = 0) => [B[0] + ex * w * t + ox * out, B[1] + ez * w * t + oz * out];
  l.h = h; l.nb = nb; l.n = n; l.yG = yG; l.gh = gh; l.fh = fh;
  // ---- front
  const shops = !sub && (l.edge && l.edge.main || l.plaza || old), type = R(), arc = type < 0.16 && (l.plaza || old), bay = [];
  for (let k = 0; k < nb; k++) { const r = R(); bay.push(arc ? [T.arcade, r < 0.5 ? 0 : 1] : shops && r < 0.58 ? pick([[T.shopA, 0], [T.shopA, 1], [T.shopB, 0], [T.shopB, 1], [T.arcade, 2], [T.arcade, 3]], R()) : modern ? [T.arcade, 2] : pick([[T.shopA, 3], [T.shopB, 3], [T.shopA, 3]], R())); }
  if (!arc) bay[(R() * nb) | 0] = R() < 0.72 ? [T.shopA, 2] : [T.shopB, 2];
  for (let k = 0; k < nb; k++) { const p = P(k / nb), q = P((k + 1) / nb), [L, c] = bay[k], u = (c & 1) * 4.2, v = c < 2 ? 4.2 : 0; b.mat(L, light, 0.60, 1); b.quad(p[0], yG, p[1], q[0], yG, q[1], q[0], yG + gh, q[1], p[0], yG + gh, p[1], u, v, u + 4.2, v + 4.2); }
  const L0 = P(0), R0 = P(1); b.mat(T.sand, 0xcabda8, 0.45, 0.62); b.wall(L0[0], L0[1], R0[0], R0[1], yB, yG);
  const uo = (R() * 2 | 0) * 3.2, vo = (R() * 2 | 0) * 3.2; b.mat(layer, tint, 0.93, 1); b.quad(L0[0], yG + gh, L0[1], R0[0], yG + gh, R0[1], R0[0], h, R0[1], L0[0], h, L0[1], uo, vo, uo + nb * 3.2, vo + n * 3.2 + 0.33);
  // ---- roof line
  const flat = modern && R() < 0.75, depth = Math.hypot((A[0] + B[0] - Ai[0] - Bi[0]) / 2, (A[1] + B[1] - Ai[1] - Bi[1]) / 2), rise = flat ? 0 : Math.min(8.5, depth * 0.5 * (old ? 0.98 : 0.82) * (0.92 + R() * 0.16)), mans = !flat && !old && !sub && R() < 0.42;
  const mL = [(B[0] + Bi[0]) / 2, (B[1] + Bi[1]) / 2], mR = [(A[0] + Ai[0]) / 2, (A[1] + Ai[1]) / 2], top = h + rise, side = mix(tint, 0.12);
  // party walls and back
  for (const [open, p, q] of [[l.openB, Bi, B], [l.openA, A, Ai]]) { b.mat(T.plaster, side, 0.55, 0.95); if (!open) b.wall(p[0], p[1], q[0], q[1], yB, h); else { const pw = Math.hypot(q[0] - p[0], q[1] - p[1]); b.wall(p[0], p[1], q[0], q[1], yB, yG + gh); b.mat(layer, tint, 0.93, 1); b.quad(p[0], yG + gh, p[1], q[0], yG + gh, q[1], q[0], h, q[1], p[0], h, p[1], uo, vo, uo + Math.max(1, Math.round(pw / 3.15)) * 3.2, vo + n * 3.2 + 0.33); } } b.mat(T.plaster, side, 0.55, 0.95); if (!flat) { b.tri3(Bi[0], h, Bi[1], B[0], h, B[1], mL[0], top, mL[1]); b.tri3(A[0], h, A[1], Ai[0], h, Ai[1], mR[0], top, mR[1]); }
  const bw = Math.hypot(Ai[0] - Bi[0], Ai[1] - Bi[1]); if (bw > 0.6) { const kb = Math.max(1, Math.round(bw / 3.2)) * 3.2; b.mat(T.f4, side, 0.62, 1); b.quad(Ai[0], yB + 1, Ai[1], Bi[0], yB + 1, Bi[1], Bi[0], h, Bi[1], Ai[0], h, Ai[1], 0, 0, kb, Math.round((h - yB - 1) / fh) * 3.2); }
  // cornice
  const c0 = P(0, 0), c1 = P(1, 0), o = flat ? 0.3 : 0.55, e0 = P(0, o), e1 = P(1, o); b.mat(T.plaster, light, 0.62, 0.95); b.quad(c0[0], h - 0.55, c0[1], c1[0], h - 0.55, c1[1], e1[0], h - 0.12, e1[1], e0[0], h - 0.12, e0[1]); b.ao0 = 1; b.quad(e0[0], h - 0.12, e0[1], e1[0], h - 0.12, e1[1], e1[0], h + 0.14, e1[1], e0[0], h + 0.14, e0[1]);
  b.rb = 0.35; const slate = !old && !sub && R() < 0.3 || mans && R() < 0.6; b.mat(slate ? T.slate : T.tiles, pick(slate ? SLATE : TILE, R()), 0.9, 1);
  if (flat) { b.mat(T.plaster, 0xc8c0b4); b.cap2([A, B, Bi, Ai].reverse(), h + 0.12); }
  else if (mans) { // steep lower part, flat upper part
    const f = 0.27, s = 0.62, y1 = h + 0.14 + rise * s, I = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], l1 = I(e0, mL, f), r1 = I(e1, mR, f), l2 = I(Bi, mL, f), r2 = I(Ai, mR, f), y2 = h + rise * 0.88;
    b.quad(e0[0], h + 0.14, e0[1], e1[0], h + 0.14, e1[1], r1[0], y1, r1[1], l1[0], y1, l1[1]); b.quad(l1[0], y1, l1[1], r1[0], y1, r1[1], mR[0], y2, mR[1], mL[0], y2, mL[1]);
    b.quad(Ai[0], h, Ai[1], Bi[0], h, Bi[1], l2[0], y1, l2[1], r2[0], y1, r2[1]); b.quad(r2[0], y1, r2[1], l2[0], y1, l2[1], mL[0], y2, mL[1], mR[0], y2, mR[1]);
    b.mat(T.plaster, side); b.quad(Bi[0], h, Bi[1], B[0], h, B[1], l1[0], y1, l1[1], l2[0], y1, l2[1]); b.quad(A[0], h, A[1], Ai[0], h, Ai[1], r2[0], y1, r2[1], r1[0], y1, r1[1]);
  } else { b.quad(e0[0], h + 0.14, e0[1], e1[0], h + 0.14, e1[1], mR[0], top, mR[1], mL[0], top, mL[1]); if (bw > 0.6) b.quad(Ai[0], h, Ai[1], Bi[0], h, Bi[1], mL[0], top, mL[1], mR[0], top, mR[1]); else { b.tri3(Ai[0], h, Ai[1], mL[0], top, mL[1], mR[0], top, mR[1]); } }
  b.rb = 0;
  // depth of the front slope measured straight back from the street
  const half = Math.min(depth, Math.abs((mL[0] - B[0]) * l.nx + (mL[1] - B[1]) * l.nz), Math.abs((mR[0] - A[0]) * l.nx + (mR[1] - A[1]) * l.nz)) + 0.55, gabled = !flat && old && w < 14.5 && w > 6 && R() < 0.34 && !l.cornerA && !l.cornerB;
  if (gabled) frontGable(b, P, w, h, rise, half, R, tint, light, style === 'f1');
  else if (!flat && half > 3.5) { const nd = mans ? nb : (R() * Math.min(4, nb)) | 0; for (let k = 0; k < nd; k++) { const t = (k + 0.5) / nd; if ((l.cornerA && t > 0.75) || (l.cornerB && t < 0.25)) continue; dormer(M, P, t, h, rise, half, R, light, mans, old); } }
  if (!flat) { const nc = 1 + (R() * 2 | 0); for (let k = 0; k < nc; k++) { const t = k ? 0.88 : 0.1, x = mL[0] + (mR[0] - mL[0]) * t, z = mL[1] + (mR[1] - mL[1]) * t, H = 1.3 + R(); M.rb = 0.35; M.push(x, top - 0.9, z, Math.atan2(ex, -ez)); M.mat(R() < 0.5 ? T.brick : T.plaster, 0xe6d2c2, 0.9, 1); M.box(0, 0, 0, 1.1, H, 0.62); M.color(0x5a4a42).box(0, H, 0, 1.25, 0.14, 0.78); M.pop(); M.rb = 0; } }
  // ---- corner turrets
  if (!sub && !flat && w > 7) for (const [on, V] of [[l.cornerA, A], [l.cornerB, B]]) if (on && R() < (old ? 0.13 : 0.36)) {
    const x = V[0] + l.nx * 0.9 + (V === A ? l.dx : -l.dx) * 0.9, z = V[1] + l.nz * 0.9 + (V === A ? l.dz : -l.dz) * 0.9, r = 2.35, y0 = yG + gh, y1 = h + 2.4;
    b.mat(T.plaster, light); b.lathe(x, z, [[0.9, y0 - 1.1], [r * 0.8, y0 - 0.5], [r, y0]], 10); b.mat(layer, tint); b.lathe(x, z, [[r, y0], [r, y1]], 10); b.mat(T.plaster, light); b.lathe(x, z, [[r, y1], [r + 0.4, y1 + 0.35], [r + 0.4, y1 + 0.6]], 10); b.rb = 0.3; b.mat(R() < 0.55 ? T.copper : T.slate, R() < 0.5 ? 0xe4f2e8 : 0xb0b0b8);
    if (R() < 0.5) b.lathe(x, z, [[r + 0.4, y1 + 0.6], [r + 0.2, y1 + 1.6], [r * 0.72, y1 + 2.8], [r * 0.34, y1 + 3.6], [r * 0.3, y1 + 4.3], [r * 0.42, y1 + 4.7], [0.1, y1 + 6.2], [0.05, y1 + 7.6]], 10); else b.lathe(x, z, [[r + 0.45, y1 + 0.6], [r * 0.5, y1 + 3.4], [0.05, y1 + 7.8]], 8, true); b.rb = 0;
  }
  // ---- relief that is only worth drawing from nearby
  const bx = w / nb, ped = style === 'f0' || style === 'f2' || style === 'f6' || style === 'f11', hd = Math.atan2(ex, -ez) - Math.PI / 2; D.push(L0[0], 0, L0[1], hd); // local x runs along the front, -z... towards the street is +z
  D.mat(T.plaster, light, 0.75, 1); slab(D, 0, w, yG + gh - 0.10, 0.26, 0.26); if (!modern && n > 2) slab(D, 0, w, h - 0.35 - fh, 0.13, 0.16);
  for (let j = 0; j < n; j++) for (let k = 0; k < nb; k++) {
    const x = (k + 0.5) * bx, y = yG + gh + j * fh; if (modern) { if (k % 2 === 0) slab(D, x - bx * 0.36, x + bx * 0.36, y + 0.55, 0.1, 0.14); continue; }
    slab(D, x - 0.82, x + 0.82, y + 0.52, 0.12, 0.2); if (style === 'f10' || style === 'f4' || style === 'f7') continue;
    if (ped && (j + k) % 2 === 0 && j < 2) wedge(D, x, 1.72, y + 2.83, 0.42, 0.26); else if (style !== 'f3' && style !== 'f5') slab(D, x - 0.84, x + 0.84, y + 2.9, 0.15, 0.24);
    if (j === 1 && (style === 'f3' || style === 'f11') && k === (nb >> 1)) balcony(D, x, y + 0.35, Math.min(3, bx * 1.3));
  }
  for (let k = 0; k < nb; k++) { const [Lr, c] = bay[k], x = (k + 0.5) * bx; if (Lr !== T.shopA && Lr !== T.shopB && Lr !== T.arcade) continue;
    if ((Lr === T.shopA && c === 1) || (Lr === T.shopB && c === 1) || (Lr === T.arcade && c === 3)) { const col = Lr === T.shopA ? 0xc05a48 : Lr === T.shopB ? 0x7098b8 : 0x60a080, a = x - bx * 0.43, z = x + bx * 0.43, y = yG + 2.85; D.mat(T.plain, col); const m = 6; for (let i = 0; i < m; i++) { D.color(i & 1 ? 0xfff4e2 : col); const p = a + (z - a) * i / m, q = a + (z - a) * (i + 1) / m; D.quad(p, y - 0.55, 1.15, q, y - 0.55, 1.15, q, y + 0.12, 0.05, p, y + 0.12, 0.05); D.quad(p, y - 0.78, 1.15, q, y - 0.78, 1.15, q, y - 0.55, 1.15, p, y - 0.55, 1.15); } D.mat(T.plain, 0x6a5040, 0.6, 0.6); D.quad(z, y - 0.55, 1.15, a, y - 0.55, 1.15, a, y + 0.1, 0.05, z, y + 0.1, 0.05); }
    else if (c === 0 && k % 2 === 0 && Lr !== T.arcade) { D.mat(T.metal, 0x504840); D.box(x + bx * 0.45, yG + 3.35, 0.45, 0.05, 0.05, 0.9); D.mat(T.gold, Lr === T.shopA ? 0xffe0a0 : 0xd8a878); D.box(x + bx * 0.45, yG + 2.55, 0.5, 0.08, 0.75, 0.62, 'ewsn'); }
  }
  // Projecting frames, stone thresholds and a pair of enamel address plates.
  if (shops && w > 6 && Math.abs(cx + 75) < 280 && Math.abs(cz - 100) < 300) {
    D.mat(T.sand, light);
    for (let j = 0; j <= nb; j++) D.box(j*bx, yG, 0.06, 0.16, gh, 0.17, 'sew');
    slab(D, 0, w, yG, 0.14, 0.23);
    for (const [k,col] of [[0,0xbc302a],[1,0x28598b]]) {
      D.mat(T.metal, col); D.box(0.35+k*0.33, yG+2.35, 0.07, 0.30,0.22,0.055,'s');
    }
  }
  if (R() < 0.5) { D.mat(T.metal, 0xd0c0ae); D.box(0.16, yG, 0.1, 0.14, h - yG - 0.4, 0.14, 'sew'); }
  D.pop();
}
const slab = (D, x0, x1, y, t, d) => { D.quad(x0, y, d, x1, y, d, x1, y + t, d, x0, y + t, d); const a = D.ao0, b = D.ao1; D.ao0 = D.ao1 = 0.5; D.quad(x0, y, 0, x1, y, 0, x1, y, d, x0, y, d); D.ao0 = a; D.ao1 = b; };
const wedge = (D, x, w, y, h, d) => { const a = x - w / 2, b = x + w / 2; D.tri3(a, y, d, b, y, d, x, y + h, d); D.quad(a, y, d, x, y + h, d, x, y + h, 0, a, y, 0); D.quad(x, y + h, d, b, y, d, b, y, 0, x, y + h, 0); const o = D.ao0; D.ao0 = 0.5; D.quad(a, y, 0, b, y, 0, b, y, d, a, y, d); D.ao0 = o; };
function balcony(D, x, y, w) { D.mat(T.sand, 0xe8dcc6, 0.6, 1); D.box(x, y, 0.5, w, 0.16, 1, 'sewtb'); D.mat(T.metal, 0x3a3634); D.box(x, y + 1.0, 0.95, w, 0.06, 0.05, 'snt'); for (let i = 0; i <= 8; i++) D.box(x - w / 2 + 0.05 + (w - 0.1) * i / 8, y + 0.16, 0.95, 0.03, 0.86, 0.03, 'sew'); }
const WIN = [6.4 * 0.13, 6.4 * 0.37, 6.4 * (1 - 214 / 512), 6.4 * (1 - 50 / 512)];
function dormer(b, P, t, h, rise, half, R, light, mans, old) {
  const f = mans ? 0.04 : 0.16 + R() * 0.12, sl = mans ? rise * 0.62 / (half * 0.27) : rise / half, dw = 1.35, dh = 1.55, out = 0.55 - f * half, y0 = h + 0.14 + f * half * sl, back = out - dh / sl, y1 = y0 + dh, wv = P(1), w0 = P(0), L = Math.hypot(wv[0] - w0[0], wv[1] - w0[1]), a = t - dw / 2 / L, c = t + dw / 2 / L, p = P(a, out), q = P(c, out), r = P(c, back), s = P(a, back);
  b.mat(T.f4, light, 0.9, 1); b.quad(p[0], y0, p[1], q[0], y0, q[1], q[0], y1, q[1], p[0], y1, p[1], WIN[0], WIN[2], WIN[1], WIN[3]); b.mat(T.plaster, light, 0.8, 0.95); b.tri3(s[0], y1, s[1], p[0], y0, p[1], p[0], y1, p[1]); b.tri3(q[0], y0, q[1], r[0], y1, r[1], q[0], y1, q[1]);
  b.rb = 0.3; b.mat(T.tiles, 0xe8b498, 0.95, 1); const g = 0.75, m = P(t, out + 0.15), n = P(t, back - g / sl), P2 = P(a - 0.15 / L, out + 0.15), Q2 = P(c + 0.15 / L, out + 0.15);
  if (old || mans) { b.quad(P2[0], y1, P2[1], m[0], y1 + g, m[1], n[0], y1 + g, n[1], s[0], y1, s[1]); b.quad(m[0], y1 + g, m[1], Q2[0], y1, Q2[1], r[0], y1, r[1], n[0], y1 + g, n[1]); b.mat(T.plaster, light); b.tri3(P2[0], y1, P2[1], Q2[0], y1, Q2[1], m[0], y1 + g, m[1]); }
  else { const e = P(c, back - 0.5 / sl), d = P(a, back - 0.5 / sl); b.quad(P2[0], y1, P2[1], Q2[0], y1, Q2[1], e[0], y1 + 0.5, e[1], d[0], y1 + 0.5, d[1]); } b.rb = 0;
}
const SHAPES = [ // half outlines of baroque and renaissance gables: [half width, height]
  [[0.5, 0], [0.5, 0.12], [0.43, 0.16], [0.36, 0.3], [0.33, 0.48], [0.36, 0.5], [0.36, 0.56], [0.25, 0.6], [0.2, 0.74], [0.21, 0.8], [0.12, 0.93], [0, 1]],
  [[0.5, 0], [0.5, 0.2], [0.4, 0.2], [0.4, 0.42], [0.3, 0.42], [0.3, 0.64], [0.19, 0.64], [0.19, 0.84], [0.08, 0.84], [0.08, 1], [0, 1]],
  [[0.5, 0], [0.48, 0.16], [0.4, 0.3], [0.38, 0.52], [0.26, 0.6], [0.24, 0.78], [0, 1]],
];
function frontGable(b, P, w, h, rise, half, R, tint, light) {
  const S = SHAPES[(R() * 3) | 0], g = 0.92, H = rise * 1.12, pts = [...S.map(p => [0.5 - p[0] * g, p[1] * H]), ...S.slice(0, -1).reverse().map(p => [0.5 + p[0] * g, p[1] * H])]; const o = 0.56, base = h + 0.12;
  b.mat(T.plaster, tint, 1, 1); const c = P(0.5, o), i0 = b.v(c[0], base, c[1], 0, 0, 1, 0, 0); const q0 = P(0, 1), q1 = P(0, 0), nx = q0[0] - q1[0], nz = q0[1] - q1[1]; b.N[i0 * 4] = nx * 127; b.N[i0 * 4 + 2] = nz * 127; const k = pts.map(p => { const v = P(p[0], o); return b.v(v[0], base + p[1], v[1], nx, 0, nz, p[0] * w, p[1]); }); for (let i = 0; i < k.length - 1; i++) b.tri(i0, k[i + 1], k[i]);
  // the edge of the gable, and a back face so that it is solid from behind
  b.mat(T.sand, light, 0.9, 1); for (let i = 0; i < pts.length - 1; i++) { const p = P(pts[i][0], o + 0.08), q = P(pts[i + 1][0], o + 0.08), r = P(pts[i + 1][0], o - 0.4), s = P(pts[i][0], o - 0.4); b.quad(q[0], base + pts[i + 1][1], q[1], p[0], base + pts[i][1], p[1], s[0], base + pts[i][1], s[1], r[0], base + pts[i + 1][1], r[1]); b.quad(p[0], base + pts[i][1], p[1], q[0], base + pts[i + 1][1], q[1], r[0], base + pts[i + 1][1], r[1], s[0], base + pts[i][1], s[1]); }
  const W1 = w * g / 2, rr = rise * 0.84, lf = P(0.5 - g * 0.4, o - 0.35), rt = P(0.5 + g * 0.4, o - 0.35), md = P(0.5, o - 0.35), bk = P(0.5, 0.55 - half * 0.84), lb = P(0.5 - g * 0.4, 0.5), rb = P(0.5 + g * 0.4, 0.5);
  b.rb = 0.35; b.mat(T.tiles, 0xeeb89e); b.quad(lf[0], h, lf[1], md[0], h + rr, md[1], bk[0], h + rr, bk[1], lb[0], h, lb[1]); b.quad(md[0], h + rr, md[1], rt[0], h, rt[1], rb[0], h, rb[1], bk[0], h + rr, bk[1]); b.rb = 0;
  const L = w, a = 0.5 - 0.68 / L, d = 0.5 + 0.68 / L; for (const [x, y] of w > 9 ? [[-0.13, 0.1], [0.13, 0.1], [0, 0.46]] : [[0, 0.16]]) { const p = P(a + x, o + 0.03), q = P(d + x, o + 0.03), y0 = base + y * H; b.mat(T.f4, light); b.quad(p[0], y0, p[1], q[0], y0, q[1], q[0], y0 + 1.75, q[1], p[0], y0 + 1.75, p[1], WIN[0], WIN[2], WIN[1], WIN[3]); }
}
/** Courtyard houses that fill the inside of large blocks: only seen from above. */
function inner(W) {
  const q = {}, R = rng(77); for (let z = -340; z < 640; z += 15) for (let x = -440; x < 800; x += 15) {
    const px = x + (R() - 0.5) * 5, pz = z + (R() - 0.5) * 5, s = sdAt(px, pz), r = R(), r2 = R(), r3 = R(); if (s < 23 || r < 0.3 || riverSd(px, pz) < 34 || (px < -430 && pz > 200)) continue; if (RESERVED.some(o => inBox(o, px, pz, 11))) continue; const y = terrain(px, pz); if (y > 32 || y < 3) continue;
    let a = 0; { const e = 6, gx = sdAt(px + e, pz) - sdAt(px - e, pz), gz = sdAt(px, pz + e) - sdAt(px, pz - e); a = Math.hypot(gx, gz) > 0.5 ? Math.atan2(gz, gx) : 0; } const b = W.shell(px, pz), h = 6.5 + r2 * 9, sx = 9 + r3 * 4, sz = 13 + r * 5; W.obs.box(px, pz, sx / 2, sz / 2, a); b.push(px, y - 1, pz, a); b.mat(T.f4, pick(PASTEL, r3), 0.5, 1); b.box(0, 0, 0, sx, h, sz, 'nsew'); b.rb = 0.35; b.mat(T.tiles, pick(TILE, r2)); b.gable(0, h, 0, sx, sz, sx * 0.42, 0.4, T.plaster); b.rb = 0; b.pop();
  }
}
