// Builds the whole city step by step and keeps what the running game needs from it.
import * as THREE from 'three';
import { projectMirror } from './mirror.js';
import { terrainHeight, landmarkWalls } from './ground.js';
import { prepareDetail, updateDetail } from './detail.js';
import { Builder } from './geo.js';
import { T, LAYERS } from './layers.js';
import * as R from './roads.js';
import { buildField, findBlocks, sdAt } from './blocks.js';
import { makeLots } from './lots.js';
import { buildRoads, KERB } from './roadmesh.js';
import { ObstacleGrid } from './physics.js';
import { bakeLamps } from './atmosphere.js';
import { U, SUN_TAN, SUN_H, FIELD_SIZE, worldMaterial, foliageMaterial, leafDepthMaterial, skyMaterial, waterMaterial } from './shaders.js';
import { buildLayers, waterNoise, cloudTexture } from './textures.js';
import { onSetts } from './courts.js';
import { buildHouses } from './buildings.js';
import { buildFrontage, buildProps } from './props.js';
import { buildLandmarks, RESERVED } from './landmarks.js';
import { buildSignals } from './streetlife.js';
import { buildUnderground } from './underground.js';
import { buildBridges } from './bridges.js';
import { buildSkyline } from './skyline.js';

const BIG = 264, SMALL = 132, HUGE = 264;
export class World {
  constructor() {
    this.parkingTile = new Builder();
    this.tiles = { shell: new Map(), mid: new Map(), detail: new Map(), props: new Map(), leaf: new Map() };
    this.frustum = new THREE.Frustum();
    this.projection = new THREE.Matrix4();
    this.shadowRight = new THREE.Vector3();
    this.shadowUp = new THREE.Vector3();
    this.courts = []; this.freeRoam = true; this.obs = new ObstacleGrid(); this.group = new THREE.Group(); this.near = []; this.mirror = []; this.shells = []; this.farScale = 0.68; this.q = {}; this.count = null;
  }
  tile(kind, x, z, size) { const a = Math.floor((x + 1320) / size), b = Math.floor((z + 1320) / size), k = a * 100 + b, m = this.tiles[kind]; let t = m.get(k); if (!t) m.set(k, t = new Builder(1024)); if (kind === 'props' || kind === 'detail' || kind === 'mid') {
      const starts = t.starts ||= [];
      if (starts[starts.length-1] !== t.m) starts.push(t.m);
    }
    return t.frame(0, 0, 0, 0, 1); }
  shell(x, z) { const t = this.tile('shell', x, z, BIG); if (!t.keep !== !this.keep) { (t.marks ||= []).push(t.m); t.keep = this.keep; } return t; }
  detail(x, z) { return this.tile('detail', x, z, SMALL); }
  props(x, z) { return this.tile('props', x, z, SMALL); }
  leaf(x, z) { return this.tile('leaf', x, z, HUGE); }
  /** small things that may vanish beyond a few hundred metres: chimneys, dormers, kerbs, road paint, tree trunks */
  mid(x, z) { return this.tile('mid', x, z, BIG); }

