import * as THREE from 'three';
import { parking } from './districts.js';
import { FloorMirror } from './mirror.js';
import { Finish } from './finish.js';
import { lightScene, Precipitation } from './atmosphere.js';
import { conditions } from './conditions.js';
import { Dust } from './dust.js';
import { World } from './world.js';
import { Car, SPECS, STEP } from './physics.js';
import { U } from './shaders.js';
import { buildCar } from './cars.js';
import { initControls, input, on, releaseAll, startTilt, stopTilt, centreTilt } from './controls.js';
import { Traffic } from './traffic.js';
import { TrafficView } from './trafficview.js';
import { Hud } from './hud.js';
import { VIEWS } from './views.js';
import { Sound } from './audio.js';
import { initCityMap } from './citymap.js';
import { cockpit } from './cockpit.js';
import { Stage, STAGE } from './garage.js';
import { initGarage, saved, save, toggle, note } from './ui.js';
import * as R from './roads.js';

const $ = id => document.getElementById(id), P = new URLSearchParams(location.search), canvas = $('c');
const fatal = t => { $('errt').textContent = t; $('err').hidden = false; }; $('b-reload').onclick = () => location.reload();
let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false, stencil: false }); } catch { fatal('This browser could not start 3D graphics.'); throw new Error('no webgl'); }
renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = 1; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.info.autoReset = false;
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); running = false; fatal('The graphics were interrupted.'); });

const finish = new Finish(renderer);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 2, 0.35, 6000), world = new World(); let running = false, paused = false, mapOpen = false;
const DPR = Math.min(2, window.devicePixelRatio || 1); let ratio = DPR, vw = 0, vh = 0;
function resize() { const w = innerWidth, h = innerHeight; if (w === vw && h === vh) return; vw = w; vh = h; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); window.visualViewport?.addEventListener('resize', resize); resize();

const {climate, sync:syncConditions}=conditions(P);
const precipitation=new Precipitation();
scene.add(precipitation.mesh);
const dust = new Dust(); scene.add(dust.mesh);
const car = new Car(SPECS[saved.car]), sound = new Sound(); let traffic = null, cars = null, dash = null, tilting = false, model = null, cabin=null, camMode = [1,2].includes(saved.cam) ? saved.cam : 0, stage = null, garage = false, garageUI = null, blip = 0;
const floorMirror = new FloorMirror(parking);
scene.add(camera,floorMirror.floor);
const START = { edge: 'Smetanovo nábřeží', x: -86, z: 190, dir: 1 };
const q = {}, e1 = {};
/** Put the car on the right-hand lane of the nearest road. dir: 1 along the road, -1 against it */
function putOnRoad(x, z, h) {
  let best = 1e9, bi = null; for (const e of R.edges) for (let i = 0; i < e.n; i++) { const d = (e.x[i] - x) ** 2 + (e.z[i] - z) ** 2; if (d < best) { best = d; bi = [e, i]; } }
  const [e, i] = bi, eh = Math.atan2(e.tx[i], -e.tz[i]), dir = Math.cos(eh - h) >= 0 ? 1 : -1; let s = Math.min(e.len - 8, Math.max(8, i * e.step)); R.edgeAt(e, s, e1);
  const off = (e.ring ? 6.7 : e.road.wide ? 6.4 : e.w / 4) * dir; car.place(e1.x - e1.tz * off, e1.z + e1.tx * off, eh + (dir < 0 ? Math.PI : 0), world);
  for (let k = 0; k < 6 && world.obstacles(car.x, car.z, 2.6, car.obs); k++) { s = Math.min(e.len - 4, s + 7); R.edgeAt(e, s, e1); car.place(e1.x - e1.tz * off, e1.z + e1.tx * off, car.h, world); }
  cam.snap = true;
}
const reset = () => {
  if (garage || mapOpen) return;
  car.damage.clear();
  putOnRoad(car.x, car.z, car.h);
};
/** Swap the car model and its engine; the place on the map stays the same. */
function setCar(id, paint) {
  if (!model || model.id !== id) { cabin?.dispose(); cabin=null; const old = model; car.setSpec(SPECS[id]); model = buildCar(SPECS[id], paint); model.group.traverse(o=>o.layers.isEnabled(0) && o.layers.enable(3)); scene.add(model.group); if (old) { scene.remove(old.group); old.dispose(); } sound.engine(id); } else model.setPaint(paint);
  if (garage) model.group.traverse(o => o.layers.isEnabled(0) && o.layers.enable(1));
}
function openGarage() { if (cabin) cabin.group.visible=false; garage = true; syncConditions(); dust.mesh.visible = false; releaseAll(); car.u = car.v = car.r = 0; stage.group.visible = true; cars.group.visible = false; model.group.traverse(o => o.layers.isEnabled(0) && o.layers.enable(1)); $('hud').hidden = true; garageUI.show(true); }
function closeGarage() { applyGrip(); garage = false; stage.group.visible = false; model.group.traverse(o => o.layers.disable(1)); camera.clearViewOffset(); camera.aspect = vw / vh; camera.updateProjectionMatrix(); garageUI.show(false); $('hud').hidden = false; cam.snap = true; car.sync(); acc = 0; car.rpm = car.s.idle; cars.group.visible = true; dash.again(); if (traffic.n === 0) traffic.fill(you, eye); if (saved.tilt && !tilting) setTilt(true); }
const swapCamera = () => { camMode = (camMode+1)%3; saved.cam = camMode; save(); cam.snap = true; };

