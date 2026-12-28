// The same district profile controls both the distant silhouette and the
// street-level mesh. Dimensions below are local metres along the wall (+x),
// up (+y) and towards the pavement (+z).
import { T } from './layers.js';
import { ground, city } from './mapdata.js';
import { PLATES } from './paint.js';
import { query } from './roads.js';
import { wallLamp } from './kit.js';

const cream=0xffefcf, iron=0x433d3b;
const plaster=[
  [0xe8cdae,0xe5ddcb,0xe6b9a2,0xd7d5c6,0xc3cdda,0xf3daa4],
  [0xf8dfb4,0xe79579,0xd5d6b1,0xe7b563,0xfbf0d8,0xb7c9c4],
  [0xcedecc,0xf8e3c9,0xc0c9d4,0xe7b88c,0xe9c5b6,0xf5ebd6],
  [0xe4c6a9,0xf3e7d6,0xd7b5b3,0xe3c588,0xc6ceca,0xf5dbc3],
  [0xfadca1,0xe6a075,0xf5ecd1,0xd6dfba,0xe2b3aa,0xbcd1dc],
  [0xefa986,0xf0dda0,0xacc5da,0xe3c7ac,0xe2e1cd,0xc8d4b8]
];
const windows=[
  [1,2,4,8,11], [0,4,5,6,9,0,1], [3,0,3,11,2], [2,3,11,0,1],
  [5,4,6,5,0,1], [4,5,6,10,1]
];
const tileColours=[0xf7ba97,0xe39c7c,0xffcfab,0xe3a99a,0xffbd9a,0xe0b099];

export function profile(record, info) {
  const [id,x,z,levels,height,rise,flags]=record, [district,shape,material]=info;
  // Mix both halves of sequential way IDs, including the low bits used
  // for neighbouring colours and storefronts.
  let seed=Math.imul(id ^ id>>>16,0x45d9f3b);
  seed=Math.imul(seed ^ seed>>>16,0x45d9f3b);
  seed=(seed ^ seed>>>16)>>>0;
  const ornate=district===2 || district===3, small=flags&4, flat=flags&1;
  const n=levels || (height ? Math.max(1,Math.round(height/3.6)) :
    small ? 1 : (ornate ? 4 : district>=4 ? 2 : 3)+seed%3);
  const base=ground(x,z);
  const pitch=rise || Math.min(7,(height || n*3.4)*(ornate ? .27 : .38));
  const roof=flat ? 0 : height ? Math.min(pitch,height*.65) : pitch;
  const eave=base+(height ? Math.max(.35,height-roof) : n*(ornate?3.77:3.47)+.64);
  const colours=plaster[district], styles=windows[district];
  const tint=colours[info[4]], style=T.f0+styles[(seed>>>8)%styles.length];
  const metal=material===2 || !material && district===2 && seed%4===0;
  const slate=material===1 || flat || !material && ornate && seed%3===0;
  const layer=metal ? T.copper : slate ? T.slate : T.tiles;
  const colour=metal ? 0x94bfae : slate ? 0x90929d : tileColours[(seed>>>10)%6];
  return {seed,base,eave,n,roof,layer,colour,style,tint,ornate,district,shape};
}

const shops=[[T.shopA,0],[T.shopA,1],[T.shopB,1],[T.arcade,2],[T.arcade,3],
  [T.trades,0],[T.trades,1],[T.trades,2],[T.trades,3]];
function bay(b,x,w,y,h,z,tex,cell,col) {
  const u=(cell%2)*4.2+.034,v=(cell<2?4.2:0)+.034;
  b.mat(tex,col,.64,1);
  b.quad(x,y,z,x+w,y,z,x+w,h,z,x,h,z,u,v,u+4.13,v+4.13);
}

