// The three cars. Bodies are lofted through cross-sections, details such as shut lines, grilles and
// lamps are painted from four sides, and one glossy material reflects the evening sky.
import * as THREE from 'three';
import { patch } from './shaders.js';
import { bodyDamage } from './damage.js';
import { paintCar } from './carpaint.js';

const PI = Math.PI, lerp = (a, b, t) => a + (b - a) * t;
// curves: [distance from the front bumper, value]
export const SHAPES = {
  golf: {
    fo: 0.86, W: 0.895, bowF: 0.319, bowR: 0.238, arch: 0.055, tyre: 0.225, flare: 0.012,
    w: [[0, 0.80], [0.03, 0.86], [0.1, 0.905], [0.25, 0.945], [0.5, 0.98], [0.9, 1], [1.5, 0.985], [2.3, 0.978], [3.1, 0.99], [3.5, 1], [3.85, 0.985], [4.08, 0.95], [4.22, 0.905], [4.29, 0.85]],
    yb: [[0, 0.27], [0.05, 0.21], [0.2, 0.17], [1, 0.16], [3.6, 0.17], [4.1, 0.21], [4.24, 0.225], [4.29, 0.26]],
    ys: [[0, 0.60], [0.03, 0.665], [0.1, 0.715], [0.3, 0.775], [0.8, 0.855], [1.3, 0.90], [2.5, 0.935], [3.5, 0.955], [4.05, 0.95], [4.2, 0.92], [4.26, 0.85], [4.29, 0.74]],
    yt: [[0, 0.625], [0.03, 0.70], [0.1, 0.765], [0.3, 0.845], [0.8, 0.935], [1.15, 0.985], [1.5, 0.99], [4.0, 0.99], [4.2, 0.96], [4.26, 0.88], [4.29, 0.76]],
    cab: { s0: 1.02, s1: 4.25, bowF: 0.30, bowR: 0.10, y: [[1.02, 0.94], [1.2, 1.045], [1.6, 1.26], [1.98, 1.415], [2.35, 1.462], [2.8, 1.468], [3.4, 1.442], [3.84, 1.401], [3.93, 1.375], [4.04, 1.22], [4.16, 1.03], [4.25, 0.89]], wc: [[1.02, 0.66], [1.4, 0.755], [2, 0.80], [3.3, 0.80], [3.9, 0.755], [4.25, 0.70]], wr: [[1.02, 0.60], [1.6, 0.60], [2.2, 0.585], [3.3, 0.585], [3.9, 0.55], [4.25, 0.60]] },
    rim: 'golf', caliper: 0xb51a1a, mirror: [1.62, 1.0, 0.86],
  },
  rs6: {
    fo: 0.94, W: 0.975, bowF: 0.30, bowR: 0.225, arch: 0.05, tyre: 0.285, flare: 0.026,
    w: [[0, 0.84], [0.03, 0.89], [0.1, 0.925], [0.25, 0.955], [0.55, 0.985], [0.95, 1], [1.4, 0.972], [2.4, 0.945], [3.3, 0.965], [3.87, 1], [4.3, 0.985], [4.7, 0.945], [4.9, 0.90], [5, 0.85]],
    yb: [[0, 0.25], [0.05, 0.19], [0.2, 0.155], [1, 0.15], [4.2, 0.16], [4.75, 0.2], [4.92, 0.215], [5, 0.25]],
    ys: [[0, 0.61], [0.03, 0.69], [0.1, 0.745], [0.3, 0.80], [0.95, 0.875], [1.5, 0.905], [2.8, 0.935], [3.9, 0.965], [4.6, 0.955], [4.85, 0.935], [4.95, 0.87], [5, 0.76]],
    yt: [[0, 0.63], [0.03, 0.72], [0.1, 0.79], [0.3, 0.855], [0.95, 0.935], [1.4, 0.985], [1.8, 0.99], [4.6, 0.985], [4.85, 0.965], [4.95, 0.89], [5, 0.78]],
    cab: { s0: 1.22, s1: 4.88, bowF: 0.32, bowR: 0.10, y: [[1.22, 0.93], [1.42, 1.04], [1.9, 1.25], [2.32, 1.392], [2.75, 1.445], [3.2, 1.452], [4.0, 1.407], [4.42, 1.364], [4.52, 1.335], [4.66, 1.17], [4.78, 1.03], [4.88, 0.91]], wc: [[1.22, 0.70], [1.7, 0.80], [2.4, 0.835], [3.8, 0.835], [4.5, 0.79], [4.88, 0.74]], wr: [[1.22, 0.63], [1.9, 0.63], [2.6, 0.61], [3.8, 0.60], [4.5, 0.565], [4.88, 0.62]] },
    rim: 'rs6', caliper: 0x26282b, mirror: [1.92, 1.0, 0.90],
  },
  gt3: {
    fo: 1.0, W: 0.925, bowF: 0.385, bowR: 0.284, arch: 0.045, tyre: 0.29, flare: 0.014, sh: 0.86,
    w: [[0, 0.74], [0.03, 0.80], [0.1, 0.855], [0.25, 0.90], [0.5, 0.938], [1.0, 0.962], [1.5, 0.94], [2.2, 0.932], [2.8, 0.96], [3.3, 0.995], [3.6, 1], [4.0, 0.975], [4.3, 0.93], [4.48, 0.87], [4.56, 0.80]],
    yb: [[0, 0.20], [0.05, 0.155], [0.2, 0.13], [1, 0.125], [3.7, 0.135], [4.25, 0.18], [4.48, 0.185], [4.56, 0.225]],
    ys: [[0, 0.46], [0.03, 0.525], [0.1, 0.59], [0.25, 0.675], [0.5, 0.765], [0.95, 0.845], [1.4, 0.86], [2.1, 0.855], [2.8, 0.885], [3.4, 0.925], [3.8, 0.905], [4.2, 0.835], [4.42, 0.755], [4.52, 0.66], [4.56, 0.56]],
    yt: [[0, 0.47], [0.03, 0.525], [0.1, 0.575], [0.25, 0.635], [0.5, 0.70], [0.95, 0.775], [1.35, 0.845], [1.7, 0.87], [3.4, 0.90], [3.8, 0.895], [4.2, 0.845], [4.42, 0.77], [4.52, 0.68], [4.56, 0.575]],
    cab: { s0: 1.18, s1: 4.32, bowF: 0.38, bowR: 0.12, y: [[1.18, 0.80], [1.34, 0.90], [1.72, 1.095], [2.05, 1.215], [2.38, 1.262], [2.7, 1.258], [3.05, 1.205], [3.45, 1.095], [3.85, 0.965], [4.15, 0.868], [4.32, 0.80]], wc: [[1.18, 0.62], [1.6, 0.725], [2.2, 0.765], [2.9, 0.745], [3.5, 0.66], [4.0, 0.56], [4.32, 0.50]], wr: [[1.18, 0.55], [1.7, 0.54], [2.3, 0.515], [2.9, 0.49], [3.5, 0.45], [4.0, 0.42], [4.32, 0.42]] },
    rim: 'gt3', caliper: 0xd8a818, mirror: [1.72, 0.945, 0.83],
  },
};
export const PAINTS = {
  golf: [{ id: 'white', name: 'White', show: '#f3f1ec', color: 0xc9ccd0, metal: 0 }, { id: 'red', name: 'Red', show: '#c5141b', color: 0x9c1218, metal: 0.25 }],
  rs6: [{ id: 'nardo', name: 'Nardo Grey', show: '#8b8f93', color: 0x5e676f, metal: 0 }, { id: 'blue', name: 'Metallic blue', show: '#1d3f78', color: 0x0e2342, metal: 0.62 }],
  gt3: [{ id: 'guards', name: 'Guards Red', show: '#d8201a', color: 0xac1610, metal: 0 }, { id: 'silver', name: 'GT Silver', show: '#b9bec4', color: 0x9aa2aa, metal: 0.85 }],
};
/** smooth curve through [s, v] keys */
export function curve(K, s) {
  if (s <= K[0][0]) return K[0][1]; const n = K.length; if (s >= K[n - 1][0]) return K[n - 1][1]; let i = 0; while (K[i + 1][0] < s) i++;
  const m = j => { if (j <= 0 || j >= n - 1) return j <= 0 ? (K[1][1] - K[0][1]) / (K[1][0] - K[0][0]) : (K[n - 1][1] - K[n - 2][1]) / (K[n - 1][0] - K[n - 2][0]); const a = (K[j][1] - K[j - 1][1]) / (K[j][0] - K[j - 1][0]), b = (K[j + 1][1] - K[j][1]) / (K[j + 1][0] - K[j][0]); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
  const h = K[i + 1][0] - K[i][0], t = (s - K[i][0]) / h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * K[i][1] + (t3 - 2 * t2 + t) * h * m(i) + (3 * t2 - 2 * t3) * K[i + 1][1] + (t3 - t2) * h * m(i + 1);
}
function smoothLine(P, sub) { const out = [], n = P.length, g = i => i < 0 ? P[0] : i >= n ? [-P[2 * n - 2 - i][0], P[2 * n - 2 - i][1]] : P[i]; for (let i = 0; i < n - 1; i++) for (let k = 0; k < sub; k++) { const t = k / sub, a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), f = q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t); out.push([f(0), f(1)]); } out.push(P[n - 1]); return out; }