// ---------------------------------------------------------------- camera
const cam = { x: 0, y: 0, z: 0, yaw: 0, snap: true, d: 6.4, fov: 58, sh: 0 }, look = new THREE.Vector3();
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const EYE = { golf: [0.78, 1.23], rs6: [0.80, 1.22], gt3: [0.72, 1.06] }; // bonnet camera: metres ahead of the middle, height
function updateCamera(dt, x, y, z, h, pitch) {
  const sp = car.speed, k = (r) => 1 - Math.exp(-r * dt);
  if (camMode===2) {
    // The seat follows the body with less roll than the car, like a driver's head.
    const fx=Math.sin(h), fz=-Math.cos(h);
    const eye=EYE[car.s.id][1], left=car.s.track*.21;
    const rise=pitch+.47*car.pitch-.057;
    camera.position.set(x+left*fz, y+eye+.08, z-left*fx);
    camera.rotation.set(rise,-h,-.35*(car.roll+car.gRoll),'YXZ');
    setFov(66+Math.min(7,sp*.10),cam.snap?1:k(3));
    cam.snap=false;
    return;
  }
  if (camMode === 1) { const fx = Math.sin(h), fz = -Math.cos(h); const e = EYE[car.s.id], up = y + e[1] + Math.sin(pitch) * e[0]; camera.position.set(x + fx * e[0], up, z + fz * e[0]); look.set(x + fx * 20, y + e[1] - 0.95 + Math.sin(pitch) * 20, z + fz * 20); camera.lookAt(look); setFov(66 + Math.min(12, sp * 0.16), k(3)); cam.snap = true; return; }
  // follow the direction of travel a little, so the view swings gently in a drift
  const drift = sp > 4 && car.u > 0 ? Math.atan2(car.v, car.u) : 0, want = h + Math.max(-0.5, Math.min(0.5, drift * 0.55)) + (car.reverse && car.u < -1.5 ? 0 : 0);
  if (cam.snap) { cam.yaw = want; cam.y = y; cam.d = 6.2; } cam.yaw += wrap(want - cam.yaw) * k(4.6); cam.y += (y - cam.y) * k(7.5);
  const D = 5.9 + Math.min(1.7, sp * 0.028), H = 1.95 + Math.min(0.35, sp * 0.004), fx = Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
  let d = D; for (let s = 1.5; s <= D + 0.5; s += 0.5) { if (world.height(x - fx * s, z - fz * s, q) > y + 1.35 || world.obs.find(x - fx * s, z - fz * s, 0.35, car.obs, true)) { d = Math.max(1.6, s - 0.7); break; } }
  cam.d += (d - cam.d) * (d < cam.d ? k(16) : k(2.5)); if (cam.snap) cam.d = d; cam.snap = false;
  camera.position.set(x - fx * cam.d, cam.y + H + (D - cam.d) * 0.22, z - fz * cam.d); look.set(x + fx * 5, cam.y + 1.18 + Math.sin(pitch) * 2.8 + car.pitch * 1.6, z + fz * 5); camera.lookAt(look); setFov(56 + Math.min(16, sp * 0.2), k(3));
}
function setFov(f, k) { cam.fov += (f - cam.fov) * k; if (Math.abs(camera.fov - cam.fov) > 0.02) { camera.fov = cam.fov; camera.updateProjectionMatrix(); } }

