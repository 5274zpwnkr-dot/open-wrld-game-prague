// The rail shuttle and river launches share one draw, including curved
// wakes. Only transform vehicles visible from the current camera.
import * as THREE from 'three';
import { T } from './layers.js';
import { Builder } from './geo.js';
import { U, worldMaterial } from './shaders.js';
import { cityBus } from './railway.js';
import { cruises, cruisePose, rail, trainPose } from './transit.js';

const cream=0xfff6e8, black=0x232e38, blue=0x2455a3;
function launch(b, paint) {
  const hull = [[0,-8],[1.6,-5.7],[2.1,-3],[2.1,4.8],[1.78,7],[-1.78,7],[-2.1,4.8],[-2.1,-3],[-1.6,-5.7]];
  b.mat(T.metal,paint,.7,1);
  b.prism(hull,-.27,.52,false);
  b.mat(T.plain,cream);
  b.prism(hull,.52,1.19);
  b.box(0,1.19,.3,3.54,.48,10.36,'nsew');
  b.mat(T.glass,0xffffff);
  b.box(0,1.67,.3,3.54,1.42,10.36,'nsew');
  b.mat(T.plain,cream);
  b.box(0,3.09,.3,3.86,.19,10.95,'nsewtb');
  b.box(0,3.26,-3.3,1.74,.26,2);
  b.box(0,3.42,-3.3,.085,1.98,.085);
  for (const sign of [-1,1]) {
    const face = sign>0?'e':'w';
    for (let i=0;i<7;++i) b.box(sign*1.77,1.65,-4.8+i*1.7,.04,1.44,.11,face);
    b.mat(T.plain,paint);
    b.box(sign*2.1,.94,.9,.03,.13,7.8,face);
    b.mat(T.plain,sign>0 ? 0x52fda4 : 0xf13921);
    b.glow=.6; b.box(sign*1.82,3.27,-4.8,.22,.11,.26);
    b.glow=0;
    b.mat(T.plain,cream);
  }
  b.mat(T.metal,paint);
  b.box(0,3.27,3,3.66,.25,4.5);
  b.mat(T.plain,0xffebb2);
  b.glow=.92; b.box(0,5.25,-3.3,.19,.28,.19); b.glow=0;
}
function foam(b) {
  // Break the edge into shorter crests. The longitudinal coordinate is
  // distance astern, used below to sample earlier points along the route.
  const strip = (a,z,t,w,u,d) => b.quad(a-w,.04,z,a+w,.04,z,t+u,.04,d,t-u,.04,d);
  for (const s of [-1,1]) {
    for(let i=0;i<8;i++) {
      const z=4*i-3, d=z+3.9-i*.12;
      const w=.41-.037*i;
      b.mat(T.plain,i<2?0xd4e7e1:i<5?0x9bc4bc:0x78a6a4);
      strip(s*(2.7+.23*d),d,s*(2.7+.23*z),w*.45,w,z);
      if(i<5) strip(s*(2.1+.2*d),d,s*(2.1+.2*z),w*.25,w*.42,z);
    }
  }
  for(let i=0;i<5;i++) {
    b.mat(T.plain,i<2?0xb7d2c9:0x78a6a4);
    strip(Math.sin(i)*.27,10+3*i,0,.94-.15*i,1.3-.18*i,7+3*i);
  }
}
function train(b) {
  b.mat(T.metal,black);
  b.box(0,1.1,0,1.4,2.7,2.22);
  for (const d of [-1,1]) {
    b.push(0,0,0,d<0?Math.PI:0);
    b.mat(T.metal,black);
    for(const x of [3.3,16.9]) b.box(x,0,0,3.75,.97,2.46,'nsew');
    b.mat(T.metal,blue);
    b.box(10.24,.79,0,19.7,.96,2.95,'nsewb');
    b.mat(T.plain,cream);
    b.box(10.24,1.75,0,19.7,2.17,2.95,'nsew');
    b.mat(T.metal,0x6da4d3);
    b.box(10.24,3.92,0,19.7,.27,2.95);
    b.mat(T.metal,0x798692);
    b.box(9.4,4.18,0,12.7,.33,2.05);
    for (const s of [-1,1]) {
      const face=s>0?'s':'n';
      b.mat(T.plain,0x86c6ed);
      b.box(10.24,1.75,s*1.48,19.7,.19,.02,face);
      for (let i=0;i<10;i++) {
        const x=1.36+i*1.94;
        if(i===1 || i===8) {
          b.mat(T.metal,0xd73031);
          b.box(x,.94,s*1.51,1.53,2.88,.08,face);
        }
        b.mat(T.glass,0xffffff);
        b.box(x,2.19,s*1.54,i===1||i===8?1.19:1.75,1.33,.06,face);
      }
    }
    b.mat(T.glass,0xffffff);
    b.box(20.1,2.05,0,.09,1.56,2.75,'e');
    b.mat(T.plain,d>0?0xffefbf:0xff3120);
    b.glow=.94;
    for(const s of [-1,1]) b.box(20.1,1.43,s*1.08,.12,.19,.46,'e');
    b.glow=0;
    b.pop();
  }
}

