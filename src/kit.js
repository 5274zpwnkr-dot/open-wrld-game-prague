// Street furniture, trees, boats and simple cars. Every function draws into a Builder
// whose local frame is already in place: +x points away from the road, -z along it.
import { T } from './layers.js';
import { uv } from './streetart.js';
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
export function lantern(b, x, y, z, s = 1) { b.glow = .45; b.mat(T.plain, 0xffe6b0); b.lathe(x, z, [[0.13 * s, y], [0.23 * s, y + 0.5 * s]], 4, true); b.glow = 0; b.mat(T.metal, IRON); b.lathe(x, z, [[0.29 * s, y + 0.5 * s], [0.06 * s, y + 0.76 * s], [0.01, y + 0.92 * s]], 4, true); }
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
export function bench(b) { b.mat(T.metal, IRON); for (const z of [-0.75, 0.75]) b.box(0, 0, z, 0.42, 0.42, 0.06, 'nsew'); b.mat(T.plain, 0xb07a4c); for(let i=0;i<3;i++) {
    b.box(i*.16-.16,.42,0,.148,.055,1.8,'nsewt');
    b.box(.24+i*.015,.52+i*.14,0,.05,.118,1.8,'ewt');
  } }
export function bin(b) { b.mat(T.metal, 0x55605a); b.lathe(0, 0, [[0.2, 0], [.24,.69],[.27,.73],[.27,.8],[.19,.82]],8);
  b.mat(T.metal,0x211e1a); b.lathe(0,0,[[.19,.82],[0,.77]],8); }
export function umbrella(b, col, r = 1.75) {
  b.mat(T.metal, 0xb8a890); b.lathe(0, 0, [[0.045, 0], [0.04, 2.7]], 4); b.wind = 0.1; for (let i = 0; i < 8; i++) { const a = i * PI / 4, c = a + PI / 4, m = a + PI / 8; b.mat(T.plain, i & 1 ? 0xfff4e0 : col); const A = [Math.cos(a) * r, Math.sin(a) * r], C = [Math.cos(c) * r, Math.sin(c) * r]; b.tri3(C[0], 2.25, C[1], A[0], 2.25, A[1], 0, 2.95, 0); b.quad(C[0], 2.02, C[1], A[0], 2.02, A[1], A[0], 2.25, A[1], C[0], 2.25, C[1]); b.mat(T.plain, 0xa88468, 0.5, 0.5); b.tri3(A[0], 2.24, A[1], C[0], 2.24, C[1], 0, 2.9, 0); } b.wind = 0;
  b.mat(T.plain, 0xf0e4d0); b.lathe(0, 0, [[0.42, 0.72], [0.42, 0.75], [0, 0.755]], 8); b.mat(T.plain, 0x9a6a44); for (const [x, z] of [[0.75, 0.2], [-0.75, -0.2], [0.1, -0.8]]) { b.push(x,0,z,Math.atan2(-x,z));
    b.mat(T.plain,0x9a6a44); b.box(0,.41,0,.42,.045,.41);
    for(const y of [.60,.76]) b.box(0,y,.19,.42,.12,.04,'nst');
    b.mat(T.metal,IRON);
    for(const i of [-.16,.16]) {
      b.box(i,0,.17,.036,.86,.036,'nsew');
      b.box(i,0,-.17,.036,.42,.036,'nsew');
    }
    b.pop(); }
}
export function planter(b, w = 1.6) {
  b.mat(T.sand,0xe0cfb4,.65,1);
  b.box(0,0,0,.8,.47,w);
  b.box(0,.47,0,.86,.075,w+.06);
  const half=w*.5-.07;
  b.mat(T.details,0xffffff,.82,1);
  for(const s of [-1,1]) {
    const z=s*half;
    b.quad(s*.33,.54,z,s*.33,.54,-z,s*.22,.85,-z,s*.22,.85,z,...uv(0,432,256,80));
    b.quad(-s*.33,.54,z,s*.33,.54,z,s*.22,.85,z,-s*.22,.85,z,...uv(44,432,128,80));
  }
  b.quad(-.22,.85,-half,-.22,.85,half,.22,.85,half,.22,.85,-half,...uv(0,432,256,48));
}
export function signPost(b, u0, v0, u1, v1, w, h, y, round=false) {
  b.mat(T.metal,0x9a9a98);
  b.lathe(0,0,[[.04,0],[.04,y+h*.94]],4);
  if(round) {
    for(const side of [-1,1]) {
      b.mat(side===1?T.signs:T.metal,side===1?0xffffff:0x87898a);
      const n=b.n;
      for(let j=0;j<20;j++) {
        const a=side*j*Math.PI/10, x=Math.cos(a)*.5, v=Math.sin(a)*.5;
        b.v(x*w,y+(.5+v)*h,.05*side,0,0,side,u0+(u1-u0)*(.5+x),v0+(v1-v0)*(.5+v));
        if(j>=2) b.tri(n,n+j-1,n+j);
      }
    }
    return;
  }
  b.mat(T.signs, 0xffffff); b.push(0, 0, 0, 0); b.quad(-w / 2, y, 0.05, w / 2, y, 0.05, w / 2, y + h, 0.05, -w / 2, y + h, 0.05, u0, v0, u1, v1); b.mat(T.metal, 0x8a8a88); b.quad(w / 2, y, -0.05, -w / 2, y, -0.05, -w / 2, y + h, -0.05, w / 2, y + h, -0.05); b.pop(); }