// ---------------------------------------------------------------- main loop
let last = 0, acc = 0, frame = 0, fps = 60, slept = false, lastHit = 0; const cv = P.get('cam'), view = cv ? cv.split(',').map(Number) : VIEWS[P.get('view')], lerp = (a, b, t) => a + (b - a) * t;
function tick(now) {
  requestAnimationFrame(tick); if (!running) return; const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now; const off = paused || mapOpen || innerHeight > innerWidth; if (off !== slept) { slept = off; sound.sleep(off); if (off) releaseAll(); } if (off) return; fps += ((dt > 0 ? 1 / dt : 60) - fps) * 0.06; draw(dt); adapt(dt);
}
/** Keeps the game smooth: sharpness goes down when frames take too long and comes back when there is time to spare. */
const ease = { t: 0, n: 0, good: 0, need: 3, last: 0, flat: 0, raised: false, step: 0 };
function setRatio(r) { ratio = r; renderer.setPixelRatio(r); renderer.setSize(vw, vh, false); }
function adapt(dt) {
  if (view || P.has('still') || dt <= 0) return; ease.t += dt; ease.n++; if (ease.t < 1.4) return; const f = ease.n / ease.t; ease.t = ease.n = 0;
  if (f < 43) { ease.good = 0; if (ease.raised) { ease.need = Math.min(40, ease.need * 2); ease.raised = false; }
    if (ease.flat > 2 && f>=28) return; ease.flat = ease.last && Math.abs(f - ease.last) < 1.5 ? ease.flat + 1 : 0; ease.last = f; // a phone in low-power mode stays at 30 whatever we do: stop trying
    if (ratio > 1.01) setRatio(Math.max(1, ratio - 0.25)); else if (ease.step < 3) ease.step++; }
  else if (f > 50) { ease.last = 0; ease.flat = 0; if (++ease.good >= ease.need) { ease.good = 0; if (ease.step > 0) ease.step--; else if (ratio < DPR) setRatio(Math.min(DPR, ratio + 0.125)); ease.raised = true; } } else ease.last = 0;
  traffic.cap = ease.step > 2 ? 9 : 16;
}
/** Shortens the range of small details when a view would need too much drawing. */
function budget() { const i = renderer.info.render, load = Math.max(i.triangles / 335000, i.calls / 138, mainCalls / 97), max = ease.step > 1 ? 0.58 : 0.68; if (load > 0.98 || world.farScale > max) world.farScale = Math.max(0.42, world.farScale - 0.015 - Math.max(0, load - 1) * 0.6); else if (load < 0.84) world.farScale = Math.min(max, world.farScale + 0.004); }
// The first main-camera draw occurs after shadow and mirror passes.
let mainCalls = 0, firstCall = 0;
const drawBuffer = renderer.renderBufferDirect;
renderer.renderBufferDirect = function (cam) {
  if (cam === camera && !firstCall) firstCall = this.info.render.calls + 1;
  return drawBuffer.apply(this, arguments);
};
function renderMain() {
  firstCall = 0;
  finish.draw(renderer,scene,camera,ease.step>=2 || P.has('lite'));
  mainCalls = firstCall ? renderer.info.render.calls + 1 - firstCall : 0;
}
function draw(dt) {
  if (garage) { drawGarage(dt); return; }
  climate.update(view || P.has('still') ? 0 : dt);
  advance(dt);
  const t = acc / STEP, x = lerp(car.px, car.x, t), y = lerp(car.py, car.y, t), z = lerp(car.pz, car.z, t), h = car.ph + (car.h - car.ph) * t, pit = lerp(car.pPitch, car.gPitch + car.pitch, t), rol = lerp(car.pRoll, car.gRoll + car.roll, t);
  const g = model.group; g.position.set(x, y, z); g.rotation.set(0, -h, 0, 'YXZ'); model.body.rotation.set(pit, 0, -(rol), 'YXZ'); // body leans, wheels stay on the ground
  for (let i = 0; i < 4; i++) { const w = model.wheels[i]; w.pivot.rotation.y = i < 2 ? -lerp(car.pSteer, car.steer, t) : 0; w.spin.rotation.x = -(i < 2 ? lerp(car.pWheelA, car.wheelA, t) : lerp(car.pWheelRA, car.wheelRA, t)); w.pivot.position.y = w.y + lerp(car.prevWh[i], car.wh[i], t) - y; }
  model.contactShadow(car.lastRoad,y);
  model.updateDamage(car.damage);
  model.setBrake(car.brake > 0.04 || car.hand > 0.3,car.reverse);
  const seated=!view && camMode===2;
  g.visible=!seated;
  if (seated && !cabin) { cabin=cockpit(model.id); camera.add(cabin.group); }
  if (cabin) cabin.group.visible=seated;
  if ($('speed').hidden!==seated) $('speed').hidden=seated;
  if (view) { camera.position.set(view[0], view[1], view[2]); look.set(view[3], view[4], view[5]); camera.lookAt(look); if (camera.fov !== view[6]) { camera.fov = view[6]; camera.updateProjectionMatrix(); } } else updateCamera(dt, x, y, z, h, car.gPitch);
  const covered=R.isTunnel(camera.position.x,camera.position.z);
  if (seated) cabin.update(car,camera,lerp(car.pSteer,car.steer,t),dt,covered?0:climate.wet,covered?0:climate.snow);
  precipitation.update(climate,covered,canvas.height,ease.step>=1 || P.has('lite'));
  if (!view) dust.update(car, dt, canvas.height,covered ? 0 : climate.wet+climate.snow);
  U.uTime.value += dt; U.uTunnel.value += ((covered ? 1 : 0) - U.uTunnel.value) * Math.min(1, dt * 4 + (view ? 1 : 0));
  lightScene(climate,world.sun,x,y,z,h,car.gPitch,false,!!view);
  world.update(camera, view ? view[0] + (view[3] - view[0]) * 0.15 : x, y, view ? view[2] + (view[5] - view[2]) * 0.15 : z);
  cars.update(camera, world.frustum, you);
  renderer.info.reset();
  if (R.riverSd(camera.position.x, camera.position.z) < 260 && (frame % (ease.step ? 4 : 2) === 0 || view)) world.renderReflection(renderer, scene, camera);
  floorMirror.update(renderer,scene,camera,U.uCam.value);
  U.uCam.value.copy(camera.position); renderMain(); budget(); frame++; if (!view) dash.update(dt, car, h, traffic.cars); stats(); listen(dt);
}
function applyGrip() {
  car.setWeather(climate.wet,climate.snow);
  traffic.setWeather(climate.wet,climate.snow);
}
/** move the world on without drawing it */
function advance(dt) {
  applyGrip();
  if (!view) {
    acc += dt;
    while (acc >= STEP) {
      car.step(input, world);
      acc -= STEP;
      if (car.y < 0.1 && R.riverSd(car.x, car.z) < 14) {
        const splash = $('splash'); splash.hidden = false;
        splash.onanimationend = () => { splash.hidden = true; };
        reset(); acc = 0;
      } else if (R.mapMargin(car.x,car.z) < 0) {
        reset(); acc = 0;
      }
    }
  }
  runTraffic(dt);
}
function drawGarage(dt) {
  model.contactShadow();
  const h = stage.frame(dt, camera, vw, vh), g = model.group; g.visible = true; g.position.set(STAGE.x, STAGE.y, STAGE.z); g.rotation.set(0, -h, 0, 'YXZ'); model.body.rotation.set(0, 0, 0); model.updateDamage(car.damage); model.setBrake(false);
  for (let i = 0; i < 4; i++) { const w = model.wheels[i]; w.pivot.rotation.y = i < 2 ? .18*Math.cos(stage.a) : 0; w.pivot.position.y = w.y; w.spin.rotation.x = 0; }
  U.uTime.value += dt; U.uTunnel.value = 0;
  lightScene(climate,world.sun,STAGE.x,STAGE.y,STAGE.z,h,0,true,true);
  precipitation.update(climate,false,canvas.height,ease.step>=1 || P.has('lite'));
  sound.environment(dt);
  world.update(camera, STAGE.x, STAGE.y, STAGE.z); renderer.info.reset();
  if ((frame & 1) === 0 || P.has('view')) world.renderReflection(renderer, scene, camera);
  floorMirror.update(renderer,scene,camera,U.uCam.value,STAGE.y);
  U.uCam.value.copy(camera.position); renderMain(); frame++;
  // a short rev when another car is chosen
  blip = Math.max(0, blip - dt); const b = blip > 0 ? Math.sin(Math.min(1, (1.1 - blip) / 0.45) * Math.PI / 2) * Math.min(1, blip / 0.5) : 0; car.rpm += (car.s.idle + (car.s.redline * 0.72 - car.s.idle) * b - car.rpm) * Math.min(1, dt * 9); sound.update(dt, car.rpm, b * 0.8, 0, 0, 0, 0, 0, 1, car.s.redline); stats();
}
/** tell the sound engine what the car is doing */
function listen(dt) {
  if (view) return; const s = car.s, sp = car.speed, sl = Math.max(Math.abs(car.slipF) / s.peakF, Math.abs(car.slipR) / s.peakR), slide = sp > 2.5 ? Math.min(1, Math.max(0, (sl - 1.05) / 1.5) + Math.min(0.5, car.spin * 0.12) + (car.hand > 0.5 ? 0.4 : 0)) * Math.min(1, (sp - 2.5) / 4) : car.spin > 0.6 ? Math.min(0.5, car.spin * 0.15) : 0;
  sound.environment(dt,climate.wet,climate.snow,climate.hour,car,climate.wet,traffic);
  const hit = car.hit > lastHit + 0.4 ? car.hit : 0; lastHit = car.hit; sound.update(dt, car.rpm, car.throttle, sp, slide, car.surface, R.isTunnel(car.x, car.z) ? 1 : 0, hit, car.gear, s.redline, car.boost, car.shiftT/s.shift, camMode===2);
}
const dbg = $('dbg');
function stats() { if (!dbg.hidden && frame % 20 === 0) { const i = renderer.info; dbg.textContent = `${fps.toFixed(0)} fps  ${mainCalls} main / ${i.render.calls} calls  ${(i.render.triangles / 1000).toFixed(0)}k tris  ${i.memory.textures} tex  x${ratio.toFixed(2)}  ${traffic.n} cars  ${car.x.toFixed(0)},${car.z.toFixed(0)}`; } }

