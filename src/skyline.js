// The far side of the ring. These silhouettes share the coarse hills' mesh,
// entirely outside the playable terrain. Only build the street-facing details.
import { T } from './layers.js';

const white=0xe6e6e1, slate=0x465b6b, red=0xe83136;
function light(b,x,y,z,w,h,color,glow) {
  b.glow=glow;
  b.mat(T.plain,color).quad(x+w/2,y,z,x-w/2,y,z,x-w/2,y+h,z,x+w/2,y+h,z);
  b.glow=0;
}

function mast(b,x,y,z) {
  b.mat(T.plain,white).box(x,y,z,1.3,12,1.3,'new');
  b.mat(T.plain,red).box(x,y+12,z,.95,6,.95,'new');
  light(b,x,y+17,z-.6,1.8,1.6,red,1);
}

function office(b,x,base,z,angle,w,d,h,trim) {
  b.push(x,base,z,angle);
  const a=w/2, f=-d/2;
  b.mat(T.glass,white,.7,1);
  // One painted pane per bay, about one storey high.
  b.quad(a,0,f,-a,0,f,-a,h,f,a,h,f,0,0,w*.33,h*.19);
  b.box(0,0,0,w,h,d,'ew');
  b.mat(T.plain,trim).box(0,h,0,w+1,2,d+1);
  b.mat(T.plain,slate).box(0,h+2,0,w*.46,3,d*.7);
  for (let k=1; k*4<h; k++) {
    const y=k*4;
    b.mat(T.plain,trim).quad(a,y,f-.15,-a,y,f-.15,-a,y+.85,f-.15,a,y+.85,f-.15);
    if (k%3!==0) light(b,(k*7%(w-10))-a+5,y-2.6,f-.2,5,1.7,0xffddb5,.065);
  }
  b.pop();
}

function pankrac(b) {
  // City Tower and City Empiria rise above staggered lower office blocks.
  office(b,355,26,1510,.28,52,29,111,0x82919c);
  b.push(355,26,1510,.28);
  for (const x of [-25.5,25.5]) b.mat(T.plain,white).box(x,0,0,2,114,31,'newt');
  mast(b,-12,116,0);
  b.pop();
  office(b,615,46,1530,-.17,64,26,104,white);
  b.push(615,46,1530,-.17);
  b.mat(T.plain,slate).box(0,0,-13,6,104,2,'new');
  mast(b,4,109,0);
  b.pop();
  for (const [x,y,z,w,h] of [[225,5,1500,60,37],[292,12,1440,47,38],[401,21,1424,57,51],
    [545,20,1420,62,47],[706,42,1480,58,56],[785,52,1540,70,53]]) {
    office(b,x,y,z,.16,w,34,h,0xb2babc);
  }

  // V Tower's two terraced wings share a plinth. The balconies progressively
  // recede on the inner faces, opening a deep V between the penthouses.
  b.push(473,34,1460,.09);
  b.mat(T.glass,white).box(0,0,0,86,24,30,'new');
  for (let k=0;k<13;k++) for (const side of [-1,1]) {
    const width=43-2.1*k, x=side*(43-width/2), y=24+6*k;
    b.mat(T.glass,white).box(x,y,0,width,5,30,'new');
    b.mat(T.plain,white).box(x,y+5,0,width+1,1,32,'nt');
    light(b,x,y+2,-15.2,4,1.5,0xffddaa,.07);
  }
  b.pop();
}

function ruzyně(b) {
  // Ruzyně at a compressed distance on the ridge northwest of the Castle.
  // Local +x points south along the runway, local -z faces the ring.
  b.push(-1420,54,-755,Math.PI/2);
  b.mat(T.grass,0x84965c,.68,1);
  b.quad(320,-43,-92,-320,-43,-92,-275,0,-26,275,0,-26);
  b.quad(275,0,26,-275,0,26,-210,12,62,210,12,62);
  b.mat(T.asphalt,0xbbbdc1).box(0,-2,0,550,2,52,'t');
  for (let i=-13;i<=13;i++) {
    b.mat(T.paint,white).box(i*20,0,0,11,.12,1,'t');
    light(b,i*20,.15,-25,1.8,1.3,Math.abs(i)===13 ? red : 0xffedc4,1);
  }
  // Low glazed concourse, ribbed roof and three projecting boarding piers.
  b.mat(T.plain,0x92908a).box(0,-31,97,420,43,70,'newt');
  b.mat(T.glass,white).box(0,12,108,360,17,45,'new');
  b.mat(T.plain,white).box(0,29,108,364,3,51);
  for (let i=-8;i<=8;i++) {
    b.mat(T.plain,white).box(i*21,12,85,1.5,18,3,'new');
    light(b,i*21+5,20,85,5,3,0xffdba6,.12);
  }
  for(const x of [-138,10,109]) {
    b.mat(T.glass,white).box(x,12,80,40,9,36,'new');
    b.mat(T.plain,white).box(x,21,80,43,2,39);
  }
  // Splayed control cabin and red aviation beacon.
  b.mat(T.plain,white).lathe(-58,74,[[8,12],[5,68],[13,74]],8,true);
  b.mat(T.glass,white).lathe(-58,74,[[13,74],[16,82]],8,true);
  b.mat(T.plain,white).lathe(-58,74,[[17,82],[17,84],[4,87]],8,true);
  mast(b,-58,86,74);
  b.pop();
}

export function buildSkyline(b) {
  pankrac(b);
  ruzyně(b);
}