/** tram shelter, open towards the road (-x) */
export function shelter(b) { b.mat(T.metal, 0x5a5e60); for (const z of [-2.4, 0, 2.4]) { b.box(0.55, 0, z, 0.08, 2.45, 0.08, 'nsew'); b.box(-0.6, 0, z, 0.06, 2.45, 0.06, 'nsew'); } b.box(-0.05, 2.45, 0, 1.6, 0.12, 5.2, 'nsewtb'); b.mat(T.glass, 0xffffff); for (const z of [-1.2, 1.2]) { b.quad(0.5, 0.3, z - 1.1, 0.5, 0.3, z + 1.1, 0.5, 2.3, z + 1.1, 0.5, 2.3, z - 1.1, 0.06, 0.06, 0.7, 0.7); b.quad(0.6, 0.3, z + 1.1, 0.6, 0.3, z - 1.1, 0.6, 2.3, z - 1.1, 0.6, 2.3, z + 1.1, 0.06, 0.06, 0.7, 0.7); } b.mat(T.plain, 0xb07a4c); b.box(0.28, 0.45, 0, 0.36, 0.06, 3.4, 'nsewtb'); b.mat(T.metal,0xb32c29);
  b.box(-.05,2.4,0,1.65,.12,5.25,'nsew');
  b.mat(T.metal,IRON); b.box(-.05,.37,2.4,1.12,1.87,.1,'wetb');
  b.mat(T.signs,0xffffff); b.glow=.08;
  b.quad(-.58,.44,2.46,.48,.44,2.46,.48,2.17,2.46,-.58,2.17,2.46,...uv(0,0,128,208));
  b.quad(.48,.44,2.34,-.58,.44,2.34,-.58,2.17,2.34,.48,2.17,2.34,...uv(128,0,128,208));
  b.glow=0; }

// ---------------------------------------------------------------- simple cars (parked and in traffic)
export const CARCOL = [0xf0f0ee, 0xc4c8cc, 0x8c9096, 0x54565c, 0x8c2c28, 0x34507c, 0xd8d0c0, 0x4c5c50, 0xb05a34, 0x6c84a0];

