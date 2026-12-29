import { lantern } from './kit.js';
import { T } from './layers.js';
import { streetPlate, uv } from './streetart.js';
import { rng } from './lots.js';
import { edges, query } from './roads.js';

const stores = [[T.shopA,0],[T.shopA,1],[T.shopB,0],[T.shopB,1],
                [T.arcade,0],[T.arcade,1],[T.arcade,2],[T.arcade,3]];

export function front(b,l,light,shopping,old) {
  const {w,nb,yG:y,gh,entry}=l, R=rng(317+l.id*941), bx=w/nb;
  const door=entry ? 0 : R()<.5 ? nb>>1 : R()<.5 ? 0 : nb-1;
  const windows=R()<.52 ? T.shopA : T.shopB;
  const eligible=[];
  for(let i=0;i<nb;i++) if (i!==door && (!entry || i<entry.mid-1 || i>entry.mid)) eligible.push(i);
  const business = shopping && eligible.length && R()<.9 ? eligible[R()*eligible.length|0] : -1;
  const type = (l.id*5 + (R()*3|0))%8;
  const angle=Math.atan2(l.nx,-l.nz);
  b.push(l.p[1][0],y,l.p[1][1],angle);
  for(let i=0;i<nb;i++) {
    if(entry && (i===entry.mid-1 || i===entry.mid)) continue;
    const [layer,c]=i===business ? stores[type] : [windows,i===door?2:3];
    const a=bx*i, d=bx*(i+1), u=(c%2)*4.2, v=c<2?4.2:0;
    const inset = i===door ? .32 : i===business ? .2 : old ? .095 : 0;
    // Leave the two end bays flush at the corners of wedge-shaped plots.
    const z=nb<2 || (i===0 && l.cornerB) || (i===nb-1 && l.cornerA) ? 0 : -inset;
    if(z) {
      b.mat(T.sand,light,.52,.86);
      b.wall(a,0,a,z,0,gh); b.wall(d,z,d,0,0,gh);
      b.quad(a,gh,z,d,gh,z,d,gh,0,a,gh,0);
      b.mat(T.sand,0xc0ad95,.69,.8);
      b.quad(a,0,0,d,0,0,d,0,z,a,0,z);
    }
    b.mat(layer,light,.72,1);
    b.quad(a,0,z,d,0,z,d,gh,z,a,gh,z,u+.02,v+.02,u+4.18,v+4.18);
  }
  b.pop();
  return {door,business,type,awning:R()<.7};
}

function panel(b,x,y,z,w,h,tex) {
  b.quad(x-w/2,y,z,x+w/2,y,z,x+w/2,y+h,z,x-w/2,y+h,z,...tex);
}

