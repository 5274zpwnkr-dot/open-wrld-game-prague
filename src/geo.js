// Small geometry builder. All static scenery uses one vertex format and one material,
// so a whole map tile can be drawn in a single call.
import * as THREE from 'three';
import { SIZE } from './layers.js';

export class Builder {
  constructor(cap = 256) {
    this.n = 0; this.m = 0; this.alloc(cap); this.idx = new Uint32Array(cap * 2);
    this.layer = 0; this.cr = this.cg = this.cb = 255; this.ao0 = 1; this.ao1 = 1; this.wind = 0; this.glow = 0; this.rb = 0;
    this.ox = this.oy = this.oz = 0; this.c = 1; this.s = 0; this.sc = 1; this.stack = [];
  }
  alloc(cap) {
    const g = (T, k, old) => { const a = new T(cap * k); if (old) a.set(old.subarray(0, this.n * k)); return a; };
    this.P = g(Float32Array, 3, this.P); this.N = g(Int8Array, 4, this.N); this.U = g(Float32Array, 2, this.U); this.C = g(Uint8Array, 4, this.C); this.L = g(Uint8Array, 4, this.L); this.cap = cap;
  }
  /** local frame: origin + heading (clockwise from north) + scale */
  frame(x = 0, y = 0, z = 0, heading = 0, scale = 1) { this.ox = x; this.oy = y; this.oz = z; this.c = Math.cos(heading); this.s = Math.sin(heading); this.sc = scale; return this; }
  push(x, y, z, heading = 0, scale = 1) {
    this.stack.push([this.ox, this.oy, this.oz, this.c, this.s, this.sc]); const k = this.sc, ch = Math.cos(heading), sh = Math.sin(heading);
    this.ox += (x * this.c - z * this.s) * k; this.oy += y * k; this.oz += (x * this.s + z * this.c) * k; const c = this.c * ch - this.s * sh, s = this.s * ch + this.c * sh; this.c = c; this.s = s; this.sc *= scale; return this;
  }
  pop() { [this.ox, this.oy, this.oz, this.c, this.s, this.sc] = this.stack.pop(); return this; }
  mat(layer, color, ao0 = 1, ao1 = 1) { this.layer = layer; if (color !== undefined) this.color(color); this.ao0 = ao0; this.ao1 = ao1; return this; }
  color(hex) { this.cr = hex >> 16 & 255; this.cg = hex >> 8 & 255; this.cb = hex & 255; return this; }
  v(x, y, z, nx, ny, nz, u, v, ao = 1) {
    if (this.n >= this.cap) this.alloc(this.cap * 2);
    const i = this.n++, p = i * 3, q = i * 4, k = this.sc, S = 1 / SIZE[this.layer];
    this.P[p] = this.ox + (x * this.c - z * this.s) * k; this.P[p + 1] = this.oy + y * k; this.P[p + 2] = this.oz + (x * this.s + z * this.c) * k;
    this.N[q] = (nx * this.c - nz * this.s) * 127; this.N[q + 1] = ny * 127; this.N[q + 2] = (nx * this.s + nz * this.c) * 127;
    this.U[i * 2] = u * S; this.U[i * 2 + 1] = v * S;
    this.C[q] = this.cr; this.C[q + 1] = this.cg; this.C[q + 2] = this.cb; this.C[q + 3] = ao * 255;
    this.L[q] = this.layer; this.L[q + 1] = this.wind * 255; this.L[q + 2] = this.glow * 255; this.L[q + 3] = this.rb * 255;
    return i;
  }
  tri(a, b, c) { if (this.m + 3 > this.idx.length) { const o = this.idx; this.idx = new Uint32Array(o.length * 2); this.idx.set(o); } this.idx[this.m++] = a; this.idx[this.m++] = b; this.idx[this.m++] = c; }
  /** take over everything another builder holds */
  absorb(b) {
    if (this.n + b.n > this.cap) this.alloc(this.n + b.n); if (this.m + b.m > this.idx.length) { const o = this.idx; this.idx = new Uint32Array(this.m + b.m); this.idx.set(o.subarray(0, this.m)); }
    for (const [a, k] of [['P', 3], ['N', 4], ['U', 2], ['C', 4], ['L', 4]]) this[a].set(b[a].subarray(0, b.n * k), this.n * k);
    for (let i = 0; i < b.m; i++) this.idx[this.m + i] = b.idx[i] + this.n;
    if (b.marks || this.keep) { this.marks ||= []; if (this.keep) this.marks.push(this.m); for (const k of b.marks || []) this.marks.push(k + this.m); this.keep = b.keep; } // where "keep in the distance" starts and stops
    this.n += b.n; this.m += b.m; return this;
  }
  /** flat quad, counter-clockwise from outside: a bottom-left, b bottom-right, c top-right, d top-left. uv in metres. */
  quad(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, u0 = 0, v0 = 0, u1, v1) {
    const e1x = cx - ax, e1y = cy - ay, e1z = cz - az, e2x = dx - bx, e2y = dy - by, e2z = dz - bz;
    let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    if (u1 === undefined) { u1 = u0 + Math.hypot(bx - ax, by - ay, bz - az); v1 = v0 + Math.hypot(dx - ax, dy - ay, dz - az); }
    const i = this.v(ax, ay, az, nx, ny, nz, u0, v0, this.ao0); this.v(bx, by, bz, nx, ny, nz, u1, v0, this.ao0); this.v(cx, cy, cz, nx, ny, nz, u1, v1, this.ao1); this.v(dx, dy, dz, nx, ny, nz, u0, v1, this.ao1);
    this.tri(i, i + 1, i + 2); this.tri(i, i + 2, i + 3); return i;
  }
  /** flat triangle */
  tri3(ax, ay, az, bx, by, bz, cx, cy, cz) {
    let nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay), ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az), nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const w = Math.hypot(bx - ax, by - ay, bz - az) || 1, ux = (bx - ax) / w, uy = (by - ay) / w, uz = (bz - az) / w, cu = (cx - ax) * ux + (cy - ay) * uy + (cz - az) * uz, cv = Math.sqrt(Math.max(0, (cx - ax) ** 2 + (cy - ay) ** 2 + (cz - az) ** 2 - cu * cu));
    const i = this.v(ax, ay, az, nx, ny, nz, 0, 0, this.ao0); this.v(bx, by, bz, nx, ny, nz, w, 0, this.ao0); this.v(cx, cy, cz, nx, ny, nz, cu, cv, this.ao1); this.tri(i, i + 1, i + 2);
  }
  /** upright wall from (ax,az) to (bx,bz); its outside is on the left when walking a→b... seen from outside a is on the left */
  wall(ax, az, bx, bz, y0, y1, u0 = 0, v0 = 0) { return this.quad(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y1, az, u0, v0); }
  /** box centred on (x,z) standing on y; faces string may leave out sides: 'nsewtb' */
  box(x, y, z, sx, sy, sz, faces = 'nsewt') {
    const a = x - sx / 2, b = x + sx / 2, c = z - sz / 2, d = z + sz / 2, t = y + sy;
    if (faces.includes('s')) this.quad(a, y, d, b, y, d, b, t, d, a, t, d); if (faces.includes('n')) this.quad(b, y, c, a, y, c, a, t, c, b, t, c);
    if (faces.includes('e')) this.quad(b, y, d, b, y, c, b, t, c, b, t, d); if (faces.includes('w')) this.quad(a, y, c, a, y, d, a, t, d, a, t, c);
    if (faces.includes('t')) { const o = this.ao0; this.ao0 = this.ao1; this.quad(a, t, d, b, t, d, b, t, c, a, t, c); this.ao0 = o; } if (faces.includes('b')) this.quad(a, y, c, b, y, c, b, y, d, a, y, d);
    return this;
  }
  /** surface of revolution. profile: [[r, y], ...] from bottom to top. flat = faceted shading */
  lathe(x, z, prof, seg = 12, flat = false, a0 = 0, a1 = Math.PI * 2, vs = 1) {
    let vv = 0;
    for (let i = 0; i < prof.length - 1; i++) {
      const [r0, y0] = prof[i], [r1, y1] = prof[i + 1], dl = Math.hypot(r1 - r0, y1 - y0); if (dl < 1e-6) continue;
      const nr = (y1 - y0) / dl, ny = (r0 - r1) / dl;
      // smooth normals between rings that belong to a curve
      const nrm = (k) => { const a = prof[Math.max(0, k - 1)], b = prof[Math.min(prof.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, (a[0] - b[0]) / l]; };
      const s0 = flat === 1 || flat === true ? [nr, ny] : (() => { const n = nrm(i); return n[0] * nr + n[1] * ny > 0.72 ? n : [nr, ny]; })(), s1 = flat === 1 || flat === true ? [nr, ny] : (() => { const n = nrm(i + 1); return n[0] * nr + n[1] * ny > 0.72 ? n : [nr, ny]; })();
      const f = t => i + t, ao = (t) => this.ao0 + (this.ao1 - this.ao0) * (f(t) / (prof.length - 1));
      if (flat) for (let k = 0; k < seg; k++) {
        const p = a0 + (a1 - a0) * k / seg, q = a0 + (a1 - a0) * (k + 1) / seg, m = (p + q) / 2, cp = Math.cos(p), sp = Math.sin(p), cq = Math.cos(q), sq = Math.sin(q), nx = Math.cos(m) * nr, nz = Math.sin(m) * nr, w = Math.abs(q - p), hw = Math.max(r0, r1) * w / 2;
        const i0 = this.v(x + cq * r0, y0, z + sq * r0, nx, ny, nz, hw - r0 * w / 2, vv, ao(0)); this.v(x + cp * r0, y0, z + sp * r0, nx, ny, nz, hw + r0 * w / 2, vv, ao(0)); this.v(x + cp * r1, y1, z + sp * r1, nx, ny, nz, hw + r1 * w / 2, vv + dl, ao(1)); this.v(x + cq * r1, y1, z + sq * r1, nx, ny, nz, hw - r1 * w / 2, vv + dl, ao(1));
        if (r0 > 1e-4) this.tri(i0, i0 + 1, i0 + 2); if (r1 > 1e-4) this.tri(i0, i0 + 2, i0 + 3);
      } else {
        const base = this.n, R = Math.max(r0, r1);
        for (let k = 0; k <= seg; k++) { const p = a0 + (a1 - a0) * k / seg, c = Math.cos(p), s = Math.sin(p), u = -(p - a0) * R; this.v(x + c * r0, y0, z + s * r0, c * s0[0], s0[1], s * s0[0], u, vv, ao(0)); this.v(x + c * r1, y1, z + s * r1, c * s1[0], s1[1], s * s1[0], u, vv + dl, ao(1)); }
        for (let k = 0; k < seg; k++) { const a = base + k * 2; if (r0 > 1e-4) this.tri(a + 2, a, a + 1); if (r1 > 1e-4) this.tri(a + 2, a + 1, a + 3); }
      }
      vv += dl;
    }
    return this;
  }
  /** pyramid / spire with n flat sides standing on y. rot in radians */
  spire(x, y, z, r, h, n = 4, rot = Math.PI / 4) { const p = Math.PI * 2 / n; return this.lathe(x, z, [[r, y], [0, y + h]], n, true, rot, rot + p * n); }
  /** hip or gable roof over a box. ov = overhang */
  gable(x, y, z, sx, sz, h, ov = 0.3, wallLayer = -1) {
    const a = x - sx / 2 - ov, b = x + sx / 2 + ov, c = z - sz / 2, d = z + sz / 2; // ridge along z
    this.quad(b, y, d, b, y, c, x, y + h, c, x, y + h, d); this.quad(a, y, c, a, y, d, x, y + h, d, x, y + h, c);
    const L = this.layer; if (wallLayer >= 0) this.layer = wallLayer; this.tri3(a, y, d, b, y, d, x, y + h, d); this.tri3(b, y, c, a, y, c, x, y + h, c); this.layer = L; return this;
  }
  hip(x, y, z, sx, sz, h, ov = 0.3, ridge = -1) {
    const a = x - sx / 2 - ov, b = x + sx / 2 + ov, c = z - sz / 2 - ov, d = z + sz / 2 + ov, t = y + h;
    if (sz >= sx) { const k = ridge >= 0 ? ridge / 2 : (sz - sx) / 2, e = z - k, f = z + k; this.quad(b, y, d, b, y, c, x, t, e, x, t, f); this.quad(a, y, c, a, y, d, x, t, f, x, t, e); this.tri3(a, y, d, b, y, d, x, t, f); this.tri3(b, y, c, a, y, c, x, t, e); }
    else { const k = ridge >= 0 ? ridge / 2 : (sx - sz) / 2, e = x - k, f = x + k; this.quad(a, y, d, b, y, d, f, t, z, e, t, z); this.quad(b, y, c, a, y, c, e, t, z, f, t, z); this.tri3(b, y, d, b, y, c, f, t, z); this.tri3(a, y, c, a, y, d, e, t, z); } return this;
  }
  /** thin square beam between two points (wires, poles, tracery) */
  beam(ax, ay, az, bx, by, bz, w, h = w) {
    let dx = bx - ax, dy = by - ay, dz = bz - az; const l = Math.hypot(dx, dy, dz); if (l < 1e-6) return this; dx /= l; dy /= l; dz /= l;
    let rx = -dz, ry = 0, rz = dx; const rl = Math.hypot(rx, rz); if (rl < 1e-3) { rx = 1; rz = 0; } else { rx /= rl; rz /= rl; }
    const ux = ry * dz - rz * dy, uy = rz * dx - rx * dz, uz = rx * dy - ry * dx, W = w / 2, H = h / 2;
    const c = (e, s, t) => [(e ? bx : ax) + rx * W * s + ux * H * t, (e ? by : ay) + ry * W * s + uy * H * t, (e ? bz : az) + rz * W * s + uz * H * t];
    for (const [s0, t0, s1, t1] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) { const p = c(0, s0, t0), q = c(0, s1, t1), r = c(1, s1, t1), o = c(1, s0, t0); this.quad(...o, ...r, ...q, ...p); }
    return this;
  }
  /** extrude a polygon [[x,z]..] (clockwise from above) */
  prism(poly, y0, y1, top = true) {
    let u = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); this.quad(b[0], y0, b[1], a[0], y0, a[1], a[0], y1, a[1], b[0], y1, b[1], u, 0, u + l, y1 - y0); u += l; }
    if (top) this.cap2(poly, y1); return this;
  }
  /** flat cap on a convex-ish polygon */
  cap2(poly, y, up = 1) { const b = this.n; for (const p of poly) this.v(p[0], y, p[1], 0, up, 0, p[0], -p[1], this.ao1); for (let i = 1; i < poly.length - 1; i++) up > 0 ? this.tri(b, b + i + 1, b + i) : this.tri(b, b + i, b + i + 1); return this; }

  /** Puts pieces that cannot be seen from far away at the end of the list and returns how many indices stay for the distant version. */
  sortFine() {
    const P = this.P, I = this.idx, out = new Uint32Array(this.m), marks = this.marks || []; let a = 0, z = this.m, k = 0, keep = false;
    for (let q = 0; q < this.m; q += 3) {
      while (k < marks.length && marks[k] <= q) { keep = !keep; k++; }
      const i = I[q] * 3, j = I[q + 1] * 3, l = I[q + 2] * 3, ax = P[j] - P[i], ay = P[j + 1] - P[i + 1], az = P[j + 2] - P[i + 2], bx = P[l] - P[i], by = P[l + 1] - P[i + 1], bz = P[l + 2] - P[i + 2], long = Math.sqrt(Math.max(ax * ax + ay * ay + az * az, bx * bx + by * by + bz * bz, (ax - bx) ** 2 + (ay - by) ** 2 + (az - bz) ** 2)), thin = Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) / (long || 1);
      if (keep ? thin < 0.16 || long < 0.8 : thin < 0.5 || long < 1.8) { z -= 3; out[z] = I[q]; out[z + 1] = I[q + 1]; out[z + 2] = I[q + 2]; } else { out[a++] = I[q]; out[a++] = I[q + 1]; out[a++] = I[q + 2]; }
    }
    this.idx = out; return a;
  }
  // Only for streamed buffers. Calculate the same bounds as Three in short
  // passes, so finishing a busy block also observes the frame time budget.
  *streamGeometry() {
    const p=this.P, end=this.n*3, batch=3*1024;
    const box=new THREE.Box3(), sphere=new THREE.Sphere();
    const lo=box.min, hi=box.max;
    for (let start=0;start<end;start+=batch) {
      const stop=Math.min(end,start+batch);
      for (let i=start;i<stop;i+=3) {
        const x=p[i], y=p[i+1], z=p[i+2];
        lo.x=Math.min(x,lo.x); lo.y=Math.min(y,lo.y); lo.z=Math.min(z,lo.z);
        hi.x=Math.max(x,hi.x); hi.y=Math.max(y,hi.y); hi.z=Math.max(z,hi.z);
      }
      yield;
    }
    const c=box.getCenter(sphere.center);
    let r2=0;
    for (let start=0;start<end;start+=batch) {
      const stop=Math.min(end,start+batch);
      for (let i=start;i<stop;i+=3) {
        const x=p[i]-c.x, y=p[i+1]-c.y, z=p[i+2]-c.z;
        r2=Math.max(r2,x*x+y*y+z*z);
      }
      yield;
    }
    sphere.radius=Math.sqrt(r2);
    return this.geometry(box,sphere);
  }
  geometry(box=null,sphere=null) {
    const g=new THREE.BufferGeometry(), n=this.n, free=function () { this.array=null; };
    const add=(name,a,k,norm)=>{
      // The builder gives up its arrays below. A view avoids copying every
      // vertex on the final streaming step. The GPU upload releases it.
      const data=box ? a.subarray(0,n*k) : a.slice(0,n*k);
      g.setAttribute(name,new THREE.BufferAttribute(data,k,norm));
    };
    add('position',this.P,3); add('normal',this.N,4,true); add('uv',this.U,2);
    add('aC',this.C,4,true); add('aL',this.L,4);
    const I=this.idx.subarray(0,this.m);
    g.setIndex(new THREE.BufferAttribute(n<65536 ? new Uint16Array(I) : box ? I : I.slice(),1));
    if (box) { g.boundingBox=box; g.boundingSphere=sphere; }
    else { g.computeBoundingSphere(); g.computeBoundingBox(); }
    if (g.boundingSphere.radius > 0) for (const k in g.attributes) g.attributes[k].onUpload(free), 0; g.index.onUpload(free);
    this.P = this.N = this.U = this.C = this.L = this.idx = null; return g;
  }
}
