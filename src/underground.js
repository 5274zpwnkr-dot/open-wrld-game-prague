// The ramp and tunnel floors are regular roads, shared with the wheel sampler.
// Only the walls, columns and parked cars below create additional contacts.
import { surf, terrain } from './roads.js';
import { bore, parking } from './districts.js';
import { T } from './layers.js';
import { uv } from './streetart.js';
import { rng } from './lots.js';
import { tree, softCar, SOFTSIZE, CARCOL } from './kit.js';

function panel(b,x,y,z,w,h,rect) {
  b.mat(T.wayfinding,0xffffff);
  b.glow=.18;
  b.quad(x-w/2,y,z,x+w/2,y,z,x+w/2,y+h,z,x-w/2,y+h,z,...uv(...rect));
  b.glow=0;
}

function strip(b,x,y,z,w,d) {
  b.mat(T.metal,0x353c41);
  b.box(x,y,z,w+.14,.21,d+.14,'nsewb');
  b.mat(T.plain,0xfff5dc);
  b.glow=1;
  b.box(x,y-.05,z,w,.06,d,'nsewb');
  b.glow=0;
}

function tunnel(W) {
  const {x,south,north,halfWidth:r}=bore, N=20;
  const random=rng(795);
  const section=[[-r,-.35],[-r,4.2],[-5,6.1],[-2,7.15],[2,7.15],[5,6.1],[r,4.2],[r,-.35]];
  // A continuous arched lining follows the actual longitudinal slope.
  for (let i=0;i<N;i++) {
    const dz=(north-south)/N, z=south+i*dz, y=surf(x,z), rise=surf(x,z+dz)-y;
    const b=W.shell(x,z).frame(x,y,z);
    function band(a,h,c,k) {
      b.quad(a,h,0, a,h+rise,dz, c,k+rise,dz, c,k,0);
    }
    for (let j=1;j<section.length;j++) {
      const wall=j===1 || j===section.length-1;
      b.mat(wall ? T.tunnel : T.sand,wall ? 0xf0f0eb : 0x746e66,.86,1);
      band(...section[j-1],...section[j]);
    }
    b.mat(T.grass,0x698751);
    // Tie the portals into the hillside with a raised earth cover.
    const top = j => 8.9 + 12*Math.sin(Math.PI*j/N);
    const outer=24, crest=r+.6;
    if (i>0) for (const side of [-1,1]) {
      const px=x+side*(2+5*random());
      tree(W.leaf(px,z),false,px,y+top(i)-.5,z,7+random()*5,4+random()*2,random);
    }
    b.quad(crest,top(i),0,crest,top(i+1)+rise,dz,-crest,top(i+1)+rise,dz,-crest,top(i),0);
    for (const sg of [-1,1]) {
      const a=sg*crest, c=sg*outer;
      if (sg>0) b.quad(c,-1,0,c,rise-1,dz,a,top(i+1)+rise,dz,a,top(i),0);
      else b.quad(a,top(i),0,a,top(i+1)+rise,dz,c,rise-1,dz,c,-1,0);
    }
    for (const side of [-1,1]) {
      const p=side*(r+.6), a=side*(r-.04);
      b.mat(T.quay,0xc0ad96);
      band(p,4.1+side*4.8,p,4.1-side*4.8);
      b.mat(T.metal,0x126777);
      band(a,1.35+side*.26,a,1.35-side*.26);
      b.mat(T.plain,0xebae53);
      band(a,1.79+side*.055,a,1.79-side*.055);
      b.mat(T.dark,0x89796d);
      band(a,.34+side*.3,a,.34-side*.3);
      strip(b,side*3.35,6.42+rise/2,dz/2,.32,3.8);
    }
  }
  for (const side of [-1,1]) {
    const p=x+side*(r+.3);
    W.obs.wall(p,south,p,north,.3);
    const z=side>0?south:north;
    const b=W.shell(x,z).frame(x,surf(x,z),z,side>0?0:Math.PI);
    b.mat(T.quay,0xeedbc0,.65,1);
    for (let i=1;i<section.length-1;i++) {
      const [a,h]=section[i], [c,k]=section[i+1];
      b.quad(a,h,0,c,k,0,c,8.9,0,a,8.9,0);
      b.beam(a,h,.03,c,k,.03,.35);
    }
    for (const sg of [-1,1]) {
      b.box(sg*(r+2),-1,0,4,10,2);
      b.mat(T.grass,0x739055);
      if (sg>0) b.tri3(r+.6,-1,0,24,-1,0,r+.6,8.9,0);
      else b.tri3(-r-.6,-1,0,-r-.6,8.9,0,-24,-1,0);
      b.mat(T.quay,0xeedbc0,.65,1);
      W.obs.box(x+sg*(r+2),z,2,1);
    }
    b.mat(T.sand,0xf5ebd6);
    b.box(0,8.85,0,2*r+8.5,.4,2.4);
    panel(b,0,7.38,.26,7.1,1.29,[0,0,512,96]);
  }
}

