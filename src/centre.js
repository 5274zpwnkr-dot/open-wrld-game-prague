// Fixed surfaces for the real-scale map. All coordinates come from the same
// projected data as the driving graph. Each batch shares the city material.
import { ShapeUtils, Vector2 } from 'three';
import { Builder } from './geo.js';
import { T } from './layers.js';
import { lamp, tree, railing, softCar, CARCOL, bin, bench, shelter } from './kit.js';
import { janHus } from './props.js';
import { rng } from './lots.js';
import { city, edges, terrain as y, query, noise, edgeAt } from './roads.js';

function land(W) {
  const { step, x: X, z: Z, cover, coast, far, farStep, farWidth: n } = city.land;
  const w = 2 * X / step;
  const vertex = (b, x, z) => b.v(x, y(x,z) - 0.095, z, 0,1,0, x,z);
  const surface = (x,z,green) => {
    const b = W.shell(x,z);
    if (!green) return b.mat(T.mosaic, 0xe6ddce);
    b.mat(T.grass, 0x608151);
    const v = noise(x / 60,z / 60);
    b.cr += v * 20; b.cg += v * 15; b.cb += v * 10;
    return b;
  };
  for (let k = 0; k < cover.length; k++) {
    if (cover[k] === '2') continue;
    const x = k % w * step - X, z = Math.floor(k / w) * step - Z;
    const b = surface(x,z,cover[k] === '1'), a = b.n;
    vertex(b,x,z); vertex(b,x,z+step); vertex(b,x+step,z); vertex(b,x+step,z+step);
    b.tri(a,a+1,a+2); b.tri(a+2,a+1,a+3);
  }
  for (const [green, ax,az,bx,bz,cx,cz] of coast) {
    const b = surface(ax/10,az/10,green);
    const a = vertex(b,ax/10,az/10), u = vertex(b,bx/10,bz/10), v = vertex(b,cx/10,cz/10);
    if ((bx-ax)*(cz-az) > (bz-az)*(cx-ax)) b.tri(a,v,u);
    else b.tri(a,u,v);
  }
  const crossings = city.bridges.flatMap(([,width,axis]) =>
    [axis[0], axis.at(-1)].map(([x,z]) => ({x,z,r:width/2+8})));
  // The winding bank includes the islands and the Čertovka canal.
  for (const polygon of city.water) for (const ring of polygon) {
    for (let i=0; i<ring.length; i++) {
      const [x,z] = ring[i], [u,v] = ring[(i+1)%ring.length];
      if (Math.abs(x) === X && x === u || Math.abs(z) === Z && z === v) continue;
      const b = W.shell(x,z).mat(T.quay,0xc8b59f,0.5,1);
      const length = Math.hypot(u-x,v-z);
      const n = Math.ceil(length/6);
      for (let j=0; j<n; j++) {
        const a = x+(u-x)*j/n, c = z+(v-z)*j/n, d = x+(u-x)*(j+1)/n, f = z+(v-z)*(j+1)/n;
        const q = query((a+d)/2,(c+f)/2,{});
        if (length>1 && y(a,c)>5 && q.sd<17 && q.sd>-.5 && q.rsd>2.5 &&
            !crossings.some(p => Math.hypot(p.x-a,p.z-c)<p.r)) {
          const rail = W.leaf(a,c).frame(a,0,c,Math.atan2(d-a,c-f));
          railing(rail,0,y(a,c),y(d,f),0,length/n,1.05);
        }
        b.quad(d,-3,f, a,-3,c, a,y(a,c)+0.05,c, d,y(d,f)+0.05,f);
      }
    }
  }
  // Keep the hill silhouette under distant blocks even when street tiles
  // are culled. This underlay follows the height grid outside water cells.
  // Distant radar relief. Stay below the river within the cropped map.
  const b = W.outer = new Builder(far.length);
  b.mat(T.grass,0x718758);
  const stride=4, sw=w/stride+1;
  for (let j=0; j<=2*Z/step; j+=stride) for (let i=0; i<=w; i+=stride) {
    const x=i*step-X, z=j*step-Z, k=b.n;
    b.v(x,y(x,z)-4,z,0,1,0,x,z);
    if (!i || !j) continue;
    let wet=false;
    for (let r=1;r<=stride;r++) for (let c=1;c<=stride;c++) {
      if (cover[(j-r)*w+i-c]==='2') wet=true;
    }
    if (!wet) { b.tri(k-sw-1,k-1,k-sw); b.tri(k-sw,k-1,k); }
  }
  const rows = far.length / n, first=b.n;
  for (let j=0; j<rows; j++) for (let i=0; i<n; i++) {
    const x = (i-(n-1)/2)*farStep, z = (j-(rows-1)/2)*farStep, k = j*n+i;
    let h = far[k]/100;
    if (Math.abs(x) <= X && Math.abs(z) <= Z) h = Math.min(h-15, -3);
    b.v(x,h,z,0,1,0,x,z);
    if (i && j) { b.tri(first+k-n-1,first+k-1,first+k-n); b.tri(first+k-n,first+k-1,first+k); }
  }
}