  // ---- what the physics needs
  // The centre and every tyre must see the surface at their own position.
  // Keep the distance to the original street for the terrain blend.
  surfaceAt(x, z, q) {
    R.query(x, z, q);
    const distance = q.sd, e = q.edge >= 0 ? R.edges[q.edge] : null;
    q.cobble = q.plaza ? !q.plaza.garage : (e && (e.k === 'cobble' || e.k === 'bridge'));
    if (distance > 0 && onSetts(this.courts,x,z)) { q.sd = 0; q.cobble = true; }
    return distance;
  }
  query(x, z, q) { this.surfaceAt(x,z,q); return q; }
  height(x, z, q) {
    const distance = this.surfaceAt(x,z,q);
    if (distance > 0) {
      const ground = terrainHeight(this, x, z);
      if (distance >= 2) return ground;
      const road = q.y + (q.plaza || R.edges[q.edge]?.flush ? 0 : KERB);
      return road + (ground - road) * distance / 2;
    }
    const hole = this.holes[q.edge];
    if (hole && Math.abs(x - hole.x) < hole.radius) {
      const d = ((x - hole.x)**2 + (z - hole.z)**2) / (hole.radius**2);
      if (d < 1) return q.y - hole.depth * (1 - d)**2;
    }
    let s = q.rsd; if (s <= 0 || q.plaza || (q.edge >= 0 && (R.edges[q.edge].ring || R.edges[q.edge].flush))) return q.y;
    const f = 3.5, b = q.rsd2; if (s < f && b < f && b > 0) s = Math.min(s, f - Math.hypot(f - s, f - b)); return s <= 0 ? q.y : q.y + KERB * Math.min(1, s * 4);
  }
  /** is the line between two points blocked by houses or hills? */
  blocked(ax, ay, az, bx, by, bz) {
    if (!this.occ || R.isTunnel(ax, az) || R.isTunnel(bx, bz)) return false; const k = 512 / FIELD_SIZE, d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 5);
    for (let i = 1; i < n; i++) { const t = i / n, x = Math.floor((ax + (bx - ax) * t) * k + 256), z = Math.floor((az + (bz - az) * t) * k + 256); if (x < 0 || z < 0 || x > 511 || z > 511) continue; if (this.occ[z * 512 + x] / 10 > ay + (by - ay) * t + 0.6) return true; } return false;
  }
  obstacles(x, z, r, out) { return this.obs.find(x, z, r, out); }

  /** The build, in small steps. Yields [progress 0..1, label]. */
  * build(renderer) {
    for (const p of buildLayers(renderer, U)) yield [p * 0.16, 'Mixing the paint'];
    for (const p of buildField()) yield [0.16 + p * 0.12, 'Laying out the streets'];
    this.blocks = findBlocks(); yield [0.29, 'Laying out the streets'];
    buildRoads(this); yield [0.33, 'Paving the lanes'];
    for (const p of this.terrain()) yield [0.33 + p * 0.10, 'Raising the hills'];
    const { lots, gaps } = makeLots(this.blocks, RESERVED); this.lots = lots; this.gaps = gaps; yield [0.45, 'Building houses'];
    for (const p of buildHouses(this, lots)) yield [0.45 + p * 0.16, 'Building houses'];
    const starts = new Map(Array.from(this.tiles.shell.values(), b => [b, b.m]));
    this.keep = true; for (const p of buildLandmarks(this)) yield [0.61 + p * 0.08, 'Raising the towers'];
    landmarkWalls(this, starts);
    buildBridges(this); this.keep = false; buildUnderground(this); buildSignals(this); yield [0.70, 'Spanning the river'];
    for (const p of buildFrontage(this)) yield [0.70 + p * 0.04, 'Lighting the lamps'];
    for (const p of buildProps(this)) yield [0.74 + p * 0.06, 'Planting trees'];
    for (const p of this.bakeSun()) yield [0.80 + p * 0.07, 'Casting the shadows'];
    let clouds; { const it = cloudTexture(); let r = it.next(); while (!r.done) { yield [0.87 + r.value * 0.05, 'Painting the sky']; r = it.next(); } clouds = r.value; }
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 24), skyMaterial(clouds)); this.sky.frustumCulled = false; this.sky.renderOrder = 10; this.sky.layers.enable(1); this.sky.layers.enable(2);
    this.water(); yield [0.93, 'Filling the river'];
    for (const p of this.finish()) yield [0.93 + p * 0.06, 'Opening the city'];
  }

  * terrain() {
    const C = 12, n = Math.round(2640 / C), H = new Float32Array((n + 1) * (n + 1)), o = -1320, noise = R.noise;
    for (let j = 0; j <= n; j++) { for (let i = 0; i <= n; i++) H[j * (n + 1) + i] = R.terrain(o + i * C, o + j * C); if (j % 16 === 0) yield j / n * 0.8; }
    this.H = H; this.Hn = n; this.Hc = C;
    // where the ground is smooth and far from any road, four cells become one
    const big = this.coarse = new Uint8Array(n * n), at = (i, j) => H[j * (n + 1) + i]; for (let j = 0; j < n; j += 2) for (let i = 0; i < n; i += 2) { const x = o + (i + 1) * C, z = o + (j + 1) * C; const sd = sdAt(x, z); if (sd < 19 || Math.abs(z + 1130) < 60) continue; const tol = sd < 30 ? 0.2 : 1.1; const a = at(i, j), b = at(i + 2, j), c = at(i + 2, j + 2), d = at(i, j + 2); if (Math.min(a, b, c, d) < 1.5) continue; if (Math.max(Math.abs(at(i + 1, j) - (a + b) / 2), Math.abs(at(i + 2, j + 1) - (b + c) / 2), Math.abs(at(i + 1, j + 2) - (c + d) / 2), Math.abs(at(i, j + 1) - (a + d) / 2), Math.abs(at(i + 1, j + 1) - (a + b + c + d) / 4)) < tol) big[j * n + i] = 1; }
    for (let j = 0; j < n; j += 2) for (let i = 0; i < n; i += 2) if (big[j * n + i]) { const k = j * (n + 1) + i, w = n + 1; H[k + 1] = (H[k] + H[k + 2]) / 2; H[k + 2 * w + 1] = (H[k + 2 * w] + H[k + 2 * w + 2]) / 2; H[k + w] = (H[k] + H[k + 2 * w]) / 2; H[k + w + 2] = (H[k + 2] + H[k + 2 * w + 2]) / 2; }
    const nrm = (i, j) => { const a = H[j * (n + 1) + Math.max(0, i - 1)], b = H[j * (n + 1) + Math.min(n, i + 1)], c = H[Math.max(0, j - 1) * (n + 1) + i], d = H[Math.min(n, j + 1) * (n + 1) + i]; const x = (a - b) / (2 * C), z = (c - d) / (2 * C), l = Math.hypot(x, 1, z); return [x / l, 1 / l, z / l]; };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      if (big[(j & ~1) * n + (i & ~1)]) { if (i & 1 || j & 1) continue; } const m2 = big[(j & ~1) * n + (i & ~1)] ? 2 : 1, x = o + i * C, z = o + j * C, mx = x + C / 2, mz = z + C / 2; if (sdAt(mx, mz) < -9 && !(Math.abs(mz + 1130) < 30 && Math.abs(mx) < 444)) continue;
      const h = [H[j * (n + 1) + i], H[j * (n + 1) + i + m2], H[(j + m2) * (n + 1) + i + m2], H[(j + m2) * (n + 1) + i]]; if (Math.max(...h) < -2.5) continue;
      if (Math.abs(mz + 1130) < 26 && Math.abs(mx) < 456 && Math.abs(mx) > 444) continue; // tunnel mouths
      const city = Math.abs(mx - 180) < 640 && Math.abs(mz - 130) < 560 && mx > -160 || (mx < -160 && mx > -470 && mz > -300 && mz < 420), b = this.shell(mx, mz);
      b.mat(T.grass); const paved = city && Math.max(...h) < 26, tone = (x, y, z, up) => { if (paved) { b.cr = 158; b.cg = 146; b.cb = 128; return; } const nn = noise(x / 90, z / 90), n2 = noise(x / 23 + 5, z / 23), k = Math.min(1, Math.max(0, (0.86 - up) * 4)); b.cr = 84 + nn * 22 + n2 * 11 + k * 20; b.cg = 110 + nn * 14 + n2 * 8 + k * 2; b.cb = 78 + nn * 12 + k * 16; };
      const c2 = C * m2, P = [[i, j, x, z], [i + m2, j, x + c2, z], [i + m2, j + m2, x + c2, z + c2], [i, j + m2, x, z + c2]], k = b.n; P.forEach((p, q) => { const N = nrm(p[0], p[1]); tone(p[2], h[q], p[3], N[1]); b.v(p[2], h[q], p[3], N[0], N[1], N[2], p[2], p[3]); });
      if (Math.abs(h[0] - h[2]) < Math.abs(h[1] - h[3])) { b.tri(k, k + 3, k + 2); b.tri(k, k + 2, k + 1); } else { b.tri(k, k + 3, k + 1); b.tri(k + 1, k + 3, k + 2); }
    }
    yield 0.9;
    // the land beyond the ring road: coarse hills that fade into the haze
    const b = new Builder(4096), C2 = 90, m = 40; b.mat(T.grass); const h2 = (x, z) => R.terrain(x, z) - (Math.max(Math.abs(x), Math.abs(z)) < 1330 ? 1.5 : 0);
    for (let j = -m; j < m; j++) for (let i = -m; i < m; i++) {
      const S = v => Math.sign(v) * (Math.abs(v) <= 14 ? Math.abs(v) * 1320 / 14 : 1320 + (Math.abs(v) - 14) * C2 * (1 + (Math.abs(v) - 14) * 0.05)); if (i >= -14 && i < 14 && j >= -14 && j < 14) continue;
      const x0 = S(i), x1 = S(i + 1), z0 = S(j), z1 = S(j + 1), ns = noise(i / 3, j / 3); b.cr = 96 + ns * 34; b.cg = 112 + ns * 20; b.cb = 76 + ns * 14; const k = b.n;
      for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) { const e = 25, hx = h2(x - e, z) - h2(x + e, z), hz = h2(x, z - e) - h2(x, z + e), l = Math.hypot(hx, 50, hz); b.v(x, h2(x, z), z, hx / l, 50 / l, hz / l, x, z); } b.tri(k, k + 3, k + 2); b.tri(k, k + 2, k + 1);
    }
    buildSkyline(b);
    this.outer = b;
  }

  /** City-wide sun shadows: for every spot, the height below which it lies in shade. */
  * bakeSun() {
    const n = 2048, tx = FIELD_SIZE / n, H = new Float32Array(n * n).fill(-50); let c = 0; const all = [...this.tiles.shell.values(), this.parkingTile, this.outer];
    for (const b of all) {
      const P = b.P, I = b.idx;
      for (let i = 0; i < b.m; i += 3) {
        const a = I[i] * 3, d = I[i + 1] * 3, e = I[i + 2] * 3, ax = P[a] / tx + n / 2 - 0.5, az = P[a + 2] / tx + n / 2 - 0.5, bx = P[d] / tx + n / 2 - 0.5, bz = P[d + 2] / tx + n / 2 - 0.5, cx = P[e] / tx + n / 2 - 0.5, cz = P[e + 2] / tx + n / 2 - 0.5;
        const D = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(D) < 1e-3) continue;
        const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.25)), x1 = Math.min(n - 1, Math.floor(Math.max(ax, bx, cx) + 0.25)), z0 = Math.max(0, Math.ceil(Math.min(az, bz, cz) - 0.25)), z1 = Math.min(n - 1, Math.floor(Math.max(az, bz, cz) + 0.25));
        for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / D, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / D, w = 1 - u - v; if (u < -0.12 || v < -0.12 || w < -0.12) continue; const y = u * P[a + 1] + v * P[d + 1] + w * P[e + 1], k = z * n + x; if (y > H[k]) H[k] = y; }
      }
      if (++c % 12 === 0) yield c / all.length * 0.5;
    }
    // sweep away from the sun, column by column (the sun stands in the west-south-west)
    const Sh = new Float32Array(n * n).fill(-50), dz = SUN_H[1] / Math.abs(SUN_H[0]), drop = tx / Math.abs(SUN_H[0]) * SUN_TAN;
    for (let x = 1; x < n; x++) for (let z = 0; z < n; z++) {
      const f = z + dz, i = Math.min(n - 2, Math.max(0, Math.floor(f))), t = Math.min(1, Math.max(0, f - i)), a = Math.max(H[i * n + x - 1], Sh[i * n + x - 1]), b = Math.max(H[(i + 1) * n + x - 1], Sh[(i + 1) * n + x - 1]); Sh[z * n + x] = a * (1 - t) + b * t - drop;
    }
    { const m = 512, k = n / m, O = this.occ = new Int16Array(m * m); for (let z = 0; z < m; z++) for (let x = 0; x < m; x++) { let v = 1e9; for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) v = Math.min(v, H[(z * k + a) * n + x * k + b]); O[z * m + x] = v * 10; } }
    yield 0.75; const half = THREE.DataUtils.toHalfFloat, out = new Uint16Array(n * n); for (let i = 0; i < out.length; i++) out[i] = half(Math.max(-60, Sh[i])); this.shade = Sh;
    const mk = (d, s) => { const t = new THREE.DataTexture(d, s, s, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; }; U.uField.value = mk(out, n); yield 0.85;
    // blurred roof heights: how closed-in a place is
    const s = 512, r = n / s; let A = new Float32Array(s * s); for (let z = 0; z < s; z++) for (let x = 0; x < s; x++) { let v = 0; for (let j = 0; j < r; j++) for (let i = 0; i < r; i++) v += Math.max(0, H[(z * r + j) * n + x * r + i]); A[z * s + x] = v / (r * r); }
    for (let k = 0; k < 2; k++) for (const [ix, iz] of [[1, 0], [0, 1]]) { const B = new Float32Array(s * s); for (let z = 0; z < s; z++) for (let x = 0; x < s; x++) { let v = 0; for (let j = -2; j <= 2; j++) v += A[Math.min(s - 1, Math.max(0, z + iz * j)) * s + Math.min(s - 1, Math.max(0, x + ix * j))]; B[z * s + x] = v / 5; } A = B; }
    const o2 = new Uint16Array(s * s); for (let i = 0; i < o2.length; i++) o2[i] = half(A[i]); U.uBlur.value = mk(o2, s); this.H1 = null; yield 1;
  }
  /** Is this point in the sun? Used for the cars and the sun glare. */
  sunAt(x, y, z) { const n = 2048, i = Math.floor((x / FIELD_SIZE + 0.5) * n), j = Math.floor((z / FIELD_SIZE + 0.5) * n); if (i < 0 || j < 0 || i >= n || j >= n) return 1; const s = this.shade[j * n + i]; return Math.min(1, Math.max(0, (y - s + 0.6) / 1.2)); }

  water() {
    const pos = [], idx = [], C = 44; for (let j = -46; j < 46; j++) for (let i = -46; i < 46; i++) { const x = i * C, z = j * C; if (R.riverSd(x + C / 2, z + C / 2) > 46) continue; const k = pos.length / 3; pos.push(x, 0, z, x + C, 0, z, x + C, 0, z + C, x, 0, z + C); idx.push(k, k + 3, k + 2, k, k + 2, k + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeBoundingSphere();
    this.rt = new THREE.WebGLRenderTarget(768, 352, { type: THREE.UnsignedByteType, depthBuffer: true, generateMipmaps: false }); this.rm = new THREE.Matrix4(); this.rcam = new THREE.PerspectiveCamera(); this.rcam.layers.set(1);
    U.uMist.value = waterNoise();
    this.waterMesh = new THREE.Mesh(g, waterMaterial(U.uMist.value, this.rt.texture, this.rm)); this.waterMesh.frustumCulled = false; this.group.add(this.waterMesh);
  }
  /** neighbouring map tiles with little in them become one, which saves draw calls away from the centre */
  join() {
    const T = this.tiles.shell, busy = k => { const a = Math.floor(k / 100), b = k % 100; return nearRiver(a * BIG - 1320 + BIG / 2, b * BIG - 1320 + BIG / 2, BIG / 2 + 40); };
    const tryJoin = (keys, limit) => { const L = keys.filter(k => T.has(k)); if (L.length < 2 || L.some(busy) || L.reduce((n, k) => n + T.get(k).m / 3, 0) > limit) return false; const t = T.get(L[0]); for (const k of L.slice(1)) { t.absorb(T.get(k)); T.delete(k); } return true; };
    for (let a = 0; a < 12; a += 2) for (let b = 0; b < 12; b += 2) { const k = a * 100 + b; if (tryJoin([k, k + 1, k + 100, k + 101], 10500)) continue; tryJoin([k, k + 1], 8000); tryJoin([k + 100, k + 101], 8000); }
  }
  * finish() {
    const mats = { shell: worldMaterial(), leaf: foliageMaterial() }; mats.mid = mats.detail = mats.props = mats.shell; this.mats = mats; let i = 0; const total = this.tiles.shell.size + this.tiles.mid.size + this.tiles.detail.size + this.tiles.props.size + this.tiles.leaf.size;
    const add = (b, kind) => { if (!b.m) return; if (this.count) for (let q = 0; q < b.m; q += 3) { const k = kind + ':' + LAYERS[b.L[b.idx[q] * 4]]; this.count[k] = (this.count[k] || 0) + 1; if (kind === 'shell') { const T = this.byTile ||= new Map(), o = T.get(b) || {}; o[k] = (o[k] || 0) + 1; T.set(b, o); } } const coarse = kind === 'shell' && b !== this.outer ? b.sortFine() : 0, g = b.geometry(), m = new THREE.Mesh(g, mats[kind]); if (coarse) { m.userData.coarse = coarse; m.userData.skyline = b.skyline; m.userData.river = b.river; this.shells.push(m); } m.matrixAutoUpdate = false; const s = g.boundingSphere; Object.assign(m.userData, { x: s.center.x, z: s.center.z, r: s.radius }); if (this.byTile) m.userData.lay = this.byTile.get(b);
      if (b === this.parkingTile) m.layers.enable(4);
      if ((kind === 'shell' || kind === 'leaf') && nearRiver(s.center.x, s.center.z, kind === 'shell' ? BIG / 2 : HUGE / 2)) { m.layers.enable(1); const c = s.center; m.userData.mir = { x: c.x, z: c.z, r: s.radius, leaf: kind === 'leaf', far: kind === 'shell' && Math.abs(c.x + 590) < 160 && Math.abs(c.z + 290) < 130 }; this.mirror.push(m); } m.receiveShadow = true; if (kind === 'props' || kind === 'leaf') { m.castShadow = true; if (kind === 'leaf') m.customDepthMaterial = this.leafDepth ||= leafDepthMaterial(); }
      if (kind === 'detail' || kind === 'props' || kind === 'mid') { m.userData.detail = prepareDetail(g, b.starts, b.nearOnly); m.userData.far = kind === 'mid' ? 244 : kind === 'detail' ? 130 : 148; this.near.push(m); } else if (kind === 'leaf') { m.userData.leaf = true; this.near.push(m); } this.group.add(m); };
    add(this.parkingTile, 'shell');
    bakeLamps(this.tiles);
    this.join(); add(this.outer, 'shell');
    for (const kind of ['shell', 'mid', 'detail', 'props', 'leaf']) for (const b of this.tiles[kind].values()) { add(b, kind); if (++i % 10 === 0) yield i / total; }
    this.tiles = null; this.group.add(this.sky);
    const sun = new THREE.DirectionalLight(0xfff0d7, 4.65); sun.castShadow = true; sun.shadow.mapSize.set(1280, 1280); const c = sun.shadow.camera; c.left = c.bottom = -34; c.right = c.top = 34; c.near = 10; c.far = 220; sun.shadow.bias = -0.00038; sun.shadow.normalBias = 0.038; sun.shadow.radius = 1.85; c.layers.enable(5); sun.layers.enable(1); sun.layers.enable(3); this.sun = sun; this.group.add(sun, sun.target);
  }
  /** Per frame: hide fine detail far away, move the shadow box with the car. */
  update(cam, fx, fy, fz) {
    this.fx = fx; this.fy = fy; this.fz = fz;
    // Extreme landscape FOVs cover both river banks. Shorten the range of
    // small props before the frame is drawn, including the first frame after a jump.
    const wide = cam.fov * cam.aspect > 143;
    const bank = R.riverSd(cam.position.x,cam.position.z) < 120;
    const scale = Math.min(this.farScale, bank ? .45 : wide ? .48 : .56);
    const x = cam.position.x, z = cam.position.z; for (let i = 0; i < this.near.length; i++) { const m = this.near[i], u = m.userData; m.visible = Math.hypot(u.x - x, u.z - z) - u.r * 0.72 < (u.leaf ? 158 + 510 * scale : u.far * scale); }
    const near = 240 * Math.max(0.6, scale);
    // Long, flat tiles have oversized bounding spheres. Test their tighter
    // world-space boxes too, preserving nearby offscreen shadow casters.
    cam.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.projection.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    let tiles=0;
    for (const mesh of this.shells) {
      const u=mesh.userData, box=mesh.geometry.boundingBox;
      mesh.visible = this.frustum.intersectsBox(box);
      if (!mesh.visible) continue;
      tiles++;
      const far=box.distanceToPoint(cam.position)>380;
      const close=Math.hypot(u.x-x,u.z-z)-u.r*.7 <= near;
      mesh.geometry.setDrawRange(0, far ? u.skyline : close ? Infinity : u.coarse);
    }
    for (const mesh of this.near) {
      if (!mesh.visible) continue;
      const box = mesh.geometry.boundingBox;
      mesh.visible = this.frustum.intersectsBox(box) ||
        (mesh.castShadow && box.distanceToPoint(cam.position) < 70);
      const u = mesh.userData;
      if (mesh.visible && u.detail) {
        updateDetail(mesh.geometry, u.detail, x, z, u.far * scale);
        mesh.visible = mesh.geometry.drawRange.count > 0;
      }
    }
    // Leave room for the sky, water, car, traffic, weather, and finish
    // passes even on the first frame after a fast camera change. The most
    // distant vegetation goes first. Never cull road or building shells.
    for (const m of this.near) if (m.visible) tiles++;
    while (tiles>71) {
      let best=0, drop=null;
      for (const m of this.near) {
        if (!m.visible) continue;
        const distance=m.geometry.boundingBox.distanceToPoint(cam.position);
        if (distance>Math.max(56,best)) { drop=m; best=distance; }
      }
      if (!drop) break;
      drop.visible=false;
      tiles--;
    }
    // Snap in the sun camera's image plane. World x/z snapping still
    // moves diagonal shadows by fractions of a texel as the car drives.
    const s = this.sun, light = U.uSun.value, c = s.shadow.camera;
    const k = (c.right - c.left) / s.shadow.mapSize.x;
    const right = this.shadowRight.crossVectors(c.up, light).normalize();
    const up = this.shadowUp.crossVectors(light, right);
    const target = s.target.position.set(fx, fy, fz);
    const u = target.dot(right), v = target.dot(up);
    target.addScaledVector(right, Math.round(u/k)*k-u);
    target.addScaledVector(up, Math.round(v/k)*k-v);
    s.position.copy(target).addScaledVector(light, 110);
    this.sky.position.copy(cam.position);
  }
  riverNear(x, z) { return R.riverSd(x, z); }
  renderReflection(renderer, scene, cam) {
    const v = this.rcam;
    v.layers.set(cam.position.y > 38 || R.riverSd(cam.position.x,cam.position.z) > 110 ? 2 : 1);
    projectMirror(cam,v,this.rm,0);
    this.frustum.setFromProjectionMatrix(this.projection.multiplyMatrices(v.projectionMatrix, v.matrixWorldInverse));
    // A wide, fast chase view sees both banks at once. Keep the castle
    // and nearby facades, but omit distant foliage from the mirror pass.
    const wide = cam.fov * cam.aspect > 114;
    for (const m of this.mirror) {
      const u = m.userData.mir;
      const distance = Math.hypot(u.x - cam.position.x, u.z - cam.position.z) - u.r * 0.6;
      const range = u.leaf ? (wide ? 0 : 112) : (wide ? 125 : 240);
      m.visible = this.frustum.intersectsBox(m.geometry.boundingBox) &&
        (u.far || distance < range * this.farScale);
      if (m.userData.coarse) m.geometry.setDrawRange(0, wide ? m.userData.river : m.userData.coarse);
    }
    const au = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; U.uCam.value.copy(v.position); this.sky.position.copy(v.position); this.waterMesh.visible = false; renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(scene, v); renderer.setRenderTarget(null); for (const m of this.mirror) m.visible = true; this.update(cam, this.fx, this.fy, this.fz); this.waterMesh.visible = true; renderer.shadowMap.autoUpdate = au; this.sky.position.copy(cam.position);
  }
}
// tiles worth drawing in the river: the banks, and the castle on its hill
const nearRiver = (x, z, h) => { if (Math.abs(x + 590) < 160 && Math.abs(z + 290) < 130 && h < 200) return true; for (let a = -1; a <= 1; a += 0.5) for (let b = -1; b <= 1; b += 0.5) if (R.riverSd(x + a * h, z + b * h) < 32) return true; return false; };
