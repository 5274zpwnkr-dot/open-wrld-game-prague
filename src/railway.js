// Three through-truss spans south of Palackého most. Use the existing
// riverside tiles so the structure is reflected like the road bridges.
import { disc } from './kit.js';
import { T } from './layers.js';
import { rail, BUS } from './transit.js';

const iron = 0x735044, steel = 0x55403a, granite = 0xb9ada1;
const span = 58, width = 3.2;
function truss(b) {
  const panel = span / 6;
  b.mat(T.metal, iron);
  for (let i=0; i<=6; ++i) {
    const x = (i-3)*panel;
    const y = 9.7 - .83*(i-3)**2, prev = 9.7 - .83*(i-4)**2;
    for (const z of [-width,width]) {
      b.beam(x,-.45,z,x,y,z,.48,.43);
      if (!i) continue;
      b.beam(x-panel,prev,z,x,y,z,.7,.66);
      b.beam(x-panel,i<=3?prev:0,z,x,i<=3?0:y,z,.34);
    }
    if (i>0 && i<6) b.beam(x,y,-width,x,y,width,.42);
  }
  b.mat(T.metal,steel);
  for (const z of [-width,width]) b.box(0,-1.2,z,span,1.44,.68,'nstb');
}
function station(W, x, end) {
  const b = W.shell(x,rail.z).frame(x,rail.y,rail.z);
  // A lift tower and covered boarding platform at each end of the short line.
  b.mat(T.quay,granite,.56,1);
  b.box(0,-13,4.2,7,17.4,4.3);
  W.obs.box(x,rail.z+4.2,3.5,2.15,0);
  b.mat(T.plaster,0xc5c4ba);
  b.box(0,-1.2,3.86,49,2.25,4.3,'nsewtb');
  b.mat(T.plain,0xf2bc51);
  b.box(0,1.06,2.08,49,.03,.35,'t');
  b.mat(T.metal,0x44627a);
  b.box(0,4.31,4,50,.39,5,'nsewtb');
  for(const a of [-21,-13,13,21]) b.box(a,1,4.7,.34,3.4,.34,'nsew');
  for(const a of [-17,17]) {
    b.mat(T.plain,0xffddb5); b.glow=.42;
    b.box(a,4.16,4,5.5,.18,.75,'nsb');
    b.glow=0;
  }
  b.mat(T.glass,0xffffff);
  b.box(0,-12.1,6.38,4,15.8,.08,'s');
  b.mat(T.metal,steel);
  b.box(24*end,0,0,.7,1.2,2);
  b.mat(T.plain,0xf8dba4);
  b.box(24*end,.81,0,.84,.21,2.3);
}
export function buildRailway(W) {
  const {west,east,y,z} = rail;
  // Split over the two local map tiles. Rails run continuously through
  // both stations. Deck underside is over 7 m above both road surfaces.
  for(const [a,d] of [[west-25,0],[0,east+25]]) {
    const x=(a+d)*.5, b=W.shell(x,z).frame(x,y,z), w=d-a;
    b.mat(T.metal,steel,.6,1);
    b.box(0,-2,0,w,1.7,6.4,'nsewtb');
    b.mat(T.sand,0x88847b);
    b.box(0,-.31,0,w,.14,4.7,'nst');
    b.mat(T.metal,0xaba7a0);
    for(const s of [-1,1]) b.box(0,-.18,s*.72,w,.18,.18,'nst');
  }
  for(const x of [-136,-78,-20]) truss(W.shell(x,z).frame(x,y,z));
  station(W,west,-1);
  station(W,east,1);
  access(W,true);
  access(W,false);
  // Clear spans over Strakonická and Podolské nábřeží. Only the visible
  // footprint of each land pier is solid. Cars are free to pass underneath.
  for(const x of [west-20,west+20,-236,-165,-107,-49,9,83,east-20,east+20]) {
    const b = W.shell(x,z).frame(x,0,z);
    b.mat(T.quay,granite,.48,1);
    b.box(0,-5,0,3.7,y+2,6,'nsew');
    b.mat(T.rustic,0xdfd5c6);
    b.box(0,y-3.1,0,4.65,1.18,7.3,'nsewtb');
    if(x<=-165 || x>=83) W.obs.box(x,z,1.85,3,0);
  }
}

