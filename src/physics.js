// Car physics. No Three.js and no page access, so it can be tested on its own in Node.
//
// Conventions: heading h = 0 points north (-z) and grows clockwise. In the car's own frame
// u is forward speed, v is sideways speed (+ = right) and r is the yaw rate (+ = clockwise).

export const G = 9.81, RHO = 1.2, STEP = 1 / 120;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// torque: [rpm, Nm] points at full throttle
export const SPECS = {
  golf: {
    id: 'golf', mass: 1455 + 75, L: 2.63, cg: 0.40, h: 0.52, track: 1.54, len: 4.29, wid: 1.79, wheelR: 0.325,
    torque: [[800, 180], [1600, 370], [5000, 370], [5250, 354], [6500, 286], [6800, 250]], idle: 850, redline: 6700, launch: 2600,
    gears: [3.72, 1.98, 1.50, 1.17, 0.96, 0.80, 0.66], final: 4.0, shift: 0.14, eff: 0.90, rot: 1.07,
    front: 1, CdA: 0.68, Cl: 0.80, vmax: 250 / 3.6, muF: 1.02, muR: 1.09, muLong: 1.32, launchMu: 0.96,
    peakF: 0.125, peakR: 0.115, steerMax: 0.60, fast: 0.05, turnIn: 6.4, inertia: 1.0, yawDamp: 1.0, counter: 0.62, tc: 0.90, rollK: 0.075, pitchK: 0.040, spring: 11, brake: 1.15,
  },
  rs6: {
    id: 'rs6', mass: 2090 + 75, L: 2.93, cg: 0.455, h: 0.55, track: 1.66, len: 5.00, wid: 1.95, wheelR: 0.363,
    torque: [[800, 330], [1500, 640], [2300, 850], [4500, 850], [5200, 846], [6000, 737], [7000, 570]], idle: 750, redline: 7000, launch: 3000,
    gears: [4.71, 3.14, 2.11, 1.67, 1.29, 1.0, 0.84, 0.67], final: 3.2, shift: 0.13, eff: 0.86, rot: 1.07,
    front: 0.42, CdA: 0.80, Cl: 1.45, vmax: 305 / 3.6, muF: 1.10, muR: 1.17, muLong: 1.16, launchMu: 1.0,
    peakF: 0.120, peakR: 0.115, steerMax: 0.56, fast: 0.25, turnIn: 4.6, inertia: 1.12, yawDamp: 1.5, counter: 0.66, tc: 0.92, rollK: 0.055, pitchK: 0.031, spring: 13, brake: 1.22,
  },
  gt3: {
    id: 'gt3', mass: 1430 + 75, L: 2.46, cg: 0.60, h: 0.46, track: 1.55, len: 4.56, wid: 1.85, wheelR: 0.348,
    torque: [[900, 230], [2500, 350], [4000, 400], [5000, 425], [6250, 460], [7500, 446], [8250, 426], [9000, 385]], idle: 900, redline: 9000, launch: 6200,
    gears: [3.75, 2.38, 1.72, 1.34, 1.11, 0.96, 0.84], final: 3.76, shift: 0.09, eff: 0.92, rot: 1.06,
    front: 0, CdA: 0.70, Cl: 0.36, vmax: 318 / 3.6, muF: 1.24, muR: 1.25, muLong: 1.25, launchMu: 1.0,
    peakF: 0.112, peakR: 0.125, steerMax: 0.62, fast: 0.10, turnIn: 8.2, inertia: 0.94, yawDamp: 0.55, counter: 0.74, tc: 1.05, rollK: 0.032, pitchK: 0.019, spring: 17, brake: 1.34,
  },
};

