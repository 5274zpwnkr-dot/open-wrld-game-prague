// Three additional batches for the entire view: lamps, trams and walkers.
// Contact shadows use the existing pooled vehicle shadow mesh.
import * as THREE from 'three';
import { Builder } from './geo.js';
import { T } from './layers.js';
import { approaches, phase, signal, WALK } from './mobility.js';
import { makeWalkers, walk } from './streetlife.js';
import { transitMaterial } from './journeys.js';
import { patch } from './shaders.js';
import { uv } from './streetart.js';

const red=0xcc2028, cream=0xffeed2, charcoal=0x262b30;
function tramGeometry() {
  const b=new Builder();
  b.mat(T.metal,charcoal);
  b.box(0,.23,0,1.98,.49,12.9);
  for(const z of [-5,-3.6,3.6,5]) b.box(0,.06,z,2.14,.66,.72);
  // Tapered skirt and two driving cabs.
  const outline=[[-1.2,-6],[-.89,-6.9],[.89,-6.9],[1.2,-6],[1.2,6],[.89,6.9],[-.89,6.9],[-1.2,6]];
  b.mat(T.metal,red); b.prism(outline,.49,1.33,false);
  b.mat(T.metal,cream); b.prism(outline,1.33,1.5,false);
  b.mat(T.glass,0x446374); b.prism(outline,1.5,2.81,false);
  b.mat(T.metal,cream); b.prism(outline,2.81,3.16);
  b.mat(T.metal,0xb9bcb7);
  b.box(0,3.16,0,2.1,.12,11.9);
  b.box(0,3.27,-3,1.5,.32,3.9);
  for(const angle of [0,Math.PI]) {
    b.push(0,0,0,angle);
    b.mat(T.metal,cream);
    b.box(0,1.305,6.917,1.8,.155,.052);
    b.box(0,.6,6.92,1.93,.16,.13);
    b.box(0,1.4,6.915,.05,1.32,.05);
    for(const x of [-.69,.69]) {
      b.mat(T.plain,0xffedb5); b.glow=.9; b.box(x,.94,6.91,.27,.15,.04);
      b.glow=0;
      b.mat(T.metal,charcoal); b.box(x*1.72,1.9,5.91,.17,.35,.15);
    }
    // Central coupler, wipers and a cream-edged route display.
    b.mat(T.metal,charcoal);
    b.box(0,.27,6.93,.36,.25,.3);
    b.beam(-.6,1.53,6.94,-.12,2.08,6.94,.04);
    b.beam(.18,1.53,6.94,.61,2.08,6.94,.04);
    b.mat(T.plain,charcoal); b.box(0,2.43,6.93,1.72,.59,.06);
    b.mat(T.wayfinding,0xffffff); b.glow=.45;
    b.quad(-.81,2.46,6.97,.81,2.46,6.97,.81,2.98,6.97,-.81,2.98,6.97,...uv(0,448,128,64));
    b.glow=0;
    b.mat(T.plain,cream);
    b.box(1.203,2.8,0,.02,.28,12,'e');
    for(let i=-5;i<=5;i++) {
      const door=i===-4 || i===0 || i===4;
      const z=i*1.08;
      b.mat(T.metal,cream);
      b.box(1.206,1.36,z-.54,.03,1.5,.095,'e');
      if(door) {
        b.mat(T.metal,charcoal);
        b.box(1.215,.55,z,.05,2.31,1.03,'e');
        b.mat(T.glass,0x587482);
        for(const s of [-1,1]) b.box(1.25,1.06,z+.247*s,.025,1.59,.4,'e');
        b.mat(T.metal,0xf5c54a); b.box(1.235,.56,z,.055,.1,1.03);
      }
    }
    b.mat(T.metal,cream); b.box(1.21,.69,0,.03,.067,11.92,'e');
    b.mat(T.metal,charcoal);
    if (angle===0) for(const x of [-.35,.35]) {
      b.beam(x,3.26,3.3,x,4.52,1.35,.085);
      b.beam(x,4.52,1.35,x,5.65,3,.064);
    }
    if (angle===0) b.box(0,5.64,3,1.85,.075,.13);
    b.pop();
  }
  return b.geometry();
}

function batch(parent,geometry,mat,n) {
  const m=new THREE.InstancedMesh(geometry,mat,n);
  m.count=0; m.frustumCulled=false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  parent.add(m); return m;
}
const local=new THREE.Matrix4(), root=new THREE.Matrix4(), pos=new THREE.Vector3();
const rot=new THREE.Quaternion(), euler=new THREE.Euler(), size=new THREE.Vector3();
const colour=new THREE.Color(), sphere=new THREE.Sphere();
function frame(x,y,z,h,pitch=0,scale=1) {
  rot.setFromEuler(euler.set(pitch,-h,0,'YXZ'));
  root.compose(pos.set(x,y,z),rot,size.setScalar(scale));
}
function part(m,x,y,z,w,h,d,tint,angle=0) {
  local.makeRotationX(angle).scale(size.set(w,h,d)).setPosition(x,y,z).premultiply(root);
  m.setMatrixAt(m.count,local);
  if(tint!==null) {
    colour.setHex(tint);
    if(m.userData.signal && (colour.r===1 || colour.g===1)) colour.multiplyScalar(4.5);
    m.setColorAt(m.count,colour);
  }
  m.count++;
}
function visible(p,cam,f,range,radius) {
  sphere.center.set(p.x,p.y+1.6,p.z); sphere.radius=radius;
  return sphere.center.distanceToSquared(cam.position)<range*range && f.intersectsSphere(sphere);
}