// ---------------------------------------------------------------- traffic
const you = { x: 0, z: 0, h: 0, vx: 0, vz: 0, hx: 0.95, hz: 2.4, state: 0 }, dirv = new THREE.Vector3();
const eye = { x: 0, y: 0, z: 0, fx: 0, fz: 1, cos: 0, hidden: (x, y, z) => world.blocked(eye.x, eye.y, eye.z, x, y, z) };
function runTraffic(dt) {
  const fx = Math.sin(car.h), fz = -Math.cos(car.h); you.x = car.x; you.z = car.z; you.h = car.h; you.vx = fx * car.u - fz * car.v; you.vz = fz * car.u + fx * car.v; you.hx = car.s.wid / 2; you.hz = car.s.len / 2;
  if (view && !P.has('live')) { if (!traffic.n) { you.x = view[0]; you.z = view[2]; seeFrom(view[0], view[1], view[2], view[3] - view[0], view[5] - view[2]); traffic.fill(you, eye); for (let i = 0; i < 90; i++) traffic.update(0.05, you, eye); } return; }
  camera.getWorldDirection(dirv); seeFrom(camera.position.x, camera.position.y, camera.position.z, dirv.x, dirv.z); traffic.update(dt, you, eye);
}
function seeFrom(x, y, z, fx, fz) { const l = Math.hypot(fx, fz) || 1; eye.x = x; eye.y = y; eye.z = z; eye.fx = fx / l; eye.fz = fz / l; eye.cos = Math.cos(Math.min(1.5, Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect) + 0.14)); }