function garage(W) {
  const {x,z,y,halfWidth:w,halfLength:d}=parking;
  const b=W.parkingTile.frame(x,y,z);
  const ceiling=5.4, lane=5;
  b.mat(T.sand,0xcac8c2);
  b.box(0,ceiling,0,2*w,4.7,2*d,'nsewtb');
  for (const s of [-1,1]) {
    b.mat(T.tunnel,0xd1dad9);
    b.box(s*w,-.4,0,.4,ceiling+.4,2*d);
    W.obs.box(x+s*w,z,.2,d);
    for (const side of [-1,1]) {
      const mid=side*(w+lane)/2;
      b.box(mid,-.4,s*d,w-lane,ceiling+.4,.5);
      W.obs.box(x+mid,z+s*d,(w-lane)/2,.25);
      const edge=side*(lane+.2);
      b.mat(T.quay,0xe7ded2);
      b.box(edge,-.4,s*(d+47),.4,11.3,94);
      W.obs.box(x+edge,z+s*(d+47),.2,47);
      b.mat(T.metal,0x3c545c);
      b.box(edge,10.9,s*(d+47),.49,.18,94);
      for (let j=0;j<10;j++) {
        const t=s*(d+5+j*9), v=surf(x,z+t)-y;
        b.mat(T.plain,0xefaf40);
        b.box(side*(lane-.03),v+1.12,t,.1,.56,1.2);
        b.mat(T.plain,0xfffaeb);
        b.glow=.6;
        b.box(side*(lane-.06),v+1.26,t,.1,.26,.7);
        b.glow=0;
      }
      b.mat(T.tunnel,0xd1dad9);
    }
    b.push(0,0,s*d,s===1?0:Math.PI);
    b.mat(T.metal,0x273945);
    b.box(0,4.35,0,10,1.3,.55,'nsewb');
    panel(b,0,4.44,.29,5.7,1.08,[0,96,512,96]);
    b.push(0,0,0,Math.PI);
    panel(b,0,4.44,.29,4.2,1.08,[0,192,384,96]);
    b.pop();
    b.pop();
    // Roadside parking signs on the approaches, visible before the descent.
    const p=s*5.2, t=s*(d+92);
    b.mat(T.metal,0x6a7074);
    b.box(p,10,t,.1,3.4,.1);
    b.push(p,12.25,t,s===1?0:Math.PI);
    panel(b,0,0,.09,1.3,1.3,[384,192,128,128]);
    b.pop();
  }
  for (let i=0;i<8;i++) {
    const t=-42+12*i, a=i>>1, colour=a<2 ? 0x148586 : 0xe75d29;
    b.mat(T.sand,0xb7b5af);
    b.box(0,4.92,t,2*w,.52,.7,'nsb');
    b.mat(T.plain,0xf5ebca);
    b.box(0,.04,t,.13,.025,5,'t');
    for (const s of [-1,1]) {
      if (i%2===0) {
        b.mat(T.plain,0xf5ebca);
        b.push(s*2.52,.066,t,s>0?0:Math.PI);
        b.box(0,0,.4,.32,.01,2.4,'t');
        b.cap2([[-.95,-.8],[0,-2.35],[.95,-.8]],.01);
        b.pop();
      }
      const p=s*9;
      b.mat(T.sand,0xe8e5de);
      b.box(p,0,t,1.15,5,1.15,'nsew');
      W.obs.box(x+p,z+t,.575,.575);
      b.mat(T.plain,colour);
      b.box(p,.25,t,1.17,2.25,1.17,'nsew');
      b.box(s*(w-.24),.9,t,.12,.8,12,'ew');
      for (const face of [0,Math.PI]) {
        b.push(p,0,t,face);
        panel(b,0,1.35,.61,1.04,1.04,[a*128,320,128,128]);
        b.pop();
      }
      for (const offset of [4,16]) strip(b,s*offset,4.78,t,3.4,.38);
      b.mat(T.paint,0xfff8dd);
      for (let j=0;j<4;j++) b.box(s*20,.02,t+3*j-6,6,.02,.11,'t');
      if ((i+s)%3===0) continue;
      const type=i%2?'sedan':'hatch', angle=-s*Math.PI/2;
      const px=x+s*20,pz=z+t+1.5;
      b.push(px-x,0,pz-z,angle);
      softCar(b,type,CARCOL[(3*i+s+2)%CARCOL.length],{lite:true});
      b.pop();
      W.obs.box(px,pz,...SOFTSIZE[type],angle);
    }
  }
}

