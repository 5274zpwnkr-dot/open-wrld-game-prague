// The player's car. Phase 1: a simple stand-in body.
import * as THREE from 'three';
import { patch } from './shaders.js';
export function buildCar(spec) {
  const g = new THREE.Group(), body = new THREE.Group(), paint = patch(new THREE.MeshLambertMaterial({ color: 0xc02020 }), { key: 'car0' }), dark = patch(new THREE.MeshLambertMaterial({ color: 0x15171a }), { key: 'car0' });
  const add = (m, x, y, z, sx, sy, sz) => { const o = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); o.position.set(x, y, z); o.castShadow = true; body.add(o); return o; };
  add(paint, 0, 0.58, 0, spec.wid, 0.55, spec.len); add(dark, 0, 1.08, 0.25, spec.wid * 0.8, 0.5, spec.len * 0.5); g.add(body); const wheels = [];
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const p = new THREE.Group(), w = new THREE.Mesh(new THREE.CylinderGeometry(spec.wheelR, spec.wheelR, 0.24, 18), dark); w.rotation.z = Math.PI / 2; w.castShadow = true; const s = new THREE.Group(); s.add(w); p.add(s); p.position.set(x * spec.track / 2, spec.wheelR, z * spec.L / 2); g.add(p); wheels.push({ pivot: p, spin: s, y: spec.wheelR }); }
  return { group: g, body, wheels, setBrake() {}, dispose() { g.traverse(o => o.geometry && o.geometry.dispose()); paint.dispose(); dark.dispose(); } };
}