// The same night filter is used on the tram material. All transit windows
// are on the glass layer. Daytime reflections are preserved.
export function transitMaterial() {
  const mat=worldMaterial(), tweak=mat.userData.tweak;
  mat.userData.tweak = sh => {
    tweak(sh);
    sh.vertexShader = 'uniform float uLamps;\n' + sh.vertexShader.replace(
      'aL.w / 255.0 );',
      'aL.w / 255.0 ); if (aL.x == '+T.glass+'.0) vL.y += .93*uLamps;'
    );
  };
  mat.customProgramCacheKey=()=> 'transit';
  return mat;
}

export class Journeys {
  constructor(parent) {
    const b = new Builder(2048);
    this.parts=[];
    for(const route of [...cruises,null]) {
      const first=b.n, start=b.m;
      if(route) launch(b,route.paint);
      else train(b);
      const hull=b.n, solid=b.m;
      if(route) foam(b);
      this.parts.push({route,first,start,hull,solid,last:b.n,end:b.m});
    }
    this.busStart=b.m;
    this.busVertex=b.n;
    cityBus(b.frame(0,0,0,Math.PI/2),true);
    this.busVisible=false;
    const g=b.geometry();
    // Builder normally frees uploaded arrays. Keep the three buffers that
    // change in place. UVs, lights and colours stay entirely on the GPU.
    const {position,normal}=g.attributes;
    for(const a of [position,normal,g.index]) a.setUsage(THREE.DynamicDrawUsage).onUpload(()=>{});
    this.P=position.array.slice(); this.N=normal.array.slice(); this.I=g.index.array.slice();
    this.mesh=new THREE.Mesh(g,transitMaterial());
    this.mesh.frustumCulled=false;
    this.mesh.layers.enable(1);
    parent.add(this.mesh);
    this.bounds=new THREE.Sphere();
    this.pose={}; this.trail={};
  }
  // Traffic supplies the full pitch, heading and roll of the ring bus.
  // Bake just its visible vertices into the shared draw.
  setBus(matrix) {
    this.busVisible=true;
    const m=matrix.elements, {P,N}=this, {position,normal}=this.mesh.geometry.attributes;
    for(let i=this.busVertex; i<position.count; ++i) {
      const k=i*3, j=i*4;
      for(let d=0;d<3;d++) {
        position.array[k+d]=P[k]*m[d]+P[k+1]*m[d+4]+P[k+2]*m[d+8]+m[d+12];
        normal.array[j+d]=N[j]*m[d]+N[j+1]*m[d+4]+N[j+2]*m[d+8];
      }
    }
  }
  update(camera,frustum) {
    const g=this.mesh.geometry, time=U.uTime.value;
    const {position,normal}=g.attributes;
    const p=position.array,n=normal.array,{P,N,pose,bounds}=this;
    let count=0;
    for(const part of this.parts) {
      const {route,first,start,hull,solid,last,end}=part;
      if(route) cruisePose(route,time,pose);
      else trainPose(time,pose);
      const {x,z,c,s}=pose;
      const y=route ? .044*Math.sin(time*1.4+route.phase):rail.y;
      bounds.center.set(x,y+2,z);
      const dist=bounds.center.distanceToSquared(camera.position);
      if(dist>(route?370*370:550*550)) continue;
      const wake=route && dist<190*190;
      bounds.radius=route?(wake?31:10):22;
      if(!frustum.intersectsSphere(bounds)) continue;
      for(let i=first;i<hull;i++) {
        const k=i*3, j=i*4;
        p[k]=x+P[k]*c-P[k+2]*s;
        p[k+1]=y+P[k+1];
        p[k+2]=z+P[k]*s+P[k+2]*c;
        n[j]=N[j]*c-N[j+2]*s;
        n[j+2]=N[j]*s+N[j+2]*c;
      }
      if(wake) for(let i=hull*3;i<last*3;i+=3) {
        const t=cruisePose(route,time-P[i+2]/route.speed,this.trail);
        p[i]=t.x+t.c*P[i];
        p[i+2]=t.z+t.s*P[i];
      }
      const limit=wake?end:solid;
      for(let k=start;k<limit;k++) g.index.array[count++]=this.I[k];
    }
    if(this.busVisible) {
      for(let k=this.busStart;k<this.I.length;k++) g.index.array[count++]=this.I[k];
      this.busVisible=false;
    }
    this.mesh.visible=count>0;
    if(count) {
      g.setDrawRange(0,count);
      position.needsUpdate=normal.needsUpdate=g.index.needsUpdate=true;
    }
  }
}