// ---------------------------------------------------------------- trees
function card(b, cx, cy, cz, dx, dy, dz, hw, C, r, hh=hw) {
  let rx = -dz, rz = dx; const l = Math.hypot(rx, rz) || 1; if (l < 0.05) { rx = 1; rz = 0; } else { rx /= l; rz /= l; } const ux = dy * rz, uy = dz * rx - dx * rz, uz = -dy * rx, k = b.n, s = uy < 0 ? -1 : 1;
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = cx + (rx * i + ux * j * s) * hw, y = cy + uy * j * s * hh, z = cz + (rz * i + uz * j * s) * hw; let nx = x - C[0], ny = y - C[1] + r * 0.25, nz = z - C[2]; const m = Math.hypot(nx, ny, nz) || 1; b.v(x, y, z, nx / m, ny / m, nz / m, (i + 1) / 2, (j + 1) / 2, Math.min(1, Math.max(0.42, 0.72 + 0.38 * (y - C[1]) / r))); }
  b.tri(k, k + 1, k + 2); b.tri(k, k + 2, k + 3);
}
const GREENS = [0xb0c094, 0xbcc49a, 0xa2b48c, 0xc8c090, 0x98ae88, 0xb8c6a0];
/** trunks live with the leaves, so they never vanish before the crown does; plain = two crossed slivers for trees far from any road */
function trunk(L, x, z, y0, y1, r, plain, col) { L.wind = 0; L.mat(T.dark, col, 0.6, 0.9); if (!plain) return L.lathe(x, z, [[r, y0], [r * 0.7, y1]], 3); for (const [a, b] of [[1.5, 0], [0, 1.5]]) { const k = L.n; L.v(x - r * a, y0, z - r * b, b, 0.2, a, 0, 0, 0.8); L.v(x + r * a, y0, z + r * b, b, 0.2, a, 0.5, 0, 0.8); L.v(x, y1 + 1, z, b, 0.2, a, 0.25, 2, 0.6); L.tri(k, k + 1, k + 2); } }
/** leafy tree. L = leaf builder, near = give it a round trunk, q = quality 0 far, 1 normal, 2 close */
export function tree(L, near, x, y, z, h, r, R, q = 1, col) {
  const cy = y + h - r, C = [x, cy, z], a0 = R() * 6; trunk(L, x, z, y - 0.5, cy - r * 0.2, 0.05 * r + 0.1, !near, 0xb09a80);
  L.mat(T.leaf, col || GREENS[(R() * 6) | 0]); L.wind = 0.8; const n = q === 0 ? 3 : q === 1 ? 5 : 7;
  for (let i = 0; i < n; i++) { const a = a0 + i * PI * 2 / n, e = (i & 1 ? 0.35 : -0.12) + (R() - 0.5) * 0.3, dx = Math.cos(a) * Math.cos(e), dy = Math.sin(e), dz = Math.sin(a) * Math.cos(e), k = q === 0 ? 0.12 : 0.38; card(L, x + dx * r * k, cy + dy * r * k + (q ? 0 : 0.1 * r), z + dz * r * k, dx, dy, dz, r * (q === 0 ? 1.05 : 0.86) * (0.92 + R() * 0.16), C, r); }
  if (q) { card(L, x, cy + r * 0.42, z, Math.cos(a0) * 0.35, 0.94, Math.sin(a0) * 0.35, r * 0.8, C, r); if (q > 1) card(L, x, cy + r * 0.05, z, 0.02, -1, 0.05, r * 0.8, C, r); } L.wind = 0;
}
/** slim conifer or poplar made of crossed cards */
export function tall(L, near, x, y, z, h, r, R, fir = true) { trunk(L, x, z, y - 0.5, y + h * 0.84, 0.18, !near, 0x9a8468); L.mat(fir ? T.fir : T.leaf, fir ? 0xa8bc94 : 0xb0c880); L.wind = 0.6; const n = 4, a0 = R() * 3; for (let i = 0; i < n; i++) { const t = i / (n - 1), k = fir ? r * (1.2 - 0.66 * t) : r * (0.8 + 0.4 * Math.sin(t * PI)), cy = y + h * (0.24 + 0.66 * t), C = [x, cy, z]; for (let j = 0; j < 2; j++) { const a = a0 + i * 0.7 + j * PI / 2; card(L, x, cy, z, Math.cos(a), 0.12, Math.sin(a), k, C, k, Math.max(k,h*.205)); } } L.wind = 0; }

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

