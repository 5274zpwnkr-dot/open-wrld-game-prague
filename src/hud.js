// Twin instruments: tachometer, speed, round minimap and the Czech place names.
import * as R from './roads.js';
import { SITES } from './landmarks.js';
import { gps } from './navigation.js';
import { traceRoute, createGuidance } from './routeview.js';
const $ = id => document.getElementById(id), SC = 0.6, HALF = R.WORLD_HALF, SIZE = Math.round(HALF * 2 * SC);
// kinds of sign: 0 spires, 1 castle, 2 dome or hall, 3 lookout tower
const KIND = { castle: 1, nicholas: 2, petrin: 3, theatre: 2, dancing: 2, tyn: 0, museum: 2, tower: 3, vysehrad: 0, powder: 0 }, MARKS = Object.entries(KIND).map(([k, v]) => [SITES[k][0], SITES[k][1], v]);
let base = null;
function drawBase() {
  const c = document.createElement('canvas'); c.width = c.height = SIZE; const g = c.getContext('2d'); g.scale(SC, SC); g.translate(HALF, HALF);
  g.fillStyle = '#4a3b41'; g.fillRect(-HALF, -HALF, HALF * 2, HALF * 2);
  // river, sampled from the same outline the world uses
  g.fillStyle = '#6fa3bd'; const s = 8; for (let z = -HALF; z < HALF; z += s) { let a = null; for (let x = -HALF; x <= HALF; x += s) { const w = R.riverSd(x + s / 2, z + s / 2) < 0 && x < HALF; if (w && a === null) a = x; if (!w && a !== null) { g.fillRect(a, z, x - a, s + 0.8); a = null; } } }
  const path = e => { g.beginPath(); for (let i = 0; i < e.n; i++) i ? g.lineTo(e.x[i], e.z[i]) : g.moveTo(e.x[i], e.z[i]); g.stroke(); }; g.lineCap = g.lineJoin = 'round';
  for (const p of R.PLAZAS) { g.fillStyle = '#e9d9bd'; g.beginPath(); p.poly.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.fill(); }
  for (const e of R.edges) { g.strokeStyle = '#2b2026'; g.lineWidth = (e.ring ? 26 : Math.max(9, e.w)) + 9; path(e); } for (const pass of [0, 1]) for (const e of R.edges) if ((e.main || e.ring) === !!pass) { g.strokeStyle = e.ring ? '#ffb469' : e.main ? '#fff1da' : '#d9c7ad'; g.lineWidth = e.ring ? 24 : Math.max(9, e.w); path(e); }
  // Show the actual recovery boundary on both maps.
  const limit=R.DRIVE_LIMIT;
  g.setLineDash([17,15]); g.lineWidth=7; g.strokeStyle='#ffae73';
  g.strokeRect(-limit,-limit,2*limit,2*limit);
  return c;
}
function mark(g, x, y, k) {
  g.save(); g.translate(x, y); g.fillStyle = '#ff9d4a'; g.strokeStyle = '#2b2026'; g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath();
  if (k === 0) { g.moveTo(-6, 6); g.lineTo(-6, -2); g.lineTo(-3.5, -9); g.lineTo(-1, -2); g.lineTo(1, -2); g.lineTo(3.5, -9); g.lineTo(6, -2); g.lineTo(6, 6); } else if (k === 1) { g.moveTo(-10, 6); g.lineTo(-10, -1); g.lineTo(-4, -1); g.lineTo(-4, -5); g.lineTo(-1.5, -12); g.lineTo(1, -5); g.lineTo(3, -5); g.lineTo(3, -1); g.lineTo(10, -1); g.lineTo(10, 6); } else if (k === 2) { g.moveTo(-7, 6); g.lineTo(-7, 0); g.lineTo(-5, 0); g.quadraticCurveTo(-4.5, -7, 0, -9); g.quadraticCurveTo(4.5, -7, 5, 0); g.lineTo(7, 0); g.lineTo(7, 6); } else { g.moveTo(-5, 6); g.lineTo(-1.2, -11); g.lineTo(1.2, -11); g.lineTo(5, 6); }
  g.closePath(); g.stroke(); g.fill(); g.restore();
}
// Paint the dial faces once per car. Only the two needles and readouts move.
function dialFace(redline) {
  const face = document.createElement('canvas');
  face.width = 424; face.height = 208;
  const g = face.getContext('2d');
  g.scale(2, 2);
  for (const x of [53, 159]) {
    const rpm = x === 159, max = rpm ? Math.ceil(redline / 1000) : 8;
    g.save(); g.translate(x, 52); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(9,22,36,.86)'; g.strokeStyle = '#d7e5efbb'; g.lineWidth = 1.4;
    g.beginPath(); g.arc(0,0,50,0,Math.PI*2); g.fill(); g.stroke();
    g.font = 'bold 8px system-ui';
    for (let i=0; i<=max*4; i++) {
      const t = i/(max*4), a = (0.76 + 1.48*t)*Math.PI;
      const c = Math.cos(a), s = Math.sin(a), r = i%4 ? 43 : 39;
      g.strokeStyle = g.fillStyle = rpm && t*max*1000 >= redline - 500 ? '#ff755e' : '#f6f7fa';
      g.lineWidth = i%4 ? 0.75 : 1.8;
      g.beginPath(); g.moveTo(46*c,46*s); g.lineTo(r*c,r*s); g.stroke();
      if (!(i%4)) g.fillText(String(i / 4 * (rpm ? 1 : 40)), 30*c, 30*s);
    }
    g.fillStyle = '#c9d9e7'; g.fillText(rpm ? '×1000' : 'km/h', 0, -13); g.restore();
  }
  return face;
}
function needle(g, x, fraction, value) {
  const a = Math.PI*(0.76 + 1.48*Math.min(1, fraction));
  g.save(); g.translate(x,52); g.fillStyle = '#ff9347';
  g.save(); g.rotate(a); g.beginPath(); g.moveTo(-5,-2); g.lineTo(42,0); g.lineTo(-5,2); g.fill(); g.restore();
  g.beginPath(); g.arc(0,0,4,0,Math.PI*2); g.fill();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold 18px system-ui'; g.fillText(value,0,30);
  g.restore();
}

