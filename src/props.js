// Everything that lines the streets: railings, hedges, lamps, trees, tram wires, cafés, signs, boats and the tunnel.
import { buildRailway } from './railway.js';
import { hasStop } from './mobility.js';
import { terrainHeight } from './ground.js';
import { furnishCourts } from './courts.js';
import { T } from './layers.js';
import { uv } from './streetart.js';
import { surf, edges, edgeAt, nodes, query, PLAZAS, terrain, riverSd, ISLAND, isTunnel, noise } from './roads.js';
import { rng, inBox } from './lots.js';
import { sdAt } from './blocks.js';
import { inPlaza, KERB, stripe } from './roadmesh.js';
import { RESERVED, SITES } from './landmarks.js';
import { tube, railing, lamp, wallLamp, mast, bench, bin, umbrella, planter, signPost, shelter, softCar, stall, CARCOL, SOFTSIZE, tree, tall, rowBoat, steamer } from './kit.js';
const PI = Math.PI, o = {}, q = {}, IRON = 0x565250;

// ---------------------------------------------------------------- along the block outlines
export function* buildFrontage(W) {
  const R = rng(5); let n0 = 0;
  for (const bl of W.blocks) { for (let i = 0; i < bl.pts.length; i++) {
    const a = bl.pts[i], c = bl.pts[(i + 1) % bl.pts.length], { code, edge } = bl.seg[i]; if (code === 'b' || code === 's' || code === 'u' || code === 'c') continue;
    if (code === 'B') { W.obs.wall(...a, ...c); continue; }
    const L = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.max(1, Math.round(L / (code === 'g' ? 12 : 9))), nx = -(c[1] - a[1]) / L, nz = (c[0] - a[0]) / L;
    for (let k = 0; k < n; k++) { const p = [a[0] + (c[0] - a[0]) * k / n, a[1] + (c[1] - a[1]) * k / n], r = [a[0] + (c[0] - a[0]) * (k + 1) / n, a[1] + (c[1] - a[1]) * (k + 1) / n]; if (isTunnel(p[0], p[1]) || isTunnel(r[0], r[1])) continue; const y0 = surf(p[0] - nx, p[1] - nz) + (code === 'g' ? 0 : KERB), y1 = surf(r[0] - nx, r[1] - nz) + (code === 'g' ? 0 : KERB); fence(W, p, r, nx, nz, y0, y1, code === 't' && edge && edge.road.climb ? 'w' : code, R); }
  } if (++n0 % 8 === 0) yield n0 / W.blocks.length * 0.8; }
  // plots without a house: garden walls in the suburbs, bollards with chains in front of the sights
  for (const l of W.gaps) { const [A, B] = l.p; if (l.code === 's') { fence(W, A, B, l.nx, l.nz, l.yA + KERB, l.yB + KERB, 'w', R); const x = (A[0] + B[0]) / 2 + l.nx * 6, z = (A[1] + B[1]) / 2 + l.nz * 6; if (sdAt(x, z) > 3) tree(W.leaf(x, z), W.mid(x, z), x, Math.min(l.y, terrain(x, z)), z, 7 + R() * 3, 3.2, R); } else fence(W, A, B, l.nx, l.nz, l.yA + KERB, l.yB + KERB, 'c', R); }
  yield 1;
}
/** p→r runs with the block on its right; (nx, nz) points into the block */
function fence(W, p, r, nx, nz, y0, y1, code, R) {
  const mx = (p[0] + r[0]) / 2, mz = (p[1] + r[1]) / 2, S = W.shell(mx, mz), L = Math.hypot(r[0] - p[0], r[1] - p[1]);
  // Break up the long continuous park hedges with visible entrances.
  if (code === 't' && L > 5 && noise(mx / 19, mz / 19) > 0.49) return;
  const inset = code === 't' ? 0.5 : code === 'w' || code === 'q' ? 0.25 : 0.10;
  W.obs.wall(p[0] + nx * inset, p[1] + nz * inset, r[0] + nx * inset, r[1] + nz * inset, inset);
  // strip profile [offset into the block, height] drawn from the street side over the top to the far side
  const strip = (prof, u = 0) => { for (let i = 0; i < prof.length - 1; i++) { const [d0, h0] = prof[i], [d1, h1] = prof[i + 1]; S.quad(r[0] + nx * d0, y1 + h0, r[1] + nz * d0, p[0] + nx * d0, y0 + h0, p[1] + nz * d0, p[0] + nx * d1, y0 + h1, p[1] + nz * d1, r[0] + nx * d1, y1 + h1, r[1] + nz * d1); } };
  if (code === 'g') { S.mat(T.metal, 0xc6cacc, 0.8, 1); strip([[0.1, 0.42], [0.02, 0.5], [0.1, 0.6], [0.02, 0.7], [0.1, 0.78], [0.14, 0.78], [0.14, 0.42]]); const D = W.detail(mx, mz), m = Math.max(1, Math.round(L / 4)); D.mat(T.metal, 0xa8acae); for (let i = 0; i < m; i++) { const t = (i + 0.5) / m; D.box(p[0] + (r[0] - p[0]) * t + nx * 0.2, y0 + (y1 - y0) * t - 0.6, p[1] + (r[1] - p[1]) * t + nz * 0.2, 0.12, 1.35, 0.12, 'nsew'); } return; }
  if (code === 'q') { S.mat(T.sand, 0xdcc8a4, 0.8, 1); strip([[0, 0], [0, 0.34], [0.55, 0.34], [0.62, 0.2]]); S.mat(T.quay, 0xe8dac2, 0.7, 1); strip([[0.5, 0.2], [0.9, -10]]);
    const a = Math.atan2(r[0] - p[0], -(r[1] - p[1])), sl = (y1 - y0) / L; S.mat(T.sand, 0xe4d0ac, 0.8, 1); S.push(p[0] + nx * 0.27, y0, p[1] + nz * 0.27, a); S.box(0, 0.3, 0, 0.5, 0.95, 0.5); S.pop(); S.mat(T.metal, IRON); S.beam(p[0] + nx * 0.27, y0 + 1.12, p[1] + nz * 0.27, r[0] + nx * 0.27, y1 + 1.12, r[1] + nz * 0.27, 0.07);
    const F = W.leaf(mx, mz); F.push(p[0] + nx * 0.27, y0, p[1] + nz * 0.27, a); railing(F, 0, 0.36, 0.36 + sl * L, 0.25, L - 0.25); F.pop(); return; }
  if (code === 'w') { S.mat(T.quay, 0xe4d6c0, 0.65, 1); const h = 0.95 + (noise(mx / 40, mz / 40) > 0.55 ? 0.5 : 0); strip([[0, -0.3], [0, h]]); S.mat(T.sand, 0xe4d2b0); strip([[-0.05, h - 0.02], [-0.05, h + 0.14], [0.25, h + 0.24], [0.55, h + 0.14]]); S.mat(T.quay, 0xe4d6c0, 0.65, 1); strip([[0.5, h + 0.1], [0.5, -2.5]]); return; }
  if (code === 'c') { const D = W.props(mx, mz), m = Math.max(1, Math.round(L / 2)); for (let i = 0; i <= m; i++) { const t = i / m, x = p[0] + (r[0] - p[0]) * t + nx * 0.15, z = p[1] + (r[1] - p[1]) * t + nz * 0.15, y = y0 + (y1 - y0) * t; D.mat(T.metal, IRON, 0.7, 1); D.lathe(x, z, [[0.11, y - 0.4], [0.08, y + 0.75], [0.12, y + 0.85], [0, y + 0.98]], 6); if (i < m) { const u = (i + 0.5) / m, v = (i + 1) / m, xm = p[0] + (r[0] - p[0]) * u + nx * 0.15, zm = p[1] + (r[1] - p[1]) * u + nz * 0.15; D.beam(x, y + 0.72, z, xm, y + 0.52, zm, 0.035); D.beam(xm, y + 0.52, zm, p[0] + (r[0] - p[0]) * v + nx * 0.15, y0 + (y1 - y0) * v + 0.72, p[1] + (r[1] - p[1]) * v + nz * 0.15, 0.035); } } return; }
  // hedge with a rounded top, dark green, a little uneven
  const g = noise(mx / 14, mz / 14), C = (120 + g * 26) << 16 | (146 + g * 18) << 8 | (84 + g * 12); S.mat(T.grass, C, 0.55, 0.8); strip([[0.02, -0.2], [0, 0.8]]); S.mat(T.grass, C, 0.85, 1); strip([[0, 0.8], [0.16, 1.12], [0.5, 1.22], [0.86, 1.1], [1.0, 0.7]]); S.mat(T.grass, C, 1, 0.6); strip([[1.0, 0.7], [1.02, -1]]);
}

