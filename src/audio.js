// All sound is calculated here, there are no recordings. Each engine is a set of short loops built
// from its real firing order at several engine speeds; while driving they are blended and re-pitched.
import { isTunnel, riverSd } from './roads.js';

const TAU = Math.PI * 2, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, SR = 32000;
let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

// fire: [moment in the 720 degree cycle, exhaust bank]; res: [frequency, sharpness, level] of the pipes, per bank
const ENGINES = {
  golf: { rpm: [850, 1700, 2900, 4300, 6300], fire: [[0, 0], [0.25, 0], [0.5, 0], [0.75, 0]], pulse: 0.0021, uneven: 0.10, noise: 0.30, drive: 1.5, res: [[[92, 3, 0.75], [185, 4, 0.8], [430, 5, 1.3], [880, 4, 1.25], [1900, 3, 0.6]]], lp: [700, 6000], tilt: 6, vol: 0.80, turbo: 1, pops: 0.35 },
  rs6: { rpm: [750, 1500, 2600, 4100, 6500], fire: [[0, 0], [0.125, 1], [0.25, 0], [0.375, 1], [0.5, 1], [0.625, 0], [0.75, 1], [0.875, 0]], pulse: 0.0032, uneven: 0.26, noise: 0.22, drive: 2.3, res: [[[48, 3, 1.1], [98, 4, 1.0], [215, 4, 1.1], [390, 5, 1.6], [720, 4, 1.1], [1500, 3, 0.4]], [[56, 3, 0.8], [122, 4, 0.7], [250, 4, 0.8], [455, 5, 1.1], [830, 4, 0.7], [1700, 3, 0.25]]], lp: [620, 4600], tilt: 6, vol: 1.0, turbo: 0.45, pops: 0.8 },
  gt3: { rpm: [900, 2000, 3400, 5200, 7200, 9000], fire: [[0, 0], [1 / 6, 1], [2 / 6, 0], [3 / 6, 1], [4 / 6, 0], [5 / 6, 1]], pulse: 0.00085, uneven: 0.07, noise: 0.20, drive: 1.9, res: [[[150, 3, 0.55], [330, 4, 0.8], [690, 5, 1.0], [1350, 6, 0.85], [2700, 5, 0.42], [4300, 4, 0.16]], [[165, 3, 0.5], [365, 4, 0.75], [760, 5, 0.95], [1480, 6, 0.8], [2900, 5, 0.40], [4600, 4, 0.15]]], lp: [1000, 12000], tilt: 3.4, vol: 0.86, turbo: 0, pops: 0.5 },
};
/** two-pole resonator run round the loop twice, so that the end joins the beginning without a click */
function resonate(x, out, f, q, g) { const n = x.length, w = TAU * f / SR, r = Math.exp(-w / (2 * q)), a1 = 2 * r * Math.cos(w), a2 = -r * r, b = (1 - r) * g * 2.2; let y1 = 0, y2 = 0; for (let p = 0; p < 2; p++) for (let i = 0; i < n; i++) { const y = b * x[i] + a1 * y1 + a2 * y2; y2 = y1; y1 = y; if (p) out[i] += y; } }
/** lift everything above f: phone speakers barely play the deep notes, the ear fills them in from the overtones */
function shelf(o, f, g) { const n = o.length, k = 1 - Math.exp(-TAU * f / SR); let l = 0; for (let p = 0; p < 2; p++) for (let i = 0; i < n; i++) { l += (o[i] - l) * k; if (p) o[i] = l + (o[i] - l) * g; } }
function settle(o, drive, level) { const n = o.length; let m = 0, e = 0; for (let i = 0; i < n; i++) m += o[i]; m /= n; for (let i = 0; i < n; i++) { o[i] -= m; e += o[i] * o[i]; } const k = drive / (Math.sqrt(e / n) * 2.2 + 1e-9); e = 0; for (let i = 0; i < n; i++) { o[i] = Math.tanh(o[i] * k); e += o[i] * o[i]; } const g = level / Math.sqrt(e / n); for (let i = 0; i < n; i++) o[i] = clamp(o[i] * g, -1, 1); return o; }
export function engineLoop(id, rpm) {
  const E = ENGINES[id]; seed = Math.round(rpm) + 7; const cyc = 120 / rpm, C = Math.max(6, Math.round(1.05 / cyc)), n = Math.round(cyc * C * SR), out = new Float32Array(n), banks = E.res.map(() => new Float32Array(n)), size = E.fire.map(() => 1 + (rnd() - 0.5) * 2 * E.uneven), gap = cyc / E.fire.length;
  const w = Math.min(E.pulse, gap * 0.30) * SR, L = Math.ceil(w * 9);
  for (let c = 0; c < C; c++) E.fire.forEach(([t, b], i) => { const s0 = Math.floor((c + t) * cyc * SR + (rnd() - 0.5) * 0.03 * gap * SR), a = size[i] * (1 + (rnd() - 0.5) * 0.10); for (let k = 0; k < L; k++) { const p = k / w, env = p * Math.exp(1 - p); banks[b][(s0 + k + n) % n] += a * (env * (1 - p * 0.28) + (rnd() - 0.5) * E.noise * env * 1.6); } });
  banks.forEach((x, b) => { for (const [f, q, g] of E.res[b]) resonate(x, out, f, q, g); }); shelf(out, 280, E.tilt); return settle(out, E.drive, 0.30);
}
const noiseLoop = (sec, shape) => { seed = 99; const n = Math.round(sec * SR), x = new Float32Array(n), o = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = rnd() * 2 - 1; for (const [f, q, g] of shape) resonate(x, o, f, q, g); return settle(o, 0.6, 0.28); };
function squealLoop() { seed = 5; const n = Math.round(1.6 * SR), o = new Float32Array(n), N = noiseLoop(1.6, [[1150, 9, 1], [2250, 9, 0.5]]); for (const [f, a] of [[1008, 0.5], [1043, 0.4], [2041, 0.2], [3088, 0.08]]) { const k = Math.round(f * 1.6) / 1.6; for (let i = 0; i < n; i++) { const t = i / SR; o[i] += a * Math.sin(TAU * k * t + 1.8 * Math.sin(TAU * 5 / 1.6 * t) + 0.9 * Math.sin(TAU * 21 / 1.6 * t)); } } for (let i = 0; i < n; i++) o[i] = o[i] * 0.55 + N[i] * 1.5; return settle(o, 1, 0.26); }
function cobbleLoop() { seed = 31; const n = Math.round(1.5 * SR), x = new Float32Array(n), o = new Float32Array(n); for (let t = 0; t < n;) { const a = 0.35 + rnd(); for (let k = 0; k < 90; k++) x[(t + k) % n] += a * Math.exp(-k / 22) * (0.7 + 0.6 * (rnd() - 0.5)); t += Math.round(SR * 0.0135 * (0.7 + 0.6 * rnd())); } for (const [f, q, g] of [[52, 3, 1.1], [88, 3, 1], [150, 3, 0.6], [330, 2, 0.25], [900, 1.5, 0.08]]) resonate(x, o, f, q, g); return settle(o, 1, 0.30); }