function plaza(b, a, c, d, lift) {
  // Subdivide long triangles to follow the hillside under a square.
  if (Math.hypot(c.x-a.x,c.y-a.y) > 14 || Math.hypot(d.x-c.x,d.y-c.y) > 14 || Math.hypot(a.x-d.x,a.y-d.y) > 14) {
    const ab = a.clone().lerp(c,.5), bc = c.clone().lerp(d,.5), ca = d.clone().lerp(a,.5);
    plaza(b,a,ab,ca,lift); plaza(b,ab,c,bc,lift); plaza(b,ca,bc,d,lift); plaza(b,ab,bc,ca,lift);
    return;
  }
  const i = b.n;
  for (const {x,y:z} of [a,c,d]) b.v(x,y(x,z)+lift,z,0,1,0,x,z);
  b.tri(i,i+2,i+1);
}

// Pairs of edges, arranged from the driver's left to right. World-space
// texture coordinates keep the stone pattern continuous through junctions.
function strip(b, x,z,tx,tz, u,v,dx,dz, l,r, lift) {
  const k = b.n;
  function point(a,c) { b.v(a,y(a,c)+lift,c,0,1,0,a,c); }
  point(x-tz*l,z+tx*l); point(x-tz*r,z+tx*r);
  point(u-dz*l,v+dx*l); point(u-dz*r,v+dx*r);
  b.tri(k,k+1,k+2); b.tri(k+2,k+1,k+3);
}