// Keep the full wall behind the small ornaments so nothing opens up on a
// tile swap. Doors, reveals and windows all use the same bay subdivisions.
export function frontage(b, cells, p, a,c,u,v,low,bays,wall) {
  const [i,red,blue,at]=wall, {eave,base,n,seed,tint,district,ornate,roof}=p;
  const length=Math.hypot(u-a,v-c), angle=Math.atan2(v-c,u-a);
  const code=((seed>>>9)+i*47)>>>0, shopCount=Math.max(1,Math.round(length/(ornate?4.35:3.85)));
  const entry=Math.min(shopCount-1,Math.floor((at ?? .5)*shopCount)), w=length/shopCount;
  const groundFloor=ground((a+u)/2,(c+v)/2);
  const top=Math.min(eave-.1, Math.max(base+4,groundFloor+3.45));
  if (top-groundFloor<2.35) return null;
  b.push(a,0,c,angle);
  const retail=n>1 && district!==5 && (ornate || code%4!==1);
  // One short entrance in the one-storey houses on Zlatá ulička.
  const cottage=district===5 && n===1;
  for (let j=0; j<shopCount; j++) {
    const x=(j+.5)*w, floor=ground(a+x*Math.cos(angle),c+x*Math.sin(angle));
    const shop=retail && (j+code)%4!==2;
    const [tex,cell]=cottage ? [T.cottages,code%4] : j===entry ? [T.shopA,2] : shop ?
      shops[(code+j*5)%shops.length] : [(code+j)%2?T.shopA:T.shopB,3];
    const y=Math.min(floor-.24,top-2.6);
    bay(b,j*w,w,y,top,0,tex,cell,tint);
    b.mat(T.rustic,0xb4a38b,.48,.8).wall(j*w,0,(j+1)*w,0,low,y);
  }
  b.mat(T.sand,cream,.52,.95).box(length/2,top-.24,.09,length,.22,.21,'sbt');
  b.mat(T.plaster,tint,.54,.91).quad(0,eave-.4,.015,length,eave-.4,.015,length,eave,.31,0,eave,.31);
  b.mat(T.sand,cream).box(length/2,eave-.06,.13,length,.17,.42,'st');
  if (roof && length>6 && code%3!==1) {
    const x=length*(code%2?.28:.72);
    b.mat(T.rustic,0xe0bea0,.6,1).box(x,eave,-2,.78,roof*.65+1,1);
    b.mat(T.dark,0xc19578).box(x,eave+roof*.65+.92,-2,1,.2,1.2);
  }
  b.pop();
  const mx=Math.floor((a+u)/132)*66+33, mz=Math.floor((c+v)/132)*66+33;
  const key=mx*10000+mz;
  if (!cells.has(key)) cells.set(key,{x:mx,z:mz,walls:[],distance:Infinity});
  cells.get(key).walls.push({a,c,angle,p,code,bays,length,entry,shopCount,w,retail,red,blue,top});
  return top;
}

function numbers(b,x,y,value,colour) {
  const w=Math.max(.31,.095*value.length+.1);
  b.mat(T.plain,cream).box(x,y,.085,w+.03,.25,.05,'sewt');
  b.mat(T.plain,colour).wall(x-w/2,.116,x+w/2,.116,y+.015,y+.235);
  for (let i=0;i<value.length;i++) {
    const digit=parseInt(value[i],36), u=(digit%10)/10, v=1-(Math.floor(digit/10)+1)/8;
    const a=x+(i-value.length*.5)*.095;
    b.mat(T.enamel,colour);
    b.quad(a,y+.04,.121,a+.096,y+.04,.121,a+.096,y+.21,.121,a,y+.21,.121,u+.003,v+.003,u+.097,v+.122);
  }
}

