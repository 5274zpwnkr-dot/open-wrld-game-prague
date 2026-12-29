// Fixed street furniture shares the city tiles. Moving objects are batched
// separately in streetview.js. Distances are measured along the road centre.
import { edges, edgeAt, surf } from './roads.js';
import { KERB, stripe } from './roadmesh.js';
import { approaches, phase, lines, railPoint, WALK } from './mobility.js';
import { T } from './layers.js';

const sample={}, temp=[];
function place(out,e,s,d) {
  edgeAt(e,s,sample);
  out.x=sample.x-sample.tz*d;
  out.z=sample.z+sample.tx*d;
  out.h=Math.atan2(sample.tx,-sample.tz);
  return out;
}

export function buildSignals(W) {
  for (const a of approaches) {
    const {e,dir,line,crossing}=a;
    const pole=place({},e,line+dir*.85,dir*(e.w/2+.63));
    pole.h+=dir>0?0:Math.PI;
    pole.y=surf(pole.x,pole.z)+KERB;
    a.pole=pole;
    W.obs.circle(pole.x,pole.z,.095);
    const b=W.mid(pole.x,pole.z);
    b.mat(T.paint,0xfff6df);
    stripe(b,e,line-.22,line+.22,dir*e.w/4,e.w/2-.23,.054);
    // Main streets already have zebra stripes at this position.
    if (!e.main || e.w<11 || e.bridge) {
      for(let d=-e.w/2+.7;d<e.w/2-.4;d+=1.05)
        stripe(b,e,crossing-1.5,crossing+1.5,d,.52,.049);
    }
    b.frame(pole.x,pole.y,pole.z,pole.h);
    b.mat(T.metal,0x596362);
    b.box(0,0,0,.15,4.24,.15);
    b.mat(T.plain,0xf5ebd7);
    b.box(0,2.52,.10,.65,1.56,.19);
    b.mat(T.metal,0x1b2327);
    b.box(0,2.58,.22,.55,1.44,.2);
    for(let i=0;i<3;i++) b.box(0,2.99+i*.46,.43,.45,.04,.32,'nsewtb');
    b.mat(T.plain,0xefb022);
    b.box(0,.98,.12,.19,.3,.16);
    b.mat(T.metal,0x232728);
    b.box(-.17,1.87,0,.25,.65,.38);
  }
  // Draw the two switch blades where the tracks meet at each terminus.
  const p={},q={};
  for (const l of lines) for (const end of [0,l.length]) {
    const dir=end===0?1:-1;
    for (const side of [-1,1]) for (const rail of [-.72,.72]) {
      for(let d=15;d<60;d+=3) {
        railPoint(l,end+dir*d,side,p);
        railPoint(l,end+dir*(d+3),side,q);
        const b=W.mid(p.x,p.z);
        b.mat(T.metal,0x746e64);
        b.beam(p.x-p.tz*rail,p.y+.045,p.z+p.tx*rail,q.x-q.tz*rail,q.y+.045,q.z+q.tx*rail,.09,.04);
      }
    }
  }
}

function pedestrian(e,s,d,id) {
  const person=place({e,s,d,id,step:0,motion:0},e,s,d);
  person.y=surf(person.x,person.z)+KERB;
  return person;
}

