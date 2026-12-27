// Touch buttons and keyboard. Fills one shared input object.
export const input = { steer: 0, gas: 0, brake: 0, hand: 0 };
const keys = new Set(), touch = { left: false, right: false, gas: false, brake: false, hand: false }, pointers = new Map(), handlers = {};
export const on = (name, fn) => { handlers[name] = fn; };
const MAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', Space: 'hand' };
function apply() {
  const k = n => touch[n] || keys.has(n); input.steer = (k('right') ? 1 : 0) - (k('left') ? 1 : 0); input.gas = k('gas') ? 1 : 0; input.brake = k('brake') ? 1 : 0; input.hand = k('hand') ? 1 : 0;
}
export function releaseAll() { keys.clear(); pointers.clear(); for (const k in touch) touch[k] = false; document.querySelectorAll('.pad.on').forEach(e => e.classList.remove('on')); apply(); }
export function initControls() {
  const pads = [...document.querySelectorAll('.pad')];
  const refresh = () => { for (const p of pads) { const n = p.dataset.k; let v = false; for (const q of pointers.values()) if (q === n) v = true; touch[n] = v; p.classList.toggle('on', v); } apply(); };
  const under = (x, y) => { // a finger may slide from one button to its neighbour
    let best = null, bd = 34; for (const p of pads) { const r = p.getBoundingClientRect(); if (!r.width) continue; const dx = Math.max(r.left - x, 0, x - r.right), dy = Math.max(r.top - y, 0, y - r.bottom), d = Math.hypot(dx, dy); if (d < bd) { bd = d; best = p.dataset.k; } } return best; };
  const zone = document.getElementById('pads');
  const start = e => { const k = under(e.clientX, e.clientY); if (!k) return; e.preventDefault(); pointers.set(e.pointerId, k); refresh(); };
  const move = e => { if (!pointers.has(e.pointerId)) return; pointers.set(e.pointerId, under(e.clientX, e.clientY)); refresh(); };
  const end = e => { if (pointers.delete(e.pointerId)) refresh(); };
  zone.addEventListener('pointerdown', start); addEventListener('pointermove', move, { passive: true }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) addEventListener(t, end);
  addEventListener('keydown', e => { if (e.repeat || e.metaKey || e.ctrlKey) return; const k = MAP[e.code]; if (k) { keys.add(k); apply(); e.preventDefault(); } else if (e.code === 'KeyC') handlers.camera?.(); else if (e.code === 'KeyR') handlers.reset?.(); });
  addEventListener('keyup', e => { const k = MAP[e.code]; if (k) { keys.delete(k); apply(); } });
  for (const t of ['blur', 'pagehide']) addEventListener(t, releaseAll); document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });
  // no zooming, scrolling, selecting or long-press menus on iOS
  for (const t of ['gesturestart', 'gesturechange', 'gestureend', 'contextmenu', 'selectstart', 'dblclick']) document.addEventListener(t, e => e.preventDefault(), { passive: false });
  document.addEventListener('touchmove', e => { if (!e.target.closest('.scroll')) e.preventDefault(); }, { passive: false });
  let last = 0; document.addEventListener('touchend', e => { const n = Date.now(); if (n - last < 350 && !e.target.closest('button, .scroll')) e.preventDefault(); last = n; }, { passive: false });
}
