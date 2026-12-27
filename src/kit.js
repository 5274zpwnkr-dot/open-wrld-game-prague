// Street furniture, trees, boats and simple cars. Every function draws into a Builder
// whose local frame is already in place: +x points away from the road, -z along it.
import { T } from './layers.js';
const PI = Math.PI;
const IRON = 0x4a4846;

/** smooth tube through [x, y, z, r] points */
export function tube(b, pts, n = 8) {
  const base = []; for (let i = 0; i < pts.length; i++) { const p = pts[i], a = pts[Math.max(0, i - 1)], c = pts[Math.min(pts.length - 1, i + 1)]; let dx = c[0] - a[0], dy = c[1] - a[1], dz = c[2] - a[2]; const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l; let rx = Math.abs(dy) > 0.9 ? 1 : -dz, rz = Math.abs(dy) > 0.9 ? 0 : dx, ry = 0; const d = rx * dx + ry * dy + rz * dz; rx -= d * dx; ry -= d * dy; rz -= d * dz; const m = Math.hypot(rx, ry, rz); rx /= m; ry /= m; rz /= m; const ux = dy * rz - dz * ry, uy = dz * rx - dx * rz, uz = dx * ry - dy * rx; base.push(b.n); for (let k = 0; k <= n; k++) { const t = k / n * PI * 2, C = Math.cos(t), S = Math.sin(t), nx = rx * C + ux * S, ny = ry * C + uy * S, nz = rz * C + uz * S; b.v(p[0] + nx * p[3], p[1] + ny * p[3], p[2] + nz * p[3], nx, ny, nz, k / n * 2, i); } }
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < n; k++) { const p = base[i] + k, q = base[i + 1] + k; b.tri(p, p + 1, q + 1); b.tri(p, q + 1, q); }
}
export function disc(b, x, y, z, r, n = 20) { const c = b.v(x, y, z, 0, 0, 1, 0, 0), k = b.n; for (let i = 0; i <= n; i++) { const a = i / n * PI * 2; b.v(x + Math.cos(a) * r, y + Math.sin(a) * r, z, 0, 0, 1, Math.cos(a) * r, Math.sin(a) * r); } for (let i = 0; i < n; i++) b.tri(c, k + i, k + i + 1); }
/** upright flat bar seen from both sides, running along z */
export const bar = (b, x, y0, y1, z, w) => { b.quad(x, y0, z + w / 2, x, y0, z - w / 2, x, y1, z - w / 2, x, y1, z + w / 2); b.quad(x, y0, z - w / 2, x, y0, z + w / 2, x, y1, z + w / 2, x, y1, z - w / 2); };