// ---------------------------------------------------------------- along the roads
const headingAt = (e, s) => { edgeAt(e, s, o); return Math.atan2(o.tx, -o.tz); };
/** frame at distance s along e, d metres from its centre; +x points away from the road. null when the spot is taken by another street. */
function spot(W, kind, e, s, d, { clear = 0.4, walk = true } = {}) {
  const h = headingAt(e, s), x = o.x - o.tz * d, z = o.z + o.tx * d; if (inPlaza(x, z, 1.5)) return null; query(x, z, q); if (walk && (q.edge !== e.id || q.rsd < clear || q.sd > -0.15 || q.rsd2 < clear + 1.2)) return null;
  // The full apron must stay clear of furniture, including parked cars
  // and trees whose centres would fall just outside the arch itself.
  if (walk && W.courts.some(c => {
    const dx=x-c.x, dz=z-c.z, depth=dx*c.nx+dz*c.nz;
    return depth > -7 && depth < 1 && Math.abs(dx*c.nz-dz*c.nx) < c.half+2.2;
  })) return null;
  const y = q.y + (walk ? KERB : 0), b = W[kind](x, z); b.frame(x, y, z, d > 0 ? h : h + PI); return { b, x, y, z, h: d > 0 ? h : h + PI };
}
const again = (b, p) => b.frame(p.x, p.y, p.z, p.h);
function alongStreets(W) {
  const R = rng(42);
  for (const e of edges) {
    if (e.ring || e.bridge || e.flush || e.road.bore) continue; const r = e.road, w2 = e.w / 2, s0 = e.t0 + 3, s1 = e.len - e.t1 - 3; if (s1 - s0 < 6) continue; const old = e.w <= 9, side = d => d > 0 ? e.R : e.L;
    // lamps: lanterns on the walls of narrow lanes, posts on the kerb elsewhere
    const step = old ? 24 : r.wide ? 26 : 30, n = Math.max(1, Math.round((s1 - s0) / step)), wires = [];
    for (let i = 0; i < n; i++) { const s = s0 + (i + 0.5) * (s1 - s0) / n, sg = i & 1 ? 1 : -1;
      if (old && side(sg) === 'b') { const p = spot(W, 'props', e, s, sg * (e.H - 0.2), { clear: 0.1 }); if (p) wallLamp(p.b); continue; }
      for (const g of r.wide || side(-1) !== side(1) || e.w >= 13 ? [-1, 1] : [sg]) { const p = spot(W, 'props', e, s, g * (w2 + (old ? 0.35 : 0.55)), { clear: 0.2 }); if (!p) continue; if (r.main && !old && side(1) === 's' || r.climb) { mast(p.b, 7.5); } else lamp(p.b, side(g) === 'q' || r.wide ? 3 : e.w >= 12 ? 2 : 1, side(g) === 'q' ? 4.6 : 4.4); W.obs.circle(p.x, p.z, 0.16); if (side(g) === 'q' && i % 2) { /* flag-free */ } }
    }
    // trees
    if (r.tree) { const m = Math.floor((s1 - s0) / 11); for (let i = 0; i < m; i++) for (const g of [-1, 1]) for (const d of r.wide ? [w2 + 1.8, w2 + 8.2] : [w2 + 1.5]) { const p = spot(W, 'mid', e, s0 + (i + 0.5) * (s1 - s0) / m + (d > w2 + 5 ? 4 : 0), g * d, { clear: 0.6 }); if (!p) continue; p.b.frame(0, 0, 0, 0); tree(W.leaf(p.x, p.z), p.b, p.x, p.y, p.z, 6.6 + R() * 1.6, 2.35 + R() * 0.4, R, 2); W.obs.circle(p.x, p.z, 0.28); const g2 = W.detail(p.x, p.z); g2.frame(p.x, p.y + 0.012, p.z, p.h); g2.mat(T.metal, 0x6a625a); g2.quad(-0.6, 0, 0.6, 0.6, 0, 0.6, 0.6, 0, -0.6, -0.6, 0, -0.6); } }
    // tram lines
    if (r.tr) { const m = Math.max(1, Math.round(e.len / 30)); for (let i = 0; i <= m; i++) { headingAt(e, e.len * i / m); wires.push([o.x, o.y + 5.7, o.z, -o.tz, o.tx]); } for (let i = 0; i <= m; i++) { const a = wires[i], b = W.props(a[0], a[2]); b.mat(T.metal, 0x2c2a2a); if (i && i < m && !inPlaza(a[0], a[2], 0)) { const H = e.H - 0.1; b.beam(a[0] - a[3] * H, a[1] + 1.3, a[2] - a[4] * H, a[0], a[1] + 0.5, a[2], 0.028); b.beam(a[0], a[1] + 0.5, a[2], a[0] + a[3] * H, a[1] + 1.3, a[2] + a[4] * H, 0.028); for (const c of [-1.75, 1.75]) b.beam(a[0] + a[3] * c, a[1], a[2] + a[4] * c, a[0] + a[3] * c, a[1] + 0.7, a[2] + a[4] * c, 0.025); for (const g of [-1, 1]) if (side(g) !== 'b') { const x = a[0] + a[3] * g * H, z = a[2] + a[4] * g * H; b.mat(T.metal, 0x5c6a60, 0.8, 1); b.lathe(x, z, [[0.12, a[1] - 5.7], [0.08, a[1] + 1.7]], 5); W.obs.circle(x, z, 0.12); } }
      if (i < m) { const c = wires[i + 1]; b.mat(T.metal, 0x2c2a2a); for (const k of [-1.75, 1.75]) { b.beam(a[0] + a[3] * k, a[1], a[2] + a[4] * k, c[0] + c[3] * k, c[1], c[2] + c[4] * k, 0.03); } } } }
    // parked cars, half on the kerb
    if (!r.tr && e.w >= 12 && !r.climb && e.k !== 'cobble' && side(1) !== 't' && side(1) !== 'q') {
      for (const g of [-1,1]) {
        let s=s0+9+R()*10;
        while(s<s1-12) {
          const run=1+(R()*4|0);
          for(let k=0;k<run && s<s1-12;k++) {
            const p=spot(W,'props',e,s,g*(w2+.42),{clear:.2});
            if(p) {
              const t=R(), type=t<.55?'hatch':t<.88?'sedan':'van', angle=p.h+(R()-.5)*.04;
              p.b.frame(p.x,p.y-KERB*.6,p.z,angle);
              softCar(p.b,type,CARCOL[(R()*CARCOL.length)|0],{lite:true});
              W.obs.box(p.x,p.z,...SOFTSIZE[type],angle);
              const marks=W.mid(p.x,p.z);
              marks.mat(T.paint,0x3c88db);
              stripe(marks,e,s-2.8,s+2.8,g*(w2-1.08),.14,.033,2.8);
              for(const t of [s-2.74,s+2.74]) stripe(marks,e,t-.06,t+.06,g*(w2-.61),.94,.034);
            }
            s+=5.7+R()*1.4;
          }
          s+=7+R()*26;
        }
      }
    }
    // benches, bins, cafés and flower boxes where the pavement is wide
    if (r.p >= 3.5 && side(1) === 'b' && !r.climb) { let s = s0 + 14; while (s < s1 - 12) { for (const g of [-1, 1]) { if (side(g) !== 'b') continue; const t = R();
      if (r.wide) { const p = spot(W, 'props', e, s, g * (w2 + 5)); if (p) { if (t < 0.4) { bench(p.b); W.obs.box(p.x, p.z, 0.3, 0.95, p.h); } else if (t < 0.7) { planter(p.b, 3.2); W.obs.box(p.x, p.z, 0.45, 1.65, p.h); } else { umbrella(p.b, [0xc84038, 0x3c7a58, 0xe8c070][(R() * 3) | 0]); W.obs.circle(p.x, p.z, 1.1); } } }
      else if (t < 0.34 && r.p >= 4) { for (let k = 0; k < 3; k++) { const p = spot(W, 'props', e, s + k * 3.9, g * (e.H - 1.55)); if (p && Math.hypot(p.x - SITES.theatre[0], p.z - SITES.theatre[1]) > 46) { umbrella(p.b, [0xc84038, 0x3c7a58, 0xe8c070][(R() * 1 + t * 6) | 0], 1.5); W.obs.circle(p.x, p.z, 1.0); } } } else if (t < 0.6) { const p = spot(W, 'props', e, s, g * (e.H - 0.8)); if (p) { bench(p.b); W.obs.box(p.x, p.z, 0.3, 0.95, p.h); } } else if (t < 0.75) { const p = spot(W, 'props', e, s, g * (w2 + 0.6)); if (p) { bin(p.b); W.obs.circle(p.x, p.z, 0.2); } } } s += (r.wide ? 9 : 17) + R() * 6; } }
    if (!old && r.p>=3 && e.len>85 && !r.climb) {
      const p=spot(W,'props',e,s0+6,e.H-.54);
      if(p && !W.obs.find(p.x,p.z,.8,[],true)) {
        const b=p.b;
        b.mat(T.metal,0x8d948c); b.box(0,0,0,.4,1.03,1.16);
        b.mat(T.signs,0xffffff);
        b.quad(-.21,.04,-.54,-.21,.04,.54,-.21,.99,.54,-.21,.99,-.54,...uv(0,400,128,112));
        W.obs.box(p.x,p.z,.2,.58,p.h);
      }
    }
    // Manhole covers and speed signs
    for (let s = s0 + 8 + R() * 20; s < s1; s += 34 + R() * 26) { headingAt(e, s); const d = (R() - 0.5) * e.w * 0.5, x = o.x - o.tz * d, z = o.z + o.tx * d, b = W.detail(x, z), y = surf(x, z) + 0.026; b.mat(T.signs,0xffffff); const c = b.v(x, y, z, 0, 1, 0, .125, .46875), k = b.n; for (let i = 0; i < 10; i++) b.v(x + Math.cos(i * PI / 5) * 0.36, y, z + Math.sin(i * PI / 5) * 0.36, 0, 1, 0,  .125+Math.cos(i * PI / 5)*.122, .46875+Math.sin(i * PI / 5)*.122); for (let i = 0; i < 10; i++) b.tri(c, k + (i + 1) % 10, k + i); }
    if (r.main && !old && e.len > 120) for (const [s, g] of [[s0 + 9, 1], [s1 - 9, -1]]) { const p = spot(W, 'props', e, s, g * (w2 + 0.5), { clear: 0.2 }); if (p) { const t = R(); p.b.frame(p.x, p.y, p.z, p.h); if (t < 0.5) signPost(p.b, 0.502, 0.502, 0.748, 0.748, 0.62, 0.62, 2.1, true); else signPost(p.b, 0.502, 0.752, 0.748, 0.998, 0.6, 0.6, 2.1); W.obs.circle(p.x, p.z, 0.1); } }
    // tram stops
    if (hasStop(e)) for (const g of [-1, 1]) { const s = g > 0 ? e.len * 0.36 : e.len * 0.64, p = spot(W, 'props', e, s, g * (e.H - 1.05)); if (p) { shelter(p.b); W.obs.box(p.x + Math.cos(p.h) * 0.35, p.z + Math.sin(p.h) * 0.35, 0.45, 2.7, p.h); const t = spot(W, 'props', e, s - g * 6, g * (w2 + 0.6), { clear: 0.2 }); if (t) { signPost(t.b, 0.752, 0.752, 0.998, 0.998, 0.7, 0.7, 2.3); W.obs.circle(t.x, t.z, 0.1); } } }
  }
}
// ---------------------------------------------------------------- ring road: median, lamps, sign gantries, tunnel
function ringRoad(W) {
  for (const e of edges) if (e.ring) {
    const a = e.t0 + 7, z = e.len - e.t1 - 7, n = Math.round((z - a) / 9), P = (s, d, y) => { edgeAt(e, s, o); const x = o.x - o.tz * d, zz = o.z + o.tx * d; return [x, surf(x, zz) + y, zz]; };
    for (let i = 0; i < n; i++) { const s = a + (z - a) * i / n, t = a + (z - a) * (i + 1) / n, h = headingAt(e, (s + t) / 2); W.obs.box(o.x, o.z, 0.42, (t - s) / 2 + 0.1, h); if (isTunnel(o.x, o.z)) continue; const b = W.shell(o.x, o.z); b.mat(T.plaster, 0xe0d8cc, 0.75, 1); const pr = [[0.42, -0.05], [0.4, 0.12], [0.18, 0.36], [0.12, 0.9]]; for (const sg of [-1, 1]) for (let k = 0; k < 3; k++) { const A = P(s, sg * pr[k][0], pr[k][1]), B = P(t, sg * pr[k][0], pr[k][1]), C = P(t, sg * pr[k + 1][0], pr[k + 1][1]), D = P(s, sg * pr[k + 1][0], pr[k + 1][1]); sg > 0 ? b.quad(...A, ...B, ...C, ...D) : b.quad(...B, ...A, ...D, ...C); } b.quad(...P(s, -0.12, 0.9), ...P(s, 0.12, 0.9), ...P(t, 0.12, 0.9), ...P(t, -0.12, 0.9));
      if (i % 5 === 2) { edgeAt(e, (s + t) / 2, o); const m = W.props(o.x, o.z); m.frame(o.x, o.y + 0.85, o.z, h); mast(m, 9.5, true); } }
    for (const [s, f] of [[a, 1], [z, -1]]) { const h = headingAt(e, s), b = W.props(o.x, o.z); b.frame(o.x, o.y, o.z, f > 0 ? h : h + PI); b.mat(T.metal, 0xffd040, 0.8, 1); b.box(0, 0, 0.5, 0.9, 1.25, 0.9, 'nsewt'); b.mat(T.signs, 0xffffff); b.quad(-0.44, 0.2, 0.97, 0.44, 0.2, 0.97, 0.44, 1.2, 0.97, -0.44, 1.2, 0.97, 0.752, 0.502, 0.998, 0.748); edgeAt(e, s - f * 0.5, o); W.obs.box(o.x, o.z, 0.45, 0.6, h); }
    // blue and green signs before every junction, for both directions
    for (const [s, f] of [[e.len - 120, 1], [120, -1]]) { if (s < 60 || s > e.len - 60) continue; const h = headingAt(e, s); if (isTunnel(o.x, o.z)) continue; const b = W.shell(o.x, o.z); b.frame(o.x, o.y, o.z, f > 0 ? h : h + PI); b.mat(T.metal, 0xa4a8aa); b.box(15.2, -1, 0, 0.35, 8.4, 0.35, 'nsew'); b.box(0, 0.8, 0, 0.3, 6.6, 0.3, 'nsew'); for (const y of [6.3, 7.2]) b.box(7.6, y, 0, 15.4, 0.16, 0.16, 'nstb'); for (let i = 0; i < 9; i++) b.beam(0.8 + i * 1.65, 6.3, 0, 1.6 + i * 1.65, 7.2, 0, 0.1); b.mat(T.signs, 0xffffff); b.glow = 0.12; b.quad(1.6, 5.7, 0.25, 6.6, 5.7, 0.25, 6.6, 8.2, 0.25, 1.6, 8.2, 0.25, 0.502, 0.002, 0.998, 0.248); b.quad(8.6, 5.7, 0.25, 13.6, 5.7, 0.25, 13.6, 8.2, 0.25, 8.6, 8.2, 0.25, 0.502, 0.252, 0.998, 0.498); b.glow = 0; b.mat(T.metal, 0x8a8e90); b.quad(13.6, 5.7, -0.02, 1.6, 5.7, -0.02, 1.6, 8.2, -0.02, 13.6, 8.2, -0.02); }
  }
  // two arched tubes under Letná
  const N = 76, X = i => -456 + 912 * i / N, Z = -1130, pr = [[0.5, -0.1], [0.5, 4.7], [2.4, 6.6], [6.2, 7.5], [9.4, 7.5], [12.8, 6.6], [14.7, 4.7], [14.7, -0.1]];
  for (const side of [-1, 1]) W.obs.wall(-456, Z + side*14.8, 456, Z + side*14.8, 0.1);
  for (let i = 0; i < N; i++) { const x0 = X(i), x1 = X(i + 1), b = W.shell((x0 + x1) / 2, Z); for (const sg of [-1, 1]) { let v = 0; for (let k = 0; k < pr.length - 1; k++) { const [d0, h0] = pr[k], [d1, h1] = pr[k + 1], y0 = surf(x0, Z + sg * Math.min(14, d0 + 0.5)), y1 = surf(x1, Z + sg * Math.min(14, d0 + 0.5)), dl = Math.hypot(d1 - d0, h1 - h0), z0 = Z + sg * d0, z1 = Z + sg * d1; const wall = k === 0 || k === 6; b.mat(wall ? T.tunnel : T.plain, wall ? 0xffffff : 0xb4b2b0, wall ? 0.75 : 0.6, wall ? 0.75 : 0.6); const up = k === 6 ? [6, 0] : k === 0 ? [0, 6] : [v, v + dl]; const A = [x0, y0 + h0, z0], B = [x1, y1 + h0, z0], C = [x1, y1 + h1, z1], D = [x0, y0 + h1, z1]; sg > 0 ? b.quad(...A, ...B, ...C, ...D, x0, up[0], x1, up[1]) : b.quad(...B, ...A, ...D, ...C, -x1, up[0], -x0, up[1]); v += dl; }
      for (const d of [4.4, 10.8]) { const y = surf(x0 + 5, Z + sg * d) + (d < 5 ? 6.98 : 7.0), z = Z + sg * d; b.glow = 1; b.mat(T.plain, 0xffe8c4); b.quad(x0 + 2, y, z - 0.22, x0 + 9, y, z - 0.22, x0 + 9, y, z + 0.22, x0 + 2, y, z + 0.22); b.glow = 0; }
      { const y = surf(x0 + 6, Z + sg * 2) + 5.9; b.mat(T.metal, 0x8a8c90); for (const d of [2.3, 12.9]) b.box(x0 + 6, y, Z + sg * d, 12, 0.12, 0.5, 'nsb'); } // cable trays
      if(i===1 || i===N-3) {
        b.push(x0+6,surf(x0+6,Z+sg*14),Z+sg*14.64,sg>0?PI:0);
        b.mat(T.signs,0xffffff);
        b.quad(-1.32,.2,0,1.32,.2,0,1.32,2.35,0,-1.32,2.35,0,...uv(128,400,128,112));
        b.pop();
      }
      if (i % 5 === 2) for (const [d, f] of [[0.56, sg], [14.64, -sg]]) { const y = surf(x0 + 3, Z + sg * 2), z = Z + sg * d; b.push(x0 + 3, y, z, f > 0 ? 0 : PI); b.mat(T.plain, 0x1f8a4c); b.glow = 0.55; b.quad(-0.7, 2.1, 0, 0.7, 2.1, 0, 0.7, 2.75, 0, -0.7, 2.75, 0); b.mat(T.plain, 0xffffff); b.quad(-0.45, 2.3, 0.01, 0.15, 2.3, 0.01, 0.15, 2.55, 0.01, -0.45, 2.55, 0.01); b.tri3(0.18, 2.22, 0.01, 0.5, 2.425, 0.01, 0.18, 2.63, 0.01); b.glow = 0; b.mat(T.plain, 0x4a4e52); b.quad(-0.6, 0, 0.005, 0.6, 0, 0.005, 0.6, 2.0, 0.005, -0.6, 2.0, 0.005); b.pop(); }
      if (i % 8 === 4) { b.mat(T.metal, 0xb0b4b6); const y = surf(x0, Z) + 6.4, z = Z + sg * 7.6; for (const j of [-1.1, 1.1]) { b.push(x0 + 6, y, z + j, PI / 2); tube(b, [[0, 0, -1.6, 0.5], [0, 0, 1.6, 0.5]], 8); b.pop(); } } } }
  for (const sx of [-1, 1]) { const x = sx * 449.5, y = surf(sx * 456, Z), b = W.shell(sx * 456, Z); b.mat(T.quay, 0xeadcc6, 0.75, 1); b.box(x, y + 7.45, Z, 13.4, 3.4, 60, 'nsewt'); for (const sg of [-1, 1]) b.box(x, y - 3, Z + sg * 22.4, 13.4, 10.6, 15.3, 'nsew'); b.box(x, y - 0.5, Z, 13.4, 8, 1.0, 'ew'); b.mat(T.sand, 0xf4e2c4); b.box(x, y + 10.8, Z, 14.2, 0.6, 61, 'nsewtb');
    const f = sx * 456.25; for (const sg of [-1, 1]) { b.mat(T.quay, 0xeadcc6); for (const [d0, h0, d1, h1] of [[0.5, 4.7, 2.4, 6.6], [2.4, 6.6, 6.2, 7.5], [9.4, 7.5, 12.8, 6.6], [12.8, 6.6, 14.7, 4.7]]) { const p = [f, y + h0, Z + sg * d0], r = [f, y + h1, Z + sg * d1], t = [f, y + 7.6, Z + sg * d1], u = [f, y + 7.6, Z + sg * d0]; (sx * sg > 0) ? b.quad(...r, ...p, ...u, ...t) : b.quad(...p, ...r, ...t, ...u); } b.mat(T.sand, 0xf4e2c4); let l = null; for (const [d, h] of pr.slice(1, 7)) { const p = [f + sx * 0.05, y + h, Z + sg * d]; if (l) b.beam(...l, ...p, 0.35); l = p; } } }
}
// ---------------------------------------------------------------- squares
function squares(W) {
  const R = rng(9), p = PLAZAS[0], y = p.y; // Old Town Square: cafés along the houses, Jan Hus in the middle
  for (let i = 0; i < 4; i++) { const a = p.poly[i], b = p.poly[(i + 1) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L; for (let s = 7; s < L - 6; s += 4.1) { const g = Math.floor(s / 17); if (g % 2 === (i & 1)) continue; const x = a[0] + ux * s - uz * 3.1, z = a[1] + uz * s + ux * 3.1; if (sdAt(x + uz * 4.4, z - ux * 4.4) < 0.6 || RESERVED.some(r => inBox(r, x, z, 3.5)) || Math.hypot(x - SITES.hall[0], z - SITES.hall[1]) < 24) continue; const m = W.props(x, z); m.frame(x, y, z, R() * 6); umbrella(m, [0xc84038, 0xe8c070, 0x3c7a58, 0xc84038][(g + i) % 4]); W.obs.circle(x, z, 1.1); } }
  { const x = 233, z = -100, b = W.shell(x, z); b.frame(x, y, z, 0.1); b.mat(T.sand, 0xcfc0ac, 0.7, 1); b.lathe(0, 0, [[7, 0], [7, 0.45], [6, 0.46], [6, 0.9], [4.9, 0.92], [4.9, 1.3], [0, 1.31]], 14, true); b.mat(T.dark, 0x708070, 0.8, 1); tube(b, [[0, 1.3, 0, 2.2], [0, 2.2, 0, 1.9], [0, 2.9, 0, 1.2], [0, 3.2, 0, 0.5]], 9); tube(b, [[0, 3, 0, 0.7], [0, 4.6, 0, 0.56], [0, 6, 0, 0.52], [0, 6.7, 0, 0.42], [0, 7, 0, 0.17], [0, 7.5, 0, 0.3], [0, 7.9, 0, 0.08]], 8); for (const [px, pz, h] of [[2.6, 0.6, 2.6], [3.3, -0.6, 2.2], [-2.4, 0.9, 2.4], [-3.3, -0.2, 2.9], [-2.9, -1.4, 2.1], [1.8, 1.9, 1.9], [-1.2, 2.2, 1.8]]) tube(b, [[px, 1.2, pz, 0.6], [px * 0.97, 1.2 + h * 0.5, pz, 0.5], [px * 0.95, 1.2 + h * 0.8, pz, 0.3], [px * 0.95, 1.2 + h * 0.84, pz, 0.14], [px * 0.95, 1.2 + h * 0.93, pz, 0.23], [px * 0.95, 1.2 + h, pz, 0.05]], 7); W.obs.circle(x, z, 7.1); for (let i = 0; i < 6; i++) { const a = i * PI / 3 + 0.4, X = x + Math.cos(a) * 9.4, Z2 = z + Math.sin(a) * 9.4, m = W.props(X, Z2); m.frame(X, y, Z2, a); if (i % 2) { bench(m); W.obs.circle(X, Z2, 0.6); } else { planter(m, 2); W.obs.circle(X, Z2, 0.8); } } }
  for (const [dx, dz] of [[-48, -34], [48, -34], [48, 32], [-20, 34], [12, -36]]) { const c = Math.cos(-0.12), s = Math.sin(-0.12), x = p.x + dx * c - dz * s, z = p.z + dx * s + dz * c; if (Math.hypot(x - SITES.hall[0], z - SITES.hall[1]) < 9) continue; const m = W.props(x, z); m.frame(x, y, z, 0); lamp(m, 3, 4.6); W.obs.circle(x, z, 0.2); }
  // market huts in the corners that the roads across the square leave free
  { const E = edges.filter(e => e.flush && e.name === 'Staroměstské náměstí'), C = Math.cos(-0.12), S = Math.sin(-0.12); let n = 0; for (const v of [-32, -24.5, 24, 31]) for (let u = -44; u <= 50; u += 5.4) { const x = p.x + u * C - v * S, z = p.z + u * S + v * C; let near = 99; for (const e of E) for (let i = 0; i < e.n; i++) near = Math.min(near, Math.hypot(e.x[i] - x, e.z[i] - z) - e.w / 2); if (near < 3.4 || n > 13 || Math.hypot(x - 233, z + 100) < 13 || Math.hypot(x - SITES.hall[0], z - SITES.hall[1]) < 24 || sdAt(x, z) > -5.5 || [[-48, -34], [48, -34], [48, 32], [-20, 34], [12, -36]].some(l => Math.hypot(l[0] - u, l[1] - v) < 3.2)) continue; const h = (v === -32 || v === 24 ? PI : 0) - 0.12, m = W.props(x, z); m.frame(x, y, z, h); stall(m, [0xc23a34, 0x2f7050, 0xc23a34, 0xd89a3c][n++ % 4]); W.obs.box(x, z, 1.55, 1.1, h); } W.stalls = n; }
  // castle viewpoint: lamps, benches facing the city and a few trees
  { const h = PLAZAS[1]; for (const [dx, dz, k] of [[-30, 22, 0], [30, 22, 0], [-30, -22, 0], [30, -22, 0], [36, -8, 1], [36, -14, 1], [-36, -8, 1]]) { const x = h.x + dx, z = h.z + dz, m = W.props(x, z); query(x, z, q); if (q.sd > -0.8 || (q.edge >= 0 && q.plaza === null)) continue; m.frame(x, h.y, z, 0); if (k) { bench(m); W.obs.box(x, z, 0.3, 0.95, 0); } else { lamp(m, 3, 4.6); W.obs.circle(x, z, 0.2); } } }
}
// ---------------------------------------------------------------- parks and woods
function* woods(W) {
  const R = rng(1234), G = 9.5; let n = 0;
  for (let z = -1300; z < 1300; z += G) { for (let x = -1300; x < 1300; x += G) {
    const px = x + (R() - 0.5) * G * 0.9, pz = z + (R() - 0.5) * G * 0.9, r = R(), r2 = R(), s = sdAt(px, pz); if (s < 3.6) continue; const rs = riverSd(px, pz); if (rs < 6) { continue; }
    if (Math.abs(px-500)<14 && pz< -550 && pz> -780) continue;
    if (Math.abs(px-250)<29 && pz< -530 && pz> -603) continue;
    const far = Math.max(Math.abs(px), Math.abs(pz)), petr = Math.hypot(px + 735, (pz - 128)) , castle = Math.hypot((px + 600) / 1.35, pz + 235); let dens = 0;
    if (petr < 235) dens = petr < 34 ? 0 : 0.62; // Petřín
    else if (px < -430 && px > -800 && pz > -262 && pz < -110) dens = pz < -232 ? 0.12 : 0.34; // slope below the castle: orchards and gardens
    else if (px > -900 && px < 520 && pz < -400 && pz > -1100) dens = 0.30 + (s < 14 ? 0.15 : 0); // Letná
    else if (px < -780) dens = 0.26; else if (pz > 700 || px > 700 || pz < -500) dens = 0.17; else if (px < -470 && pz > 230) dens = 0.14; else if (s > 17 && px < 700) dens = 0.16; // courtyards
    if (far > 1100) dens *= 0.8; const patch = noise(px / 70 + 3, pz / 70 + 9); dens *= 0.35 + patch * 1.5; if (px > -776 && px < -560 && pz > -212 && pz < -72) dens *= 0.10; if (r > dens) continue; // keep the view from the castle open
    if (RESERVED.some(o2 => inBox(o2, px, pz, 5)) || castleBox(px, pz)) continue; if (Math.abs(pz + 1130) < 34 && Math.abs(px) > 430 && Math.abs(px) < 480) continue;
    if (W.lotAt(px, pz)) continue; const y = terrainHeight(W, px, pz), slope = Math.abs(terrainHeight(W, px + 3, pz) - y) + Math.abs(terrainHeight(W, px, pz + 3) - y); if (slope > 5 || y < 1) continue; const L = W.leaf(px, pz), near = s < 24;
    W.obs.circle(px, pz, 0.19);
    const round = s < 13; if (r2 < 0.1) tall(L, round, px, y, pz, 10 + R() * 6, 2.3, R, true); else if (r2 < 0.15) tall(L, round, px, y, pz, 12 + R() * 5, 1.5, R, false); else { const h = 6.5 + R() * 5.5; tree(L, round, px, y, pz, h, h * (0.36 + R() * 0.08), R, near ? 1 : 0); } n++;
  } if ((z / G | 0) % 8 === 0) yield (z + 1300) / 2600; }
  // St Wenceslas vineyard on the slope below the castle: low rows that keep the view open
  for (let x = -776; x < -560; x += 4.2) for (let z = -212; z < -76; z += 6) { const y0 = terrain(x, z), y1 = terrain(x, z + 6); if (sdAt(x, z) < 4.5 || sdAt(x, z + 6) < 4.5 || sdAt(x, z + 3) < 4.5 || y0 < 6 || Math.abs(y1 - y0) > 5.5 || castleBox(x, z) || W.lotAt(x, z + 3) || Math.floor((z + 212) / 6) % 7 === 0) continue; const L = W.leaf(x, z), k = L.n; L.mat(T.leaf, GREEN[(Math.round(x / 4.2) + 900) % 3]); L.wind = 0.15; for (const [a, b, c, u, v] of [[x - 0.35, y0 - 0.25, z, 0, 0.24], [x - 0.35, y1 - 0.25, z + 6.2, 3.7, 0.24], [x + 0.3, y1 + 1.35, z + 6.2, 3.7, 0.86], [x + 0.3, y0 + 1.35, z, 0, 0.86]]) L.v(a, b, c, -0.4, 0.86, 0.3, u, v, v > 0.5 ? 1 : 0.4); L.tri(k, k + 1, k + 2); L.tri(k, k + 2, k + 3); L.wind = 0; }
  // Střelecký island
  const c = Math.cos(ISLAND.rot), s = Math.sin(ISLAND.rot); for (let v = -84; v <= 84; v += 7.4) for (let u = -13; u <= 13; u += 8.6) { const x = ISLAND.x + (u + (R() - 0.5) * 4) * c - (v + (R() - 0.5) * 4) * s, z = ISLAND.z + (u) * s + (v + (R() - 0.5) * 4) * c; if (Math.abs(z - 297) < 15 || Math.hypot(u / 17, v / 88) > 1) continue; if (Math.abs(u) < 3 && R() < 0.5) continue; const h = 8 + R() * 4; tree(W.leaf(x, z), W.mid(x, z), x, terrain(x, z), z, h, h * 0.42, R, 1); }
}
const GREEN = [0x8c9a6c, 0x98a070, 0x849468];
const castleBox = (x, z) => inBox([SITES.castle[0], SITES.castle[1] - 6, 190, 62, SITES.castle[2]], x, z) || inBox([SITES.petrin[0], SITES.petrin[1], 14, 14, 0], x, z) || inBox([SITES.tower[0], SITES.tower[1], 18, 18, 0], x, z);
// ---------------------------------------------------------------- river life
function river(W) {
  const R = rng(3);
  const moor = [[-104, 196, 0], [-103, 96, 1], [-94, -78, 0], [-52, 575, 1], [-46, 706, 0], [340, -375, 1], [560, -381, 0], [-222, 470, 1]];
  for (const [x, z, k] of moor) { let bx = x, bz = z, best = -99; for (let a = 0; a < 40; a++) { const X = x - 14 + a * 0.7, d = riverSd(X, z); if (Math.abs(d + 9) < Math.abs(best + 9)) { best = d; bx = X; } } const e2 = 4, gx = riverSd(bx + e2, bz) - riverSd(bx - e2, bz), gz = riverSd(bx, bz + e2) - riverSd(bx, bz - e2), b = W.shell(bx, bz); if (z < -300) { bz = z + 0; for (let a = 0; a < 40; a++) if (riverSd(bx, z - 14 + a * 0.7) < -8) { bz = z - 14 + a * 0.7; } } b.frame(bx, 0, bz, Math.atan2(gz, gx)); steamer(b, k ? 27 : 34, k ? 0x2c5a80 : 0xa83228); }
  for (let i = 0; i < 9; i++) { const b = W.shell(-168, 250); b.frame(-170.5 + (i % 2) * 1.2, 0.02, 236 + i * 3.1 - 4, PI / 2 + (R() - 0.5) * 0.2); rowBoat(b, [0xc84038, 0xe8c060, 0x4878a0, 0xf4ecd8][i % 4]); }
  for (let i = 0; i < 12; i++) { const x = -140 + (R() - 0.5) * 80, z = -10 + R() * 420, b = W.shell(x, z); if (z<122 || riverSd(x, z) > -12 || Math.abs(z - 297) < 14 || Math.abs(z + 32) < 16) continue; b.frame(x, 0.02, z, R() * 6); rowBoat(b, [0xc84038, 0xe8c060, 0x4878a0, 0xf4ecd8][i % 4]); }
  { const b = W.shell(-170, 250); b.frame(-172, 0, 248, 0.1); b.mat(T.plain, 0xb08c68); b.box(3, 0.1, 0, 1.6, 0.25, 34); }
  // two weirs with a line of white water
  for (const [ax, az, bx, bz] of [[-262, 112, -98, 168], [-236, 452, -88, 402]]) { const L = Math.hypot(bx - ax, bz - az), n = Math.round(L / 6), ux = (bx - ax) / L, uz = (bz - az) / L; for (let i = 0; i < n; i++) { const s = i * L / n, t = (i + 1) * L / n, b = W.shell(ax + ux * s, az + uz * s), nx = uz, nz = -ux, P = (d, k, y) => [ax + ux * k + nx * d, y, az + uz * k + nz * d]; if (i > 1 && i < 4) continue; const j = () => (R() - 0.5) * 0.9; b.mat(T.sand, 0xb8a488, 0.6, 0.8); b.quad(...P(0, t, -0.4), ...P(0, s, -0.4), ...P(0.5, s, 0.42), ...P(0.5, t, 0.42)); b.quad(...P(0.5, t, 0.42), ...P(0.5, s, 0.42), ...P(1.4, s, 0.4), ...P(1.4, t, 0.4)); b.mat(T.plaster, 0xffffff, 1, 1); b.quad(...P(1.4, t, 0.38), ...P(1.4, s, 0.38), ...P(3.4 + j(), s, 0.05), ...P(3.4 + j(), t, 0.05)); b.mat(T.plaster, 0xdfe8ea); b.quad(...P(3.4, t, 0.05), ...P(3.4, s, 0.05), ...P(5.4 + j() * 2, s, 0.02), ...P(5.4 + j() * 2, t, 0.02)); } }
}
export function* buildProps(W) {
  // quick test whether a point lies inside a house plot
  const cells = new Map(); for (const l of W.lots) { const x = (l.p[0][0] + l.p[2][0]) / 2, z = (l.p[0][1] + l.p[2][1]) / 2, k = Math.floor(x / 24) * 1000 + Math.floor(z / 24); (cells.get(k) || cells.set(k, []).get(k)).push([x, z]); } W.lotAt = (x, z) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const c = cells.get((Math.floor(x / 24) + a) * 1000 + Math.floor(z / 24) + b); if (c) for (const p of c) if (Math.hypot(p[0] - x, p[1] - z) < 11.5) return true; } return false; };
  alongStreets(W); yield 0.3; ringRoad(W); yield 0.4; squares(W); river(W); buildRailway(W); yield 0.45; for (const p of woods(W)) yield 0.45 + p * 0.55;
  furnishCourts(W);
}
