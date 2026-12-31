// The sights of Prague: where they stand and how they are built.
import { T } from './layers.js';
import { rail } from './transit.js';
import { uv } from './streetart.js';
import { terrain, edges, edgeAt } from './roads.js';
import { tube, disc } from './kit.js';
const PI = Math.PI;
// id: [x, z, heading, name on the map]
export const SITES = {
  vitus: [-606, -320, 0.10, 'Katedrála sv. Víta'], castle: [-590, -280, 0.10, 'Pražský hrad'], nicholas: [-452, -132, 0.12, 'Sv. Mikuláš'], petrin: [-738, 126, 0, 'Petřínská rozhledna'],
  theatre: [-32, 321, -0.36, 'Národní divadlo'], dancing: [8, 666, -0.10, 'Tančící dům'], tyn: [338, -119, 0.05, 'Týnský chrám'], hall: [184, -106, -0.12, 'Orloj'],
  powder: [456, -81, 0, 'Prašná brána'], museum: [628, 480, -0.668, 'Národní muzeum'], horse: [570, 406.5, -0.668, 'Sv. Václav'], tower: [884, 172, 0.3, 'Žižkovská věž'], vysehrad: [62, 800, 0.05, 'Vyšehrad'], bridge: [-161, -32, 0, 'Karlův most'],
};
// plots kept free of ordinary houses: [x, z, half x, half z, heading]
export const RESERVED = [
  [(rail.west+rail.east)/2, rail.z, (rail.east-rail.west)/2+28, 8, 0], // rail right of way
  [-452, -132, 29, 19, 0.12], [-32, 321, 30, 21, -0.36], [12, 670, 21, 20, -0.10], [338, -119, 27, 17, 0.05], [160, -108, 17, 13, -0.12], [628, 480, 52, 24, -0.668], [884, 172, 26, 26, 0], [456, -83, 8, 15, 0], [62, 800, 26, 18, 0.05],
];
const STONE = 0xf4e2c4, SOOT = 0xeedcc0, CREAM = 0xfbf0da, SLATE = 0x7e828e, COPPER = 0xe6fff0, GOLD = 0xffffff, TILE = 0xf0b89c;

// ---------------------------------------------------------------- building helpers
/** wall with n gothic windows, a on the left seen from outside */
const lancets = (b, ax, az, bx, bz, y0, y1, n, tint = STONE) => { b.mat(T.gothic, tint, b.ao0, 1); b.quad(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y1, az, 0, 0, n * 3, 6); };
export const lancetBox = (b, x, y, z, w, h, d, n, m = n, tint) => { const a = x - w / 2, c = x + w / 2, e = z - d / 2, f = z + d / 2; lancets(b, a, f, c, f, y, y + h, n, tint); lancets(b, c, e, a, e, y, y + h, n, tint); lancets(b, c, f, c, e, y, y + h, m, tint); lancets(b, a, e, a, f, y, y + h, m, tint); };
export const cornice = (b, x, y, z, w, d, t = 0.5, o = 0.4, tint = STONE) => { b.mat(T.sand, tint, 0.8, 1); b.box(x, y, z, w + 2 * o, t, d + 2 * o, 'nsewtb'); };
const pinnacle = (b, x, y, z, s, h, tint = SOOT) => { b.mat(T.dark, tint); b.box(x, y, z, s, h * 0.45, s, 'nsew'); b.spire(x, y + h * 0.45, z, s * 0.86, h * 0.55, 4); };
const ball = (b, x, y, z, r) => { b.mat(T.gold, GOLD); b.lathe(x, z, [[0, y - r], [r * 0.7, y - r * 0.7], [r, y], [r * 0.7, y + r * 0.7], [0, y + r]], 6); };
export const finial = (b, x, y, z, h = 3) => { b.mat(T.gold, GOLD); b.beam(x, y, z, x, y + h, z, 0.14); ball(b, x, y + h * 0.35, z, h * 0.13); ball(b, x, y + h, z, h * 0.07); };
export const turret = (b, x, y, z, r, h, roof, n = 8, stone = SOOT, slate = SLATE) => { b.mat(T.dark, stone); b.lathe(x, z, [[r * 0.4, y - r * 1.1], [r, y], [r, y + h]], n); b.rb = 0.3; b.mat(T.slate, slate); b.lathe(x, z, [[r * 1.18, y + h], [0.04, y + h + roof]], n, true); b.rb = 0; ball(b, x, y + h + roof, z, r * 0.22); };
export const crenels = (b, x, y, z, w, d, s = 1.1) => { b.mat(T.dark, SOOT); const n = Math.round(w / (2 * s)), m = Math.round(d / (2 * s)); for (let i = 0; i < n; i++) for (const k of [-1, 1]) b.box(x - w / 2 + (i + 0.5) * w / n, y, z + k * d / 2, s, 1.1, 0.5); for (let i = 0; i < m; i++) for (const k of [-1, 1]) b.box(x + k * w / 2, y, z - d / 2 + (i + 0.5) * d / m, 0.5, 1.1, s); };
/** ellipsoid made from lathe rings (used for horses, statues, babies) */
const egg = (b, x, y, z, rx, ry, n = 7) => b.lathe(x, z, [[0.01, y - ry], [rx * 0.7, y - ry * 0.7], [rx, y], [rx * 0.7, y + ry * 0.7], [0.01, y + ry]], n);
/** wall with a pointed or round arch cut through it, facing both ways. centred on x, thickness d */
export function archWall(b, x, y, z, w, h, d, aw, ah, pointed = true, seg = 5) {
  const pts = []; const spring = pointed ? ah * 0.52 : ah - aw / 2; for (let i = 0; i <= seg * 2; i++) { const t = i / (seg * 2), u = t * 2 - 1; const y1 = pointed ? spring + (ah - spring) * Math.pow(1 - Math.pow(Math.abs(u), 1.55), 0.72) : spring + Math.sqrt(Math.max(0, 1 - u * u)) * aw / 2; pts.push([x + u * aw / 2, y1]); }
  const hw = w / 2, f = z + d / 2, k = z - d / 2, face = (s) => { const Z = s > 0 ? f : k, q = (ax, ay, bx, by, cx, cy, dx, dy) => s > 0 ? b.quad(ax, y + ay, Z, bx, y + by, Z, cx, y + cy, Z, dx, y + dy, Z, ax, ay, bx, cy) : b.quad(bx, y + by, Z, ax, y + ay, Z, dx, y + dy, Z, cx, y + cy, Z, -bx, by, -ax, dy); q(x - hw, 0, x - aw / 2, 0, x - aw / 2, h, x - hw, h); q(x + aw / 2, 0, x + hw, 0, x + hw, h, x + aw / 2, h); for (let i = 0; i < pts.length - 1; i++) { const p = pts[i], r = pts[i + 1], tri = b.n; const n = s; const va = b.v(p[0], y + p[1], Z, 0, 0, n, p[0] * s, p[1]), vb = b.v(r[0], y + r[1], Z, 0, 0, n, r[0] * s, r[1]), vc = b.v(r[0], y + h, Z, 0, 0, n, r[0] * s, h), vd = b.v(p[0], y + h, Z, 0, 0, n, p[0] * s, h); if (s > 0) { b.tri(va, vb, vc); b.tri(va, vc, vd); } else { b.tri(vb, va, vd); b.tri(vb, vd, vc); } } };
  face(1); face(-1); const o0 = b.ao0, o1 = b.ao1; b.ao0 = 0.42; b.ao1 = 0.5; // inside of the arch
  b.quad(x - aw / 2, y, f, x - aw / 2, y, k, x - aw / 2, y + spring, k, x - aw / 2, y + spring, f); b.quad(x + aw / 2, y, k, x + aw / 2, y, f, x + aw / 2, y + spring, f, x + aw / 2, y + spring, k); for (let i = 0; i < pts.length - 1; i++) { const p = pts[i], r = pts[i + 1]; b.quad(p[0], y + p[1], f, p[0], y + p[1], k, r[0], y + r[1], k, r[0], y + r[1], f); } b.ao0 = o0; b.ao1 = o1;
}
/** steep wedge roof of the bridge towers: ridge along x, with corner turrets */
function wedgeRoof(b, x, y, z, w, d, h, ridge, tur = 1.1) { b.rb = 0.3; b.mat(T.slate, SLATE, 0.95, 1); b.hip(x, y, z, w - 1, d - 1, h, 0, ridge); b.rb = 0; for (const s of [-1, 1]) finial(b, x + s * ridge / 2, y + h, z, 2.6); if (tur) for (const i of [-1, 1]) for (const k of [-1, 1]) turret(b, x + i * (w / 2 - 0.3), y - 0.4, z + k * (d / 2 - 0.3), tur, 2.4, 4.6); }

const G = (W, id, dy = 0, k = 1) => { const [x, z, a] = SITES[id], y = terrain(x, z) + dy, b = W.shell(x, z); b.frame(x, y, z, a, k); b.ao0 = 0.7; b.ao1 = 1; return b; };

function ornament(b, x, y, z, width, height, texture) {
  b.mat(T.clock,0xffffff,.88,1);
  b.quad(x-width/2,y,z,x+width/2,y,z,x+width/2,y+height,z,x-width/2,y+height,z,...texture);
}

