// The one and only definition of Prague's streets, river and terrain.
// Road surfaces, minimap, traffic lanes, reset points, collisions and building
// placement are all derived from this file, so they can never disagree.
// No Three.js and no page access here: it also runs in Node for the tests.
//
// Units are metres. x = east, z = south (north is -z), y = up. The river is at y = 0.

import { city, ground, riverDistance } from './mapdata.js';
export { city };
export const WORLD_HALF = city ? 2112 : 1320;

// The original compact world is kept separate for the fast circuit.

// ---------------------------------------------------------------- river
// Centreline from south to north, then bending east. [x, z, half width]
export const RIVER = [
  [-62, 1700, 74], [-66, 1400, 74], [-70, 1130, 72], [-86, 900, 72], [-110, 640, 72], [-158, 450, 78],
  [-185, 290, 86], [-180, 130, 78], [-165, -30, 72], [-130, -180, 70], [-55, -300, 70],
  [70, -390, 70], [250, -430, 70], [500, -437, 70], [800, -450, 70], [1130, -505, 70],
  [1400, -545, 70], [1750, -590, 70],
];

// ---------------------------------------------------------------- ring road
export const RING_HALF = 1130, RING_R = 700;
const S = RING_HALF - RING_R, ARC = RING_R * Math.PI / 2;
export const RING_LEN = 8 * S + 4 * ARC;
// Clockwise seen from above, starting at the west end of the northern straight.
export function ringPoint(t, o = {}) {
  t = ((t % RING_LEN) + RING_LEN) % RING_LEN;
  const L = 2 * S;
  let side = 0;
  while (t >= L + ARC) { t -= L + ARC; side++; }
  let x, z, dx, dz, arc = 0;
  if (t < L) { x = -S + t; z = -RING_HALF; dx = 1; dz = 0; } else {
    const a = (t - L) / RING_R;
    x = S + Math.sin(a) * RING_R; z = -S - Math.cos(a) * RING_R; dx = Math.cos(a); dz = Math.sin(a);
    arc = Math.min(1, Math.min(t - L, L + ARC - t) / 110);
  }
  // banking also ramps on the straights so that the transition is gentle
  if (t < L) arc = 0;
  for (let i = 0; i < side; i++) { let q = x; x = -z; z = q; q = dx; dx = -dz; dz = q; }
  o.x = x; o.z = z; o.dx = dx; o.dz = dz; o.bank = 0.085 * arc * arc * (3 - 2 * arc);
  return o;
}
function ringParam(x, z) {
  let best = 1e9, bt = 0; const o = {};
  for (let t = 0; t < RING_LEN; t += 2) {
    ringPoint(t, o); const d = (o.x - x) ** 2 + (o.z - z) ** 2;
    if (d < best) { best = d; bt = t; }
  }
  return bt;
}

// ---------------------------------------------------------------- nodes  id: [x, z, y]
const N = {
  // east embankment
  E0: [14, 905, 6], E1: [-22, 640, 6], E2: [-80, 292, 6], E3: [-76, -30, 6], E4: [-24, -192, 6], E45: [74, -304, 6],
  E5: [255, -343, 6], E6: [500, -349, 6], E7: [800, -362, 7],
  // Old Town
  OW: [190, -72, 7], ON: [226, -130, 7], OE: [276, -92, 7],
  K1: [52, -60, 7], K2: [72, -168, 6.5], H1: [74, 72, 7], ML: [252, 40, 7], R1: [497, -215, 7],
  P: [490, -78, 8], M: [335, 112, 8],
  // New Town
  NR: [110, 212, 7], W1: [468, 278, 14], MU: [598, 442, 21], KN: [135, 470, 8], KS: [122, 652, 8],
  JN: [640, 130, 14], HB: [615, -76, 9], HY: [745, -88, 11], MG: [798, 120, 18], V1: [768, 332, 24],
  IP: [470, 592, 16], SN: [545, 810, 14], SA: [122, 905, 8],
  ZZ: [950, 290, 30], ZK: [930, -40, 16],
  // west bank
  CW: [-246, -34, 6], MW: [-184, -290, 6], LW: [-294, 300, 6], JB: [-196, 650, 6], S0: [-184, 905, 6],
  MN: [-388, -92, 11], UJ: [-362, 262, 8], VP: [-800, -190, 64], HR: [-862, -352, 62], LT: [-392, -502, 51],
  L2: [420, -700, 46], NB: [790, -540, 7], PL: [-830, 455, 24], SM: [-540, 425, 10], SX: [-400, 645, 7],
};
// ring junctions sit exactly on the ring
const RN = { JNE: [1064, -726, 11], JE: [1130, -40, 14], JSE: [780, 1036, 13], JS: [130, 1130, 9], JSW: [-262, 1130, 9], JW: [-1106, 611, 19], JNW: [-1003, -831, 18] };
const RING_EXTRA_Y = [[0, -1130, 9], [1130, -505, 10.5], [-1130, 0, 23], [-70, 1130, 9.5]];

export const nodes = [];
export const nodeByName = {};
if (!city) for (const [id, p] of Object.entries(N)) { nodeByName[id] = nodes.length; nodes.push({ id, x: p[0], z: p[1], y: p[2], ends: [] }); }
if (!city) for (const [id, p] of Object.entries(RN)) {
  const t = ringParam(p[0], p[1]), o = ringPoint(t);
  nodeByName[id] = nodes.length; nodes.push({ id, x: o.x, z: o.z, y: p[2], t, ring: true, ends: [] });
}