const PARTS=17;
const clothes=[0xffc248,0x38767e,0xb85244,0x35588a,0xf1dfd1,0x8c5280,0x33404a];
const skin=[0xb97954,0xe6a57d,0xf7c4a0,0x8e573d];
function person(b,p) {
  const id=p.id, top=clothes[id%7], tone=skin[id%4], pants=id%3?0x344354:0x9e816b;
  const h=.92+(id%6)*.026, swing=p.motion;
  frame(p.x,p.y+.035*Math.abs(swing),p.z,p.h,0,h);
  part(b,0,1.14,0,.39,.56,.25,top);
  part(b,0,1.42,0,.15,.1,.15,tone);
  part(b,0,1.57,-.03,.235,.29,.238,tone);
  part(b,0,1.7,-.018,.26,.115,.265,id%3?0x4b332a:0xbf8c54);
  part(b,0,1.59,.082,.25,id%4===0?.34:.145,.096,id%3?0x4b332a:0xbf8c54);
  if(id%5===0) part(b,0,1.7,-.105,.28,.05,.22,top);
  if(id%3===0) part(b,0,1.16,.17,.34,.43,.16,0x674430);
  for(const s of [-1,1]) {
    const a=s*swing;
    part(b,s*.057,1.59,-.154,.027,.025,.014,charcoal);
    part(b,s*.111,.87-.395*Math.cos(a),-.395*Math.sin(a),.171,.8,.189,pants,a);
    part(b,s*.111,.87-.793*Math.cos(a),-.793*Math.sin(a)-.055,.18,.13,.28,0x262529);
    part(b,s*.259,1.38-.2*Math.cos(a),.2*Math.sin(a),.124,.38,.16,top,-a);
    part(b,s*.259,1.38-.48*Math.cos(a),.48*Math.sin(a)-.045,.103,.31,.12,tone,-a+.25);
  }
}

export const MAX_PEOPLE=42;
export class StreetView {
  constructor(parent,traffic) {
    this.people=makeWalkers(traffic.world);
    this.bodies=batch(parent,new THREE.BoxGeometry(),patch(new THREE.MeshLambertMaterial(),{key:'people'}),MAX_PEOPLE*PARTS);
    this.lamps=batch(parent,new THREE.CircleGeometry(1,10),new THREE.MeshBasicMaterial(),approaches.length*5);
    this.lamps.userData.signal=true;
    const mat=transitMaterial(), tweak=mat.userData.tweak;
    mat.userData.tweak=sh=>{
      tweak(sh);
      sh.vertexShader=sh.vertexShader.replace('attribute vec4 aC;', 'attribute vec4 aC; attribute float route;')
        .replace('vT = uv;', 'vT = uv; if(aL.x == '+T.wayfinding+'.0) vT.x+=route*.25;');
    };
    mat.customProgramCacheKey=()=> 'tram';
    const geo=tramGeometry();
    geo.setAttribute('route',new THREE.InstancedBufferAttribute(new Float32Array(traffic.trams.length),1));
    this.trams=batch(parent,geo,mat,traffic.trams.length);
    this.last=0; this.traffic=traffic;
    this.batches=[this.trams,this.bodies,this.lamps];
  }
  update(cam,frustum,player,blob) {
    const t=this.traffic, dt=Math.min(.1,t.time-this.last);
    this.last=t.time;
    for(const m of this.batches) m.count=0;
    if(t.on) {
      for(const a of approaches) {
        const p=a.pole;
        if(!visible(p,cam,frustum,124,3)) continue;
        frame(p.x,p.y,p.z,p.h);
        const c=signal(a,t.time);
        part(this.lamps,0,3.77,.332,.183,.183,1,c==='red'||c==='ready'?0xff2112:0x421c1a);
        part(this.lamps,0,3.31,.332,.183,.183,1,c==='amber'||c==='ready'?0xffbc00:0x382f22);
        part(this.lamps,0,2.85,.332,.183,.183,1,c==='green'?0x00ff91:0x123830);
        frame(p.x,p.y,p.z,p.h+Math.PI/2);
        const go=phase(a,t.time)>=WALK && phase(a,t.time)<31;
        part(this.lamps,0,2.34,.31,.124,.124,1,go?0x41191a:0xff2010);
        part(this.lamps,0,2.04,.31,.124,.124,1,go?0x00ff86:0x182726);
      }
      for(const tram of t.trams) {
        if(!visible(tram,cam,frustum,390,9)) continue;
        frame(tram.x,tram.y,tram.z,tram.h,tram.pitch);
        this.trams.geometry.attributes.route.setX(this.trams.count,tram.line.id);
        this.trams.setMatrixAt(this.trams.count++,root);
        part(blob,0,.065,0,3.45,1,15.5,null);
      }
      this.trams.geometry.attributes.route.needsUpdate=true;
      for(const p of this.people) {
        if(Math.abs(p.x-cam.position.x)>165 || Math.abs(p.z-cam.position.z)>165) continue;
        walk(p,dt,t,player);
        if(this.bodies.count>(MAX_PEOPLE-1)*PARTS || !visible(p,cam,frustum,102,2)) continue;
        person(this.bodies,p);
        part(blob,0,.058,0,.98,1,.77,null);
      }
    }
    for(const m of this.batches) {
      m.visible=m.count>0;
      if(!m.visible) continue;
      m.instanceMatrix.needsUpdate=true;
      if(m.instanceColor) m.instanceColor.needsUpdate=true;
    }
  }
}
