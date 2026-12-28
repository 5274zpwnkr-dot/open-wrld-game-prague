// Fixed architectural elements. The origin of each local frame is the
// surveyed building centre. A positive local z faces the square.
import { T } from './layers.js';
import { tube, disc } from './kit.js';

const limestone=0xffeed1, shadow=0x493a32, bronze=0x597369, ochre=0xd6ac7d;
const pi=Math.PI;

function figure(b,x,y,z,size=1,colour=bronze) {
  b.push(x,y,z,0,size);
  b.mat(T.dark,colour,.61,1);
  tube(b,[[0,0,0,.47],[0,.85,0,.36],[.12,1.44,.05,.28],[0,1.85,0,.42],
    [0,2.1,0,.15],[0,2.36,.06,.24],[0,2.57,0,.07]],5);
  b.beam(-.28,1.82,0,-.55,1.2,.27,.15);
  b.beam(.3,1.75,0,.48,2.12,.35,.15);
  b.pop();
}

function colonnade(b,n,w,y,top,z,col) {
  for (let i=0;i<=n;i++) {
    const x=(i/n-.5)*w;
    b.mat(T.sand,col,.7,1);
    b.box(x,y,z,1.18,.54,1.2);
    b.lathe(x,z,[[.54,y+.54],[.45,y+1],[.39,top-.94],[.59,top-.55]],7);
    b.box(x,top-.55,z,1.28,.55,1.28,'sewb');
  }
  b.mat(T.sand,col,.58,1).box(0,top,z,w+1.6,.6,1.8,'nsewtb');
}

function arch(b,x,y,z,r,h) {
  b.mat(T.metal,shadow,.5,1).wall(x-r,z,x+r,z,y,y+h);
  disc(b,x,y+h,z-.01,r,12);
  b.mat(T.sand,limestone,.55,1);
  for (const s of [-1,1]) b.box(x+r*s,y,z,.18,h,.42,'sew');
  for (let i=0;i<8;i++) {
    const a=pi*i/8,d=a+pi/8,px=Math.cos(a),py=Math.sin(a),qx=Math.cos(d),qy=Math.sin(d);
    b.quad(x+px*r,y+h+py*r,z+.14,x+px*(r+.25),y+h+py*(r+.25),z+.14,
      x+qx*(r+.25),y+h+qy*(r+.25),z+.14,x+qx*r,y+h+qy*r,z+.14);
  }
  b.box(x,y+h+r-.08,z+.13,.45,.56,.42);
  b.mat(T.metal,0xb59467).box(x,y,z+.03,.07,h+r,.1,'s');
  b.box(x,y+h,z+.03,r*2,.09,.1,'s');
}

