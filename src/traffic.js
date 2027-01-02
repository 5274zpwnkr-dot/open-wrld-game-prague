// Traffic brain: which lane each car follows, how fast, and what happens when it is hit.
// Knows nothing about graphics, so it can be tested on its own.
import { BUS } from './transit.js';
import { lights, signal, makeTrams } from './mobility.js';
import { weatherGrip } from './physics.js';
import * as R from './roads.js';

export const MAX = 16;
export const TYPES = [
  { id: 'hatch', hx: 0.88, hz: 2.02, mass: 1250 }, { id: 'sedan', hx: 0.90, hz: 2.31, mass: 1500 }, { id: 'van', hx: 0.98, hz: 2.55, mass: 2100 }, { id: 'taxi', hx: 0.90, hz: 2.30, mass: 1520 },
];
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
let seed = 12345; const rnd = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; }; export const reseed = s => { seed = s; };

// how far before a junction the lane ends and the turn begins
const trims = R.edges.map(e => [e.a, e.b].map(n => { const N = R.nodes[n]; if (N.ring) return e.ring ? 24 : 23; let w = 0; for (const k of N.ends) if (k.e !== e.id) w = Math.max(w, R.edges[k.e].w); return Math.min(e.len * 0.32, w / 2 + 5.5); }));
const closed = e => e.bridge === 'charles' || e.road.garage; // Free space for exploring and parking
const limit = (e, off) => e.ring ? (off > 9 ? 24 : 29) : e.road.climb ? 9.5 : e.k === 'cobble' ? (e.flush ? 6 : 8.6) : e.main ? 14 : 12;
const laneOf = e => e.ring ? (rnd() < 0.6 ? 10.5 : 6.7) : e.road.wide ? 6.4 : e.w / 4;
/** all places where a car may appear */
const SPOTS = []; for (const e of R.edges) { if (closed(e)) continue; const w = e.ring ? 1.5 : e.flush ? 0.12 : e.w < 8.5 ? 0.35 : e.main ? 1.5 : 0.9; for (let s = trims[e.id][0] + 4; s < e.len - trims[e.id][1] - 4; s += e.ring ? 9 : 11) { R.edgeAt(e, s, SPOTS.o ||= {}); for (const dir of [1, -1]) SPOTS.push({ e, s, dir, w, x: SPOTS.o.x, z: SPOTS.o.z }); } }

const K = 9;
class Seg {
  constructor() { this.curve = false; this.e = null; this.dir = 1; this.s0 = 0; this.L = 1; this.off = 0; this.node = -1; this.vmax = 10; this.from = -1; this.x = new Float64Array(K); this.z = new Float64Array(K); this.y = new Float64Array(K); this.tx = new Float64Array(K); this.tz = new Float64Array(K); this.c = new Float64Array(K); }
  lane(e, dir, off, s) { const [a, b] = trims[e.id]; this.curve = false; this.e = e; this.dir = dir; this.off = off; this.node = dir > 0 ? e.b : e.a; this.s0 = s !== undefined ? s : dir > 0 ? a : e.len - b; this.L = Math.max(0.5, dir > 0 ? e.len - b - this.s0 : this.s0 - a); this.vmax = limit(e, off); return this; }
  /** smooth bend from one pose to another */
  bend(p, q, node, from) {
    this.curve = true; this.e = null; this.off = 0; this.node = node; this.from = from; const d = Math.hypot(q.x - p.x, q.z - p.z), ang = Math.abs(wrap(Math.atan2(q.tx, -q.tz) - Math.atan2(p.tx, -p.tz))), k = d * (0.36 + 0.10 * Math.min(1, ang)); let l = 0;
    for (let i = 0; i < K; i++) { const t = i / (K - 1), u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, f = t * t * t, x1 = p.x + p.tx * k, z1 = p.z + p.tz * k, x2 = q.x - q.tx * k, z2 = q.z - q.tz * k; this.x[i] = a * p.x + b * x1 + c * x2 + f * q.x; this.z[i] = a * p.z + b * z1 + c * z2 + f * q.z; this.y[i] = p.y + (q.y - p.y) * t * t * (3 - 2 * t); const dx = u * u * (x1 - p.x) + 2 * u * t * (x2 - x1) + t * t * (q.x - x2), dz = u * u * (z1 - p.z) + 2 * u * t * (z2 - z1) + t * t * (q.z - z2), m = Math.hypot(dx, dz) || 1; this.tx[i] = dx / m; this.tz[i] = dz / m; if (i) l += Math.hypot(this.x[i] - this.x[i - 1], this.z[i] - this.z[i - 1]); this.c[i] = l; }
    this.L = Math.max(0.5, l); this.vmax = clamp(Math.sqrt(2.7 * this.L / Math.max(ang, 0.04)), 3.6, 30); return this;
  }
  at(t, shift, o) {
    if (this.curve) { let i = 0; while (i < K - 2 && this.c[i + 1] < t) i++; const f = clamp((t - this.c[i]) / Math.max(1e-6, this.c[i + 1] - this.c[i]), 0, 1), j = i + 1; o.x = this.x[i] + (this.x[j] - this.x[i]) * f; o.z = this.z[i] + (this.z[j] - this.z[i]) * f; o.y = this.y[i] + (this.y[j] - this.y[i]) * f; const tx = this.tx[i] + (this.tx[j] - this.tx[i]) * f, tz = this.tz[i] + (this.tz[j] - this.tz[i]) * f, m = Math.hypot(tx, tz) || 1; o.tx = tx / m; o.tz = tz / m; o.bank = 0; if (shift) { o.x -= o.tz * shift; o.z += o.tx * shift; } return o; }
    R.edgeAt(this.e, this.s0 + this.dir * t, o); o.tx *= this.dir; o.tz *= this.dir; const d = this.off + shift; o.x -= o.tz * d; o.z += o.tx * d; o.bank *= this.dir; o.y -= d * o.bank; return o;
  }
}
const P = {}, Q = {}, A = {}, B = {}, qq = {};

