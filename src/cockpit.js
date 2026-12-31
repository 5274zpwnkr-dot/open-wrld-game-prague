// Driver's view. Two batches of solid trim (fixed dash and rotating wheel)
// share a single live instrument display. Dimensions are in camera metres.
import * as THREE from 'three';
import { windscreen } from './windscreen.js';

const TAU=Math.PI*2;
const trims={
  golf:{title:'GTI',accent:0xe32b3c,bright:'#ff4148',dash:0x353942,skin:0x191b22},
  rs6:{title:'RS 6',accent:0x61bbdb,bright:'#69dfff',dash:0x33373f,skin:0x222328},
  gt3:{title:'GT3',accent:0xf2bc31,bright:'#ffcd41',dash:0x282932,skin:0x202126}
};

// Bake the highlights and bevels once. No scene lights, shadows or reflections
// are needed to draw the cabin and its instruments.
class Parts {
  constructor() { this.xyz=[]; this.rgb=[]; this.index=[]; }
  add(g,color,x,y,z,rz=0) {
    const {position:p,normal:n}=g.attributes, offset=this.xyz.length/3;
    g.rotateZ(rz); g.translate(x,y,z);
    const c=new THREE.Color(color);
    for(let i=0;i<p.count;i++) {
      const l=.44+.49*n.getZ(i)+.57*n.getY(i)-.18*n.getX(i);
      this.xyz.push(p.getX(i),p.getY(i),p.getZ(i));
      const k=Math.max(.22,l);
      this.rgb.push(c.r*k,c.g*k,c.b*k);
    }
    for(const i of g.index.array) this.index.push(i+offset);
    g.dispose();
  }
  box(x,y,z,w,h,d,c,a=0) { this.add(new THREE.BoxGeometry(w,h,d),c,x,y,z,a); }
  ring(x,y,z,r,w,c,arc=TAU,a=0) {
    this.add(new THREE.TorusGeometry(r,w,w<.003?4:8,Math.max(1,Math.ceil(arc*(r<.04?4:10))),arc),c,x,y,z,a);
  }
  finish() {
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.xyz,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.rgb,3));
    g.setIndex(this.index);
    return new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false}));
  }
}
function dashboard(id,t) {
  const b=new Parts(), black=0x080a0e, silver=0x848893;
  // Cowl and padded brow. The top of the windscreen stays open for signals.
  b.box(0,-.565,-.99,4,.65,.25,t.dash);
  b.box(0,-.385,-.83,3,.18,.08,t.skin);
  b.box(0,-.308,-.78,3,.009,.014,silver);
  b.box(0,-.317,-.78,3,.005,.012,t.accent);
  b.box(0,-.306,-.797,.508,.204,.069,black);
  b.box(0,-.198,-.82,.46,.022,.13,t.dash);
  for(const s of [-1,1]) {
    b.box(s*.232,-.235,-.804,.035,.102,.069,t.dash,s*.36);
    // Stitched A pillars and a narrow rubber seal along the windscreen.
    b.box(s*.963,.079,-.804,.084,.945,.062,t.skin,s*.42);
    b.box(s*.919,.079,-.807,.016,.945,.06,black,s*.42);
    for(let i=0;i<36;i++) b.box(s*(.868+i*.006),.26-i*.014,-.77,.0025,.007,.002,silver,s*.42);
    b.box(s*.157,-.329,-.71,.145,.024,.022,0x15161a,s*.14);
    b.box(s*.214,-.32,-.71,.04,.034,.027,black,s*.14);
  }
  // The GT has circular vents. The two hatch and estate dashboards use
  // horizontal louvres with bright adjusters and hazard switch.
  for(const x of [-.357,.35,.542,.735]) {
    const round=id==='gt3', h=round?.109:.075;
    if(round) {
      b.ring(x,-.299,-.727,.059,.009,silver);
      b.add(new THREE.CylinderGeometry(.059,.059,.012,28).rotateX(Math.PI/2),black,x,-.299,-.74);
    } else {
      b.box(x,-.3,-.745,.179,h+.012,.018,silver);
      b.box(x,-.3,-.728,.172,h,.02,black);
    }
    for(let i=-2;i<=2;i++) b.box(x,-.3+i*.012,-.713,round?.107-.005*i*i:.164,.004,.006,0x4e5056);
    b.box(x,-.299,-.704,.032,.009,.012,silver);
  }
  for(const x of [-.78,-.59,.897,1.083]) {
    b.box(x,-.293,-.759,.183,.043,.018,black);
    for(let i=0;i<11;i++) b.box(x-.074+i*.015,-.293,-.746,.004,.039,.008,t.dash,-.23);
  }
  // Raised instrument pod in the centre of the dash.
  b.box(.445,-.224,-.773,.188,.051,.056,black);
  b.box(.445,-.166,-.755,.255,.091,.068,t.skin);
  b.box(.445,-.119,-.755,.255,.004,.068,t.dash);
  b.box(.445,-.287,-.708,.025,.025,.014,0x24252a);
  // Raised instrument pod in the centre of the dash.
  b.box(.445,-.224,-.773,.188,.051,.056,black);
  b.box(.445,-.166,-.755,.255,.091,.068,t.skin);
  b.box(.445,-.119,-.755,.255,.004,.068,t.dash);
  b.box(.445,-.287,-.699,.011,.011,.002,0xb22b2e,Math.PI/4);
  return b.finish();
}