function pave(W,e) {
  const { x,z,tx,tz,n,w,H } = e;
  const stone = e.k !== 'asphalt', last = n-1;
  // The driving corridor already has round ends. Close the same wedges
  // on the mesh so there are no triangular pavement slivers at forks.
  for (const i of [0,last]) {
    const b = W.shell(x[i],z[i]).mat(stone ? T.cobble : T.asphalt,stone ? 0xeee1d0 : 0xe4e2e2);
    const k=b.v(x[i],y(x[i],z[i])-.01,z[i],0,1,0,x[i],z[i]);
    for (let j=0; j<=10; j++) {
      const a=j*Math.PI/5, u=x[i]+w/2*Math.cos(a), v=z[i]+w/2*Math.sin(a);
      b.v(u,y(u,v)-.01,v,0,1,0,u,v);
      if (j) b.tri(k,k+j+1,k+j);
    }
  }
  for (let i=0; i<last; i+=2) {
    const j = Math.min(last,i+2), b = W.shell(x[i],z[i]);
    const line = (m,l,r,h) => strip(m,x[i],z[i],tx[i],tz[i],x[j],z[j],tx[j],tz[j],l,r,h);
    if (e.p) line(b.mat(T.mosaic,0xf6ede2),-H,H,-.06);
    // Pařížská has a single moving lane with kerbside parking on both sides.
    if (e.name==='Václavské náměstí') {
      line(b.mat(T.setts,0xbcae9d),-w/2-.24,w/2+.24,-.018);
      if (i%10===4 && j<last-2) {
        const a=x[i]+tz[i]*(w/2+1.6), c=z[i]-tx[i]*(w/2+1.6);
        if (query(a,c,{}).sd < 0) lamp(W.props(a,c).frame(a,y(a,c),c),2,5.5);
      }
    }
    if (e.name==='Pařížská') line(b.mat(T.asphalt,0xcac7c4),-w/2-2,w/2+2,-.024);
    b.mat(e.k === 'bridge' ? T.setts : stone ? T.cobble : T.asphalt,stone ? (e.name==='Václavské náměstí' ? 0xb9afa7 : 0xeee1d0) : 0xe4e2e2);
    line(b,-w/2,0,0); line(b,0,w/2,0);
    if (e.p && !e.bridge && i>=2 && j<last-1 && e.name!=='Pařížská') {
      const kerb=W.mid(x[i],z[i]).mat(T.setts,0xb3aea8);
      for (const side of [-1,1]) {
        const d=side*(w/2+.114);
        if (query(x[i]-tz[i]*d,z[i]+tx[i]*d,{}).rsd>0)
          line(kerb,d-.13,d+.13,.016);
      }
    }
    if (e.main && !e.road.oneway && w>=6 && !stone && i%4===0 && i>=4 && j<last-3) {
      line(W.mid(x[i],z[i]).mat(T.paint,0xfff6df),-.07,.07,.022);
    }
    if (e.main && !e.bridge && e.p && i%14===6 && j<last-4) {
      const off = (H-.5)*(i%28===6 ? 1 : -1), a = x[i]-tz[i]*off, c = z[i]+tx[i]*off;
      if (query(a,c,{}).rsd > .45) lamp(W.props(a,c).frame(a,y(a,c),c),1,5.2);
    }
  }
}

function marker(b,kind) {
  const tram=kind==='tram';
  b.mat(T.metal,tram?0xc22122:0x9ca1a6).box(0,-.08,0,.085,2.77,.085,'nsew');
  for (const a of [0,Math.PI]) {
    b.push(0,0,0,a);
    const x=tram ? .36 : .31;
    if (kind==='stop') {
      for (const [radius,colour,z] of [[.421,0xffffff,.058],[.387,0xbd111c,.063]]) {
        b.mat(T.plain,colour);
        for (let i=0;i<8;i++) {
          const a=Math.PI*(i+.5)/4, d=a+Math.PI/4;
          b.tri3(0,2.44,z,radius*Math.cos(a),2.44+radius*Math.sin(a),z,
            radius*Math.cos(d),2.44+radius*Math.sin(d),z);
        }
      }
      b.mat(T.enamel,0xffffff).quad(-.29,2.31,.07,.29,2.31,.07,.29,2.57,.07,-.29,2.57,.07,.607,.507,.99,.618);
    } else if (kind==='yield') {
      b.mat(T.plain,0xc4151c).tri3(-.44,2.87,.05,0,2.1,.05,.44,2.87,.05);
      b.mat(T.plain,0xfffcf5).tri3(-.29,2.79,.06,0,2.29,.06,.29,2.79,.06);
    } else {
      const u=tram ? .005 : .505;
      b.mat(T.enamel,0xffffff);
      b.quad(-x,2.12,.052,x,2.12,.052,x,2.12+2*x,.052,-x,2.12+2*x,.052,u,.005,u+.49,.495);
    }
    if (tram) {
      b.mat(T.plain,0xb41821).box(0,.96,.036,.45,1.08,.04,'s');
      b.mat(T.plain,0xfff7df).wall(-.195,.06,.195,.06,1,1.94);
      for (let i=0;i<8;i++) b.mat(T.plain,0x535363).wall(-.17,.063,.17,.063,1.84-i*.11,1.86-i*.11);
    }
    b.pop();
  }
}