// ---------------------------------------------------------------- lamps
export function lantern(b, x, y, z, s = 1) { b.glow = 1; b.mat(T.plain, 0xffe6b0); b.lathe(x, z, [[0.13 * s, y], [0.23 * s, y + 0.5 * s]], 4, true); b.glow = 0; b.mat(T.metal, IRON); b.lathe(x, z, [[0.29 * s, y + 0.5 * s], [0.06 * s, y + 0.76 * s], [0.01, y + 0.92 * s]], 4, true); }
/** cast-iron street lamp. arms = 1, 2 or 3 lanterns */
export function lamp(b, arms = 1, h = 4.4) {
  b.mat(T.metal, IRON, 0.8, 1); b.lathe(0, 0, [[0.21, 0], [0.19, 0.5], [0.09, 0.7], [0.055, h]], 5);
  if (arms === 1) lantern(b, 0, h, 0, 1.15); else { for (const k of arms === 2 ? [-1, 1] : [-1, 0, 1]) { if (k) { b.mat(T.metal, IRON); b.beam(0, h - 0.5, 0, 0, h - 0.12, k * 0.62, 0.05); b.beam(0, h - 0.12, k * 0.62, 0, h, k * 0.62, 0.04); } lantern(b, 0, k ? h : h + 0.5, k * 0.62); } }
}
export function wallLamp(b, y = 3.9) { b.mat(T.metal, IRON); b.beam(0, y, 0, -0.75, y + 0.3, 0, 0.05); b.beam(0, y + 0.55, 0, -0.75, y + 0.3, 0, 0.04); lantern(b, -0.78, y - 0.5, 0, 1); }
/** tall modern mast with one or two arms over the road (towards -x, and +x for two) */
export function mast(b, h = 9, both = false) { b.mat(T.metal, 0x9a9a98, 0.8, 1); b.lathe(0, 0, [[0.13, 0], [0.07, h]], 5); for (const s of both ? [-1, 1] : [-1]) { b.mat(T.metal, 0x9a9a98); b.beam(0, h - 0.2, 0, s * 2.1, h + 0.25, 0, 0.08); b.box(s * 2.3, h + 0.17, 0, 0.9, 0.12, 0.3, 'nsewt'); b.glow = 1; b.mat(T.plain, 0xffd694); b.quad(s * 2.3 - 0.4, h + 0.165, -0.12, s * 2.3 + 0.4, h + 0.165, -0.12, s * 2.3 + 0.4, h + 0.165, 0.12, s * 2.3 - 0.4, h + 0.165, 0.12); b.glow = 0; } }