export function rudolfinum(b) {
  // 95.6 × 57.3 m. Dvořák Hall in the south, gallery beyond the central stair.
  for (const [z,w,d] of [[-25,54,41],[1,46,12],[23,53,35]]) {
    b.mat(T.rustic,0xdac6a5,.56,.89).box(0,-2,z,w,8,d,'nsew');
    b.mat(T.f2,0xdfc79e,.83,.97).box(0,6,z,w,11,d,'nsew');
    for (const h of [5.8,16.75,18]) b.mat(T.sand,limestone,.66,1).box(0,h,z,w+1,.65,d+1);
    b.mat(T.plaster,ochre).box(0,17,z,w,1.2,d,'nsew');
    b.mat(T.copper,0xb1b5a2).hip(0,18.6,z,w,d,4.2,.18);
    if (w<50) continue;
    for (const side of [-1,1]) {
      b.push(side*w/2,0,z,-side*pi/2);
      for (let j=-3;j<=3;j++) {
        const x=j*4.45;
        arch(b,x,6.6,.12,1.46,6.15);
        b.mat(T.sand,limestone).box(x,18.62,0,1.45,.7,1.45);
        figure(b,x,19.3,0,.88,0xe3cdb3);
      }
      b.pop();
    }
  }
  b.mat(T.rustic,0xd6b489).box(0,-.7,41.6,42,6.5,4.7);
  for (let i=0;i<10;i++) b.mat(T.quay,0xffe6c6,.7,1).box(0,-.6,49.5-i*.58,27,.88+i*.21,.65,'st');
  for (let i=-2;i<=2;i++) arch(b,i*4.22,2.15,44.01,1.57,2.24);
  b.mat(T.sand,0xe8c59f).box(0,6,41.5,44,12,2.4,'sew');
  for (let i=-4;i<=4;i++) {
    const x=i*4.72;
    arch(b,x,7.23,42.84,1.6,5.75);
    b.mat(T.glass,0xffffff).wall(x-1.41,42.87,x+1.41,42.87,7.31,12.95);
    b.mat(T.metal,bronze).box(x,7.3,42.98,.12,5.68,.16,'s');
    b.box(x,10.55,42.98,2.91,.12,.16,'s');
  }
  colonnade(b,9,42.48,6.1,16.35,44.36,limestone);
  b.mat(T.sand,limestone).box(0,5.8,43,46,.63,4,'sewtb');
  b.box(0,17.92,42.4,46,.86,6.6,'sewtb');
  b.mat(T.copper,0x849e98).hip(0,18.78,39,44,13,3.8,.22);
  for (const s of [-1,1]) {
    b.mat(T.sand,0xf5dfb6).box(s*15,0,46,3.5,3.4,6);
    figure(b,s*15,3.4,46,1.22);
    for (const i of [1,3,5,7,9]) figure(b,i*s*2.36,18.72,44,.93,0xe6d4b8);
  }
}

export function theatreFront(b) {
  // Extend the south wing to the tapered parcel and project the loggia
  // towards Národní. Local x follows the embankment south.
  b.mat(T.rustic,0xe1bc89,.59,.9).box(44,0,0,37,6.7,26,'nsew');
  b.mat(T.f2,0xf0cd91).box(44,6.7,0,37,12,26,'nsew');
  b.mat(T.sand,limestone).box(44,18.7,0,38,.78,27);
  b.mat(T.slate,0x82919c).hip(44,19.4,0,37,27,6);
  b.push(-26,0,0,pi/2);
  b.mat(T.rustic,0xe8c08f).box(0,0,2.9,27,7.3,6.4);
  for (let j=-2;j<=2;j++) arch(b,j*4.9,.85,6.16,1.89,3.77);
  colonnade(b,5,24.5,7.1,18.3,5.51,0xffdfa1);
  for (let i=-2;i<=2;i++) {
    const x=i*4.9;
    b.mat(T.glass,0xffffff).wall(x-1.6,6.19,x+1.6,6.19,1,4.21);
    b.mat(T.metal,bronze).box(x,1,6.22,.13,3.28,.16,'s');
  }
  b.mat(T.rail,bronze).wall(-13,6.57,13,6.57,7.58,8.64);
  b.mat(T.sand,limestone,.65,1).box(0,7,3,27.8,.7,7,'sewtb');
  b.box(0,18.8,3,28,1.3,7.4,'sewtb');
  b.mat(T.gold,0xffdc81).box(0,19.82,6.8,27,.25,.35);
  for (let i=-4;i<=4;i++) figure(b,i*3,20.1,5.4,.95,0xeac88b);
  b.pop();
}