function balcony(b,x,y,width) {
  b.mat(T.sand,cream,.56,1).box(x,y-.15,.46,width,.2,1,'sewtb');
  b.mat(T.rail,0x544d46).wall(x-width/2,.93,x+width/2,.93,y,y+.94);
  for (const s of [-1,1]) {
    const a=x+s*width/2;
    b.mat(T.rail,0x544d46).wall(a,s<0?0:.93,a,s<0?.93:0,y,y+.94);
    b.mat(T.sand,cream).beam(x+s*width*.34,y-.72,0,x+s*width*.34,y-.13,.77,.19);
  }
  b.mat(T.metal,iron).box(x,y+.93,.93,width,.08,.08,'sbt');
}

function crown(b,x,h,r,p,code) {
  b.push(x,h,.14);
  const stepped=p.district===1 && code%2;
  const trim=p.district===2 ? 0xb9cabb : cream;
  const segments=stepped ? [1,.75,.51,.28] : [1,.66,.47,.4,.32,.13];
  for (let i=0; i<segments.length; i++) {
    const y=i*r*.26, a=segments[i]*r, d=stepped ? a : (segments[i+1]||0)*r;
    b.mat(T.plaster,p.tint,.84,1);
    b.quad(-a,y,0,a,y,0,d,y+r*.26,0,-d,y+r*.26,0);
    if (stepped) b.mat(T.sand,trim).box(0,y+r*.26,-.12,a*2+.18,.15,.46,'st');
    else for (const s of [-1,1]) b.mat(T.sand,trim).beam(a*s,y,0,d*s,y+r*.26,0,.19);
  }
  b.mat(T.f4,0xf4debf);
  b.quad(-.65,.3,.04,.65,.3,.04,.65,1.83,.04,-.65,1.83,.04,.67,.41,2.52,2.64);
  b.pop();
}