function torqueAt(c, rpm) {
  if (rpm <= c[0][0]) return c[0][1];
  for (let i = 1; i < c.length; i++) if (rpm < c[i][0]) return lerp(c[i - 1][1], c[i][1], (rpm - c[i - 1][0]) / (c[i][0] - c[i - 1][0]));
  return c[c.length - 1][1];
}
// Normalised tyre curve: 1 at the peak slip angle, then a gentle fall-off so slides are easy to catch.
function tyre(a, peak) {
  const s = Math.abs(a) / peak;
  const f = s < 1 ? s * (1.75 - 0.75 * s * s * (1 + 0.0 * s)) / 1.0 : 1 - 0.17 * (1 - 1 / (1 + (s - 1) * 0.9));
  return Math.min(1, f) * Math.sign(a);
}

export class Car {
  constructor(spec) {
    this.x = 0; this.y = 0; this.z = 0; this.h = 0; this.u = 0; this.v = 0; this.r = 0;
    this.px = 0; this.py = 0; this.pz = 0; this.ph = 0; // previous step, for interpolation
    this.vy = 0; this.steer = 0; this.steerIn = 0; this.throttle = 0; this.brake = 0; this.hand = 0;
    this.gear = 1; this.rpm = 800; this.shiftT = 0; this.shiftLock = 0; this.reverseDelay = 0; this.reverse = false;
    this.gPitch = 0; this.gRoll = 0; this.pitch = 0; this.roll = 0; this.dPitch = 0; this.dRoll = 0; this.pPitch = 0; this.pRoll = 0;
    this.ax = 0; this.ay = 0; this.slipF = 0; this.slipR = 0; this.spin = 0; this.wheelA = 0; this.wheelRA = 0; this.pWheelA = 0; this.pWheelRA = 0;
    this.load = 0; this.hit = 0; this.hitX = 0; this.hitZ = 0; this.odo = 0; this.onPave = 0; this.wh = new Float64Array(4); this.pSteer = 0; this.lim = 0;
    this.q = { sd: 0, nx: 0, nz: 0, y: 0, rsd: 0 }; this.obs = []; this.contact = 0; this.edge = -1; this.surface = 0;
    this.setSpec(spec);
  }
  setSpec(s) {
    this.s = s; // cg = share of weight on the rear axle
    this.a = s.L * s.cg; this.b = s.L * (1 - s.cg);
    this.I = s.mass * this.a * this.b * 1.15 * s.inertia; this.gear = 1; this.rpm = s.idle; this.shiftT = 0; this.reverse = false;
    this.rad = s.wid / 2; this.cOff = s.len / 2 - this.rad;
    // pick a gear that suits the current speed
    while (this.gear < s.gears.length && this.rpmFor(this.gear, Math.abs(this.u)) > s.redline * 0.75) this.gear++;
  }
  place(x, z, h, world) {
    this.x = x; this.z = z; this.h = h; this.u = this.v = this.r = 0; this.vy = 0; this.steer = this.steerIn = this.pSteer = 0; this.gear = 1; this.reverseDelay = 0; this.reverse = false; this.shiftT = 0; this.rpm = this.s.idle;
    this.dPitch = this.dRoll = this.pitch = this.roll = 0; this.ax = this.ay = 0; this.hit = 0; this.spin = 0; this.throttle = this.brake = 0;
    this.ground(world, true); this.sync();
  }
  sync() { this.px = this.x; this.py = this.y; this.pz = this.z; this.ph = this.h; this.pPitch = this.gPitch + this.pitch; this.pRoll = this.gRoll + this.roll; this.pWheelA = this.wheelA; this.pWheelRA = this.wheelRA; this.pSteer = this.steer; }
  rpmFor(g, u) { return u / this.s.wheelR * this.s.gears[g - 1] * this.s.final * 9.5493; }
  get speed() { return Math.hypot(this.u, this.v); }
  get kmh() { return Math.hypot(this.u, this.v) * 3.6; }

