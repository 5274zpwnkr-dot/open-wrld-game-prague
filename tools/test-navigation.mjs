// node tools/test-navigation.mjs
import assert from 'node:assert/strict';
import { nodes, edges, edgeAt } from '../src/roads.js';
import { Navigation, roadPoint, planRoute, distanceLabel } from '../src/navigation.js';

const near=(a,b)=>assert.ok(Math.abs(a-b)<0.01, a+' and '+b+' differ');
const at=(edge,s)=>({edge,s,...edgeAt(edge,s,{})});

// Independent all-pairs distance check against the actual street graph.
const d=nodes.map((_,a)=>nodes.map((_,b)=>a===b ? 0 : Infinity));
for (const e of edges) d[e.a][e.b]=d[e.b][e.a]=Math.min(d[e.a][e.b],e.len);
for (let k=0;k<d.length;k++) for (let a=0;a<d.length;a++) for (let b=0;b<d.length;b++)
  d[a][b]=Math.min(d[a][b],d[a][k]+d[k][b]);

const junctions=nodes.map(n=>roadPoint(n.x,n.z));
for (let a=0;a<nodes.length;a++) for (let b=0;b<nodes.length;b++) {
  const route=planRoute(junctions[a],junctions[b]);
  assert.ok(route);
  near(route.length,d[a][b]);
  const end=route.points.at(-1);
  near(end.x,nodes[b].x);
  near(end.z,nodes[b].z);
}
for (const e of edges) {
  const a=at(e,e.len*0.23), b=at(e,e.len*0.79);
  near(planRoute(a,b).length,b.s-a.s);
  near(planRoute(b,a).length,b.s-a.s);
}
const start=roadPoint(-87,190);
const bridge=roadPoint(-161,-32);
const car={x:start.x,z:start.z,h:0};
const gps=new Navigation();
const route=planRoute(start,bridge);
gps.start(route,car);
assert.equal(gps.action,'Turn left');
assert.equal(gps.name,'Karlův most');
assert.equal(planRoute(start,roadPoint(184,-106)).turns[0].action,'Turn right');
const initial=gps.distance;
gps.update(0.15,{...car,h:Math.PI});
assert.equal(gps.action,'Turn around');
const ahead=route.points.find(p=>p.s>55);
gps.update(0.15,{...ahead,h:0});
near(gps.distance,initial-ahead.s);

// Drive straight past a turn. Allow a brief excursion, then snap to a new
// route on the missed side of the junction, keeping the original destination.
const missed={...roadPoint(-73,-61),h:0};
gps.update(0.2,missed);
assert.equal(gps.route,route);
for(let i=0;i<4;i++) gps.update(0.2,missed);
assert.notEqual(gps.route,route);
assert.equal(gps.route.goal,bridge);
near(gps.route.points[0].x,missed.x);
near(gps.route.points[0].z,missed.z);
gps.update(0.15,{...bridge,h:-Math.PI/2});
assert.equal(gps.action,'Arrived');
assert.equal(gps.route,null);
gps.update(3.1,car);
assert.equal(gps.arrived,0);
gps.start(planRoute(start,start),car);
assert.ok(gps.arrived);
gps.start(route,car);
gps.clear();
assert.equal(gps.route,null);
assert.equal(gps.arrived,0);
assert.equal(distanceLabel(125),'125 m');
assert.equal(distanceLabel(1650),'1.7 km');
console.log('GPS passed • '+nodes.length**2+' junction pairs, '+edges.length+' partial roads, turns, reroute, arrival and cancellation.');
