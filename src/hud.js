// Slim instruments: rev bar, speed, round minimap and the Czech place names.
import * as R from './roads.js';
import { SITES } from './landmarks.js';
const $ = id => document.getElementById(id), SC = Math.min(.6,1024 / R.WORLD_HALF), HALF = R.WORLD_HALF, SIZE = Math.round(HALF * 2 * SC);
// kinds of sign: 0 spires, 1 castle, 2 dome or hall, 3 lookout tower
const KIND = { castle: 1, nicholas: 2, petrin: 3, theatre: 2, dancing: 2, tyn: 0, museum: 2, tower: 3, vysehrad: 0, powder: 0, rudolfinum: 2 }, MARKS = Object.entries(KIND).filter(([k]) => SITES[k]).map(([k, v]) => [SITES[k][0], SITES[k][1], v]);
let base = null;
function drawBase() {
  const c = document.createElement('canvas'); c.width = c.height = SIZE; const g = c.getContext('2d'); g.scale(SC, SC); g.translate(HALF, HALF);
  g.fillStyle = '#4a3b41'; g.fillRect(-HALF, -HALF, HALF * 2, HALF * 2);
  if (R.city) {
    for (const [layer,color] of [[R.city.parks,'#596957'],[R.city.water,'#6fa3bd']]) {
      g.fillStyle = color;
      for (const polygon of layer) {
        g.beginPath();
        for (const ring of polygon) {
          ring.forEach(([x,z],i) => i ? g.lineTo(x,z) : g.moveTo(x,z));
          g.closePath();
        }
        g.fill('evenodd');
      }
    }
  } else {
  g.fillStyle = '#6fa3bd'; const s = 8; for (let z = -HALF; z < HALF; z += s) { let a = null; for (let x = -HALF; x <= HALF; x += s) { const w = R.riverSd(x + s / 2, z + s / 2) < 0 && x < HALF; if (w && a === null) a = x; if (!w && a !== null) { g.fillRect(a, z, x - a, s + 0.8); a = null; } } }
  }
  const path = e => { g.beginPath(); for (let i = 0; i < e.n; i++) i ? g.lineTo(e.x[i], e.z[i]) : g.moveTo(e.x[i], e.z[i]); g.stroke(); }; g.lineCap = g.lineJoin = 'round';
  for (const p of R.PLAZAS) {
    g.fillStyle = '#e9d9bd'; g.beginPath();
    for (const ring of [p.poly,...(p.holes || [])]) {
      ring.forEach(([x,z],i) => i ? g.lineTo(x,z) : g.moveTo(x,z));
      g.closePath();
    }
    g.fill('evenodd');
  }
  for (const e of R.edges) { g.strokeStyle = '#2b2026'; g.lineWidth = (e.ring ? 26 : Math.max(9, e.w)) + 9; path(e); } for (const pass of [0, 1]) for (const e of R.edges) if ((e.main || e.ring) === !!pass) { g.strokeStyle = e.ring ? '#ffb469' : e.main ? '#fff1da' : '#d9c7ad'; g.lineWidth = e.ring ? 24 : Math.max(9, e.w); path(e); }
  if (R.city) {
    g.fillStyle = '#9b4134';
    for (const [x,z] of R.city.stops) {
      g.beginPath(); g.arc(x,z,3.8,0,Math.PI*2); g.fill();
    }
  }
  return c;
}
function mark(g, x, y, k) {
  g.save(); g.translate(x, y); g.fillStyle = '#ff9d4a'; g.strokeStyle = '#2b2026'; g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath();
  if (k === 0) { g.moveTo(-6, 6); g.lineTo(-6, -2); g.lineTo(-3.5, -9); g.lineTo(-1, -2); g.lineTo(1, -2); g.lineTo(3.5, -9); g.lineTo(6, -2); g.lineTo(6, 6); } else if (k === 1) { g.moveTo(-10, 6); g.lineTo(-10, -1); g.lineTo(-4, -1); g.lineTo(-4, -5); g.lineTo(-1.5, -12); g.lineTo(1, -5); g.lineTo(3, -5); g.lineTo(3, -1); g.lineTo(10, -1); g.lineTo(10, 6); } else if (k === 2) { g.moveTo(-7, 6); g.lineTo(-7, 0); g.lineTo(-5, 0); g.quadraticCurveTo(-4.5, -7, 0, -9); g.quadraticCurveTo(4.5, -7, 5, 0); g.lineTo(7, 0); g.lineTo(7, 6); } else { g.moveTo(-5, 6); g.lineTo(-1.2, -11); g.lineTo(1.2, -11); g.lineTo(5, 6); }
  g.closePath(); g.stroke(); g.fill(); g.restore();
}
export class Hud {
  constructor() { this.map = $('map'); this.g = this.map.getContext('2d'); this.px = Math.min(2, devicePixelRatio || 1); this.map.width = this.map.height = Math.round(112 * this.px); base ||= drawBase(); this.zoom = 1; this.k = -1; this.gear = ''; this.rev = -1; this.hot = null; this.area = null; this.cand = ''; this.candT = 0; this.els = { kmh: $('kmh'), gear: $('gear'), rev: $('rev-fill'), place: $('place'), pn: $('place-n'), ps: $('place-s') }; this.q = {}; this.tick = 0; }
  /** once per frame */
  update(dt, car, heading, cars) {
    const E = this.els, k = Math.round(car.kmh); if (k !== this.k) E.kmh.textContent = this.k = k; const gr = car.reverse ? 'R' : k < 1 ? 'N' : String(car.gear); if (gr !== this.gear) E.gear.textContent = this.gear = gr;
    const rv = Math.min(1, car.rpm / car.s.redline); if (Math.abs(rv - this.rev) > 0.004) { this.rev = rv; E.rev.style.transform = `scaleX(${rv.toFixed(3)})`; const hot = rv > 0.9; if (hot !== this.hot) { this.hot = hot; E.rev.classList.toggle('hot', hot); } }
    if ((this.tick++ & 1) === 0) this.minimap(car, heading, cars); this.places(dt, car);
  }
  minimap(car, h, cars) {
    const g = this.g, p = this.px, c = 56, want = 0.30 - Math.min(0.15, car.speed * 0.0024); this.zoom += (Math.min(0.30, want) - this.zoom) * (this.zoom > 0.9 ? 1 : 0.04); const z = this.zoom, cy = 66;
    g.setTransform(p, 0, 0, p, 0, 0); g.clearRect(0, 0, 112, 112); g.save(); g.beginPath(); g.arc(c, c, 54, 0, 7); g.clip(); g.fillStyle = '#4a3b41'; g.fillRect(0, 0, 112, 112);
    g.translate(c, cy); g.rotate(-h); g.scale(z, z); g.translate(-car.x, -car.z); const r = 78 / z, sx = Math.max(0, (car.x - r + HALF) * SC), sy = Math.max(0, (car.z - r + HALF) * SC), ex = Math.min(SIZE, (car.x + r + HALF) * SC), ey = Math.min(SIZE, (car.z + r + HALF) * SC); g.imageSmoothingEnabled = true; if (ex > sx && ey > sy) g.drawImage(base, sx, sy, ex - sx, ey - sy, sx / SC - HALF, sy / SC - HALF, (ex - sx) / SC, (ey - sy) / SC);
    if (cars) { g.fillStyle = '#8c4a3a'; for (const q of cars) if (q.active) { const s = 2.1 / z; g.beginPath(); g.arc(q.x, q.z, s, 0, 7); g.fill(); } } g.restore();
    const cs = Math.cos(-h), sn = Math.sin(-h); for (const [x, y, kind] of MARKS) { const dx = (x - car.x) * z, dz = (y - car.z) * z; let a = c + dx * cs - dz * sn, b = cy + dx * sn + dz * cs; const u = a - c, v = b - c, d = Math.hypot(u, v), far = kind === 1 ? 1e9 : 90; if (d > far) continue; if (d > 45) { a = c + u / d * 45; b = c + v / d * 45; g.globalAlpha = kind === 1 ? 1 : 1 - (d - 45) / 55; } mark(g, a, b, kind); g.globalAlpha = 1; }
    g.lineWidth = 2; g.strokeStyle = 'rgba(255,238,214,.7)'; g.beginPath(); g.arc(c, c, 54, 0, 7); g.stroke(); g.fillStyle = '#ffffff'; g.strokeStyle = '#2b2026'; g.lineWidth = 2; g.beginPath(); g.moveTo(c, cy - 9); g.lineTo(c + 6.5, cy + 7); g.lineTo(c, cy + 3.5); g.lineTo(c - 6.5, cy + 7); g.closePath(); g.stroke(); g.fill();
  }
  places(dt, car) {
    if (this.showT > 0 && (this.showT -= dt) <= 0) this.els.place.classList.remove('on'); if ((this.tick % 12) !== 0) return; const q = R.query(car.x, car.z, this.q), e = q.edge >= 0 && q.sd < 5 ? R.edges[q.edge] : null, n = R.areaName(car.x, car.z, e); const street = e && !e.ring && !e.bridge && e.name !== n ? e.name : '';
    const key = R.city && street ? n + '/' + street : n;
    if (key !== this.cand) { this.cand = key; this.candT = 0; return; } this.candT += dt * 12;
    if (this.candT > 0.45 && key !== this.area) { this.area = key; this.els.pn.textContent = n; this.els.ps.textContent = street; this.els.place.classList.add('on'); this.showT = 3; }
  }
  again() { this.area = null; this.cand = ''; this.zoom = 1; }
}