export function ornaments(b,f) {
  const {a,c,angle,p,code,bays,length,entry,shopCount,w,retail,red,blue,top}=f;
  const {style,eave,n,district,ornate,roof,layer,colour,tint}=p;
  b.frame(a,0,c,angle);
  const door=(entry+.5)*w, y=ground(a+door*Math.cos(angle),c+door*Math.sin(angle));
  const trim=ornate && code%3===0 ? 0xe9d5b9 : cream;
  const r=w*.31;
  if (length>6 && red) {
    const x=length*.5;
    const q=query(a+Math.cos(angle)*x,c+Math.sin(angle)*x,{});
    const name=city.roads[q.edge]?.[1]?.replace('náměstí','nám.').replace('nábřeží','nábř.');
    const i=PLATES.indexOf(name);
    if (i>=0 && code%3===0) {
      const u=1-i/16, h=top-.49;
      b.mat(T.signs,0xffffff);
      b.quad(.18,h-.32,.38,2.1,h-.32,.38,2.1,h,.38,.18,h,.38,.003,u-.061,.497,u-.001);
    }
  }
  if (district===5 && n===1) {
    for (let j=0;j<shopCount;j++) {
      const centre=(j+(code%2 ? .255 : .701))*w;
      const lintel=top-(top-y)*.42;
      b.mat(T.plaster,trim,.54,1).box(centre,lintel,.06,w*.314,.15,.23,'sewbt');
      for (const s of [-1,1]) b.box(centre+s*w*.14,y,.04,.084,lintel-y,.16,'sew');
    }
    if (red) {
      numbers(b,code%2 ? w-.37 : .37,y+2.28,red,0xb21d20);
      numbers(b,code%2 ? w-.37 : .37,y+1.99,blue,0x164697);
    }
    return;
  }
  for (const s of [-1,1]) {
    b.mat(T.rustic,trim,.55,1).box(door+r*s,y-.24,.094,.22,top-y-.32,.23,'sew');
    b.mat(T.dark,0x856549).box(door+s*r*.82,y,.04,.09,(top-y)*.65,.1,'sew');
  }
  b.mat(T.sand,trim,.6,1).box(door,top-.64,.12,2*r+.4,.18,.38,'sbt');
  b.mat(T.dark,0xe2d3bb).box(door,y-.13,.23,2*r,.23,.5,'st');
  if (red) {
    const x=door+(w*.406)*(entry===shopCount-1?-1:1);
    numbers(b,x,y+2.18,red,0xb21d20);
    numbers(b,x,y+1.89,blue,0x164697);
  }
  if (length>6 && code%4===0) {
    b.push(.43,0,.06,-Math.PI/2);
    wallLamp(b,top-.39);
    b.pop();
  }
  for (let j=0; j<shopCount; j++) {
    if (j===entry || !retail || (j+code)%4===2) continue;
    const x=(j+.5)*w;
    b.mat(T.metal,iron,.7,1).box(x,top-.52,.11,w*.88,.09,.26,'sbt');
    if ((code+j)%3===0) {
      const l=x-w*.44,h=x+w*.44;
      b.mat(T.plain,[0x485f54,0xad4735,0x434d5b,0x976f43][code%4],.65,1);
      b.quad(l,top-1.6,1.02,h,top-1.6,1.02,h,top-1.17,.03,l,top-1.17,.03);
      b.wall(l,1.02,h,1.02,top-1.8,top-1.6);
      b.mat(T.plain,cream).wall(l,1.025,h,1.025,top-1.79,top-1.74);
    }
  }
  const pitch=length/bays, dy=(eave-top)/Math.max(1,n-1);
  if (dy>1.8) for (let j=0; j<bays; j++) {
    const x=(j+.5)*pitch, bay=ornate && j===Math.floor(bays/2) && bays>=3 && code%3!==0;
    const z=bay ? .88 : 0;
    if (bay) {
      b.mat(T.plaster,tint,.74,1).box(x,top,.4,pitch*.78,eave-top,.85,'ewb');
      b.mat(style,tint,.83,1);
      b.quad(x-pitch*.39,top,z,x+pitch*.39,top,z,x+pitch*.39,eave,z,x-pitch*.39,eave,z,.35,0,2.85,3.2*(n-1));
      b.mat(T.copper,0xb1cfba).hip(x,eave,.35,pitch*.8,1.2,1.6,.15);
    }
    const width=pitch*(style===T.f11 ? .46 : style===T.f3 ? .41 : .36);
    for (let k=1; k<n && k<=8; k++) {
      const floor=top+(k-1)*dy, lo=floor+.17*dy, hi=floor+.78*dy;
      b.mat(T.sand,trim,.56,1).box(x,lo-.09,z+.105,width+.31,.13,.24,'sbt');
      if (k>2 && !bay) continue;
      for (const s of [-1,1]) b.mat(T.plaster,trim,.7,1)
        .box(x+s*(width+.1)/2,lo,z+.05,.113,hi-lo,.12,s<0?'se':'sw');
      b.mat(T.sand,trim,.62,1).box(x,hi,z+.09,width+.4,.16,.22,'sb');
      if (ornate && k===1 && !bay && code%2===0 && (j===0 || j===bays-1))
        balcony(b,x,floor,pitch*.86);
      if (k===1 && code%3!==0) b.tri3(x-width*.71,hi+.15,z+.13,x+width*.71,hi+.15,z+.13,x,hi+.54,z+.13);
    }
    if (!roof || j%2 || pitch<2.4 || code%4===0) continue;
    b.mat(T.plaster,trim).box(x,eave,-1.05,1.32,1.43,1.84,'ew');
    b.mat(T.f4,trim);
    b.quad(x-.66,eave,-.13,x+.66,eave,-.13,x+.66,eave+1.43,-.13,x-.66,eave+1.43,-.13,.53,.2,2.67,2.85);
    b.mat(layer,colour).gable(x,eave+1.43,-1,1.42,2,.56,.05,T.plaster);
  }
  if (roof && length>=5.1 && code%4===0 && district && n>1)
    crown(b,length*.5,eave,Math.min(length*.34,3.55),p,code);
}