export class Hud {
  constructor() { this.guidance = createGuidance(); this.map = $('map'); this.g = this.map.getContext('2d'); this.px = Math.min(2, devicePixelRatio || 1); this.map.width = this.map.height = Math.round(112 * this.px); base ||= drawBase(); this.zoom = 1; this.k = -1; this.gear = ''; this.rev = -1; this.hot = null; this.area = null; this.cand = ''; this.candT = 0; this.dials = $('speed').getContext('2d'); this.els = { place: $('place'), pn: $('place-n'), ps: $('place-s') }; this.q = {}; this.tick = 0; }
  /** once per frame */
  update(dt, car, heading, cars) {
    const speed = Math.round(car.kmh), gear = car.reverse ? 'R' : speed < 1 ? 'N' : String(car.gear);
    const rev = Math.round(car.rpm/25)*25;
    if (!this.dials.canvas.hidden && (this.spec !== car.s || speed !== this.k || gear !== this.gear || rev !== this.rev)) {
      if (this.spec !== car.s) { this.face = dialFace(car.s.redline); this.spec = car.s; }
      this.k = speed; this.gear = gear; this.rev = rev;
      const g = this.dials;
      g.setTransform(2,0,0,2,0,0); g.clearRect(0,0,212,104); g.drawImage(this.face,0,0,212,104);
      needle(g,53,speed/320,String(speed));
      needle(g,159,rev/(Math.ceil(car.s.redline/1000)*1000),gear);
    }
    this.guidance(dt, car);
    if ((this.tick++ & 1) === 0) this.minimap(car, heading, cars); this.places(dt, car);
  }
  minimap(car, h, cars) {
    const g = this.g, p = this.px, c = 56, want = 0.30 - Math.min(0.15, car.speed * 0.0024); this.zoom += (Math.min(0.30, want) - this.zoom) * (this.zoom > 0.9 ? 1 : 0.04); const z = this.zoom, cy = 66;
    g.setTransform(p, 0, 0, p, 0, 0); g.clearRect(0, 0, 112, 112); g.save(); g.beginPath(); g.arc(c, c, 54, 0, 7); g.clip(); g.fillStyle = '#4a3b41'; g.fillRect(0, 0, 112, 112);
    g.translate(c, cy); g.rotate(-h); g.scale(z, z); g.translate(-car.x, -car.z); const r = 78 / z, sx = Math.max(0, (car.x - r + HALF) * SC), sy = Math.max(0, (car.z - r + HALF) * SC), ex = Math.min(SIZE, (car.x + r + HALF) * SC), ey = Math.min(SIZE, (car.z + r + HALF) * SC); g.imageSmoothingEnabled = true; if (ex > sx && ey > sy) g.drawImage(base, sx, sy, ex - sx, ey - sy, sx / SC - HALF, sy / SC - HALF, (ex - sx) / SC, (ey - sy) / SC);
    if (gps.route) traceRoute(g, gps.route, z, gps.cursor, true);
    if (cars) { g.fillStyle = '#8c4a3a'; for (const q of cars) if (q.active) { const s = 2.1 / z; g.beginPath(); g.arc(q.x, q.z, s, 0, 7); g.fill(); } } g.restore();
    const cs = Math.cos(-h), sn = Math.sin(-h); for (const [x, y, kind] of MARKS) { const dx = (x - car.x) * z, dz = (y - car.z) * z; let a = c + dx * cs - dz * sn, b = cy + dx * sn + dz * cs; const u = a - c, v = b - c, d = Math.hypot(u, v), far = kind === 1 ? 1e9 : 90; if (d > far) continue; if (d > 45) { a = c + u / d * 45; b = c + v / d * 45; g.globalAlpha = kind === 1 ? 1 : 1 - (d - 45) / 55; } mark(g, a, b, kind); g.globalAlpha = 1; }
    g.lineWidth = 2; g.strokeStyle = 'rgba(255,238,214,.7)'; g.beginPath(); g.arc(c, c, 54, 0, 7); g.stroke(); g.fillStyle = '#ffffff'; g.strokeStyle = '#2b2026'; g.lineWidth = 2; g.beginPath(); g.moveTo(c, cy - 9); g.lineTo(c + 6.5, cy + 7); g.lineTo(c, cy + 3.5); g.lineTo(c - 6.5, cy + 7); g.closePath(); g.stroke(); g.fill();
  }
  places(dt, car) {
    const margin=R.mapMargin(car.x,car.z);
    if (margin<=110) {
      // Only off-road driving reaches this strip. Explain the recovery
      // before it happens and show the remaining distance as the car moves.
      const distance=Math.max(0,Math.round(margin/5)*5);
      if (this.edgeDistance!==distance) {
        this.edgeDistance=distance;
        this.els.place.classList.remove('street');
        this.els.pn.textContent='Map edge · '+distance+' m';
        this.els.ps.textContent='Crossing it returns you to the nearest road';
        this.els.place.classList.add('on');
      }
      return;
    }
    if (this.edgeDistance!==undefined) {
      this.edgeDistance=undefined;
      this.els.place.classList.remove('on');
      this.area=this.cand=null;
      this.showT=0;
    }
    if (this.showT>0 && (this.showT-=dt)<=0) this.els.place.classList.remove('on');
    if (this.tick%12!==0) return;
    const q=R.query(car.x,car.z,this.q), e=q.edge>=0 && q.sd<5 ? R.edges[q.edge] : null;
    const area=R.areaName(car.x,car.z,e);
    const street=e && !e.ring && !e.bridge && e.name!==area ? e.name : '';
    // Wait until the car has cleared a junction before identifying a turn.
    if(area!==this.cand || street!==this.candStreet) {
      this.cand=area;
      this.candStreet=street;
      this.candT=0;
      return;
    }
    this.candT+=dt*12;
    if(this.candT<=.45) return;
    const changed=area!==this.area;
    if(!changed && (!street || street===this.street)) return;
    this.street=street;
    this.area=area;
    if(!changed && gps.route) return;
    this.els.place.classList.toggle('street',!changed);
    this.els.pn.textContent=changed ? area : street;
    this.els.ps.textContent=changed ? street : '';
    this.els.place.classList.add('on');
    this.showT=changed ? 3 : 1.8;
  }
  get mapBase() { return base; }
  again() { this.area = null; this.cand = ''; this.zoom = 1; }
}
