// Free-drive navigation. Distances are in metres along the game's sampled roads.
// The two temporary endpoints can fall anywhere between junctions.
import { edges, nodes, edgeAt } from './roads.js';

export function distanceLabel(m) {
  return m >= 999.5 ? (Math.round(m / 100) / 10).toFixed(1) + ' km' : Math.round(m) + ' m';
}

function projection(x,z,ax,az,dx,dz) {
  const t = ((x-ax)*dx + (z-az)*dz) / (dx*dx + dz*dz || 1);
  return Math.max(0, Math.min(1,t));
}

// A map tap may be well outside the road query grid. Search all streets once
// on selection or reroute, so even taps on landmarks land on a driveable road.
export function roadPoint(x,z,name) {
  let edge, s, best = Infinity;
  for (const e of edges) {
    for (let i=0; i<e.n-1; i++) {
      const ax=e.x[i], az=e.z[i], dx=e.x[i+1]-ax, dz=e.z[i+1]-az;
      const t=projection(x,z,ax,az,dx,dz);
      const d=(x-ax-t*dx)**2 + (z-az-t*dz)**2;
      if (d<best) { best=d; edge=e; s=(i+t)*e.step; }
    }
  }
  const p=edgeAt(edge,s,{});
  return { edge, s, x:p.x, z:p.z, name:name || edge.name };
}

// Dijkstra from both ends of the starting street. There are fewer than 100
// junctions. Keep a linked chain of the best incoming legs at each junction.
function legs(start,goal) {
  const e=start.edge, g=goal.edge;
  if (e===g) return [{edge:e,from:start.s,to:goal.s}];
  const costs=new Float64Array(nodes.length).fill(Infinity);
  const links=[], seen=[];
  function offer(at,cost,edge,from,to,prev) {
    if (cost>=costs[at]) return;
    costs[at]=cost;
    links[at]={edge,from,to,prev};
  }
  offer(e.a,start.s,e,start.s,0);
  offer(e.b,e.len-start.s,e,start.s,e.len);
  for (;;) {
    let n=-1, best=Infinity;
    for (let i=0; i<costs.length; i++) {
      if (!seen[i] && costs[i]<best) { n=i; best=costs[i]; }
    }
    if (n<0) break;
    seen[n]=true;
    if (seen[g.a] && seen[g.b]) break;
    for (const end of nodes[n].ends) {
      const r=edges[end.e];
      if (end.end) offer(r.a,best+r.len,r,r.len,0,links[n]);
      else offer(r.b,best+r.len,r,0,r.len,links[n]);
    }
  }
  const viaA=costs[g.a]+goal.s <= costs[g.b]+g.len-goal.s;
  const last=links[viaA ? g.a : g.b];
  if (!last) return [];
  const path=[{edge:g,from:viaA ? 0 : g.len,to:goal.s}];
  for (let leg=last; leg; leg=leg.prev) path.push(leg);
  return path.reverse();
}

function turn(incoming,outgoing) {
  const a=outgoing-incoming;
  const angle=Math.atan2(Math.sin(a),Math.cos(a));
  if (Math.abs(angle)<0.42) return 'Straight';
  if (Math.abs(angle)>2.7) return 'Turn around';
  if (Math.abs(angle)<0.92) return angle>0 ? 'Bear right' : 'Bear left';
  return angle>0 ? 'Turn right' : 'Turn left';
}