  /** Read the ground under the four wheels and follow it smoothly. */
  ground(world, snap) {
    const s = this.s, fx = Math.sin(this.h), fz = -Math.cos(this.h), rx = -fz, rz = fx, t = s.track / 2;
    let sum = 0, pave = 0;
    for (let i = 0; i < 4; i++) {
      const lo = i < 2 ? this.a : -this.b, la = i & 1 ? t : -t;
      const y = world.height(this.x + fx * lo + rx * la, this.z + fz * lo + rz * la, this.q);
      this.wh[i] = y; sum += y; if (this.q.rsd > 0.1) pave++;
    }
    this.onPave = pave;
    // height at the centre of gravity from the plane through the wheels
    const f = (this.wh[0] + this.wh[1]) / 2, b = (this.wh[2] + this.wh[3]) / 2, y = b + (f - b) * (this.b / s.L);
    const gp = Math.atan2(f - b, s.L), gr = Math.atan2((this.wh[0] + this.wh[2]) / 2 - (this.wh[1] + this.wh[3]) / 2, s.track); // + = nose up, + = left side up
    if (snap) { this.y = y; this.vy = 0; this.gPitch = gp; this.gRoll = gr; return; }
    const pr = this.y + this.vy * STEP, e = y - pr;
    this.y = pr + e * 0.30; this.vy += 0.055 * e / STEP;
    if (Math.abs(e) > 1.5) { this.y = y; this.vy = 0; }
    this.gPitch += (gp - this.gPitch) * 0.16; this.gRoll += (gr - this.gRoll) * 0.16;
  }