function wheel(id,t) {
  const b=new Parts(), rim=.222;
  b.ring(0,0,0,rim,.022,t.skin);
  b.ring(0,0,.017,rim-.010,.002,0x494950);
  for(let i=0;i<86;i++) b.ring(0,0,.018,rim-.012,.0012,t.accent,.032,i*TAU/86);
  b.ring(0,0,0,rim,.023,id==='gt3'?t.accent:0x494a51,.065,Math.PI/2-.0325);
  for(const s of [-1,1]) {
    b.ring(0,0,0,rim-.005,.028,t.skin,.52,s>0?.015:Math.PI-.535);
    b.box(s*.129,0,-.008,.157,.058,.039,0x111217,s*.17);
    b.box(s*.129,-.018,.014,.134,.009,.009,0x898c92,s*.17);
    b.box(s*.126,.006,.014,.073,.035,.01,0x22232a,s*.17);
    for(let j=0;j<3;j++) b.box(s*(.105+.02*j),.003+j*.003,.022,.012,.008,.003,0x71777d);
    b.box(s*.043,-.119,-.01,.028,.157,.032,0x4e5057,-s*.2);
  }
  b.add(new THREE.CylinderGeometry(.070,.078,.057,32).rotateX(Math.PI/2),t.skin,0,0,.002);
  b.ring(0,0,.03,.063,.002,0x3c4047);
  const c=0xd4d8db;
  if(id==='rs6') {
    for(let i=0;i<4;i++) b.ring((i-1.5)*.016,0,.034,.011,.0017,c);
  } else if(id==='golf') {
    b.ring(0,0,.034,.025,.002,c);
    for(const s of [-1,1]) {
      b.box(s*.005,.011,.034,.003,.021,.003,c,s*.43);
      b.box(s*.006,-.009,.034,.003,.021,.003,c,s*.53);
      b.box(s*.015,-.009,.034,.003,.022,.003,c,-s*.42);
    }
  } else {
    b.box(0,0,.034,.038,.045,.006,0xe6b049);
    b.box(0,-.016,.034,.025,.025,.005,0xe6b049,Math.PI/4);
    for(let i=-1;i<=1;i++) b.box(0,i*.011,.038,.025,.006,.002,i?0x9f2724:0x131317);
  }
  return b.finish();
}

