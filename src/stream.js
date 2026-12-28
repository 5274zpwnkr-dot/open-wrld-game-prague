// The skyline stays resident while locally hosted 264 m blocks arrive.
// The precise and fallback meshes share a material, palette and eave heights.
import { Mesh, ShapeUtils, Vector2 } from 'three';
import { Builder } from './geo.js';
import { T } from './layers.js';
import { city, ground, readMap } from './mapdata.js';
import { query } from './roads.js';

const palette = [0xf4dfb0,0xf6ecd8,0xf0c6b6,0xd2dcc2,0xe8c698,0xf2d6b2,0xf8f2e6,
  0xe6d2c4,0xecb8a2,0xdce3da,0xf0e2c0,0xe2caae,0xd4dbe4,0xf0cfc8,0xc8d6d4];
const roofs = [0xf2c4ac,0xe8b098,0xffd2b4,0xd8a088,0xf6bc9a,0xe0a890];
const styles = [T.f0,T.f5,T.f4,T.f10,T.f1,T.f2,T.f6,T.f9,T.f3,T.f11];
const q = {};

function house(b, record, rings, W) {
  const [id,x,z,levels,height,rise,flags] = record;
  if (flags & 2) return; // replaced by a landmark in the permanent layer
  const hash = Math.imul(id ^ id >>> 12, 2654435761) >>> 0;
  const fine = !W, flat = flags & 1, small = flags & 4;
  const floors = levels || (height ? Math.max(1,Math.round(height/3.6)) : small ? 1 : (x<0 ? 2 : 3)+hash%3);
  const base = ground(x,z), roof = flat ? 0 : rise || Math.min(4.5, (height || floors*3.4)*.24);
  const eave = base + (height ? Math.max(2,height-roof) : floors*3.45+.65);
  const theatre = id===758772528 || id===758772532;
  const tint = theatre ? 0xf6deb4 : palette[hash%palette.length];
  const style = theatre ? T.castle : styles[(hash>>>8)%styles.length];
  const polys = [], points = [];
  for (const ring of rings) {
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
      const shops = fine && !theatre && floors>1 && len>3 && distance<9 && eave-low>6;
      let bottom = low;
      if (shops || passage) {
        bottom = Math.min(eave,passage ? Math.max(ground(a,c),ground(u,v))+4.3 : base+4);
        if (!passage) {
          const mat = (hash+i)%5===0 ? T.arcade : (i+hash)%2 ? T.shopA : T.shopB;
          b.mat(mat,tint,.65,1);
          b.quad(a,low,c,u,low,v,u,bottom,v,a,bottom,c,0,3.8,Math.max(1,Math.round(len/4))*4.2,8.4);
        }
      }
      if (bottom < eave) {
        b.mat(style,tint,fine ? .88 : .7,1);
        b.quad(a,bottom,c,u,bottom,v,u,eave,v,a,eave,c,0,0,bays*3.2,Math.max(1,floors-(shops?1:0))*3.2);
      }
    }
    polys.push(poly);
  }
  b.mat(flat ? T.slate : T.tiles,flat ? 0xaaa8ac : roofs[(hash>>>10)%roofs.length]);
  const faces = ShapeUtils.triangulateShape(polys[0],polys.slice(1));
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
    house(b,h,[h[7]],W);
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
    const b=new Builder(2048);
    for (const [index,rings] of data) {
      house(b,city.skyline[index],rings);
      yield;
    }
    if (!b.m) return;
    const m=new Mesh(b.geometry(),this.world.mats.shell);
    m.matrixAutoUpdate=false; m.receiveShadow=true;
    this.world.group.add(m);
    tile.detail=m;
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
    await Promise.all(near.map(t=>this.load(t)));
    for (const t of near) {
      if (t.job) { while (!t.job.next().done) {} t.job=null; }
    }
  }
  update(x,z,scale) {
    this.locate(x,z);
    let next=null, work=null;
    const start=performance.now();
    for (const t of this.tiles) {
      if (t.distance>620) {
        if (t.detail) {
          this.world.group.remove(t.detail);
          t.detail.geometry.dispose();
          t.detail=null;
        }
        t.job=null;
      }
      if (t.job && (!work || t.distance<work.distance)) work=t;
      if (t.distance<390 && !t.job && !t.loading && !t.detail && t.retry<=start &&
          (!next || t.distance<next.distance)) next=t;
      const full = t.distance<185+110*scale && !!t.detail;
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