  /** input: {steer -1..1, gas 0..1, brake 0..1, hand 0..1} */
  step(input, world) {
    const s = this.s, dt = STEP; this.sync();
    let { u, v, r } = this; const spd = Math.hypot(u, v), au = Math.abs(u);

    // ---- pedals and steering, smoothed
    let gas = input.gas, brk = input.brake;
    // After braking to a stop, allow time to lift a thumb before backing up.
    // A fresh press at rest still reverses immediately.
    if (input.brake < 0.05) this.reverseDelay = 0;
    else if (u > 0.3) this.reverseDelay = 0.2;
    else this.reverseDelay = Math.max(0, this.reverseDelay - dt);
    if (this.reverse) { if (input.gas > 0.05 && u > -0.8) this.reverse = false; else { gas = input.brake; brk = input.gas; } }
    else if (input.brake > 0.05 && input.gas < 0.05 && this.reverseDelay === 0 && spd < 0.3) { this.reverse = true; gas = input.brake; brk = 0; }
    this.throttle += clamp(gas - this.throttle, -dt * 9, dt * 7); this.brake += clamp(brk - this.brake, -dt * 14, dt * 18); this.hand += clamp(input.hand - this.hand, -dt * 10, dt * 14);
    // quicker return to centre than turn-in; calmer at speed
    const town = 1 - sstep(15, 36, spd);
    const returning = input.steer * this.steerIn < 0 || Math.abs(input.steer) < Math.abs(this.steerIn);
    const rate = s.turnIn * (1 + 0.6 * town) / (1 + spd / 38) * (returning ? 1.7 : 1);
    this.steerIn += clamp(input.steer - this.steerIn, -rate * dt, rate * dt);
    const beta = spd > 2 && u > 0 ? Math.atan2(v, u) : 0;
    const down = 0.5 * RHO * s.Cl * spd * spd, mu = this.surface === 1 ? 0.96 : 1;
    const grip = mu * (1 + 0.09 * town);
    const ayMax = s.muF * grip * (G + down / s.mass);
    const dMax = Math.min(s.steerMax, s.L * ayMax / Math.max(9, u * u) + s.peakF * lerp(0.82, 0.62 + s.fast * sstep(58, 84, spd), sstep(16, 62, spd)));
    // With less grip to turn on the brakes, avoid winding on excess lock.
    let delta = this.steerIn * dMax * (1 - 0.48 * this.brake * sstep(3, 10, spd));
    // Ease into counter-steer only above tight-turn speeds, where sideways
    // motion is a slide rather than the natural arc of the front wheels.
    delta += s.counter * beta * sstep(9, 19, spd) * Math.min(1, Math.abs(beta) / 0.03);
    delta = clamp(delta, -0.72, 0.72);
    this.steer += clamp(delta - this.steer, -7 * dt, 7 * dt); delta = this.steer;

    // ---- engine and gearbox
    const nG = s.gears.length, whU = au + this.spin * 0.35;
    let rpm = this.rpmFor(this.gear, whU);
    this.shiftLock -= dt;
    if (this.reverse) { this.gear = 1; }
    else if (this.shiftT <= 0 && this.shiftLock <= 0) {
      const up = lerp(s.redline * 0.42, s.redline * 0.985, sstep(0.25, 0.95, this.throttle)), next = this.gear < nG ? this.rpmFor(this.gear + 1, whU) : 0;
      if (this.gear < nG && rpm > up && next > s.idle * 1.35) { this.gear++; this.shiftT = s.shift; this.shiftLock = 0.35; }
      else if (this.gear > 1) {
        const dn = lerp(s.redline * 0.2, s.redline * 0.66, sstep(0.3, 0.95, Math.max(this.throttle, this.brake * 0.55)));
        if (this.rpmFor(this.gear - 1, au) < dn) { this.gear--; this.shiftT = s.shift * 0.8; this.shiftLock = 0.22; }
      }
      rpm = this.rpmFor(this.gear, whU);
    }
    if (this.shiftT > 0) this.shiftT -= dt;
    const launch = lerp(s.idle, s.launch, this.throttle), eng = clamp(Math.max(rpm, launch * (1 - sstep(0, 14, au)) + rpm * sstep(0, 14, au)), s.idle, s.redline);
    this.rpm += (eng - this.rpm) * Math.min(1, dt * 22);
    let drive = 0;
    const lim = clamp((s.vmax + 0.35 - spd) / 0.7, 0, 1); this.lim = lim;
    if (this.throttle > 0) {
      let T = torqueAt(s.torque, eng) * this.throttle; if (rpm > s.redline + 60) T = 0;
      drive = T * s.gears[this.gear - 1] * s.final * s.eff / s.wheelR * (this.shiftT > 0 ? 0.25 : 1) * lim;
      if (this.reverse) drive = -drive * clamp((11 + u) / 3, 0, 1);
    } else if (au > 1.5 && !this.reverse) drive = -Math.min(900, eng * 0.085 * s.gears[this.gear - 1] * 0.45);

    // ---- loads
    const W = s.mass * G + down, trans = clamp(s.mass * this.ax * s.h / s.L, -0.4 * W, 0.4 * W);
    const Fzf = Math.max(0.08 * W, W * this.b / s.L - trans), Fzr = Math.max(0.08 * W, W * this.a / s.L + trans);

    // ---- longitudinal forces per axle, limited by grip
    const Ltot = s.muLong * mu * (au < 12 ? lerp(s.launchMu, 1, sstep(2, 12, au)) : 1);
    const capF = Ltot * Fzf * Math.min(1, s.tc), capR = Ltot * Fzr * s.tc;
    // At tight town corners, traction control leaves the driven tyres grip to steer.
    // The RS 6 can spread the torque across both axles.
    if (drive > 0) {
      const corner = sstep(0.2, 1, Math.abs(this.steerIn)) * sstep(3, 9, spd) * town;
      const available = s.front === 1 ? capF : s.front === 0 ? capR : capF + capR;
      drive = lerp(drive, Math.min(drive, 0.48 * available), corner);
    }
    drive *= 1 - this.brake;
    let fxf = drive * s.front, fxr = drive * (1 - s.front);
    const over = Math.max(0, Math.abs(fxr) - capR) + Math.max(0, Math.abs(fxf) - capF);
    if (s.front > 0 && s.front < 1) { // AWD: spare torque moves to the axle that can use it
      const ex = Math.max(0, fxf - capF); fxf -= ex; fxr += ex; const ey = Math.max(0, fxr - capR); fxr -= ey; fxf += ey;
    }
    fxf = clamp(fxf, -capF, capF); fxr = clamp(fxr, -capR, capR);
    const spinTarget = drive > 0 ? clamp(over / s.mass * 0.9, 0, 5) : 0; this.spin += (spinTarget - this.spin) * Math.min(1, dt * 8);
    // Brake balance follows the load transfer. Keep more of the unloaded rear tyres'
    // grip for cornering so braking in a bend doesn't swing the tail around.
    const dir = u > 0.05 ? 1 : u < -0.05 ? -1 : 0;
    const brake = this.brake * s.brake * mu * dir;
    const turn = Math.min(1, Math.abs(this.steerIn) + Math.abs(this.ay) / G * 0.5);
    fxf -= brake * Fzf * (1 - 0.12 * turn);
    fxr -= brake * Fzr * (1 - 0.55 * turn);
    let latR = 1;
    if (this.hand > 0.02) { const hb = this.hand * 0.62 * s.muR * Fzr; fxr = fxr * (1 - 0.8 * this.hand) - dir * hb; latR = 1 - 0.56 * this.hand; }

    // ---- lateral forces
    const uu = Math.max(au, 2.5), af = Math.atan2(v + this.a * r, uu) - delta * (u < 0 ? -1 : 1), ar = Math.atan2(v - this.b * r, uu);
    this.slipF = af; this.slipR = ar;
    const Df = s.muF * grip * Fzf, Dr = s.muR * grip * Fzr;
    const cF = Math.sqrt(Math.max(0.12, 1 - (fxf / (Df * 1.12)) ** 2)), cR = Math.sqrt(Math.max(0.15, 1 - (fxr / (Dr * 1.12)) ** 2)) * latR;
    const Fyf = -Df * cF * tyre(af, s.peakF), Fyr = -Dr * cR * tyre(ar, s.peakR);

    // ---- slopes, drag, integration
    const gx = -G * Math.sin(this.gPitch), gy = -G * Math.sin(-this.gRoll) * -1;
    const drag = 0.5 * RHO * s.CdA * spd, roll = au > 0.2 ? 0.011 * s.mass * G * Math.sign(u) : 0;
    const cd = Math.cos(delta), sd = Math.sin(delta), sg = u < 0 ? -1 : 1;
    let Fx = fxf * cd - Fyf * sd * sg + fxr - drag * u - roll, Fy = Fyf * cd + fxf * sd + Fyr - drag * v;
    const ax = Fx / (s.mass * s.rot), ay = Fy / s.mass;
    const uPrev = u;
    u += (ax + gx + v * r) * dt; v += (ay + gy - u * r) * dt;
    r += (this.a * (Fyf * cd + fxf * sd) - this.b * Fyr) / this.I * dt;
    r -= r * s.yawDamp * dt * sstep(4, 20, spd) * (1 - 0.55 * town) * (1 + spd * 0.045);
    // Stability control: if the rear tyres approach their peak slip angle,
    // bleed off yaw in excess of what the actual cornering force can sustain.
    // Leave deliberate handbrake slides alone.
    if (u > 5 && ar * r < 0) {
      const assist = sstep(0.55, 1, Math.abs(ar) / s.peakR) * (1 - this.hand);
      const stableYaw = ay / u + 2 * ar;
      r += (stableYaw - r) * assist * 16 * dt;
    }
    // a big slide winds up more slowly, which gives the driver time to catch it
    const ab = Math.abs(beta); if (ab > 0.42 && r * beta < 0) r -= r * clamp((ab - 0.42) * 14, 0, 9) * dt;
    this.ax += (ax - this.ax) * 0.12; this.ay += (ay - this.ay) * 0.12;
    // brakes never push the car the other way
    if ((this.brake > 0.05 || this.hand > 0.3) && uPrev * u < 0) u = 0;
    // walking pace: roll without slipping, so there is no jitter
    const k = 1 - sstep(1.2, 5.5, Math.hypot(u, v));
    if (k > 0) { const rk = u * Math.tan(clamp(delta, -0.6, 0.6)) / s.L; r += (rk - r) * k * 0.35; v += (this.b * rk - v) * k * 0.35; }
    if (this.throttle < 0.02 && Math.abs(u) < 0.35) { u *= 0.7; v *= 0.7; r *= 0.7; if (Math.abs(u) < 0.06) { u = 0; v = 0; r = 0; } }
    r = clamp(r, -3.2, 3.2);

    // ---- move
    const fx = Math.sin(this.h), fz = -Math.cos(this.h);
    this.x += (fx * u - fz * v) * dt; this.z += (fz * u + fx * v) * dt; this.h += r * dt;
    this.u = u; this.v = v; this.r = r; this.odo += Math.abs(u) * dt;
    this.collide(world);
    this.ground(world, false);
    this.wheelA += (this.u + (s.front > 0 ? this.spin : 0)) / s.wheelR * dt; this.wheelRA += (this.hand > 0.5 ? 0 : (this.u + (s.front < 1 ? this.spin : 0))) / s.wheelR * dt;

    // ---- body lean on its springs
    // Spring rates in rad/s, pitch and roll in radians per g. Positive roll
    // raises the left side, so a right turn (positive ay) needs negative roll.
    const tp = clamp(this.ax * s.pitchK / G, -0.05, 0.05);
    const tr = clamp(-this.ay * s.rollK / G, -0.085, 0.085);
    const kSpring = s.spring * s.spring, damping = 1.4 * s.spring;
    this.dPitch += ((tp - this.pitch) * kSpring - this.dPitch * damping) * dt; this.pitch += this.dPitch * dt;
    this.dRoll += ((tr - this.roll) * kSpring - this.dRoll * damping) * dt; this.roll += this.dRoll * dt;
    if (this.hit > 0) this.hit = Math.max(0, this.hit - dt * 3);
  }