function furniture(W) {
  const q={}, o={}, crossings=new Map();
  for (const [kind,x,z] of city.streetscape.fixtures) {
    query(x,z,q);
    const e=edges[q.edge];
    if (kind==='cross' || kind==='yield' || kind==='stop') {
      if (!e || Math.abs(q.d)>1.8 || e.bridge || e.k!=='asphalt') continue;
      const s=(q.i+q.t)*e.step;
      edgeAt(e,s,o);
      const h=Math.atan2(o.tx,-o.tz);
      if (kind==='cross') {
        // A crossing can have a node on each rail and each carriageway.
        if (!crossings.has(e)) crossings.set(e,[]);
        const marks=crossings.get(e);
        if (marks.some(at=>Math.abs(s-at)<5)) continue;
        marks.push(s);
        const b=W.mid(x,z).mat(T.paint,0xeee9d9);
        for (let k=-Math.floor((e.w-1)/2);k<=(e.w-1)/2;k++) {
          const ax=o.tx*1.55, az=o.tz*1.55;
          strip(b,o.x-ax,o.z-az,o.tx,o.tz,o.x+ax,o.z+az,o.tx,o.tz,k-.24,k+.24,.028);
        }
      }
      const d=e.w/2+.63, a=o.x-o.tz*d, c=o.z+o.tx*d;
      if (query(a,c,q).rsd>.3)
        marker(W.props(a,c).frame(a,y(a,c),c,h),kind);
      continue;
    }
    if (q.rsd<.22 && !q.plaza) continue;
    const h=e ? Math.atan2(e.tx[q.i],-e.tz[q.i]) : 0;
    const b=W.props(x,z).frame(x,y(x,z)-.1,z,h);
    if (kind==='lamp') lamp(b);
    if (kind==='seat') bench(b);
    if (kind==='bin') bin(b);
    if (kind==='post') {
      b.mat(T.metal,0x433f3b).lathe(0,0,[[.14,0],[.09,.24],[.085,.84],[.12,.89],[.02,1]],6);
      b.mat(T.paint,0xffede0).lathe(0,0,[[.09,.71],[.09,.78]],6);
    }
  }
}

// Keep the existing street furniture. Stop coordinates are on the track,
// so locate the shelter on the corresponding side of the nearest pavement.
function stops(W) {
  const q = {}, o = {};
  for (const [x,z] of city.stops) {
    query(x,z,q);
    if (q.edge<0 || q.rsd>7) continue;
    const e=edges[q.edge], s=(q.i+q.t)*e.step;
    edgeAt(e,s,o);
    const side = q.d>=0 ? 1 : -1;
    const h = Math.atan2(o.tx*side,-o.tz*side);
    const point = (along,across) => {
      const px = o.x+side*(o.tx*along-o.tz*across);
      const pz = o.z+side*(o.tz*along+o.tx*across);
      return W.props(px,pz).frame(px,y(px,pz),pz,h);
    };
    if (e.p>=2 && s>4 && s<e.len-4) shelter(point(0,e.w/2+1.15));
    const post=point(3.5,e.w/2+.5);
    post.push(0,0,0,Math.PI/2);
    marker(post,'tram');
    post.pop();
    bin(point(-3.1,e.w/2+1));
  }
}

function avenue(W,e) {
  const random=rng(e.road.osm), o={};
  for (let s=9; s<e.len-7; s+=8) {
    edgeAt(e,s,o);
    for (const side of [-1,1]) {
      const offset=side*(e.w/2+1.05), x=o.x-o.tz*offset, z=o.z+o.tx*offset;
      if (query(x,z,{}).rsd<.8) continue;
      if (random()<.58) {
        const h=Math.atan2(o.tx,-o.tz);
        softCar(W.props(x,z).frame(x,y(x,z),z,h),random()<.6?'hatch':'sedan',CARCOL[Math.floor(random()*CARCOL.length)]);
        W.obs.box(x,z,.92,2.2,h);
      }
      const a=x-o.tz*side*1.9, b=z+o.tx*side*1.9;
      if (s%16<8) tree(W.leaf(a,b),null,a,y(a,b),b,8.5,2.7,random,1);
      else lamp(W.props(a,b).frame(a,y(a,b),b),1,4.7);
    }
  }
}