export function museumWings(b) {
  // Enclose the two internal courts behind the main hall.
  for (const [x,z,w,d] of [[0,33,102,13],[44,1,14,55],[-44,1,14,55],[0,8,19,46]]) {
    b.mat(T.rustic,0xb79470,.66,1).box(x,-3,z,w,9,d,'nsew');
    b.mat(T.f2,0xd9b889).box(x,6,z,w,14,d,'nsew');
    b.mat(T.sand,limestone).box(x,20,z,w+1,1,d+1);
    b.mat(T.slate,0xa0a5ab).hip(x,21,z,w,d,5);
  }
  b.push(0,0,-35.28,pi);
  for (let i=-2;i<=2;i++) {
    arch(b,i*3.8,3,0,1.25,3.55);
    arch(b,i*3.8,9.3,.04,1.18,7.44);
  }
  for (const s of [-1,1]) for (let i=0;i<8;i++) {
    const x=s*(14.2+i*4.05);
    arch(b,x,2.86,-3.98,1.21,2.76);
  }
  for (let i=0;i<14;i++) b.mat(T.quay,0xffedcd,.59,1).box(0,-2.4,14-i*.56,30-i*.72,2.2+i*.24,.65,'st');
  b.mat(T.rustic,0xcca576).box(0,.4,4.7,21,2.58,5.3);
  b.mat(T.sand,limestone).box(0,2.96,4.7,21.5,.18,5.5);
  b.pop();
  for (const s of [-1,1]) {
    for (const i of [14,19,24,29,34]) figure(b,i*s,21.1,-15,.89,0xe8d7b4);
    b.mat(T.quay,0xe4cba3).box(s*16,-1,-24,2.3,3,10);
    b.mat(T.sand,0xffebc3).lathe(s*16,-29,[[1.27,2],[.86,3],[.75,4.45],[1,4.78]],8);
    figure(b,16*s,4.78,-29,1.18);
  }
}

export function orloj(b) {
  for (let i=0;i<12;i++) {
    const a=i*pi/6;
    b.mat(T.gold,0xffda73);
    disc(b,1.2*Math.cos(a),3+1.2*Math.sin(a),5.78,.208,9);
    b.mat(T.dark,0xc37046);
    disc(b,1.2*Math.cos(a),3+1.2*Math.sin(a),5.8,.164,9);
  }
  for (const s of [-1,1]) {
    b.mat(T.dark,ochre).box(s*3.48,.5,5.94,.39,11.8,.56);
    for (const y of [2.28,5.64]) {
      b.mat(T.sand,limestone).box(s*2.84,y-.13,5.89,.8,.21,1);
      figure(b,s*2.84,y,6.06,.56,s<0?0xc6a06c:0x98928a);
      b.mat(T.gold,0xe9c563).spire(s*2.84,y+1.64,6,.46,.74,6);
    }
    b.mat(T.metal,0x52636c);
    for (let i=0;i<7;i++) b.box(s*1.1-.48+i*.16,10.5,5.72,.1,1.18,.08,'s');
  }
  b.mat(T.gold,0xffcd48);
  for (const a of [.43,2.85]) b.beam(0,7.7,5.79,Math.cos(a)*2.12,7.7+Math.sin(a)*2.12,5.79,.08);
  disc(b,.07,11.36,5.9,.33,9);
  // Projecting Gothic chapel on the east wall, where a second Orloj used to be.
  b.push(5.1,0,-1,-pi/2);
  b.mat(T.dark,ochre).lathe(0,0,[[.4,3.4],[2.65,5.9],[2.65,7]],8,true);
  b.mat(T.gothic,limestone).lathe(0,0,[[2.6,7],[2.6,15]],8,true);
  b.mat(T.slate,0x858796).spire(0,15,0,3.16,4.9,8);
  b.pop();
}

export function belfry(b) {
  for (let j=0;j<7;j++) arch(b,-26+j*5.4,4.6,10.96,1.52,10.7);
  for (let j=0;j<5;j++) {
    const a=pi*(.18+j*.16);
    b.push(10+Math.cos(a)*8.49,0,9+Math.sin(a)*8.49,a-pi/2);
    arch(b,0,6,.05,1.19,9);
    b.mat(T.sand,limestone).box(-1.9,1,0,.49,18.42,.64);
    b.pop();
  }
  for (let i=0;i<4;i++) {
    b.push(26.8,0,12,i*pi/2);
    for (const y of [18.5,33.2]) {
      arch(b,0,y,4.45,1.34,5.8);
      for (let j=0;j<9;j++) b.mat(T.dark,0x8e876f).box(0,y+.34+j*.59,4.65,2.36,.23,.33,'sbt');
    }
    b.mat(T.sand,limestone).box(0,31.8,4.49,5,.65,1.37);
    for (const x of [-2.57,2.57]) b.lathe(x,4.44,[[.47,30],[.34,31],[.34,43],[.6,43.6]],7);
    b.pop();
  }
  for (let i=0;i<12;i++) {
    const a=i*pi/6;
    b.push(10+Math.cos(a)*10,0,Math.sin(a)*10,a-pi/2);
    arch(b,0,26.4,.11,1.23,6.8);
    b.mat(T.copper,0x91c5ad).spire(0,37.4,.4,.78,2.6,8);
    b.pop();
  }
}

