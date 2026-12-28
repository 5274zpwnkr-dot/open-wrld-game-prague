// The skyline stays resident while locally hosted 264 m blocks arrive.
// The precise and fallback meshes share a material, palette and eave heights.
import { Mesh, ShapeUtils, Vector2 } from 'three';
import { Builder } from './geo.js';
import { T } from './layers.js';
import { city, ground, readMap } from './mapdata.js';
import { query } from './roads.js';
import { profile, frontage, ornaments } from './frontage.js';

// Rudolfinum and steps, two theatre annexes, Old-New Synagogue.
const bespoke = new Set([60247054,758772536,758772528,758772532,54752012]);
const q = {};

// Four-sided footprints have a continuous ridge parallel to the long sides.
// Short ends are either vertical gables, hips, or a single shared apex.
function ridge(b,points,p) {
  const dist=(a,c)=>Math.hypot(a[0]-c[0],a[2]-c[2]);
  const [a,c,d,e]=dist(points[0],points[1])>dist(points[1],points[2]) ?
    points : [points[1],points[2],points[3],points[0]];
  const h=p.eave+p.roof;
  const left=[(a[0]+e[0])/2,h,(a[2]+e[2])/2], right=[(c[0]+d[0])/2,h,(c[2]+d[2])/2];
  const hip=p.shape===1 ? 0 : p.shape===3 ? .5 : Math.min(.49,dist(a,e)/Math.max(1,dist(left,right))*.45);
  const u=left.map((n,i)=>n+(right[i]-n)*hip), v=right.map((n,i)=>n+(left[i]-n)*hip);
  if (p.shape===4) {
    const m=[d[0],h,d[2]], n=[e[0],h,e[2]];
    b.quad(...a,...c,...m,...n);
    b.mat(T.plaster,p.tint).quad(...d,...e,...n,...m);
    b.tri3(...c,...d,...m); b.tri3(...e,...a,...n);
    return;
  }
  b.quad(...a,...c,...v,...u);
  b.quad(...d,...e,...u,...v);
  if (!hip) b.mat(T.plaster,p.tint);
  b.tri3(...c,...d,...v); b.tri3(...e,...a,...u);
}

// Special roof shapes from OSM. Divide each edge at the same fractions
// around the footprint, keeping the eaves on the walls even on skewed lots.
function roofBands(b,points,p) {
  const shape=p.shape;
  if (shape<5) return false;
  const centre=[0,0,0];
  for (const pt of points) {
    centre[0]+=pt[0]/points.length;
    centre[2]+=pt[2]/points.length;
  }
  const rings=shape===5 ? [[.8,.72],[.48,1]] : shape===7 ?
    [[.82,.18],[1.04,.38],[.87,.69],[.35,.86],[0,1]] :
    [[.92,.38],[.71,.7],[.38,.92],[0,1]];
  let band=points;
  for (const [k,rise] of rings) {
    const next=points.map(([x,,z])=>[centre[0]+(x-centre[0])*k,p.eave+p.roof*rise,centre[2]+(z-centre[2])*k]);
    for (let i=0;i<points.length;i++) {
      const j=(i+1)%points.length;
      if (k) b.quad(...band[i],...band[j],...next[j],...next[i]);
      else b.tri3(...band[i],...band[j],...next[i]);
    }
    band=next;
  }
  if (shape===5) for (let i=2;i<band.length;i++) b.tri3(...band[0],...band[i-1],...band[i]);
  return true;
}

// Fold the roof on one ridge for longer gabled outlines. Clip each
// triangulated face on both sides so the pitch is continuous at the crest.
function gables(b,points,faces,p) {
  let nx=0,nz=0,longest=0;
  for (let i=0;i<points.length;i++) {
    const [x,,z]=points[i], [u,,v]=points[(i+1)%points.length], d=Math.hypot(u-x,v-z);
    if (d>longest) { nx=(z-v)/d; nz=(u-x)/d; longest=d; }
  }
  const dots=points.map(([x,,z])=>nx*x+nz*z);
  const a=Math.min(...dots), c=Math.max(...dots), mid=(a+c)*.5;
  if (c-a<.1) return false;
  const high=p.eave+p.roof;
  const raised=points.map(([x,,z],i)=>[x,high-p.roof*Math.abs(dots[i]-mid)*2/(c-a),z]);
  const cross=(i,j)=>(dots[i]<mid)!==(dots[j]<mid);
  function peak(i,j) {
    const f=(mid-dots[i])/(dots[j]-dots[i]), [x,,z]=points[i], [u,,v]=points[j];
    return [x+f*(u-x),high,z+f*(v-z)];
  }
  for (const [i,k,j] of faces) {
    const tri=[i,j,k];
    for (const left of [false,true]) {
      const side=[];
      for (let n=0;n<3;n++) {
        const u=tri[n],v=tri[(n+1)%3];
        if ((dots[u]<mid)===left) side.push(raised[u]);
        if (cross(u,v)) side.push(peak(u,v));
      }
      for(let m=2;m<side.length;m++) b.tri3(...side[0],...side[m-1],...side[m]);
    }
  }
  b.mat(T.plaster,p.tint);
  for (let i=0;i<points.length;i++) {
    const j=(i+1)%points.length;
    b.quad(...points[i],...points[j],...raised[j],...raised[i]);
    if (cross(i,j)) b.tri3(...raised[i],...raised[j],...peak(i,j));
  }
  return true;
}