// ---------------------------------------------------------------- moving traffic: rounded, but still simple
const line = (K, s) => { if (s <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (s <= K[i][0]) { const t = (s - K[i - 1][0]) / (K[i][0] - K[i - 1][0]), e = t * t * (3 - 2 * t) * 0.6 + t * 0.4; return K[i - 1][1] + (K[i][1] - K[i - 1][1]) * e; } return K[K.length - 1][1]; };
const SOFT = {
  hatch: { L: 4.04, W: 1.76, r: 0.315, wh: [0.78, 3.32], top: [[0, 0.66], [0.10, 0.78], [0.35, 0.86], [1.05, 0.98], [3.7, 1.02], [3.95, 0.97], [4.04, 0.82]], cab: [0.98, 3.97], roof: [[0.98, 0.95], [1.72, 1.38], [2.2, 1.46], [3.2, 1.43], [3.62, 1.36], [3.97, 0.98]], ws: 1.72, rs: 3.58, win: [[1.55, 2.32], [2.42, 3.32]] },
  sedan: { L: 4.62, W: 1.80, r: 0.32, wh: [0.86, 3.66], top: [[0, 0.65], [0.10, 0.76], [0.4, 0.84], [1.2, 0.96], [3.5, 1.02], [4.35, 1.03], [4.54, 0.98], [4.62, 0.84]], cab: [1.14, 4.02], roof: [[1.14, 0.93], [1.95, 1.36], [2.4, 1.44], [3.0, 1.425], [3.35, 1.36], [4.02, 1.00]], ws: 1.95, rs: 3.32, win: [[1.72, 2.55], [2.65, 3.42]] },
  van: { L: 5.1, W: 1.96, r: 0.34, wh: [0.88, 4.05], top: [[0, 0.76], [0.10, 0.90], [0.35, 0.98], [0.75, 1.10], [4.9, 1.14], [5.04, 1.10], [5.1, 0.98]], cab: [0.70, 5.03], roof: [[0.70, 1.05], [1.42, 1.80], [1.85, 1.96], [4.6, 1.95], [4.93, 1.90], [5.03, 1.12]], ws: 1.45, rs: 4.95, win: [[1.12, 2.05]] },
};
export const SOFTSIZE = Object.fromEntries(Object.entries(SOFT).map(([k, v]) => [k, [v.W / 2, v.L / 2]]));
/** lite: parked cars use fewer facets and painted alloy wheels */
export function softCar(b, type, col, { taxi = false, tail = 0xd8281c, lite = false } = {}) {
  const S = SOFT[type], W = S.W / 2, z0 = -S.L / 2, van = type === 'van';
  /** loft: rows of points, normals from the neighbours; paint(i, j) chooses the material of each patch */
  const loft = (rows, paint) => { const n = rows.length, m = rows[0].length, N = rows.map((r, i) => r.map((p, j) => { const a = rows[Math.max(0, i - 1)][j], c = rows[Math.min(n - 1, i + 1)][j], d = r[Math.max(0, j - 1)], e = r[Math.min(m - 1, j + 1)], ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = e[0] - d[0], vy = e[1] - d[1], vz = e[2] - d[2]; let x = vy * uz - vz * uy, y = vz * ux - vx * uz, z = vx * uy - vy * ux; const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; }));
    for(let i=0;i<n-1;i++) for(let j=0;j<m-1;j++) {
      const k=paint(i,j), c0=b.n;
      if(k===0) b.mat(T.motor,col);
      else if(k===1) b.mat(T.motor,0xffffff);
      else b.mat(T.plain,0x15151c);
      for(const [a,c] of [[i,j],[i+1,j],[i+1,j+1],[i,j+1]]) {
        const p=rows[a][c], normal=N[a][c];
        const flank=m===11 && (j<4 || j>=6);
        const u=k===1 ? .2+.6*(a-i) : flank ? .5+p[2]/S.L : .05;
        const v=k===1 ? .82+.154*(p[1]-.86)/(van ? 1.15 : .62) :
          flank ? Math.min(.50,p[1]*(van?.403:.453)) : .505;
        b.v(...p,...normal,u,v,p[1]<.35 ? .62 : 1);
      }
      b.tri(c0,c0+2,c0+1); b.tri(c0,c0+3,c0+2);
    }
  };
  // Vary the overhangs, waist and glasshouse by vehicle type. The same
  // cross-sections drive both moving traffic and the parked-car LOD.
  const sedan=type==='sedan';
  const both=h=>[...h,...h.slice(0,-1).reverse().map(p=>[-p[0],p[1],p[2]])];
  const nose=van?.18:.31, tailBow=van?.128:.248, taper=van?.865:sedan?.745:.782;
  const st=[0,.092,.32,S.wh[0],S.L*.49,S.wh[1],S.L-.30,S.L-.085,S.L];
  if(!lite) st.push(.035,1.29,S.L-1.3,S.L-.034);
  st.sort((a,b)=>a-b);
  const body=st.map(s=>{
    const e=Math.min(s,S.L-s), t=Math.min(1,e/.74);
    const waist=van?.012:sedan?.058:.045;
    const axle=Math.min(Math.abs(s-S.wh[0]),Math.abs(s-S.wh[1]));
    const w=W*(taper+(1-taper)*Math.sqrt(t*(2-t))-waist*Math.min(1,axle*axle)*t);
    const y=line(S.top,s), base=.169+.124*Math.max(0,1-e/.43);
    const bow=nose*Math.max(0,1-s/1.1)**2-tailBow*Math.max(0,1-(S.L-s)/1.1)**2;
    const section=[[w*.907,base],[w*.964,base+.105],[w,y*.72],[w*.955,y-.05],[w*.8,y+.005],[0,y+.03]];
    return both(section.map(([x,h])=>[x,h,z0+s+bow*(x/W)**2]));
  });
  loft(body, (i,j)=>j===0 || j===9 ? 2 : 0);
  const w0 = W * taper, KN = [-w0, -w0 * 0.955, -w0 * 0.8, 0, w0 * 0.8, w0 * 0.955, w0], zAt = (x, k) => { x = Math.max(-w0, Math.min(w0, x)); let i = 0; while (i < 5 && KN[i + 1] < x) i++; const t = (x - KN[i]) / (KN[i + 1] - KN[i]), q = u => k * (u / W) ** 2; return q(KN[i]) * (1 - t) + q(KN[i + 1]) * t; };
  for (const [r, f] of [[body[0], -1], [body[body.length - 1], 1]]) { const y0 = r[0][1], y = r[5][1] - 0.03, T1 = [y * 0.72, y - 0.05, y + 0.005, y + 0.03, y + 0.005, y - 0.05, y * 0.72], z = x => f < 0 ? z0 + zAt(x,nose) : -z0 - zAt(x,tailBow); b.mat(T.motor, col); const c = b.n; for (let i = 0; i < 7; i++) { const x=KN[i], nx=x/W*.56, u=(f>0?.75:.25)+x/w0*.237;
    b.v(x,y0,z(x),nx,-.14,f,u,.535,.68);
    b.v(x,T1[i],z(x),nx,.31,f,u,.777);
   } for (let i = 0; i < 6; i++) { const q = c + i * 2; if (f > 0) { b.tri(q, q + 2, q + 3); b.tri(q, q + 3, q + 1); } else { b.tri(q, q + 3, q + 2); b.tri(q, q + 1, q + 3); } } }
  const cs = [...new Set([S.cab[0], ...(lite ? [] : [(S.cab[0] + S.ws) / 2, (S.rs + S.cab[1]) / 2]), S.ws, ...S.win.flat(), S.rs, S.cab[1]])].sort((a, c) => a - c), inWin = (a, c) => S.win.some(w => a >= w[0] - 0.01 && c <= w[1] + 0.01);
  const cab=cs.map(s=>{
    const y=line(S.roof,s), y0=line(S.top,s)-.037;
    const h=Math.max(.02,y-y0), k=Math.min(1,h/.35);
    const sweep=Math.max(0,1-(s-S.cab[0])/1.3), back=Math.max(0,1-(S.cab[1]-s)/.88);
    const wb=W*((van?.932:.896)-(van?.03:.117)*(sweep*sweep+back*back));
    const wr=W*(van?.794:sedan?.574:.622), wt=wb+(wr-wb)*k;
    const bow=.33*sweep-.234*back;
    const section=[[wb,y0],[wb-.12*(wb-wt),y0+h*.14],[wt+.068,y-.138*k],[wt*.78,y-.039*k],[0,y+.014]];
    return both(section.map(([x,u])=>[x,u,z0+s+bow*(x/W)**2]));
  });
  loft(cab, (i, j) => { const m = (cs[i] + cs[i + 1]) / 2, g = j < 4 ? j : 7 - j; if (g >= 2) return m < S.ws || (m > S.rs && !(van && g < 2)) ? 1 : 0; if (g === 1) return inWin(cs[i], cs[i + 1]) ? 1 : m > S.win[0][0] && m < S.win[S.win.length - 1][1] ? 2 : 0; return 0; });
  // Real tyre width is visible under the bumpers. A circular atlas fan
  // gives both LODs alloy wheels and replaces dozens of tiny spoke meshes.
  for(const s of S.wh) for(const k of [-1,1]) {
    const n=lite ? 10 : 14, rad=S.r;
    b.push(k*(W+.009),rad,z0+s,k>0 ? -PI/2 : PI/2);
    b.mat(T.plain,0x151519);
    disc(b,0,.026,-.002,rad+.033,n);
    const points=[];
    for(let i=0;i<=n;i++) {
      const t=2*PI*i/n, x=Math.cos(t), y=Math.sin(t);
      points.push([x,y]);
      const a=b.n;
      b.v(x*rad,y*rad,-.21,x,y,0,0,0,.44);
      b.v(x*rad,y*rad,.008,x,y,0,0,0,.84);
      if(i) { b.tri(a-2,a,a+1); b.tri(a-2,a+1,a-1); }
    }
    b.mat(T.signs,0xffffff);
    const c=b.v(0,0,.026,0,0,1,.375,.46875);
    for(const [x,y] of points) {
      const a=b.v(x*rad*.776,y*rad*.776,.018,0,0,1,.375+x*.123,.46875+y*.123);
      if(a>c+1) b.tri(c,a-1,a);
    }
    b.pop();
  }
  // lamps, grille and plates follow the curve of the nose and tail
  const cut = (x0, x1) => [x0, ...KN.filter(x => x > x0 + 0.01 && x < x1 - 0.01), x1], strip = f => (x0, x1, y0, y1, d = 0) => { const X = cut(x0, x1); for (let i = 0; i < X.length - 1; i++) f(X[i], X[i + 1], y0, y1, d + 0.008); };
  const front = strip((x0, x1, y0, y1, d) => { const a = z0 + zAt(x0,nose) - d, c = z0 + zAt(x1,nose) - d; b.quad(x1, y0, c, x0, y0, a, x0, y1, a, x1, y1, c); }), rear = strip((x0, x1, y0, y1, d) => { const a = -z0 - zAt(x0,tailBow) + d, c = -z0 - zAt(x1,tailBow) + d; b.quad(x0, y0, a, x1, y0, c, x1, y1, c, x0, y1, a); }), yl = van ? 0.64 : 0.55, yt = van ? 0.74 : 0.63;
  b.mat(T.plain,0x151619);
  front(-W*.52,W*.52,.289,.458);
  front(-W*.32,W*.32,.56,van?.7:.625);
  b.mat(T.metal,0x959699);
  front(-W*.31,W*.31,.592,.612,.009);
  for(const k of [-1,1]) {
    const span=(a,b)=>k===1 ? [a*W,b*W] : [-b*W,-a*W];
    b.mat(T.plain,0x20232b);
    front(...span(.31,taper-.027),yl-.044,yl+.081);
    b.mat(T.plain,0xfff6e4); b.glow=.17;
    front(...span(.345,taper-.058),yl+.018,yl+.058,.009);
    front(...span(.453,.54),yl-.021,yl+.021,.009);
    b.mat(T.plain,0x4a1517); b.glow=0;
    rear(...span(.33,taper-.04),yt-.014,yt+.129);
    b.mat(T.plain,tail); b.glow=.05;
    rear(...span(.36,taper-.06),yt+.055,yt+.103,.01);
    rear(...span(.53,taper-.067),yt+.006,yt+.049,.01);
    b.glow=0;
    const x=k*(W+.022), d=van?1.06:.975;
    b.mat(T.plain,0x222328);
    b.box(x,d,z0+S.win[0][0]+.019,.193,.094,.149,'nsewtb');
    b.mat(T.metal,0xb8bfc2);
    for(const [,end] of S.win) b.box(k*(W-.036),van?.92:.79,z0+end-.18,.052,.034,.155,'ewt');
  }
  b.mat(T.signs,0xffffff);
  const number=Math.floor(Math.abs(b.ox*3+b.oz+col))%4;
  const plate=uv((number%2)*128,336+(number>>1)*32,128,32);
  for(const k of [-1,1]) {
    const z=k*(-z0+.025), x=k*.26;
    b.quad(-x,.44,z,x,.44,z,x,.56,z,-x,.56,z,...plate);
  } b.mat(T.plain, 0x1a181a); rear(-W * 0.8, W * 0.8, 0.29, 0.38, 0.01);
  if (taxi) { b.glow = 0.35; b.mat(T.plain, 0xffb428); b.box(0, 1.45, z0 + 2.55, 0.52, 0.14, 0.2); b.glow = 0; }
}
/** wooden market hut with a striped or red roof; the counter faces +z */
export function stall(b, col) {
  b.mat(T.dark, 0xb08a60, 0.7, 1); b.box(0, 0, -0.1, 3.0, 1.0, 1.9, 'nsew'); b.box(0, 1.0, -0.98, 3.0, 1.25, 0.14, 'nsew'); for (const k of [-1.43, 1.43]) { b.box(k, 1.0, 0.78, 0.14, 1.25, 0.14, 'nsew'); b.box(k, 1.0, -0.5, 0.1, 1.25, 0.9, 'ew'); }
  b.mat(T.plain, 0xe8d4a8); b.box(0, 1.0, 0.72, 3.1, 0.07, 0.5); b.glow = 0.45; b.mat(T.plain, 0xffcf8a); b.quad(-1.4, 1.2, -0.88, 1.4, 1.2, -0.88, 1.4, 2.2, -0.88, -1.4, 2.2, -0.88); b.glow = 0; const G = [0xc84038, 0xe8c060, 0x5a8a50, 0xd87a3c]; for (let i = 0; i < 6; i++) { b.mat(T.plain, G[(i * 3 + (col & 3)) & 3]); b.box(-1.2 + i * 0.48, 1.07, 0.66, 0.34, 0.16, 0.3); }
  const n = 6; for (let i = 0; i < n; i++) { b.mat(T.plain, i & 1 ? 0xf6ecd8 : col); const x0 = -1.7 + i * 3.4 / n, x1 = x0 + 3.4 / n; b.quad(x0, 2.2, 1.25, x1, 2.2, 1.25, x1, 2.95, -0.1, x0, 2.95, -0.1); b.quad(x1, 2.2, -1.3, x0, 2.2, -1.3, x0, 2.95, -0.1, x1, 2.95, -0.1); b.quad(x0, 1.98, 1.27, x1, 1.98, 1.27, x1, 2.21, 1.25, x0, 2.21, 1.25); }
  b.mat(T.dark, 0xb08a60); for (const k of [-1, 1]) k > 0 ? b.tri3(1.5, 2.2, 1.0, 1.5, 2.2, -1.1, 1.5, 2.9, -0.1) : b.tri3(-1.5, 2.2, -1.1, -1.5, 2.2, 1.0, -1.5, 2.9, -0.1);
}