  /** Push the car (three circles along its length) out of walls and obstacles. */
  collide(world) {
    const s = this.s, m = s.mass; this.contact = 0;
    for (let c = -1; c <= 1; c++) {
      const fx = Math.sin(this.h), fz = -Math.cos(this.h), off = c * this.cOff;
      let cx = this.x + fx * off, cz = this.z + fz * off;
      world.query(cx, cz, this.q); if (c === 0) { this.edge = this.q.edge; this.surface = this.q.cobble ? 1 : 0; }
      const pen = this.q.sd + this.rad;
      if (pen > 0 && this.q.sd < 900) { this.push(cx, cz, -this.q.nx, -this.q.nz, pen, 0, 0, 0, null); }
      if (world.obstacles) {
        cx = this.x + fx * off; cz = this.z + fz * off;
        const n = world.obstacles(cx, cz, this.rad, this.obs);
        for (let i = 0; i < n; i++) { const o = this.obs[i]; this.push(cx, cz, o.nx, o.nz, o.pen, o.vx, o.vz, o.mass, o.ref); }
      }
    }
  }
  // n points away from the obstacle, towards the car
  push(cx, cz, nx, nz, pen, ovx, ovz, om, ref) {
    const s = this.s, m = s.mass; this.x += nx * pen; this.z += nz * pen; this.contact = 1;
    const fx = Math.sin(this.h), fz = -Math.cos(this.h), rx = -fz, rz = fx;
    const kx = cx - nx * this.rad - this.x, kz = cz - nz * this.rad - this.z; // lever arm from CG to the contact
    // world velocity of the contact point (clockwise yaw seen from above: dx = -kz*r, dz = kx*r)
    let wx = fx * this.u + rx * this.v, wz = fz * this.u + rz * this.v;
    const vx = wx - kz * this.r - ovx, vz = wz + kx * this.r - ovz, vn = vx * nx + vz * nz;
    if (vn >= 0) return;
    const arm = kx * nz - kz * nx, tx = -nz, tz = nx, vt = vx * tx + vz * tz, im = 1 / m + (om ? 1 / om : 0);
    const e = vn < -3 ? 0.18 : 0, J = -(1 + e) * vn / (im + arm * arm / this.I);
    // side friction is light, so a glancing hit costs only a little speed
    const Jt = clamp(-vt / (im * 1.6), -0.07 * J, 0.07 * J);
    wx += (nx * J + tx * Jt) / m; wz += (nz * J + tz * Jt) / m;
    this.r = clamp(this.r + arm * J / this.I * 0.85, -2.6, 2.6);
    this.u = wx * fx + wz * fz; this.v = wx * rx + wz * rz;
    const hard = -vn; if (hard > this.hit) { this.hit = Math.min(20, hard); this.hitX = cx - nx * this.rad; this.hitZ = cz - nz * this.rad; }
    if (ref && ref.bump) ref.bump(-nx * J, -nz * J, cx - nx * this.rad, cz - nz * this.rad, hard);
  }
}