// ---------------------------------------------------------------- St. Vitus Cathedral
function vitus(W) {
  const b = G(W, 'vitus', -0.5, 1.2), S = 0xeedcc0;
  b.ao0 = 0.55; b.mat(T.dark, S, 0.5, 0.9); b.box(-4, 0, 0, 66, 3, 34, 'nsew');
  for (const s of [-1, 1]) { // aisles, buttresses and flying arches
    b.ao0 = 0.6; s > 0 ? lancets(b, -36, 15, 30, 15, 2, 16, 9, S) : lancets(b, 30, -15, -36, -15, 2, 16, 9, S); b.rb = 0.3; b.mat(T.slate, 0x8f98a0); s > 0 ? b.quad(-36, 16, 15.6, 32, 16, 15.6, 32, 20, 7, -36, 20, 7) : b.quad(32, 16, -15.6, -36, 16, -15.6, -36, 20, -7, 32, 20, -7); b.rb = 0;
    for (let i = 0; i <= 9; i++) { const x = -34 + i * 7.1; if (Math.abs(x) < 7) continue; b.mat(T.dark, S, 0.55, 1); b.box(x, 0, s * 17, 1.5, 23, 3.6, 'nsew'); pinnacle(b, x, 23, s * 17.4, 1.6, 9.5, S); b.mat(T.dark, S); b.beam(x, 21.5, s * 16, x, 29, s * 7, 0.8, 1.2); b.beam(x, 17, s * 15.4, x, 23.5, s * 7, 0.7, 0.9); pinnacle(b, x, 32, s * 7.2, 0.9, 5, S); }
  }
  b.ao0 = 0.8; lancets(b, -38, 7, 34, 7, 18, 32.5, 12, S); lancets(b, 34, -7, -38, -7, 18, 32.5, 12, S); cornice(b, -2, 32.2, 0, 72, 14, 0.6, 0.35, S);
  b.rb = 0.3; b.mat(T.slate, 0x8fa39c, 0.95, 1); b.push(-2, 32.8, 0, PI / 2); b.gable(0, 0, 0, 14, 73, 13, 0.4, T.dark); b.pop();
  // transept with the great south window
  b.ao0 = 0.6; b.mat(T.dark, S, 0.6, 1); b.box(3, 0, 0, 13, 33, 40, 'ew'); lancets(b, -3.5, 20, 9.5, 20, 0, 33, 1, S); lancets(b, 9.5, -20, -3.5, -20, 0, 33, 1, S); b.rb = 0.3; b.mat(T.slate, 0x8fa39c); b.gable(3, 33, 0, 13, 40, 12.6, 0.4, T.dark); b.rb = 0; finial(b, 3, 45.4, 20, 3.4); b.mat(T.gold, GOLD); b.box(3, 14, 20.1, 9, 3.4, 0.3, 's');
  // choir: rounded east end with its crown of chapels
  b.mat(T.gothic, S, 0.6, 1); const arc = (r, y0, y1, n, u) => { for (let i = 0; i < n; i++) { const p = -PI / 2 + PI * i / n, q = -PI / 2 + PI * (i + 1) / n; b.quad(34 + Math.cos(q) * r, y0, Math.sin(q) * r, 34 + Math.cos(p) * r, y0, Math.sin(p) * r, 34 + Math.cos(p) * r, y1, Math.sin(p) * r, 34 + Math.cos(q) * r, y1, Math.sin(q) * r, 0, 0, u * 3, 6); } }; arc(15, 0, 15, 7, 1); arc(7, 15, 32.8, 5, 1); b.rb = 0.3; b.mat(T.slate, 0x8f98a0); b.lathe(34, 0, [[15.4, 15], [7, 20]], 7, true, -PI / 2, PI / 2); b.mat(T.slate, 0x8fa39c); b.lathe(34, 0, [[7.4, 32.8], [0.05, 45.8]], 5, true, -PI / 2, PI / 2); b.rb = 0;
  for (let i = 0; i <= 7; i++) { const a = -PI / 2 + PI * i / 7, c = Math.cos(a), s = Math.sin(a); b.mat(T.dark, S, 0.55, 1); b.box(34 + c * 17, 0, s * 17, 1.7, 22, 1.7, 'nsew'); pinnacle(b, 34 + c * 17, 22, s * 17, 1.6, 9, S); b.mat(T.dark, S); b.beam(34 + c * 16.4, 20.5, s * 16.4, 34 + c * 7, 28.5, s * 7, 0.7, 1.1); }
  // western front: rose window between the two spires
  b.mat(T.dark, S, 0.55, 1); b.box(-42, 0, 0, 9, 34, 9, 'w'); b.mat(T.dark, S); b.tri3(-46.4, 34, -4.5, -46.4, 34, 4.5, -46.4, 45, 0); b.push(-46.6, 24, 0, -PI / 2); b.mat(T.glass, 0xffffff); disc(b, 0, 0, 0, 3.7); b.mat(T.sand, STONE); ring(b, 0, 0, 0.1, 3.6, 4.4, 20); for (let i = 0; i < 12; i++) { const a = i * PI / 6; b.beam(Math.cos(a) * 0.9, Math.sin(a) * 0.9, 0.12, Math.cos(a) * 3.7, Math.sin(a) * 3.7, 0.12, 0.2); } b.pop();
  for (const s of [-1, 1]) { const x = -43, z = s * 10; b.ao0 = 0.55; lancetBox(b, x, 0, z, 10.5, 19, 10.5, 2, 2, S); b.ao0 = 1; cornice(b, x, 19, z, 10.5, 10.5, 0.7, 0.4, S); lancetBox(b, x, 19.7, z, 9.6, 21, 9.6, 1, 1, S); cornice(b, x, 40.7, z, 9.6, 9.6, 0.8, 0.5, S);
    for (const i of [-1, 1]) for (const k of [-1, 1]) { b.mat(T.dark, S, 0.6, 1); b.box(x + i * 5.2, 0, z + k * 5.2, 1.8, 40, 1.8, 'nsew'); pinnacle(b, x + i * 5, 40, z + k * 5, 1.9, 11, S); }
    b.mat(T.gothic, S); b.lathe(x, z, [[4.2, 41], [4.0, 50]], 8, true); b.mat(T.dark, S); for (let i = 0; i < 8; i++) { const a = i * PI / 4; pinnacle(b, x + Math.cos(a) * 4.3, 48.5, z + Math.sin(a) * 4.3, 0.8, 5, S); } b.mat(T.slate, 0x9aa0a0, 0.95, 1); b.rb = 0.3; b.lathe(x, z, [[4.0, 50], [1.5, 66], [0.08, 77]], 8, true); b.rb = 0; finial(b, x, 76.5, z, 4); }
  // the great south tower with its green baroque cap
  { const x = 14, z = 22; b.ao0 = 0.55; lancetBox(b, x, 0, z, 14, 24, 14, 2, 2, S); cornice(b, x, 24, z, 14, 14, 0.8, 0.5, S); b.ao0 = 1; lancetBox(b, x, 24.8, z, 13, 25, 13, 1, 1, S); for (const i of [-1, 1]) for (const k of [-1, 1]) { b.mat(T.dark, S, 0.6, 1); b.box(x + i * 6.8, 0, z + k * 6.8, 2.6, 50, 2.6, 'nsew'); }
    b.mat(T.gold, GOLD); b.push(x, 30, z + 6.9); for (let i = 0; i < 7; i++) b.beam(-2.6 + i * 0.86, -4, 0, -2.6 + i * 0.86, 5, 0, 0.12); for (let j = 0; j < 9; j++) b.beam(-2.6, -4 + j, 0, 2.6, -4 + j, 0, 0.12); b.pop();
    for (const [dx, dz, h] of [[0, 7.0, 0], [7.0, 0, -PI / 2], [-7.0, 0, PI / 2]]) { b.push(x + dx, 43, z + dz, h); b.mat(T.clock, 0xffffff); b.quad(-2.3, -2.3, 0.15, 2.3, -2.3, 0.15, 2.3, 2.3, 0.15, -2.3, 2.3, 0.15, ...uv(0,0,128,128)); b.pop(); }
    cornice(b, x, 49.8, z, 14.4, 14.4, 1, 0.9, S); b.mat(T.sand, STONE); for (let i = 0; i < 13; i++) for (const k of [-1, 1]) { b.box(x - 7.4 + i * 1.23, 50.8, z + k * 7.4, 0.35, 1.1, 0.35, 'nsew'); b.box(x + k * 7.4, 50.8, z - 7.4 + i * 1.23, 0.35, 1.1, 0.35, 'nsew'); } for (const k of [-1, 1]) { b.box(x, 51.9, z + k * 7.4, 15.4, 0.3, 0.5); b.box(x + k * 7.4, 51.9, z, 0.5, 0.3, 15.4); }
    b.mat(T.dark, S); b.lathe(x, z, [[6.2, 50.8], [6.2, 55.5]], 8, true, PI / 8, PI / 8 + 2 * PI); b.rb = 0.3; b.mat(T.copper, COPPER); b.lathe(x, z, [[6.9, 55.5], [7.1, 57], [6.6, 59.5], [5.2, 62], [3.6, 63.6], [3.2, 64.4], [3.2, 68], [4.1, 68.8], [4.2, 70], [3.3, 72], [1.9, 73.4], [1.5, 74], [1.5, 76.6], [2.0, 77.2], [1.7, 78.6], [0.7, 80], [0.25, 82], [0.12, 86]], 12);
    for (const i of [-1, 1]) for (const k of [-1, 1]) b.lathe(x + i * 5.9, z + k * 5.9, [[1.1, 52], [1.1, 55], [1.6, 55.6], [1.5, 57], [0.6, 58.6], [0.5, 59.4], [0.1, 62]], 8); b.rb = 0; finial(b, x, 85, z, 5); }
  b.mat(T.copper, COPPER); b.lathe(3, 0, [[1.4, 45], [1.4, 49], [1.8, 49.6], [0.1, 58]], 8, true); finial(b, 3, 57.5, 0, 2.6);
}
function ring(b, x, y, z, r0, r1, n = 20) { for (let i = 0; i < n; i++) { const a = i / n * PI * 2, c = (i + 1) / n * PI * 2; b.quad(x + Math.cos(a) * r0, y + Math.sin(a) * r0, z, x + Math.cos(a) * r1, y + Math.sin(a) * r1, z, x + Math.cos(c) * r1, y + Math.sin(c) * r1, z, x + Math.cos(c) * r0, y + Math.sin(c) * r0, z); } }