export function fittings(b,l,light,shop,old) {
  const {w,nb,yG:y,gh,h,id}=l, {door,business,type,awning}=shop, bx=w/nb;
  const enamel=(texture,x,y,z,width,height)=>{
    b.mat(T.details,0xffffff);
    panel(b,x,y,z,width,height,texture);
  };
  if(l.code!=='s') {
    b.mat(T.rustic,light,.7,.98);
    for(let i=0;i<=nb;i++) {
      if(l.entry && i===l.entry.mid) continue;
      const x=Math.max(.12,Math.min(w-.12,i*bx));
      b.box(x,y,.005,.23,gh,.22,'sew');
      if(old) {
        b.box(x,y,.045,.32,.49,.25,'sewt');
        b.box(x,y+gh-.48,.02,.4,.24,.31,'sewb');
      }
    }
  }
  const pos=(door+.5)*bx, side=pos<w/2 ? 1 : -1;
  const bell=pos+side*bx*.315;
  enamel(uv(256,432,64,80),bell,y+1.23,.035,.23,.34);
  enamel(uv(320,432,88,80),pos-side*bx*.33,y+1.04,.036,.34,.31);
  enamel(uv(id%4*128,256+((id%16)>>2)*44,128,44),bell,y+2.18,.044,.66,.23);
  const [a,c]=l.p, q={};
  query((a[0]+c[0])/2-l.nx,(a[1]+c[1])/2-l.nz,q);
  const name=q.plaza?.n || edges[q.edge]?.name || l.edge?.name, plate=streetPlate(name);
  if(plate && (l.cornerA || l.cornerB || id%3===0 || l.entry)) {
    const x=pos, width=Math.min(2.42,bx-.55), raised=shop.carved ? .31 : 0;
    b.mat(T.metal,0x44332a,.75,.9); b.box(x,y+gh-.99+raised,.035,width+.05,.48,.12,'sewtb');
    b.mat(T.plaques,0xffffff); panel(b,x,y+gh-.965+raised,.105,width,.43,plate);
  }
  if(business>=0) {
    const x=(business+.5)*bx, u=(type%4)*128, v=(type>>2)*128;
    const a=x-bx*.45, d=x+bx*.45, z=1.18, top=y+2.98;
    if(awning) {
      const tex=uv(u,v+96,128,32,2);
      b.mat(T.details,0xffffff,.87,1);
      b.quad(a,top-.58,z,d,top-.58,z,d,top,0,a,top,0,...tex);
      b.quad(a,top-.83,z,d,top-.83,z,d,top-.58,z,a,top-.58,z,...tex);
      b.mat(T.details,0xffffff,.44,.55);
      b.quad(d,top-.58,z,a,top-.58,z,a,top,0,d,top,0,...tex);
      b.mat(T.metal,0x463d33);
      for(const j of [a,d]) b.beam(j,top-.84,0,j,top-.59,z,.035);
    }
    const end=business<door ? a : d;
    b.mat(T.metal,0x302a24);
    b.box(end,top+.77,.57,.055,.05,1.14,'swe');
    b.beam(end,top+.45,0,end,top+.78,.42,.045);
    b.push(end,top+.09,.65,Math.PI/2);
    b.mat(T.metal,0x614329); b.box(0,0,0,.91,.69,.086,'ewtb');
    enamel(uv(u,v,128,96),0,0,.044,.91,.69);
    enamel(uv(u,v,128,96),0,0,-.044,-.91,.69);
    b.pop();
  }
  if(old && !l.entry && id%31===4) {
    const index=Array.from({length:nb},(_,i)=>i).find(i=>i!==door && i!==business);
    if(index!==undefined) {
      b.mat(T.signs,0xffffff,.6,.7);
      panel(b,(index+.5)*bx,y+.02,.02,1.34,.69,uv(128,400,128,112));
    }
  }
  if (old || id%2===1) {
    b.mat(T.metal,id%3===0?0x648178:0x786357,.66,.94);
    b.box(.23,y,.19,.115,h-y-.34,.13,'sew');
    b.box(w/2,h-.32,.45,w,.15,.17,'sb');
    b.beam(.23,h-.63,.19,.23,h-.25,.46,.115);
    for(let i=1;i<h-y-1;i+=3.4) b.box(.23,y+i,.18,.16,.08,.2,'sew');
  }
}

export function flowers(b,x,y,z,w) {
  b.mat(T.details,0xffffff,.77,1);
  panel(b,x,y,z,w,.36,uv(0,432,256,80));
  b.mat(T.plain,0x675535);
  b.box(x,y,z-.11,w,.2,.21,'ewb');
}

export function balcony(b,x,y,w,plants) {
  b.mat(T.sand,0xf6e7cb,.58,.97);
  b.box(x,y,.48,w,.16,1,'sewtb');
  for(const s of [-1,1]) {
    const a=x+s*(w/2-.16);
    b.box(a,y-.3,.2,.18,.31,.42,'sewb');
    b.mat(T.metal,0x342f2b);
    b.box(a,y+1.04,.47,.055,.06,.94,'ewt');
    b.box(a,y+.16,.47,.04,.89,.04,'sew');
    b.mat(T.sand,0xf6e7cb,.58,.97);
  }
  b.mat(T.metal,0x342f2b);
  for(const h of [.3,.89,1.04]) b.box(x,y+h,.94,w-.22,.05,.06,'snt');
  for(let i=0;i<=10;i++) b.box(x+(w-.32)*(i/10-.5),y+.16,.94,.037,.89,.04,'sew');
  if(plants) flowers(b,x,y+.82,1.12,w*.66);
}