function house(b, index, rings, W, cells) {
  const record=city.skyline[index], [id,,,,,,flags]=record;
  if (flags & 2 || bespoke.has(id)) return;
  const info=city.streetscape.houses[index], p=profile(record,info);
  const {base,eave,roof,n:floors,tint,style}=p, fine=!W, flat=!roof;
  const polys = [], points = [];
  for (const ring of rings) {
    const fronts=fine && ring===rings[0] ? info[3] : [];
    let next=0;
    const poly = [];
    for (let i=0; i<ring.length; i++) {
      const [a,c] = ring[i], [u,v] = ring[(i+1)%ring.length];
      poly.push(new Vector2(a,c));
      points.push([a,eave,c]);
      const len = Math.hypot(u-a,v-c), low = Math.min(ground(a,c),ground(u,v),base)-(fine ? .85 : 5);
      const bays = Math.max(1,Math.round(len/3.2));
      // Check the whole wall. A midpoint alone misses covered roads going
      // through one end of a block. Keep collision boxes clear of the lanes.
      let passage=false, clear=true, distance=Infinity;
      const samples=Math.max(2,Math.ceil(len/2));
      for (let j=0; j<=samples; j++) {
        query(a+(u-a)*j/samples,c+(v-c)*j/samples,q);
        if (q.edge<0) continue;
        distance=Math.min(distance,q.sd);
        const road=city.roads[q.edge];
        if (Math.abs(q.d)<1.55 || road[5]&32 && Math.abs(q.d)<road[3]/2) passage=true;
        if (Math.abs(q.d)<road[3]/2+.3 || q.rsd<.25 && !q.plaza) clear=false;
      }
      if (W && clear && !passage && distance<1 && len>1) {
        W.obs.box((a+u)/2,(c+v)/2,len/2,.08,Math.atan2(v-c,u-a));
      }
      const wall=fronts[next]?.[0]===i ? fronts[next++] : null;
      let bottom=low;
      if (passage) bottom=Math.min(eave,Math.max(ground(a,c),ground(u,v))+4.3);
      else if (wall) bottom=frontage(b,cells,p,a,c,u,v,low,bays,wall) ?? low;
      if (bottom < eave) {
        b.mat(style,tint,fine ? .88 : .7,1);
        b.quad(a,bottom,c,u,bottom,v,u,eave,v,a,eave,c,0,0,bays*3.2,Math.max(1,floors-(bottom>low?1:0))*3.2);
      }
    }
    polys.push(poly);
  }
  b.mat(p.layer,p.colour);
  if (!flat && rings.length===1) {
    if (roofBands(b,points,p)) return;
    if (points.length===4) return ridge(b,points,p);
  }
  const faces = ShapeUtils.triangulateShape(polys[0],polys.slice(1));
  if (!flat && p.shape===1 && rings.length===1 && gables(b,points,faces,p)) return;
  // Lift internal roof edges only. Shared ridges meet at exactly the same
  // height, including around non-convex courtyards.
  const sides = new Set();
  if (fine && !flat) {
    let k = 0;
    for (const p of polys) {
      for (let i=0; i<p.length; i++) sides.add((k+i)*points.length+k+(i+1)%p.length);
      k += p.length;
    }
  }
  function mid(i,j) {
    const a=points[i], c=points[j], edge = sides.has(i*points.length+j) || sides.has(j*points.length+i);
    return [(a[0]+c[0])/2,eave+(edge ? 0 : Math.min(roof,Math.hypot(a[0]-c[0],a[2]-c[2])*.23)),(a[2]+c[2])/2];
  }
  for (const [i,k,j] of faces) {
    const a=points[i], c=points[j], d=points[k];
    if (!fine || flat) { b.tri3(...a,...c,...d); continue; }
    const ac=mid(i,j), cd=mid(j,k), da=mid(k,i);
    b.tri3(...a,...ac,...da); b.tri3(...ac,...c,...cd);
    b.tri3(...da,...cd,...d); b.tri3(...ac,...cd,...da);
  }
}