export function planRoute(start,goal) {
  const path=legs(start,goal);
  if (!path.length) return null;
  const points=[{x:start.x,z:start.z,s:0}], turns=[];
  let length=0, incoming, street, firstStreet;
  for (const {edge:e,from,to} of path) {
    const dir=Math.sign(to-from);
    if (Math.abs(to-from)<0.001) continue;
    const a=dir>0 ? 0 : e.n-1, b=dir>0 ? e.n-1 : 0;
    if (length>0) {
      const action=turn(incoming,Math.atan2(dir*e.tx[a],-dir*e.tz[a]));
      if (action!=='Straight' || street!==e.name) turns.push({s:length,action,name:e.name});
    }
    incoming=Math.atan2(dir*e.tx[b],-dir*e.tz[b]);
    street=e.name;
    firstStreet ||= street;
    // Keep the exact centreline bends and trim only the two partial segments.
    const first=dir>0 ? Math.floor(from/e.step)+1 : Math.ceil(from/e.step)-1;
    for (let i=first; (to-i*e.step)*dir>0.001; i+=dir) {
      points.push({x:e.x[i],z:e.z[i],s:length+Math.abs(i*e.step-from)});
    }
    length+=Math.abs(to-from);
    const p=edgeAt(e,to,{});
    points.push({x:p.x,z:p.z,s:length});
  }
  turns.push({s:length,action:'Arrive',name:goal.name});
  return {points,turns,length,goal,firstStreet};
}

// Reuse a single cursor for the HUD and route drawing. Only match the car to
// this route during normal driving. A missed junction triggers a fresh plan.
function locate(points,car,cursor) {
  const {x,z}=car;
  let best=Infinity;
  for (let i=1; i<points.length; i++) {
    const a=points[i-1], b=points[i], dx=b.x-a.x, dz=b.z-a.z;
    const t=projection(x,z,a.x,a.z,dx,dz);
    const d=(x-a.x-t*dx)**2+(z-a.z-t*dz)**2;
    if (d>=best) continue;
    best=d;
    cursor.i=i; cursor.x=a.x+t*dx; cursor.z=a.z+t*dz;
    cursor.s=a.s+t*(b.s-a.s);
    cursor.heading=Math.atan2(dx,-dz);
  }
  if (points.length===1) {
    const p=points[0];
    cursor.i=1; cursor.x=p.x; cursor.z=p.z; cursor.s=0;
    best=(x-p.x)**2+(z-p.z)**2;
  }
  cursor.offset=Math.sqrt(best);
}

export class Navigation {
  constructor() {
    this.cursor={};
    this.clear();
  }
  clear() {
    this.route=null;
    this.arrived=0;
    this.elapsed=0;
    this.offTime=0;
  }
  start(route,car) {
    this.clear();
    this.route=route;
    this.planX=car.x; this.planZ=car.z;
    this.guide(car);
  }
  update(dt,car) {
    if (this.arrived>0) {
      this.arrived=Math.max(0,this.arrived-dt);
      return;
    }
    if (!this.route) return;
    this.elapsed+=dt;
    if (this.elapsed<0.125) return;
    this.guide(car);
    this.elapsed=0;
  }
  guide(car) {
    const {points,turns,length,goal}=this.route, p=this.cursor;
    locate(points,car,p);
    this.remaining=Math.max(0,length-p.s);
    if (this.remaining<20 && Math.hypot(car.x-goal.x,car.z-goal.z)<16) {
      this.route=null;
      this.arrived=3;
      this.action='Arrived'; this.name=goal.name; this.distance=0;
      return;
    }
    this.offTime=p.offset>18 ? this.offTime+this.elapsed : 0;
    if ((this.offTime>0.6 || p.offset>45) && Math.hypot(car.x-this.planX,car.z-this.planZ)>12) {
      const route=planRoute(roadPoint(car.x,car.z),goal);
      if (route) { this.start(route,car); return; }
    }
    if (p.offset>18 || points.length===1) {
      this.action='Join route'; this.name=goal.name; this.distance=p.offset;
      return;
    }
    if (Math.cos(car.h-p.heading)<-0.65) {
      this.action='Turn around'; this.name=goal.name; this.distance=0;
      return;
    }
    if (p.s<8 && Math.cos(car.h-p.heading)<0.7) {
      this.action=turn(car.h,p.heading); this.name=this.route.firstStreet; this.distance=0;
      return;
    }
    for (const next of turns) {
      if (next.s<p.s-3 && next.action!=='Arrive') continue;
      this.action=next.action; this.name=next.name; this.distance=Math.max(0,next.s-p.s);
      break;
    }
  }
}

export const gps=new Navigation();