/** little mesh collector. kind: 0 paint with painted details, 1 matt, 2 metal/gloss, 3 brake light, 4 plain paint, 5 white light, 6 glass */
class Mesh {
  constructor() { this.p = []; this.c = []; this.k = []; this.i = []; this.s = []; this.side = null; }
  v(x, y, z, col, kind) { this.p.push(x, y, z); this.c.push((col >> 16 & 255) / 255, (col >> 8 & 255) / 255, (col & 255) / 255); this.k.push(kind); this.s.push(-1); return this.p.length / 3 - 1; }
  grid(rows, col, kind, flip = false) { const b = this.p.length / 3, m = rows[0].length; for (const r of rows) r.forEach((q, j) => { this.v(q[0], q[1], q[2], col, kind); if (this.side) this.s[this.s.length - 1] = this.side(j); }); for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < m - 1; j++) { const a = b + i * m + j, c = a + 1, d = a + m, e = d + 1; flip ? this.i.push(a, d, c, c, d, e) : this.i.push(a, c, d, c, e, d); } }
  box(x, y, z, sx, sy, sz, col, kind, tw = 1, td = 1) { // tw/td: taper of the top
    const X = sx / 2, Y = sy / 2, Z = sz / 2, P = [[-X, -Y, Z], [X, -Y, Z], [X * tw, Y, Z * td], [-X * tw, Y, Z * td], [X, -Y, -Z], [-X, -Y, -Z], [-X * tw, Y, -Z * td], [X * tw, Y, -Z * td]].map(p => [p[0] + x, p[1] + y, p[2] + z]);
    for (const f of [[0, 1, 2, 3], [4, 5, 6, 7], [1, 4, 7, 2], [5, 0, 3, 6], [3, 2, 7, 6], [5, 4, 1, 0]]) { const b = f.map(i => this.v(...P[i], col, kind)); this.i.push(b[0], b[1], b[2], b[0], b[2], b[3]); } }
  /** ring profile [[radius, offset along the axis]...] around an axis through (x, y, z) */
  turn(x, y, z, axis, prof, n, col, kind, { a0 = 0, a1 = PI * 2, ry = 1, hard = false } = {}) {
    const A = axis === 'x' ? (a, r, o) => [x + o, y + Math.sin(a) * r * ry, z + Math.cos(a) * r] : (a, r, o) => [x + Math.cos(a) * r, y + Math.sin(a) * r * ry, z + o];
    for (let k = 0; k < prof.length - 1; k++) { if (!hard && k) continue; const pr = hard ? [prof[k], prof[k + 1]] : prof; this.grid(pr.map(([r, o]) => Array.from({ length: n + 1 }, (_, j) => A(a0 + (a1 - a0) * j / n, r, o))), col, kind, axis === 'x'); } }
  geometry() {
    const g = new THREE.BufferGeometry(), n = this.p.length / 3, N = new Float32Array(n * 3), P = this.p, I = this.i;
    for (let q = 0; q < I.length; q += 3) { const a = I[q] * 3, b = I[q + 1] * 3, c = I[q + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const i of [a, b, c]) { N[i] += x; N[i + 1] += y; N[i + 2] += z; } }
    // share normals between touching painted pieces so that the body has no visible seams
    const map = new Map(); for (let i = 0; i < n; i++) if (this.k[i] === 0) { const k = `${Math.round(P[i * 3] * 2000)},${Math.round(P[i * 3 + 1] * 2000)},${Math.round(P[i * 3 + 2] * 2000)}`; const l = map.get(k); l ? l.push(i) : map.set(k, [i]); }
    for (const l of map.values()) if (l.length > 1) { let x = 0, y = 0, z = 0; for (const i of l) { x += N[i * 3]; y += N[i * 3 + 1]; z += N[i * 3 + 2]; } for (const i of l) { N[i * 3] = x; N[i * 3 + 1] = y; N[i * 3 + 2] = z; } }
    for (let i = 0; i < n; i++) { const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; N[i * 3] /= l; N[i * 3 + 1] /= l; N[i * 3 + 2] /= l; }
    g.setAttribute('aDent', new THREE.BufferAttribute(new Float32Array(4*n),4));
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aKind', new THREE.Float32BufferAttribute(this.k, 1)); g.setAttribute('aSide', new THREE.Float32BufferAttribute(this.s, 1)); g.setIndex(I); g.computeBoundingSphere(); return g;
  }
}
// ---------------------------------------------------------------- material
const VERT = 'attribute vec4 aDent; varying float vWear; attribute vec3 aCol; attribute float aKind; attribute float aSide; varying float vSide; varying vec3 vCol; flat varying float vKind; varying vec3 vLP; varying vec3 vLN; varying vec3 vRay;';
const FRAG = /* glsl */`varying float vSide; varying vec3 vCol; flat varying float vKind; varying vec3 vLP; varying vec3 vLN; varying vec3 vRay; uniform sampler2D tOv; uniform vec3 uPaint; uniform float uMetal; uniform float uBrake; uniform float uReverse; varying float vWear; uniform vec4 uW; uniform vec4 uDim;
// Look through the tinted windows along the actual local view direction.
// Rounded head restraints sit behind each window, without a transparency pass.
float seatShadow(vec3 ray, vec3 centre) {
  vec3 p=(vLP-centre)*vec3(6.,7.,9.), d=normalize(ray*vec3(6.,7.,9.));
  vec3 gap=abs(p-d*min(dot(p,d),0.));
  vec3 q=max(gap-vec3(.48,.43,.32),0.);
  float rest=1.-smoothstep(.37,.59,length(q));
  // The broader seat back rises to join the restraint.
  p.y+=2.32;
  gap=abs(p-d*min(dot(p,d),0.));
  q=max(gap-vec3(.86,1.08,.24),0.);
  return max(rest,1.-smoothstep(.35,.68,length(q)));
}
float interior(vec3 ray) {
  float coupe=step(.96,uW.x), wagon=step(4.8,uDim.w);
  vec3 head=vec3(.365,1.14-.148*coupe,uDim.x+2.35+.24*wagon);
  float mask=max(seatShadow(ray,head),seatShadow(ray,head*vec3(-1.,1.,1.)));
  if(coupe<.5) {
    head+=vec3(.016,-.05,.97);
    mask=max(mask,max(seatShadow(ray,head),seatShadow(ray,head*vec3(-1.,1.,1.))));
  }
  return mask;
}
// what the paint mirrors: sky above, a hazy skyline all around, dark road below
vec3 mirror( vec3 d ) {
  float tun = step( abs( vWP.x ), 455.0 ) * step( abs( vWP.z + 1130.0 ), 15.0 ); if ( tun > 0.5 ) { float l = smoothstep( 0.55, 0.7, d.y ) * smoothstep( 0.2, 0.0, abs( abs( d.z ) - 0.45 ) ) * step( 0.42, fract( ( vWP.x + d.x / max( d.y, 0.2 ) * 6.0 ) / 12.0 ) ); return mix( vec3( 0.10, 0.08, 0.06 ), vec3( 0.42, 0.32, 0.22 ), smoothstep( -0.2, 0.3, d.y ) ) + vec3( 5.0, 4.0, 2.8 ) * l; }
  // A low skyline in the clear coat. The reflected buildings move with
  // the view ray and have soft edges to avoid flicker at driving speed.
  float a=atan(d.z,d.x);
  float phase=a*12.+dot(vWP.xz,vec2(.085,.062));
  float lot=fract(phase), seed=.5+.5*sin(phase*1.71);
  float h=.145+.15*seed+.055*(1.-abs(2.*lot-1.));
  float city=1.-smoothstep(h-.027,h+.026,d.y);
  float sunFacing=.5-.5*dot(normalize(d.xz+.0001),normalize(uSun.xz+.0001));
  float fill=.19+.81*max(uDay,uShowroom);
  vec3 wall=mix(vec3(.13,.16,.22),vec3(.85,.66,.47),sunFacing)*(.68+.5*seed);
  float panes=.5+.5*cos(phase*12.566)*sin(d.y*71.);
  wall*=1.-.36*panes;
  wall+=vec3(.55,.28,.09)*uLamps*panes*step(.6,seed);
  vec3 sky=skyBase(vec3(d.x,max(d.y,0.),d.z));
  vec3 cityLight=mix(sky,wall*fill,city*.81);
  vec3 road=mix(vec3(.028,.03,.036),vec3(.15,.14,.135),smoothstep(-.44,-.095,d.y));
  return mix(road*fill,cityLight,smoothstep(-.125,.012,d.y));
}
`;
const PRE = /* glsl */`
  float kind = vKind; vec3 base = vCol * vCol, ln = normalize( vLN ); float gloss = 1.0, metal = 0.0, pane = 0.0; vec3 glow = vec3( 0.0 );
  if ( kind < 0.5 || ( kind > 3.5 && kind < 4.5 ) ) { base = uPaint * vec3( 0.86, 1.0, 1.30 ); metal = uMetal; }
  if ( kind < 0.5 ) {
    float s = vLP.z - uDim.x; if ( abs( vLP.x ) > uDim.z * 0.5 && min( length( vec2( s - uW.x, vLP.y - uW.z ) ), length( vec2( s - uW.y, vLP.y - uW.z ) ) ) < uW.w ) discard;
    vec2 uvS = vec2( s / 5.2, vLP.y / 1.6 ), uvT = vec2( s / 5.2, vLP.x / 2.1 + 0.5 ), uvF = vec2( 0.5 - sign( ln.z ) * -1.0 * vLP.x / 2.1, vLP.y / 1.6 ), dx, dy, o; vec2 uv; float side = abs( ln.z );
    bool cab = vSide > -0.5, top = cab ? vSide < 0.5 : ( ln.y > 0.80 || abs( ln.x ) < 0.42 ), face = side > 0.56 && side > abs( ln.x ) && ( ! cab || ln.z > 0.0 );
    if ( face ) { uv = uvF; o = ln.z < 0.0 ? vec2( 0.5, 0.5 ) : vec2( 0.5, 0.0 ); } else if ( top ) { uv = uvT; o = vec2( 0.0, 0.0 ); } else { uv = uvS; o = vec2( 0.0, 0.5 ); }
    vec2 gS = max( abs( dFdx( vec2( vLP.z, vLP.y ) ) ), abs( dFdy( vec2( vLP.z, vLP.y ) ) ) ); float px = max( max( length( dFdx( vLP ) ), length( dFdy( vLP ) ) ), 1e-5 ); vec2 g = face ? vec2( px / 2.1, px / 1.6 ) : vec2( px / 5.2, px / 1.8 );
    vec4 ov = textureGrad( tOv, clamp( uv, 0.004, 0.996 ) * 0.5 + o, vec2( g.x * 0.5, 0.0 ), vec2( 0.0, g.y * 0.5 ) ); vec3 oc = ov.rgb / max( ov.a, 0.02 ); vec3 ol = pow( clamp( oc, 0.0, 1.0 ), vec3( 2.2 ) );
    base = mix( base, ol, ov.a ); metal *= 1.0 - ov.a; float glass = smoothstep( 0.010, 0.030, oc.b - oc.r ) * step( oc.r, 0.3 ); gloss = mix( 1.0, max( glass, 0.12 ), ov.a );
    if (cab) {
      pane = glass*ov.a;
      // Sky tint fades into the shadow of the dashboard at the bottom.
      base += vec3(.006,.009,.012)*smoothstep(.91,1.39,vLP.y)*pane;
    }
    if ( side > 0.5 || ln.y < 0.8 ) { float red = ov.a * smoothstep( 0.55, 0.8, oc.r ) * smoothstep( 0.30, 0.12, oc.g ) * step( uDim.w * 0.72, s ); glow += vec3( 1.0, 0.035, 0.015 ) * red * max(.38*uLamps,uBrake); }
    if ( s < uDim.w * 0.25 ) glow += vec3( 2.4, 2.3, 2.1 ) * ov.a * smoothstep( 0.95, 0.99, min( oc.r, min( oc.g, oc.b ) ) );
  } else if ( kind < 1.5 ) gloss = 0.08; else if ( kind < 2.5 ) { gloss = 0.55; metal = 0.7; } else if ( kind < 3.5 ) glow = vec3( 1.0, 0.035, 0.015 ) * max(.38*uLamps,uBrake); else if ( kind > 4.5 && kind < 5.5 ) glow = vec3( 2.6, 2.5, 2.3 ); else if ( kind > 5.5 ) gloss = 1.0;
  if (kind > 6.5) glow=vec3(2.4,2.4,1.9)*uReverse;
  if (vWear > .015) {
    // Layer scratches across the dent on the original, undeformed surface.
    float along = vLP.x + vLP.z*.83;
    float grain = sin(49.0*along + 5.0*sin(28.0*vLP.y));
    float stripe = sin(vLP.y*104.0 + along*9.0 + .6*sin(14.0*along));
    float scratch = smoothstep(.84,1.1,stripe+.24*grain)*smoothstep(.11,.64,vWear);
    float broken = smoothstep(.23,.72,vWear+.07*grain);
    base = mix(base,vec3(.039,.032,.030),broken*.59);
    base = mix(base,vec3(.27,.26,.24),scratch*.54);
    gloss *= 1.0-.85*vWear;
    metal *= 1.0-vWear;
    glow *= 1.0-broken;
  }
  diffuseColor.rgb = base * ( 1.0 - 0.55 * metal );
`;
const POST = /* glsl */`
  { vec3 vd = normalize( vWP - uCam ); float nv = max( dot( - vd, wN ), 0.0 ), fr = 0.045 + 0.70 * pow( 1.0 - nv, 4.5 ); vec3 rf = reflect( vd, wN ), mr = mirror( rf ); float vis = uDirect * fieldSun( vWP + vec3( 0.0, 0.6, 0.0 ), vec3( 0.0 ), 0.0 ) * ( 1.0 - step( abs( vWP.x ), 455.0 ) * step( abs( vWP.z + 1130.0 ), 15.0 ) );
    float coat=(kind<.5 || abs(kind-4.)<.1) ? 1. : 0.;
    fr += .045*coat*(1.-.55*nv);
    if(pane>.025) {
      float seat=interior(normalize(vRay));
      float tint=smoothstep(.81,1.25,vLP.y);
      fr = mix(fr,.07+.155*pow(1.-nv,3.),pane);
      outgoingLight+=vec3(.034,.054,.068)*tint*pane*(1.-.84*seat)*(.22+.78*max(uDay,uShowroom));
      outgoingLight*=1.-seat*.60*pane;
      mr=mix(mr,mr.bgr*.16+mr*.54,pane);
    }
    float rs = max( dot( rf, uSun ), 0.0 ); outgoingLight = outgoingLight * ( 1.0 - fr * gloss ) + mr * fr * gloss; outgoingLight += mr * base * metal * 1.15 * ( 0.35 + 0.65 * nv ) + base * metal * vec3( 3.2, 2.3, 1.4 ) * pow( rs, 9.0 ) * vis;
    outgoingLight += vec3( 26.0, 17.0, 9.0 ) * pow( rs, 520.0 ) * vis * gloss + vec3( 1.6, 1.0, 0.5 ) * pow( rs, 40.0 ) * vis * gloss * 0.5; outgoingLight *= mix( 0.62, 1.0, smoothstep( 0.05, 0.42, vLP.y ) ); outgoingLight += glow*(1.+.67*max(uLamps,uBeamOn));
    outgoingLight += coat*gloss*mr*(.034+.06*metal)*(1.-.8*pane)*smoothstep(-.22,.11,wN.y);
    outgoingLight+=base*(.4+.68*max(0.,wN.y))*uShowroom*(1.-uDirect);
  }
`;
function carMaterial(u) {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff }); m.userData.tweak = sh => { Object.assign(sh.uniforms, u); };
  // the detail lookup has to run before lighting, so it takes the place of the colour map
  const orig = patch(m, { key: 'car', ao: '1.0', bias: '1.2', vert: VERT, vertMain: 'vCol = aCol; vKind = aKind; vSide = aSide; vWear = aDent.w; vLP = position - aDent.xyz; vLN = normal; vRay = ( (modelMatrix*vec4(position,1.)).xyz-cameraPosition ) * mat3(modelMatrix);', frag: FRAG, post: POST }), f = orig.onBeforeCompile; m.onBeforeCompile = sh => { f(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', PRE); }; return m;
}
// ---------------------------------------------------------------- body
// Project raised trim onto the actual triangulated bumper instead of
// floating a straight bar across the corners. Only used at car creation.
function lenses(M,id,W,zf,len) {
  const pos=M.p, idx=M.i, end=idx.length;
  const gt=id==='gt3', wagon=id==='rs6';
  for(const rear of [true,false]) {
    const face=rear ? 1 : -1, origin=zf+(rear ? len : 0);
    const triangles=[];
    for(let i=0;i<end;i+=3) {
      const a=3*idx[i], b=3*idx[i+1], c=3*idx[i+2];
      if((origin-pos[a+2])*face>.72) continue;
      const x=pos[a], y=pos[a+1], z=pos[a+2];
      const u=pos[b]-x, v=pos[b+1]-y, r=pos[c]-x, t=pos[c+1]-y;
      const det=u*t-r*v;
      if(det*face<1e-8) continue;
      triangles.push({x,y,z,u,v,r,t,det,dz:pos[b+2]-z,ez:pos[c+2]-z});
    }
    function project(x,y,depth) {
      let best=-.72;
      for(const q of triangles) {
        const a=x-q.x, b=y-q.y, u=(a*q.t-b*q.r)/q.det;
        if (u<-.00001 || u>1.00001) continue;
        const v=(b*q.u-a*q.v)/q.det;
        if(v<-.00001 || u+v>1.00001) continue;
        best=Math.max(best,(q.z+q.dz*u+q.ez*v-origin)*face);
      }
      return [x,y,origin+face*(best+depth)];
    }
    // A convex smoked bezel with a separate illuminated light guide.
    function band(sign,start,finish,y,rise,h,col,kind,depth,bevel) {
      const rows=bevel ? [[-.5,0],[-.35,.007],[.27,.009],[.5,0]] : [[-.5,0],[.5,0]];
      M.grid(rows.map(([v,d])=>Array.from({length:13},(_,i)=>{
        const t=i/12, x=lerp(start,finish,t);
        return project(x*sign,y+rise*t*t+h*v*(.75+.25*Math.sin(t*PI)),depth+d);
      })),col,kind,face!==sign);
    }
    if(rear) {
      const y=gt?.689:wagon?.862:.849, start=gt?.385:wagon?.46:.407, finish=W*(gt?.86:.865);
      for(const sign of [-1,1]) {
        band(sign,start,finish,y,-.012,gt?.086:.123,0x510e14,6,.007,true);
        band(sign,start+.024,finish-.009,y-.014,-.006,.029,0xe52323,3,.023,false);
        if(!gt) {
          if(wagon) {
            for(let i=0;i<7;i++) {
              const x=start+.045+i*.049;
              M.grid([0,.045].map(v=>[0,.024].map(d=>project(sign*(x+d+v*.45),y+v,.024))),0xda1320,3,sign<0);
            }
          } else band(sign,.55,finish-.012,y+.031,-.013,.018,0xf42121,3,.023,false);
        }
      }
      if(gt) band(1,-.417,.417,y-.014,0,.019,0xe3181c,3,.011,false);
    } else if(!gt) {
      for(const sign of [-1,1]) {
        const a=wagon?.556:.395;
        band(sign,a,W*.865,.668,.021,.104,0x192331,6,.008,true);
        band(sign,a+.019,W*.84,.688,.022,.016,0xe8f5ff,5,.023,false);
        for(const x of [a+.069,a+.147])
          band(sign,x,x+.042,.655,.002,.025,0xd2e6ff,5,.021,false);
      }
    }
  }
}

function buildBody(id, spec) {
  const S = SHAPES[id], M = new Mesh(), W = S.W, len = spec.len, zf = -(spec.L / 2 + S.fo), sh = S.sh || (id==='golf' ? .92 : .938);
  // Distinct wheel shoulders and a tucked-in waist between the axles.
  // Leave the bottom of the sill and the arch cut-outs at their physics heights.
  const gt3=id==='gt3', wagon=id==='rs6';
  const half = s => {
    const w=curve(S.w,s)*W, yb=curve(S.yb,s), ys=curve(S.ys,s), yt=curve(S.yt,s);
    const axle=s-S.fo, arch=Math.min(Math.abs(axle),Math.abs(axle-spec.L));
    const flare=Math.exp(-((arch/.53)**2)), waist=Math.sin(PI*Math.max(0,Math.min(1,axle/spec.L)))**2;
    const lip=(gt3?.061:wagon?.045:.034)*flare;
    const crease=ys-(gt3?.148:.126);
    return smoothLine([
      [w*.796,yb],[w*.922,yb+.062],
      [w*.968-.031*waist,lerp(yb,ys,.27)],
      [w*.992-.026*waist,lerp(yb,ys,.57)],
      [w*.99+lip*.58,crease],
      [w*(sh+.053)+lip*.81,ys-.056+lip*.58],
      [w*(sh-.019)+lip,ys+.006+lip],
      [w*.726,lerp(ys,yt,.62)+lip*.77+.015],
      [w*.54,lerp(ys,yt,.79)-.006],
      [w*.34,lerp(ys,yt,.96)],[0,yt+.009]
    ],2);
  };
  const bow = (s, x, f, r, l0 = 0, l1 = len, reach = 1.3) => { const q = (x / W) ** 2, a = Math.max(0, 1 - (s - l0) / reach), b = Math.max(0, 1 - (l1 - s) / reach); return q * (f * a * a - r * b * b); };
  const st = [0, 0.012, 0.03, 0.06, 0.1, 0.16, 0.24, 0.34, 0.46]; for (let s = 0.6; s < len - 0.5; s += 0.16) st.push(s); for (const d of [0.44, 0.32, 0.23, 0.15, 0.1, 0.065, 0.035, 0.015, 0]) st.push(len - d);
  const full = (h, f) => [...h.map(p => f(p[0], p[1])), ...h.slice(0, -1).reverse().map(p => f(-p[0], p[1]))];
  M.grid(st.map(s => full(half(s), (x, y) => [x, y, zf + s + bow(s, x, S.bowF, S.bowR)])), 0xffffff, 0);
  for (const [s, fl] of [[0, false], [len, true]]) { const h = half(s), K = 10; M.grid(h.map((p, j) => Array.from({ length: K + 1 }, (_, k) => { const x = p[0] * (1 - 2 * k / K); return [x, p[1], zf + s + bow(s, x, S.bowF, S.bowR) + (fl ? 1 : -1) * 0.014 * (1 - (2 * k / K - 1) ** 2) * Math.sin(PI * j / (h.length - 1))]; })), 0xffffff, 0, fl); }
  lenses(M,id,W,zf,len);
  // cabin
  const C = S.cab, cs = []; for (let i = 0; i <= 30; i++) cs.push(C.s0 + (C.s1 - C.s0) * i / 30);
  M.side = j => { const q = j > 12 ? 24 - j : j; return q <= 6 ? 1 : q >= 7 ? 0 : 0.5; };
  M.grid(cs.map(s => {
    const yr = curve(C.y,s), wc = curve(C.wc,s)*.978, wr = curve(C.wr,s)*(gt3 ? .90 : .943);
    const y0 = Math.min(curve(S.ys,s)-.03, yr-.03), d = yr-y0, k = Math.min(1,d/.3);
    // Bow the glass out at the belt and roll it into a crowned roof.
    // Keep the side/roof transition at column 6 for the painted pillars.
    const profile = smoothLine([
      [wc+.012,y0-.03], [wc,y0+d*.06],
      [lerp(wc,wr,.46)+.026*k,y0+d*.49],
      [wr+.048*k,yr-.129*k], [wr-.057*k,yr-.054*k],
      [wr*.52,yr-.014*k], [0,yr]
    ],2);
    return full(profile,(x,y)=>[x,y,zf+s+bow(s,x,C.bowF,C.bowR,C.s0,C.s1,1.7)]);
  }),0xffffff,0);
  M.side = null;
  // floor between the wheels
  M.box(0, 0.215, zf + len / 2, (W - S.tyre - 0.09) * 2, 0.07, len * 0.88, 0x0c0c0d, 1);
  // half-width of the body side at height y
  const xAt = (s, y) => { const h = half(s); let b = 0; for (let i = 0; i < h.length - 1; i++) if (h[i][1] <= y && h[i + 1][1] >= y) { const t = (y - h[i][1]) / Math.max(1e-6, h[i + 1][1] - h[i][1]); b = Math.max(b, lerp(h[i][0], h[i + 1][0], t)); } return b || h[3][0]; };
  const sF = S.fo, sR = S.fo + spec.L, Ra = spec.wheelR + S.arch, wy = spec.wheelR + 0.012;
  for (const s of [sF, sR]) for (const k of [-1, 1]) {
    const z = zf + s, n = 20, lo = Math.asin((wy - curve(S.yb, s) - 0.015) / Ra), a0 = -lo, a1 = PI + lo, inn = W - S.tyre - 0.09, R0 = [], R1 = [], F0 = [], F1 = [], F2 = [];
    for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, c = Math.cos(a), q = Math.sin(a), y = wy + q * Ra, sz = s + c * Ra, x = xAt(sz, Math.max(y, curve(S.yb, sz) + 0.03)) ; R0.push([k * inn, y, z + c * Ra]); R1.push([k * (x - 0.004), y, z + c * Ra]); const m = Math.min(1, Math.min(i, n - i) / 5), e = S.flare * (0.35 + 0.65 * Math.max(0, q)) * m - 0.02 * (1 - m); F0.push([k * (x - 0.012), y, z + c * Ra]); F1.push([k * (x + e), y + q * 0.006, z + c * (Ra + 0.008)]); F2.push([k * (x - 0.006 - 0.02 * (1 - m)), y + q * 0.05 * m, z + c * (Ra + 0.055 * m)]); }
    M.grid([R0, R1], 0x0b0b0c, 1, k < 0); M.grid([R0, R0.map(() => [k * inn, wy, z])], 0x0b0b0c, 1, k > 0); M.grid([F0, F1, F2], 0xffffff, 4, k < 0);
    // brake disc and caliper stay with the body
    { const D = r => Array.from({ length: 21 }, (_, j) => { const a = j / 20 * PI * 2; return [k * (W - S.tyre * 0.66), wy + Math.sin(a) * r, z + Math.cos(a) * r]; }); M.grid([D(spec.wheelR * 0.36), D(spec.wheelR * 0.60)], 0x9a9ca0, 2, k < 0); M.grid([D(0.01), D(spec.wheelR * 0.36)], 0x3c3e42, 2, k < 0); } { const n = 6, A = [], B = [], C0 = []; for (let i = 0; i <= n; i++) { const a = (s === sF ? 0 : PI) + (i / n - 0.5) * 0.95 + (s === sF ? 0.25 : -0.25), p = (r, x) => [k * x, wy + Math.sin(a) * r, z + Math.cos(a) * r], x = W - S.tyre * 0.55; A.push(p(spec.wheelR * 0.40, x)); B.push(p(spec.wheelR * 0.64, x)); C0.push(p(spec.wheelR * 0.64, x - 0.06)); } M.grid([A, B, C0], S.caliper, 2, k < 0); }
  }
  // The door pulls and their recessed shadows follow the sculpted side.
  const handles=gt3 ? [[2.62,.775]] : wagon ? [[2.68,.865],[3.62,.885]] : [[2.44,.86],[3.32,.877]];
  for(const [s,y] of handles) for(const side of [-1,1]) {
    const row=(dy,depth)=>[-1,-.72,.62,1].map(t=>{
      const h=y+dy*(1-.45*t*t), u=s+t*.093, x=xAt(u,h);
      return [side*(x+.004+depth*(1-t*t)),h,zf+u+bow(u,x,S.bowF,S.bowR)];
    });
    M.grid([row(-.032,0),row(-.008,.014)],0x29272b,1,side>0);
    M.grid([row(-.015,.009),row(.004,.033),row(.023,.002)],0xffffff,4,side>0);
  }
  // mirrors on short arms
  { const [ms, y, x] = S.mirror; for (const k of [-1, 1]) { const z = zf + ms, X = k * (x + 0.055), n = 12, circ = (r, o, w = 0.108, h = 0.07) => Array.from({ length: n + 1 }, (_, j) => { const a = j / n * PI * 2, c = Math.cos(a), q = Math.sin(a); return [X + Math.sign(c) * Math.pow(Math.abs(c), 0.8) * w * r, y + 0.03 + Math.sign(q) * Math.pow(Math.abs(q), 0.8) * h * r, z + o + Math.max(0, k * c) * 0.035 * r]; });
    M.box(k * (x - 0.075), y - 0.028, z + 0.015, 0.20, 0.034, 0.075, 0x111112, 1); M.grid([circ(0, -0.085), circ(0.45, -0.078), circ(0.82, -0.05), circ(1, 0), circ(0.97, 0.05), circ(0.9, 0.06)], 0xffffff, 4, false); M.grid([circ(0.9, 0.06), circ(0.86, 0.052)], 0x0c0c0c, 1); M.grid([circ(0.86, 0.052), circ(0, 0.052)], 0x1a2632, 6); } }
  extras[id](M, S, spec, zf, len, xAt);
  // Raised high stop light, recessed reversing lenses and rear diffuser.
  const gt=id==='gt3', golf=id==='golf';
  const rim=zf+(gt?4.475:golf?4.049:4.632);
  const height=gt?1.179:golf?1.383:1.393;
  M.box(0,height,rim,.43,.042,.055,0x231417,1);
  for(let i=-5;i<=5;i++) M.box(i*.036,height,rim+.03,.032,.021,.01,0xbb1521,3);
  for(const k of [-1,1]) {
    const x=k*(gt?.535:golf?.48:.565), z=zf+len-S.bowR*(x/W)**2;
    M.box(x,gt?.472:.527,z,.14,.044,.032,0x1b1b1c,1);
    M.box(x,gt?.472:.527,z+.019,.116,.028,.012,0xafb8ba,7);
    if (!gt) for(const offset of [.17,.31]) {
      M.box(k*offset,.236,zf+len-.04,.015,.072,.126,0x121417,1);
    }
  }
  if(!gt) {
    const pos=golf?3.47:4.02;
    M.box(0,curve(S.cab.y,pos)+.026,zf+pos,.06,.085,.179,0x17191e,6,.45,.26);
  }
  return { geo: M.geometry(), zf, sF, sR, wy, Ra };
}
/** thin blade along the bumper: end 0 front / 1 rear, half width, height, thickness, how far it sticks out, depth */
const lip = (M, S, zf, len, end, hw, y, t, out, depth, rise = 0) => { const n = 14, d = end ? 1 : -1, P = (x, o, yy) => [x, yy + rise * (x / hw) ** 2, zf + (end ? len : 0) - d * (x / S.W) ** 2 * (end ? S.bowR : S.bowF) * 1.12 + d * o], row = (o, yy) => Array.from({ length: n + 1 }, (_, j) => P((j / n * 2 - 1) * hw, o * (1 - 0.5 * Math.abs(j / n * 2 - 1) ** 6), yy)); M.grid([row(-depth, y + t / 2), row(out, y + t / 2), row(out, y - t / 2), row(-depth, y - t / 2)], 0x0e0e0f, 1, !!end); };
const pipe = (M, x, y, z, r, ry = 1, col = 0xb8bcc0) => { M.turn(x, y, z, 'z', [[r * 0.82, -0.14], [r, -0.13], [r, 0.02], [r * 0.93, 0.03], [r * 0.84, 0.02], [r * 0.80, -0.10]], 16, col, 2, { ry }); M.turn(x, y, z - 0.09, 'z', [[r * 0.82, 0], [0.001, 0]], 16, 0x050505, 1, { ry }); };
const extras = {
  golf(M, S, spec, zf, len) {
    // roof spoiler, front lip, side skirts, diffuser, exhausts
    M.grid([[0, 0.0, -0.035], [0.13, 0.004, -0.03], [0.27, -0.022, -0.04], [0.275, -0.045, -0.055], [0.12, -0.04, -0.05]].map(([d, dy, e]) => Array.from({ length: 13 }, (_, j) => { const t = j / 6 - 1, x = t * 0.545; return [x, 1.415 + dy + e * t * t * 1.95, zf + 3.78 + d - 0.05 * t * t]; })), 0x0e1216, 6, true);
    lip(M, S, zf, len, 0, 0.72, 0.185, 0.022, 0.028, 0.2); lip(M, S, zf, len, 1, 0.66, 0.245, 0.03, 0.012, 0.2); for (const k of [-1, 1]) { M.box(k * 0.845, 0.185, zf + 2.18, 0.05, 0.07, 1.85, 0x101011, 1); pipe(M, k * 0.56, 0.285, zf + 4.238, 0.055); }
  },
  rs6(M, S, spec, zf, len) {
    M.grid([[0, 0, 0], [0.12, 0.006, 0], [0.25, -0.012, 0], [0.255, -0.035, 0], [0.1, -0.035, 0]].map(([d, dy]) => Array.from({ length: 13 }, (_, j) => { const t = j / 6 - 1, x = t * 0.55; return [x, 1.385 + dy - 0.070 * t * t, zf + 4.38 + d - 0.05 * t * t]; })), 0xffffff, 4, true);
    lip(M, S, zf, len, 0, 0.84, 0.165, 0.024, 0.035, 0.25); lip(M, S, zf, len, 1, 0.76, 0.235, 0.03, 0.02, 0.25); for (const k of [-1, 1]) { { const C = S.cab, R = [[], [], [], [], []]; for (let i = 0; i <= 18; i++) { const q = i / 18, z = 2.42 + 1.92 * q, e = Math.min(1, Math.min(q, 1 - q) * 14), x = curve(C.wr, z)*.943 - 0.08, y = curve(C.y, z) - 0.048, h = 0.012 + 0.036 * e; [[0.02, -0.01], [0.02, h - 0.006], [0, h], [-0.02, h - 0.006], [-0.02, -0.01]].forEach((o, j) => R[j].push([k * (x + o[0]), y + o[1], zf + z])); } M.grid(R, 0x17181a, 2, k > 0); } M.box(k * 0.915, 0.175, zf + 2.42, 0.06, 0.07, 2.1, 0x0f0f10, 1); pipe(M, k * 0.64, 0.30, zf + 4.944, 0.105, 0.68, 0x3a3c40); }
    for (let i = -3; i <= 3; i++) M.box(i * 0.13, 0.25, zf + 4.93, 0.016, 0.12, 0.14, 0x0c0c0d, 1);
  },
  gt3(M, S, spec, zf, len) {
    lip(M, S, zf, len, 0, 0.74, 0.135, 0.02, 0.05, 0.3); lip(M, S, zf, len, 1, 0.62, 0.205, 0.03, 0.02, 0.25); for (const k of [-1, 1]) { M.box(k * 0.865, 0.15, zf + 2.2, 0.05, 0.06, 1.85, 0x101011, 1); pipe(M, k * 0.068, 0.30, zf + 4.585, 0.052); }
    // round headlights: glass domes set into the wings, tilted back and slightly outwards
    for (const k of [-1, 1]) { const n = 22, c = [k * 0.655, 0.635, zf + 0.31], N = [k * 0.20, 0.52, -0.83], l = Math.hypot(...N); for (let i = 0; i < 3; i++) N[i] /= l; const U = [N[2], 0, -N[0]], ul = Math.hypot(U[0], U[2]); U[0] /= -ul; U[2] /= -ul; const V = [N[1] * U[2] - N[2] * U[1], N[2] * U[0] - N[0] * U[2], N[0] * U[1] - N[1] * U[0]], P = (r, o, a) => [0, 1, 2].map(i => c[i] + N[i] * o + (U[i] * Math.cos(a) * 0.92 + V[i] * Math.sin(a) * 1.12) * r), ringOf = (r, o) => Array.from({ length: n + 1 }, (_, j) => P(r, o, j / n * PI * 2));
      M.grid([ringOf(0.142, -0.05), ringOf(0.137, 0.012), ringOf(0.122, 0.024)], 0xffffff, 4); M.grid([ringOf(0.122, 0.022), ringOf(0.112, 0.024), ringOf(0.106, 0.018)], 0x9a9ea2, 2); M.grid([ringOf(0.106, 0.018), ringOf(0.08, 0.034), ringOf(0.045, 0.043), ringOf(0.001, 0.046)], 0x161e26, 6); for (let q = 0; q < 4; q++) { const a = PI / 4 + q * PI / 2, C = [0.055 * Math.cos(a), 0.055 * Math.sin(a)], pt = (r, t) => [0, 1, 2].map(i => c[i] + N[i] * 0.046 + U[i] * (C[0] + Math.cos(t) * r) * 0.92 + V[i] * (C[1] + Math.sin(t) * r) * 1.12); M.grid([Array.from({ length: 9 }, (_, j) => pt(0.017, j / 8 * PI * 2)), Array.from({ length: 9 }, () => pt(0, 0))], 0xffffff, 5); } }
    // fixed rear wing on two uprights
    const wing = [[0, 0.015], [0.05, 0.034], [0.16, 0.034], [0.27, 0.052], [0.31, 0.072], [0.30, 0.058], [0.17, 0.008], [0.06, -0.006], [0, 0.004]]; M.grid(wing.map(([d, dy]) => Array.from({ length: 15 }, (_, j) => { const t = j / 7 - 1; return [t * 0.765, 1.145 + dy + 0.012 * (1 - t * t), zf + 4.20 + d + 0.05 * t * t]; })), 0xffffff, 4, true);
    for (const k of [-1, 1]) { M.box(k * 0.773, 1.165, zf + 4.39, 0.016, 0.125, 0.35, 0x0e0e0f, 2); M.box(k * 0.42, 1.01, zf + 4.32, 0.03, 0.30, 0.17, 0x101011, 2, 1, 0.7); } M.grid([[0, 0.0], [0.1, 0.045], [0.2, 0.085], [0.205, 0.06]].map(([d, dy]) => Array.from({ length: 11 }, (_, j) => { const t = j / 5 - 1; return [t * 0.60, 0.845 + dy - 0.03 * t * t, zf + 4.14 + d - 0.05 * t * t]; })), 0xffffff, 4, true);
  },
};
// ---------------------------------------------------------------- wheels
const RIMS = { // spokes, width at hub and rim, colour, two-tone face
  golf: { n: 5, w0: 0.075, w1: 0.115, twin: 0, col: 0x2a2c30, col2: 0xb4b8bc, twist: 0.16, lip: 0x84888c }, rs6: { n: 5, w0: 0.05, w1: 0.05, twin: 0.23, col: 0x2a2c30, col2: 0xaab0b6, twist: 0, lip: 0x7c8086 }, gt3: { n: 10, w0: 0.026, w1: 0.03, twin: 0.085, col: 0x33363a, col2: 0x33363a, twist: 0, lip: 0x5c6064 },
};
function buildWheel(id, spec) { // axis along x, outside towards +x
  const M = new Mesh(), S = SHAPES[id], R = spec.wheelR, T = S.tyre / 2, r = R * (id === 'golf' ? 0.735 : 0.775), D = RIMS[S.rim];
  M.turn(0, 0, 0, 'x', [[r, -T * 0.86], [R * 0.93, -T], [R * 0.985, -T * 0.8], [R, -T * 0.5], [R, T * 0.5], [R * 0.985, T * 0.8], [R * 0.93, T], [r + 0.012, T * 0.96], [r, T * 0.86]], 30, 0x1a1a1b, 1); M.turn(0, 0, 0, 'x', [[r + 0.004, T * 0.92], [r - 0.006, T * 0.95], [r - 0.022, T * 0.88]], 30, D.lip, 2); M.turn(0, 0, 0, 'x', [[r - 0.022, T * 0.88], [r - 0.03, T * 0.3], [r - 0.045, -T * 0.6]], 30, 0x2c2e32, 2);
  const f = T * 0.82, hub = T * 0.62, one = (a, off) => { // spoke with a raised spine, dished towards the hub
    const c = Math.cos(a), s = Math.sin(a), tc = Math.cos(a + D.twist), ts = Math.sin(a + D.twist), P = (q, w, x) => { const rr = lerp(0.045, r - 0.012, q), C = lerp(c, tc, q), Q = lerp(s, ts, q), o = off * lerp(0.35, 1, q) * r + w; return [x, C * rr - Q * o, Q * rr + C * o]; }; const rows = [0, 0.3, 0.65, 1].map(q => { const w = lerp(D.w0, D.w1, q) / 2, x = lerp(hub, f, Math.pow(q, 0.8)); return [P(q, -w, x - 0.045), P(q, -w * 0.94, x - 0.006), P(q, -w * 0.45, x + 0.003), P(q, w * 0.45, x + 0.003), P(q, w * 0.94, x - 0.006), P(q, w, x - 0.045)]; }); M.grid(rows, D.col, 2, true); if (D.col2 !== D.col) M.grid(rows.map(l => [l[2], l[3]].map(p => [p[0] + 0.002, p[1], p[2]])), D.col2, 2, true); };
  for (let i = 0; i < D.n; i++) { const a = i / D.n * PI * 2 + PI / 2; if (D.twin) { one(a, D.twin); one(a, -D.twin); } else one(a, 0); }
  M.turn(0, 0, 0, 'x', [[0.075, hub - 0.03], [0.068, hub + 0.006], [0.05, hub + 0.014], [0.001, hub + 0.016]], 16, D.col, 2); M.turn(0, 0, 0, 'x', id === 'gt3' ? [[0.034, hub + 0.012], [0.03, hub + 0.045], [0.001, hub + 0.05]] : [[0.03, hub + 0.015], [0.028, hub + 0.02], [0.001, hub + 0.021]], 12, id === 'gt3' ? 0xb02018 : 0xd0d4d8, 2);
  return M.geometry();
}
let blobTex = null;
// One soft underbody shadow with four tighter tyre contacts baked into
// the same texture. Traffic shares the generic version.
export function blobTexture(spec) {
  if (!spec && blobTex) return blobTex;
  const c = document.createElement('canvas');
  c.width = 96; c.height = 192;
  const g = c.getContext('2d'), pixels = g.createImageData(c.width,c.height);
  const shape = spec && SHAPES[spec.id];
  const wheelX = spec ? (2*shape.W-shape.tyre-.044)/(spec.wid*1.31) : .65;
  const axle = spec ? spec.L/(spec.len*1.35) : .43;
  const offset = spec ? (spec.len-spec.L-2*shape.fo)/(spec.len*1.35) : 0;
  for (let j=0; j<c.height; j++) for (let i=0; i<c.width; i++) {
    const x = Math.abs((i+.5)*2/c.width-1), z = (j+.5)*2/c.height-1;
    const edge = Math.hypot(Math.max(0,x-.49)/.51, Math.max(0,Math.abs(z)-.50)/.50);
    const a = Math.max(0,1-edge);
    const contact = Math.exp(-(((x-wheelX)/.139)**2 + ((Math.abs(z+offset)-axle)/.071)**2));
    const shade = .84*a*a*(3-2*a);
    pixels.data[(j*c.width+i)*4+3] = 255*(shade+(1-shade)*contact);
  }
  g.putImageData(pixels,0,0);
  const texture = new THREE.CanvasTexture(c);
  if (!spec) blobTex = texture;
  return texture;
}