// ---------------------------------------------------------------- Prague Castle: the long pale front
function castle(W) {
  const [cx, cz, a] = SITES.castle, ca = Math.cos(a), sa = Math.sin(a);
  // [from, to, floors, depth, set-back, tint, roof height]
  const P = [[-168, -146, 3, 26, 4, 0xfbf0d8, 6.5], [-146, -98, 4, 15, 0, 0xfaf0dc, 6], [-98, -62, 4, 16, 2.4, 0xf8ead0, 6.5], [-62, -8, 4, 15, 0, 0xfcf3e2, 6], [-8, 34, 5, 16, 1.6, 0xfaf0da, 5.5], [34, 58, 4, 15, 0, 0xf6e6c8, 6], [58, 92, 5, 18, 3, 0xf0dab4, 13], [92, 126, 3, 14, 0.6, 0xf9ecd4, 6], [126, 150, 4, 16, 2, 0xf3d9b8, 7], [150, 176, 3, 15, 0, 0xf7e8cc, 6]];
  for (const [x0, x1, n, d, sb, tint, rh] of P) {
    const m = (x0 + x1) / 2, wx = cx + m * ca, wz = cz + m * sa, b = W.shell(wx, wz), y = 60.5 - Math.max(0, m - 60) * 0.045, w = x1 - x0, h = n * 4.7 + 1.6, nb = Math.round(w / 4); b.frame(wx, y, wz, a); const f = 7 - sb, k = f - d;
    b.mat(T.quay, 0xf4dcb8, 0.75, 0.9); b.wall(-w / 2, f + 1.4, w / 2, f + 1.4, -16, 0.2); b.wall(-w / 2, k, -w / 2, f + 1.4, -16, 0.2); b.wall(w / 2, f + 1.4, w / 2, k, -16, 0.2); b.cap2([[-w / 2, k], [w / 2, k], [w / 2, f + 1.4], [-w / 2, f + 1.4]], 0.2);
    b.mat(T.castle, tint, 0.9, 1); const V = n * 4 / 8 * SIZE8; b.quad(-w / 2, 0.2, f, w / 2, 0.2, f, w / 2, h, f, -w / 2, h, f, 0, 0, nb * 4, n * 4); b.quad(w / 2, 0.2, k, -w / 2, 0.2, k, -w / 2, h, k, w / 2, h, k, 0, 0, nb * 4, n * 4); const s = Math.round(d / 4) * 4; b.quad(w / 2, 0.2, f, w / 2, 0.2, k, w / 2, h, k, w / 2, h, f, 0, 0, s, n * 4); b.quad(-w / 2, 0.2, k, -w / 2, 0.2, f, -w / 2, h, f, -w / 2, h, k, 0, 0, s, n * 4);
    cornice(b, 0, h - 0.2, (f + k) / 2, w, d, 0.6, 0.35, 0xfff6e6); b.rb = 0.3; b.mat(T.tiles, rh > 10 ? 0xc89884 : TILE, 0.92, 1); b.hip(0, h + 0.4, (f + k) / 2, w, d, rh, 0.5); b.rb = 0;
    if (rh < 10) for (let i = 0; i < w / 7 - 1; i++) { const x = -w / 2 + 6 + i * 7; if (x > w / 2 - 5) break; b.mat(T.plaster, tint); b.box(x, h + 0.8, f - 1.9, 1.3, 1.6, 2, 'sew'); b.mat(T.metal, 0x504a48); b.box(x, h + 1.1, f - 0.88, 0.7, 0.9, 0.04, 's'); b.mat(T.tiles, TILE); b.gable(x, h + 2.4, f - 1.9, 1.5, 2.2, 0.8, 0.1); b.mat(T.plaster, 0xe8d6c0); if (i % 2) b.box(x + 3, h + rh - 1.4, (f + k) / 2, 0.8, 2.4, 1.6); }
    if (n === 5 && rh < 10) { b.mat(T.sand, CREAM); b.box(0, h - 0.2, f - 0.2, 14, 1.2, 1, 'nsewt'); b.tri3(-7, h + 1, f + 0.3, 7, h + 1, f + 0.3, 0, h + 4.4, f + 0.3); b.mat(T.sand, CREAM); for (let i = 0; i < 6; i++) b.box(-6 + i * 2.4, 5, f + 0.35, 0.7, h - 5.4, 0.7, 'sew'); b.box(0, 4.2, f + 0.7, 14, 0.7, 1.6, 'sewtb'); }
  }
  // St. George's red basilica with two white towers, and the round Daliborka and Black towers at the eastern tip
  const at = (x, z) => { const wx = cx + x * ca - z * sa, wz = cz + x * sa + z * ca, b = W.shell(wx, wz); b.frame(wx, Math.min(60.5, terrain(wx, wz)) - 0.5, wz, a); b.ao0 = 0.7; b.ao1 = 1; return b; };
  let b = at(74, -34); b.mat(T.plaster, 0xd98c70); b.box(0, 0, 0, 30, 14, 13, 'nsew'); b.rb = 0.3; b.mat(T.tiles, TILE); b.push(0, 14, 0, PI / 2); b.gable(0, 0, 0, 13, 30, 6, 0.4, T.plaster); b.pop(); b.rb = 0; for (const z of [-5, 5]) { b.mat(T.sand, 0xfff2dc); b.box(13, 0, z, 5.4, 31, 5.4, 'nsew'); b.mat(T.metal, 0x3a3430); for (const y of [17, 21.5, 26]) for (const i of [-1, 1]) { b.box(13 + i * 1.1, y, z + 2.72, 0.9, 2.4, 0.06, 's'); b.box(15.72, y, z + i * 1.1, 0.06, 2.4, 0.9, 'e'); } b.rb = 0.3; b.mat(T.slate, 0xd8d0c8); b.spire(13, 31, z, 3.9, 10, 4); b.rb = 0; finial(b, 13, 40.5, z, 2); }
  b = at(184, 2); b.mat(T.dark, STONE); b.box(0, -12, 0, 8, 32, 8, 'nsew'); b.rb = 0.3; b.mat(T.tiles, TILE); b.spire(0, 20, 0, 6.3, 9, 4); b.rb = 0; b = at(176, -26); b.mat(T.dark, STONE); b.lathe(0, 0, [[5.5, -12], [5.2, 13]], 12); b.rb = 0.3; b.mat(T.tiles, TILE); b.lathe(0, 0, [[6, 13], [0.05, 21]], 12); b.rb = 0;
  // courtyard wings on the north side
  for (const [x, z, w, d, h] of [[-130, -30, 14, 42, 15], [-60, -34, 60, 13, 14], [-96, -52, 74, 13, 15]]) { b = at(x, z); b.mat(T.castle, 0xf8ecd4, 0.7, 1); b.box(0, 0, 0, w, h, d, 'nsew'); b.rb = 0.3; b.mat(T.tiles, TILE); b.hip(0, h, 0, w, d, 5.5, 0.5); b.rb = 0; }
}
const SIZE8 = 8;

// ---------------------------------------------------------------- St. Nicholas, Malá Strana: the big green dome
function nicholas(W) {
  const b = G(W, 'nicholas', -0.4), C = 0xf9e8c6; b.ao0 = 0.6;
  const pil = (x, z, h, w = 1.3) => { b.mat(T.sand, 0xfff4de, 0.6, 1); b.box(x, 0, z, w, h, w, 'nsew'); b.box(x, h, z, w + 0.7, 0.7, w + 0.7, 'nsewtb'); };
  b.mat(T.f6, C, 0.6, 1); b.box(-10, 0, 0, 34, 21, 21, 'nsw'); cornice(b, -10, 21, 0, 34, 21, 1.1, 0.8, 0xfff2da); for (let i = 0; i < 7; i++) for (const s of [-1, 1]) pil(-26 + i * 5.4, s * 10.8, 20.6);
  b.rb = 0.3; b.mat(T.copper, COPPER); b.push(-10, 22, 0, PI / 2); b.gable(0, 0, 0, 21, 34, 7.5, 0.7, T.sand); b.pop(); b.rb = 0;
  // curved western front
  b.mat(T.sand, C, 0.6, 1); b.lathe(-22, 0, [[8.2, 0], [8.2, 23]], 12, false, PI * 0.72, PI * 1.28); for (let i = 0; i < 5; i++) { const a = PI * (0.74 + i * 0.13); pil(-22 + Math.cos(a) * 8.6, Math.sin(a) * 8.6, 21, 1.1); } b.mat(T.sand, 0xfff2da); b.lathe(-22, 0, [[8.2, 21.6], [9.6, 22.4], [9.6, 23.4], [6, 24]], 12, false, PI * 0.7, PI * 1.3); b.tri3(-28.6, 23.6, -6, -28.6, 23.6, 6, -28.6, 31, 0);
  // three apses under the dome, each with a green half dome
  for (const [x, z, a] of [[19, 0, 0], [10, 9, PI / 2], [10, -9, -PI / 2]]) { b.mat(T.f6, C, 0.6, 1); b.lathe(x, z, [[8.4, 0], [8.4, 19.5]], 10, false, a - PI / 2, a + PI / 2); b.mat(T.sand, 0xfff2da); b.lathe(x, z, [[8.4, 19.5], [9.2, 20.2], [9.2, 21.2]], 10, false, a - PI / 2, a + PI / 2); b.rb = 0.3; b.mat(T.copper, COPPER); b.lathe(x, z, [[9.0, 21.2], [8.2, 24], [6, 26.6], [2.5, 28.2], [0.05, 28.6]], 10, false, a - PI / 2, a + PI / 2); b.rb = 0; }
  // drum, dome, lantern
  const x = 10; b.mat(T.sand, C, 0.9, 1); b.lathe(x, 0, [[11, 20], [11, 25]], 20); b.mat(T.f6, C); b.lathe(x, 0, [[9.6, 25], [9.6, 36.4]], 20); for (let i = 0; i < 16; i++) { const a = (i + 0.5) * PI / 8; b.mat(T.sand, 0xfff6e4); b.lathe(x + Math.cos(a) * 9.9, Math.sin(a) * 9.9, [[0.62, 25], [0.55, 35.4], [0.85, 35.8]], 6); }
  b.mat(T.sand, 0xfff2da, 1, 1); b.lathe(x, 0, [[9.8, 35.8], [11.4, 36.6], [11.4, 37.6], [10.4, 38.2]], 20); b.rb = 0.3; b.mat(T.copper, COPPER, 0.95, 1); const D = [[10.5, 38], [10.5, 41], [10.0, 44], [8.8, 47], [6.9, 49.6], [4.4, 51.6], [2.7, 52.6]]; b.lathe(x, 0, D, 24);
  b.mat(T.copper, 0xc8ecd6); for (let i = 0; i < 8; i++) { const a = i * PI / 4, c = Math.cos(a), s = Math.sin(a); for (let k = 0; k < D.length - 1; k++) b.beam(x + c * D[k][0], D[k][1], s * D[k][0], x + c * D[k + 1][0], D[k + 1][1], s * D[k + 1][0], 0.7, 0.35); }
  b.mat(T.sand, C); b.lathe(x, 0, [[2.5, 52.4], [2.5, 57.4]], 8, true); b.mat(T.copper, COPPER); b.lathe(x, 0, [[3.2, 57.4], [3.3, 58.6], [2.4, 60.4], [0.8, 61.4], [0.5, 62.4], [0.1, 63.6]], 12); b.rb = 0; finial(b, x, 63.4, 0, 4.4);
  // the slim bell tower beside it
  const tx = 16, tz = 15.5; b.mat(T.sand, C, 0.6, 1); b.box(tx, 0, tz, 8.4, 45, 8.4, 'nsew'); for (const i of [-1, 1]) for (const k of [-1, 1]) { b.mat(T.sand, 0xfff4de); b.box(tx + i * 3.7, 0, tz + k * 3.7, 1.6, 45, 1.6, 'nsew'); } for (const y of [15, 29, 44.4]) cornice(b, tx, y, tz, 8.6, 8.6, 0.7, 0.6, 0xfff2da);
  for (const [dx, dz, h] of [[0, 1, 0], [1, 0, -PI / 2], [-1, 0, PI / 2], [0, -1, PI]]) { b.push(tx + dx * 4.25, 0, tz + dz * 4.25, h); b.mat(T.metal, 0x3a322c); for (const y of [19, 33.5]) { b.quad(-1.2, y, 0.05, 1.2, y, 0.05, 1.2, y + 5.4, 0.05, -1.2, y + 5.4, 0.05); disc(b, 0, y + 5.4, 0.04, 1.2, 12); } b.mat(T.sand,0xffe6bf);
    for(const y of [19,33.5]) {
      b.box(0,y-.27,.17,3.54,.26,.56,'sewb');
      for(const i of [-1,1]) b.box(i*1.36,y,.09,.26,5.4,.32,'sew');
      ring(b,0,y+5.4,.17,1.22,1.43);
      for(let j=0;j<7;j++) b.box(0,y+.34+j*.7,.1,2.36,.12,.19,'sb');
    }
    b.mat(T.clock, 0xffffff); b.quad(-1.7, 40.2, 0.1, 1.7, 40.2, 0.1, 1.7, 43.6, 0.1, -1.7, 43.6, 0.1, ...uv(0,0,128,128)); b.pop(); }
  b.rb = 0.3; b.mat(T.copper, COPPER); b.lathe(tx, tz, [[5.4, 45.2], [5.2, 47], [3.8, 49], [2.4, 50], [2.2, 50.6], [2.2, 54.4], [2.9, 55], [2.7, 56.6], [1.4, 58.4], [0.6, 59.4], [0.1, 63]], 12); b.rb = 0; finial(b, tx, 62.6, tz, 3.4);
}