// ---------------------------------------------------------------- roads
// w: roadway width, p: pavement width each side, k: surface, L/R: what stands along the
// left/right side (looking along the path). One letter per stretch between nodes, or one for all.
//   b city houses   s simpler suburb houses   q quay wall + railing   t trees and hedge
//   w stone wall    g guard rail              B bridge parapet        c open forecourt (bollards)
// tr: tram tracks, tree: street trees, lamps: spacing of lamps
export const ROADS = city ? [] : [
  { n: 'Smetanovo nábřeží', w: 14, p: 4, k: 'asphalt', L: 'qqqqqqqq', R: 'bbbbbbbb', tr: 1, main: 1,
    path: ['E0', [2, 780], 'E1', [-34, 540], [-66, 420], 'E2', [-92, 190], [-90, 70], 'E3', [-58, -118], 'E4', [8, -246], 'E45', [160, -334], 'E5', [380, -349], 'E6', [650, -352], 'E7'] },
  { n: 'Karlova', w: 7, p: 1.6, k: 'cobble', L: 'b', R: 'b', path: ['E3', [-30, -42], 'K1', [108, -58], [150, -78], 'OW'] },
  { n: 'Kaprova', w: 8, p: 2, k: 'cobble', L: 'b', R: 'b', path: ['E4', [24, -182], 'K2', [150, -152], 'ON'] },
  { n: 'Husova', w: 7, p: 1.6, k: 'cobble', L: 'b', R: 'b', path: ['NR', [86, 140], 'H1', [60, 0], 'K1', [62, -115], 'K2', [80, -235], 'E45'] },
  { n: 'Pařížská', w: 13, p: 5, k: 'cobble', L: 'b', R: 'b', tree: 1, main: 1, path: ['ON', [236, -230], 'E5'] },
  { n: 'Dlouhá', w: 7.5, p: 1.8, k: 'cobble', L: 'b', R: 'b', path: ['OE', [330, -158], [405, -205], 'R1'] },
  { n: 'Celetná', w: 7.5, p: 2, k: 'cobble', L: 'b', R: 'b', path: ['OE', [345, -80], [420, -84], 'P'] },
  { n: 'Revoluční', w: 13, p: 3.5, k: 'asphalt', L: 'b', R: 'b', tr: 1, main: 1, path: ['P', 'R1', 'E6'] },
  { n: 'Na Příkopě', w: 12, p: 4.5, k: 'cobble', L: 'b', R: 'b', main: 1, path: ['P', [446, 6], 'M'] },
  { n: 'Melantrichova', w: 7, p: 1.6, k: 'cobble', L: 'b', R: 'b', path: ['OW', [212, -12], 'ML', [300, 78], 'M'] },
  { n: 'Rytířská', w: 7, p: 1.8, k: 'cobble', L: 'b', R: 'b', path: ['H1', [160, 46], 'ML'] },
  { n: 'Staroměstské náměstí', w: 8, p: 0, k: 'cobble', flush: 1, L: 'c', R: 'c', path: ['OW', 'ON'] },
  { n: 'Staroměstské náměstí', w: 8, p: 0, k: 'cobble', flush: 1, L: 'c', R: 'c', path: ['ON', 'OE'] },
  { n: 'Staroměstské náměstí', w: 8, p: 0, k: 'cobble', flush: 1, L: 'c', R: 'c', path: ['OE', 'OW'] },
  { n: 'Národní', w: 13, p: 4, k: 'asphalt', L: 'b', R: 'b', tr: 1, main: 1, path: ['M', [222, 164], 'NR', [10, 256], 'E2'] },
  { n: 'Václavské náměstí', w: 20, p: 13, k: 'asphalt', L: 'b', R: 'b', tree: 2, main: 1, wide: 1, path: ['M', 'W1', 'MU'] },
  { n: 'Vodičkova', w: 12, p: 3, k: 'asphalt', L: 'b', R: 'b', tr: 1, main: 1, path: ['W1', [395, 345], [290, 408], 'KN'] },
  { n: 'Jindřišská', w: 12, p: 3, k: 'asphalt', L: 'b', R: 'b', main: 1, path: ['W1', [555, 200], 'JN', 'MG'] },
  { n: 'Senovážná', w: 10, p: 2.5, k: 'cobble', L: 'b', R: 'b', path: ['JN', [628, 30], 'HB'] },
  { n: 'Hybernská', w: 12, p: 3, k: 'asphalt', L: 'b', R: 'b', main: 1, path: ['P', 'HB', 'HY', [840, -72], 'ZK', 'JE'] },
  { n: 'Magistrála', w: 15, p: 3, k: 'asphalt', L: 'b', R: 'b', main: 1, path: ['IP', [540, 520], 'MU', [680, 388], 'V1', [800, 228], 'MG', [776, 10], 'HY', [755, -230], 'E7'] },
  { n: 'Spálená', w: 13, p: 4, k: 'asphalt', L: 'b', R: 'b', main: 1, path: ['NR', [118, 340], 'KN'] },
  { n: 'Karlovo náměstí', w: 16, p: 5, k: 'asphalt', L: 'b', R: 'b', tree: 1, tr: 1, main: 1, path: ['KN', 'KS'] },
  { n: 'Resslova', w: 14, p: 3.5, k: 'asphalt', L: 'b', R: 'b', main: 1, path: ['E1', [40, 646], 'KS', [240, 664], [370, 632], 'IP'] },
  { n: 'Sokolská', w: 14, p: 3, k: 'asphalt', L: 's', R: 's', main: 1, path: ['IP', [505, 700], 'SN', [650, 928], 'JSE'] },
  { n: 'Na Slupi', w: 12, p: 3, k: 'asphalt', L: 's', R: 's', path: ['KS', [116, 780], 'SA'] },
  { n: 'Nuselská', w: 12, p: 3, k: 'asphalt', L: 's', R: 's', main: 1, path: ['SN', [400, 862], [250, 905], 'SA', 'E0'] },
  { n: 'Podolské nábřeží', w: 14, p: 3, k: 'asphalt', L: 's', R: 'q', main: 1, path: ['E0', [44, 1015], [96, 1068], 'JS'], L2: 't' },
  { n: 'Vinohradská', w: 12, p: 3, k: 'asphalt', L: 's', R: 's', main: 1, path: ['V1', [860, 338], 'ZZ', [972, 180], [950, 70], 'ZK'] },

  { n: 'Malostranské nábřeží', w: 13, p: 3.5, k: 'asphalt', L: 'bbbbbb', R: 'qqqqqq', tr: 1, main: 1,
    path: ['S0', [-187, 780], 'JB', [-224, 540], [-262, 425], 'LW'] },
  { n: 'Na Kampě', w: 8, p: 2, k: 'cobble', L: 'b', R: 'q', tree: 0, path: ['LW', [-279, 180], [-266, 70], 'CW', [-230, -122], [-207, -205], 'MW'] },
  { n: 'Mostecká', w: 8, p: 2, k: 'cobble', L: 'b', R: 'b', path: ['CW', [-315, -52], 'MN'] },
  { n: 'Letenská', w: 8, p: 2, k: 'cobble', L: 'b', R: 'b', tr: 0, path: ['MW', [-248, -252], [-318, -182], 'MN'] },
  { n: 'Karmelitská', w: 11, p: 2.5, k: 'cobble', L: 'b', R: 'b', tr: 1, main: 1, path: ['MN', [-404, 30], [-388, 160], 'UJ', 'LW'] },
  { n: 'Nerudova', w: 8, p: 2, k: 'cobble', L: 't', R: 't', climb: 1, main: 1,
    path: ['MN', [-470, -64, 16.5], [-560, -46, 24.5], [-650, -36, 32.5], [-698, -44, 37], [-712, -68, 40], [-690, -90, 43], [-630, -98, 47], [-582, -106, 50.5], [-562, -127, 53], [-580, -149, 55.5], [-650, -160, 59], [-725, -176, 62.5], 'VP'] },
  { n: 'Hradčany', w: 10, p: 2, k: 'cobble', L: 't', R: 't', main: 1, path: ['VP', [-852, -262, 64], 'HR', [-812, -446, 60], [-650, -478, 57], [-500, -484, 53.5], 'LT'] },
  { n: 'Chotkova', w: 9, p: 2, k: 'asphalt', L: 't', R: 't', climb: 1, main: 1,
    path: ['LT', [-310, -512, 46.5], [-240, -500, 41.5], [-214, -474, 38], [-238, -447, 34.5], [-300, -436, 30], [-352, -424, 26], [-372, -396, 23], [-350, -368, 20], [-275, -336, 12.5], 'MW'] },
  { n: 'Letná', w: 12, p: 2, k: 'asphalt', L: 't', R: 't', main: 1, path: ['LT', [-300, -590, 52], [-60, -648, 52], [200, -696, 50], 'L2', [590, -660, 30], [700, -606, 16], 'NB'] },
  { n: 'Nábřeží Edvarda Beneše', w: 13, p: 3.5, k: 'asphalt', L: 't', R: 'q', main: 1,
    path: ['MW', [-111, -362], [-46, -422], [36, -468], [140, -499], [250, -513], [500, -521], 'NB', [930, -596, 8], 'JNE'] },
  { n: 'Horoměřická', w: 11, p: 2, k: 'asphalt', L: 't', R: 't', main: 1, path: ['HR', [-900, -480, 55], [-935, -650, 38], 'JNW'] },
  { n: 'Strahovská', w: 10, p: 2, k: 'asphalt', L: 't', R: 't', main: 1, path: ['VP', [-832, -118, 63], [-900, -20, 60], [-930, 120, 54], [-905, 290, 42], 'PL'] },
  { n: 'Plzeňská', w: 12, p: 3, k: 'asphalt', L: 's', R: 's', main: 1, path: ['JW', [-960, 536, 21], 'PL', [-700, 436, 15.5], 'SM', [-438, 362, 9], 'UJ'] },
  { n: 'Štefánikova', w: 12, p: 3, k: 'asphalt', L: 'b', R: 'b', tr: 1, main: 1, path: ['SM', [-470, 525], 'SX', [-300, 655], 'JB'] },
  { n: 'Radlická', w: 12, p: 3, k: 'asphalt', L: 's', R: 's', main: 1, path: ['SX', [-408, 770], [-320, 880], 'S0', [-212, 1020], 'JSW'], R2: 't' },

  { n: 'Karlův most', w: 8, p: 1, k: 'bridge', L: 'B', R: 'B', bridge: 'charles', path: ['CW', [-161, -32, 9.4], 'E3'] },
  { n: 'Mánesův most', w: 12, p: 2.5, k: 'asphalt', L: 'B', R: 'B', bridge: 'manes', main: 1, tr: 1, path: ['MW', [-104, -241, 8.6], 'E4'] },
  { n: 'most Legií', w: 13, p: 3, k: 'asphalt', L: 'B', R: 'B', bridge: 'legii', main: 1, tr: 1, path: ['LW', [-187, 296, 8.6], 'E2'] },
  { n: 'Jiráskův most', w: 13, p: 3, k: 'asphalt', L: 'B', R: 'B', bridge: 'jirasek', main: 1, tr: 1, path: ['JB', [-109, 645, 8.6], 'E1'] },
];