// A maintenance platform bolted above the shop level. No support legs on the
// pavement, so parked vehicles and cars cutting a corner still have clearance.
export function scaffold(b,l) {
  const x=.65, w=l.w-1.3, base=l.yG+4.4;
  const levels=Math.min(4,Math.floor((l.h-base)/2.3)), spans=Math.ceil(w/3.2);
  if(levels<2) return;
  for(let i=0;i<=spans;i++) {
    const u=x+i*w/spans;
    b.mat(T.metal,0xb6b8b2);
    b.box(u,base-.5,.97,.055,levels*2.3+.5,.055,'nsew');
    b.beam(u,base-1.02,0,u,base,.98,.088);
    for(let k=0;k<levels;k++) {
      const y=base+k*2.3;
      b.box(u,y,.51,.065,.09,1,'ewb');
      if(i<spans && (i+k)%2===0) b.beam(u,y,.96,u+w/spans,y+2.3,.96,.04);
    }
  }
  for(let i=0;i<levels;i++) {
    const y=base+i*2.3;
    b.mat(T.plain,0x966f4c); b.box(l.w/2,y,.52,w,.15,1.04,'stbew');
    b.mat(T.metal,0xd55830); b.box(l.w/2,y+1,.98,w,.06,.06,'stb');
    b.mat(T.metal,0xb6b8b2); b.box(l.w/2,y+.6,.98,w,.05,.05,'sb');
  }
}

// Stone door surrounds follow the proportions of the painted portal in
// shopA and shopB. Only solid door bays get these, never an open passage.
export function stonework(b,l,shop,light,old) {
  const {w,nb,gh,yG:y,id}=l, {door,business,awning}=shop;
  const bay=w/nb, x=(door+.5)*bay;
  const flush=nb<2 || (door===0 && l.cornerB) || (door===nb-1 && l.cornerA);
  const back=flush ? .009 : -.311;
  const rx=.206*bay, ry=.206*gh, spring=y+.555*gh, band=.067*bay;
  const stone=old ? [0xe3c7a6,0xf2dab4,0xd1b490][id%3] : light;
  b.mat(T.sand,stone,.68,1);
  for(const s of [-1,1]) {
    const cx=x+s*(rx+band/2);
    b.box(cx,y,back+.066,band,spring-y,.14,'sew');
    b.box(cx,y,back+.088,band+.09,.4,.19,'sewt');
    b.box(cx,spring-.14,back+.104,band+.105,.15,.22,'sewtb');
  }
  // Individually bevelled voussoirs, with a deeper central keystone.
  const count=old?11:7;
  for(let i=0;i<count;i++) {
    const mid=i===(count>>1), z=back+(mid?.234:.146);
    const a=i*Math.PI/count+.008, c=(i+1)*Math.PI/count-.008;
    const point=(angle,r,d)=>[x+(rx+r)*Math.cos(angle),spring+(ry+r)*Math.sin(angle),d];
    const h=band+(mid?.11:0);
    b.mat(T.sand,mid?0xffe6bc:stone,.73,1);
    b.quad(...point(a,0,z),...point(a,h,z),...point(c,h,z),...point(c,0,z));
    b.quad(...point(a,0,back),...point(a,0,z),...point(c,0,z),...point(c,0,back));
    b.quad(...point(a,h,z),...point(a,h,back),...point(c,h,back),...point(c,h,z));
  }
  b.mat(T.metal,0xb18a42);
  b.box(x+.083,y+.9,back+.054,.036,.34,.06,'sewt');
  b.box(x+.082,y+.86,back+.013,.105,.42,.045,'sew');
  if(old && id%3!==0 && bay>2.65) {
    const sx=x+(x<w/2?-1:1)*bay*.363;
    b.mat(T.metal,0x353330);
    b.box(sx,y+2.42,.065,.113,.52,.13,'sewt');
    b.box(sx,y+2.86,.34,.058,.069,.68,'sewbt');
    b.beam(sx,y+2.47,.1,sx,y+2.88,.42,.047);
    lantern(b,sx,y+2.91,.56,.71);
  }
  if(business<0 || !awning) return;
  // A folded valance below the woven apron, and two iron support arms.
  const centre=(business+.5)*bay, width=.9*bay, z=1.179, top=y+2.159;
  b.mat(T.metal,0x423e37);
  for(const s of [-1,1]) {
    const xx=centre+s*width*.475;
    b.beam(xx,top+.19,.03,xx,top+.207,.68,.038);
    b.beam(xx,top+.207,.68,xx,top+.23,z,.038);
  }
  b.mat(T.plain,0xf6e7c7,.74,.98);
  for(let i=0;i<10;i++) {
    const x0=centre+width*(i*.1-.5), dx=width*.1;
    b.quad(x0+.02,top-.071,z,x0+dx-.02,top-.071,z,x0+dx,top,z,x0,top,z);
  }
}