// ---------------------------------------------------------------- pavement things
/** cast-iron railing panel from the cut-out texture, running from s0 to s1 along -z of the frame */
export function railing(L, x, y0, y1, s0, s1, h = 0.75) { L.mat(T.rail, 0xffffff, 0.8, 1); const n = L.quad(x, y0, -s0, x, y1, -s1, x, y1 + h, -s1, x, y0 + h, -s0, 0, 0, Math.max(1, Math.round((s1 - s0) / 2.25)) * 2.25, 0.75); return n; }
export function bench(b) { b.mat(T.metal, IRON); for (const z of [-0.75, 0.75]) b.box(0, 0, z, 0.42, 0.42, 0.06, 'nsew'); b.mat(T.plain, 0xb07a4c); b.box(0, 0.42, 0, 0.5, 0.06, 1.8); b.box(0.24, 0.55, 0, 0.05, 0.36, 1.8, 'ewt'); }
export function bin(b) { b.mat(T.metal, 0x55605a); b.lathe(0, 0, [[0.2, 0], [0.24, 0.8], [0.26, 0.82], [0, 0.95]], 7); }
export function umbrella(b, col, r = 1.75) {
  b.mat(T.metal, 0xb8a890); b.lathe(0, 0, [[0.045, 0], [0.04, 2.7]], 4); b.wind = 0.1; for (let i = 0; i < 8; i++) { const a = i * PI / 4, c = a + PI / 4, m = a + PI / 8; b.mat(T.plain, i & 1 ? 0xfff4e0 : col); const A = [Math.cos(a) * r, Math.sin(a) * r], C = [Math.cos(c) * r, Math.sin(c) * r]; b.tri3(C[0], 2.25, C[1], A[0], 2.25, A[1], 0, 2.95, 0); b.quad(C[0], 2.02, C[1], A[0], 2.02, A[1], A[0], 2.25, A[1], C[0], 2.25, C[1]); b.mat(T.plain, 0xa88468, 0.5, 0.5); b.tri3(A[0], 2.24, A[1], C[0], 2.24, C[1], 0, 2.9, 0); } b.wind = 0;
  b.mat(T.plain, 0xf0e4d0); b.lathe(0, 0, [[0.42, 0.72], [0.42, 0.75], [0, 0.755]], 8); b.mat(T.plain, 0x9a6a44); for (const [x, z] of [[0.75, 0.2], [-0.75, -0.2], [0.1, -0.8]]) { b.box(x, 0, z, 0.36, 0.45, 0.36, 'nsewt'); b.box(x * 1.22, 0.45, z * 1.22, 0.3 * Math.abs(x) + 0.05, 0.42, 0.3 * Math.abs(z) + 0.05, 'nsewt'); }
}
export function planter(b, w = 1.6) { b.mat(T.sand, 0xe0cfb4, 0.7, 1); b.box(0, 0, 0, 0.8, 0.5, w); b.mat(T.grass, 0x8aa060); b.box(0, 0.5, 0, 0.6, 0.22, w - 0.2); const C = [0xf0503c, 0xffc040, 0xf490b0]; for (let i = 0; i < 7; i++) { b.mat(T.plain, C[i % 3]); b.box((i % 2 - 0.5) * 0.3, 0.7, -w / 2 + 0.25 + i * (w - 0.5) / 6, 0.16, 0.12, 0.16, 'nsewt'); } }
export function signPost(b, u0, v0, u1, v1, w, h, y) { b.mat(T.metal, 0x9a9a98); b.lathe(0, 0, [[0.04, 0], [0.04, y + h]], 4); b.mat(T.signs, 0xffffff); b.push(0, 0, 0, 0); b.quad(-w / 2, y, 0.05, w / 2, y, 0.05, w / 2, y + h, 0.05, -w / 2, y + h, 0.05, u0, v0, u1, v1); b.mat(T.metal, 0x8a8a88); b.quad(w / 2, y, -0.05, -w / 2, y, -0.05, -w / 2, y + h, -0.05, w / 2, y + h, -0.05); b.pop(); }
/** tram shelter, open towards the road (-x) */
export function shelter(b) { b.mat(T.metal, 0x5a5e60); for (const z of [-2.4, 0, 2.4]) { b.box(0.55, 0, z, 0.08, 2.45, 0.08, 'nsew'); b.box(-0.6, 0, z, 0.06, 2.45, 0.06, 'nsew'); } b.box(-0.05, 2.45, 0, 1.6, 0.12, 5.2, 'nsewtb'); b.mat(T.glass, 0xffffff); for (const z of [-1.2, 1.2]) { b.quad(0.5, 0.3, z - 1.1, 0.5, 0.3, z + 1.1, 0.5, 2.3, z + 1.1, 0.5, 2.3, z - 1.1, 0.06, 0.06, 0.7, 0.7); b.quad(0.6, 0.3, z + 1.1, 0.6, 0.3, z - 1.1, 0.6, 2.3, z - 1.1, 0.6, 2.3, z + 1.1, 0.06, 0.06, 0.7, 0.7); } b.mat(T.plain, 0xb07a4c); b.box(0.28, 0.45, 0, 0.36, 0.06, 3.4, 'nsewtb'); b.glow = 0.4; b.mat(T.castle, 0xffe0b0); b.quad(-0.5, 0.5, 2.52, 0.4, 0.5, 2.52, 0.4, 2.1, 2.52, -0.5, 2.1, 2.52, 0.2, 0.5, 1.1, 2.1); b.glow = 0; }

