// Draws all traffic in five batches: four kinds of car and their soft shadows.
import * as THREE from 'three';
import { Journeys } from './journeys.js';
import { Builder } from './geo.js';
import { softCar, CARCOL } from './kit.js';
import { worldMaterial } from './shaders.js';
import { blobTexture } from './cars.js';
import { StreetView, MAX_PEOPLE } from './streetview.js';
import { MAX, TYPES } from './traffic.js';

const M = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ'), Qn = new THREE.Quaternion(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), S = new THREE.Vector3();
const bounds = new THREE.Sphere(new THREE.Vector3(), 4);
const YELLOW = [0.95, 0.70, 0.10], BLACK = [0.20, 0.20, 0.22], WHITE = [0.90, 0.89, 0.87];
export class TrafficView {
  constructor(traffic) {
    this.t = traffic; this.group = new THREE.Group(); const mat = worldMaterial(), tweak = mat.userData.tweak; this.cols = CARCOL.map(c => [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255]);
    // magenta parts take the paint of each car, pure green parts are the brake lights
    mat.userData.tweak = sh => { tweak(sh); sh.vertexShader = sh.vertexShader.replace('attribute vec4 aC;', 'attribute vec4 aC; attribute vec4 aCar; uniform float uBeamOn;').replace('vC = aC;', 'vC = aC; if ( aC.r > 0.99 && aC.g < 0.01 && aC.b > 0.99 ) vC.rgb = aCar.rgb;').replace('aL.w / 255.0 );', 'aL.w / 255.0 ); if ( aC.g > 0.99 && aC.r < 0.01 ) { vC.rgb = vec3( 0.86, 0.12, 0.09 ); vL.y = max(aCar.a, .27*uBeamOn); } else if(aL.z > 0.) vL.y += .76*uBeamOn;'); const f = sh.fragmentShader; sh.fragmentShader = f.replace('rc, fr * glassy )', 'rc, fr * glassy * 0.5 )').replace('rc * 0.18 * glassy', 'rc * 0.05 * glassy'); if (f === sh.fragmentShader) console.warn('traffic glass not found'); }; const key = mat.customProgramCacheKey(); mat.customProgramCacheKey = () => key + 'cars';
    this.kinds = TYPES.map(T => { const b = new Builder(1024).frame(0, 0, 0, 0, 1); softCar(b, T.id === 'taxi' ? 'sedan' : T.id, 0xff00ff, { taxi: T.id === 'taxi', tail: 0x00ff00 }); const g = b.geometry(), a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aCar', a); const m = new THREE.InstancedMesh(g, mat, MAX); m.frustumCulled = false; m.receiveShadow = true; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(m); return m; });
    const pg = new THREE.PlaneGeometry(1, 1); pg.rotateX(-Math.PI / 2); this.blob = new THREE.InstancedMesh(pg, new THREE.MeshBasicMaterial({ map: blobTexture(), color: 0, transparent: true, opacity: 0.66, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), MAX+traffic.trams.length+MAX_PEOPLE); this.blob.frustumCulled = false; this.blob.renderOrder = 2; this.blob.count = 0; this.group.add(this.blob);
    this.journeys=new Journeys(this.group);
    this.street=new StreetView(this.group,traffic);
  }
  update(camera, frustum, player, shadows) {
    const K = this.kinds; for (const m of K) { m.count = 0; m.castShadow = false; } let n = 0; const cx = camera.position.x, cz = camera.position.z;
    for (const c of this.t.cars) { if (!c.active || Math.abs(c.x - cx) > 520 || Math.abs(c.z - cz) > 520) continue;
      // The instance buffers are shared by all vehicles of the same type.
      // Skip cars and their contact shadows behind the camera before batching.
      bounds.radius=c.bus?7:4;
      bounds.center.set(c.x,c.y+.8,c.z);
      if (!frustum.intersectsSphere(bounds)) continue;
      E.set(c.pitch,-c.h,-c.roll);
      Qn.setFromEuler(E);
      V.set(c.x,c.y,c.z);
      M.compose(V,Qn,ONE);
      if (c.bus) this.journeys.setBus(M);
      else {
        const m=K[c.type], i=m.count++, a=m.geometry.attributes.aCar;
        // Only submit a batch to the sun pass when it has a nearby car.
        if (shadows && (c.x-cx)**2 + (c.z-cz)**2 < 36*36) m.castShadow = true;
        m.setMatrixAt(i,M);
        const p = c.type === 3 ? (c.color % 5 < 3 ? YELLOW : c.color % 5 === 3 ? BLACK : WHITE) : c.type === 2 && c.color % 5 < 3 ? WHITE : this.cols[c.color % this.cols.length];
        a.setXYZW(i,p[0],p[1],p[2],c.braking ? .75 : .06);
      }
      V.y += .035;
      S.set(c.hx*2.7,1,c.hz*2.3);
      M.compose(V,Qn,S);
      this.blob.setMatrixAt(n++,M);
    }
    for (const m of K) { m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aCar.needsUpdate = true; } } this.blob.count = n;
    this.journeys.update(camera,frustum);
    this.street.update(camera,frustum,player,this.blob);
    n=this.blob.count; this.blob.visible = n > 0; if (n) this.blob.instanceMatrix.needsUpdate = true;
  }
}