// A continuous wash underneath individual drops hitting glass and metal.
// The resonators wrap around the buffer, including drops near its end.
function rainLoop() {
  seed = 173;
  const n = Math.round(SR * 3.7), x = new Float32Array(n), o = new Float32Array(n);
  for (let i=0; i<n; i++) {
    const hiss = rnd() - .5;
    x[i] = hiss * .045 + (rnd() < .006 ? hiss * rnd() : 0);
  }
  resonate(x, o, 670, 2, .28);
  resonate(x, o, 1830, 7, .8);
  resonate(x, o, 4800, 2, 1);
  return settle(o, .37, .22);
}

// A single strike of the tram gong, with an inharmonic metallic decay.
function tramGong() {
  const x = new Float32Array(SR), o = new Float32Array(SR);
  x[0] = 1;
  resonate(x, o, 855, 590, 1);
  resonate(x, o, 1770, 725, .36);
  resonate(x, o, 2770, 540, .12);
  resonate(x, o, 4300, 345, .045);
  return settle(o, .21, .11);
}

export class Sound {
  constructor() { this.on = true; this.ctx = null; this.id = null; this.boost = 0; this.cache = {}; this.layers = []; this.popT = 0; this.gear = 1; this.thr = 0; this.hidden = false; }
  /** must be called from a tap or key press the first time */
  start() {
    if (!this.on || this.hidden) return; if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older Safari */ } // otherwise the ring/silent switch mutes the game
    const c = this.ctx = new AC({ latencyHint: 'interactive' }), g = (v, to) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; };
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.18; comp.connect(c.destination); this.master = g(0, comp); this.master.gain.setTargetAtTime(0.85, c.currentTime, 0.25);
    this.dry = g(1, this.master); this.wet = g(0, this.master); const cv = c.createConvolver(), len = Math.round(c.sampleRate * 1.5), ir = c.createBuffer(2, len, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { const t = i / c.sampleRate; lp += ((Math.random() * 2 - 1) - lp) * lerp(0.6, 0.12, i / len); d[i] = lp * Math.exp(-t * 3.6) * (t < 0.012 ? 0 : 1); } for (const [t, a] of [[0.021, 0.6], [0.037, 0.5], [0.061, 0.4], [0.098, 0.3]]) d[Math.round((t + ch * 0.003) * c.sampleRate)] += a; } cv.buffer = ir; cv.connect(this.wet);
    this.cabin = c.createBiquadFilter();
    this.cabin.type = 'lowpass'; this.cabin.frequency.value = 17000; this.cabin.Q.value = .55;
    this.cabin.connect(this.dry); this.cabin.connect(cv);
    this.bus = g(1, this.cabin);
    this.eLP = c.createBiquadFilter(); this.eLP.type = 'lowpass'; this.eLP.Q.value = 0.6; this.eVol = g(0, this.bus); this.eLP.connect(this.eVol);
    const loop = (data, filter, f, q, bus = this.bus) => {
      const s = c.createBufferSource(), v = g(0, bus);
      s.buffer = data instanceof Float32Array ? this.buf(data) : data;
      s.loop = true; let to = v;
      if (filter) {
        const b = c.createBiquadFilter();
        b.type = filter; b.frequency.value = f; b.Q.value = q;
        b.connect(v); to = b; s.f = b;
      }
      s.connect(to); s.start(0, Math.random());
      return { s, v: v.gain, f: s.f };
    };
    this.white = this.buf(noiseLoop(2.2, [[300, 0.5, 0.3], [1500, 0.5, 0.6], [5000, 0.6, 1]]));
    this.squeal = loop(squealLoop());
    this.wind = loop(noiseLoop(2.6, [[180, 0.6, 1], [420, 0.7, 0.8], [900, 0.8, 0.35]]), 'lowpass', 500, 0.4);
    this.road = loop(noiseLoop(1.9, [[70, 1, 1], [160, 1, 0.6]]));
    this.cobble = loop(cobbleLoop());
    this.whoosh = loop(this.white, 'bandpass', 2200, 1.4);
    this.intake = loop(this.white, 'bandpass', 700, 4);
    this.gravel = loop(noiseLoop(1.7, [[250, .6, .6], [1100, .9, .8], [3600, 1, .4]]));
    // Share buffers across layers. Everything goes through the cabin filter,
    // master volume and audio context, including one-shot tram bells.
    this.outside = g(0, this.bus);
    this.drops = loop(rainLoop(), null, 0, 0, this.outside);
    this.river = loop(this.drops.s.buffer, 'lowpass', 1250, .6, this.outside);
    this.river.s.playbackRate.value = .38;
    this.breeze = loop(this.wind.s.buffer, 'lowpass', 550, .7, this.outside);
    this.spray = loop(this.white, 'bandpass', 2000, .65, this.outside);
    this.street = loop(this.white, 'lowpass', 850, .6, this.outside);
    this.gong = this.buf(tramGong());
    this.stopped = new Set();
    this.ambientDelay = 0;
    this.squealGain = 1;
    if (this.want) this.engine(this.want); c.onstatechange = () => { if (c.state === 'interrupted') this.stalled = true; };
  }
  buf(data) { const b = this.ctx.createBuffer(1, data.length, SR); b.copyToChannel ? b.copyToChannel(data, 0) : b.getChannelData(0).set(data); return b; }
  /** switch to another car's engine */
  engine(id) {
    this.want = id; if (!this.ctx || this.id === id) return; this.id = id; const c = this.ctx, t = c.currentTime; for (const l of this.layers) { l.v.gain.cancelScheduledValues(t); l.v.gain.setTargetAtTime(0, t, 0.04); l.s.stop(t + 0.3); } const E = this.E = ENGINES[id];
    this.boost = this.blip = this.thr = this.load = 0; this.gear = 1;
    const loops = this.cache[id] ||= E.rpm.map(r => this.buf(engineLoop(id, r))); this.layers = loops.map((b, i) => { const s = c.createBufferSource(), v = c.createGain(); s.buffer = b; s.loop = true; v.gain.value = 0; s.connect(v); v.connect(this.eLP); s.start(); return { s, v, r: E.rpm[i] }; });
  }
  burst(type, f0, f1, dur, vol, q = 0.8) { const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), v = c.createGain(); s.buffer = this.white; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur); v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(vol, t + 0.006); v.gain.exponentialRampToValueAtTime(0.0005, t + dur); s.connect(b); b.connect(v); v.connect(this.bus); s.start(t, Math.random()); s.stop(t + dur + 0.02); }
  /** once per frame. rpm, throttle 0..1, speed m/s, slide 0..1, surface 1 = cobbles, 2 = loose ground, echo 0/1, hit = strength of a knock */
  update(dt, rpm, throttle, speed, slide, surface, echo, hit, gear, redline, boost=null, shift=0, seated=false) {
    if (!this.ctx || !this.on || this.hidden || !this.layers.length) return; const c = this.ctx, t = c.currentTime, E = this.E, k = 0.03, n = clamp(rpm / redline, 0, 1);
    // Ease off on upshifts and open the throttle briefly on downshifts.
    if (gear < this.gear && speed > 5) this.blip = .72;
    this.blip *= Math.exp(-dt*11);
    const pedal = Math.max(this.blip, throttle*(1-.82*clamp(shift*2,0,1)));
    const load = this.load = lerp(this.load, pedal, Math.min(1, dt*22));
    this.cabin.frequency.setTargetAtTime(seated ? 2700 : 17000, t, .08);
    // Induction resonance follows the firing frequency. The flat six opens
    // up at high revs, while the V8 keeps a lower, broader intake sound.
    const firing = rpm*E.fire.length/120;
    const harmonic = this.id==='rs6' ? 1.5 : this.id==='golf' ? 4 : 5;
    this.intake.f.frequency.setTargetAtTime(175 + harmonic*firing, t, k);
    this.intake.v.setTargetAtTime(load*n*(E.turbo ? .24 : .22+.46*n*n), t, k);
    const L = this.layers; for (let i = 0; i < L.length; i++) { const r = L[i].r, lo = i ? L[i - 1].r : 0, hi = i < L.length - 1 ? L[i + 1].r : 1e9; let a = rpm <= r ? (i ? clamp((rpm - lo) / (r - lo), 0, 1) : 1) : (hi > 1e8 ? 1 : clamp((hi - rpm) / (hi - r), 0, 1)); L[i].v.gain.setTargetAtTime(Math.sin(a * Math.PI / 2), t, 0.02); L[i].s.playbackRate.setTargetAtTime(clamp(rpm / r, 0.3, 3), t, 0.018); }
    this.eLP.frequency.setTargetAtTime(lerp(E.lp[0], E.lp[1], (0.22 + 0.78 * load) * (0.25 + 0.75 * n)) + rpm * 0.12, t, k); this.eVol.gain.setTargetAtTime(E.vol * (0.30 + 0.34 * n + 0.42 * load), t, k);
    // turbo: a soft rush as boost builds and a sigh when the driver lifts off
    if (E.turbo) { // Only the parked garage rev needs a synthetic boost curve.
      const want = load * clamp((n - 0.18) * 2.6, 0, 1);
      const previous = this.boost;
      this.boost = boost ?? previous + (want - previous) * Math.min(1, dt * (want > previous ? 2.4 : 5));
      this.whoosh.v.setTargetAtTime(this.boost * 0.20 * E.turbo, t, 0.06);
      this.whoosh.f.frequency.setTargetAtTime(1500 + 3600 * this.boost * (0.5 + 0.5 * n), t, 0.06);
      if (throttle < 0.2 && this.thr > 0.5 && previous > 0.35) this.burst('bandpass', 3600, 900, 0.38, 0.34 * E.turbo * previous, 1.1);
    } else this.whoosh.v.setTargetAtTime(0, t, 0.05);
    if (gear > this.gear && throttle > 0.6 && gear > 1) this.burst('lowpass', 260, 90, 0.12, 0.5 * E.pops); this.gear = gear; this.thr = throttle < 0.2 ? throttle : Math.max(throttle, this.thr - dt * 2);
    this.popT -= dt; if (throttle < 0.08 && n > 0.45 && this.popT < 0) { this.popT = 0.06 + Math.random() * 0.22; if (Math.random() < E.pops) this.burst('lowpass', 900, 160, 0.06, 0.16 + 0.18 * Math.random()); }
    this.squeal.v.setTargetAtTime(slide * slide * 0.42 * this.squealGain * (surface===2 ? .08 : surface===1 ? .35 : 1), t, 0.05); this.squeal.s.playbackRate.setTargetAtTime(0.80 + 0.22 * slide + Math.min(0.12, speed * 0.002), t, 0.08);
    const w = clamp(speed / 80, 0, 1); this.wind.v.setTargetAtTime(w * w * (seated ? .3 : .75), t, 0.1); this.wind.f.frequency.setTargetAtTime(300 + 1900 * w, t, 0.1); this.road.v.setTargetAtTime(clamp(speed / 45, 0, 1) * 0.22, t, 0.1);
    this.gravel.v.setTargetAtTime(surface===2 ? clamp(speed/12,0,1)*(.22+.22*slide) : 0, t, .07);
    this.gravel.s.playbackRate.setTargetAtTime(.65+Math.min(1,speed/36), t, .08);
    this.cobble.v.setTargetAtTime(surface===1 ? clamp(speed / 9, 0, 1) * 0.50 : 0, t, 0.07); this.cobble.s.playbackRate.setTargetAtTime(clamp(speed / 11, 0.35, 2), t, 0.08);
    this.wet.gain.setTargetAtTime(echo ? 0.62 : 0, t, 0.12); if (hit > 0.6) { this.burst('lowpass', 420, 60, 0.26, clamp(hit * 0.10, 0.08, 0.9)); if (hit > 3) this.burst('bandpass', 2400, 700, 0.18, clamp(hit * 0.025, 0.05, 0.4)); }
  }
  /** 0..1 surface wetness, snow cover and falling rain. Omit car in the showroom. */
  environment(dt, wet=0, snow=0, hour=12, car, rain=wet, traffic) {
    if (!this.ctx || !this.on || this.hidden) return;
    const t = this.ctx.currentTime;
    if (!!car !== this.driving) {
      this.driving = !!car;
      this.outside.gain.setTargetAtTime(car ? 1 : 0, t, .06);
      this.stopped.clear();
      this.ambientDelay = 0;
    }
    // Sample the neighbourhood at 20 Hz and interpolate in Web Audio.
    if (!car || (this.ambientDelay -= dt) > 0) return;
    this.ambientDelay = .05;
    const {x,z} = car, open = isTunnel(x,z) ? 0 : 1;
    const water = open * clamp(1 - riverSd(x,z) / 80, 0, 1);
    const day = clamp((7 - Math.abs(hour - 12.5)) / 1.5, 0, 1);
    const gust = .76 + .14 * Math.sin(.81*t) + .1 * Math.sin(1.73*t);
    this.river.v.setTargetAtTime(water * (.066 + .025*Math.sin(t*2.7)), t, .22);
    this.breeze.v.setTargetAtTime(open * gust * (.024 + .039*water + .04*rain + .063*snow), t, .24);
    this.breeze.f.frequency.setTargetAtTime(410 + 600*gust + 280*snow, t, .24);
    this.drops.v.setTargetAtTime(open * rain * .14, t, .12);

    // Squelch and slush follow tyre speed even after the rain has stopped.
    const motion = clamp((car.speed + car.spin) / 23, 0, 1) * car.grip;
    this.squealGain = 1 - open * lerp(.34*wet, .91, snow);
    this.spray.v.setTargetAtTime(open * motion * lerp(.21*wet, .28, snow), t, .08);
    this.spray.f.frequency.setTargetAtTime(lerp(1500 + 2400*motion, 580 + 510*motion, snow), t, .1);

    // Blend nearby tyres and passing rail vehicles into one street channel.
    let passing = 0;
    if (traffic?.on) {
      for (const q of traffic.cars) if (q.active) {
        const d2 = (q.x-x)**2 + (q.z-z)**2;
        passing += Math.min(1, q.v/16) / (1 + d2/95);
      }
      for (const q of traffic.trams) {
        const near = 1 / (1 + ((q.x-x)**2 + (q.z-z)**2)/220);
        passing += 1.4 * near * q.v/11;
        if (q.lastStop >= 0 && q.wait > 2) this.stopped.add(q);
        if (q.wait <= 0 && this.stopped.delete(q) && near > .05 && open) {
          const bell = this.ctx.createBufferSource(), gain = this.ctx.createGain();
          bell.buffer = this.gong; gain.gain.value = .39 * near;
          bell.connect(gain); gain.connect(this.outside); bell.start();
        }
      }
    }
    const city = open * (.01 + .046*day) * (1 - .5*water);
    this.street.v.setTargetAtTime(city + .23*Math.min(1.3, passing), t, .09);
    this.street.f.frequency.setTargetAtTime(480 + 400*day + 1650*Math.min(1, passing), t, .09);
  }
  setOn(v) { this.on = v; if (v) { this.start(); this.master?.gain.setTargetAtTime(0.85, this.ctx.currentTime, 0.05); } else if (this.ctx) { this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04); setTimeout(() => { if (!this.on) this.ctx.suspend().catch(() => {}); }, 220); } }
  /** the page went to the background or came back */
  sleep(v) { this.hidden = v; if (!this.ctx || !this.on) return; if (v) this.ctx.suspend().catch(() => {}); else this.ctx.resume().catch(() => {}); }
}
