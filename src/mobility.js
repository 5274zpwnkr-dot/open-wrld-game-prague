// Shared street coordinates and simulation. The renderer and AI read the
// same stop line, signal clock and rail positions. No DOM or Three.js.
import { nodes, edges, edgeAt } from './roads.js';
import { junctions } from './roadmesh.js';

if (!nodes[0].arms) junctions();

const controlled = new Set('CZ ST PT D1 D2 HX PW PE E1 E2 E5 E6 NR KS HY MG SN JB'.split(' '));
export const approaches = [];
export const lights = edges.map(()=>[null,null]);
export const CYCLE=32, WALK=23;
export function phase(a,time) { return (time+a.offset)%CYCLE; }
export function signal(a,time) {
  const t=phase(a,time)-a.group*11;
  if (t>=0 && t<7.5) return 'green';
  if (t>=7.5 && t<9.5) return 'amber';
  if ((t<0 && t>=-1) || t>=CYCLE-1) return 'ready';
  return 'red';
}
for (const [i,n] of nodes.entries()) {
  if (!controlled.has(n.id)) continue;
  const offset=(i*7)%CYCLE;
  // Pair opposing arms even on skewed crossings.
  const ref=n.arms[0];
  for (const arm of n.arms) {
    const {e,end,T}=arm, dir=end?1:-1;
    const group=arm===ref || arm.ux*ref.ux+arm.uz*ref.uz<-.65 ? 0 : 1;
    const line=end?e.len-T-5.7:T+5.7, crossing=line+dir*3;
    const a={e,dir,group,offset,line,crossing,node:i};
    lights[e.id][end]=a;
    approaches.push(a);
  }
}

// Short, bidirectional services on contiguous portions of the game's tracks.
// Each terminal has a crossover. The driver changes cabs during the layover.
const services=[
  [17,'E0 PE E1 E2 NAP ANN E3 PLA E4 SIR E45 E5 MIL E6',.53,-1],
  [9,'LW E2 DIV NR JUN M',.20,1],
  [7,'A0 PW PE S1',.52,1],
  [26,'LT LTW LS LE PT',.37,-1]
];
export const lines=services.map(([number,path,start,dir],id)=>{
  let length=0;
  const names=path.split(' '), spans=[];
  for (let i=1;i<names.length;i++) {
    const e=edges.find(e=>e.road.tr &&
      [nodes[e.a].id,nodes[e.b].id].every(id=>id===names[i-1] || id===names[i]));
    if (!e) throw Error('Missing track to '+names[i]);
    spans.push({e,from:length,to:length+e.len,sign:nodes[e.a].id===names[i-1]?1:-1});
    length+=e.len;
  }
  return {number,id,spans,length,start,dir};
});

export function hasStop(e) {
  return e.road.tr && e.len>110 && e.w>9 && e.p>=3 && !e.bridge;
}

export function trackOffset(length,d,dir) {
  // At each end both reversing cabs use the same pocket of track.
  const t=Math.max(0,Math.min(1,(Math.min(d,length-d)-32)/28));
  return 1.75*dir*t*t*(3-2*t);
}
const p={},q={}, joinA={}, joinB={};
export function railPoint(line,d,dir,out) {
  const spans=line.spans;
  let i=0;
  while(i<spans.length-1 && d>spans[i].to) i++;
  const boundary=d-spans[i].from<6 ? i : spans[i].to-d<6 ? i+1 : -1;
  if(boundary>0 && boundary<spans.length) {
    // Blend the offset rails over six metres each side of the joint. The
    // normals of two road segments can disagree even at a shared node.
    const left=spans[boundary-1], right=spans[boundary], x=d-right.from;
    onSpan(left,left.to-6,joinA);
    onSpan(right,right.from+6,joinB);
    const t=(x+6)/12, u=1-t;
    out.x=u*(joinA.x+(x+6)*joinA.tx*.5)+t*(joinB.x+(x-6)*joinB.tx*.5);
    out.z=u*(joinA.z+(x+6)*joinA.tz*.5)+t*(joinB.z+(x-6)*joinB.tz*.5);
    out.y=u*joinA.y+t*joinB.y;
    out.tx=u*joinA.tx+t*joinB.tx;
    out.tz=u*joinA.tz+t*joinB.tz;
  } else onSpan(spans[i],d,out);
  const k=trackOffset(line.length,d,dir);
  out.x-=out.tz*k; out.z+=out.tx*k;
  return out;
}
function onSpan(span,d,out) {
  edgeAt(span.e,span.sign>0?d-span.from:span.to-d,out);
  out.tx*=span.sign; out.tz*=span.sign;
  return out;
}