// ---------------------------------------------------------------- simple cars (parked and in traffic)
// outline of the side view, from the front bumper over the roof to the tail: [z, y], glass from g0 to g1
const SHAPES = {
  hatch: { L: 4.1, W: 1.76, hood: [[-2.05, 0.35], [-2.02, 0.72], [-1.15, 0.92]], roof: [[-0.45, 1.45], [1.0, 1.47], [1.72, 1.0]], tail: [[2.02, 0.95], [2.05, 0.38]] },
  sedan: { L: 4.6, W: 1.8, hood: [[-2.3, 0.35], [-2.27, 0.7], [-1.2, 0.9]], roof: [[-0.45, 1.42], [0.75, 1.43], [1.55, 0.98]], tail: [[2.26, 0.94], [2.3, 0.4]] },
  van: { L: 5.0, W: 1.95, hood: [[-2.5, 0.38], [-2.46, 0.9], [-1.85, 1.12]], roof: [[-1.2, 1.98], [2.3, 2.02], [2.46, 1.1]], tail: [[2.48, 1.0], [2.5, 0.42]] },
};
export function lowCar(b, type, col, { taxi = false, wheels = true, lights = false } = {}) {
  const S = SHAPES[type], w = S.W / 2, t = w * 0.8, belt = S.hood[2][1]; const lower = [S.hood[0], S.hood[1], S.hood[2], S.roof[2], ...S.tail];
  b.mat(T.metal, col, 0.55, 1); // sides below the belt line
  const P = lower; for (const s of [-1, 1]) { const c = b.n; for (const p of P) b.v(s * w * (p === P[0] || p === P[P.length - 1] ? 0.94 : 1), p[1], p[0] * (Math.abs(p[0]) > S.L * 0.49 ? 0.985 : 1), s * 0.98, 0.18, 0, p[0], p[1], p[1] < 0.5 ? 0.5 : 1); for (let i = 1; i < P.length - 1; i++) s > 0 ? b.tri(c, c + i, c + i + 1) : b.tri(c, c + i + 1, c + i); }
  const strip = (p, q, a, d) => b.quad(a, p[1], p[0], -a, p[1], p[0], -d, q[1], q[0], d, q[1], q[0]); strip(P[0], P[1], w, w); strip(P[1], P[2], w, w); strip(S.roof[2], S.tail[0], w, w); strip(S.tail[0], S.tail[1], w, w);
  // cabin
  const C = [S.hood[2], S.roof[0], S.roof[1], S.roof[2]]; b.mat(T.metal, col); b.quad(t, C[1][1], C[1][0], -t, C[1][1], C[1][0], -t, C[2][1], C[2][0], t, C[2][1], C[2][0]); b.mat(T.glass, 0xffffff); b.quad(w * 0.93, C[0][1], C[0][0], -w * 0.93, C[0][1], C[0][0], -t, C[1][1], C[1][0], t, C[1][1], C[1][0], 0.1, 0.1, 0.7, 0.7); b.quad(t, C[2][1], C[2][0], -t, C[2][1], C[2][0], -w * 0.93, C[3][1], C[3][0], w * 0.93, C[3][1], C[3][0], 0.1, 0.1, 0.7, 0.7);
  for (const s of [-1, 1]) { const a = [s * w * 0.97, C[0][1], C[0][0] + 0.12], d = [s * w * 0.97, C[3][1], C[3][0] - 0.1], e = [s * t, C[1][1] - 0.04, C[1][0] + 0.05], f = [s * t, C[2][1] - 0.04, C[2][0] - 0.05]; s > 0 ? b.quad(...d, ...a, ...e, ...f, 0.1, 0.1, 0.7, 0.7) : b.quad(...a, ...d, ...f, ...e, 0.1, 0.1, 0.7, 0.7); const m = [(a[0] + e[0]) / 2 + s * 0.012, 0, 0]; b.mat(T.metal, col); const zc = (C[1][0] + C[2][0]) / 2; b.beam(s * w * 0.975, belt, zc, s * (t + 0.01), C[1][1], zc, 0.07); if (type === 'van') { const q = [s * w * 0.985, belt, 0.1], r = [s * (t + 0.02), C[2][1], 0.1]; s > 0 ? b.quad(s * w * 0.985, belt, C[3][0], q[0], q[1], q[2], r[0], r[1], r[2], s * (t + 0.02), C[2][1], C[2][0]) : b.quad(q[0], q[1], q[2], s * w * 0.985, belt, C[3][0], s * (t + 0.02), C[2][1], C[2][0], r[0], r[1], r[2]); } b.mat(T.glass, 0xffffff); }
  // lamps, plates, bumpers
  const zf = -S.L / 2 - 0.01, zr = S.L / 2 + 0.012; for (const s of [-1, 1]) { b.mat(T.plain, 0xfff6e4); b.glow = lights ? 0.8 : 0.12; b.quad(s * w * 0.72 + 0.2, 0.56, zf, s * w * 0.72 - 0.2, 0.56, zf, s * w * 0.72 - 0.2, 0.7, zf, s * w * 0.72 + 0.2, 0.7, zf); b.mat(T.plain, 0xd8281c); b.glow = lights ? 0.5 : 0.05; b.quad(s * w * 0.78 - 0.15, 0.66, zr, s * w * 0.78 + 0.15, 0.66, zr, s * w * 0.78 + 0.15, 0.86, zr, s * w * 0.78 - 0.15, 0.86, zr); b.glow = 0; } b.mat(T.plain, 0x343230); b.quad(0.5, 0.42, zf, -0.5, 0.42, zf, -0.5, 0.56, zf, 0.5, 0.56, zf); b.mat(T.plain, 0xfff8e8); b.quad(-0.26, 0.5, zr, 0.26, 0.5, zr, 0.26, 0.62, zr, -0.26, 0.62, zr);
  if (taxi) { b.glow = 0.5; b.mat(T.plain, 0xffd040); b.box(0, C[1][1] + 0.02, (C[1][0] + C[2][0]) / 2 - 0.2, 0.55, 0.16, 0.22); b.glow = 0; }
  if (wheels) for (const z of [-S.L * 0.31, S.L * 0.29]) for (const s of [-1, 1]) { b.push(s * (w - 0.02), 0.31, z, s > 0 ? -PI / 2 : PI / 2); b.mat(T.plain, 0x2e2c2c); disc(b, 0, 0, 0.03, 0.31, 10); b.mat(T.metal, 0xb8b8ba); disc(b, 0, 0, 0.045, 0.19, 8); b.pop(); }
  b.mat(T.plain, 0x161414, 0.3, 0.3); b.quad(w * 0.9, 0.24, S.L * 0.48, -w * 0.9, 0.24, S.L * 0.48, -w * 0.9, 0.24, -S.L * 0.48, w * 0.9, 0.24, -S.L * 0.48);
}
export const CARCOL = [0xf0f0ee, 0xc4c8cc, 0x8c9096, 0x54565c, 0x8c2c28, 0x34507c, 0xd8d0c0, 0x4c5c50, 0xb05a34, 0x6c84a0];