export function gateCarvings(b,w,d,gate,h,stone) {
  for (const sign of [-1,1]) {
    b.push(0,0,0,sign===1?0:pi);
    for (const s of [-1,1]) {
      b.mat(T.dark,stone).box(s*(w/2-.2),7,d/2+.49,1.3,h-7,1.3);
      for (const y of [gate,gate+9,h-3]) {
        b.mat(T.sand,0xdebea0).box(s*(w/2-.2),y,d/2+.67,1.78,.41,1.74,'sewtb');
        b.mat(T.dark,stone).spire(s*(w/2-.2),y+.38,d/2+1.38,.67,2.25,5);
      }
    }
    for (let j=-2;j<=2;j++) {
      const x=j*2.08;
      b.mat(T.dark,0xccb58f).box(x,gate+.8,d/2+.24,1.83,.41,.83);
      figure(b,x,gate+1.23,d/2+.58,.83,stone);
      b.mat(T.dark,0xa08872).spire(x,gate+3.46,d/2+.63,.77,2.43,6);
    }
    for (let i=-2;i<=2;i++) {
      const x=w*.16*i;
      b.mat(T.dark,0xd5b18b).box(x,h-1.6,d/2+.36,w*.154,.18,1);
      b.mat(T.dark,stone).spire(x,h-.6,d/2+.43,.75,2.8,6);
    }
    b.pop();
  }
}

// Maiselova and Červená. The nave sits inside a much lower lean-to.
export function synagogue(b) {
  b.mat(T.plaster,0xe6d4bb,.55,1).box(0,-1.3,0,20,5,17,'nsew');
  b.mat(T.tiles,0xe9a487).hip(0,3.7,0,20,17,3.15,.42,15);
  b.mat(T.plaster,0xe1ccad,.68,1).box(0,3.6,0,17,6.1,10.6,'nsew');
  b.push(0,9.7,0,pi/2);
  b.mat(T.tiles,0xbd937f).gable(0,0,0,11,17,8.35,.2,T.dark);
  b.pop();
  for (const s of [-1,1]) {
    b.push(10.03*s,0,0,-s*pi/2);
    for(let i=-2;i<=2;i++) arch(b,i*2.85,1.9,.05,.43,.69);
    b.pop();
    b.push(0,0,s*8.57,s===1?0:pi);
    for (const x of [-7,-4,-1,2,5]) arch(b,x,1.7,.05,.5,.92);
    b.mat(T.rustic,0xbdb7a5).box(0,.1,0,20,.78,.27);
    b.pop();
    b.push(8.57*s,0,0,-s*pi/2);
    for(let i=0;i<6;i++) {
      const w=10.95-i*1.78;
      b.mat(T.dark,0xb38a70).box(0,9.64+i*1.43,0,w,1.44,.39);
      b.mat(T.sand,0xd4ae95).box(0,11.02+i*1.43,0,w+.18,.135,.49,'sewt');
    }
    for (const x of [-3,-1,1,3]) b.mat(T.dark,0x806458).box(x,10,.23,.47,6-Math.abs(x)*1.24,.15);
    b.pop();
    b.push(0,0,5.3*s,s>0?0:pi);
    for (const x of [-7,-2.35,2.35,7]) {
      b.mat(T.plaster,0xddc7aa).beam(x,4,1.31,x,9.4,.1,.76);
      if (x<7) arch(b,x+2.35,6.44,.1,.45,1.54);
    }
    b.pop();
  }
}