// Open squares (convex, clockwise from above). They are part of the drivable area.
function rect(x, z, hx, hz, rot) {
  const c = Math.cos(rot), s = Math.sin(rot);
  return [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([a, b]) => [x + a * c - b * s, z + a * s + b * c]);
}
export const PLAZAS = city ? city.plazas.map(([poly,...holes]) => ({ poly, holes, k: 'cobble' })) : [
  { n: 'Staroměstské náměstí', poly: rect(234, -96, 58, 43, -0.12), y: 7, k: 'cobble', side: 'b' },
  { n: 'Hradčanské náměstí', poly: rect(-800, -192, 40, 28, 0.05), y: 64, k: 'cobble', side: 'w' },
];

// ---------------------------------------------------------------- build edges
export const edges = [];
function catmull(p0, p1, p2, p3, t, i) {
  // centripetal-ish Catmull-Rom (Barry-Goldman)
  const d = (a, b) => Math.max(1e-3, Math.pow((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2, 0.25));
  const t0 = 0, t1 = t0 + d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
  const u = t1 + (t2 - t1) * t;
  const L = (a, b, ta, tb) => a * (tb - u) / (tb - ta) + b * (u - ta) / (tb - ta);
  const a1 = L(p0[i], p1[i], t0, t1), a2 = L(p1[i], p2[i], t1, t2), a3 = L(p2[i], p3[i], t2, t3);
  const b1 = L(a1, a2, t0, t2), b2 = L(a2, a3, t1, t3);
  return L(b1, b2, t1, t2);
}
function resample(pts, step) {
  // pts: dense [x,z,y] list -> evenly spaced samples
  let len = 0; const cum = [0];
  for (let i = 1; i < pts.length; i++) { len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); cum.push(len); }
  const n = Math.max(2, Math.round(len / step)), out = [];
  let j = 0;
  for (let i = 0; i <= n; i++) {
    const s = len * i / n;
    while (j < pts.length - 2 && cum[j + 1] < s) j++;
    const f = (s - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j]);
    out.push([0, 1, 2, 3].map(k => (pts[j][k] ?? 0) + ((pts[j + 1][k] ?? 0) - (pts[j][k] ?? 0)) * f));
  }
  return { pts: out, len };
}
function addEdge(r, a, b, dense, step, L, R) {
  const { pts, len } = resample(dense, step);
  const n = pts.length, e = {
    id: edges.length, name: r.n, a, b, w: r.w, p: r.p, H: r.w / 2 + r.p, k: r.k, L, R, len, n, road: r,
    x: new Float32Array(n), z: new Float32Array(n), y: new Float32Array(n), bank: new Float32Array(n),
    tx: new Float32Array(n), tz: new Float32Array(n), step: len / (n - 1),
    main: !!r.main, ring: !!r.ring, bridge: r.bridge || null, flush: !!r.flush,
  };
  for (let i = 0; i < n; i++) { e.x[i] = pts[i][0]; e.z[i] = pts[i][1]; e.y[i] = pts[i][2]; e.bank[i] = pts[i][3] || 0; }
  for (let i = 0; i < n; i++) {
    const i0 = Math.max(0, i - 1), i1 = Math.min(n - 1, i + 1);
    let tx = e.x[i1] - e.x[i0], tz = e.z[i1] - e.z[i0]; const l = Math.hypot(tx, tz) || 1;
    e.tx[i] = tx / l; e.tz[i] = tz / l;
  }
  edges.push(e);
  nodes[a].ends.push({ e: e.id, end: 0 }); nodes[b].ends.push({ e: e.id, end: 1 });
  return e;
}
// smooth height interpolation through known [s, y] points (cubic Hermite, flat at both ends)
function hermiteY(known, s) {
  let i = 0; while (i < known.length - 2 && known[i + 1][0] < s) i++;
  const [s0, y0] = known[i], [s1, y1] = known[i + 1], h = s1 - s0;
  const sl = j => {
    if (j <= 0 || j >= known.length - 1) return 0;
    const a = (known[j][1] - known[j - 1][1]) / (known[j][0] - known[j - 1][0]), b = (known[j + 1][1] - known[j][1]) / (known[j + 1][0] - known[j][0]);
    return a * b <= 0 ? 0 : 2 * a * b / (a + b);
  };
  const t = Math.min(1, Math.max(0, (s - s0) / h)), t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * sl(i) + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * sl(i + 1);
}