// ---------------------------------------------------------------- trees
function card(b, cx, cy, cz, dx, dy, dz, hw, C, r) {
  let rx = -dz, rz = dx; const l = Math.hypot(rx, rz) || 1; if (l < 0.05) { rx = 1; rz = 0; } else { rx /= l; rz /= l; } const ux = dy * rz, uy = dz * rx - dx * rz, uz = -dy * rx, k = b.n, s = uy < 0 ? -1 : 1;
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = cx + (rx * i + ux * j * s) * hw, y = cy + uy * j * s * hw, z = cz + (rz * i + uz * j * s) * hw; let nx = x - C[0], ny = y - C[1] + r * 0.25, nz = z - C[2]; const m = Math.hypot(nx, ny, nz) || 1; b.v(x, y, z, nx / m, ny / m, nz / m, (i + 1) / 2, (j + 1) / 2, Math.min(1, Math.max(0.42, 0.72 + 0.38 * (y - C[1]) / r))); }
  b.tri(k, k + 1, k + 2); b.tri(k, k + 2, k + 3);
}
const GREENS = [0xb0c094, 0xbcc49a, 0xa2b48c, 0xc8c090, 0x98ae88, 0xb8c6a0];
/** leafy tree. L = leaf builder, S = builder for the trunk (same frame), q = quality 0 far, 1 normal, 2 close */
export function tree(L, S, x, y, z, h, r, R, q = 1, col) {
  const cy = y + h - r, C = [x, cy, z], a0 = R() * 6; if (S) { S.mat(T.dark, 0xb09a80, 0.6, 0.9); S.lathe(x, z, [[0.05 * r + 0.1, y - 0.5], [0.03 * r + 0.07, cy - r * 0.2]], q ? 5 : 3); }
  L.mat(T.leaf, col || GREENS[(R() * 6) | 0]); L.wind = 0.8; const n = q === 0 ? 3 : q === 1 ? 5 : 7;
  for (let i = 0; i < n; i++) { const a = a0 + i * PI * 2 / n, e = (i & 1 ? 0.35 : -0.12) + (R() - 0.5) * 0.3, dx = Math.cos(a) * Math.cos(e), dy = Math.sin(e), dz = Math.sin(a) * Math.cos(e), k = q === 0 ? 0.12 : 0.38; card(L, x + dx * r * k, cy + dy * r * k + (q ? 0 : 0.1 * r), z + dz * r * k, dx, dy, dz, r * (q === 0 ? 1.05 : 0.86) * (0.92 + R() * 0.16), C, r); }
  if (q) { card(L, x, cy + r * 0.42, z, Math.cos(a0) * 0.35, 0.94, Math.sin(a0) * 0.35, r * 0.8, C, r); if (q > 1) card(L, x, cy + r * 0.05, z, 0.02, -1, 0.05, r * 0.8, C, r); } L.wind = 0;
}
/** slim conifer or poplar made of crossed cards */
export function tall(L, S, x, y, z, h, r, R, fir = true) { if (S) { S.mat(T.dark, 0x9a8468, 0.6, 0.9); S.lathe(x, z, [[0.18, y - 0.5], [0.12, y + h * 0.25]], 4); } L.mat(fir ? T.fir : T.leaf, fir ? 0xa8bc94 : 0xb0c880); L.wind = 0.6; const n = 4, a0 = R() * 3; for (let i = 0; i < n; i++) { const t = i / (n - 1), k = fir ? r * (1.15 - 0.85 * t) : r * (0.8 + 0.4 * Math.sin(t * PI)), cy = y + h * (0.24 + 0.66 * t), C = [x, cy, z]; for (let j = 0; j < 2; j++) { const a = a0 + i * 0.7 + j * PI / 2; card(L, x, cy, z, Math.cos(a), 0.12, Math.sin(a), k, C, k); } } L.wind = 0; }