/** Static obstacles (towers, statues, pillars...) in a small lookup grid. */
export class ObstacleGrid {
  constructor(cell = 20) { this.cell = cell; this.map = new Map(); this.pool = Array.from({ length: 24 }, () => ({ nx: 0, nz: 0, pen: 0, vx: 0, vz: 0, mass: 0, ref: null })); this.all = []; this.dyn = []; }
  key(a, b) { return (a + 512) * 1024 + (b + 512); }
  add(o, r) { this.all.push(o); const c = this.cell; for (let a = Math.floor((o.x - r) / c); a <= Math.floor((o.x + r) / c); a++) for (let b = Math.floor((o.z - r) / c); b <= Math.floor((o.z + r) / c); b++) { const k = this.key(a, b); let l = this.map.get(k); if (!l) this.map.set(k, l = []); l.push(o); } }
  circle(x, z, r) { this.add({ x, z, r }, r + 3); }
  /** box with half sizes hx (along ux) and hz; dir = heading of the local -z axis */
  box(x, z, hx, hz, heading = 0) { this.add({ x, z, hx, hz, c: Math.cos(heading), s: Math.sin(heading) }, Math.hypot(hx, hz) + 3); }
  test(o, x, z, rad, out) {
    if (o.r !== undefined) {
      const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz), p = rad + o.r - d; if (p <= 0) return false;
      if (d < 1e-4) { out.nx = 1; out.nz = 0; } else { out.nx = dx / d; out.nz = dz / d; } out.pen = p; return true;
    }
    const dx = x - o.x, dz = z - o.z, a = dx * o.c + dz * o.s, b = -dx * o.s + dz * o.c; // local coordinates
    const qx = clamp(a, -o.hx, o.hx), qz = clamp(b, -o.hz, o.hz); let ex = a - qx, ez = b - qz, d = Math.hypot(ex, ez);
    if (d >= rad) return false;
    if (d < 1e-5) { const px = o.hx - Math.abs(a), pz = o.hz - Math.abs(b); if (px < pz) { ex = a < 0 ? -1 : 1; ez = 0; out.pen = px + rad; } else { ex = 0; ez = b < 0 ? -1 : 1; out.pen = pz + rad; } } else { ex /= d; ez /= d; out.pen = rad - d; }
    out.nx = ex * o.c - ez * o.s; out.nz = ex * o.s + ez * o.c; return true;
  }
  /** fixed = true leaves out the moving cars */
  find(x, z, rad, res, fixed = false) {
    let n = 0; const l = this.map.get(this.key(Math.floor(x / this.cell), Math.floor(z / this.cell)));
    if (l) for (let i = 0; i < l.length && n < 8; i++) { const p = this.pool[n]; if (this.test(l[i], x, z, rad, p)) { p.vx = p.vz = p.mass = 0; p.ref = null; res[n++] = p; } }
    if (!fixed) for (let i = 0; i < this.dyn.length && n < 12; i++) { const o = this.dyn[i]; if (!o.active || Math.abs(o.x - x) > 12 || Math.abs(o.z - z) > 12) continue; const p = this.pool[n]; if (this.test(o, x, z, rad, p)) { p.vx = o.vx; p.vz = o.vz; p.mass = o.mass; p.ref = o; res[n++] = p; } }
    return n;
  }
}
/** Endless flat road used by the acceleration tests. */
export const FLAT = { height: (x, z, q) => { q.rsd = -5; return 0; }, query: (x, z, q) => { q.sd = -99; q.edge = -1; q.nx = 0; q.nz = 0; return q; } };