for (const r of ROADS) {
  const P = r.path.map(q => typeof q === 'string' ? { p: [N[q] ? N[q][0] : nodes[nodeByName[q]].x, N[q] ? N[q][1] : nodes[nodeByName[q]].z], y: nodes[nodeByName[q]].y, node: nodeByName[q] } : { p: [q[0], q[1]], y: q[2] });
  const ctl = P.map(q => q.p), nP = ctl.length;
  const ext = (a, b) => [2 * a[0] - b[0], 2 * a[1] - b[1]];
  const all = [ext(ctl[0], ctl[1]), ...ctl, ext(ctl[nP - 1], ctl[nP - 2])];
  const dense = [], at = [];
  for (let i = 0; i < nP - 1; i++) {
    at.push(dense.length);
    for (let j = 0; j < 40; j++) dense.push([catmull(all[i], all[i + 1], all[i + 2], all[i + 3], j / 40, 0), catmull(all[i], all[i + 1], all[i + 2], all[i + 3], j / 40, 1), 0]);
  }
  at.push(dense.length); dense.push([ctl[nP - 1][0], ctl[nP - 1][1], 0]);
  const cum = [0]; for (let i = 1; i < dense.length; i++) cum.push(cum[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
  const known = []; P.forEach((q, i) => { if (q.y !== undefined) known.push([cum[at[i]], q.y]); });
  dense.forEach((d, i) => { d[2] = hermiteY(known, cum[i]); });
  let last = 0, stretch = 0;
  for (let i = 1; i < nP; i++) if (P[i].node !== undefined) {
    const code = (v) => v.length > 1 ? v[Math.min(stretch, v.length - 1)] : v;
    addEdge(r, P[last].node, P[i].node, dense.slice(at[last], at[i] + 1), r.climb ? 3 : 4, code(r.L), code(r.R));
    last = i; stretch++;
  }
}
// ring road
if (!city) {
  const r = { n: 'Městský okruh', w: 26, p: 1.6, k: 'ring', L: 'g', R: 'g', ring: 1, main: 1 };
  const ys = nodes.filter(n => n.ring).map(n => [n.t, n.y]);
  for (const [x, z, y] of RING_EXTRA_Y) ys.push([ringParam(x, z), y]);
  ys.sort((a, b) => a[0] - b[0]);
  const known = [...ys.slice(-3).map(k => [k[0] - RING_LEN, k[1]]), ...ys, ...ys.slice(0, 3).map(k => [k[0] + RING_LEN, k[1]])];
  const rn = nodes.map((n, i) => [n, i]).filter(q => q[0].ring).sort((a, b) => a[0].t - b[0].t);
  rn.forEach(([n, i], j) => {
    const [m, k] = rn[(j + 1) % rn.length];
    const t0 = n.t, t1 = m.t <= t0 ? m.t + RING_LEN : m.t, d = [], cnt = Math.ceil((t1 - t0) / 4);
    for (let q = 0; q <= cnt; q++) { const t = t0 + (t1 - t0) * q / cnt, o = ringPoint(t); d.push([o.x, o.z, hermiteY(known, ((t % RING_LEN) + RING_LEN) % RING_LEN), o.bank]); }
    addEdge(r, i, k, d, 9, 'g', 'g').ringT0 = t0;
  });
}

// Real streets. Keep each shared OSM reference as one junction, independent
// of geometric crossings. See tools/streets.py for width and access flags.
if (city) {
  function node(id, point) {
    if (nodeByName[id] === undefined) {
      const [x, z] = point;
      nodeByName[id] = nodes.length;
      nodes.push({ id, x, z, y: ground(x, z), ends: [] });
    }
    return nodeByName[id];
  }
  const spans = { 'Karlův most': 'charles', 'Mánesův most': 'manes', 'most Legií': 'legii', 'Jiráskův most': 'jirasek' };
  for (const [osm, n, highway, w, p, flags, from, to, points] of city.roads) {
    const a = node(from, points[0]), b = node(to, points[points.length - 1]);
    const bridge = flags & 4 || n === 'Karlův most' ? spans[n] || n || 'bridge' : null;
    const k = bridge === 'charles' ? 'bridge' : flags & 2 ? 'cobble' : 'asphalt';
    const road = { osm, n, highway, w, p, k, bridge, main: !!(flags & 16), flush: p === 0,
      oneway: !!(flags & 1), pedestrian: !!(flags & 8), passage: !!(flags & 32),
      mappedWidth: !!(flags & 64), restricted: !!(flags & 128) };
    ROADS.push(road);
    const side = bridge ? 'B' : 'b';
    const e = addEdge(road, a, b, points, 3, side, side);
    for (let i = 0; i < e.n; i++) e.y[i] = ground(e.x[i], e.z[i]);
  }
}

/** Rightward distance from the centreline. A narrow, single lane is shared. */
export function laneOffset(e) {
  if (e.ring) return 6.7;
  if (!city) return e.road.wide ? 6.4 : e.w / 4;
  if (e.road.pedestrian || e.w < 4.8) return 0;
  return e.road.oneway ? Math.max(0, e.w / 2 - 1.65) : Math.min(3.2, e.w / 4);
}

/** Select a reset lane, preferring the current direction at a junction. */
export function closest(x, z, h, out) {
  const fx = Math.sin(h), fz = -Math.cos(h);
  let best = Infinity;
  for (const e of edges) {
    const pad = Math.min(e.len / 2, 6);
    for (let i = 0; i < e.n - 1; i++) {
      const dx = x - e.x[i], dz = z - e.z[i], vx = e.x[i + 1] - e.x[i], vz = e.z[i + 1] - e.z[i];
      const t = Math.max(0, Math.min(1, (dx * vx + dz * vz) / (vx * vx + vz * vz || 1)));
      const d2 = (dx - vx * t) ** 2 + (dz - vz * t) ** 2;
      if (d2 >= best) continue;
      const dot = e.tx[i] * fx + e.tz[i] * fz, dir = dot < 0 && !e.road.oneway ? -1 : 1;
      const score = d2 + 20 * (1 - dot * dir) + (e.len < 8 ? 25 : 0);
      if (score >= best) continue;
      best = score;
      const s = Math.min(e.len - pad, Math.max(pad, (i + t) * e.step));
      edgeAt(e, s, out);
      const off = laneOffset(e) * dir;
      out.x -= out.tz * off; out.z += out.tx * off;
      out.edge = e.id; out.dir = dir; out.s = s; out.h = Math.atan2(out.tx * dir, -out.tz * dir);
    }
  }
  return out;
}

// ---------------------------------------------------------------- fast nearest-road queries
export const segs = { n: 0 };
{
  let n = 0; for (const e of edges) n += e.n - 1;
  segs.n = n; segs.e = new Uint16Array(n); segs.i = new Uint16Array(n);
  let k = 0; for (const e of edges) for (let i = 0; i < e.n - 1; i++) { segs.e[k] = e.id; segs.i[k++] = i; }
}
const plazaBins = new Map(), emptyPlazas = [];
for (const p of PLAZAS) {
  const xs = p.poly.map(v => v[0]), zs = p.poly.map(v => v[1]);
  for (let i = Math.floor((Math.min(...xs) - 8) / 40); i <= Math.floor((Math.max(...xs) + 8) / 40); i++) {
    for (let j = Math.floor((Math.min(...zs) - 8) / 40); j <= Math.floor((Math.max(...zs) + 8) / 40); j++) {
      const key = i * 256 + j;
      if (!plazaBins.has(key)) plazaBins.set(key, []);
      plazaBins.get(key).push(p);
    }
  }
  const c = p.poly.reduce((a, q) => [a[0] + q[0] / p.poly.length, a[1] + q[1] / p.poly.length], [0, 0]);
  p.x = c[0]; p.z = c[1]; p.r = Math.max(...p.poly.map(q => Math.hypot(q[0] - c[0], q[1] - c[1])));
}
function makeIndex(cell, margin) {
  const n = Math.ceil(2 * (WORLD_HALF + 60) / cell), lists = Array.from({ length: n * n }, () => []), o = -(WORLD_HALF + 60);
  for (let k = 0; k < segs.n; k++) {
    const e = edges[segs.e[k]], i = segs.i[k], m = e.H + margin;
    const x0 = Math.min(e.x[i], e.x[i + 1]) - m, x1 = Math.max(e.x[i], e.x[i + 1]) + m, z0 = Math.min(e.z[i], e.z[i + 1]) - m, z1 = Math.max(e.z[i], e.z[i + 1]) + m;
    for (let a = Math.max(0, Math.floor((x0 - o) / cell)); a <= Math.min(n - 1, Math.floor((x1 - o) / cell)); a++)
      for (let b = Math.max(0, Math.floor((z0 - o) / cell)); b <= Math.min(n - 1, Math.floor((z1 - o) / cell)); b++) lists[b * n + a].push(k);
  }
  // A full OSM extract may have more than 65,535 sampled segments.
  const IDs = segs.n > 65535 ? Uint32Array : Uint16Array;
  const empty = new IDs(0);
  return { cell, n, o, lists: lists.map(l => l.length ? IDs.from(l) : empty) };
}
const fine = city ? makeIndex(20, 7) : makeIndex(24, 16), coarse = city ? null : makeIndex(48, 40);

const nE = edges.length, bd = new Float64Array(nE), bt = new Float64Array(nE), bk = new Int32Array(nE), stamp = new Int32Array(nE), act = new Int32Array(nE);
let stampId = 0;
function gather(index, x, z) {
  const a = Math.floor((x - index.o) / index.cell), b = Math.floor((z - index.o) / index.cell);
  if (a < 0 || b < 0 || a >= index.n || b >= index.n) return 0;
  const l = index.lists[b * index.n + a]; stampId++;
  let m = 0;
  for (let q = 0; q < l.length; q++) {
    const k = l[q], ei = segs.e[k], e = edges[ei], i = segs.i[k];
    const ax = e.x[i], az = e.z[i], ux = e.x[i + 1] - ax, uz = e.z[i + 1] - az;
    let t = ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1); t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = x - ax - ux * t, pz = z - az - uz * t, d = px * px + pz * pz;
    if (stamp[ei] !== stampId) { stamp[ei] = stampId; act[m++] = ei; bd[ei] = d; bt[ei] = t; bk[ei] = i; } else if (d < bd[ei]) { bd[ei] = d; bt[ei] = t; bk[ei] = i; }
  }
  return m;
}
// Even/odd crossing works for concave and either winding of OSM polygons.
// Optionally return the nearest boundary and its outward normal.
function inside(poly, x, z, out) {
  let hit = false, best = Infinity, nx = 0, nz = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j], b = poly[i], dx = b[0] - a[0], dz = b[1] - a[1];
    if ((a[1] > z) !== (b[1] > z) && x < a[0] + (z - a[1]) * dx / dz) hit = !hit;
    if (!out) continue;
    const s = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    const px = x - a[0] - dx * s, pz = z - a[1] - dz * s, d = px * px + pz * pz;
    if (d < best) { best = d; nx = px; nz = pz; }
  }
  if (out) {
    out.sd = Math.sqrt(best) * (hit ? -1 : 1);
    out.nx = nx / (out.sd || 1); out.nz = nz / (out.sd || 1);
  }
  return hit;
}
const inner = {};
function plazaSd(p, x, z, o) {
  inside(p.poly, x, z, o);
  if (!p.holes) return;
  for (const ring of p.holes) {
    inside(ring,x,z,inner);
    if (-inner.sd > o.sd) {
      o.sd = -inner.sd; o.nx = -inner.nx; o.nz = -inner.nz;
    }
  }
}
const ps = { sd: 0, nx: 0, nz: 0 };