// A narrow path to the Podolí platform and a paved bus bay in Smíchov.
// Follow the same ground samples used by the tyres, including the slope
// down from the road. No kerb collider across either station entrance.
function access(W,west) {
  const x0=west?-305:61, x1=west?-225:141;
  const z=rail.z+6, width=west?10:4;
  const b=W.shell((x0+x1)/2,z);
  const point=(x,d)=>[x,W.height(x,z+d,W.q)+.055,z+d];
  b.mat(west?T.asphalt:T.mosaic,0xf6f1e4);
  for(let x=x0;x<x1;x+=4) {
    for(let i=0;i<2;++i) {
      const d=i*width/2, e=d+width/2;
      b.quad(...point(x,e),...point(x+4,e),...point(x+4,d),...point(x,d));
    }
  }
  if(!west) return;
  const x=rail.west, bay=z+3;
  b.frame(x,W.height(x,bay,W.q)+.06,bay);
  b.mat(T.paint,0xffca4e);
  for(const a of [-7,7]) b.box(a,0,0,.12,.012,3.8,'t');
  b.box(0,0,1.9,14,.01,.12,'t');
  b.mat(T.plain,0x423e3e);
  b.box(0,.01,0,11.86,.01,2.52,'t');
  W.obs.box(x,bay,BUS.hz,BUS.hx,0);
  cityBus(b);
}

// A red and silver low-floor bus on its layover by the western lift.
export function cityBus(b,express=false) {
  const red=0xd3222c, silver=0xd4d8dc, dark=0x202024;
  b.mat(T.plain,dark);
  b.box(0,.3,0,11,.48,2.35,'nsew');
  b.mat(T.metal,red);
  b.box(0,.48,0,11.9,.7,2.5,'nsew');
  b.mat(T.plain,dark);
  b.box(0,1.18,0,11.9,1.57,2.5,'nsew');
  b.mat(T.metal,silver);
  b.box(0,2.75,0,11.9,.35,2.5);
  b.box(.4,3.09,0,6.42,.23,1.92);
  b.mat(T.glass,0xffffff);
  b.glow=.13; b.box(-5.96,1.25,0,.06,1.14,2.38,'w'); b.glow=0;
  b.mat(T.plain,0xfff0cc); b.glow=.6;
  for(const z of [-.95,.95]) b.box(-5.96,.68,z,.06,.18,.44,'w');
  b.mat(T.plain,0xed251b); b.glow=.33;
  for(const z of [-1,1]) b.box(5.96,.72,z,.06,.24,.31,'e');
  // Amber line 118 at the stop and X on the ring road express.
  b.mat(T.plain,0xffb235);
  if(express) {
    for(let i=-2;i<=2;++i) {
      b.box(-5.96,2.54+.062*i,.062*i,.06,.065,.065,'w');
      if(i) b.box(-5.96,2.54-.062*i,.062*i,.06,.065,.065,'w');
    }
  } else {
    for(const z of [-.44,-.17,.04,.32]) b.box(-5.96,2.42,z,.06,.29,.05,'w');
    for(const y of [2.42,2.54,2.66]) b.box(-5.96,y,.18,.06,.05,.27,'w');
  }
  b.glow=0;
  for(const sign of [-1,1]) {
    const face=sign>0?'s':'n';
    for(let i=0;i<8;i++) {
      const x=-5.15+i*1.47, door=sign<0 && (i===0||i===3||i===7);
      if(door) {
        b.mat(T.plain,dark);
        b.box(x,.45,-1.25,1.42,.85,.05,face);
      }
      b.mat(T.glass,0xffffff);
      b.glow=.13;
      b.box(x,door ? .61 : 1.28,1.26*sign,1.32,door ? 1.99 : 1.32,.05,face);
      b.glow=0;
      b.mat(T.metal,door?dark:silver);
      if(door) b.box(x,.49,-1.3,.07,2.16,.06,face);
      else b.box(x-.73,.49,1.26*sign,.25,2.29,.06,face);
    }
    for(const x of [-3.6,3.7]) {
      b.push(x,0,1.3*sign,sign>0?0:Math.PI);
      b.mat(T.plain,dark);
      disc(b,0,.5,0,.5,10);
      b.mat(T.metal,silver);
      disc(b,0,.5,.015,.27,8);
      b.pop();
    }
  }
}
