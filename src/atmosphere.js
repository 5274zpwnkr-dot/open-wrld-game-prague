import * as THREE from 'three';
import { U, FIELD_SIZE } from './shaders.js';
import { T } from './layers.js';

// Rasterise the actual lanterns and streetlights once. A single-channel
// 1 MiB field replaces hundreds of point lights, including in the mirrors.
export function bakeLamps(tiles) {
  const size=1024, scale=size/FIELD_SIZE, field=new Uint8Array(size*size);
  for (const kind of ['shell','props','mid','detail']) for (const b of tiles[kind].values()) {
    let lastX=Infinity,lastZ=Infinity;
    for (let i=0;i<b.n;i++) {
      if (b.L[4*i]!==T.plain || b.L[4*i+2]<100) continue;
      const x=b.P[3*i]*scale+size/2-.5, z=b.P[3*i+2]*scale+size/2-.5;
      if ((lastX-x)**2+(lastZ-z)**2<1) continue;
      lastX=x; lastZ=z;
      const radius=b.L[4*i+2]>220 ? 7 : 5;
      for(let j=Math.max(0,Math.ceil(z-radius));j<=Math.min(size-1,z+radius);j++) {
        for(let k=Math.max(0,Math.ceil(x-radius));k<=Math.min(size-1,x+radius);k++) {
          const d=((j-z)**2+(k-x)**2)/(radius*radius);
          if(d<1) field[j*size+k]=Math.max(field[j*size+k],Math.round(255*(1-d)**3));
        }
      }
    }
  }
  const lampMap=new THREE.DataTexture(field,size,size,THREE.RedFormat);
  lampMap.minFilter=lampMap.magFilter=THREE.LinearFilter;
  lampMap.needsUpdate=true;
  U.uLampMap.value=lampMap;
}

export function lightScene(c,light,x,y,z,h,pitch,garage,scenic) {
  U.uDay.value=c.day; U.uDusk.value=c.dusk*(1-.82*c.cloud);
  U.uLamps.value=c.lamps; U.uDirect.value=c.direct;
  U.uWeather.value.set(c.cloud,c.wet,c.fog,c.snow);
  U.uSun.value.set(c.sx,c.sy,c.sz);
  U.uShowroom.value=Number(garage);
  U.uBeam.value.set(scenic ? -5000 : x,z,Math.sin(h),-Math.cos(h));
  U.uBeamOn.value=Math.max(c.beams,U.uTunnel.value);
  U.uBeamHeight.value.set(y+.66,Math.sin(pitch));
  const dusk=U.uDusk.value;
  light.intensity=4.65*c.direct;
  light.color.setRGB(1,.871-.47*dusk,.68-.56*dusk);
}

// World-space precipitation. Wrap a deterministic volume around the
// viewer on the GPU, letting ordinary depth testing hide distant flakes.
export class Precipitation {
  constructor() {
    const n=5400, seeds=new Float32Array(n*3);
    let seed=737;
    for(let i=0;i<seeds.length;i++) seeds[i]=(seed=seed*16807%2147483647)/2147483647;
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(seeds,3));
    const mat=new THREE.ShaderMaterial({
      uniforms:{ ...U, pixels:{value:1} },
      transparent:true, depthWrite:false,
      vertexShader:`
        uniform float uTime,uDay,pixels;
        uniform vec4 uWeather;
        varying float opacity;
        varying vec2 wind;
        void main(){
          float t=uTime;
          float snow=uWeather.w;
          vec3 size=vec3(31.,16.,31.);
          vec3 eye=cameraPosition;
          vec3 fall=vec3(1.7,-mix(15.,2.2,snow)*(.8+.4*position.z),.43);
          vec3 p=position*size+t*fall;
          if(snow>.5) p.xz+=.54*sin(p.y*.85+vec2(13.,29.)*position.xz);
          vec3 rel=mod(p-eye+size*.5,size)-size*.5;
          vec4 v=viewMatrix*vec4(eye+rel,1.);
          float distanceToEye=length(rel);
          vec2 vel=(mat3(viewMatrix)*fall).xy;
          wind=normalize(vel+vec2(.0001));
          opacity=smoothstep(.95,2.4,distanceToEye)*(1.-smoothstep(8.,15.4,distanceToEye));
          opacity*=mix(.32,.85,snow)*(.45+.55*position.x);
          gl_Position=projectionMatrix*v;
          gl_PointSize=clamp(mix(.125,.032,snow)*pixels/max(1.,-v.z),1.6,mix(18.,7.,snow));
        }`,
      fragmentShader:`
        uniform vec4 uWeather;
        uniform float uDay;
        varying vec2 wind;
        varying float opacity;
        void main(){
          vec2 uv=gl_PointCoord-.5;
          uv.y=-uv.y;
          float across=dot(uv,vec2(wind.y,-wind.x));
          float d=length(vec2(dot(uv,wind),across*mix(6.,1.,uWeather.w)));
          float alpha=opacity*(1.-smoothstep(.07,.5,d));
          gl_FragColor=vec4(vec3(.79,.91,1.)*mix(.36,1.3,uDay),alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    this.mesh=new THREE.Points(g,mat);
    this.mesh.frustumCulled=false;
    this.mesh.renderOrder=4;
    this.mesh.visible=false;
  }
  update(c,covered,pixels,lite) {
    this.mesh.visible=!covered && (c.wet>0 || c.snow>0);
    if(!this.mesh.visible) return;
    this.mesh.geometry.setDrawRange(0,(c.wet?5400:4000)/(lite?2:1));
    this.mesh.material.uniforms.pixels.value=pixels;
  }
}
