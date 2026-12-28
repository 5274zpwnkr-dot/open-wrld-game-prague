// The Vltava bridges: Charles Bridge with its statues and towers, three road bridges, and the ring road viaducts.
import { T } from './layers.js';
import { city, edges, edgeAt, riverSd, surf } from './roads.js';
import { rng } from './lots.js';
import { bridgeTower, crenels, turret, finial, cornice, lancetBox, archWall } from './landmarks.js';
import { tube, lamp, railing } from './kit.js';
const PI = Math.PI, o = {};
const at = (e, s, d) => { edgeAt(e, s, o); return [o.x - o.tz * d, o.y, o.z + o.tx * d]; };
const frameAt = (b, e, s, d = 0, dy = 0, flip = false) => { edgeAt(e, s, o); return b.frame(o.x - o.tz * d, o.y + dy, o.z + o.tx * d, Math.atan2(o.tx, -o.tz) + (flip ? PI : 0)); };

/** stone arches, piers with pointed cutwaters, and a solid parapet */
function arches(W, e, { n, pier, spring, crown, lay, tint, wall = 1.0, thick = 0.45, cut = 3, s0 = 0, s1 = e.len }) {
  const H = e.H, O = H + thick, K = n > 10 ? 6 : 12, L = (s1 - s0) / n;
  const side = (b, p, q, sg) => sg > 0 ? b.quad(p[0], p[1], p[2], q[0], q[1], q[2], q[0], q[3], q[2], p[0], p[3], p[2], p[4], p[1], q[4], q[3]) : b.quad(q[0], q[1], q[2], p[0], p[1], p[2], p[0], p[3], p[2], q[0], q[3], q[2], -q[4], q[1], -p[4], q[3]);
  for (let i = 0; i < n; i++) {
    const a = s0 + i * L, c = a + L, u0 = a + pier / 2, u1 = c - pier / 2, m = at(e, (a + c) / 2, 0), b = W.shell(m[0], m[2]); const top = s => { edgeAt(e, s, o); return o.y; };
    const prof = [[a, -4], [u0, -4]]; const topc = top((a + c) / 2) - crown; for (let k = 0; k <= K; k++) { const t = k / K, v = 2 * t - 1; prof.push([u0 + (u1 - u0) * t, spring + (topc - spring) * Math.sqrt(Math.max(0, 1 - v * v))]); } prof.push([u1, -4], [c, -4]);
    for (let k = 0; k < prof.length - 1; k++) { const [p, py] = prof[k], [q, qy] = prof[k + 1];
      if (Math.abs(q - p) > 0.01) for (const sg of [-1, 1]) { const A = at(e, p, sg * O), B = at(e, q, sg * O); b.mat(lay, tint, 0.8, 1); side(b, [A[0], py, A[2], A[1] + wall, p], [B[0], qy, B[2], B[1] + wall, q], sg); }
      if (k > 0 && k < prof.length - 2) { const A = at(e, p, -O), B = at(e, p, O), C = at(e, q, O), D = at(e, q, -O); b.mat(lay, tint, 0.5, 0.5); b.quad(A[0], py, A[2], B[0], py, B[2], C[0], qy, C[2], D[0], qy, D[2], 0, p, 2 * O, q); } }
    // parapet: inside face and coping
    for (const sg of [-1, 1]) { const A = at(e, a, sg * H), B = at(e, c, sg * H), C = at(e, a, sg * (O + 0.08)), D = at(e, c, sg * (O + 0.08)), M0 = at(e, a, sg * (H - 0.06)), M1 = at(e, c, sg * (H - 0.06)); b.mat(lay, tint, 0.7, 1); side(b, [A[0], A[1], A[2], A[1] + wall, a], [B[0], B[1], B[2], B[1] + wall, c], -sg); b.mat(T.sand, tint); const w = wall; sg > 0 ? b.quad(M0[0], M0[1] + w, M0[2], C[0], C[1] + w, C[2], D[0], D[1] + w, D[2], M1[0], M1[1] + w, M1[2]) : b.quad(C[0], C[1] + w, C[2], M0[0], M0[1] + w, M0[2], M1[0], M1[1] + w, M1[2], D[0], D[1] + w, D[2]); }
    if (i) for (const sg of [-1, 1]) { frameAt(b, e, a, 0, 0, sg < 0); const y = -o.y, ch = Math.min(o.y - 1.6, spring + 2.2); b.mat(lay, tint, 0.75, 1); const x0 = O - 0.05, z = pier / 2, t = O + cut; b.quad(x0, y - 4, z, t, y - 4, 0, t, y + ch, 0, x0, y + ch, z); b.quad(t, y - 4, 0, x0, y - 4, -z, x0, y + ch, -z, t, y + ch, 0); b.tri3(x0, y + ch, z, t, y + ch, 0, x0, y + ch + 1.5, 0); b.tri3(t, y + ch, 0, x0, y + ch, -z, x0, y + ch + 1.5, 0); }
  }
}
// one of thirty baroque statue groups. local frame: origin on the parapet, -x looks over the roadway
function statue(b, k) {
  const R = rng(k * 97 + 5), D = 0x6a6056, one = (x, z, h, r) => { b.mat(T.dark, D, 0.75, 1); const y = 2.05, t = (R() - 0.5) * 0.2; tube(b, [[x, y, z, 0.42 * r], [x, y + h * 0.3, z, 0.36 * r], [x + t, y + h * 0.62, z, 0.33 * r], [x + t, y + h * 0.78, z, 0.27 * r], [x + t, y + h * 0.83, z, 0.1], [x + t, y + h * 0.9, z, 0.16], [x + t, y + h, z, 0.05]], 6); const s = R() < 0.5 ? -1 : 1; b.beam(x + t, y + h * 0.74, z, x + t - 0.35, y + h * (0.6 + R() * 0.4), z + s * 0.5, 0.17); b.beam(x + t, y + h * 0.74, z, x + t - 0.3, y + h * 0.5, z - s * 0.32, 0.17); if (R() < 0.45) b.beam(x - 0.35, y, z + s * 0.52, x - 0.35, y + h * 1.12, z + s * 0.52, 0.07); if (R() < 0.35) { b.mat(T.gold, 0xffffff); b.push(x + t, y + h * 0.96, z, PI / 2); for (let i = 0; i < 8; i++) { const p = i * PI / 4; b.beam(Math.cos(p) * 0.3, Math.sin(p) * 0.3, 0, Math.cos(p + PI / 4) * 0.3, Math.sin(p + PI / 4) * 0.3, 0, 0.05); } b.pop(); } };
  b.mat(T.sand, 0xd8c4a4, 0.8, 1); b.box(0.35, -1.0, 0, 1.5, 2.0, 2.3, 'nsew'); b.box(0.35, 0.95, 0, 1.7, 0.2, 2.5, 'nsewtb'); b.box(0.35, 1.15, 0, 1.15, 0.8, 1.7, 'nsew'); b.box(0.35, 1.9, 0, 1.4, 0.16, 1.95, 'nsewt');
  if (city) {
    // Layered sandstone bases and inset bronze relief panels facing the deck.
    b.mat(T.dark,0xb7a088).box(.34,1.04,0,1.81,.15,2.61,'nsewtb');
    b.mat(T.dark,0x514f47).box(-.254,1.24,0,.09,.57,1.22,'wnse');
    b.mat(T.gold,0xc79954);
    for (const z of [-.54,.54]) b.box(-.306,1.28,z,.03,.48,.035,'w');
    for (const y of [1.28,1.71]) b.box(-.306,y,0,.03,.035,1.1,'w');
    for (let i=0;i<5;i++) b.box(-.321,1.39,-.35+i*.17,.025,.11+(i+k)%3*.06,.07,'w');
  }
  if (city && (k===5 || k===16)) {
    // Leaf-gold star halo and a slender staff against the sky.
    b.mat(T.gold,0xffdc77);
    b.beam(-.09,2.3,.65,-.09,5.63,.65,.056);
    b.push(-.03,5.04,0,Math.PI/2);
    for (let i=0;i<5;i++) {
      const a=i*Math.PI/4;
      b.spire(.48*Math.cos(a),.48*Math.sin(a)-.08,0,.126,.21,5);
    }
    b.pop();
  }
  const type = k % 5; if (k === 7) { b.mat(T.dark, D); b.beam(0.35, 2, 0, 0.35, 6.4, 0, 0.26); b.beam(0.35, 5.2, -1.2, 0.35, 5.2, 1.2, 0.24); b.mat(T.gold, 0xffffff); tube(b, [[0.2, 3.3, 0, 0.14], [0.2, 4.2, 0, 0.2], [0.2, 5, 0, 0.2], [0.2, 5.5, 0, 0.14]], 6); b.beam(0.2, 5, 0, 0.2, 5.25, 0.95, 0.12); b.beam(0.2, 5, 0, 0.2, 5.25, -0.95, 0.12); one(0.35, 1.0, 1.9, 0.8); one(0.35, -1.0, 1.9, 0.8); }
  else if (type === 0 || type === 3) { one(0.35, 0, 3.0, 1.1); one(0.3, 0.72, 1.9, 0.85); one(0.3, -0.72, 1.8, 0.85); } else if (type === 1) { one(0.35, 0.42, 2.7, 1); one(0.35, -0.48, 2.3, 0.95); } else if (type === 2) one(0.35, 0, 3.1, 1.15); else { b.mat(T.dark, D); b.box(0.35, 2, 0, 0.9, 0.7, 1.5); b.push(0, 0.65, 0); one(0.35, 0, 2.9, 1.05); b.pop(); one(0.25, 0.75, 1.5, 0.7); }
}
function charles(W, e) {
  arches(W, e, { n: 16, pier: city ? 5.2 : 3.4, spring: 0.6, crown: 1.5, lay: T.dark, tint: city ? 0xcbb99d : 0xe8d6b8, wall: 1.05, thick: 0.5, cut: 3.4 });
  const L=e.len/16;
  let k=0;
  for (let i=1;i<=15;i++) for (const sg of [-1,1]) {
    const s=i*L;
    edgeAt(e,s,o);
    const b=W.shell(o.x,o.z);
    frameAt(b,e,s,sg*(e.H+.12),1,sg<0);
    if (s>21 && s<e.len-24) statue(b,k);
    k++;
  }
  for (let i = 1; i < 16; i += 1) for (const sg of [-1, 1]) { const s = (i + 0.5) * L; if (s < 22 || s > e.len - 26 || (i + (sg > 0 ? 1 : 0)) % 2) continue; edgeAt(e, s, o); const b = W.shell(o.x, o.z); frameAt(b, e, s, sg * (e.H + 0.25), 1.05, sg < 0); lamp(b, 1, 2.9); }
  // Old Town Bridge Tower on the first pier, two towers and a gate on the Malá Strana side
  { const s = e.len - (city ? 26 : 21); edgeAt(e, s, o); const b = W.shell(o.x, o.z); frameAt(b, e, s, 0, 0); bridgeTower(b, { w: 16, d: 9.5, gate: 11.5, h: 31, roof: 15, ridge: 6, aw: 10.1, tint: 0xd6bc98 }); }
  { const s = city ? 0 : 17; edgeAt(e, s, o); const b = W.shell(o.x, o.z); frameAt(b, e, s, 0, 0);
    if (city) b.frame(-225, surf(-225,-470), -470, 1.82); b.ao0 = 0.6; b.mat(T.dark, 0xdcc49e, 0.6, 1); archWall(b, 0, -0.2, 0, 11.4, 12, 4, 10.1, 9.4, true, 6); crenels(b, 0, 11.8, 0, 11, 4); // heading east: left (-x) is north
    for (const [x, w, h, rf, rd, t] of [[-10, 8.6, 27, 14, 4, true], [9.6, 7.8, 19, 8, 0.5, false]]) { b.mat(T.dark, 0xdcc49e, 0.55, 1); b.box(x, -13, 0, w, 13 + h * 0.45, w, 'nsew'); cornice(b, x, h * 0.45, 0, w, w, 0.5, 0.3); lancetBox(b, x, h * 0.45 + 0.5, 0, w - 0.4, h * 0.55 - 0.5, w - 0.4, 1, 1, 0xdcc49e); b.mat(T.dark, 0xdcc49e); b.box(x, h, 0, w + 0.8, 1, w + 0.8, 'nsewtb'); crenels(b, x, h + 1, 0, w + 0.4, w + 0.4); b.rb = 0.3; b.mat(T.slate, 0x7e828e); b.hip(0 + x, h + 1, 0, w - 1.4, w - 1.4, rf, 0, rd); b.rb = 0; for (const s2 of t ? [-1, 1] : [0]) finial(b, x + s2 * rd / 2, h + 1 + rf, 0, 2.2); if (t) for (const i of [-1, 1]) for (const j of [-1, 1]) turret(b, x + i * w / 2, h + 0.4, j * w / 2, 0.95, 2.6, 5); } }
}
function railBridge(W, e, n, tint, opts) { // the three road bridges: wide shallow arches, iron railings between stone posts
  arches(W, e, { n, pier: 4.6, spring: 1.0, crown: 1.1, lay: T.quay, tint, wall: 0.32, thick: 0.5, cut: 3.2, ...opts }); const L = e.len;
  for (const sg of [-1, 1]) { const m = Math.round(L / 3); for (let i = 0; i <= m; i += 5) { const s = L * i / m; edgeAt(e, s, o); const b = W.shell(o.x, o.z); frameAt(b, e, s, sg * (e.H + 0.25), 0.3, sg < 0); b.mat(T.sand, tint, 0.8, 1); b.box(0, 0, 0, 0.55, 0.95, 0.75); if (i % 10 === 5) { b.push(0, 0.95, 0); lamp(W.props(o.x, o.z).frame(b.ox, b.oy, b.oz, Math.atan2(b.s, b.c)), 2, 3.4); b.pop(); } if (i >= m) break;
      const t = Math.min(m, i + 5) * L / m, y0 = o.y, h = Math.atan2(o.tx, -o.tz), P0 = at(e, s, sg * (e.H + 0.25)), P1 = at(e, t, sg * (e.H + 0.25)), F = W.leaf(P0[0], P0[2]), len = Math.hypot(P1[0] - P0[0], P1[2] - P0[2]); F.frame(P0[0], P0[1], P0[2], Math.atan2(P1[0] - P0[0], -(P1[2] - P0[2]))); railing(F, 0, 0.32, 0.32 + P1[1] - P0[1], 0.3, len - 0.3); b.mat(T.metal, 0x565250); b.frame(0, 0, 0, 0); b.beam(P0[0], P0[1] + 1.1, P0[2], P1[0], P1[1] + 1.1, P1[2], 0.09); } }
}
// Group both carriageways on one deck. Use the median cross section to
// exclude flared ramps at either end when positioning the parapets.
function* spans() {
  const ids = { 'Karlův most':'charles', 'Mánesův most':'manes', 'most Legií':'legii', 'Jiráskův most':'jirasek' };
  for (const [name, width, axis] of city.bridges) {
    const points = axis.slice();
    const jump = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1])>5.5;
    while (points.length>3 && jump(points[0],points[1])) points.shift();
    while (points.length>3 && jump(points.at(-1),points.at(-2))) points.pop();
    const n = points.length, e = { name, bridge:ids[name], H:width/2-.35, n, len:0 };
    for (const k of ['x','z','y','tx','tz','bank']) e[k]=new Float32Array(n);
    for (let i=0; i<n; i++) {
      const [x,z] = points[i];
      const [a,b] = points[Math.max(0,i-2)], [c,d] = points[Math.min(n-1,i+2)];
      const l = Math.hypot(c-a,d-b);
      e.x[i]=x; e.z[i]=z; e.y[i]=surf(x,z);
      e.tx[i]=(c-a)/l; e.tz[i]=(d-b)/l;
      if (i) e.len+=Math.hypot(x-e.x[i-1],z-e.z[i-1]);
    }
    e.step=e.len/(n-1);
    yield e;
  }
}

