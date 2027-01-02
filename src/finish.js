// Feed the display curve once, after combining light in linear HDR.
// The HUD is HTML and is never part of the bloom or edge filter.
import * as THREE from 'three';

const vertexShader = `
varying vec2 vUV;
void main() {
  vUV = position.xy*.5+.5;
  gl_Position = vec4(position.xy,0.,1.);
}`;

const extract = `
uniform sampler2D image;
uniform vec2 pixel;
varying vec2 vUV;
vec3 bright(vec2 offset) {
  vec3 c = texture2D(image,vUV+pixel*offset).rgb;
  float peak = max(c.r,max(c.g,c.b));
  return min(c,vec3(9.))*smoothstep(1.9,3.8,peak);
}
void main() {
  gl_FragColor = vec4(.25*(bright(vec2(-1,-1))+bright(vec2(1,-1))+
                           bright(vec2(-1,1))+bright(vec2(1,1))),1.);
}`;

const blur = `
uniform sampler2D source;
uniform vec2 axis;
varying vec2 vUV;
void main() {
  vec3 c = texture2D(source,vUV).rgb*.228;
  c += (texture2D(source,vUV-axis*1.385).rgb+
        texture2D(source,vUV+axis*1.385).rgb)*.316;
  c += (texture2D(source,vUV-axis*3.23).rgb+
        texture2D(source,vUV+axis*3.23).rgb)*.070;
  gl_FragColor = vec4(c,1.);
}`;

const composite = `
uniform sampler2D image, halo;
uniform float filterAmount;
uniform vec2 pixel;
varying vec2 vUV;
float intensity(vec3 c) { return dot(c,vec3(.25,.62,.13)); }
void main() {
  // A light edge filter replaces costly multisampling of the HDR buffers.
  vec3 c = texture2D(image,vUV).rgb;
  vec3 l = texture2D(image,vUV-vec2(pixel.x,0.)).rgb;
  vec3 r = texture2D(image,vUV+vec2(pixel.x,0.)).rgb;
  vec3 t = texture2D(image,vUV+vec2(0.,pixel.y)).rgb;
  vec3 b = texture2D(image,vUV-vec2(0.,pixel.y)).rgb;
  vec2 slope = abs(vec2(intensity(l-r),intensity(t-b)));
  float edge = smoothstep(.08,.38,max(slope.x,slope.y)/(intensity(c)+.2));
  float vertical = slope.y / (slope.x+slope.y+.0001);
  c = mix(c, mix(l+r,t+b,vertical)*.5,edge*filterAmount);
  c += texture2D(halo,vUV).rgb*.34;
  gl_FragColor = vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function pass(fragmentShader, uniforms) {
  return new THREE.ShaderMaterial({ vertexShader,fragmentShader,uniforms,
    depthWrite:false,depthTest:false,toneMapped:fragmentShader===composite });
}

export class Finish {
  constructor(renderer) {
    this.supported = renderer.extensions.has('EXT_color_buffer_float') ||
                     renderer.extensions.has('EXT_color_buffer_half_float');
    if (!this.supported) return;
    // A one-pixel wire can vanish between samples at native CSS size.
    // Ask the device which HDR sample counts it can actually resolve.
    const gl=renderer.getContext();
    const counts=gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES);
    // Adaptive resolution should never add multisampling as a phone slows.
    this.samples=window.devicePixelRatio>1 ? 0 : counts?.includes(2)?2:counts?.includes(4)?4:0;
    const target = depthBuffer => new THREE.WebGLRenderTarget(1,1,{
      type:THREE.HalfFloatType,depthBuffer,generateMipmaps:false
    });
    this.scene = target(true);
    this.a = target(false);
    this.b = target(false);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
    const image={value:this.scene.texture}, pixel={value:new THREE.Vector2()};
    const halo={value:this.a.texture}, axis={value:new THREE.Vector2()};
    this.extract = pass(extract,{image,pixel});
    this.blur = pass(blur,{source:{value:null},axis});
    this.compose = pass(composite,{image,halo,pixel,filterAmount:{value:0}});
    this.mesh = new THREE.Mesh(geometry,this.extract);
    this.mesh.frustumCulled = false;
    this.camera = new THREE.Camera();
  }

  draw(renderer,scene,camera,lowPower) {
    if (!this.supported || lowPower) {
      renderer.render(scene,camera);
      return;
    }
    const {width,height}=renderer.domElement;
    // Fit the full 2× 852×393 phone image. Adaptive sizing still lowers both targets.
    const scale=Math.min(1,2048/Math.max(width,height),Math.sqrt(1350000/(width*height)));
    const w=Math.max(1,Math.floor(width*scale)), h=Math.max(1,Math.floor(height*scale));
    if (w!==this.scene.width || h!==this.scene.height) {
      this.scene.samples = w*h<400000 ? this.samples : 0;
      this.compose.uniforms.filterAmount.value = this.scene.samples ? 0 : .22;
      this.scene.setSize(w,h);
      this.a.setSize(Math.ceil(w/4),Math.ceil(h/4));
      this.b.setSize(this.a.width,this.a.height);
      this.extract.uniforms.pixel.value.set(1/w,1/h);
    }
    renderer.setRenderTarget(this.scene);
    renderer.render(scene,camera);
    this.blit(renderer,this.extract,this.a);
    const {axis,source}=this.blur.uniforms;
    axis.value.set(1/this.a.width,0);
    source.value=this.a.texture;
    this.blit(renderer,this.blur,this.b);
    axis.value.set(0,1/this.a.height);
    source.value=this.b.texture;
    this.blit(renderer,this.blur,this.a);
    this.blit(renderer,this.compose,null);
  }

  blit(renderer,material,target) {
    this.mesh.material=material;
    renderer.setRenderTarget(target);
    renderer.render(this.mesh,this.camera);
  }
}