// A forward pull-in with a straight pause at the kerb, then a forward merge.
// The driver and the obstacle scan follow exactly the same S-shaped path.
const TAPER = 14;
function kerbPath(lane, t, park, o) {
  const u = clamp((t-park.stop)/TAPER, -1, 1), a = Math.abs(u);
  lane.at(t, park.offset*(1-a)*(1-a)*(1+2*a), o);
  const slope = -6*park.offset*u*(1-a)/TAPER, norm = Math.sqrt(1+slope*slope);
  const tx = o.tx;
  o.tx = (tx-o.tz*slope)/norm;
  o.tz = (o.tz+tx*slope)/norm;
  return o;
}

// Project traffic into the lane at the stopping point. A faster driver
// approaching from behind needs a longer gap before we start pulling out.
function blocksKerb(q, lane, offset, back) {
  const dx=q.x-lane.x, dz=q.z-lane.z;
  const side=dz*lane.tx-dx*lane.tz, across=q.vz*lane.tx-q.vx*lane.tz;
  const next=side+across*2, width=q.hx+1.5;
  if (Math.max(side,next)<-width || Math.min(side,next)>offset+width) return false;
  const along=dx*lane.tx+dz*lane.tz, speed=q.vx*lane.tx+q.vz*lane.tz;
  return along > -back-q.hz-7-Math.max(0,speed)*3 &&
         along < TAPER+q.hz+7+Math.max(0,-speed)*2;
}
/** which way on at a junction */
function choose(node, e, dir, off, ringOnly=false) {
  const N = R.nodes[node]; R.edgeAt(e, dir > 0 ? e.len : 0, A); const hx = A.tx * dir, hz = A.tz * dir; let sum = 0, pick = null, pd = 1, best = -9, back = null;
  for (const k of N.ends) { const f = R.edges[k.e], fd = k.end === 0 ? 1 : -1; if (closed(f) || (ringOnly && !f.ring)) continue; if (f === e && k.end === (dir > 0 ? 1 : 0)) continue; R.edgeAt(f, k.end === 0 ? 0 : f.len, B); const tx = B.tx * fd, tz = B.tz * fd, dot = hx * tx + hz * tz, right = hx * tz - hz * tx; // right > 0: a right-hand turn
    let w; if (N.ring) { if (e.ring) w = f.ring ? (dot > 0.5 ? 1 : 0) : (right > 0.3 && off > 9 ? 0.45 : 0); else w = f.ring && right > 0.3 ? 1 : 0; } else { w = (f.main ? 1.6 : 0.6) * (dot > 0.6 ? 1.6 : dot < -0.55 ? 0.12 : 1) * (f.flush ? 0.5 : 1); }
    if (dot > best) { best = dot; back = [f, fd]; } if (w <= 0) continue; sum += w; if (rnd() * sum < w) { pick = f; pd = fd; } }
  if (!pick) { if (!back) return [e, -dir]; [pick, pd] = back; } return [pick, pd];
}
class Auto {
  constructor(i) { this.i = i; this.active = false; this.bus = false; this.park = null; this.type = 0; this.hx = 0.9; this.hz = 2.2; this.mass = 1400; this.color = 0; this.x = this.z = this.y = this.h = 0; this.c = 1; this.s = 0; this.vx = this.vz = 0; this.v = 0; this.a = 0; this.seg = [new Seg(), new Seg(), new Seg()]; this.t = 0; this.shift = 0; this.want = 0; this.passed = 0; this.state = 0; this.wait = 0; this.still = 0; this.w = 0; this.pitch = 0; this.roll = 0; this.braking = false; this.why = ''; this.doomed = false; this.keen = 1; this.life = 0; }
  /** hit by the player or by another car: impulse and contact point */
  bump(ix, iz, px, pz) { this.park=null; if (this.state !== 1) { this.state = 1; this.w = 0; } this.vx += ix / this.mass; this.vz += iz / this.mass; const kx = px - this.x, kz = pz - this.z; this.w = clamp(this.w + (kx * iz - kz * ix) / (this.mass * 2.1), -3.2, 3.2); this.still = 0; this.wait = 0; this.hitBy = 6; }
}
export class Traffic {
  constructor(world) { this.world = world; this.cars = Array.from({ length: MAX }, (_, i) => new Auto(i)); this.n = 0; this.clock = 0; this.near = []; this.on = true; this.cap = MAX; this.density=1;
    this.time=0; this.trams=makeTrams();
    this.nextPark=2;
    this.setWeather(0, 0);
    if (world.obs) world.obs.dyn=this.cars.concat(this.trams); }
  setWeather(wet, snow) {
    // At a given stopping distance safe speed scales with sqrt(friction).
    // Keep the cautious cruising speed through tunnels, ready for the exit.
    this.grip = weatherGrip(wet, snow);
    this.pace = Math.sqrt(this.grip);
  }
  target(player) { if (this.density===0) return 7; if (this.density===2) return MAX; const r = Math.max(Math.abs(player.x), Math.abs(player.z)); if (r > 1000) return 16; return player.x > -60 && player.x < 480 && player.z > -240 && player.z < 170 ? 12 : 15; }
  clear() { this.n=0; for (const c of this.cars) c.active = false; }
  /** can the player see this spot? view: x,y,z, looking direction fx,fz, cos of half the picture's width, and hidden(x,y,z) for hills and houses */
  seen(x, y, z, view) { const dx = x - view.x, dz = z - view.z, d = Math.hypot(dx, dz); if (d > 470) return false; if (d < 14) return true; if ((dx * view.fx + dz * view.fz) / d < view.cos - 5 / d) return false; return !(view.hidden && view.hidden(x, y, z)); }
  spawn(player, view, first) {
    let c = null; for (const q of this.cars) if (!q.active) { c = q; break; } if (!c) return false; const fast = Math.hypot(player.vx, player.vz) > 30;
    for (let k = 0; k < (fast ? 200 : 90); k++) {
      const p = SPOTS[rnd() * SPOTS.length | 0], d = Math.hypot(p.x - player.x, p.z - player.z), far = p.e.ring ? 640 : 300; if (d > far || d < (first ? 22 : 60) || rnd() * 1.5 > p.w) continue; if (fast && !first && (p.x - player.x) * player.vx + (p.z - player.z) * player.vz < 0 && rnd() < 0.8) continue;
      const off = laneOf(p.e); c.seg[0].lane(p.e, p.dir, off, p.s).at(0, 0, P); if (!first && this.seen(P.x, P.y + 1, P.z, view)) continue; let ok = true; for (const q of this.cars) if (q.active && Math.hypot(q.x - P.x, q.z - P.z) < 26) { ok = false; break; } if (!ok || c.seg[0].L < 6) continue;
      if (this.trams.some(t=>Math.hypot(t.x-P.x,t.z-P.z)<16)) continue;
      const light=lights[p.e.id][p.dir>0?1:0];
      if(light && (light.line-p.s)*p.dir<13) continue;
      // A single express coach shares the traffic pool. Keep it on the
      // ring's outer lane, clear of turns into narrow city streets.
      c.bus = p.e.ring && off>9 && !this.cars.some(q=>q.active && q.bus);
      const r = rnd(); c.type = c.bus ? 2 : r < 0.40 ? 0 : r < 0.74 ? 1 : r < 0.88 ? 2 : 3; const T = c.bus ? BUS : TYPES[c.type]; c.hx = T.hx; c.hz = T.hz; c.mass = T.mass; c.color = rnd() * 10 | 0; c.keen = 0.86 + rnd() * 0.24; c.t = 0; c.shift = c.want = 0; c.state = 0; c.wait = c.still = 0; c.doomed = false; c.w = 0; c.life = 0; c.passed = 0; c.hitBy = 0; c.node = -1; c.queued=false; c.ghost=0;
      if(c.bus) c.keen=.84;
      c.park=null;
      this.plan(c, 1); this.plan(c, 2); c.v = c.seg[0].vmax * 0.85 * this.pace; this.pose(c, 1); c.active = true; return true;
    } return false;
  }
  /** fill in segment i from the one before it */
  plan(c, i) {
    const p = c.seg[i - 1], s = c.seg[i]; if (p.curve) { s.lane(p.nextE, p.nextDir, p.nextOff, p.nextS); return; }
    const [e, dir] = choose(p.node, p.e, p.dir, p.off, c.bus), off = e.ring && p.e.ring ? p.off : e.ring ? 10.5 : laneOf(e); p.at(p.L, 0, P); const save = TMP.lane(e, dir, off); save.at(0, 0, Q); s.bend(P, Q, p.node, p.e.id); s.vmax = Math.min(s.vmax, Math.max(p.vmax, save.vmax)); s.nextE = e; s.nextDir = dir; s.nextOff = off; s.nextS = undefined;
  }
  advance(c) { while (c.t > c.seg[0].L) { c.t -= c.seg[0].L; const s = c.seg.shift(); c.seg.push(s); this.plan(c, 2); } }
  path(c, d, o) {
    let t = c.t + d;
    for (let i = 0; i < 3; i++) {
      const s = c.seg[i];
      if (t <= s.L || i === 2) {
        o.i = i;
        if (i===0 && c.park) return kerbPath(s,t,c.park,o);
        return s.at(Math.min(t, s.L), c.shift, o);
      }
      t -= s.L;
    }
    return o;
  }
  kerbClear(c, player, park) {
    const lane=c.seg[0].at(park.stop,0,A), back=park.stop-c.t;
    if (blocksKerb(player,lane,park.offset,back)) return false;
    for (const q of this.cars) if (q!==c && q.active && blocksKerb(q,lane,park.offset,back)) return false;
    for (const q of this.trams) if (blocksKerb(q,lane,park.offset,back)) return false;
    return true;
  }
  tryPark(c, player) {
    if (!c.active || c.bus || c.hz>2.4 || c.state || c.park || c.shift || c.want ||
        c.ghost || c.queued || c.v<4 || c.life<1 || !this.world.obs?.find) return false;
    const lane=c.seg[0], e=lane.e;
    if (!e || e.w<13 || e.ring || e.bridge || e.k!=='asphalt' || e.road.tr ||
        e.road.bore || e.road.climb || e.road.garage || e.flush) return false;
    const side=lane.dir>0 ? e.R : e.L;
    if (side!=='b' && side!=='s') return false;
    const stop=c.t+Math.max(23,c.v*c.v/(4.8*this.grip)+2);
    const offset=e.w/2-c.hx-.1-lane.off;
    // Keep out of approaches, signal queues, and other drivers' lanes.
    if (stop+TAPER+34>lane.L || offset<c.hx+1.22) return false;
    const park={stop,offset,wait:4+c.i%5,leaving:false};
    if (!this.kerbClear(c,player,park) || Math.hypot(A.x-player.x,A.z-player.z)>185) return false;
    // Check both tapers and the full car footprint against fixed parked
    // vehicles, poles and walls. Reject bends and intersecting roads.
    for (let t=stop-TAPER; t<=stop+TAPER+.01; t++) {
      const p=kerbPath(lane,t,park,P);
      R.query(p.x,p.z,qq);
      if (qq.edge!==e.id || qq.rsd2<2 || qq.plaza || R.isTunnel(p.x,p.z)) return false;
      if (Math.abs(A.tx*p.tz-A.tz*p.tx)>.37) return false;
      for (let k=-1;k<=1;k++) {
        const d=(c.hz-c.hx)*k;
        if (this.world.obs.find(p.x+p.tx*d,p.z+p.tz*d,c.hx+.46,this.near,true)) return false;
      }
    }
    c.park=park;
    return true;
  }
  pose(c, k) { this.path(c, 0, P); c.x = P.x; c.y = P.y; c.z = P.z; const h = Math.atan2(P.tx, -P.tz), lean = clamp((c.want - c.shift) * 0.10, -0.2, 0.2); c.h += wrap(h + lean - c.h) * k; c.c = Math.cos(c.h); c.s = Math.sin(c.h); c.vx = P.tx * c.v; c.vz = P.tz * c.v; const bank = P.bank; this.path(c, 1.6, Q); c.pitch += (Math.atan2(Q.y - P.y, Math.max(0.5, Math.hypot(Q.x - P.x, Q.z - P.z))) - c.pitch) * Math.min(1, k * 0.6); c.roll += (Math.atan(bank) - c.roll) * k; }
  /** would two bends across the same junction touch? */
  crosses(a, b) { for (let i = 0; i < K; i++) for (let j = 0; j < K; j++) if (Math.abs(a.x[i] - b.x[j]) < 2.5 && Math.abs(a.z[i] - b.z[j]) < 2.5) return true; return false; }
  drive(c, dt, player) {
    const park=c.park;
    if (park && !park.leaving && c.t>=park.stop) {
      park.wait-=dt;
      if (park.wait>0 || !this.kerbClear(c,player,park)) {
        c.why='park'; c.a=0; c.braking=true;
        this.pose(c,Math.min(1,dt*14));
        return;
      }
      park.leaving=true;
    }
    const near = this.near; near.length = 0; const look = 10 + c.v * 2.6 / this.pace, front = c.hz; for (const q of this.cars) if (q !== c && q.active && Math.abs(q.x - c.x) < look + 6 && Math.abs(q.z - c.z) < look + 6) near.push(q); if (Math.abs(player.x - c.x) < look + 6 && Math.abs(player.z - c.z) < look + 6) near.push(player);
    for (const t of this.trams) if (Math.abs(t.x-c.x)<look+10 && Math.abs(t.z-c.z)<look+10) near.push(t);
    let v0 = c.seg[0].vmax * c.keen, gap = 1e3, lead = 0, who = null, ph = 0, pd = 0, rest = c.seg[0].L - c.t; c.why = '';
    // slower for what comes next, and for bends in the road itself
    for (let i = 1, d = rest; i < 3; i++) { v0 = Math.min(v0, Math.sqrt(c.seg[i].vmax ** 2 * (i === 1 ? 1 : c.keen ** 2) + 2 * 2.0 * Math.max(0, d))); d += c.seg[i].L; }
    const step = 2.2; for (let d = 0; d < look; d += step) { const o = this.path(c, d, P), h = Math.atan2(o.tx, -o.tz); if (d > 0) { const kap = Math.abs(wrap(h - ph)) / (d - pd); if (kap > 0.004) v0 = Math.min(v0, Math.sqrt(2.9 / kap + 4 * d)); } ph = h; pd = d;
      if (!who && d > front - 1) for (let i = 0; i < near.length; i++) { const q = near[i]; let hit = false; const fx = Math.sin(q.h), fz = -Math.cos(q.h), m = q.hz - q.hx; for (let j = -1; j <= 1 && !hit; j++) { const dx = q.x + fx * m * j - o.x, dz = q.z + fz * m * j - o.z; hit = dx * dx + dz * dz < (c.hx + q.hx + (q === player ? 0.35 : 0.12)) ** 2; } if (!hit) continue;
        // Two recovering cars can both think the other is ahead. Let the one
        // farther along the lane clear the overlap, breaking ties by car ID.
        if (q!==player && !q.line && !q.state && Math.hypot(q.x-c.x,q.z-c.z)<3) {
          const ahead=(q.x-c.x)*o.tx+(q.z-c.z)*o.tz;
          if (ahead<-.2 || (Math.abs(ahead)<=.2 && c.i<q.i)) continue;
        }
        if (q !== player && !q.line && c.ghost > 0) continue; if (q !== player && q.state === 0 && Math.abs(wrap(q.h - h)) > 2.2 && c.shift === 0) continue; // oncoming traffic keeps to its own side
        who = q; gap = Math.max(0.05, d - front - 0.9); lead = Math.max(0, q.vx * o.tx + q.vz * o.tz); c.why = q === player ? 'player' : q.line ? 'tram' : 'car'; break; } }
    // give way at a junction to a car that is already crossing
    if (!c.seg[0].curve && c.seg[1].curve && rest < 9 + c.v * 1.8 && !(c.ghost > 0)) for (const q of this.cars) if (q !== c && q.active && q.state === 0 && q.seg[0].curve && q.seg[0].node === c.seg[1].node && q.seg[0].from !== c.seg[1].from && this.crosses(q.seg[0], c.seg[1])) { const g = Math.max(0.05, rest - 0.5); if (g < gap) { gap = g; lead = 0; who = q; c.why = 'junction'; } break; }
    // Stop with the front bumper behind the line. A vehicle already committed
    // on amber clears the junction, including during jam recovery.
    const lane=c.seg[0], light=lane.curve?null:lights[lane.e.id][lane.dir>0?1:0];
    let room=Infinity;
    if (light) {
      const remaining=(light.line-lane.s0)*lane.dir-c.t-front;
      const colour=signal(light,this.time);
      if (remaining>=0 && colour!=='green' &&
          !(colour==='amber' && remaining<c.v*c.v/(7*this.grip))) {
        room=remaining;
        if (room<gap) { gap=Math.max(.05,room); lead=0; who=null; c.why='light'; }
      }
    }
    // Lower the speed through bends, leave more time behind the lead car
    // and begin braking earlier on a wet or snow-covered road.
    v0 *= this.pace;
    const star = 2 + c.v * 1.05 / this.pace + c.v * (c.v - lead) / (4.2 * this.grip);
    let a = 1.9 * this.pace * (1 - (c.v / Math.max(0.5, v0)) ** 4 - (gap < 900 ? (Math.max(0, star) / gap) ** 2 : 0));
    if (gap < 0.6 && c.v < 1.2) a = -6;
    a = clamp(a, -8 * this.grip, 1.9);
    const before=c.v;
    c.v = Math.max(0, c.v + a * dt);
    if (dt>0) c.v=Math.min(c.v,room/dt);
    if (park && !park.leaving && dt>0) {
      const remaining=Math.max(0,park.stop-c.t);
      c.v=Math.min(c.v,Math.sqrt(4.8*this.grip*remaining),remaining/dt);
      a=(c.v-before)/dt;
    }
    c.a = a; c.braking = a < -0.9 || c.v < 0.25; c.t += c.v * dt; c.ghost = Math.max(0, (c.ghost || 0) - dt);
    if (park && !park.leaving && c.t>=park.stop-.005) { c.t=park.stop; c.v=0; }
    if (park && c.t>=park.stop+TAPER) c.park=null;
    if (c.why==='light' || c.why==='tram' || (who && who.queued)) {
      c.queued=true; c.wait=0; c.ghost=0;
    } else { c.queued=false; }
    if (c.v < 0.4) c.wait += dt; else c.wait = Math.max(0, c.wait - dt * 3);
    if (park) c.wait=0;
    // something stands in the lane: go round it when the other side is free
    if (c.want === 0 && c.wait > 2.5 && who && (who === player || who.state !== 0 || who.wait > 6) && c.why !== 'junction' && !c.seg[0].curve && rest > 14) { const S = c.seg[0], sh = S.e.ring ? (S.off > 9 ? -3.8 : 3.8) : -(S.off * 2 + 0.2); let free = true; const old = c.shift; c.shift = sh; for (let d = 0; d < 42 && free; d += 3) { const o = this.path(c, d, Q); for (const q of near) if (Math.hypot(q.x - o.x, q.z - o.z) < (q === who ? 2.0 : 3.4)) { free = false; break; } } c.shift = old; if (free) { c.want = sh; c.passed = 0; c.wait = 0; } }
    if (c.want !== 0) { c.passed += c.v * dt; if (c.passed > 20 || rest < 9) c.want = 0; } c.shift += clamp(c.want - c.shift, -(0.5 + c.v * 0.32) * dt, (0.5 + c.v * 0.32) * dt);
    if (c.wait > 9 && c.why !== 'player') { c.ghost = 3; c.wait = 3; c.jams = (c.jams || 0) + 1; } if (c.wait > 14) c.doomed = true;
    this.advance(c); this.pose(c, Math.min(1, dt * 14));
  }
  /** a car that was hit slides, spins and comes to rest like any loose object */
  slide(c, dt) {
    const drag = this.grip < 1 && !R.isTunnel(c.x,c.z) ? dt * this.grip : dt;
    let fx = Math.sin(c.h), fz = -Math.cos(c.h), vf = c.vx * fx + c.vz * fz, vr = -c.vx * fz + c.vz * fx;
    vf -= clamp(vf, -3.2 * drag, 3.2 * drag); vr -= clamp(vr, -7.5 * drag, 7.5 * drag);
    c.vx = fx * vf - fz * vr; c.vz = fz * vf + fx * vr;
    c.w -= clamp(c.w, -2.6 * drag, 2.6 * drag); c.w *= 1 - 0.9 * drag;
    c.x += c.vx * dt; c.z += c.vz * dt; c.h += c.w * dt; c.braking = true; const W = this.world, m = c.hz - c.hx;
    for (let j = -1; j <= 1; j++) { fx = Math.sin(c.h); fz = -Math.cos(c.h); const x = c.x + fx * m * j, z = c.z + fz * m * j; R.query(x, z, qq); const pen = qq.sd + c.hx; if (pen > 0 && qq.sd < 900) this.wall(c, -qq.nx, -qq.nz, pen, x, z); if (W.obs) { const n = W.obs.find(x, z, c.hx, this.near, true); for (let i = 0; i < n; i++) { const o = this.near[i]; this.wall(c, o.nx, o.nz, o.pen, x, z); } } }
    for (const q of this.cars) if (q !== c && q.active) { const dx = q.x - c.x, dz = q.z - c.z, d = Math.hypot(dx, dz), r = c.hx + q.hx + 1.3; if (d < r && d > 0.01) { const nx = dx / d, nz = dz / d, vn = (c.vx - q.vx) * nx + (c.vz - q.vz) * nz; if (vn > 0.4) { const J = 1.1 * vn / (1 / c.mass + 1 / q.mass); q.bump(nx * J, nz * J, q.x - nx, q.z - nz); c.vx -= nx * J / c.mass; c.vz -= nz * J / c.mass; } } }
    c.c = Math.cos(c.h); c.s = Math.sin(c.h); if (W.height) { const y = W.height(c.x, c.z, qq); c.y += (y - c.y) * Math.min(1, dt * 12); } c.pitch *= 1 - dt; c.v = Math.hypot(c.vx, c.vz); if (c.v < 0.35 && Math.abs(c.w) < 0.25) c.still += dt; else c.still = 0; if (c.still > 1.6) this.rejoin(c);
  }
  wall(c, nx, nz, pen, x, z) { c.x += nx * pen; c.z += nz * pen; const vn = c.vx * nx + c.vz * nz; if (vn < 0) { c.vx -= nx * vn * 1.25; c.vz -= nz * vn * 1.25; const kx = x - nx * c.hx - c.x, kz = z - nz * c.hx - c.z; c.w = clamp(c.w - (kx * nz - kz * nx) * vn * 0.22, -2.5, 2.5); c.vx *= 0.92; c.vz *= 0.92; } }
  /** back to the nearest lane that points roughly the way the car now faces */
  rejoin(c) {
    let best = 1e9, be = null, bi = 0; for (const e of R.edges) { if (closed(e) || (c.bus && !e.ring)) continue; for (let i = 0; i < e.n; i += 1) { const d = (e.x[i] - c.x) ** 2 + (e.z[i] - c.z) ** 2; if (d < best) { best = d; be = e; bi = i; } } } const fx = Math.sin(c.h), fz = -Math.cos(c.h), dir = fx * be.tx[bi] + fz * be.tz[bi] >= 0 ? 1 : -1, [a, b] = trims[be.id], off = c.bus ? 10.5 : laneOf(be), s = bi * be.step + dir * 15, lo = a + 3, hi = be.len - b - 3; c.still = 0;
    if (s < lo || s > hi) { const e2 = clamp(bi * be.step, lo, hi), ahead = (e2 - bi * be.step) * dir; if (ahead < 7) { c.doomed = true; if (c.stuckT === undefined) c.stuckT = 0; // too close to a junction: aim for the far side of it
        const n = dir > 0 ? be.b : be.a, [e, d] = choose(n, be, dir, off, c.bus), o2 = c.bus ? 10.5 : laneOf(e); TMP.lane(e, d, o2).at(0, 0, Q); P.x = c.x; P.y = c.y; P.z = c.z; P.tx = fx; P.tz = fz; c.seg[0].bend(P, Q, -1, -1); c.seg[0].nextE = e; c.seg[0].nextDir = d; c.seg[0].nextOff = o2; c.seg[0].nextS = undefined; c.seg[0].vmax = Math.min(5, c.seg[0].vmax); this.start(c); return; } }
    const s1 = clamp(s, lo, hi); TMP.lane(be, dir, off, s1).at(0, 0, Q); P.x = c.x; P.y = c.y; P.z = c.z; P.tx = fx; P.tz = fz; const S = c.seg[0]; S.bend(P, Q, -1, -1); S.vmax = Math.min(5, S.vmax); S.nextE = be; S.nextDir = dir; S.nextOff = off; S.nextS = s1; this.start(c);
  }
  start(c) { c.park=null; c.t = 0; c.shift = c.want = 0; c.state = 0; c.v = 0; c.w = 0; c.wait = 0; this.plan(c, 1); this.plan(c, 2); }
  update(dt, player, view) {
    if (!this.on) return;
    if (dt>.05) {
      const n=Math.ceil(dt/.05);
      for(let i=0;i<n;i++) this.update(dt/n,player,view);
      return;
    }
    this.time+=dt;
    if (this.world.obs && this.time>=this.nextPark) {
      this.nextPark=this.time+2;
      for (const c of this.cars) if (this.tryPark(c,player)) {
        this.nextPark=this.time+19+c.i%9;
        break;
      }
    }
    for(const t of this.trams) t.step(dt,this.time,player,this.cars);
    let n=0;
    for (const c of this.cars) { if (!c.active) continue; c.life += dt; if (c.state === 0) this.drive(c, dt, player); else this.slide(c, dt);
      const d = Math.hypot(c.x - player.x, c.z - player.z); if (((c.doomed && d > 25) || d > (c.seg[0].e && c.seg[0].e.ring ? 420 : 330)) && !this.seen(c.x, c.y + 1, c.z, view)) { c.active = false; continue; } if (c.x !== c.x || Math.abs(c.x) > 1400 || Math.abs(c.z) > 1400) { c.active = false; continue; } n++; }
    // When quality drops, retire distant cars outside the view. Waiting
    // for the usual 330 m despawn can leave the old load indefinitely.
    if (n > this.cap) {
      for (const c of this.cars) {
        if (!c.active || Math.hypot(c.x-player.x, c.z-player.z) < 60) continue;
        if (this.seen(c.x, c.y+1, c.z, view)) continue;
        c.active = false;
        if (--n <= this.cap) break;
      }
    }
    this.n = n; this.clock -= dt; if (this.clock <= 0 && n < Math.min(this.cap, this.target(player))) { this.clock = 0.12; this.spawn(player, view, false); }
  }
  /** fill the streets at once (behind the loading or garage screen) */
  fill(player, view) { this.clear(); if (!this.on) return; const t = Math.min(this.cap, this.target(player)); for (let i = 0; i < t * 6 && this.cars.filter(c => c.active).length < t; i++) this.spawn(player, view, true); }
}
const TMP = new Seg();