export function school(b) {
  // The double stepped gable in front of Týn Church.
  b.mat(T.plaster,0xf6ddb2,.59,1).box(0,0,-.52,18.75,15,1.42,'sew');
  for(let i=-2;i<=2;i++) arch(b,i*3.67,.08,.28,1.47,2.25);
  for (const h of [5,8,11]) for(let i=-3;i<=3;i++) {
    const x=i*2.52;
    b.mat(T.f1,0xf2cc9c).quad(x-1.26,h,.22,x+1.26,h,.22,x+1.26,h+3,.22,x-1.26,h+3,.22,0,0,3.2,3.2);
  }
  for(const s of [-1,1]) {
    const x=s*4.68;
    b.mat(T.tiles,0xf2a078).gable(x,15,-9,9.2,18.2,6.1,.05,T.plaster);
    for(let i=0;i<5;i++) {
      b.mat(T.plaster,0xf9dfad).box(x,14.8+i*1.26,.1,9.44-1.82*i,1.32,.56);
      b.mat(T.sand,limestone).box(x,16+i*1.26,.12,9.6-1.82*i,.14,.71);
    }
    for(const j of [-1,0,1]) arch(b,x+j*1.83,15.43,.44,.44,1.22);
  }
  for(const h of [4.67,14.56]) b.mat(T.sand,limestone).box(0,h,.27,19,.35,.55,'sbt');
}

// Náměstí Republiky. The copper crown and fan-shaped entrance above
// the diagonal corner make the neighbouring gate easier to place.
export function municipal(b) {
  b.mat(T.plaster,0xf8e2bc,.6,1).box(0,-.65,-.83,22,17.4,2.6,'sew');
  for(let i=-2;i<=2;i++) {
    arch(b,i*4.07,.2,.6,1.57,3.48);
    arch(b,i*4.07,7,.6,1.57,4.27);
  }
  colonnade(b,5,20.35,6.42,14.37,1.21,limestone);
  b.mat(T.sand,limestone).box(0,6.28,1,22.64,.35,2.36);
  b.mat(T.copper,0xaab7a4).lathe(0,-4,[[6.9,15.2],[6.76,19.1],[5.2,22.5],[3.6,24],[.31,24.3]],16);
  b.mat(T.metal,0x516a70).lathe(0,-4,[[5.9,20.36],[5.12,22.47]],16);
  b.mat(T.gold,0xffd675).spire(0,24.25,-4,.71,2.48,8);
  b.mat(T.dark,0x977866);
  disc(b,0,14.7,1.82,4.52,24);
  b.mat(T.gold,0xe6bf7d);
  disc(b,0,14.7,1.85,4.13,24);
  b.mat(T.plaster,0xcc986e);
  disc(b,0,14.7,1.88,3.76,24);
  for (const s of [-1,1]) {
    b.mat(T.sand,limestone).box(s*4.52,6.6,1.44,.85,9.28,1.55);
    b.mat(T.copper,bronze).spire(s*4.52,15.88,1.44,.71,2.25,8);
  }
  for (let i=0;i<10;i++) {
    const a=pi*i/10,d=pi*(i+1)/10;
    b.mat(T.gold,0xffdd97).beam(6.76*Math.cos(a),19.15,-4+6.76*Math.sin(a),
      3.6*Math.cos(a),24,-4+3.6*Math.sin(a),.18);
    b.mat(T.sand,limestone).beam(4.5*Math.cos(a),14.7+4.5*Math.sin(a),1.96,
      4.5*Math.cos(d),14.7+4.5*Math.sin(d),1.96,.28);
  }
  for (let i=-3;i<=3;i++) figure(b,i*.81,14.85,1.94,.76,i%2 ? 0x9ca083 : 0xe9d9b2);
  b.mat(T.sand,limestone).box(0,14.2,1.96,9,.5,1.46);
  b.mat(T.glass,0xffffff).wall(-4.15,2.4,4.15,2.4,10.45,14.2);
  b.mat(T.rail,0xb49b77).wall(-10,2.23,10,2.23,6.54,7.63);
  for(const s of [-1,1]) figure(b,5.24*s,15,1.46,1.4);
}