// ---------------------------------------------------------------- Petřín lookout tower
function petrin(W) {
  const b = G(W, 'petrin', -0.3), Rr = y => 2.5 + 7.2 * Math.pow(1 - y / 52, 2.6), n = 8, Y = [0, 5, 10, 15, 20, 26, 32, 38, 44, 50]; b.mat(T.metal, 0xb08a74, 1, 1);
  for (let i = 0; i < n; i++) { const a = (i + 0.5) * 2 * PI / n, c = (i + 1.5) * 2 * PI / n, A = y => [Math.cos(a) * Rr(y), y, Math.sin(a) * Rr(y)], C = y => [Math.cos(c) * Rr(y), y, Math.sin(c) * Rr(y)]; for (let k = 0; k < Y.length - 1; k++) { const y0 = Y[k], y1 = Y[k + 1]; b.beam(...A(y0), ...A(y1), k < 4 ? 0.7 : 0.45); b.beam(...A(y1), ...C(y1), 0.32); b.beam(...A(y0), ...C(y1), 0.2); b.beam(...C(y0), ...A(y1), 0.2); } }
  b.mat(T.plaster, 0xc8b49c); b.lathe(0, 0, [[1.5, 0], [1.5, 52]], 8, true); b.mat(T.brick, 0xf0d0b8, 0.6, 1); b.lathe(0, 0, [[10.4, 0], [10.4, 3.4], [8.6, 4.6]], 8, true, PI / 8, PI / 8 + 2 * PI);
  for (const [y, r] of [[20, 6.2], [50, 4.6]]) { b.mat(T.metal, 0xa88470); b.lathe(0, 0, [[r * 0.7, y - 0.6], [r, y], [r, y + 0.4], [0, y + 0.5]], 8, true, PI / 8, PI / 8 + 2 * PI); b.mat(T.glass, 0xffffff); b.lathe(0, 0, [[r * 0.8, y + 0.5], [r * 0.8, y + 3]], 8, true, PI / 8, PI / 8 + 2 * PI); b.mat(T.metal, 0x8c6a5a); b.lathe(0, 0, [[r * 1.04, y + 3], [r * 0.9, y + 3.5], [r * 0.3, y + 5.2]], 8, true, PI / 8, PI / 8 + 2 * PI); }
  b.mat(T.metal, 0x8c6a5a); b.lathe(0, 0, [[1.5, 55], [1.5, 57], [1.9, 57.3], [0.4, 59.6], [0.18, 60], [0.12, 68]], 8);
}