function tracks(W) {
  for (const path of city.tracks) for (let j=1; j<path.length; j++) {
    const [x,z] = path[j-1], [u,v] = path[j];
    const len = Math.hypot(u-x,v-z), n = Math.ceil(len/5);
    if (!n) continue;
    const tx = (u-x)/len, tz = (v-z)/len;
    for (let i=0; i<n; i++) {
      const a = x+(u-x)*i/n, c = z+(v-z)*i/n;
      const b = W.mid(a,c).mat(T.metal,0x655f59);
      for (const rail of [-.7175,.7175]) strip(b,a,c,tx,tz,a+(u-x)/n,c+(v-z)/n,tx,tz,rail-.065,rail+.065,.034);
    }
  }
}

function trees(W) {
  const random = rng(826), q = {};
  const plant = (x,z,quality) => {
    if (query(x,z,q).rsd < .5) return;
    const r = 2.5+random()*2;
    tree(W.leaf(x,z),null,x,y(x,z),z,r*2.7,r,random,quality);
  };
  for (const [x,z] of city.trees) plant(x,z,1);
  for (const [x,z] of city.streetscape.rows) plant(x,z,0);
  // Fill mapped green areas sparingly where individual trees were not tagged.
  const {cover,step,x:X,z:Z} = city.land, w = 2*X/step;
  for (let k=0; k<cover.length; k++) if (cover[k]==='1' && random()<.31) {
    plant((k%w+.2+random()*.6)*step-X,(Math.floor(k/w)+.2+random()*.6)*step-Z,0);
  }
}

export function* buildCentre(W) {
  land(W); yield [.24, 'Following the Vltava'];
  const surface = (rings, material, tint, lift) => {
    const loops = rings.map(points => points.map(([x,z]) => new Vector2(x,z)));
    const b = W.shell(...rings[0][0]).mat(material,tint);
    const triangles = ShapeUtils.triangulateShape(loops[0],loops.slice(1)), p=loops.flat();
    for (const [a,c,d] of triangles) plaza(b,p[a],p[c],p[d],lift);
  };
  for (const rings of city.plazas) surface(rings,T.cobble,0xfff4e4,-.038);
  for (const [name,,,rings] of city.bridges) {
    surface(rings,name==='Karlův most' ? T.setts : T.asphalt,0xd4cabe,-.04);
  }
  // OSM grass islands in the long pedestrian area are narrower than a
  // terrain cell. Preserve the precise boundaries of the planted medians.
  for (const rings of city.parks) {
    const [x,z] = rings[0][0];
    if (x>950 && x<1450 && z> -100 && z<400) {
      surface(rings,T.grass,0x758e56,-.012);
    }
  }
  const mx=796.7, mz=-523.3;
  janHus(W,mx,y(mx,mz),mz);
  for (const e of edges) {
    pave(W,e);
    if (e.name==='Pařížská') avenue(W,e);
    if (e.name==='Václavské náměstí' && e.len>20) {
      // The trees line the two carriageways. Individual locations here
      // are estimates, unlike the explicit OSM tree points below.
      const random=rng(e.road.osm), a={};
      for (let s=8; s<e.len-6; s+=16) {
        edgeAt(e,s,a);
        const d=e.w/2+2.7, x=a.x-a.tz*d, z=a.z+a.tx*d;
        if (query(x,z,{}).plaza) tree(W.leaf(x,z),null,x,y(x,z),z,8.2,2.7,random,1);
      }
    }
    if (e.id%200===0) yield [.26+.12*e.id/edges.length, 'Paving the streets'];
  }
  tracks(W); stops(W); furniture(W); yield [.39,'Laying tram tracks'];
  trees(W); yield [.42,'Planting the parks'];
}