/**
 * Everything about a point on the map. Fills and returns `o`:
 *  sd     signed distance to the edge of the drivable area (negative = inside)
 *  nx,nz  direction pointing out of the drivable area
 *  y      height of the driving surface (without kerb)
 *  rsd    signed distance to the edge of the roadway (positive = on the pavement)
 *  edge, i, t, d   nearest road, segment, position on it, lateral offset (+ = right of a→b)
 */
export function query(x, z, o, index = fine) {
  const m = gather(index, x, z);
  let sd = 1e3, rsd = 1e3, r2 = 1e3, wy = 0, ws = 0, ny = 0; o.edge = -1; o.plaza = null; o.nx = 0; o.nz = 0; o.sd = 1e3; o.rsd = 1e3; o.y = 0; o.sd2 = 1e3;
  for (let q = 0; q < m; q++) {
    const ei = act[q], e = edges[ei], i = bk[ei], t = bt[ei];
    const ax = e.x[i], az = e.z[i], ux = e.x[i + 1] - ax, uz = e.z[i + 1] - az;
    const px = x - ax - ux * t, pz = z - az - uz * t, dist = Math.sqrt(bd[ei]);
    const side = (px * -uz + pz * ux) >= 0 ? 1 : -1, d = dist * side;
    let y = e.y[i] + (e.y[i + 1] - e.y[i]) * t;
    if (e.ring) { const lim = d < -14.6 ? -14.6 : d > 14.6 ? 14.6 : d; y -= lim * (e.bank[i] + (e.bank[i + 1] - e.bank[i]) * t); }
    const s = dist - e.H, rs = dist - e.w / 2;
    if (rs < rsd) { r2 = rsd; rsd = rs; } else if (rs < r2) r2 = rs;
    let w = (e.H + 1.5 - dist) / 4; w = w < 0 ? 0 : w > 1 ? 1 : w; w *= w; if (e.ring) w *= 6;
    wy += w * y; ws += w;
    if (s < sd) {
      o.sd2 = sd; sd = s; ny = y; o.edge = ei; o.i = i; o.t = t; o.d = d;
      if (dist > 1e-5) { o.nx = px / dist; o.nz = pz / dist; }
    } else if (s < o.sd2) o.sd2 = s;
  }
  const plazas = city ? plazaBins.get(Math.floor(x / 40) * 256 + Math.floor(z / 40)) || emptyPlazas : PLAZAS;
  for (let q = 0; q < plazas.length; q++) {
    const p = plazas[q]; if (Math.abs(x - p.x) > p.r + 40 || Math.abs(z - p.z) > p.r + 40) continue;
    plazaSd(p, x, z, ps);
    let w = (1.5 - ps.sd) / 4; w = w < 0 ? 0 : w > 1 ? 1 : w; w *= w; if (!city) { wy += w * p.y; ws += w; }
    if (ps.sd < rsd) rsd = ps.sd;
    if (ps.sd < sd) { sd = ps.sd; ny = p.y; o.nx = ps.nx; o.nz = ps.nz; o.plaza = p; }
  }
  o.sd = sd; o.rsd = rsd < 1e3 ? rsd : 1e3; o.rsd2 = r2; o.y = city ? ground(x, z) : ws > 1e-4 ? wy / ws : ny;
  return o;
}
const tq = {};
/** Height of the drivable surface at a point (no kerb). */
export function surf(x, z) { return city ? ground(x, z) : query(x, z, tq).y; }