// Letná's red metronome above the Čechův most axis.
function metronome(W) {
  const x=250,z=-573,y=45;
  const b=W.shell(x,z).frame(x,y,z);
  b.mat(T.quay,0xe6ccac,.55,1);
  b.box(0,-29,0,42,29,25);
  W.obs.box(x,z,21,12.5);
  b.mat(T.sand,0xdfd5c6);
  b.box(0,0,0,43,1,26);
  b.box(0,1,0,16,2,9);
  // Terraced granite flights down to the embankment.
  const random=rng(630);
  for (let k=0;k<62;k++) {
    const t=12.5+k*.5, h=1-k*.62;
    b.mat(T.sand,k%2 ? 0xb9a797 : 0xe7d6ba,.7,1);
    b.box(0,h-2,t,24,2,.51,'sewt');
    if (k%10===0) {
      for (const s of [-1,1]) {
        b.mat(T.quay,0xc0ad98);
        b.box(s*13,-42,t+1.9,2,42.6+h,5);
        b.mat(T.sand,0xf5ebd6);
        b.box(s*13,h+.6,t+1.9,2.4,.4,5.1);
        const px=x+s*(17+random()*3), pz=z+t;
        tree(W.leaf(px,pz),false,px,terrain(px,pz)-.6,pz,12+random()*5,5,random);
      }
    }
    if (k%6===0) {
      b.mat(T.sand,0xf3e7d4);
      b.box(0,h-.19,t,24,.24,.68,'st');
    }
  }
  for (const offset of [-9,-3,3,9]) {
    b.mat(T.metal,0x4e5143);
    b.beam(offset,2.2,12.5,offset,-35.62,43,.19);
    for(let i=0;i<62;i+=5) b.box(offset,.88-i*.62,12.5+i*.5,.1,1.32,.1);
  }
  W.obs.box(x,z+27.75,14,15.75);
  b.mat(T.metal,0x3e4246);
  for (const s of [-1,1]) {
    b.beam(-6,3,s*3,0,14,0,.86);
    b.beam(6,3,s*3,0,14,0,.86);
    b.beam(-3,8,s*1.6,3,8,s*1.6,.5);
  }
  b.box(0,12.6,0,3.2,2.8,3);
  b.mat(T.metal,0xe43622);
  b.beam(-4,7,1.8,11,34,1.8,.72);
  b.box(-4,6,1.8,3.8,2,1.9);
}

export function buildUnderground(W) {
  tunnel(W);
  garage(W);
  metronome(W);
}