// ---------------------------------------------------------------- National Theatre: blue roof, golden edges
function theatre(W) {
  const b = G(W, 'theatre', -0.4), C = 0xf6deb4, w = 52, d = 33; b.ao0 = 0.6;
  b.mat(T.rustic, C, 0.55, 1); b.box(0, 0, 0, w, 7, d, 'nsew'); cornice(b, 0, 7, 0, w, d, 0.6, 0.4, 0xfceacb);
  b.mat(T.sand, C, 0.9, 1); b.box(0, 7.6, 0, w - 0.6, 12, d - 0.6, 'nsew');
  const arches = (n, len, fx) => { for (let i = 0; i < n; i++) { const x = -len / 2 + (i + 0.5) * len / n; fx(() => { b.mat(T.shopA, 0xffeccc); b.quad(x - 1.7, 8.6, 0.12, x + 1.7, 8.6, 0.12, x + 1.7, 14.6, 0.12, x - 1.7, 14.6, 0.12, 4.2 + 0.66, 0.62, 8.4 - 0.66, 3.62); b.mat(T.metal, 0x504640); b.quad(x - 1, 1, 0.42, x + 1, 1, 0.42, x + 1, 4.6, 0.42, x - 1, 4.6, 0.42); disc(b, x, 4.6, 0.41, 1, 10); b.mat(T.sand, 0xffefd2); for (const s of [-1, 1]) b.lathe(x + s * len / n / 2, 0.55, [[0.55, 7.7], [0.46, 8.4], [0.42, 16.6], [0.7, 17.2], [0.7, 17.6]], 7); b.mat(T.sand, 0xffe9c6); b.box(x, 15.4, 0.2, 2.6, 1.5, 0.3, 'sew'); }); } };
  const face = (x, z, h, f) => { b.push(x, 0, z, h); f(); b.pop(); };
  face(0, d / 2 - 0.3, 0, () => arches(9, w - 5, f => f())); face(0, -d / 2 + 0.3, PI, () => arches(9, w - 5, f => f())); face(-w / 2 + 0.3, 0, PI / 2, () => arches(6, d - 5, f => f())); face(w / 2 - 0.3, 0, -PI / 2, () => arches(6, d - 5, f => f()));
  cornice(b, 0, 19.4, 0, w, d, 1.2, 0.9, 0xfceacb); b.mat(T.sand, C); b.box(0, 20.6, 0, w - 1, 2, d - 1, 'nsewt'); b.mat(T.gold, GOLD); for (const s of [-1, 1]) { b.box(0, 21.2, s * (d / 2 - 0.45), w - 4, 0.8, 0.1, 'ns'); b.box(s * (w / 2 - 0.45), 21.2, 0, 0.1, 0.8, d - 4, 'ew'); }
  for(const [x,z,a,n,len] of [[0,d/2,0,9,w-5],[0,-d/2,PI,9,w-5],
                              [-w/2,0,PI/2,6,d-5],[w/2,0,-PI/2,6,d-5]]) {
    b.push(x,0,z,a);
    for(let i=0;i<n;i++) {
      const centre=len*((i+.5)/n-.5);
      ornament(b,centre,.05,.16,2,4.52,uv(128,0,128,128));
      ornament(b,centre,15.51,.075,1.3,1.25,uv(384,384,128,128));
      b.mat(T.sand,0xffefd7);
      for(const sign of [-1,1]) b.box(centre+sign*1.14,.2,.08,.23,4.4,.32,'sew');
      b.box(centre,5.47,.05,.54,.56,.27,'sewb');
    }
    ornament(b,0,17.74,.22,n===6?15:19,1.5,uv(0,384,384,64));
    b.pop();
  }
  // the great curved roof
  const Rf = [[1, 22.6], [0.985, 25], [0.93, 28], [0.84, 31], [0.72, 33.6], [0.6, 35.2]], X = 20, Z = 13.6; b.rb = 0.3;
  for (let i = 0; i < Rf.length - 1; i++) { const [k0, y0] = Rf[i], [k1, y1] = Rf[i + 1], q = (a, c, e, f) => b.quad(a[0] * X * k0 - 0, y0, a[1] * Z * k0, c[0] * X * k0, y0, c[1] * Z * k0, c[0] * X * k1, y1, c[1] * Z * k1, a[0] * X * k1, y1, a[1] * Z * k1); b.mat(T.slate, 0x7f94b4, 1, 1); q([-1, 1], [1, 1]); q([1, 1], [1, -1]); q([1, -1], [-1, -1]); q([-1, -1], [-1, 1]); b.mat(T.gold, GOLD); for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.beam(sx * X * k0, y0, sz * Z * k0, sx * X * k1, y1, sz * Z * k1, 0.75); }
  b.mat(T.slate, 0x7f94b4); b.quad(-12, 35.2, 8.16, 12, 35.2, 8.16, 12, 35.2, -8.16, -12, 35.2, -8.16); b.mat(T.gold, GOLD); for (let j = 0; j < 3; j++) for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { const y = 25 + j * 3.2, k = [0.985, 0.92, 0.82][j]; ball(b, (-0.8 + i * 0.266) * X * k, y, s * (Z * k + 0.05), 0.24); }
  b.mat(T.gold, GOLD); for (const s of [-1, 1]) { b.box(0, 35.2, s * 8.2, 25, 0.7, 0.7); b.box(s * 12.2, 35.2, 0, 0.7, 0.7, 17); for (let i = 0; i < 13; i++) b.spire(-12 + i * 2, 35.9, s * 8.2, 0.42, 1.7, 4); for (let i = 0; i < 9; i++) b.spire(s * 12.2, 35.9, -8 + i * 2, 0.42, 1.7, 4); } b.rb = 0;
  // two pylons with the bronze chariots facing the boulevard
  for (const s of [-1, 1]) { const x = s * 21, z = -d / 2 + 4.5; b.mat(T.sand, 0xffe9c6); b.box(x, 20.6, z, 6.4, 5.4, 6.4, 'nsew'); cornice(b, x, 26, z, 6.4, 6.4, 0.7, 0.5, 0xfceacb); b.mat(T.copper, 0x8c9a80); for (let i = -1; i <= 1; i++) horse(b, x + i * 1.3, 26.7, z - 0.8, 0.95, false); b.mat(T.copper, 0x8c9a80); tube(b, [[x, 26.7, z + 1.8, 0.6], [x, 28.6, z + 1.8, 0.5], [x, 29.6, z + 1.8, 0.35], [x, 30.4, z + 1.8, 0.28]], 6); for (const k of [-1, 1]) b.beam(x, 29.3, z + 1.8, x + k * 2.2, 31, z + 2.4, 0.3, 0.9); }
}
function horse(b, x, y, z, k, mat = true) { // walking horse, head towards -z
  b.push(x, y, z, 0, k); const L = (a, c, r = 0.16) => tube(b, [[...a, r * 1.35], [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2 + 0.06, r], [...c, r * 0.8]], 5);
  tube(b, [[0, 1.55, 1.15, 0.18], [0, 1.62, 0.9, 0.46], [0, 1.55, 0.3, 0.48], [0, 1.55, -0.4, 0.5], [0, 1.7, -0.85, 0.4], [0, 2.2, -1.2, 0.27], [0, 2.62, -1.45, 0.21], [0, 2.6, -1.7, 0.19], [0, 2.3, -2.02, 0.12]], 7); L([-0.24, 1.35, -0.6], [-0.24, 0, -0.75]); L([0.24, 1.35, -0.6], [0.26, 0.65, -1.15]); L([0.26, 0.65, -1.15], [0.26, 0.35, -0.95], 0.1); L([-0.24, 1.35, 0.85], [-0.24, 0, 0.6]); L([0.24, 1.35, 0.85], [0.24, 0, 1.15]); tube(b, [[0, 1.75, 1.1, 0.12], [0, 1.4, 1.45, 0.14], [0, 0.7, 1.5, 0.05]], 5); b.pop();
}
// ---------------------------------------------------------------- Dancing House
function dancing(W) {
  const b = G(W, 'dancing', 0), C = 0xf4ead6, H = 23; b.ao0 = 0.7;
  // local axes: x runs away from the river, z runs south along the embankment. The street corner is at (-13, -12).
  // the long wing with wavy lines and windows that dance up and down
  const wing = (ax, az, bx, bz, nw, ph) => { const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz, nz = ux; const off = (t, y) => 0.42 * Math.sin(t * 7 + y * 0.55 + ph), S = 14, V = 12, base = b.n; b.mat(T.plaster, C, 0.7, 1);
    for (let j = 0; j <= V; j++) for (let i = 0; i <= S; i++) { const t = i / S, y = 3.6 + (H - 3.6) * j / V, o = off(t, y), e = 0.02, sl = (off(t + e, y) - off(t - e, y)) / (2 * e * L); b.v(ax + ux * L * t + nx * o, y, az + uz * L * t + nz * o, nx - ux * sl, 0, nz - uz * sl, L * t, y, 0.85 + 0.15 * j / V); }
    for (let j = 0; j < V; j++) for (let i = 0; i < S; i++) { const p = base + j * (S + 1) + i; b.tri(p, p + 1, p + S + 2); b.tri(p, p + S + 2, p + S + 1); }
    for (let f = 0; f < 6; f++) for (let k = 0; k < nw; k++) { const t = (k + 0.5) / nw, y = 5.2 + f * 3.1 + 0.62 * Math.sin(k * 1.9 + f * 0.9 + ph), o = off(t, y) + 0.05; b.push(ax + ux * L * t + nx * o, y, az + uz * L * t + nz * o, Math.atan2(uz, ux)); b.mat(T.sand, 0xfff8ea); b.box(0, -0.95, 0, 1.75, 1.95, 0.55, 'nsewtb'); b.mat(T.glass, 0xffffff); b.quad(-0.68, -0.76, 0.29, 0.68, -0.76, 0.29, 0.68, 0.82, 0.29, -0.68, 0.82, 0.29, 0.1, 0.1, 0.7, 0.7); b.pop(); }
    b.mat(T.sand, 0xe8dcc4); for (let f = 0; f < 6; f++) for (const d of [-0.35, 0.05]) { let q = null; for (let i = 0; i <= 26; i++) { const t = i / 26, y = 6.75 + f * 3.1 + d + 0.5 * Math.sin(t * 11 + f * 0.8 + ph), o = off(t, y) + 0.1, p = [ax + ux * L * t + nx * o, y, az + uz * L * t + nz * o]; if (q) b.beam(...q, ...p, 0.14); q = p; } } };
  wing(-13, -6, -13, 17, 7, 0); wing(17, -12.6, 2, -12.6, 4, 2.1); b.mat(T.plaster, C, 0.6, 1); b.wall(-13, 17, 17, 17, 0, H); b.wall(17, 17, 17, -12.6, 0, H); b.cap2([[-13, -8], [-6, -12.6], [17, -12.6], [17, 17], [-13, 17]], H); b.mat(T.glass, 0xffffff, 0.5, 0.8); b.wall(-12.4, -6, -12.4, 17, 0, 3.6); b.wall(17, -12, 2, -12, 0, 3.6);
  b.mat(T.sand, 0xf4e8d0); for (let i = 0; i < 6; i++) b.lathe(-12.9, -4 + i * 4, [[0.45, 0], [0.45, 3.8]], 7);
  // Steel canopy and divisions in the ground floor glazing.
  b.mat(T.metal,0xbcc5cc);
  b.box(-13.36,3.32,5.2,2.1,.2,22,'wntsb');
  for(let i=0;i<=11;i++) b.box(-12.46,0,-5+i*1.94,.09,3.32,.08,'wns');
  // "Fred": the solid corner tower with windows that slide round it, and the wire crown
  const fx = -8.6, fz = -8.2, FR = y => 5.0 + 0.5 * Math.sin(y * 0.12 + 0.4), lean = y => [-(y / 26) * 0.7, -(y / 26) * 0.5]; { const P = []; for (let i = 0; i <= 12; i++) { const y = 3.4 + (26 - 3.4) * i / 12, l = lean(y); P.push([fx + l[0], y, fz + l[1], FR(y)]); } b.mat(T.plaster, 0xfaf1e0); tube(b, P, 18); b.cap2(Array.from({ length: 18 }, (_, i) => { const a = i / 18 * 2 * PI, l = lean(26); return [fx + l[0] + Math.cos(a) * FR(26), fz + l[1] + Math.sin(a) * FR(26)]; }), 26);
    for (let f = 0; f < 7; f++) for (let k = 0; k < 6; k++) { const a = PI * 0.72 + k * 0.38 + 0.0 * f, y = 5.4 + f * 3.0 + 0.62 * Math.sin(k * 1.5 + f * 0.8), l = lean(y), r = FR(y) + 0.05; b.push(fx + l[0] + Math.cos(a) * r, y, fz + l[1] + Math.sin(a) * r, a - PI / 2); b.mat(T.sand, 0xfff8ea); b.box(0, -0.9, 0, 1.6, 1.85, 0.6, 'nsewtb'); b.mat(T.glass, 0xffffff); b.quad(-0.62, -0.72, 0.31, 0.62, -0.72, 0.31, 0.62, 0.78, 0.31, -0.62, 0.78, 0.31, 0.1, 0.1, 0.7, 0.7); b.pop(); }
    b.mat(T.sand, 0xe8dcc4); for (let f = 0; f < 7; f++) { let q = null; for (let i = 0; i <= 26; i++) { const a = PI * 0.6 + i * 0.1, y = 6.9 + f * 3.0 + 0.45 * Math.sin(i * 0.55 + f), l = lean(y), r = FR(y) + 0.09, p = [fx + l[0] + Math.cos(a) * r, y, fz + l[1] + Math.sin(a) * r]; if (q) b.beam(...q, ...p, 0.14); q = p; } }
    for (let i = 0; i < 5; i++) { const a = PI * (0.8 + i * 0.2); b.mat(T.sand, 0xf4e8d0); b.beam(fx + Math.cos(a) * 4, 0, fz + Math.sin(a) * 4, fx + Math.cos(a) * 4.4, 3.8, fz + Math.sin(a) * 4.4, 0.8); }
    const mx = fx - 0.7, my = 29.4, mz = fz - 0.5; b.mat(T.metal, 0xe8dcc8); for (let i = 0; i < 14; i++) { const a = i * PI * 2 / 14; let q = null; for (let k = 0; k <= 7; k++) { const t = -1.15 + k * 0.38, tw = a + t * 0.8, r = 3.5 * Math.cos(t), p = [mx + Math.cos(tw) * r, my + Math.sin(t) * 3.2, mz + Math.sin(tw) * r]; if (q) b.beam(...q, ...p, 0.12); q = p; } } }
  // "Ginger": the glass tower, pinched at the waist and leaning into her partner
  { const gx = 3.6, gz = -13.6, P = [], w = y => { const t = (y - 3) / 23; return 2.35 + 2.5 * Math.pow(Math.abs(t - 0.42) / 0.58, 1.7); }, c = y => { const t = (y - 3) / 23; return [gx - 2.4 * Math.sin(t * PI * 0.85), gz + 0.4 * Math.sin(t * PI)]; }; for (let i = 0; i <= 12; i++) { const y = 3 + 23 * i / 12, k = c(y); P.push([k[0], y, k[1], w(y)]); } b.mat(T.glass, 0xffffff, 1, 1); tube(b, P, 16); b.mat(T.metal, 0xdfe4e2); for (let i = 0; i < 16; i++) { const a = i * PI / 8; let q = null; for (let k = 0; k <= 12; k++) { const y = 3 + 23.4 * k / 12, m = c(y), r = w(Math.min(y, 26)) + 0.22, p = [m[0] + Math.cos(a) * r, y, m[1] + Math.sin(a) * r]; if (q) b.beam(...q, ...p, 0.11); q = p; } } for (let k = 0; k <= 8; k++) { const y = 3 + 23 * k / 8, m = c(y), r = w(y) + 0.2; b.lathe(m[0], m[1], [[r, y - 0.09], [r + 0.08, y], [r, y + 0.09]], 16); }
    b.mat(T.sand, 0xf4e8d0); for (let i = 0; i < 7; i++) { const a = PI + i * PI / 6, m = c(3); b.beam(m[0] + Math.cos(a) * 1.5, 0, m[1] + Math.sin(a) * 1.2 + 0.6, m[0] + Math.cos(a) * 3.8, 3.2, m[1] + Math.sin(a) * 3.8, 0.55); } }
}
// ---------------------------------------------------------------- Týn church, twin black spires
function tynSpire(b, x, y, z, s, h) { // slate spire with two rings of little turrets
  const K = 0x4a4c56; b.rb = 0.3; b.mat(T.slate, K, 0.95, 1); b.lathe(x, z, [[s * 0.70, y], [s * 0.52, y + h * 0.3], [0.07, y + h]], 8, true, PI / 8, PI / 8 + 2 * PI); b.rb = 0;
  for (const i of [-1, 1]) for (const k of [-1, 1]) { turret(b, x + i * s * 0.47, y - 0.6, z + k * s * 0.47, s * 0.115, h * 0.10, h * 0.26, 6, 0x9a8c78, K); }
  for (const [i, k] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) turret(b, x + i * s * 0.36, y + h * 0.34, z + k * s * 0.36, s * 0.085, h * 0.07, h * 0.2, 6, 0x5a5a60, K);
  finial(b, x, y + h - 0.4, z, 4.2);
}
function tyn(W) {
  const b = G(W, 'tyn', -0.4), S = 0xeadac0; b.ao0 = 0.6; lancetBox(b, 5, 0, 0, 40, 14, 24, 7, 3, S); b.rb = 0.3; b.mat(T.tiles, 0xb08874); for (const s of [-1, 1]) s > 0 ? b.quad(-15, 14, 12.4, 25, 14, 12.4, 25, 18, 7, -15, 18, 7) : b.quad(25, 14, -12.4, -15, 14, -12.4, -15, 18, -7, 25, 18, -7); b.rb = 0; b.ao0 = 1; lancetBox(b, 5, 14, 0, 40, 14, 14, 7, 1, S); b.rb = 0.3; b.mat(T.tiles, 0xa88070, 0.95, 1); b.push(5, 28, 0, PI / 2); b.gable(0, 0, 0, 14, 40, 13, 0.4, T.dark); b.pop(); b.rb = 0; for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { b.mat(T.dark, S, 0.6, 1); b.box(-13 + i * 6, 0, s * 12.6, 1.4, 17, 1.8, 'nsewt'); }
  b.push(-21.61,0,0,PI/2);
  ornament(b,0,.4,.06,4.3,7.2,uv(128,0,128,128));
  b.mat(T.dark,0xbba68e);
  for(const i of [-1,1]) {
    b.box(i*2.47,.36,.19,.56,7.55,.65,'sew');
    b.beam(i*2.55,7.7,.25,0,10.4,.25,.5);
  }
  b.pop();
  // western gable with its big window and golden Madonna
  b.mat(T.dark, S, 0.6, 1); b.box(-18, 0, 0, 7, 31, 11, 'w'); lancets(b, -21.6, -3.6, -21.6, 3.6, 12, 27, 1, S); b.mat(T.dark, S); b.tri3(-21.5, 31, -5.6, -21.5, 31, 5.6, -21.5, 43, 0); for (const k of [-0.75, -0.4, 0.4, 0.75]) pinnacle(b, -21.3, 31 + 12 * (1 - Math.abs(k)) - 1, k * 5.6, 0.8, 4.6, S); b.push(-21.8, 34.4, 0, -PI / 2); b.mat(T.gold, GOLD); disc(b, 0, 0, 0, 1.3, 14); b.pop();
  for (const s of [-1, 1]) { const x = -18.5, z = s * 9.6; b.ao0 = 0.6; b.mat(T.dark, S, 0.6, 1); b.box(x, 0, z, 9, 27, 9, 'nsew'); cornice(b, x, 27, z, 9, 9, 0.6, 0.35, S); b.ao0 = 1; lancetBox(b, x, 27.6, z, 8.6, 15, 8.6, 1, 1, S); cornice(b, x, 42.4, z, 8.8, 8.8, 0.8, 0.5, S); b.mat(T.clock, 0xffffff); b.push(x - 4.55, 24, z, PI / 2); b.quad(-1.5, -1.5, 0.05, 1.5, -1.5, 0.05, 1.5, 1.5, 0.05, -1.5, 1.5, 0.05, ...uv(0,0,128,128)); b.pop(); tynSpire(b, x, 43, z, 10, s > 0 ? 29 : 28); }
}
// ---------------------------------------------------------------- Old Town Hall with the Astronomical Clock
function hall(W) {
  let b = G(W, 'hall', 0); b.frame(SITES.hall[0], 7, SITES.hall[1], SITES.hall[2]); const S = 0xe8d6b8; b.ao0 = 0.6;
  b.mat(T.dark, S, 0.6, 1); b.box(0, 0, 0, 9.4, 40, 9.4, 'nsew'); for (const y of [13, 26, 39.4]) cornice(b, 0, y, 0, 9.4, 9.4, 0.5, 0.3, S); b.ao0 = 1; for (const [dx, dz, h] of [[0, 1, 0], [1, 0, -PI / 2], [-1, 0, PI / 2], [0, -1, PI]]) { b.push(dx * 4.75, 0, dz * 4.75, h); lancets(b, -2.2, 0, 2.2, 0, 27.5, 38, 1, S); b.mat(T.clock, 0xffffff); b.quad(-1.9, 20.4, 0.06, 1.9, 20.4, 0.06, 1.9, 24.2, 0.06, -1.9, 24.2, 0.06, ...uv(0,0,128,128)); b.pop(); }
  b.mat(T.dark, S); b.box(0, 39.9, 0, 11, 1.4, 11, 'nsewtb'); crenels(b, 0, 41.3, 0, 10.6, 10.6); b.mat(T.dark, S); b.box(0, 41.3, 0, 7.6, 4.4, 7.6, 'nsew'); wedgeRoof(b, 0, 45.7, 0, 9.4, 9.4, 10.5, 2.4, 0); for (const i of [-1, 1]) for (const k of [-1, 1]) turret(b, i * 4.9, 41, k * 4.9, 0.9, 2.8, 4.4); b.mat(T.copper, COPPER); b.lathe(0, 0, [[1.3, 55], [1.3, 58], [1.7, 58.4], [0.1, 63]], 8, true); finial(b, 0, 62.6, 0, 3);
  // the Orloj on the south side, in its own stone frame, and once more towards the square
  for (const h of [0, -PI / 2]) { b.push(0, 0, 0, h); b.mat(T.sand, 0xd8bc90, 0.7, 1); b.box(0, 0, 5.0, 6.4, 12.2, 1.2, 'sewt'); b.mat(T.dark, 0xc8ac84); for (const s of [-1, 1]) { b.box(s * 3.3, 0, 5.3, 0.8, 12.6, 1.6, 'sew'); pinnacle(b, s * 3.3, 12.6, 5.3, 0.9, 4); } b.rb = 0.3; b.mat(T.slate, 0x8a7a6a); b.quad(-3.9, 12.2, 6.5, 3.9, 12.2, 6.5, 0.01, 15.4, 4.7, -0.01, 15.4, 4.7); b.rb = 0; b.mat(T.clock, 0xffffff); b.quad(-2.5, 5.2, 5.66, 2.5, 5.2, 5.66, 2.5, 10.2, 5.66, -2.5, 10.2, 5.66, 0.005, 0.255, 0.495, 0.745); b.quad(-1.8, 1.2, 5.66, 1.8, 1.2, 5.66, 1.8, 4.8, 5.66, -1.8, 4.8, 5.66, 0.505, 0.255, 0.995, 0.745); b.mat(T.sand, 0xe8cfa2); ring(b, 0, 7.7, 5.72, 2.4, 2.75, 24); ring(b, 0, 3.0, 5.72, 1.72, 2.0, 20); for (const s of [-1, 1]) { b.mat(T.metal, 0x2c3a50); b.quad(s * 1.1 - 0.6, 10.5, 5.67, s * 1.1 + 0.6, 10.5, 5.67, s * 1.1 + 0.6, 11.7, 5.67, s * 1.1 - 0.6, 11.7, 5.67); for (const y of [2.4, 5.6]) { b.mat(T.gold, 0xe0b080); tube(b, [[s * 2.85, y, 5.9, 0.2], [s * 2.85, y + 0.8, 5.9, 0.24], [s * 2.85, y + 1.2, 5.9, 0.1], [s * 2.85, y + 1.45, 5.9, 0.15]], 5); } } b.pop(); }
  // Projecting archivolts, gilded bosses and the two blue shutters.
  for(const turn of [0,-PI/2]) {
    b.push(0,0,0,turn);
    for(const [y,r] of [[7.7,2.38],[3,1.69]]) {
      b.mat(T.gold,GOLD); ring(b,0,y,5.78,r,r+.08,40);
      b.mat(T.dark,0x897053); ring(b,0,y,5.79,r+.09,r+.19,40);
      b.mat(T.gold,GOLD);
      for(let j=0;j<24;j++) {
        const a=j*PI/12;
        disc(b,Math.sin(a)*(r+.14),y+Math.cos(a)*(r+.14),5.81,.057,5);
      }
    }
    for(const sign of [-1,1]) {
      const x=sign*1.1;
      ornament(b,x,10.48,5.75,1.23,1.22,uv(384,384,128,128));
      b.mat(T.sand,0xffdd9c);
      b.box(x,11.72,5.8,1.58,.18,.44,'sewb');
      for(const j of [-1,1]) b.box(x+j*.67,10.4,5.79,.11,1.36,.24,'sew');
      b.box(sign*3.35,.2,6.1,.27,12.05,.3,'sew');
      for(const y of [2.28,5.47,8.33,10.44]) b.box(sign*2.88,y,5.94,.85,.2,.94,'sewtb');
    }
    b.mat(T.gold,0xffdf94);
    b.box(0,12.08,6.29,7.8,.14,.4,'sewb');
    b.pop();
  }
  // the town hall wing behind: rows of houses with sgraffito and a rosy front
  b = W.shell(158, -108); b.frame(158, 7, -108, SITES.hall[2]); for (const [z, w, tint, L, h] of [[-7, 13, 0xf0b8a0, 'f3', 15], [6.6, 13.4, 0xf4e6c8, 'f1', 16.5]]) { b.mat(T.shopB, 0xf6e2c4, 0.6, 1); b.box(0, 0, z, 34, 4.3, w, 'nsew'); b.mat(T[L], tint); b.box(0, 4.3, z, 34, h - 4.3, w, 'nsew'); cornice(b, 0, h, z, 34, w, 0.5, 0.4); b.rb = 0.3; b.mat(T.tiles, TILE); b.push(0, h + 0.5, z, PI / 2); b.gable(0, 0, 0, w, 34, 6, 0.3, T.plaster); b.pop(); b.rb = 0; }
}
// ---------------------------------------------------------------- Powder Tower
function gateFrame(W, e, s, dy = 0) { const o = edgeAt(e, s, {}); const b = W.shell(o.x, o.z); b.frame(o.x, o.y + dy, o.z, Math.atan2(o.tx, -o.tz)); return b; } // local -z along the road
/** Gothic gate tower over a road. local -z runs along the road */
export function bridgeTower(b, { w, d, gate, h, roof, ridge, aw, tint: S }) {
  b.ao0 = 0.6; b.mat(T.dark, S, 0.6, 1); archWall(b, 0, -0.3, 0, w, gate + 0.3, d, aw, gate - 2.4, true, 6); b.mat(T.dark, S, 0.6, 1); b.wall(-w / 2, -d / 2, -w / 2, d / 2, -13, gate); b.wall(w / 2, d / 2, w / 2, -d / 2, -13, gate); for (const k of [-1, 1]) for (const i of [-1, 1]) { const x0 = i * (aw / 2 + 0.05), x1 = i * w / 2, z = k * d / 2; (k * i > 0) ? b.wall(x0, z, x1, z, -13, -0.2) : b.wall(x1, z, x0, z, -13, -0.2); }
  cornice(b, 0, gate, 0, w, d, 0.7, 0.4, S); const m = gate + 0.7 + (h - gate) * 0.52; b.ao0 = 0.95; lancetBox(b, 0, gate + 0.7, 0, w - 1, m - gate - 0.7, d - 1, 2, 1, S); cornice(b, 0, m, 0, w - 1, d - 1, 0.6, 0.4, S); lancetBox(b, 0, m + 0.6, 0, w - 1.2, h - m - 0.6, d - 1.2, 3, 2, S); b.mat(T.dark, S); b.box(0, h, 0, w + 0.6, 1.4, d + 0.6, 'nsewtb'); crenels(b, 0, h + 1.4, 0, w, d);
  for (const i of [-1, 1]) for (const k of [-1, 1]) { b.mat(T.dark, S, 0.6, 1); b.box(i * w / 2, 0, k * d / 2, 1.5, h, 1.5, 'nsew'); }
  for (const k of [-1, 1]) { for (const [x, y] of [[-w * 0.3, gate + 1.6], [w * 0.3, gate + 1.6], [0, gate + 2.6], [-w * 0.24, m + 1.4], [w * 0.24, m + 1.4]]) { const z = k * (d / 2 + 0.1); b.mat(T.sand, 0xe6cfa6); tube(b, [[x, y, z, 0.42], [x, y + 1.5, z, 0.38], [x, y + 2.2, z, 0.14], [x, y + 2.7, z, 0.26], [x, y + 2.95, z, 0.06]], 6); pinnacle(b, x, y + 3.4, z, 0.8, 2.2, S); } const c = [0xc85040, 0xe8c050, 0x5878a0]; for (let i = -3; i <= 3; i++) { b.mat(T.plain, c[(i + 3) % 3]); b.box(i * aw * 0.125, gate - 1.3, k * (d / 2 + 0.12), 0.8, 1, 0.24, 'nsewtb'); } }
  // Painted shields above the two faces of the gate.
  for(const dir of [0,PI]) {
    b.push(0,0,0,dir);
    // Projecting ribs follow the same pointed arch as the opening.
    const z=d/2+.094, rise=gate-2.4, spring=rise*.52-.3;
    for(const side of [-1,1]) {
      b.mat(T.dark,S,.58,.96);
      b.box(side*(aw*.5+.26),0,z,.51,spring,.36,'sew');
      b.mat(T.sand,0xc3ac88,.74,1);
      b.box(side*(aw*.5+.31),spring-.24,z,.79,.32,.55,'sewtb');
      let lastX=side*(aw*.5+.22),lastY=spring;
      for(let j=1;j<=6;j++) {
        const u=1-j/6, x=side*u*(aw*.5+.22);
        const y=spring+(rise*.48+.26)*(1-u**1.55)**.72;
        b.beam(lastX,lastY,z,x,y,z,.38,.45);
        lastX=x; lastY=y;
      }
      for(const y of [gate-.35,m,h-.4]) {
        b.mat(T.sand,0xcbb998,.74,1);
        b.box(side*w*.5,y,z-.1,1.78,.41,1.76,'sewtb');
      }
    }
    for(let i=-3;i<=3;i++) {
      const x=i*w*.105;
      b.mat(T.dark,0xb7a385,.68,1);
      b.box(x,gate-1.48,z,.96,1.05,.26,'sewtb');
      ornament(b,x,gate-.94,z+.141,.82,.87,uv(384,0,128,128));
    }
    b.pop();
  }
  wedgeRoof(b, 0, h + 1.4, 0, w - 1.4, d - 1.4, roof, ridge, 0); for (const i of [-1, 1]) for (const k of [-1, 1]) turret(b, i * (w / 2 - 0.2), h, k * (d / 2 - 0.2), 1.35, 3.8, 7.6, 8, S);
}
function powder(W) { const e = edges.find(q => q.name === 'Celetná'); let s = 0, o = {}; for (; s < e.len; s++) if (edgeAt(e, s, o).x > SITES.powder[0]) break; bridgeTower(gateFrame(W, e, s), { w: 18, d: 12, gate: 13.4, h: 34, roof: 17, ridge: 7, aw: 11.7, tint: 0xd2bb9c }); }
// ---------------------------------------------------------------- National Museum
function museum(W) {
  const [x, z, a] = SITES.museum, b = W.shell(x, z); b.frame(x, 21, z, a); const C = 0xf6e2bc, w = 92, d = 30; b.ao0 = 0.6; b.mat(T.quay, C, 0.6, 1); b.box(0, -8, 0, w + 6, 10.5, d + 8, 'nsewt'); b.push(0, 2.5, 0);
  b.mat(T.rustic, C, 0.6, 1); b.box(0, 0, 0, w, 5.6, d, 'nsew'); cornice(b, 0, 5.6, 0, w, d, 0.5, 0.35, 0xfff0d2); b.mat(T.f2, C, 0.9, 1); b.box(0, 6.1, 0, w - 0.6, 13, d - 0.6, 'nsew'); cornice(b, 0, 19, 0, w, d, 1.2, 0.9, 0xfff0d2); b.mat(T.sand, C); b.box(0, 20.2, 0, w - 2, 1.6, d - 2, 'nsewt');
  for (let i = 0; i < 24; i++) { const X = -w / 2 + 2 + i * (w - 4) / 23; if (Math.abs(X) < 11) continue; b.mat(T.sand, 0xfff0d4); b.lathe(X, -d / 2 - 0.35, [[0.52, 6], [0.44, 17.6], [0.75, 18.4]], 6); }
  // corner pavilions with small domes
  for (const i of [-1, 1]) { b.mat(T.f2, C, 0.6, 1); b.box(i * (w / 2 - 6), 0, -1.6, 13, 21, d + 2, 'nsew'); cornice(b, i * (w / 2 - 6), 21, -1.6, 13, d + 2, 1, 0.7, 0xfff0d2); b.rb = 0.3; b.mat(T.copper, 0xbcccc0); b.lathe(i * (w / 2 - 6), -9, [[8.4, 22], [8, 25], [6, 28.4], [3, 30.2], [2.6, 31], [0.1, 32]], 4, true, PI / 4, PI / 4 + 2 * PI); b.rb = 0; finial(b, i * (w / 2 - 6), 31.6, -9, 3); }
  b.rb = 0.3; b.mat(T.slate, 0x9aa6a0); b.hip(0, 21.6, 2, w - 6, d - 8, 5, 0); b.rb = 0;
  // portico with columns and pediment
  b.mat(T.f2, C, 0.6, 1); b.box(0, 0, -2.5, 24, 22, d + 3, 'nsew'); b.mat(T.sand, 0xfff0d4); for (let i = 0; i < 6; i++) b.lathe(-9.5 + i * 3.8, -d / 2 - 5, [[0.95, 6], [0.8, 7], [0.72, 17.4], [1.1, 18.4]], 9); b.mat(T.sand, 0xfff0d2); b.box(0, 5.2, -d / 2 - 4.6, 23, 0.9, 4, 'nsewtb'); b.box(0, 0, -d / 2 - 4.6, 23, 5.2, 3.6, 'new'); b.box(0, 18.4, -d / 2 - 4.6, 24, 2, 4.2, 'nsewtb'); b.push(0, 20.4, -d / 2 - 4.6); b.gable(0, 0, 0, 24, 4.2, 5, 0.2); b.pop(); b.mat(T.gold, 0xf0d090); b.box(0, 20.9, -d / 2 - 6.75, 9, 1.8, 0.1, 'n');
  b.push(0,0,-d/2-6.78,PI);
  ornament(b,0,18.55,0,18,1.73,uv(0,448,384,64));
  for(const u of [-7,0,7]) ornament(b,u,.09,-.34,3,4.85,uv(256,0,128,128));
  b.pop();
  // the main dome: four curved sides with golden ribs and a lantern
  b.mat(T.sand, C); b.box(0, 21, 0, 21, 8.5, 19, 'nsew'); cornice(b, 0, 29.5, 0, 21, 19, 1, 0.7, 0xfff0d2); b.mat(T.metal, 0x4a4440); for (const k of [-1, 1]) for (let i = -1; i <= 1; i++) { b.push(i * 5.6, 26, k * 9.56, k > 0 ? 0 : PI); disc(b, 0, 0, 0, 1.4, 12); b.pop(); } const D = [[1, 30.5], [0.98, 33], [0.9, 36.4], [0.74, 39.8], [0.52, 42.4], [0.3, 44]]; b.rb = 0.3;
  for (let i = 0; i < D.length - 1; i++) { const [k0, y0] = D[i], [k1, y1] = D[i + 1], X = 9.8, Z = 9; b.mat(T.slate, 0x88949c, 1, 1); const q = (p, r) => b.quad(p[0] * X * k0, y0, p[1] * Z * k0, r[0] * X * k0, y0, r[1] * Z * k0, r[0] * X * k1, y1, r[1] * Z * k1, p[0] * X * k1, y1, p[1] * Z * k1); q([-1, 1], [1, 1]); q([1, 1], [1, -1]); q([1, -1], [-1, -1]); q([-1, -1], [-1, 1]); b.mat(T.gold, GOLD); for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [0, 1], [0, -1], [1, 0], [-1, 0]]) b.beam(sx * X * k0, y0, sz * Z * k0, sx * X * k1, y1, sz * Z * k1, 0.42); }
  b.rb = 0; b.mat(T.sand, C); b.lathe(0, 0, [[3.4, 43.6], [3.4, 44.6]], 8, true); b.mat(T.glass, 0xffffff); b.lathe(0, 0, [[2.4, 44.6], [2.4, 49]], 8, true); b.mat(T.sand, 0xfff0d2); for (let i = 0; i < 8; i++) { const t = i * PI / 4; b.lathe(Math.cos(t) * 2.7, Math.sin(t) * 2.7, [[0.3, 44.6], [0.3, 49]], 5); } b.mat(T.gold, GOLD); b.lathe(0, 0, [[3.4, 49], [3.3, 49.8], [2.4, 51.4], [0.9, 52.6], [0.4, 53.4], [0.1, 56]], 10); finial(b, 0, 55.6, 0, 3.6); b.pop();
  // ramps, steps and the fountain
  b.mat(T.sand, 0xecdfc8, 0.7, 1); for (let i = 0; i < 7; i++) b.box(0, -0.4, -d / 2 - 14 + i * 1.1, 26 - i * 1.2, 0.45 * (i + 1), 1.2, 'newt'); for (const s of [-1, 1]) { b.mat(T.sand, C, 0.7, 1); b.box(s * 17, -0.4, -d / 2 - 11, 7, 1.4, 6); b.mat(T.sand, 0xfff0d4); b.box(s * 17, 1, -d / 2 - 11, 2, 1.6, 2); tube(b, [[s * 17, 2.6, -d / 2 - 11, 0.7], [s * 17, 4, -d / 2 - 11, 0.6], [s * 17, 5, -d / 2 - 11, 0.24], [s * 17, 5.6, -d / 2 - 11, 0.36], [s * 17, 5.9, -d / 2 - 11, 0.1]], 7); }
}
// ---------------------------------------------------------------- St. Wenceslas on his horse
function wenceslas(W) {
  const [x, z, a] = SITES.horse, b = W.props(x, z); b.frame(x, 18.9, z, a); b.mat(T.sand, 0xd8c8b4, 0.7, 1); b.box(0, 0, 0, 5.4, 0.5, 7.4); b.box(0, 0.5, 0, 4.4, 0.5, 6.2); b.mat(T.dark, 0xd8c4ac, 0.7, 1); b.box(0, 1, 0, 2.4, 3.6, 4.2); b.mat(T.sand, 0xe0ccb0); b.box(0, 4.6, 0, 3, 0.4, 4.8, 'nsewtb'); const M = 0x66705c;
  b.mat(T.copper, M, 1, 1); horse(b, 0, 5, 0.1, 1.55); tube(b, [[0, 7.7, 0.1, 0.62], [0, 8.8, 0.05, 0.55], [0, 9.6, 0, 0.42], [0, 9.9, 0, 0.18], [0, 10.4, 0, 0.32], [0, 10.9, 0, 0.12]], 7); for (const s of [-1, 1]) { tube(b, [[s * 0.55, 8, 0, 0.3], [s * 0.86, 7, -0.4, 0.22], [s * 0.86, 5.9, -0.1, 0.16]], 5); tube(b, [[s * 0.5, 9.5, 0, 0.2], [s * 0.86, 8.9, -0.3, 0.15], [s * 0.7, 8.8, -0.9, 0.12]], 5); } b.beam(0.86, 6.6, -0.9, 0.86, 13.4, -0.9, 0.12); b.beam(0.86, 12.6, -0.9, 0.86, 12.4, 0.7, 0.05, 0.9);
  for (const i of [-1, 1]) for (const k of [-1, 1]) { b.mat(T.sand, 0xd8c8b0); b.box(i * 2.0, 1, k * 2.7, 1, 1.3, 1); b.mat(T.copper, M); tube(b, [[i * 2, 2.3, k * 2.7, 0.42], [i * 2, 3.5, k * 2.7, 0.36], [i * 2, 4.0, k * 2.7, 0.14], [i * 2, 4.4, k * 2.7, 0.22], [i * 2, 4.65, k * 2.7, 0.05]], 6); }
  W.obs.box(x, z, 2.9, 3.9, a);
}
// ---------------------------------------------------------------- Žižkov television tower
function zizkov(W) {
  const b = G(W, 'tower', -0.5), M = 0xeef0f2; const T3 = [[0, -5.2, 118], [-4.6, 3.4, 92], [4.6, 3.4, 92]]; b.ao0 = 0.7;
  for (const [x, z, h] of T3) { b.mat(T.metal, M, 0.75, 1); b.lathe(x, z, [[2.7, 0], [2.4, h - 8], [2.4, h]], 14); b.lathe(x, z, [[2.4, h], [1.6, h + 1], [0.05, h + 1.6]], 14); }
  b.mat(T.metal, 0xffffff); b.lathe(0, -5.2, [[1.3, 118], [1.2, 126], [0.7, 126.4], [0.6, 136], [0.25, 136.4], [0.15, 146]], 10); for (let y = 14; y < 90; y += 12) { b.mat(T.metal, 0xc8ccd2); b.box(0, y, 0.4, 7, 1.1, 5); }
  for (const y of [50, 63, 78]) for (const [dx, dz, h] of [[0, 1, 0], [0.88, -0.46, -PI * 0.65], [-0.88, -0.46, PI * 0.65]]) { b.push(dx * 6.4, y, dz * 6.4 - 0.4, h); b.mat(T.metal, 0xe2e4e6); b.box(0, 0, 0, 10, 6.6, 5.4, 'nsewtb'); b.mat(T.glass, 0xffffff); b.quad(-4.8, 1.5, 2.75, 4.8, 1.5, 2.75, 4.8, 5.1, 2.75, -4.8, 5.1, 2.75); for (const s of [-1, 1]) s > 0 ? b.quad(5.05, 1.5, 2.4, 5.05, 1.5, -2.4, 5.05, 5.1, -2.4, 5.05, 5.1, 2.4) : b.quad(-5.05, 1.5, -2.4, -5.05, 1.5, 2.4, -5.05, 5.1, 2.4, -5.05, 5.1, -2.4); b.pop(); }
  b.mat(T.metal,0xc5332a);
  for(let y=119;y<136;y+=6) b.lathe(0,-5.2,[[y<126?1.32:.78,y],[y<126?1.32:.78,y+2]],10);
  b.glow=.6; b.box(0,146,-5.2,.44,.58,.44); b.glow=0;
  // the crawling babies
  for (let i = 0; i < 8; i++) { const t = T3[i % 3], y = 24 + i * 9.4, a = i * 2.3; b.mat(T.metal, 0x3c3a40); const c = Math.cos(a), s = Math.sin(a), px = t[0] + c * 3.1, pz = t[1] + s * 3.1; tube(b, [[px, y, pz, 0.35], [px + c * 0.25, y + 0.9, pz + s * 0.25, 0.75], [px, y + 1.9, pz, 0.55], [px + c * 0.2, y + 2.4, pz + s * 0.2, 0.35]], 6); egg(b, px + c * 0.3, y + 3.1, pz + s * 0.3, 0.75, 0.8, 7); }
}
function vysehrad(W) { // St. Peter and Paul with its two dark filigree spires, on the way out of town
  const b = G(W, 'vysehrad', -0.4), S = 0xe6d0ae; b.ao0 = 0.6; lancetBox(b, 5, 0, 0, 34, 17, 16, 6, 2, S); b.rb = 0.3; b.mat(T.slate, 0x9a9aa0); b.push(5, 17, 0, PI / 2); b.gable(0, 0, 0, 16, 34, 10, 0.4, T.dark); b.pop(); b.rb = 0; b.mat(T.dark, S, 0.6, 1); b.box(-14, 0, 0, 5, 22, 7, 'w'); b.tri3(-16.5, 22, -3.6, -16.5, 22, 3.6, -16.5, 31, 0); for (const s of [-1, 1]) { b.ao0 = 0.6; lancetBox(b, -14, 0, s * 7.2, 7, 16, 7, 1, 1, S); b.ao0 = 1; lancetBox(b, -14, 16, s * 7.2, 6.4, 14, 6.4, 1, 1, S); cornice(b, -14, 30, s * 7.2, 6.4, 6.4, 0.6, 0.4, S); for (const i of [-1, 1]) for (const k of [-1, 1]) pinnacle(b, -14 + i * 3, 30, s * 7.2 + k * 3, 1, 7, S); b.rb = 0.3; b.mat(T.dark, 0xb8a48c); b.lathe(-14, s * 7.2, [[3, 30.6], [1.5, 42], [0.06, 52]], 8, true); b.rb = 0; finial(b, -14, 51.6, s * 7.2, 3); }
}
export function* buildLandmarks(W) {
  const F = [vitus, castle, nicholas, petrin, theatre, dancing, tyn, hall, powder, museum, wenceslas, zizkov, vysehrad]; let i = 0; for (const f of F) { f(W); yield ++i / F.length; } W.obs.box(SITES.hall[0], SITES.hall[1], 5.6, 5.9, SITES.hall[2]);
}
