import * as THREE from 'three';

// Short-lived tyre dust and road spray. A fixed particle pool costs one draw only off road.
const COUNT = 36;
export class Dust {
  constructor() {
    this.life = new Float32Array(COUNT);
    this.positions = new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', this.positions);
    geometry.setAttribute('life', new THREE.BufferAttribute(this.life, 1));
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { pixels: { value: 1 }, spray: { value: 0 } },
      vertexShader: `
        uniform float pixels;
        attribute float life;
        varying float opacity;
        void main() {
          vec4 p = modelViewMatrix * vec4(position,1.);
          gl_Position = projectionMatrix * p;
          gl_PointSize = clamp((1.1 - life * .75) * pixels / max(1., -p.z), 1., 128.);
          opacity = life * .36;
        }`,
      fragmentShader: `
        varying float opacity;
        uniform float spray;
        void main() {
          float d = length(gl_PointCoord - .5);
          gl_FragColor = vec4(mix(vec3(.58,.42,.26),vec3(.54,.65,.72),spray),opacity * (1. - smoothstep(.02,.5,d)));
          #include <colorspace_fragment>
        }`
    });
    this.mesh = new THREE.Points(geometry,material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.next = this.time = 0;
  }
  update(car,dt,pixels,spray=0) {
    const p = this.positions;
    const rate = car.grip * Math.max(car.dirt,spray) * Math.min(42, Math.max(0,car.speed + car.spin - 2) * 3);
    this.time += dt * rate;
    while (this.time >= 1) {
      this.time--;
      const i = this.next;
      this.next = (i+1) % COUNT;
      const side = ((i&1) ? 1 : -1) * (car.s.track/2 + Math.random()*.16);
      const back = Math.sign(car.u) * car.s.L/2;
      const s = Math.sin(car.h), c = Math.cos(car.h);
      p.setXYZ(i,car.x + c*side - s*back,car.y + 0.18,car.z + s*side + c*back);
      this.life[i] = 1;
    }
    let active = false;
    for (let i=0; i<COUNT; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] = Math.max(0,this.life[i] - dt*1.6);
      p.setY(i,p.getY(i) + dt*.68);
      active = true;
    }
    this.mesh.visible = active;
    if (!active) return;
    this.mesh.material.uniforms.pixels.value = pixels;
    this.mesh.material.uniforms.spray.value = spray;
    p.needsUpdate = this.mesh.geometry.attributes.life.needsUpdate = true;
  }
}
