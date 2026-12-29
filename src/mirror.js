// Planar projective reflection for a horizontal surface. Keep the off-axis
// projection used by the car selector, including on wider phone screens.
import * as THREE from 'three';
const aim=new THREE.Vector3(), plane=new THREE.Plane();
const clip=new THREE.Vector4(), farCorner=new THREE.Vector4();

export function projectMirror(camera, mirror, matrix, height) {
  camera.updateMatrixWorld();
  const e=camera.matrixWorld.elements, eye=camera.position;
  mirror.position.set(eye.x,2*height-eye.y,eye.z);
  mirror.up.set(-e[4],e[5],-e[6]);
  mirror.lookAt(aim.set(-e[8],e[9],-e[10]).add(mirror.position));
  mirror.updateMatrixWorld();
  mirror.projectionMatrix.copy(camera.projectionMatrix);
  matrix.set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1);
  matrix.multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);

  // Replace the near plane with the reflecting surface in eye space.
  plane.setComponents(0,1,0,-height).applyMatrix4(mirror.matrixWorldInverse);
  clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
  const p=mirror.projectionMatrix.elements;
  farCorner.set((Math.sign(clip.x)+p[8])/p[0],(Math.sign(clip.y)+p[9])/p[5],-1,(1+p[10])/p[14]);
  const denom=clip.dot(farCorner);
  if (Math.abs(denom)>1e-5) {
    clip.multiplyScalar(2/denom);
    p[2]=clip.x; p[6]=clip.y; p[10]=clip.z+1; p[14]=clip.w;
  }
  mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
}

// The showroom and underground car park are mutually exclusive. Share a
// single small target, and redraw only the car and local garage fixtures.
export class FloorMirror {
  constructor(parking) {
    this.parking=parking;
    this.camera=new THREE.PerspectiveCamera();
    this.matrix=new THREE.Matrix4();
    this.target=new THREE.WebGLRenderTarget(512,256);
    const {x,y,z,halfWidth,halfLength}=parking;
    const floor = new THREE.PlaneGeometry(2*halfWidth,2*halfLength);
    floor.rotateX(-Math.PI/2);
    const film = new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,
      uniforms:{image:{value:this.target.texture},projection:{value:this.matrix},fade:{value:1}},
      vertexShader:`
        uniform mat4 projection;
        varying vec4 coord;
        varying vec3 eye;
        void main() {
          vec4 wp=modelMatrix*vec4(position,1.);
          coord=projection*wp;
          eye=cameraPosition-wp.xyz;
          gl_Position=projectionMatrix*viewMatrix*wp;
        }`,
      fragmentShader:`
        uniform sampler2D image;
        uniform float fade;
        varying vec4 coord;
        varying vec3 eye;
        void main() {
          vec2 uv=coord.xy/coord.w;
          // Polished concrete scatters light more along the view direction.
          vec2 blur=vec2(.0016,.0039);
          vec4 c=texture2D(image,uv)*.28;
          c+=.21*(texture2D(image,uv+blur)+texture2D(image,uv-blur));
          blur*=vec2(-1.,2.);
          c+=.11*(texture2D(image,uv+blur)+texture2D(image,uv-blur));
          blur*=vec2(.7,1.5);
          c+=.04*(texture2D(image,uv+blur)+texture2D(image,uv-blur));
          float facing=clamp(normalize(eye).y,0.,1.);
          float edge=smoothstep(.0,.04,min(uv.y,1.-uv.y));
          gl_FragColor=vec4(c.rgb,c.a*fade*edge*(.09+.22*pow(1.-facing,3.)));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    this.floor=new THREE.Mesh(floor,film);
    // Between the road crown (+.03) and the painted bay markings (+.04).
    this.floor.position.set(x,y+.035,z);
    this.floor.visible=false;
  }

  update(renderer,scene,camera,eye,deckHeight) {
    const {x,y,z,halfLength,halfWidth}=this.parking;
    const pos=camera.position, showroom=deckHeight!==undefined;
    const approach=Math.abs(pos.z-z)-halfLength;
    const visible=!showroom && Math.abs(pos.x-x)<halfWidth+1 &&
      pos.y>y+.05 && pos.y<y+7 && approach<24;
    this.floor.visible=visible;
    if (!showroom && !visible) return;
    this.floor.material.uniforms.fade.value=Math.min(1,(24-approach)/24);
    const mirror=this.camera;
    mirror.layers.set(3);
    if (visible) mirror.layers.enable(4);
    projectMirror(camera,mirror,this.matrix,deckHeight ?? this.floor.position.y);
    const alpha=renderer.getClearAlpha(), auto=renderer.shadowMap.autoUpdate;
    eye.copy(mirror.position);
    renderer.shadowMap.autoUpdate=false;
    renderer.setClearAlpha(0);
    renderer.setRenderTarget(this.target);
    renderer.render(scene,mirror);
    renderer.setRenderTarget(null);
    renderer.setClearAlpha(alpha);
    renderer.shadowMap.autoUpdate=auto;
    eye.copy(camera.position);
  }
}