export function buildBridges(W) {
  for (const e of city ? spans() : edges) if (e.bridge === 'charles') charles(W, e);
    else if (e.bridge === 'manes') railBridge(W, e, 4, 0xecdfc8); else if (e.bridge === 'jirasek') railBridge(W, e, 6, 0xe8dcc8);
    else if (e.bridge === 'legii') { railBridge(W, e, 7, 0xeee0c8); for (const s of [13, e.len - 15]) for (const sg of [-1, 1]) { edgeAt(e, s, o); const b = W.shell(o.x, o.z); frameAt(b, e, s, sg * (e.H + 2.4), 0, sg < 0); b.mat(T.sand, 0xf6e4c4, 0.6, 1); b.box(0, -10, 0, 3.8, 16.4, 3.8, 'nsew'); cornice(b, 0, 6.4, 0, 3.8, 3.8, 0.4, 0.4); b.mat(T.metal, 0x504640); for (const h of [0, PI / 2, PI, -PI / 2]) { b.push(0, 0, 0, h); b.quad(-0.6, 3.6, 1.92, 0.6, 3.6, 1.92, 0.6, 5.6, 1.92, -0.6, 5.6, 1.92); b.pop(); } b.rb = 0.3; b.mat(T.copper, 0xd8ecdc); b.lathe(0, 0, [[2.9, 6.8], [2.6, 8], [1.5, 9.4], [0.7, 10.2], [0.6, 11.2], [0.9, 11.6], [0.08, 13.4]], 8, true); b.rb = 0; finial(b, 0, 13.2, 0, 1.8); } }
    else if (city) railBridge(W, e, e.name === 'Čechův most' ? 3 : Math.max(3,Math.round(e.len/42)), 0xdcd3c0);
  // ring road crossings: a slim concrete deck on round piers
  for (const e of edges) if (e.ring) { let p = null, k = 0; for (let s = 0; s <= e.len; s += 9) { edgeAt(e, s, o); const c = riverSd(o.x, o.z) < 16 ? { s, x: o.x, z: o.z } : null; if (c && p) { const b = W.shell(c.x, c.z), P = (q, d, dy) => { edgeAt(e, q.s, o); const x = o.x - o.tz * d, z = o.z + o.tx * d; return [x, surf(x, z) + dy, z]; }; b.mat(T.plaster, 0xd4ccc0, 0.7, 1); for (const sg of [-1, 1]) { const d = sg * 15.1, A = P(p, d, -1.9), B = P(c, d, -1.9), C = P(c, d, 0.25), D = P(p, d, 0.25); sg > 0 ? b.quad(...A, ...B, ...C, ...D) : b.quad(...B, ...A, ...D, ...C); } b.mat(T.plaster, 0xb0a89c, 0.5, 0.5); b.quad(...P(p, -15.1, -1.9), ...P(p, 15.1, -1.9), ...P(c, 15.1, -1.9), ...P(c, -15.1, -1.9)); if (++k % 4 === 2) for (const d of [-9, 0, 9]) { const q = P(c, d, -1.8); b.mat(T.plaster, 0xd4ccc0, 0.7, 0.6); b.lathe(q[0], q[2], [[1.1, -4], [1.1, q[1]]], 10); } } p = c; } }
}
