// Historic coach entrances on straight, full-depth plots with open yards.
// Anchor these to the map rather than the order of the procedural lots.
import { T } from './layers.js';
import { bench, planter, wallLamp } from './kit.js';
import { terrainHeight } from './ground.js';

const entrances = [
  [-81.06,109.24], [-25.15,-165.50], [-247.04,-62.77], [-283.02,161.64],
  [217.47,-162.44], [100.47,-168.21], [60.27,-133.05], [380.63,-75.80],
  [226.68,-51.79], [109.89,54.64], [80.37,213.60], [205.68,159.63]
];
export function passageAt(l) {
  const [a,b,c,d]=l.p, {nx,nz,dx,dz,nb,w}=l, half=w/nb;
  const mid=Math.floor(nb/2), x=b[0]-dx*mid*half, z=b[1]-dz*mid*half;
  if (nb<4 || !entrances.some(([u,v])=>Math.abs(x-u)<.02 && Math.abs(z-v)<.02)) return null;
  if (Math.hypot(a[0]+nx*13-d[0],a[1]+nz*13-d[1])>.01 ||
      Math.hypot(b[0]+nx*13-c[0],b[1]+nz*13-c[1])>.01) return null;
  return {x,z,nx,nz,half,mid};
}

// The roadway under each arch follows the same terrain blend as the wheels.
// It changes the contact surface, never the road boundary or traffic graph.
export function onSetts(courts,x,z) {
  for (let i=0;i<courts.length;++i) {
    const c=courts[i], dx=x-c.x, dz=z-c.z;
    if(Math.abs(dx)>25 || Math.abs(dz)>25) continue;
    const t=dx*c.nx+dz*c.nz;
    if(t>=0 && t<=22 && Math.abs(dx*c.nz-dz*c.nx)<(t>13 ? 4 : c.half)) return true;
  }
  return false;
}

export function buildPassage(W,b,l,light) {
  const entry=l.entry, {x,z,nx,nz,half:r}=entry, top=l.yG+l.gh;
  const y0=l.yG-3, spring=top-1.42, heading=Math.atan2(nx,-nz);
  const local=(u,t)=>[x-u*nz+t*nx,z+u*nx+t*nz];
  b.push(x,0,z,heading);
  for (const sign of [-1,1]) {
    const u=sign*r;
    W.obs.wall(...local(u,0),...local(u,13));
    for (const t of [0,13]) {
      const p=local(u,t), q=local((sign<0?-entry.mid:l.nb-entry.mid)*r,t);
      W.obs.wall(...p,...q);
    }
    b.mat(T.rustic,0xb5a58e,.43,.72);
    b.wall(u,sign>0?-13:0,u,sign>0?0:-13,y0,spring);
    for(const t of [1,6.5,12]) {
      b.mat(T.sand,0xcbbb9d,.52,.78);
      b.box(u,y0,-t,.28,spring-y0,.42,'nsew');
      b.box(u,spring-.22,-t,.48,.22,.62,'nsewb');
    }
  }
  const point = i => [-r*Math.cos(i*Math.PI/12),spring+1.26*Math.sin(i*Math.PI/12)];
  for(let i=0;i<12;i++) {
    const [u,a]=point(i), [v,d]=point(i+1);
    b.mat(T.plaster,0xa89b86,.55,.55);
    b.quad(u,a,0,u,a,-13,v,d,-13,v,d,0);
    b.mat(T.sand,light,.77,1);
    b.quad(u,a,0,v,d,0,v,top,0,u,top,0);
    b.quad(v,d,-13,u,a,-13,u,top,-13,v,top,-13);
    b.mat(T.sand,i%2?0xe7d3b2:0xc9b79e);
    b.quad(u,a,.035,v,d,.035,v,d+.15,.035,u,a+.15,.035);
  }
  b.mat(T.sand,0xffe6be);
  b.box(0,top-.36,.05,.4,.36,.15,'sewb');
  const q={};
  // Subdivide across the apron too, to follow the slope at the pavement.
  const height=(u,t)=> {
    const [a,c]=local(u,t);
    return Math.max(terrainHeight(W,a,c),W.height(a,c,q))+.022;
  };
  b.mat(T.setts,0xb8ab99,.8,.8);
  for(let t=0;t<22;t++) {
    const width=t>=13?4:r;
    for(let i=-4;i<4;i++) {
      const u=i*width/4, v=(i+1)*width/4;
      b.quad(u,height(u,t),-t,v,height(v,t),-t,v,height(v,t+1),-t-1,u,height(u,t+1),-t-1,u,t,v,t+1);
    }
  }
  b.pop();
  W.courts.push(entry);
}

// Furnish only clear space beside the paved strip, after the trees and the
// rear houses have their final positions. Keep the whole centre driveable.
export function furnishCourts(W) {
  const q={};
  for(const {x,z,nx,nz,half} of W.courts) {
    for(const side of [-1,1]) {
      const angle=Math.atan2(nx,-nz)+(side===1?0:Math.PI);
      const u=x+6*nx-side*half*nz, v=z+6*nz+side*half*nx;
      const lights=W.detail(u,v);
      lights.frame(u,W.height(u,v,q),v,angle);
      wallLamp(lights,2.77);
      for(const depth of [15.2,18.3,21]) {
        const a=x+nx*depth-nz*side*3.55, c=z+nz*depth+nx*side*3.55;
        if(W.obs.find(a,c,1.3,[],true)) continue;
        const b=W.props(a,c);
        b.frame(a,W.height(a,c,q)+.014,c,angle);
        if(depth===18.3) {
          bench(b);
          W.obs.box(a,c,.28,.9,angle);
        } else {
          planter(b,1.55);
          W.obs.box(a,c,.4,.78,angle);
        }
      }
    }
  }
}