// ---------------------------------------------------------------- boats
export function rowBoat(b, col) { const P = (z, w, y) => [w, y, z], S = [[-1.9, 0.05, 0.55], [-1.2, 0.5, 0.42], [0, 0.66, 0.38], [1.3, 0.55, 0.42], [1.7, 0.42, 0.46]]; b.mat(T.plain, col, 0.8, 1); for (let i = 0; i < S.length - 1; i++) { const [z0, w0, y0] = S[i], [z1, w1, y1] = S[i + 1]; for (const s of [-1, 1]) { const q = [[s * w0 * 0.7, -0.1, z0], [s * w1 * 0.7, -0.1, z1], [s * w1, y1, z1], [s * w0, y0, z0]]; if (s < 0) { b.quad(...q[0], ...q[1], ...q[2], ...q[3]); b.quad(...q[1], ...q[0], ...q[3], ...q[2]); } else { b.quad(...q[1], ...q[0], ...q[3], ...q[2]); b.quad(...q[0], ...q[1], ...q[2], ...q[3]); } } b.quad(w0 * 0.8, 0.12, z0, -w0 * 0.8, 0.12, z0, -w1 * 0.8, 0.12, z1, w1 * 0.8, 0.12, z1); } b.mat(T.plain, 0xd8b48c); for (const z of [-0.6, 0.6]) b.box(0, 0.26, z, 1.1, 0.06, 0.3); b.mat(T.plain, col); b.quad(-0.42, -0.1, 1.7, 0.42, -0.1, 1.7, 0.42, 0.46, 1.7, -0.42, 0.46, 1.7); }
/** white river steamer, L metres long */
export function steamer(b, L, stripe) {
  const w = L * 0.095, H = [[-0.5, 0.02, 2.1], [-0.4, 0.62, 1.75], [-0.25, 0.95, 1.55], [0, 1, 1.5], [0.3, 0.96, 1.55], [0.46, 0.7, 1.7], [0.5, 0.35, 1.75]];
  for (let i = 0; i < H.length - 1; i++) { const [z0, w0, y0] = H[i], [z1, w1, y1] = H[i + 1]; for (const s of [-1, 1]) { const f = (ya, yb, ka, kb, la, lb) => { const q = [[s * w * w0 * ka, ya, z0 * L], [s * w * w1 * ka, ya, z1 * L], [s * w * w1 * kb, lb, z1 * L], [s * w * w0 * kb, la, z0 * L]]; s < 0 ? b.quad(...q[0], ...q[1], ...q[2], ...q[3]) : b.quad(...q[1], ...q[0], ...q[3], ...q[2]); }; b.mat(T.plain, stripe, 0.7, 1); f(-0.3, 0, 0.88, 0.93, 0.45, 0.45); b.mat(T.plain, 0xfff8ec); f(0.45, 0, 0.93, 1, y0, y1); } b.mat(T.plain, 0xd8b088); b.quad(w * w0, 1.3, z0 * L, -w * w0, 1.3, z0 * L, -w * w1, 1.3, z1 * L, w * w1, 1.3, z1 * L); }
  b.mat(T.plain, 0xfff6e6, 0.8, 1); b.box(0, 1.3, L * 0.04, w * 1.7, 2.3, L * 0.62, 'nsewt'); b.mat(T.glass, 0xffffff); const n = Math.round(L * 0.62 / 2); for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const z = L * 0.04 - L * 0.31 + (i + 0.5) * L * 0.62 / n, x = s * (w * 0.85 + 0.02); s > 0 ? b.quad(x, 1.9, z + 0.7, x, 1.9, z - 0.7, x, 3.1, z - 0.7, x, 3.1, z + 0.7, 0.1, 0.1, 0.7, 0.7) : b.quad(x, 1.9, z - 0.7, x, 1.9, z + 0.7, x, 3.1, z + 0.7, x, 3.1, z - 0.7, 0.1, 0.1, 0.7, 0.7); }
  b.mat(T.plain, 0xf0e2cc); b.box(0, 3.6, L * 0.04, w * 2, 0.14, L * 0.68); b.mat(T.plain, 0xfff6e6); b.box(0, 3.7, -L * 0.2, w * 1.1, 2, 2.6); b.mat(T.glass, 0xffffff); b.quad(w * 0.5, 4.5, -L * 0.2 - 1.32, -w * 0.5, 4.5, -L * 0.2 - 1.32, -w * 0.5, 5.4, -L * 0.2 - 1.32, w * 0.5, 5.4, -L * 0.2 - 1.32, 0.1, 0.1, 0.7, 0.7); b.mat(T.plain, stripe); b.lathe(0, 0, [[0.55, 3.7], [0.5, 6.2]], 9); b.mat(T.plain, 0x302c2a); b.lathe(0, 0, [[0.52, 6.2], [0.5, 6.7], [0, 6.71]], 9);
  b.mat(T.plain, 0xe0503c); for (let i = 0; i < 3; i++) { b.color([0xe05a44, 0xfff0d8, 0x3c78a8][i]); b.box(0, 5.4, L * (0.1 + i * 0.09), w * 1.7, 0.08, L * 0.085, 'nsewtb'); } b.mat(T.metal, 0xb0a898); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) b.beam(s * w * 0.82, 3.7, L * (0.06 + i * 0.065), s * w * 0.82, 5.4, L * (0.06 + i * 0.065), 0.05);
}
