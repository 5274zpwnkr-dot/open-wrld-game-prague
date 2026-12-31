// Touch buttons and keyboard. Fills one shared input object.
export const input = { steer: 0, gas: 0, brake: 0, hand: 0 };
const keys = new Set(), tilt = { on: false, v: 0, zero: null, raw: 0, seen: 0, angle: null }, touch = { left: false, right: false, gas: false, brake: false, hand: false }, pointers = new Map(), handlers = {};
export const on = (name, fn) => { handlers[name] = fn; };
const MAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', Space: 'hand' };
let steering = null, axis = 0;
function steerAt(x) {
  const pad = document.getElementById('p-steer');
  const r = pad.getBoundingClientRect();
  const raw = r.width ? Math.max(-1, Math.min(1, (x - r.left - r.width/2) / (r.width/2 - 22))) : 0;
  // A small centre dead zone and a gentler response near straight ahead.
  const amount = Math.max(0, (Math.abs(raw) - 0.045) / 0.955);
  axis = Math.sign(raw) * amount * (0.65 + 0.35 * amount);
  pad.style.setProperty('--pos', raw * (r.width/2 - 22) + 'px');
}
function releaseSteering() {
  steering = null; axis = 0;
  document.getElementById('p-steer').style.removeProperty('--pos');
}
function apply() {
  const k = n => touch[n] || keys.has(n); const s = (k('right') ? 1 : 0) - (k('left') ? 1 : 0); input.steer = s || (tilt.on ? tilt.v : axis); input.gas = k('gas') ? 1 : 0; input.brake = k('brake') ? 1 : 0; input.hand = k('hand') ? 1 : 0;
}
export function releaseAll() { keys.clear(); pointers.clear(); releaseSteering(); for (const k in touch) touch[k] = false; document.querySelectorAll('.pad.on').forEach(e => e.classList.remove('on')); apply(); }
export function initControls() {
  const pads = [...document.querySelectorAll('.pad')];
  const refresh = () => { for (const p of pads) { const n = p.dataset.k; let v = false; for (const q of pointers.values()) if (q === n) v = true; touch[n] = v; p.classList.toggle('on', v); } apply(); };
  const under = (x, y) => { // a finger may slide from one button to its neighbour
    let best = null, bd = 34; for (const p of pads) { const r = p.getBoundingClientRect(); if (!r.width) continue; const dx = Math.max(r.left - x, 0, x - r.right), dy = Math.max(r.top - y, 0, y - r.bottom), d = Math.hypot(dx, dy); if (d < bd) { bd = d; best = p.dataset.k; } } return best; };
  const zone = document.getElementById('pads');
  const start = e => { const k = under(e.clientX, e.clientY); if (!k) return; e.preventDefault();
    if (k === 'steer') {
      if (steering !== null) return;
      steering = e.pointerId; steerAt(e.clientX);
    }
    pointers.set(e.pointerId, k); refresh(); };
  const move = e => { if (!pointers.has(e.pointerId)) return; if (steering === e.pointerId) { steerAt(e.clientX); apply(); return; }
    const k = under(e.clientX, e.clientY);
    pointers.set(e.pointerId, k === 'steer' ? null : k); refresh(); };
  const end = e => { if (e.pointerId === steering) releaseSteering(); if (pointers.delete(e.pointerId)) refresh(); };
  zone.addEventListener('pointerdown', start); addEventListener('pointermove', move, { passive: true }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) addEventListener(t, end);
  addEventListener('keydown', e => { if (e.target.type==='range' || e.repeat || e.metaKey || e.ctrlKey) return; const k = MAP[e.code]; if (k) { keys.add(k); apply(); e.preventDefault(); } else if (e.code === 'KeyC') handlers.camera?.(); else if (e.code === 'KeyR') handlers.reset?.(); });
  addEventListener('keyup', e => { const k = MAP[e.code]; if (k) { keys.delete(k); apply(); } });
  for (const t of ['blur', 'pagehide']) addEventListener(t, releaseAll); document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });
  // no zooming, scrolling, selecting or long-press menus on iOS
  for (const t of ['gesturestart', 'gesturechange', 'gestureend', 'contextmenu', 'selectstart', 'dblclick']) document.addEventListener(t, e => e.preventDefault(), { passive: false });
  document.addEventListener('touchmove', e => { if (!e.target.closest('.scroll, input')) e.preventDefault(); }, { passive: false });
  let last = 0; document.addEventListener('touchend', e => { const n = Date.now(); if (n - last < 350 && !e.target.closest('button, .scroll, input')) e.preventDefault(); last = n; }, { passive: false });
}

// ---------------------------------------------------------------- steering by tilting the phone
const RAD = Math.PI / 180, screenAngle = () => { const a = screen.orientation && typeof screen.orientation.angle === 'number' ? screen.orientation.angle : window.orientation || 0; return ((a % 360) + 360) % 360; };
/** How far the phone is turned like a steering wheel, in degrees, from the direction of gravity. */
export function wheelAngle(beta, gamma, screenDeg) {
  const b = beta * RAD, g = gamma * RAD, gx = Math.cos(b) * Math.sin(g), gy = -Math.sin(b), a = screenDeg * RAD, right = gx * Math.cos(a) - gy * Math.sin(a), down = -gx * Math.sin(a) - gy * Math.cos(a);
  return Math.atan2(down < -0.25 ? -right : right, Math.max(0.34, Math.abs(down))) / RAD; // (also right if a browser reports the other landscape direction)
}
function onTilt(e) {
  if (e.beta === null || e.gamma === null) return; const a = screenAngle(); tilt.seen++; tilt.raw = wheelAngle(e.beta, e.gamma, a);
  if (tilt.angle !== a) { tilt.angle = a; tilt.zero = null; } if (tilt.zero === null) tilt.zero = Math.abs(tilt.raw) < 25 ? tilt.raw : 0; // the way it is held now counts as straight ahead
  const d = tilt.raw - tilt.zero, m = Math.max(0, Math.abs(d) - 1.2) / 24; tilt.v = Math.sign(d) * Math.min(1, Math.pow(m, 1.2)); apply();
}
/** Must be called from a tap. Resolves to '' when tilting works, otherwise to a sentence that says why not. */
export async function startTilt() {
  const D = window.DeviceOrientationEvent; if (!D) return 'This device has no motion sensor, so steering stays on the buttons.';
  if (typeof D.requestPermission === 'function') { let r = 'denied'; try { r = await D.requestPermission(); } catch { /* not allowed here */ } if (r !== 'granted') return 'Motion access was not allowed, so steering stays on the buttons. Close and reopen the page to be asked again.'; }
  tilt.seen = 0; tilt.zero = null; tilt.angle = null; tilt.v = 0; addEventListener('deviceorientation', onTilt); await new Promise(r => setTimeout(r, 900));
  if (!tilt.seen) { removeEventListener('deviceorientation', onTilt); return 'No signal from the motion sensor, so steering stays on the buttons.'; } tilt.on = true; apply(); return '';
}
export function stopTilt() { tilt.on = false; tilt.v = 0; removeEventListener('deviceorientation', onTilt); apply(); }
export function centreTilt() { tilt.zero = tilt.raw; tilt.v = 0; apply(); }
