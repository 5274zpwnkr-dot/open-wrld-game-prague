// The start screen's round stage, floating on the Vltava with the castle and Charles Bridge behind it.
import * as THREE from 'three';
import { patch } from './shaders.js';

export const STAGE = { x: -128, y: 0.8, z: 163, r: 3.75 };
/** direction from the camera to the stage: straight at the castle */
const DIR = Math.atan2(-600 - STAGE.x, -(-262 - STAGE.z)), FX = Math.sin(DIR), FZ = -Math.cos(DIR);

function deck() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#5b4030'; g.fillRect(0, 0, 512, 512); let s = 3; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 32; i++) { const y = i * 16, l = 24 + R() * 9; g.fillStyle = `hsl(${20 + R() * 7} ${28 + R() * 9}% ${l}%)`; g.fillRect(0, y, 512, 15); for (let k = 0; k < 26; k++) { g.fillStyle = `rgba(${R() < 0.5 ? '20,10,6' : '190,150,110'},${0.04 + R() * 0.06})`; g.fillRect(R() * 512, y + R() * 14, 40 + R() * 160, 1); } g.fillStyle = 'rgba(16,8,6,0.85)'; g.fillRect(0, y + 14.6, 512, 1.8); const j = R() * 512; g.fillRect(j, y, 1.6, 15); }
  for (const [r, w, col] of [[250, 13, '#3a2b24'], [240, 4, '#d9ab62'], [120, 3, '#d9ab62']]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(256, 256, r, 0, 7); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export class Stage {
  constructor(floorMirror) {
    this.group = new THREE.Group(); this.group.position.set(STAGE.x, STAGE.y, STAGE.z); this.a = 0; this.drag = 0; this.auto = true;
    const mk = (geo, mat, spin) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.layers.enable(1); (spin ? this.turn : this.group).add(m); return m; }; this.turn = new THREE.Group(); this.group.add(this.turn);
    const col = (c, key, em) => patch(new THREE.MeshLambertMaterial({ color: c, emissive: em || 0 }), { key: 'stage' + key });
    const varnish = patch(new THREE.MeshLambertMaterial({ map: deck() }), {
      key:'stagetop',
      frag:'uniform mat4 uDeckProjection; uniform sampler2D uDeckImage;',
      post:`
        vec4 projection = uDeckProjection * vec4(vWP,1.);
        vec2 st = projection.xy / projection.w;
        vec4 car = texture2D(uDeckImage,st)*.4;
        vec2 radius = vec2(.0022,.005);
        car += .15*(texture2D(uDeckImage,st+radius)+texture2D(uDeckImage,st-radius)
                    +texture2D(uDeckImage,st+vec2(radius.x,-radius.y))
                    +texture2D(uDeckImage,st+vec2(-radius.x,radius.y)));
        float glancing = 1.-clamp(normalize(uCam-vWP).y,0.,1.);
        float gloss = (.27+.5*glancing*glancing)*(.81+.19*smoothstep(.03,.17,diffuseColor.r));
        outgoingLight = outgoingLight*(1.-gloss*car.a)+car.rgb*gloss*vec3(1.,.92,.84);
      `
    });
    varnish.userData.tweak = shader => {
      shader.uniforms.uDeckProjection = {value:floorMirror.matrix};
      shader.uniforms.uDeckImage = {value:floorMirror.target.texture};
    };
    const top = new THREE.CircleGeometry(STAGE.r,72);
    top.rotateX(-Math.PI/2);
    mk(top,varnish,true);
    mk(new THREE.CylinderGeometry(STAGE.r, STAGE.r + 0.05, 0.26, 56, 1, true).translate(0, -0.13, 0), col(0x4a3426, 'rim')); mk(new THREE.CylinderGeometry(STAGE.r + 0.5, STAGE.r + 0.5, 0.75, 56, 1, true).translate(0, -0.63, 0), col(0x2c2a2e, 'rim')); const ring = new THREE.RingGeometry(STAGE.r, STAGE.r + 0.5, 56); ring.rotateX(-Math.PI / 2); ring.translate(0, -0.255, 0); mk(ring, col(0x6a5140, 'rim'));
    const glow = new THREE.RingGeometry(STAGE.r + 0.10, STAGE.r + 0.16, 56); glow.rotateX(-Math.PI / 2); glow.translate(0, -0.248, 0); mk(glow, col(0x402a18, 'glow', 0xffa850)); // a strip of light round the edge
    this.group.visible = false; this.yaw = DIR + Math.PI - 0.62;
  }
  /** place the camera and turn the stage; returns the car's heading */
  frame(dt, camera, w, h) {
    if (this.auto) this.a += dt * 0.22; this.turn.rotation.y = -this.a; const asp = w / h, d = asp > 2 ? 8.7 : 9.8;
    camera.position.set(STAGE.x - FX * d, STAGE.y + 1.72, STAGE.z - FZ * d); camera.lookAt(STAGE.x + FX * 20, STAGE.y + 1.72 + 1.05, STAGE.z + FZ * 20); camera.fov = 36; camera.aspect = asp; camera.setViewOffset(w, h, -w * (asp > 2 ? 0.145 : 0.165), h * 0.115, w, h); return this.yaw + this.a;
  }
}