// Keep walking paths clear of the parked cars, lamp posts and kiosks that
// were actually built. Pick one unobstructed stretch per side of a street.
export function makeWalkers(world) {
  const people=[];
  for(const a of approaches) {
    const d=a.e.w/2+.78, side=people.length%2?1:-1;
    const p=pedestrian(a.e,a.crossing,d*side,people.length);
    const end=place({},a.e,a.crossing,-d*side);
    if(world.obs.find(p.x,p.z,.3,temp,true) || world.obs.find(end.x,end.z,.3,temp,true)) continue;
    p.cross=a; p.side=side; p.width=d;
    people.push(p);
  }
  for(const e of edges) {
    if (e.ring || e.road.bore || e.p<1.6 || e.len<45) continue;
    for(const dir of [-1,1]) {
      const d=dir*(e.w/2+Math.min(e.p*.53,1.65));
      let lo=e.t0+8, best=0, start=0;
      for(let s=lo;s<e.len-e.t1-8;s+=.9) {
        place(sample,e,s,d);
        if (world.obs.find(sample.x,sample.z,.65,temp,true)) lo=s+1.1;
        if(s-lo>best) { best=s-lo; start=lo; }
      }
      if(best<10) continue;
      const count=Math.ceil(best/65);
      for(let i=0;i<count;i++) {
        const id=people.length, from=start+i*best/count, to=from+best/count-1;
        const p=pedestrian(e,from+(to-from)*((id*.618)%1),d,id);
        p.from=from; p.to=to; p.dir=dir;
        people.push(p);
      }
    }
  }
  return people;
}

function threat(p,c) {
  const dx=p.x-c.x, dz=p.z-c.z;
  if (Math.abs(dx)>45 || Math.abs(dz)>45) return false;
  const t=Math.max(0,Math.min(1.45,(dx*c.vx+dz*c.vz)/(c.vx*c.vx+c.vz*c.vz+.01)));
  const x=dx-t*c.vx, z=dz-t*c.vz, sn=Math.sin(c.h), cs=Math.cos(c.h);
  return Math.abs(x*cs+z*sn)<c.hx+1.1 && Math.abs(x*sn-z*cs)<c.hz+1;
}

export function walk(p,dt,traffic,player) {
  let danger=threat(p,player);
  if(p.cross && !danger) {
    for(const c of traffic.cars) if(c.active && threat(p,c)) { danger=true; break; }
    for(const c of traffic.trams) if(threat(p,c)) { danger=true; break; }
  }
  const oldX=p.x,oldZ=p.z;
  // A fast-travel jump can take a crossing outside the simulation radius.
  // Resume at the kerb if its pedestrian phase has passed in the meantime.
  if(p.cross && p.moving && traffic.time-p.seen>.25) {
    p.d=p.width*p.side; p.moving=false; p.hurry=false;
  }
  p.seen=traffic.time;
  if (p.cross) {
    const t=phase(p.cross,traffic.time);
    if(!p.moving && t>=WALK && t<WALK+.45 && !danger && p.departed!==true) {
      p.side=-p.side; p.moving=true; p.departed=true;
    }
    if(t<WALK) p.departed=false;
    // Someone running a red light makes the walker retreat to the nearer kerb.
    if(danger && p.moving) { p.side=p.d>=0?1:-1; p.hurry=true; }
    if(p.moving) {
      p.d+=p.side*dt*(p.hurry?4.8:2*p.width/7.9);
      if(p.d*p.side>=p.width) { p.d=p.width*p.side; p.moving=false; p.hurry=false; }
    }
    place(p,p.e,p.s,p.d);
    p.h+=p.side*Math.PI/2;
    p.y=surf(p.x,p.z)+KERB*Math.max(0,Math.min(1,(Math.abs(p.d)-p.e.w/2)*3));
  } else {
    if(danger && !p.flee) { p.dir*=-1; p.flee=1.6; }
    p.flee=Math.max(0,(p.flee||0)-dt);
    p.s+=p.dir*dt*(p.flee?3.6:1.04+(p.id%7)*.09);
    if(p.s>p.to || p.s<p.from) { p.dir*=-1; p.s=Math.min(p.to,Math.max(p.from,p.s)); }
    place(p,p.e,p.s,p.d);
    if(p.dir<0) p.h+=Math.PI;
    p.y=sample.y+KERB;
  }
  const distance=Math.hypot(p.x-oldX,p.z-oldZ);
  p.step+=distance*4.8;
  p.motion=distance>0?Math.sin(p.step)*.47:0;
}