// ---------------------------------------------------------------- terrain
const sm = (a, b, x) => { let t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
export const smooth = sm;
function hash(ix, iz) { let h = (ix * 374761393 + iz * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export function noise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** Distance to the river centreline minus its half width (negative = in the river). */
export function riverSd(x, z) {
  if (city) return riverDistance(x, z);
  let best = 1e9;
  for (let i = 0; i < RIVER.length - 1; i++) {
    const a = RIVER[i], b = RIVER[i + 1], ux = b[0] - a[0], uz = b[1] - a[1];
    let t = ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz); t = t < 0 ? 0 : t > 1 ? 1 : t;
    const d = Math.hypot(x - a[0] - ux * t, z - a[1] - uz * t) - (a[2] + (b[2] - a[2]) * t);
    if (d < best) best = d;
  }
  return best;
}
export const ISLAND = { x: -196, z: 318, hx: 21, hz: 92, rot: 0.10, y: 2.4 }; // Střelecký ostrov
function islandSd(x, z) {
  const c = Math.cos(ISLAND.rot), s = Math.sin(ISLAND.rot), dx = x - ISLAND.x, dz = z - ISLAND.z;
  const a = dx * c + dz * s, b = -dx * s + dz * c, k = Math.max(0, Math.abs(b) - (ISLAND.hz - ISLAND.hx));
  return Math.hypot(a, k) - ISLAND.hx;
}
function hills(x, z) {
  let h = 5;
  // castle ridge: a long spur that ends above Klárov
  { const u = (x + 660) / 285, v = (z + 318) / (z > -318 ? 118 : 175); const q = u * u * u * u + v * v; h = Math.max(h, 5 + 56 * (1 - sm(0.42, 1.75, Math.sqrt(q)))); }
  // western plateau behind the castle and Strahov
  h = Math.max(h, 5 + 52 * sm(-760, -900, x) * sm(-1290, -860, x) * sm(520, 200, z) * sm(-900, -520, z));
  // Petřín
  { const u = (x + 735) / 235, v = (z - 128) / 235, q = Math.sqrt(u * u + v * v); h = Math.max(h, 5 + 70 * (1 - sm(0.12, 1.12, q))); }
  // Letná and the northern hill over the tunnel
  { const e = sm(700, 420, x) * sm(-1000, -700, x); h = Math.max(h, 5 + 46 * sm(-500, -610, z) * e); h += 14 * sm(-900, -1080, z) * sm(560, 380, x) * sm(-600, -430, x); }
  // Žižkov / Vinohrady in the east
  { const u = (x - 905) / 260, v = (z - 215) / 260, q = Math.sqrt(u * u + v * v); h = Math.max(h, 5 + 27 * (1 - sm(0.1, 1.15, q))); }
  { const u = (x - 640) / 330, v = (z - 500) / 330, q = Math.sqrt(u * u + v * v); h = Math.max(h, 5 + 15 * (1 - sm(0.15, 1.1, q))); }
  return h;
}
function tunnelMask(x, z) { return Math.abs(z + 1130) < 60 && Math.abs(x) < 455.9; }
// height of the ring road along its northern stretch, by x
const ringYs = []; for (const e of edges) if (e.ring) for (let i = 0; i < e.n; i++) if (e.z[i] < -560) ringYs.push([e.x[i], e.y[i]]); ringYs.sort((a, b) => a[0] - b[0]);
function ringY(x) { let a = 0, b = ringYs.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (ringYs[m][0] < x) a = m; else b = m; } const [x0, y0] = ringYs[a], [x1, y1] = ringYs[b], t = Math.min(1, Math.max(0, (x - x0) / Math.max(0.01, x1 - x0))); return y0 + (y1 - y0) * t; }
/** The ring road's cutting through the northern hills: slopes rise gently away from the road and the tunnel mouths. */
function cutting(x, z) {
  const ax = Math.abs(x) - RING_HALF + RING_R, az = Math.abs(z) - RING_HALF + RING_R, lat = Math.abs(Math.hypot(Math.max(ax, 0), Math.max(az, 0)) + Math.min(Math.max(ax, az), 0) - RING_R);
  const inside = Math.abs(x) < 455.9 && Math.abs(z + 1130) < 200 ? 8.6 + Math.max(0, 443 - Math.abs(x)) * 0.55 : 0; return ringY(x) + Math.max(Math.max(0, lat - 19) * 0.55, inside);
}
export function isTunnel(x, z) { return !city && z < -1090 && Math.abs(x) < TUNNEL.x1; }
export const TUNNEL = { x0: -455, x1: 455, z: -1130 };
const cq = {};
/** Natural ground height, already shaped to meet the roads. Only used for looks and building bases. */
export function terrain(x, z) {
  if (city) return ground(x, z);
  const rs = riverSd(x, z), far = Math.max(Math.abs(x), Math.abs(z));
  let h = hills(x, z);
  h += (noise(x / 60, z / 60) - 0.5) * 3 * sm(8, 20, h);
  if (z < -560 && far < WORLD_HALF + 200) h = Math.min(h, cutting(x, z));
  // distant backdrop hills
  h += sm(1180, 1700, far) * (22 + 62 * noise(x / 420 + 7, z / 420 + 3)) * sm(60, 420, rs);
  const inTun = tunnelMask(x, z);
  if (far < WORLD_HALF + 50 && !inTun) {
    const m = gather(coarse, x, z);
    let wy = 0, ws = 0, mw = 0, minS = 1e3, quay = 0, cap = 1e3, bed = -1e3;
    for (let q = 0; q < m; q++) {
      const ei = act[q], e = edges[ei]; if (e.bridge) continue;
      const i = bk[ei], t = bt[ei], dist = Math.sqrt(bd[ei]), s = dist - e.H;
      if (e.ring && rs < 14) continue;
      if (s < 40) cap = Math.min(cap, e.y[i] + 1 + Math.max(0, s - 2) * 0.95);
      if (e.road.climb && s < 90) bed = Math.max(bed, e.y[i] - 1 - Math.max(0, s - 2) * 0.42); // hillside roads lie on a gentle slope, not on a dam
      const reach = e.climb || e.road.climb ? 20 : e.ring ? 38 : 30;
      const w = 1 - sm(7, reach, s); if (w <= 0) continue;
      let y = e.y[i] + (e.y[i + 1] - e.y[i]) * t;
      if (e.ring) { const px = x - e.x[i], pz = z - e.z[i], d = px * -e.tz[i] + pz * e.tx[i]; y -= Math.max(-14.6, Math.min(14.6, d)) * e.bank[i]; }
      const side = ((x - e.x[i]) * -e.tz[i] + (z - e.z[i]) * e.tx[i]) >= 0 ? e.R : e.L;
      if (side === 'q' && s > -13 && rs < 40) quay = Math.max(quay, 1);
      const ww = w / (1 + Math.max(0, s) * 0.5) ** 2; wy += y * ww; ws += ww; if (w > mw) mw = w; if (s < minS) minS = s;
    }
    for (const p of PLAZAS) {
      if (Math.abs(x - p.x) > p.r + 40 || Math.abs(z - p.z) > p.r + 40) continue; plazaSd(p, x, z, ps);
      const w = 1 - sm(7, 26, ps.sd); if (w > 0) { const ww = w / (1 + Math.max(0, ps.sd) * 0.5) ** 2; wy += p.y * ww; ws += ww; mw = Math.max(mw, w); minS = Math.min(minS, ps.sd); }
    }
    if (ws > 0) { h += (wy / ws - h) * mw; if (minS < 1.5) h -= 0.55; }
    h = Math.min(Math.max(h, bed), cap);
    if (quay && rs < 30) h = Math.min(h, -3);
  }
  // river bed and natural banks
  const bank = far > 1000 ? 26 : 12;
  if (rs < bank) h = Math.min(h, -4 + (h + 4) * sm(-4, bank, rs));
  const is = islandSd(x, z);
  if (is < 6) h = Math.max(h, -4 + (ISLAND.y + 4) * sm(6, -2, is));
  return h;
}

// ---------------------------------------------------------------- districts for the place-name banner
export const AREAS = city ? [...city.squares,...city.districts].map(([name, poly]) => {
  const xs = poly.map(p => p[0]), zs = poly.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  return [name, (x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1 && inside(poly, x, z)];
}) : [
  // [name, test(x, z, edge)]
  ['Karlův most', (x, z, e) => e && e.bridge === 'charles'],
  ['Mánesův most', (x, z, e) => e && e.bridge === 'manes'],
  ['most Legií', (x, z, e) => e && e.bridge === 'legii'],
  ['Jiráskův most', (x, z, e) => e && e.bridge === 'jirasek'],
  ['Tunel Blanka', (x, z, e) => e && e.ring && z < -1100 && Math.abs(x) < 455],
  ['Městský okruh', (x, z, e) => e && e.ring],
  ['Staroměstské náměstí', (x, z) => { plazaSd(PLAZAS[0], x, z, ps); return ps.sd < 0; }],
  ['Václavské náměstí', (x, z, e) => e && e.name === 'Václavské náměstí'],
  ['Karlovo náměstí', (x, z, e) => e && e.name === 'Karlovo náměstí'],
  ['Hradčany', (x, z) => x < -420 && z < -125 && z > -560],
  ['Malá Strana', (x, z) => x < -170 && x > -640 && z < 285 && z > -400],
  ['Petřín', (x, z) => x < -520 && z > -125 && z < 400],
  ['Smíchov', (x, z) => x < -120 && z >= 285],
  ['Letná', (x, z) => z < -400 && x < 640 && riverSd(x, z) > 0],
  ['Holešovice', (x, z) => z < -480 && x >= 640],
  ['Josefov', (x, z) => x < 300 && x > -60 && z < -190 && z > -380],
  ['Staré Město', (x, z) => x < 482 && x > -110 && z < 175 - 0.0 * x],
  ['Karlín', (x, z) => x >= 482 && z < 40],
  ['Žižkov', (x, z) => x > 805 && z < 420],
  ['Vinohrady', (x, z) => x > 600 && z >= 40],
  ['Nové Město', (x, z) => z < 730],
  ['Vyšehrad', () => true],
];
export function areaName(x, z, edge) {
  if (city && edge && edge.bridge && edge.name) return edge.name;
  for (const a of AREAS) if (a[1](x, z, edge)) return a[0];
  return '';
}

/** Point on an edge at distance s: fills o with x,z,y,tx,tz */
export function edgeAt(e, s, o) {
  let f = s / e.step; f = f < 0 ? 0 : f > e.n - 1 ? e.n - 1 : f; let i = Math.floor(f); if (i > e.n - 2) i = e.n - 2; const t = f - i;
  o.x = e.x[i] + (e.x[i + 1] - e.x[i]) * t; o.z = e.z[i] + (e.z[i + 1] - e.z[i]) * t; o.y = e.y[i] + (e.y[i + 1] - e.y[i]) * t;
  const tx = e.tx[i] + (e.tx[i + 1] - e.tx[i]) * t, tz = e.tz[i] + (e.tz[i + 1] - e.tz[i]) * t, l = Math.hypot(tx, tz) || 1; o.tx = tx / l; o.tz = tz / l;
  o.bank = e.bank[i] + (e.bank[i + 1] - e.bank[i]) * t;
  return o;
}