class Tram {
  constructor(line) {
    this.line=line;
    this.d=line.start*line.length;
    this.dir=line.dir;
    this.v=7; this.hx=1.2; this.hz=6.9; this.mass=19000;
    this.active=true; this.wait=0; this.lastStop=-1; this.state=0;
    this.pose();
  }
  pose() {
    railPoint(this.line,this.d,this.dir,this);
    railPoint(this.line,this.d-5*this.dir,this.dir,p);
    railPoint(this.line,this.d+5*this.dir,this.dir,q);
    this.h=Math.atan2(q.x-p.x,p.z-q.z);
    this.pitch=Math.atan2(q.y-p.y,10);
    this.c=Math.cos(this.h); this.s=Math.sin(this.h);
    this.vx=this.s*this.v; this.vz=-this.c*this.v;
  }
  bump() { this.v=0; this.wait=1.2; }
  step(dt,time,player,cars) {
    if (this.wait>0) { this.wait-=dt; this.pose(); return; }
    const dir=this.dir, length=this.line.length;
    let room=(dir>0?length-this.d:this.d)-25, reason='end', stop=-1;
    for (const span of this.line.spans) {
      const e=span.e, a=lights[e.id][dir*span.sign>0?1:0];
      if (a) {
        const distance=((span.sign>0?span.from+a.line:span.to-a.line)-this.d)*dir-this.hz;
        const colour=signal(a,time);
        if (distance>=0 && distance<room && colour!=='green' &&
            !(colour==='amber' && distance<this.v*this.v/6)) {
          room=distance; reason='light';
        }
      }
      if (hasStop(e) && this.lastStop!==e.id) {
        const distance=(span.from+e.len*(dir>0?.36:.64)-this.d)*dir;
        if (distance>=0 && distance<room) { room=distance; reason='stop'; stop=e.id; }
      }
    }
    // Sample upcoming track, so the tram can brake for a queue round a bend.
    for(let i=-1;i<cars.length;i++) {
      const c=i<0?player:cars[i];
      if (!c || (i>=0 && !c.active) || Math.abs(c.x-this.x)>55 || Math.abs(c.z-this.z)>55) continue;
      for(let d=this.hz;d<Math.min(50,room+this.hz+2);d+=1.8) {
        railPoint(this.line,this.d+dir*d,dir,p);
        const dx=c.x-p.x,dz=c.z-p.z, cs=Math.cos(c.h), sn=Math.sin(c.h);
        if (Math.abs(dx*cs+dz*sn)<this.hx+c.hx+.12 && Math.abs(dx*sn-dz*cs)<c.hz+1) {
          const dist=Math.max(0,d-this.hz-1.6);
          if(dist<room) { room=dist; reason='queue'; }
          break;
        }
      }
    }
    room=Math.max(0,room);
    this.v=Math.min(this.v+1.35*dt,10.5,Math.sqrt(4*room),dt>0?room/dt:Infinity);
    this.d+=dir*this.v*dt;
    if (room<.06) {
      this.v=0;
      if(reason==='end') { this.dir=-dir; this.wait=6; this.lastStop=-1; }
      if(reason==='stop') { this.wait=4; this.lastStop=stop; }
    }
    this.pose();
  }
}

export function makeTrams() { return lines.map(line=>new Tram(line)); }