// The sunlight sees only the silhouette. Use a lightweight envelope on
// shadow layer 5 so a shadow does not redraw the rims, lamps or cabin trim.
function shadowShell(spec,zf) {
  const shape=SHAPES[spec.id], cab=shape.cab, m=new Mesh();
  const stations=[0,.24,shape.fo,cab.s0, ...cab.y.slice(1,-1).map(p=>p[0]),cab.s1,spec.len];
  m.grid(stations.map(s=>{
    const z=zf+s, w=curve(shape.w,s)*shape.W, h=curve(shape.ys,s);
    const roof=Math.max(curve(shape.yt,s), s>cab.s0 && s<cab.s1 ? curve(cab.y,s) : h);
    const r=curve(cab.wr,s), low=curve(shape.yb,s);
    return [[w*.93,low,z],[w,h-.06,z],[r,roof-.045,z],[0,roof,z],
      [-r,roof-.045,z],[-w,h-.06,z],[-w*.93,low,z]];
  }),0,1);
  for(const z of [-spec.L/2,spec.L/2]) for(const side of [-1,1]) {
    const x=side*(shape.W-shape.tyre*.5-.022);
    m.turn(x,spec.wheelR,z,'x',[[.001,-.1],[spec.wheelR,-.1],[spec.wheelR,.1],[.001,.1]],10,0,1);
  }
  if(spec.id==='gt3') m.box(0,1.171,zf+4.4,1.52,.04,.3,0,1);
  const shadow=new THREE.Mesh(m.geometry(),new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
  shadow.layers.set(5);
  shadow.castShadow=true;
  return shadow;
}

export function buildCar(spec, paintIndex = 0) {
  const id = spec.id, B = buildBody(id, spec), paint = PAINTS[id][paintIndex] || PAINTS[id][0], tex = new THREE.CanvasTexture(paintCar(id)); tex.anisotropy = 4; tex.colorSpace = THREE.NoColorSpace; tex.premultiplyAlpha = true;
  const updateDamage=bodyDamage(B.geo);
  const u = { uReverse:{value:0}, tOv: { value: tex }, uPaint: { value: new THREE.Color(paint.color) }, uMetal: { value: paint.metal }, uBrake: { value: 0.35 }, uW: { value: new THREE.Vector4(B.sF, B.sR, B.wy, B.Ra) }, uDim: { value: new THREE.Vector4(B.zf, 0, SHAPES[id].W, spec.len) } };
  const mat = carMaterial(u), group = new THREE.Group(), body = new THREE.Group(), mesh = new THREE.Mesh(B.geo, mat); mesh.receiveShadow = true; const shadow=shadowShell(spec,B.zf); body.add(mesh,shadow); group.add(body); const wg = buildWheel(id, spec), wheels = [], W = SHAPES[id].W, T = SHAPES[id].tyre;
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const p = new THREE.Group(), s = new THREE.Group(), w = new THREE.Mesh(wg, mat); if (x < 0) w.rotation.y = PI; s.add(w); p.add(s); p.position.set(x * (W - T / 2 - 0.022), spec.wheelR, z * spec.L / 2); group.add(p); wheels.push({ pivot: p, spin: s, y: spec.wheelR }); }
  const bg = new THREE.PlaneGeometry(spec.wid * 1.31, spec.len * 1.35), bm = new THREE.MeshBasicMaterial({ map: blobTexture(spec), color: 0x000000, transparent: true, opacity: 0.76, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), blob = new THREE.Mesh(bg, bm); blob.rotation.x = -PI / 2; blob.position.set(0, 0.03, B.zf + spec.len / 2); blob.renderOrder = 2; group.add(blob);
  // Follow the plane through the four tyre samples, independent of body
  // pitch and suspension travel. Fade the contact shadow when airborne.
  function contactShadow(road, height) {
    if (!road) {
      blob.rotation.set(-PI/2,0,0);
      blob.position.y=.03;
      bm.opacity=.76;
      return;
    }
    const base=(road[0]+road[1]+road[2]+road[3])*.25;
    const rise=(road[0]+road[1]-road[2]-road[3])/(2*spec.L);
    const bank=(road[1]+road[3]-road[0]-road[2])/(2*spec.track);
    blob.rotation.set(-PI/2+Math.atan(rise),0,Math.atan(bank),'ZXY');
    blob.position.y=base-height+.038-rise*blob.position.z;
    bm.opacity=.91*Math.max(0,1-Math.max(0,height-base)*1.25);
  }
  return { group, body, wheels, id, updateDamage, contactShadow, paint: paintIndex, setPaint(i) { const p = PAINTS[id][i] || PAINTS[id][0]; u.uPaint.value.set(p.color); u.uMetal.value = p.metal; this.paint = i; }, setBrake(b,reverse=false) { u.uReverse.value=reverse?1:0; u.uBrake.value += ((b ? 3.4 : 0.42) - u.uBrake.value) * 0.45; }, dispose() { shadow.geometry.dispose(); shadow.material.dispose(); B.geo.dispose(); wg.dispose(); bg.dispose(); bm.map.dispose(); bm.dispose(); tex.dispose(); mat.dispose(); } };
}