export function* skyline(W) {
  const [X,Z] = city.bounds, s = city.tile;
  for (let i=0; i<city.skyline.length; i++) {
    const h = city.skyline[i], key = Math.floor((h[1]+X)/s)+'-'+Math.floor((h[2]+Z)/s);
    if (!W.tiles.skyline.has(key)) W.tiles.skyline.set(key,new Builder());
    const b = W.tiles.skyline.get(key);
    b.key = key;
    house(b,i,[h[7]],W);
    if (i%300===0) yield [.43+.18*i/city.skyline.length,'Building the skyline'];
  }
}

export class BlockStream {
  constructor(W) { this.world=W; this.tiles=[]; this.pending=0; this.errors=0; }
  add(key,mesh) {
    const [i,j] = key.split('-').map(Number), [X,Z] = city.bounds;
    this.tiles.push({key,mesh,x:(i+.5)*city.tile-X,z:(j+.5)*city.tile-Z,
      distance:Infinity,detail:null,job:null,loading:false,retry:0});
  }
  async load(tile) {
    this.pending++;
    tile.loading=true;
    try {
      const data = await readMap('blocks/'+tile.key);
      if (tile.distance<620) tile.job=this.build(tile,data);
    } catch (error) {
      this.errors++;
      tile.retry=performance.now()+15000;
      console.warn('Using skyline for block '+tile.key,error);
    } finally { this.pending--; tile.loading=false; }
  }
  *build(tile,data) {
    const b=new Builder(Math.max(1024,data.length*175)), cells=new Map();
    for (const [index,rings] of data) {
      house(b,index,rings,null,cells);
      yield;
    }
    if (!b.m) return;
    const m=new Mesh(yield* b.streamGeometry(),this.world.mats.shell);
    m.matrixAutoUpdate=false; m.receiveShadow=true;
    this.world.group.add(m);
    tile.detail=m;
    tile.cells=Array.from(cells.values());
  }
  *decorate(cell) {
    const b=new Builder(Math.max(512,cell.walls.length*220));
    for (const f of cell.walls) {
      ornaments(b,f);
      yield;
    }
    const m=new Mesh(yield* b.streamGeometry(),this.world.mats.shell);
    m.matrixAutoUpdate=false; m.receiveShadow=true; m.visible=false;
    this.world.group.add(m);
    cell.detail=m;
  }
  discard(item) {
    if (item.detail) {
      this.world.group.remove(item.detail);
      item.detail.geometry.dispose();
      item.detail=null;
    }
    item.job=null;
  }
  // 66 m squares. Never hide a wall while its trim is being prepared.
  ornaments(tile,x,z,scale,prime=false) {
    let work=null;
    for (const c of tile.cells) {
      c.distance=Math.hypot(Math.max(0,Math.abs(c.x-x)-33),Math.max(0,Math.abs(c.z-z)-33));
      if (c.distance>180) {
        if (c.job || c.detail) this.discard(c);
        continue;
      }
      if (!c.detail && c.distance<118) {
        c.job ||= this.decorate(c);
        if (prime) {
          while (!c.job.next().done) {}
          c.job=null;
        } else if (!work || c.distance<work.distance) work=c;
      }
      if (c.detail) c.detail.visible=c.distance<32+29*scale;
    }
    return work;
  }
  locate(x,z) {
    for (const t of this.tiles) {
      // Distance to the nearest tile boundary, not the centre.
      const r=city.tile/2;
      t.distance=Math.hypot(Math.max(0,Math.abs(t.x-x)-r),Math.max(0,Math.abs(t.z-z)-r));
    }
  }
  async prime(x,z) {
    this.locate(x,z);
    const near=this.tiles.filter(t=>t.distance<210);
    await Promise.all(near.map(t=>!t.detail && !t.job && !t.loading && this.load(t)));
    for (const t of near) {
      if (t.job) { while (!t.job.next().done) {} t.job=null; }
      if (t.cells) this.ornaments(t,x,z,1,true);
    }
  }
  update(x,z,scale) {
    this.locate(x,z);
    let next=null, work=null;
    const start=performance.now();
    for (const t of this.tiles) {
      if (t.distance>620) {
        if (t.job || t.detail) this.discard(t);
        if (t.cells) {
          for (const c of t.cells) this.discard(c);
          t.cells=null;
        }
      } else if (t.cells) {
        const c=this.ornaments(t,x,z,scale);
        if (c && (!work || c.distance<work.distance)) work=c;
      }
      if (t.job && (!work || t.distance<work.distance)) work=t;
      if (t.distance<390 && !t.job && !t.loading && !t.detail && t.retry<=start &&
          (!next || t.distance<next.distance)) next=t;
      const full = t.distance<130+75*scale && !!t.detail;
      if (t.detail) t.detail.visible=full;
      t.mesh.visible=!full && t.distance<570+380*scale;
    }
    if (next && this.pending<3) this.load(next);
    if (work) do {
      if (work.job.next().done) {
        work.job=null;
        if (work.detail) work.detail.visible=false; // swap as a pair next frame
        break;
      }
    } while (performance.now()-start<.9);
  }
}