function text(g,str,x,y,size,c='#f5fbff') {
  g.fillStyle=c; g.font='bold '+size+'px Arial,sans-serif'; g.fillText(str,x,y);
}
function dial(g,cx,r,max,value,red,t) {
  const start=.73*Math.PI, span=1.54*Math.PI;
  g.save(); g.translate(cx,127);
  function arc(radius,a,b,w,c) {
    g.beginPath(); g.strokeStyle=c; g.lineWidth=w; g.arc(0,0,radius,a,b); g.stroke();
  }
  arc(r+4,0,TAU,6,'#323840');
  arc(r,start,start+span,6,'#76828c');
  if(red<max) arc(r,start+span*red/max,start+span,9,'#fe3535');
  for(let i=0;i<=40;i++) {
    const a=start+span*i/40, x=Math.cos(a),y=Math.sin(a);
    const inner=r-(i%5===0?17:8);
    g.beginPath(); g.strokeStyle='#d5dadf'; g.lineWidth=i%5?2:4;
    g.moveTo(x*r,y*r); g.lineTo(x*inner,y*inner); g.stroke();
    if(i%5===0) text(g,Math.round(max*i/40),x*(r-31),y*(r-31),17);
  }
  const a=start+span*Math.min(1,value/max);
  arc(r-5,start,a,4,t.bright);
  g.rotate(a); g.fillStyle='#ff5343'; g.fillRect(-13,-3,r+8,6);
  g.fillStyle='#b9c3cf'; g.beginPath(); g.arc(0,0,9,0,TAU); g.fill(); g.restore();
}
function instruments(g,car,t) {
  const s=car.s, speed=Math.round(car.kmh), rpm=car.rpm;
  const gear=car.reverse?'R':speed<1?'N':car.gear;
  g.fillStyle='#090c11'; g.fillRect(0,0,768,256);
  g.textAlign='center'; g.textBaseline='middle';
  // This readout stays visible when a spoke passes across the main dials.
  g.fillStyle='#080d14'; g.fillRect(768,0,256,98);
  text(g,speed,839,41,66);
  text(g,'km/h',910,53,21);
  g.fillStyle='#3d424b'; g.fillRect(949,18,2,47);
  text(g,gear,985,41,54,t.bright);
  for(let i=0;i<24;i++) {
    g.fillStyle=rpm/s.redline>i/24?(i>20?'#ff3e37':t.bright):'#333942';
    g.fillRect(782+i*9.6,74,7,5);
  }
  if(s.id==='gt3') {
    dial(g,384,109,10,rpm/1000,9,t);
    text(g,speed,191,120,73); text(g,'km/h',191,169,22);
    text(g,gear,572,115,74,t.bright); text(g,t.title,572,167,23);
    text(g,'×1000',384,202,18);
  } else {
    if(s.id==='rs6') {
      // Sweeping rev bar with a red band above the limiter.
      for(let j=0;j<40;j++) {
        const c=j>=35?'#ed373e':j<rpm/200?t.bright:'#384454';
        g.fillStyle=c; g.fillRect(114+j*13.4,79-Math.min(32,j*2),10,20);
        if(j%5===0) text(g,j/5,119+j*13.4,63-Math.min(32,j*2),18);
      }
      text(g,gear,230,141,74,t.bright);
      text(g,Math.round(rpm/50)*50,538,139,38); text(g,'RPM',538,171,18);
    } else {
      dial(g,177,96,8,rpm/1000,6.7,t); dial(g,591,96,320,speed,320,t);
      text(g,'RPM',177,194,16); text(g,'km/h',591,194,16);
      text(g,gear,384,59,46,t.bright);
    }
    text(g,speed,384,129,88); text(g,'km/h',384,184,22);
    text(g,t.title,384,222,22,t.bright);
  }
  for(let i=0;i<8;i++) {
    g.fillStyle=rpm/s.redline>.67+.04*i?(i>5?'#ff3e37':'#7dfacd'):'#293139';
    g.fillRect(307+i*20,5,14,7);
  }
}

export function cockpit(id) {
  const t=trims[id], group=new THREE.Group(), dash=dashboard(id,t), rim=wheel(id,t);
  const canvas=document.createElement('canvas');
  canvas.width=1024; canvas.height=256;
  const g=canvas.getContext('2d'), texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace; texture.generateMipmaps=false;
  texture.minFilter=THREE.LinearFilter;
  // Both screens use the same texture and draw call.
  const screens=new THREE.BufferGeometry();
  screens.setAttribute('position',new THREE.Float32BufferAttribute([
    -.219,-.208,-.754, -.219,-.354,-.754, .219,-.208,-.754, .219,-.354,-.754,
    .328,-.126,-.719, .328,-.205,-.719, .562,-.126,-.719, .562,-.205,-.719
  ],3));
  screens.setAttribute('uv',new THREE.Float32BufferAttribute([
    0,1, 0,0, .749,1, .749,0, .751,1, .751,.66, 1,1, 1,.66
  ],2));
  screens.setIndex([0,1,2, 2,1,3, 4,5,6, 6,5,7]);
  const display=new THREE.Mesh(screens,new THREE.MeshBasicMaterial({map:texture,toneMapped:false}));
  rim.position.set(0,-.344,-.61);
  const glass=windscreen();
  group.add(dash,display,rim,glass.mesh);
  let speed=-1, rpm=-1, gear=null;
  return {group,update(car,camera,steer,dt,rain,snow) {
    glass.update(dt,rain,snow,car.speed);
    const k=Math.tan(camera.fov*Math.PI/360)/.65;
    group.scale.set(k,k,1);
    rim.rotation.z=-steer*10.6;
    const value=Math.round(car.kmh), rev=Math.round(car.rpm/50), current=car.reverse?-1:car.gear;
    if(speed===value && rpm===rev && current===gear) return;
    instruments(g,car,t); texture.needsUpdate=true;
    speed=value; rpm=rev; gear=current;
  },dispose() {
    texture.dispose();
    for(const m of group.children) { m.geometry.dispose(); m.material.dispose(); }
    group.removeFromParent();
  }};
}