async function setTilt(v) {
  if (!v) { tilting = false; stopTilt(); } else { const why = await startTilt(); tilting = !why; note(why || 'Turn the phone like a steering wheel. Tap Centre to set straight ahead.', why ? 5 : 3.5); }
  saved.tilt = tilting; save(); toggle('b-tilt', tilting); $('hud').classList.toggle('tilt', tilting); $('b-centre').hidden = !tilting;
}

async function boot() {
  if (P.has('debug')) world.count = {};
  const fill = $('fill'), step = $('step'); let t = performance.now(); const next = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; requestAnimationFrame(() => c.port2.postMessage(0)); setTimeout(r, 120); });
  for (const [p, label] of world.build(renderer)) if (performance.now() - t > 28) { fill.style.transform = `scaleX(${p})`; step.textContent = label; await next(); t = performance.now(); }
  scene.add(world.group); setCar(saved.car, saved.paint[saved.car]); stage = new Stage(floorMirror); scene.add(stage.group); traffic = new Traffic(world); applyGrip(); traffic.on = !P.has('quiet');
  const density=$('b-density');
  const applyDensity=()=>{
    traffic.density=saved.density;
    density.textContent='Traffic · '+['Light','Normal','Busy'][saved.density];
  };
  applyDensity();
  density.onclick=()=>{
    saved.density=(saved.density+1)%3;
    applyDensity(); traffic.clear(); save();
  };
  for(const tram of traffic.trams) tram.active=traffic.on;
  cars = new TrafficView(traffic); scene.add(cars.group); dash = new Hud();
  let sx = START.x, sz = START.z, sh = 0; const at = P.get('at'); if (at) { const a = at.split(',').map(Number); sx = a[0]; sz = a[1]; sh = (a[2] || 0) * Math.PI / 180; } putOnRoad(sx, sz, sh);
  fill.style.transform = 'scaleX(1)'; await next(); initControls(); on('reset', reset); on('camera', swapCamera); $('b-reset').onclick = reset; $('b-cam').onclick = swapCamera;
  initCityMap(dash.mapBase,car,open=>{
    releaseAll();
    mapOpen=open;
    $('hud').hidden=open;
    last=performance.now();
  }, (x,z,h)=>{
    traffic.clear();
    putOnRoad(x,z,h);
    acc=0;
    camera.position.set(car.x,car.y+3,car.z);
    camera.lookAt(car.x+Math.sin(car.h),car.y+3,car.z-Math.cos(car.h));
    runTraffic(0);
    traffic.fill(you,eye);
    dash.again();
  });
  sound.on = saved.sound; toggle('b-sound', saved.sound); $('b-sound').onclick = () => { saved.sound = !saved.sound; save(); toggle('b-sound', saved.sound); sound.setOn(saved.sound); }; $('b-garage').onclick = openGarage; for (const t of ['touchend', 'click', 'keydown']) addEventListener(t, () => sound.start(), { passive: true });
  $('b-tilt').onclick = () => setTilt(!tilting); $('b-centre').onclick = () => { centreTilt(); note('Straight ahead is set to how you hold the phone now.', 1.8); };
  for (const key of ['tc', 'abs']) {
    const id = 'b-' + key;
    toggle(id, car[key] = saved[key]);
    $(id).onclick = () => {
      saved[key] = car[key] = !car[key];
      toggle(id, car[key]); save();
    };
  }
  garageUI = initGarage({ pick(id, paint) { const other = model.id !== id; setCar(id, paint); if (other) blip = 1.1; }, drive: closeGarage });
  if (P.has('debug')) dbg.hidden = false; if (P.get('view') === 'garage') { stage.auto = false; openGarage(); } else if (!view && !P.has('at')) openGarage(); else if (!view) { $('hud').hidden = false; camera.position.set(car.x, car.y + 3, car.z); runTraffic(0); traffic.fill(you, eye); } camera.position.set(car.x, car.y + 3, car.z); renderer.compile(scene, camera); running = true; last = performance.now(); draw(0.016); draw(0.016); $('load').style.opacity = 0; setTimeout(() => $('load').remove(), 650); requestAnimationFrame(tick);
  window.game = { climate, precipitation, finish, get mainCalls() { return mainCalls; }, car, world, traffic, advance, dash, sound, stage, street:cars.street, setCar, openGarage, closeGarage, get model() { return model; }, get garage() { return garage; }, renderer, scene, camera, input, draw, putOnRoad, R, cam, ready: true, pause: v => { paused = v; } };
}
document.addEventListener('visibilitychange', () => { paused = document.hidden; sound.sleep(paused || mapOpen || innerHeight > innerWidth); last = performance.now(); });
boot().catch(e => { console.error(e); fatal('Something went wrong while building the city.'); });
